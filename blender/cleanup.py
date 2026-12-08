"""Generic Blender 4.x cleanup & normalization pipeline for imported 3D meshes.

Turns raw Image-to-3D / Video-to-3D / photogrammetry outputs (.glb, .gltf, .obj,
.fbx, .ply, .stl) into repository-compliant assets:
- Z-up centered on X/Y, resting on Z=0, normalized to targetHeight
- Outward-consistent normals and automatic decimation within triangleBudget
- Self-contained GLB (Y-up, embedded PBR textures, no studio cameras/lights)
- Packaged .blend + 1200x1200 Cycles preview PNG + manifest JSON
"""

import argparse
import json
from pathlib import Path
import sys

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]


def load_config(path: Path) -> dict:
    return json.loads(path.read_text(encoding='utf-8'))


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def import_mesh(input_path: Path):
    ext = input_path.suffix.lower()
    if ext in {'.glb', '.gltf'}:
        bpy.ops.import_scene.gltf(filepath=str(input_path))
    elif ext == '.obj':
        bpy.ops.wm.obj_import(filepath=str(input_path))
    elif ext == '.fbx':
        bpy.ops.import_scene.fbx(filepath=str(input_path))
    elif ext == '.ply':
        bpy.ops.wm.ply_import(filepath=str(input_path))
    elif ext == '.stl':
        bpy.ops.wm.stl_import(filepath=str(input_path))
    else:
        raise SystemExit(f'Unsupported input mesh format: {ext}')


def collect_and_clean_meshes(config: dict):
    # Bake parent transforms into meshes, then remove non-mesh objects.
    bpy.ops.object.select_all(action='DESELECT')
    meshes = [obj for obj in list(bpy.data.objects) if obj.type == 'MESH']
    if not meshes:
        raise SystemExit('Imported file contains no mesh objects.')

    for obj in meshes:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.parent_clear(type='CLEAR_KEEP_TRANSFORM')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

    for obj in list(bpy.data.objects):
        if obj.type != 'MESH':
            bpy.data.objects.remove(obj, do_unlink=True)

    meshes = [obj for obj in bpy.data.objects if obj.type == 'MESH']

    # Optional automatic decimation if total triangles exceed budget.
    total_tris = count_triangles(meshes)
    budget = int(config['triangleBudget'])
    if total_tris >= budget:
        target_tris = int(budget * 0.92)
        ratio = max(0.02, min(0.95, target_tris / total_tris))
        for obj in meshes:
            mod = obj.modifiers.new(name='BudgetDecimate', type='DECIMATE')
            mod.ratio = ratio
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=mod.name)

    # Ensure consistent normals and at least one Principled BSDF material.
    fallback_mat = None
    for obj in meshes:
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.mode_set(mode='EDIT')
        bpy.ops.mesh.select_all(action='SELECT')
        bpy.ops.mesh.normals_make_consistent(inside=False)
        bpy.ops.object.mode_set(mode='OBJECT')

        if not obj.data.materials:
            if fallback_mat is None:
                fallback_mat = make_material('Surface / default', (0.72, 0.72, 0.72), 0.55)
            obj.data.materials.append(fallback_mat)

    # Compute combined world-space bounding box and normalize position/scale.
    min_pt, max_pt = world_bounds(meshes)
    size = max_pt - min_pt
    height = max(size.z, 1e-6)
    target_height = config.get('targetHeight', 2.0)
    scale_factor = (float(target_height) / height) if target_height else 1.0

    center_x = (min_pt.x + max_pt.x) * 0.5
    center_y = (min_pt.y + max_pt.y) * 0.5
    min_z = min_pt.z

    for obj in meshes:
        for vert in obj.data.vertices:
            vert.co.x = (vert.co.x - center_x) * scale_factor
            vert.co.y = (vert.co.y - center_y) * scale_factor
            vert.co.z = (vert.co.z - min_z) * scale_factor
        obj.data.update()

    try:
        bpy.ops.file.pack_all()
    except RuntimeError:
        pass

    return meshes


def count_triangles(meshes) -> int:
    total = 0
    for obj in meshes:
        obj.data.calc_loop_triangles()
        total += len(obj.data.loop_triangles)
    return total


def world_bounds(meshes):
    xs, ys, zs = [], [], []
    for obj in meshes:
        for corner in obj.bound_box:
            pt = obj.matrix_world @ Vector(corner)
            xs.append(pt.x)
            ys.append(pt.y)
            zs.append(pt.z)
    return Vector((min(xs), min(ys), min(zs))), Vector((max(xs), max(ys), max(zs)))


def make_material(name: str, base_color, roughness: float):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if bsdf:
        bsdf.inputs['Base Color'].default_value = (*base_color, 1.0)
        bsdf.inputs['Roughness'].default_value = roughness
    return mat


def aim(obj, target):
    obj.rotation_euler = (Vector(target) - obj.location).to_track_quat('-Z', 'Y').to_euler()


def studio(folder: Path, name: str, meshes, skip_preview=False):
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
    if scene.world is None:
        scene.world = bpy.data.worlds.new('World')
    scene.world.color = (0.18, 0.18, 0.18)
    scene.view_settings.view_transform = 'AgX'

    min_pt, max_pt = world_bounds(meshes)
    size = max_pt - min_pt
    extent = max(size.x, size.y, size.z, 0.1)
    mid_z = (min_pt.z + max_pt.z) * 0.5

    ground_mat = make_material('Studio / warm stone', (0.30, 0.28, 0.24), 0.85)
    bpy.ops.mesh.primitive_plane_add(size=extent * 80.0)
    ground = bpy.context.object
    ground.name = 'Studio / ground (not exported)'
    ground.data.materials.append(ground_mat)
    ground.location.z = -0.015

    bpy.ops.object.camera_add(location=(extent * 1.6, -extent * 2.6, extent * 1.45))
    camera = bpy.context.object
    camera.name = 'Studio / camera (not exported)'
    camera.data.type = 'ORTHO'
    camera.data.ortho_scale = extent * 1.55
    aim(camera, (0, 0, mid_z))
    scene.camera = camera

    for label, offset, energy, light_size, color in [
        ('key', (-1.5, -2.0, 3.0), 520, 2.0, (1.0, 0.90, 0.78)),
        ('fill', (2.0, -0.5, 1.5), 200, 1.5, (0.78, 0.87, 1.0)),
        ('rim', (0.5, 2.0, 2.5), 650, 1.5, (1.0, 0.95, 0.83)),
    ]:
        loc = tuple(v * extent for v in offset)
        bpy.ops.object.light_add(type='AREA', location=loc)
        light = bpy.context.object
        light.name = f'Studio / {label} (not exported)'
        light.data.energy = energy * (extent / 2.0) ** 2
        light.data.shape = 'DISK'
        light.data.size = light_size * extent
        light.data.color = color
        aim(light, (0, 0, mid_z))

    scene.render.image_settings.file_format = 'PNG'
    scene.render.filepath = str(folder / f'{name}.png')
    bpy.ops.wm.save_as_mainfile(filepath=str(folder / f'{name}.blend'))
    if not skip_preview:
        bpy.ops.render.render(write_still=True)


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument('--input', type=Path, required=True)
    parser.add_argument('--config', type=Path, required=True)
    parser.add_argument('--output', type=Path, default=ROOT / 'output')
    parser.add_argument('--skip-preview', action='store_true')
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])

    input_path = args.input if args.input.is_absolute() else (ROOT / args.input)
    if not input_path.is_file():
        raise SystemExit(f'Input mesh not found: {input_path}')

    config = load_config(args.config)
    folder = args.output.resolve()
    folder.mkdir(parents=True, exist_ok=True)
    name = f"{config['id']}-{config['version']}"

    for extension in ['blend', 'blend1', 'glb', 'png', 'json', 'zip']:
        (folder / f'{name}.{extension}').unlink(missing_ok=True)
    (folder / 'SHA256SUMS').unlink(missing_ok=True)

    clear_scene()
    import_mesh(input_path)
    objects = collect_and_clean_meshes(config)

    triangles = count_triangles(objects)
    materials = {mat.name for obj in objects for mat in obj.data.materials if mat}
    if not 0 < triangles < int(config['triangleBudget']):
        raise SystemExit(f'Triangle budget exceeded: {triangles}')
    if len(materials) > int(config['materialBudget']):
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
    if config.get('draco'):
        export_kwargs['export_draco_mesh_compression_enable'] = True
    bpy.ops.export_scene.gltf(**export_kwargs)

    metadata = {
        **config,
        'tag': name,
        'source': 'imported-mesh',
        'sourceFile': str(args.input),
        'generator': f'Blender {bpy.app.version_string} (cleanup)',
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
        json.dumps(metadata, ensure_ascii=False, indent=2) + '\n',
        encoding='utf-8',
    )
    studio(folder, name, objects, skip_preview=args.skip_preview)
    print(f'MODEL_BUILD_OK {json.dumps(metadata, ensure_ascii=False)}')


if __name__ == '__main__':
    main()
