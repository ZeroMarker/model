"""Build a release-ready apple in Blender; no dependency on the legacy JS model.

blender --background --python-exit-code 1 --python blender/apple.py -- --output output
"""
import argparse
import json
import math
from pathlib import Path
import sys

import bpy
import numpy as np
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
CONFIG = json.loads((ROOT / "models/apple.json").read_text())
TAU = math.tau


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


def image_texture(mat, name, pixels, socket, folder, non_color=False):
    height, width = pixels.shape[:2]
    image = bpy.data.images.new(name, width=width, height=height, alpha=False)
    if non_color:
        image.colorspace_settings.name = 'Non-Color'
    image.pixels.foreach_set(pixels.astype(np.float32).ravel())
    image.filepath_raw = str(folder / f'{name}.png')
    image.file_format = 'PNG'
    image.save()
    image.pack()
    node = mat.node_tree.nodes.new('ShaderNodeTexImage')
    node.image = image
    mat.node_tree.links.new(node.outputs['Color'], mat.node_tree.nodes.get('Principled BSDF').inputs[socket])


def skin_textures(mat, folder):
    """Deterministic image maps survive GLB export, including pores and lenticels."""
    size = CONFIG['textureSize']
    rng = np.random.default_rng(CONFIG['seed'])
    v, u = np.mgrid[0:size, 0:size].astype(np.float32) / size
    angle = u * TAU
    streak = np.sin(angle * 37 + 1.7 * np.sin(v * 12) + np.sin(angle * 7))
    fine = np.sin(angle * 113 + np.sin(v * 23) * 2)
    blush = 0.5 + 0.5 * np.sin(angle + np.sin(v * 5) * 0.3)
    warmth = np.clip((blush - 0.55) * 1.3 + streak * 0.075, 0, 0.5)
    grain = rng.normal(0, 0.008, (size, size))
    rgb = np.empty((size, size, 4), dtype=np.float32)
    # Linear RGB: image.save encodes the color map as sRGB.
    rgb[..., 0] = 0.30 + 0.12 * blush + 0.013 * streak + 0.005 * fine + grain
    rgb[..., 1] = 0.012 + 0.095 * warmth + 0.002 * fine + grain * 0.18
    rgb[..., 2] = 0.009 + 0.010 * warmth + grain * 0.15
    rgb[..., 3] = 1
    rough = np.clip(0.37 + 0.014 * streak + grain * 0.7, 0.32, 0.43)
    # Paint small, irregular cream lenticels into the skin instead of floating spheres.
    for _ in range(2300):
        x = int(rng.integers(0, size))
        y = int(rng.integers(int(size * 0.08), int(size * 0.92)))
        rx, ry = rng.uniform(0.7, 2.1), rng.uniform(0.7, 1.7)
        reach = 5
        xx = np.arange(x - reach, x + reach + 1) % size
        yy = np.arange(max(0, y - reach), min(size, y + reach + 1))
        dx = np.arange(-reach, reach + 1)[None, :] / rx
        dy = (yy[:, None] - y) / ry
        mask = np.exp(-(dx * dx + dy * dy) * 1.5) * rng.uniform(0.2, 0.65)
        area = rgb[np.ix_(yy, xx)]
        area[..., :3] = area[..., :3] * (1 - mask[..., None]) + np.array([0.58, 0.34, 0.12]) * mask[..., None]
        rgb[np.ix_(yy, xx)] = area
        rough[np.ix_(yy, xx)] += mask * 0.08
    image_texture(mat, 'apple-skin-color', np.clip(rgb, 0, 1), 'Base Color', folder)
    rough_rgba = np.ones_like(rgb)
    rough_rgba[..., :3] = rough[..., None]
    image_texture(mat, 'apple-skin-roughness', rough_rgba, 'Roughness', folder, True)


def mesh_object(name, vertices, faces, mat, uv_faces=None):
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat)
    for polygon in mesh.polygons:
        polygon.use_smooth = True
    if uv_faces:
        uv = mesh.uv_layers.new(name='UVMap')
        for polygon, coords in zip(mesh.polygons, uv_faces):
            for loop, coord in zip(polygon.loop_indices, coords):
                uv.data[loop].uv = coord
    return obj


def apple_body(mat):
    columns, rows = 160, 112
    vertices, faces, uvs = [], [], []
    def surface(t, a):
        # Broad shoulders, narrower heel, asymmetric five-lobed crown and real dimples.
        s, c = math.sin(t), math.cos(t)
        radius = 0.98 * s * (1 + 0.13 * c)
        radius *= 1 + 0.021 * math.cos(5 * a + 0.25) * (abs(c) ** 3) + 0.009 * math.sin(3 * a + t)
        z = 1.00 + 0.94 * c
        z -= 0.245 * math.exp(-(t / 0.24) ** 2)
        z += 0.095 * math.exp(-((math.pi - t) / 0.22) ** 2)
        z += 0.028 * math.cos(5 * a + 0.25) * s * abs(c) ** 5
        return (radius * math.cos(a), radius * math.sin(a) * 0.97, z)
    vertices.append(surface(0, 0))
    for row in range(1, rows):
        for col in range(columns):
            vertices.append(surface(math.pi * row / rows, TAU * col / columns))
    bottom = len(vertices)
    vertices.append(surface(math.pi, 0))
    for col in range(columns):
        nxt = (col + 1) % columns
        faces.append((0, 1 + col, 1 + nxt))
        uvs.append((((col + .5) / columns, 1), (col / columns, 1 - 1 / rows), ((col + 1) / columns, 1 - 1 / rows)))
    for row in range(rows - 2):
        for col in range(columns):
            nxt = (col + 1) % columns
            a, b = 1 + row * columns + col, 1 + row * columns + nxt
            faces.append((a, a + columns, b + columns, b))
            uvs.append(((col / columns, 1 - (row + 1) / rows), (col / columns, 1 - (row + 2) / rows), ((col + 1) / columns, 1 - (row + 2) / rows), ((col + 1) / columns, 1 - (row + 1) / rows)))
    for col in range(columns):
        a = 1 + (rows - 2) * columns + col
        b = 1 + (rows - 2) * columns + (col + 1) % columns
        faces.append((a, bottom, b))
        uvs.append(((col / columns, 1 / rows), ((col + .5) / columns, 0), ((col + 1) / columns, 1 / rows)))
    return mesh_object('果身 · 五瓣果肩与双端果洼', vertices, faces, mat, uvs)


def tube(name, points, radii, mat, sides=12):
    vertices, faces = [], []
    points = [Vector(p) for p in points]
    for i, point in enumerate(points):
        tangent = (points[min(i + 1, len(points) - 1)] - points[max(i - 1, 0)]).normalized()
        reference = Vector((0, 1, 0)) if abs(tangent.y) < .9 else Vector((1, 0, 0))
        normal = tangent.cross(reference).normalized()
        binormal = tangent.cross(normal).normalized()
        for side in range(sides):
            angle = TAU * side / sides
            vertices.append(point + (normal * math.cos(angle) + binormal * math.sin(angle)) * float(radii[i]))
    for i in range(len(points) - 1):
        for j in range(sides):
            a = i * sides + j
            b = i * sides + (j + 1) % sides
            faces.append((a, b, b + sides, a + sides))
    faces.extend([tuple(reversed(range(sides))), tuple((len(points) - 1) * sides + i for i in range(sides))])
    return mesh_object(name, vertices, faces, mat)


def build_leaf(mat, vein_mat):
    def position(t, across):
        width = 0.205 * math.sin(math.pi * t) ** .8 * (1 + .028 * math.sin(t * math.pi * 32))
        return Vector((.045 + .94 * t, .012 + .12 * math.sin(t * 2.7) + across * width,
                       2.105 + .15 * math.sin(t * 2.8) + .04 * t - .06 * across * across * math.sin(math.pi * t) + .16 * across * math.sin(math.pi * t) + .025 * across * t))
    vertices, faces, uv_faces = [], [], []
    length_steps, width_steps = 48, 12
    # Inset end sections keep nondegenerate quads; explicit pointed ends close the blade.
    for i in range(length_steps + 1):
        t = .003 + .994 * i / length_steps
        for j in range(width_steps + 1):
            vertices.append(position(t, -1 + 2 * j / width_steps))
    for i in range(length_steps):
        for j in range(width_steps):
            a = i * (width_steps + 1) + j
            faces.append((a, a + width_steps + 1, a + width_steps + 2, a + 1))
            uv_faces.append(((i / length_steps, j / width_steps), ((i + 1) / length_steps, j / width_steps), ((i + 1) / length_steps, (j + 1) / width_steps), (i / length_steps, (j + 1) / width_steps)))
    leaf = mesh_object('叶片 · 锯齿边缘与弯曲叶面', vertices, faces, mat, uv_faces)
    solidify = leaf.modifiers.new('叶片厚度', 'SOLIDIFY')
    solidify.thickness = .002
    bpy.context.view_layer.objects.active = leaf
    bpy.ops.object.modifier_apply(modifier=solidify.name)
    points = [position(t, 0) + Vector((0, 0, .004)) for t in np.linspace(0, 1, 40)]
    tube('叶片主脉', points, np.linspace(.010, .001, 40), vein_mat, 8)
    for i, start in enumerate(np.linspace(.14, .80, 8)):
        for side in [-1, 1]:
            points = [position(start + .12 * t, side * .90 * t) + Vector((0, 0, .003)) for t in np.linspace(0, 1, 10)]
            tube(f'叶片侧脉_{i}_{side}', points, np.linspace(.0035, .0007, 10), vein_mat, 6)


def build(folder):
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    skin = material('果皮 · 红色蜡质 PBR', (.4, .014, .008), .37, .16)
    skin_textures(skin, folder)
    stem = material('果柄 · 木质棕', (.095, .037, .012), .78)
    cut = material('果柄切口', (.29, .15, .06), .86)
    # A little clearcoat is enough to read as waxy; more washes the leaf out to grey.
    leaf = material('叶片 · 深绿', (.038, .15, .009), .66, .03)
    vein = material('叶脉 · 黄绿', (.14, .24, .032), .55)
    calyx = material('花萼 · 干褐', (.06, .022, .008), .9, cull=False)
    # Leaf color is a portable image texture, with a lighter center and organic mottling.
    v, u = np.mgrid[0:512, 0:1024].astype(np.float32)
    u /= 1023
    v /= 511
    center = np.exp(-((v - .5) / .08) ** 2)
    noise = np.random.default_rng(CONFIG['seed'] + 1).normal(0, .003, u.shape)
    pixels = np.ones((*u.shape, 4), dtype=np.float32)
    pixels[..., 0] = .018 + center * .024 + noise
    pixels[..., 1] = .09 + center * .055 + .015 * np.sin(u * 18) + noise
    pixels[..., 2] = .004 + center * .005
    image_texture(leaf, 'apple-leaf-color', np.clip(pixels, 0, 1), 'Base Color', folder)
    body = apple_body(skin)
    points = [(0.12 * t * t - .028 * math.sin(t * math.pi), .018 * math.sin(t * math.pi), 1.68 + .57 * t) for t in np.linspace(0, 1, 40)]
    tube('果柄 · 连续弯曲与渐细', points, [.054 * (1 - .43 * t) * (1 + .045 * math.sin(t * 33)) for t in np.linspace(0, 1, 40)], stem, 20)
    direction = (Vector(points[-1]) - Vector(points[-2])).normalized()
    tube('果柄顶部切口', [Vector(points[-1]), Vector(points[-1]) + direction * .002], [.0305, .0305], cut, 20)
    # Fine raised bark ridges follow the bend.
    for j in range(9):
        angle = TAU * j / 9
        ridge = [Vector(p) + Vector((math.cos(angle), math.sin(angle), 0)) * (.054 * (1 - .43 * t)) for p, t in zip(points, np.linspace(0, 1, 40))]
        # Thick enough to survive a 1200px render; thinner ridges read as noise.
        tube(f'果柄纵纹_{j}', ridge, [.0035] * len(ridge), cut, 5)
    # Petiole: bridges the stem tip to the leaf base so the blade is carried by
    # the stem instead of touching it at a single point.
    blade_root = Vector((.045, .012, 2.105))
    tip = Vector(points[-1])
    petiole = [tip.lerp(blade_root, t) + Vector((0, 0, .028 * math.sin(math.pi * t))) for t in np.linspace(0, 1, 12)]
    tube('叶柄 · 连接果柄与叶片', petiole, np.linspace(.021, .011, 12), stem, 10)
    build_leaf(leaf, vein)
    for j in range(5):
        a = TAU * j / 5
        vertices = [(0, 0, .135), (.060 * math.cos(a - .45), .060 * math.sin(a - .45), .12), (.17 * math.cos(a), .17 * math.sin(a), .088), (.060 * math.cos(a + .45), .060 * math.sin(a + .45), .12)]
        mesh_object(f'底部花萼_{j}', vertices, [(0, 3, 2, 1)], calyx)
    objects = list(bpy.context.scene.objects)
    # Put the lowest modeled point on Z=0; glTF exporter converts Z-up to Y-up.
    floor = min((obj.matrix_world @ v.co).z for obj in objects for v in obj.data.vertices)
    for obj in objects:
        obj.location.z -= floor
    return objects


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def studio(folder, name):
    scene = bpy.context.scene
    scene.render.engine = 'CYCLES'
    scene.render.threads_mode = 'FIXED'
    scene.render.threads = 8
    scene.cycles.samples = 48
    scene.cycles.use_denoising = getattr(bpy.app.build_options, 'openimagedenoise', False)
    scene.render.resolution_x = 1200
    scene.render.resolution_y = 1200
    scene.render.resolution_percentage = 100
    scene.world.color = (.18, .18, .18)
    scene.view_settings.view_transform = 'AgX'
    ground_mat = material('Studio / warm stone', (.30, .28, .24), .85)
    bpy.ops.mesh.primitive_plane_add(size=200)
    ground = bpy.context.object
    ground.name = 'Studio / ground (not exported)'
    ground.data.materials.append(ground_mat)
    ground.location.z = -.015
    bpy.ops.object.camera_add(location=(3.25, -5.5, 3.0))
    camera = bpy.context.object
    camera.name = 'Studio / camera (not exported)'
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = 3.15
    aim(camera, (0, 0, 1.1))
    scene.camera = camera
    for label, location, energy, size, color in [
        ('key', (-3, -4, 6), 520, 4, (1, .90, .78)),
        ('fill', (4, -1, 3), 200, 3, (.78, .87, 1)),
        ('rim', (1, 4, 5), 650, 3, (1, .95, .83)),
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
    bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--output', type=Path, default=ROOT / 'output')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    folder = args.output.resolve()
    folder.mkdir(parents=True, exist_ok=True)
    name = f"apple-{CONFIG['version']}"
    # A failed rebuild must not leave an older preview/source eligible for packaging.
    for extension in ['blend', 'blend1', 'glb', 'png', 'json', 'zip']:
        (folder / f'{name}.{extension}').unlink(missing_ok=True)
    (folder / 'SHA256SUMS').unlink(missing_ok=True)
    objects = build(folder)
    triangles = 0
    for obj in objects:
        obj.data.calc_loop_triangles()
        triangles += len(obj.data.loop_triangles)
    materials = {mat.name for obj in objects for mat in obj.data.materials}
    if not 0 < triangles < CONFIG['triangleBudget']:
        raise SystemExit(f'Triangle budget exceeded: {triangles}')
    if len(materials) > CONFIG['materialBudget']:
        raise SystemExit(f'Material budget exceeded: {sorted(materials)}')
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.export_scene.gltf(filepath=str(folder / f'{name}.glb'), export_format='GLB', use_selection=True, export_yup=True, export_apply=True, export_cameras=False, export_lights=False, export_materials='EXPORT')
    metadata = {**CONFIG, 'tag': name, 'generator': f'Blender {bpy.app.version_string}', 'triangles': triangles, 'meshes': len(objects), 'materials': len(materials), 'coordinateSystem': 'Y-up (glTF)', 'files': {'glb': f'{name}.glb', 'blend': f'{name}.blend', 'preview': f'{name}.png'}}
    (folder / f'{name}.json').write_text(json.dumps(metadata, ensure_ascii=False, indent=2) + '\n')
    studio(folder, name)
    print(f'APPLE_BUILD_OK {json.dumps(metadata, ensure_ascii=False)}')


if __name__ == '__main__':
    main()
