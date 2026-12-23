"""XTU proportional massing study. Coordinates are reference pixels, not metres."""
import csv
import math as m
from pathlib import Path

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[1]
out = root / 'output' / 'xtu-buildings'
out.mkdir(parents=True, exist_ok=True)
with (root / 'docs/xtu/points.csv').open(encoding='utf8') as f:
    points = {r['id']: (int(r['u']), int(r['v'])) for r in csv.DictReader(f)}
ox, oy = points['gate']
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = 'NONE'
scene.render.image_settings.file_format = 'PNG'
scene.render.resolution_percentage = 100
scene.render.engine = 'CYCLES'
scene.cycles.samples = 5
scene.cycles.use_denoising = True
scene.world = bpy.data.worlds.new('Sky')
scene.world.color = (.64, .72, .8)
scene.view_settings.view_transform = 'AgX'
scene.view_settings.look = 'AgX - Medium High Contrast'
materials = {}
for name, color in dict(Architecture=(.94,.93,.88), Road=(.33,.4,.43),
                        Park=(.53,.67,.55), Hill=(.33,.51,.39),
                        Track=(.73,.42,.29), Field=(.31,.55,.43),
                        Lake=(.18,.49,.63), Stone=(.82,.79,.7)).items():
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    mat.node_tree.nodes.get('Principled BSDF').inputs['Base Color'].default_value = mat.diffuse_color
    materials[name] = mat
    scene.collection.children.link(bpy.data.collections.new(name))


def mesh(name, verts, faces, kind):
    data = bpy.data.meshes.new(name)
    data.from_pydata([(u-ox, oy-v, z) for u,v,z in verts], [], faces)
    data.update()
    obj = bpy.data.objects.new(name, data)
    bpy.data.collections[kind].objects.link(obj)
    data.materials.append(materials[kind])
    return obj


def slab(name, p, z, kind='Architecture', base=0):
    n = len(p)
    if sum(x*v-y*u for (x,y),(u,v) in zip(p,p[1:]+p[:1])) > 0:
        p = p[::-1]
    faces = [list(reversed(range(n))), list(range(n,2*n))]
    for i in range(n):
        j = (i+1)%n
        faces.append((i,j,j+n,i+n))
    mesh(name, [(x,y,h) for h in (base,z) for x,y in p], faces, kind)


def box(name,x,y,w,d,h,angle=0,kind='Architecture'):
    c,s = m.cos(m.radians(angle)),m.sin(m.radians(angle))
    slab(name, [(x+a*w*c-b*d*s,y+a*w*s+b*d*c)
                for a,b in [(-.5,-.5),(.5,-.5),(.5,.5),(-.5,.5)]], h,kind)


def oval(x,y,w,d):
    return [(x+w*m.cos(i*m.pi/24),y+d*m.sin(i*m.pi/24)) for i in range(48)]


slab('Study boundary',[(0,444),(21,424),(43,395),(100,367),(185,345),(282,352),
 (413,314),(446,240),(453,192),(465,115),(583,119),(601,257),(690,245),(716,216),
 (907,251),(913,628),(982,842),(981,948),(785,1004),(140,1231),(122,1160),
 (252,1098),(252,1030),(319,1008),(304,987),(280,978),(153,1026),(0,1027)],0,'Park',-9)
for name,x,y,w,d,h in [('秀山',638,404,92,45,32),('保留山体',489,564,53,54,21),
                       ('东南山体',908,781,39,68,18),('西坡',111,823,13,75,14)]:
    rings = [oval(x,y,w*t,d*t) for t in (1,.83,.65,.43,.19)]
    verts = [(u,v,z) for ring,z in zip(rings,(-1,h*.24,h*.56,h*.83,h)) for u,v in ring]
    faces = [(i+48,i//48*48+(i+1)%48+48,i//48*48+(i+1)%48,i) for i in range(192)]
    mesh(name,verts,faces+[list(reversed(range(192,240)))],'Hill')

for name,p in {
 '琴湖':[(634,636),(650,617),(672,627),(701,666),(739,660),(796,619),(828,625),
       (852,671),(842,710),(815,751),(785,754),(755,725),(719,713),(699,690),(674,666),(644,661)],
 '画眉潭':[(369,708),(406,708),(408,730),(390,762),(405,775),(397,807),(356,792),(364,749)],
 '西湖一':[(130,623),(166,612),(181,635),(175,686),(141,670)],
 '西湖二':[(147,713),(183,706),(196,766),(167,796),(137,777)],
 '西湖三':[(175,918),(215,952),(191,986),(158,953)],
 }.items():
    slab(name,p,.48,'Lake')

roads = [
 [(505,1092),(441,1095),(430,921),(423,695),(414,494),(412,411)],
 [(430,921),(598,912),(592,729),(586,692),(586,610),(579,485),(499,452),(492,412),(490,357),(479,208),(461,166)],
 [(6,703),(195,701),(292,699),(423,695),(586,692)],
 [(4,509),(201,506),(414,494),(473,494)],
 [(195,701),(201,506),(281,368),(490,357)],
 [(292,699),(290,670)],[(292,699),(281,922)],
 [(4,509),(6,703),(7,1007),(145,1004),(277,922),(430,921)],
 [(195,701),(204,897),(277,922)],
 [(586,610),(831,598),(897,596)],
 [(831,598),(807,527),(820,448),(785,397),(769,381),(851,362),(904,362)],
 [(831,598),(862,677),(851,725),(809,786),(774,874),(980,842)],
 [(490,357),(592,329),(706,332),(851,362)],
 [(492,412),(592,329),(689,251)],[(592,329),(585,195),(539,196),(479,208)],
 [(897,596),(904,362),(909,254)],
 [(598,912),(598,927),(774,874)],
 [(592,729),(705,722),(809,786)],[(694,886),(746,739)],
 [(482,696),(490,917)],[(427,795),(594,790)],
 [(441,1095),(309,1153),(186,1218)],[(505,1092),(784,992),(972,937)],
 [(4,509),(18,456),(56,414),(161,367),(281,368)],
 [(414,494),(412,411),(492,412)],
]
for i,path in enumerate(roads):
    width = 8 if i in (0,1,2,9) else 5
    z = .25+i*.004
    for j,((x,y),(u,v)) in enumerate(zip(path,path[1:])):
        box('Road%02d'%i,(x+u)/2,(y+v)/2,m.hypot(u-x,v-y)+.5,width,z+j*.0004,
            m.degrees(m.atan2(v-y,u-x)),'Road')
    for x,y in path[1:-1]:
        slab('Bend',oval(x,y,width/2,width/2),z+.0035,'Road')
for key in ('west-circle','east-circle','ne-circle'):
    x,y = points[key]
    slab(key,oval(x,y,11,11),.5,'Road')
    slab('Island',oval(x,y,5,5),.75,'Field')

for key,w,d,a in [('field-west',22,46,0),('field-mid',27,51,0),('field4',32,55,-18)]:
    x,y = points[key]
    for pad,z,kind in [(0,.45,'Track'),(5,.6,'Field')]:
        p = [(u,v+(d-w)*(1 if v>=0 else -1)) for u,v in oval(0,0,w-pad,w-pad)]
        c,s = m.cos(m.radians(a)),m.sin(m.radians(a))
        slab(key,[(x+c*u-s*v,y+s*u+c*v) for u,v in p],z,kind)
    for side in (-1,1):
        box('Stand',x+side*(w+4)*c,y+side*(w+4)*s,5,d*1.4,5,a,'Stone')
box('前坪',482,714,67,35,.18,0,'Stone')
box('中心广场',538,865,76,67,.2,0,'Stone')

import runpy
arch = runpy.run_path(str(root / 'blender/xtu_buildings.py'))
arch['init'](scene)
for key,w,d,h in [
 ('press',8,24,12),('hospital',39,12,13),('office',74,14,25),
 ('hall',24,42,14),('math',34,23,21),('teach1',80,13,19),('teach2',74,14,21),
 ('teach3',97,15,22),('lib',89,19,24),('info',23,17,24),('network',34,18,16),
 ('mechanical',45,16,18),('compute',43,15,18),('energy',39,24,24),
 ('chem',45,31,24),('law',44,14,19),('club',29,26,11),('service',29,16,14),
 ('foreign',32,13,17),('gym',43,37,19),('east',6,22,7)]:
    x,y = points[key]
    if key=='east':
        box(key,x,y,w,d,h)
    else:
        arch['place'](key,x-ox,oy-y,w,d,h,-18 if key=='gym' else 0)
# Repeated masses. Each tuple describes one bank of parallel buildings.
for name,x,y,n,step,w,d,h,a in [
 ('北苑',462,259,5,20,24,11,17,-2),('北苑东',512,218,3,19,42,9,16,-2),
 ('北苑东',564,214,3,19,31,10,17,-2),('北区',514,304,2,23,32,13,12,0),
 ('南苑',562,636,4,15,30,10,16,-2),('南苑',613,644,4,19,26,10,16,-2),
 ('东坡',656,548,3,18,65,10,16,-3),('东苑',757,507,5,19,70,10,17,-3),
 ('中天',877,290,4,19,38,9,21,0),('中天',865,385,10,19,57,9,19,0),
 ('中天',748,302,2,22,60,8,17,0),('子弟学校',639,470,3,15,39,9,12,0),
 ('琴湖西',664,799,5,20,54,11,18,-3),('琴湖东',748,814,4,16,40,12,19,-3),
 ('琴湖',736,913,3,23,43,12,16,-14),('琴湖',657,940,4,21,61,12,18,-14),
 ('金翰林',590,997,2,24,55,11,18,-14),('西北宿舍',128,398,4,17,35,10,17,0),
 ('西北宿舍',86,417,5,18,33,10,16,0),('西北宿舍',42,478,2,18,34,10,17,0),
 ('西区',48,535,7,21,49,11,22,0),('西区',155,544,3,20,43,14,24,0),
 ('西区',235,759,6,26,41,14,23,0),('西区',54,758,2,19,77,13,25,0),
 ('西区',55,852,4,24,62,15,22,0),('食堂',167,480,1,0,41,23,12,0),
 ('工科',314,759,2,17,35,9,17,-4),('工科',317,824,4,22,39,12,16,-4),
 ('兴湘',379,1026,4,20,76,11,16,-22),('兴湘',294,1054,4,22,54,10,15,-21),
 ('工程训练',221,1147,3,17,52,10,11,-22),('北区公寓',521,145,2,17,91,10,15,0)]:
    for i in range(n):
        arch["place"](name,x-ox,oy-y-i*step,w,d,h,a)

arch['export'](out)
plaza = runpy.run_path(str(root / 'blender/xtu_plaza.py'))
plaza['build'](scene, points, out)
bpy.ops.object.light_add(type='SUN', rotation=(.55,-.62,-.4))
bpy.context.object.data.energy = 3.1
bpy.context.object.data.angle = .13
bpy.ops.object.camera_add()
cam = scene.camera = bpy.context.object
cam.data.type = 'ORTHO'
cam.data.clip_end = 5000
center = Vector((490-ox,oy-674,0))
for area in bpy.context.screen.areas:
    if area.type == 'VIEW_3D':
        view = area.spaces.active
        view.clip_end = 6000
        view.region_3d.view_location = center
        view.region_3d.view_distance = 1450
bpy.ops.export_scene.gltf(filepath=str(out/'campus.glb'),export_format='GLB',
                          export_yup=True,export_texcoords=False)
for name,offset,w,h,size in [('plan',(0,0,1600),1178,1680,1400),
                             ('campus',(470,-1590,1810),1650,1350,1320)]:
    target = Vector((491-ox,oy-700,0)) if name == 'plan' else center
    cam.location = target + Vector(offset)
    cam.rotation_euler = (0,0,0) if name == 'plan' else (-Vector(offset)).to_track_quat('-Z','Y').to_euler()
    cam.data.ortho_scale = size
    scene.render.resolution_x,scene.render.resolution_y = w,h
    scene.render.filepath = str(out/(name+'.png'))
    bpy.ops.render.render(write_still=True)
arch['views'](scene, out)
