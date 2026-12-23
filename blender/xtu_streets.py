"""Run on the phase 8 blend. Preserve every terrain vertex and building transform."""
from pathlib import Path
import bpy
import json
from mathutils import Vector
from math import radians

out=Path(__file__).resolve().parents[1]/'output/xtu-streets'
spec=json.loads((out/'streets.json').read_text('utf8'))
scene=bpy.context.scene

plants=json.loads((out.parent/'xtu-landscape/landscape.json').read_text('utf8'))
locations={(key,round(x,2),round(y,2)) for key,x,y,*_ in (plants['items'][i] for i in spec['remove'])}
removed=[o for o in scene.objects if o.type=='MESH' and (o.data.name,round(o.location.x,2),round(o.location.y,2)) in locations]
assert len(removed)==len(locations),(len(removed),len(locations))
for obj in removed:bpy.data.objects.remove(obj,do_unlink=True)
root=bpy.data.collections.new('校园道路与设施')
scene.collection.children.link(root)
collections={}
materials={}
for key,color in spec['materials'].items():
    m=bpy.data.materials.new('道路 · '+key)
    rgb=tuple((v/255/12.92 if v<=10 else ((v/255+.055)/1.055)**2.4) for v in bytes.fromhex(color[1:]))
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color=(*rgb,1)
    shader.inputs['Roughness'].default_value=.78
    materials[key]=m

for name,title in dict(paving='路面及标线',lamp='路灯',bench='长椅',sign='标牌',car='车辆').items():
    col=collections[name]=bpy.data.collections.new(title)
    root.children.link(col)
meshes={}
for key,model in spec['models'].items():
    data=meshes[key]=bpy.data.meshes.new(key)
    data.from_pydata(model['v'],[],[f[1:] for f in model['faces']])
    ids=list(dict.fromkeys(f[0] for f in model['faces']))
    for k in ids:data.materials.append(materials[k])
    data.polygons.foreach_set('material_index',[ids.index(f[0]) for f in model['faces']])
    data.update()
    assert not data.validate(),key
for key,x,y,z,s,angle in spec['items']:
    obj=bpy.data.objects.new(key,meshes[key])
    collections[spec['models'][key]['group']].objects.link(obj)
    obj.location=(x,y,z)
    obj.rotation_euler.z=angle
    obj.scale=(s,s,s)
bpy.ops.object.select_all(action='DESELECT')
for o in root.all_objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'streets.glb'),export_format='GLB',use_selection=True,export_texcoords=False)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=str(out/'campus.glb'),export_format='GLB',export_texcoords=False)

scene.cycles.samples=8
for key,(eye,aim) in spec['views'].items():
    cam=bpy.data.objects.new('街道 · '+key,bpy.data.cameras.new(key))
    scene.collection.objects.link(cam)
    cam.location=eye
    cam.rotation_euler=(Vector(aim)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=26
    cam.data.clip_end=6000
scene.camera=bpy.data.objects['街道 · street']
scene.render.filepath='//street.png'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'campus.blend'),relative_remap=False)
for key in spec['views']:
    scene.camera=bpy.data.objects['街道 · '+key]
    scene.render.filepath=str(out/(key+'.png'))
    bpy.ops.render.render(write_still=True)
