"""Build a release-ready apple in Blender; no dependency on the legacy JS model.

blender --background --python-exit-code 1 --python blender/apple.py -- --output output
"""
import argparse
import json
import math
from pathlib import Path
import sys
import tempfile

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
TAU = math.tau


def load_config(config_path):
    return json.loads(Path(config_path).read_text())


def material(name, color, roughness, coat=0, cull=True):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs['Base Color'].default_value = (*color, 1)
    shader.inputs['Roughness'].default_value = roughness
    shader.inputs['Coat Weight'].default_value = coat
    shader.inputs['Coat Roughness'].default_value = 0.22
    mat.diffuse_color = (*color, 1)
    # Closed solids can be backface culled, halving the shaded fragments.
    # Without this the exporter emits doubleSided: true for every material.
    # The calyx sepals are single open quads, so they must stay double sided.
    mat.use_backface_culling = cull
    return mat


def image_texture(mat, name, pixels, socket, temp_dir, non_color=False):
    height, width = pixels.shape[:2]
    image = bpy.data.images.new(name, width=width, height=height, alpha=False)
    if non_color:
        image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(pixels.astype(np.float32).ravel())
    image.filepath_raw = str(Path(temp_dir) / f'{name}.png')
    image.file_format = 'PNG'
    image.save()
    image.pack()
    node = mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    mat.node_tree.links.new(
        node.outputs['Color'],
        mat.node_tree.nodes.get('Principled BSDF').inputs[socket],
    )


def skin_textures(mat, config, temp_dir):
    """Deterministic image maps survive GLB export, including pores and lenticels."""
    size = int(config['textureSize'])
    rough_size = int(config.get('roughnessTextureSize', max(512, size // 2)))
    rng = np.random.default_rng(config['seed'])

    v, u = np.mgrid[0:size, 0:size].astype(np.float32) / size
    angle = u * TAU
    streak = np.sin(angle * 37 + 1.7 * np.sin(v * 12) + np.sin(angle * 7))
    fine = np.sin(angle * 113 + np.sin(v * 23) * 2)
    blush = 0.5 + 0.5 * np.sin(angle + np.sin(v * 5) * 0.3)
    warmth = np.clip((blush - 0.55) * 1.3 + streak * 0.075, 0, 0.5)
    grain = rng.normal(0, 0.008, (size, size)).astype(np.float32)

    rgb = np.empty((size, size, 4), dtype=np.float32)
    # Linear RGB: image.save encodes the color map as sRGB.
    rgb[..., 0] = 0.30 + 0.12 * blush + 0.013 * streak + 0.005 * fine + grain
    rgb[..., 1] = 0.012 + 0.095 * warmth + 0.002 * fine + grain * 0.18
    rgb[..., 2] = 0.009 + 0.010 * warmth + grain * 0.15
    rgb[..., 3] = 1.0

    # Paint small, irregular cream lenticels into the skin instead of floating spheres.
    lenticel_rough = np.zeros((size, size), dtype=np.float32)
    lenticel_color = np.array([0.58, 0.34, 0.12], dtype=np.float32)
    reach = 5
    dx_grid = np.arange(-reach, reach + 1, dtype=np.float32)[None, :]
    xs = rng.integers(0, size, size=2300)
    ys = rng.integers(int(size * 0.08), int(size * 0.92), size=2300)
    rxs = rng.uniform(0.7, 2.1, size=2300).astype(np.float32)
    rys = rng.uniform(0.7, 1.7, size=2300).astype(np.float32)
    strengths = rng.uniform(0.2, 0.65, size=2300).astype(np.float32)

    for x, y, rx, ry, strength in zip(xs, ys, rxs, rys, strengths):
        xx = (int(x) + np.arange(-reach, reach + 1)) % size
        y0 = max(0, int(y) - reach)
        y1 = min(size, int(y) + reach + 1)
        yy = np.arange(y0, y1)
        dx = dx_grid / rx
        dy = (yy[:, None] - y) / ry
        mask = np.exp(-(dx * dx + dy * dy) * 1.5) * strength
        area = rgb[np.ix_(yy, xx)]
        area[..., :3] = area[..., :3] * (1.0 - mask[..., None]) + lenticel_color * mask[..., None]
        rgb[np.ix_(yy, xx)] = area
        lenticel_rough[np.ix_(yy, xx)] += mask * 0.08

    image_texture(mat, 'apple-skin-color', np.clip(rgb, 0, 1), 'Base Color', temp_dir)

    # Downsample roughness map to rough_size (e.g. 1024x1024): cuts GPU VRAM by 75%
    # and shrinks GLB size with imperceptible visual difference on waxy skin.
    rough_full = np.clip(0.37 + 0.014 * streak + grain * 0.7 + lenticel_rough, 0.32, 0.50)
    if rough_size < size and size % rough_size == 0:
        factor = size // rough_size
        rough = rough_full.reshape(rough_size, factor, rough_size, factor).mean(axis=(1, 3))
    else:
        rough = rough_full
    rough_rgba = np.ones((rough.shape[0], rough.shape[1], 4), dtype=np.float32)
    rough_rgba[..., :3] = rough[..., None]
    image_texture(mat, 'apple-skin-roughness', rough_rgba, 'Roughness', temp_dir, True)


def mesh_object(name, vertices, faces, mat, uv_faces=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
    if uv_faces:
        uv = mesh.uv_layers.new(name='UVMap')
        flat_uvs = [coord for face in uv_faces for uv_pair in face for coord in uv_pair]
        uv.data.foreach_set('uv', flat_uvs)
    return obj


def apple_body(mat):
    # 128 x 88 preserves smooth silhouette and five-lobed crown while cutting ~37% triangles vs 160 x 112.
    columns, rows = 128, 88
    t_vals = math.pi * np.arange(1, rows, dtype=np.float64) / rows
    a_vals = TAU * np.arange(columns, dtype=np.float64) / columns
    t_grid, a_grid = np.meshgrid(t_vals, a_vals, indexing='ij')

    def evaluate(t, a):
        s, c = np.sin(t), np.cos(t)
        radius = 0.98 * s * (1.0 + 0.13 * c)
        radius = radius * (
            1.0
            + 0.021 * np.cos(5.0 * a + 0.25) * (np.abs(c) ** 3)
            + 0.009 * np.sin(3.0 * a + t)
        )
        z = 1.00 + 0.94 * c
        z = z - 0.245 * np.exp(-((t / 0.24) ** 2))
        z = z + 0.095 * np.exp(-(((math.pi - t) / 0.22) ** 2))
        z = z + 0.028 * np.cos(5.0 * a + 0.25) * s * (np.abs(c) ** 5)
        return radius * np.cos(a), radius * np.sin(a) * 0.97, z

    top_pt = tuple(float(v) for v in evaluate(0.0, 0.0))
    bot_pt = tuple(float(v) for v in evaluate(math.pi, 0.0))
    gx, gy, gz = evaluate(t_grid, a_grid)
    ring_verts = np.stack((gx, gy, gz), axis=-1).reshape(-1, 3)

    vertices = [top_pt] + [tuple(row) for row in ring_verts.tolist()] + [bot_pt]
    bottom = len(vertices) - 1

    faces, uvs = [], []
    for col in range(columns):
        nxt = (col + 1) % columns
        faces.append((0, 1 + col, 1 + nxt))
        uvs.append((
            ((col + 0.5) / columns, 1.0),
            (col / columns, 1.0 - 1.0 / rows),
            ((col + 1) / columns, 1.0 - 1.0 / rows),
        ))
    for row in range(rows - 2):
        v0 = 1.0 - (row + 1) / rows
        v1 = 1.0 - (row + 2) / rows
        row_offset = 1 + row * columns
        for col in range(columns):
            nxt = (col + 1) % columns
            a, b = row_offset + col, row_offset + nxt
            faces.append((a, a + columns, b + columns, b))
            u0, u1 = col / columns, (col + 1) / columns
            uvs.append(((u0, v0), (u0, v1), (u1, v1), (u1, v0)))
    last_row_offset = 1 + (rows - 2) * columns
    for col in range(columns):
        a = last_row_offset + col
        b = last_row_offset + (col + 1) % columns
        faces.append((a, bottom, b))
        uvs.append((
            (col / columns, 1.0 / rows),
            ((col + 0.5) / columns, 0.0),
            ((col + 1) / columns, 1.0 / rows),
        ))
    return mesh_object('果身 · 五瓣果肩与双端果洼', vertices, faces, mat, uvs)


def tube_geometry(points, radii, sides=12):
    """Build tube vertices and faces without creating a standalone object."""
    vertices, faces = [], []
    pts = [Vector(p) for p in points]
    count = len(pts)
    for i, point in enumerate(pts):
        tangent = (pts[min(i + 1, count - 1)] - pts[max(i - 1, 0)]).normalized()
        reference = Vector((0, 1, 0)) if abs(tangent.y) < 0.9 else Vector((1, 0, 0))
        normal = tangent.cross(reference).normalized()
        binormal = tangent.cross(normal).normalized()
        r = float(radii[i])
        for side in range(sides):
            angle = TAU * side / sides
            vertices.append(tuple(point + (normal * math.cos(angle) + binormal * math.sin(angle)) * r))
    for i in range(count - 1):
        base = i * sides
        for j in range(sides):
            a = base + j
            b = base + (j + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.append(tuple(reversed(range(sides))))
    faces.append(tuple((count - 1) * sides + i for i in range(sides)))
    return vertices, faces


def tube(name, points, radii, mat, sides=12):
    vertices, faces = tube_geometry(points, radii, sides)
    return mesh_object(name, vertices, faces, mat)


def merged_tubes(name, specs, mat):
    """Combine multiple same-material tubes into a single mesh to minimize draw calls."""
    all_vertices, all_faces = [], []
    for points, radii, sides in specs:
        offset = len(all_vertices)
        verts, faces = tube_geometry(points, radii, sides)
        all_vertices.extend(verts)
        all_faces.extend(tuple(idx + offset for idx in face) for face in faces)
    return mesh_object(name, all_vertices, all_faces, mat)


def build_leaf(mat, vein_mat):
    def position(t, across):
        width = 0.205 * math.sin(math.pi * t) ** 0.8 * (1 + 0.028 * math.sin(t * math.pi * 32))
        return Vector((
            0.045 + 0.94 * t,
            0.012 + 0.12 * math.sin(t * 2.7) + across * width,
            2.105
            + 0.15 * math.sin(t * 2.8)
            + 0.04 * t
            - 0.06 * across * across * math.sin(math.pi * t)
            + 0.16 * across * math.sin(math.pi * t)
            + 0.025 * across * t,
        ))

    vertices, faces, uv_faces = [], [], []
    length_steps, width_steps = 44, 10
    # Inset end sections keep nondegenerate quads; explicit pointed ends close the blade.
    for i in range(length_steps + 1):
        t = 0.003 + 0.994 * i / length_steps
        for j in range(width_steps + 1):
            vertices.append(tuple(position(t, -1 + 2 * j / width_steps)))
    for i in range(length_steps):
        for j in range(width_steps):
            a = i * (width_steps + 1) + j
            faces.append((a, a + width_steps + 1, a + width_steps + 2, a + 1))
            uv_faces.append((
                (i / length_steps, j / width_steps),
                ((i + 1) / length_steps, j / width_steps),
                ((i + 1) / length_steps, (j + 1) / width_steps),
                (i / length_steps, (j + 1) / width_steps),
            ))
    leaf = mesh_object('叶片 · 锯齿边缘与弯曲叶面', vertices, faces, mat, uv_faces)
    solidify = leaf.modifiers.new('叶片厚度', 'SOLIDIFY')
    solidify.thickness = 0.002
    bpy.context.view_layer.objects.active = leaf
    bpy.ops.object.modifier_apply(modifier=solidify.name)

    # Merge main vein + 16 lateral veins into a single mesh (17 draw calls -> 1).
    vein_specs = [
        (
            [position(t, 0) + Vector((0, 0, 0.004)) for t in np.linspace(0, 1, 36)],
            np.linspace(0.010, 0.001, 36),
            8,
        )
    ]
    for start in np.linspace(0.14, 0.80, 8):
        for side in (-1, 1):
            pts = [
                position(start + 0.12 * t, side * 0.90 * t) + Vector((0, 0, 0.003))
                for t in np.linspace(0, 1, 10)
            ]
            vein_specs.append((pts, np.linspace(0.0035, 0.0007, 10), 6))
    merged_tubes('叶脉 · 主脉与侧脉', vein_specs, vein_mat)


def build(config, temp_dir):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)

    skin = material('果皮 · 红色蜡质 PBR', (0.4, 0.014, 0.008), 0.37, 0.16)
    skin_textures(skin, config, temp_dir)
    stem = material('果柄 · 木质棕', (0.095, 0.037, 0.012), 0.78)
    cut = material('果柄切口', (0.29, 0.15, 0.06), 0.86)
    # A little clearcoat is enough to read as waxy; more washes the leaf out to grey.
    leaf = material('叶片 · 深绿', (0.038, 0.15, 0.009), 0.66, 0.03)
    vein = material('叶脉 · 黄绿', (0.14, 0.24, 0.032), 0.55)
    calyx = material('花萼 · 干褐', (0.06, 0.022, 0.008), 0.9, cull=False)

    # Leaf color is a portable image texture, with a lighter center and organic mottling.
    v, u = np.mgrid[0:512, 0:1024].astype(np.float32)
    u /= 1023.0
    v /= 511.0
    center = np.exp(-(((v - 0.5) / 0.08) ** 2))
    noise = np.random.default_rng(config['seed'] + 1).normal(0, 0.003, u.shape).astype(np.float32)
    pixels = np.ones((*u.shape, 4), dtype=np.float32)
    pixels[..., 0] = 0.018 + center * 0.024 + noise
    pixels[..., 1] = 0.09 + center * 0.055 + 0.015 * np.sin(u * 18) + noise
    pixels[..., 2] = 0.004 + center * 0.005
    image_texture(leaf, 'apple-leaf-color', np.clip(pixels, 0, 1), 'Base Color', temp_dir)

    apple_body(skin)

    ts = np.linspace(0, 1, 36)
    points = [
        (0.12 * t * t - 0.028 * math.sin(t * math.pi), 0.018 * math.sin(t * math.pi), 1.68 + 0.57 * t)
        for t in ts
    ]
    tube(
        '果柄 · 连续弯曲与渐细',
        points,
        [0.054 * (1 - 0.43 * t) * (1 + 0.045 * math.sin(t * 33)) for t in ts],
        stem,
        18,
    )
    direction = (Vector(points[-1]) - Vector(points[-2])).normalized()
    tube(
        '果柄顶部切口',
        [Vector(points[-1]), Vector(points[-1]) + direction * 0.002],
        [0.0305, 0.0305],
        cut,
        18,
    )

    # Merge 9 bark ridges into a single mesh (9 draw calls -> 1).
    ridge_specs = []
    for j in range(9):
        angle = TAU * j / 9
        offset_dir = Vector((math.cos(angle), math.sin(angle), 0))
        ridge = [Vector(p) + offset_dir * (0.054 * (1 - 0.43 * t)) for p, t in zip(points, ts)]
        ridge_specs.append((ridge, [0.0035] * len(ridge), 5))
    merged_tubes('果柄纵纹', ridge_specs, cut)

    # Petiole: bridges the stem tip to the leaf base.
    blade_root = Vector((0.045, 0.012, 2.105))
    tip = Vector(points[-1])
    petiole = [
        tip.lerp(blade_root, t) + Vector((0, 0, 0.028 * math.sin(math.pi * t)))
        for t in np.linspace(0, 1, 12)
    ]
    tube('叶柄 · 连接果柄与叶片', petiole, np.linspace(0.021, 0.011, 12), stem, 10)
    build_leaf(leaf, vein)

    # Merge 5 calyx sepals into a single mesh (5 draw calls -> 1).
    calyx_verts, calyx_faces = [], []
    for j in range(5):
        a = TAU * j / 5
        base = len(calyx_verts)
        calyx_verts.extend([
            (0.0, 0.0, 0.135),
            (0.060 * math.cos(a - 0.45), 0.060 * math.sin(a - 0.45), 0.12),
            (0.17 * math.cos(a), 0.17 * math.sin(a), 0.088),
            (0.060 * math.cos(a + 0.45), 0.060 * math.sin(a + 0.45), 0.12),
        ])
        calyx_faces.append((base, base + 3, base + 2, base + 1))
    mesh_object('底部花萼', calyx_verts, calyx_faces, calyx)

    objects = list(bpy.context.scene.objects)
    # Put the lowest modeled point on Z=0; glTF exporter converts Z-up to Y-up.
    floor = min((obj.matrix_world @ v.co).z for obj in objects for v in obj.data.vertices)
    for obj in objects:
        obj.location.z -= floor
    return objects


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def studio(folder, name, skip_preview=False):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.render.threads_mode = 'AUTO_DETECT'
    scene.cycles.samples = 48
    scene.cycles.use_adaptive_sampling = True
    scene.cycles.adaptive_threshold = 0.02
    scene.cycles.use_denoising = getattr(bpy.app.build_options, 'openimagedenoise', False)
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 1200
    scene.render.resolution_percentage = 100
    scene.world.color = (0.18, 0.18, 0.18)
    scene.view_settings.view_transform = 'AgX'

    ground_mat = material('Studio / warm stone', (0.30, 0.28, 0.24), 0.85)
    bpy.ops.mesh.primitive_plane_add(size=200)
    ground = bpy.context.object
    ground.name = 'Studio / ground (not exported)'
    ground.data.materials.append(ground_mat)
    ground.location.z = -0.015

    bpy.ops.object.camera_add(location=(3.25, -5.5, 3.0))
    camera = bpy.context.object
    camera.name = 'Studio / camera (not exported)'
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 3.15
    aim(camera, (0, 0, 1.1))
    scene.camera = camera

    for label, location, energy, size, color in [
        ('key', (-3, -4, 6), 520, 4, (1, 0.90, 0.78)),
        ('fill', (4, -1, 3), 200, 3, (0.78, 0.87, 1)),
        ('rim', (1, 4, 5), 650, 3, (1, 0.95, 0.83)),
    ]:
        bpy.ops.object.light_add(type='AREA', location=location)
        light = bpy.context.object
        light.name = f'Studio / {label} (not exported)'
        light.data.energy, light.data.shape, light.data.size = energy, 'DISK', size
        light.data.color = color
        aim(light, (0, 0, 1))

    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = str(folder / f'{name}.png')
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / f'{name}.blend'))
    if not skip_preview:
        bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--config', type=Path, default=ROOT / 'models/apple.json')
    parser.add_argument('--output', type=Path, default=ROOT / 'output')
    parser.add_argument('--skip-preview', action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

    config = load_config(args.config)
    folder = args.output.resolve()
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{config['id']}-{config['version']}"

    # A failed rebuild must not leave an older preview/source eligible for packaging.
    for extension in ['blend', 'blend1', 'glb', 'png', 'json', 'zip']:
        (folder / f'{name}.{extension}').unlink(missing_ok=True)
    (folder / 'SHA256SUMS').unlink(missing_ok=True)

    with tempfile.TemporaryDirectory(prefix=f"{config['id']}-textures-") as temp_dir:
        objects = build(config, temp_dir)
        triangles = 0
        for obj in objects:
            obj.data.calc_loop_triangles()
            triangles += len(obj.data.loop_triangles)
        materials = {mat.name for obj in objects for mat in obj.data.materials}
        if not 0 < triangles < config['triangleBudget']:
            raise SystemExit(f'Triangle budget exceeded: {triangles}')
        if len(materials) > config['materialBudget']:
            raise SystemExit(f'Material budget exceeded: {sorted(materials)}')

        bpy.ops.object.select_all(action='DESELECT')
        for obj in objects:
            obj.select_set(True)
        bpy.context.view_layer.objects.active = objects[0]

        export_kwargs = dict(
            filepath=str(folder / f'{name}.glb'),
            export_format='GLB',
            use_selection=True,
            export_yup=True,
            export_apply=True,
            export_cameras=False,
            export_lights=False,
            export_materials='EXPORT',
            export_image_format=config.get('imageFormat', 'JPEG'),
            export_image_quality=int(config.get('imageQuality', 88)),
        )
        bpy.ops.export_scene.gltf(**export_kwargs)

        metadata = {
            **config,
            'tag': name,
            'generator': f'Blender {bpy.app.version_string}',
            'triangles': triangles,
            'meshes': len(objects),
            'materials': len(materials),
            'coordinateSystem': 'Y-up (glTF)',
            'files': {
                'glb': f'{name}.glb',
                'blend': f'{name}.blend',
                'preview': f'{name}.png',
            },
        }
        (folder / f'{name}.json').write_text(
            json.dumps(metadata, ensure_ascii=False, indent=2) + '\n'
        )
        studio(folder, name, skip_preview=args.skip_preview)
        print(f'MODEL_BUILD_OK {json.dumps(metadata, ensure_ascii=False)}')


if __name__ == '__main__':
    main()
