"""Run on the phase 6 blend. Preserve every terrain vertex and building transform."""
from pathlib import Path
import bpy
import json
from mathutils import Vector
from math import radians

out=Path(__file__).resolve().parents[1]/'output/xtu-landscape'
spec=json.loads((out/'landscape.json').read_text('utf8'))
scene=bpy.context.scene
# Phase 6 already carries the lakes and athletics tracks on its continuous surface.
for obj in list(scene.objects):
    if obj.type=='MESH' and obj.name!='Terrain' and obj.data.materials[0].name in ('Lake','Track'):
        bpy.data.objects.remove(obj,do_unlink=True)
root=bpy.data.collections.new('校园自然景观')
scene.collection.children.link(root)
collections={}
materials={}
for key,color in spec['materials'].items():
    m=bpy.data.materials.new('自然 · '+key)
    rgb=tuple((v/255/12.92 if v<=10 else ((v/255+.055)/1.055)**2.4) for v in bytes.fromhex(color[1:]))
    m.use_nodes=True
    shader=m.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=m.diffuse_color=(*rgb,1)
    shader.inputs['Roughness'].default_value=.78
    materials[key]=m
for name,title in dict(trees='林木',shrubs='草灌',shore='驳岸和游道',bridge='琴湖栈桥',
                       rocks='岸石',reeds='芦苇',lotus='荷花').items():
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
for key,rgba in [('Lake',(.032,.226,.245,1)),('Park',(.28,.43,.185,1))]:
    shader=bpy.data.materials[key].node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value=rgba
    if key=='Lake':
        shader.inputs['Roughness'].default_value=.23
        shader.inputs['Metallic'].default_value=.15
scene.world.node_tree.nodes.get('Background').inputs['Color'].default_value=(.79,.91,1.,1)
scene.world.node_tree.nodes.get('Background').inputs['Strength'].default_value=.58
sun=next(o for o in scene.objects if o.type=='LIGHT' and o.data.type=='SUN')
sun.rotation_euler=(radians(32),radians(-28),radians(-33))
sun.data.angle=.095
sun.data.energy=3.6
bpy.ops.object.select_all(action='DESELECT')
for o in root.all_objects:o.select_set(True)
bpy.ops.export_scene.gltf(filepath=str(out/'landscape.glb'),export_format='GLB',use_selection=True,export_texcoords=False)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=str(out/'campus.glb'),export_format='GLB',export_texcoords=False)
views=[
    ('qin',(427,89,128),(258,250,1),35),
    ('pond',(-178,87,71),(-112,173,4),34),
    ('lotus',(-118,187,6.2),(-126,200,2.84),49),
    ('xiushan',(300,403,113),(146,523,21),36),
    ('magnolia',(44,134,19),(40,177,13),19),
    ('shore',(286,206,11),(267,263,1),36),
    ('campus',(430,-1175,1320),(-3,267,6),0)]
scene.render.resolution_x=1600
scene.render.resolution_y=1000
scene.cycles.samples=9
for key,eye,aim,lens in views:
    cam=bpy.data.objects.new('景观 · '+key,bpy.data.cameras.new(key))
    scene.collection.objects.link(cam)
    cam.location=eye
    cam.rotation_euler=(Vector(aim)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    cam.data.clip_end=6000
    if lens:cam.data.lens=lens
    else:
        cam.data.type='ORTHO'
        cam.data.ortho_scale=1530
scene.camera=bpy.data.objects['景观 · qin']
scene.render.filepath='//qin.png'
bpy.ops.wm.save_as_mainfile(filepath=str(out/'campus.blend'),relative_remap=False)
for key,*_ in views:
    scene.camera=bpy.data.objects['景观 · '+key]
    scene.render.filepath=str(out/(key+'.png'))
    bpy.ops.render.render(write_still=True)
