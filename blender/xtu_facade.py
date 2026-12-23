"""Apply to the phase 7 campus. Reuse local axes, mesh sharing and ground offsets."""
from pathlib import Path
import sys, json, csv, bpy
from mathutils import Vector
sys.path.insert(0,str(Path(__file__).parent))
import xtu_buildings as arch

root=Path(__file__).resolve().parents[1]/'output'
out=root/'xtu-facade'
out.mkdir(exist_ok=True)
scene=bpy.context.scene
palette={'铝框':(.22,.265,.28),'砂岩':(.74,.63,.495),'铜饰':(.54,.28,.095),
         '接缝':(.335,.31,.275),'阴影':(.045,.061,.071),'反光':(.245,.41,.49),
         '釉面':(.058,.128,.159),'百叶':(.48,.54,.535),'灰砖':(.415,.392,.36)}
arch.mats.update({m.name:m for m in bpy.data.materials})
for name,rgb in palette.items():
    m=arch.mats[name]=bpy.data.materials.new('立面 · '+name)
    m.use_nodes=True
    bs=m.node_tree.nodes.get('Principled BSDF')
    bs.inputs['Base Color'].default_value=m.diffuse_color=(*rgb,1)
    bs.inputs['Roughness'].default_value=.19 if name in ('釉面','反光') else .54
    if name in ('铜饰','铝框'):bs.inputs['Metallic'].default_value=.58

def doors(a,x,y,z,w,h,n):
    b=a.block
    for i in range(n+1):
        b(x+w*(i/n-.5),y,z,.077,.095,h,'铝框')
    for t in (.1,.76*h,h-.06):
        b(x,y-.016,z+t,w,.09,.072,'铝框')
    for i in range(n):
        u=x+w*((i+(.84 if i%2==0 else .16))/n-.5)
        for t in (.29,.52):b(u,y-.1,z+h*t,.045,.17,.043,'铜饰')
        b(u,y-.18,z+.29*h,.052,.055,h*.23+.04,'铜饰')
    for s in (-1,1):
        b(x+s*(w/2+.17),y+.055,z,.22,.26,h,'砂岩')

def refine(data,key):
    hero=key in arch.landmarks
    a=arch.Model()
    a.v=[tuple(v.co) for v in data.vertices]
    a.f=[list(f.vertices) for f in data.polygons]
    a.slots=[m.name for m in data.materials]
    a.ids=[f.material_index for f in data.polygons]
    b,p=a.block,a.pane
    # Isolated glass quads are windows. Closed glass boxes are doors or curtain walls.
    uses=[0]*len(a.v)
    for face in a.f:
        for i in face:uses[i]+=1
    count=0
    for f in data.polygons:
        if a.slots[f.material_index] not in ('天光','玻璃') or uses[f.vertices[0]]!=1:continue
        v0,v1,v2,_=[data.vertices[i].co for i in f.vertices]
        w,h=(v1-v0).length,(v2-v1).length
        x,y,z=f.center
        z-=h/2
        side=max(range(4),key=lambda i:(-f.normal.y,f.normal.x,f.normal.y,-f.normal.x)[i])
        dx,dy=[(1,0),(0,1),(-1,0),(0,-1)][side]
        count+=1
        def strip(u,t,width,height,depth,mat):
            p(x+dx*u+dy*depth,y+dy*u-dx*depth,z+t,width,height,mat,side)
        strip(0,0,.066,h,.027,'百叶')
        strip(0,h*.707,w,.053,.032,'百叶')
        if side!=0 and not hero:continue
        strip(0,h*.744,w,.25*h,.012,'反光' if count%4 else '釉面')
        if hero:
            for s in (-1,1):
                u=s*(w/2-.023)
                b(x+dx*u+dy*.02,y+dy*u-dx*.02,z,.092,.092,h,'铝框')
                strip(s*w*.25,0,.045,h*.705,.04,'铝框')
            strip(0,h-.068,w,.068,.037,'铝框')
            strip(0,0,w,.073,.041,'铝框')
            if side==0:
                b(x,y-.078,z+h,w+.23,.29,.093,'砂岩')
                strip(0,h-.132,w,.058,.04,'阴影')
            else:
                b(x,y,z-.09,.27 if dx==0 else w+.16,.27 if dy==0 else w+.16,.09,'白檐')
        else:
            strip(0,-.085,w+.12,.09,.046,'白檐')
    # Original wing solids start at ground and have a rectangular bottom face.
    for f in data.polygons:
        if f.normal.z>-.99 or abs(f.center.z)>.001 or len(f.vertices)!=4:continue
        i=f.vertices[0]-3
        if i<0 or i+7>=len(data.vertices):continue
        x,y,_=f.center
        w,d,h=data.vertices[i+6].co-data.vertices[i].co
        if w<4.5 or d<5 or h<5:continue
        front=y-d/2
        for s in (-1,1):
            b(x+s*(w/2-.32),front-.23,.56,.115,.14,h-.56,'百叶')
            for j in range(1,int(h/3)+1):
                b(x+s*(w/2-.32),front-.24,j*3,.16,.18,.077,'铝框')
        b(x,front-.14,h-.26,w,.35,.13,'接缝')
        b(x,front-.12,.49,w,.31,.1,'砂岩')
        if hero:
            for j in range(1,round(h/.64)):
                p(x,front-.009,j*.64,w,.019,'接缝')
            for j in range(1,round(w/1.55)):
                p(x-w/2+j*w/round(w/1.55),front-.012,.56,.018,h-.56,'接缝')
            for s in (-1,1):
                b(x+s*(w/2-.08),y,h+.48,.15,d,.28,'白檐')
                b(x,y+s*(d/2-.08),h+.48,w,.15,.28,'白檐')
        else:
            doors(a,0,front-.615,.03,2,2.6,2)
            b(0,front-1.6,2.66,3.65,.09,.24,'铝框')
            for j in range(6):b(0,-2.025,h+.73+j*.21,3.68,.073,.116,'铝框')
            for j in range(1,round(h/3.5)):
                zz=.69+j*(h-.7)/round(h/3.5)
                p(0,front-.426,zz,1.42,1.67,'釉面')
                p(0,front-.44,zz,.07,1.67,'百叶')
    if key=='lib':
        for u in (-2.4,0,2.4):doors(a,u,-8.53,4.63,2.23,3.71,2)
        for s in (-1,1):
            for j in range(21):
                b(s*5.71,-13.41-j*.51,4.62-j*.22,.061,.065,.86,'铝框')
            a.add([(s*5.71+u,-13.15-t*10.71,5.57-t*4.62+v) for t in (0,1)
                   for u,v in [(-.05,0),(.05,0),(.05,.08),(-.05,.08)]],
                  [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],'铜饰')
        for j in range(11):b(0,-8-j*.45,19.39,13,.12,.11,'砂岩')
    elif hero:
        x,y,w={'office':(1.75,-9.4,7),'teach1':(0,-6.5,10),'teach2':(0,-6.5,10),'teach3':(0,-7,12)}[key]
        doors(a,x,y-.61,.52,w,3.17,8)
        b(x,y-2.57,3.74,w+1.46,.1,.22,'铝框')
        b(x,y-2.63,3.86,w+1.43,.047,.044,'铜饰')
        for j in range(9):b(x,y-.72-j*.21,3.66,w+.67,.078,.068,'砂岩')
        if key=='teach1':
            for level in range(1,5):
                for j in range(-7,8,2):
                    for k in range(5):b(j*4.64,-7.36,level*3.66+1.54+k*.089,.74,.048,.034,'百叶')
    mesh=a.finish('精细 · '+data.name)
    assert not mesh.validate(),key
    return mesh,count

cache={}
inventory=[]
bpy.ops.object.select_all(action='DESELECT')
for row in csv.DictReader((root/'xtu-buildings/buildings.csv').open(encoding='utf-8-sig')):
    obj=bpy.data.objects[row['object']]
    orig=obj.data
    if orig not in cache:cache[orig]=refine(orig,row['id'])
    obj.data,n=cache[orig]
    assert n>0,obj.name
    obj.select_set(True)
    inventory.append([obj.name,n,len(obj.data.polygons)])
(out/'inventory.json').write_text(json.dumps(inventory,ensure_ascii=False,indent=2),'utf8')
print('Buildings, windows',len(inventory),sum(i[1] for i in inventory),flush=True)
bpy.ops.export_scene.gltf(filepath=str(out/'buildings.glb'),export_format='GLB',use_selection=True,export_texcoords=False)
bpy.ops.object.select_all(action='DESELECT')
bpy.ops.export_scene.gltf(filepath=str(out/'campus.glb'),export_format='GLB',export_texcoords=False)
views=[('library','图书馆',(26,-91,23),(0,-7,14),35),
       ('entry','图书馆',(9,-34,8),(0,-9,10),34),
       ('office','综合办公楼',(24,-70,17),(0,-5,12),29),
       ('teach1','第一教学楼',(-17,-38,10),(0,-7,8),33),
       ('teach2','第二教学楼',(30,-74,25),(0,0,10),31),
       ('teach3','第三教学楼',(15,-89,20),(0,-5,11),31)]
for key,name,eye,aim,lens in views:
    cam=bpy.data.objects.new('立面 · '+key,bpy.data.cameras.new(key))
    scene.collection.objects.link(cam)
    pos=bpy.data.objects[name].location
    cam.location=pos+Vector(eye)
    cam.rotation_euler=(Vector(aim)-Vector(eye)).to_track_quat('-Z','Y').to_euler()
    cam.data.lens=lens
    cam.data.clip_end=6000
scene.camera=bpy.data.objects['立面 · library']
scene.render.filepath='//library.png'
scene.cycles.samples=12
bpy.ops.wm.save_as_mainfile(filepath=str(out/'campus.blend'),relative_remap=False)
for key,*_ in views:
    scene.camera=bpy.data.objects['立面 · '+key]
    scene.render.filepath=str(out/(key+'.png'))
    bpy.ops.render.render(write_still=True)
