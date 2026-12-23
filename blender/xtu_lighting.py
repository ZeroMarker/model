"""Run on the phase 9 blend. Frame 1 daylight, frame 2 blue hour."""
import bpy, random, math
from pathlib import Path
from mathutils import Vector
out=Path(__file__).resolve().parents[1]/'output/xtu-lighting'
out.mkdir(exist_ok=True)
scene=bpy.context.scene
scene.frame_start=1
scene.frame_end=2
scene.cycles.samples=12
scene.cycles.use_denoising=True
scene.render.resolution_percentage=90
scene.render.film_transparent=False
def pair(item,prop,a,b):
    for frame,value in [(1,a),(2,b)]:
        setattr(item,prop,value)
        item.keyframe_insert(data_path=prop,frame=frame)
def shader(m):
    return m.node_tree.nodes.get('Principled BSDF')
def emission(m,c,strength):
    bs=shader(m)
    bs.inputs['Emission Color'].default_value=(*c,1)
    pair(bs.inputs['Emission Strength'],'default_value',0.,strength)
sun=next(o for o in scene.objects if o.type=='LIGHT' and o.data.type=='SUN')
sun.rotation_euler=tuple(map(math.radians,[49,-23,-18]))
sun.data.angle=.045
pair(sun.data,'energy',4.2,.23)
pair(sun.data,'color',(1,.88,.69),(.48,.62,1))
world=scene.world.node_tree
bg=world.nodes.get('Background')
def link(a,b):world.links.new(a,b)
coords=world.nodes.new('ShaderNodeTexCoord')
xyz=world.nodes.new('ShaderNodeSeparateXYZ')
link(coords.outputs['Normal'],xyz.inputs[0])
alt=world.nodes.new('ShaderNodeMath')
alt.operation='ABSOLUTE'
link(xyz.outputs[2],alt.inputs[0])
ramp=world.nodes.new('ShaderNodeValToRGB')
link(alt.outputs[0],ramp.inputs[0])
link(ramp.outputs[0],bg.inputs['Color'])
lo,hi=ramp.color_ramp.elements
hi.position=.65
pair(lo,'color',(.89,.92,1,1),(.16,.23,.48,1))
pair(hi,'color',(.19,.47,.91,1),(.009,.022,.085,1))
pair(bg.inputs['Strength'],'default_value',.87,.32)
m=bpy.data.materials['Lake']
bs=shader(m)
bs.inputs['Base Color'].default_value=(.017,.119,.14,1)
bs.inputs['Metallic'].default_value=.49
bs.inputs['Roughness'].default_value=.145
nodes=m.node_tree.nodes
noise=nodes.new('ShaderNodeTexNoise')
noise.inputs['Scale'].default_value=2.6
bump=nodes.new('ShaderNodeBump')
bump.inputs['Strength'].default_value=.23
bump.inputs['Distance'].default_value=.037
for a,b in [(nodes.new('ShaderNodeTexCoord').outputs['Object'],noise.inputs['Vector']),(noise.outputs['Fac'],bump.inputs['Height']),(bump.outputs['Normal'],bs.inputs['Normal'])]:
    m.node_tree.links.new(a,b)
lamp=bpy.data.lights.new('路灯 · 暖白','POINT')
lamp.color=(1,.655,.32)
lamp.shadow_soft_size=.34
lamp.use_custom_distance=True
lamp.cutoff_distance=14
pair(lamp,'energy',0.,345.)
group=bpy.data.collections.new('夜间道路照明')
scene.collection.children.link(group)
for o in list(bpy.data.collections['路灯'].objects):
    light=bpy.data.objects.new('灯下光源',lamp)
    group.objects.link(light)
    light.location=o.matrix_world@Vector((0,-1,4.61))
assert len(group.objects)==662
emission(bpy.data.materials['道路 · led'],(1,.73,.37),11.)
rng=random.Random(1958)
lit={}
for k in ['玻璃','天光','立面 · 反光','立面 · 釉面']:
    mat=bpy.data.materials[k].copy()
    mat.name='窗光 · '+k
    emission(mat,(1,.56,.212) if k=='玻璃' else (1,.77,.49),1.65)
    lit[k]=mat
for mesh in {o.data for o in scene.objects if o.type=='MESH' and o.data.name.startswith('精细 · ')}:
    slots={i:m.name for i,m in enumerate(mesh.materials) if m.name in lit}
    for i,k in slots.items():
        idx=len(mesh.materials)
        mesh.materials.append(lit[k])
        for f in mesh.polygons:
            if f.material_index==i and abs(f.normal.z)<.1 and f.area>.25 and rng.random()<.46:
                f.material_index=idx
cam=bpy.data.objects.new('湖上倒影',bpy.data.cameras.new('湖上倒影'))
scene.collection.objects.link(cam)
cam.location=(286,206,7)
cam.rotation_euler=(Vector((267,263,4))-cam.location).to_track_quat('-Z','Y').to_euler()
cam.data.lens=31
cam.data.clip_end=6000
scene.camera=bpy.data.objects['街道 · street']
scene.render.filepath='//street.png'
for frame,label in [(1,'白昼'),(2,'夜景')]:
    scene.timeline_markers.new(label,frame=frame)
scene.frame_set(2)
bpy.ops.wm.save_as_mainfile(filepath=str(out/'campus.blend'),relative_remap=False)
for frame,label in [(2,'night'),(1,'day')]:
    scene.frame_set(frame)
    bpy.ops.export_scene.gltf(filepath=str(out/(label+'.glb')),export_format='GLB',export_texcoords=False,export_animations=False,export_current_frame=True,export_lights=False)
    for key,camera in [('street',bpy.data.objects['街道 · street']),('lake',cam)]:
        scene.camera=camera
        scene.render.filepath=str(out/(key+'-'+label+'.png'))
        bpy.ops.render.render(write_still=True)
