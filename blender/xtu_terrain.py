"""Extract sites or rebuild the terrain in the existing editable campus."""
import bpy
import json
import sys
from pathlib import Path
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = root / 'output/xtu-terrain'
out.mkdir(exist_ok=True)
scene = bpy.context.scene
buildings = [o for k in ('地标建筑','普通楼群') for o in bpy.data.collections[k].objects]
plaza = list(bpy.data.collections['三拱门与铜像广场'].objects)
ground = [o for o in scene.objects if o.type == 'MESH' and o not in buildings+plaza]


def footprint(o):
    return [list((o.matrix_world @ v.co).xy) for v in o.data.vertices[:len(o.data.vertices)//2]]


def extract():
    pads = {}
    for o in buildings:
        verts = [list((o.matrix_world @ v.co).xy) for v in o.data.vertices if v.co.z < .4]
        pads[o.name] = verts
    shapes = [[o.name,o.data.materials[0].name,footprint(o)] for o in ground if o.data.materials[0].name != 'Hill']
    (out/'sites.json').write_text(json.dumps(dict(shapes=shapes,pads=pads),ensure_ascii=False),'utf8')
    print('sites',len(pads),len(shapes))

def rebuild():
    surface=json.loads((out/'surface.json').read_text('utf8'))
    meta=json.loads((out/'terrain.json').read_text('utf8'))
    scene.unit_settings.system='METRIC'
    scene.unit_settings.scale_length=meta['scale']
    scene['elevation_origin_m']=meta['datum_m']
    scene['source']='Copernicus GLO-30, conditioned display surface; georegistration © OpenStreetMap contributors'
    for obj in buildings+ground:
        if obj.name in surface['offsets']:
            obj.location.z=surface['offsets'][obj.name]
        elif obj in ground:
            bpy.data.objects.remove(obj,do_unlink=True)
    terrain=bpy.data.collections.new('校园地形')
    scene.collection.children.link(terrain)
    vertices=surface['vertices']
    layers=surface['layers']
    faces=[f for section in layers.values() for f in section]
    data=bpy.data.meshes.new('共边地形')
    data.from_pydata(vertices,[],faces)
    data.update()
    obj=bpy.data.objects.new('Terrain',data)
    terrain.objects.link(obj)
    for name in layers:
        mat=bpy.data.materials[name]
        if name=='Park':
            mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value=(.34,.52,.32,1)
        data.materials.append(mat)
    data.polygons.foreach_set('material_index',[i for i,key in enumerate(layers) for _ in layers[key]])
    for face in data.polygons:
        face.use_smooth=True
    # Vertical relief edge only around the study boundary.
    from collections import Counter
    counts=Counter(tuple(sorted((a,b))) for f in faces for a,b in zip(f,f[1:]+f[:1]))
    bottom=min(p[2] for p in vertices)-5
    vv,ff=[],[]
    for f in faces:
        for a,b in zip(f,f[1:]+f[:1]):
            if counts[tuple(sorted((a,b)))]!=1:continue
            i=len(vv)
            vv.extend([vertices[a],vertices[b],vertices[b][:2]+[bottom],vertices[a][:2]+[bottom]])
            ff.append((i,i+3,i+2,i+1))
    side=bpy.data.meshes.new('地形剖边')
    side.from_pydata(vv,[],ff)
    side.materials.append(bpy.data.materials['Hill'])
    terrain.objects.link(bpy.data.objects.new('Edge',side))
    for o in scene.objects:
        if o.type=='CAMERA' and o.name in ('lib','office','teach1','teach2','teach3'):
            o.location.z+=surface['offsets'][dict(lib='图书馆',office='综合办公楼',teach1='第一教学楼',teach2='第二教学楼',teach3='第三教学楼')[o.name]]
    def export(file,objs):
        bpy.ops.object.select_all(action='DESELECT')
        for item in objs:item.select_set(True)
        bpy.ops.export_scene.gltf(filepath=str(out/file),export_format='GLB',use_selection=True,export_texcoords=False,export_yup=True)
    export('surface.glb',list(terrain.objects))
    export('campus.glb',[o for o in scene.objects if o.type=='MESH'])
    bpy.ops.object.select_all(action='DESELECT')
    bpy.ops.object.camera_add()
    cam=scene.camera=bpy.context.object
    cam.name='校园地形鸟瞰'
    cam.data.type='ORTHO'
    cam.data.clip_end=6000
    cam.data.ortho_scale=1380
    cam.location=(730,-1260,1010)
    cam.rotation_euler=(Vector((0,262,8))-cam.location).to_track_quat('-Z','Y').to_euler()
    scene.render.resolution_x=1600
    scene.render.resolution_y=1100
    scene.render.filepath='//terrain.png'
    scene.cycles.samples=6
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'campus.blend'),relative_remap=False)
    scene.render.filepath=str(out/'terrain.png')
    bpy.ops.render.render(write_still=True)


if '--extract' in sys.argv:
    extract()
else:
    rebuild()
