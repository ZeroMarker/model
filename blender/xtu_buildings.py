"""Campus architecture. Local X along frontage, -Y towards the entrance."""
import math
import csv
import bpy
from mathutils import Vector

colors = {
    '瓷砖':(.86,.85,.78), '暖灰':(.58,.51,.415), '白檐':(.94,.93,.87),
    '玻璃':(.074,.155,.19), '天光':(.19,.32,.37), '金属':(.32,.35,.36),
    '防水层':(.43,.46,.46), '陶砖':(.55,.245,.15), '浅砖':(.69,.46,.33),
    '台基':(.48,.49,.46), '栏板':(.73,.74,.69), '深红':(.42,.039,.021),
    '草地':(.24,.4,.15), '铺石':(.76,.72,.62), '冬青':(.085,.24,.086)
}
mats = {}
cache = {}
inventory = []
landmarks = {'lib':'图书馆','office':'综合办公楼','teach1':'第一教学楼',
             'teach2':'第二教学楼','teach3':'第三教学楼'}
groups = {}


def init(scene):
    for name in ['地标建筑','普通楼群']:
        groups[name] = bpy.data.collections.new(name)
        scene.collection.children.link(groups[name])
    for name, rgb in colors.items():
        mat = mats[name] = bpy.data.materials.new(name)
        mat.use_nodes = True
        shader = mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value = mat.diffuse_color = (*rgb,1)
        shader.inputs['Roughness'].default_value = .22 if name in ('玻璃','天光') else .78


class Model:
    def __init__(self):
        self.v, self.f, self.ids, self.slots = [], [], [], []

    def add(self, pts, faces, mat):
        if mat not in self.slots:
            self.slots.append(mat)
        index = len(self.v)
        self.v.extend(pts)
        self.f.extend([index+i for i in face] for face in faces)
        self.ids.extend([self.slots.index(mat)]*len(faces))

    def block(self,x,y,z,w,d,h,mat):
        self.add([(x+a*w/2,y+b*d/2,t) for t in (z,z+h)
                  for a,b in [(-1,-1),(1,-1),(1,1),(-1,1)]],
                 [(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],mat)

    def pane(self,x,y,z,w,h,mat,side=0):
        # A single outward-facing quad keeps the repeated window geometry small.
        dx,dy = [(1,0),(0,1),(-1,0),(0,-1)][side]
        self.add([(x+a*dx,y+a*dy,z+b) for a,b in
                  [(-w/2,0),(w/2,0),(w/2,h),(-w/2,h)]],[(0,1,2,3)],mat)

    def wing(self,x,y,w,d,h,n,bays,wall='瓷砖',detail=False,omit=0):
        b = self.block
        b(x,y,0,w,d,h,wall)
        b(x,y,0,w+.24,d+.24,.55,'台基')
        b(x,y,h,w+.85,d+.86,.42,'白檐')
        b(x,y,h+.42,w-.5,d-.5,.07,'防水层')
        pitch = (h-.7)/n
        span = (w-1.2)/bays
        for side in range(4):
            count = bays if side%2==0 else max(1,round(d/5))
            for j in range(count):
                offset = (j-(count-1)/2)*(span if side%2==0 else d/count)
                if side==0 and abs(offset)<omit:
                    continue
                xx,yy = [(offset,-d/2-.055),(w/2+.055,offset),
                         (offset,d/2+.055),(-w/2-.055,offset)][side]
                for k in range(n):
                    z = .72+k*pitch+.19*pitch
                    width = span*.71 if side%2==0 else 1.58
                    self.pane(x+xx,y+yy,z,width,pitch*.61,
                              '天光' if (k+j*3)%5==0 else '玻璃',side)
                    if detail and side==0:
                        b(x+xx,y+yy-.06,z,.095,.14,pitch*.61,'白檐')
                        b(x+xx,y+yy-.07,z+pitch*.43,width,.13,.086,'栏板')
                        b(x+xx,y+yy-.1,z-.12,width+.22,.4,.12,'白檐')
        if detail:
            for j in range(bays+1):
                xx = (j-bays/2)*span
                if abs(xx)>=omit:
                    b(x+xx,y-d/2-.15,.55,.24,.44,h-.55,'白檐')
            for k in range(1,n):
                b(x,y-d/2-.12,.7+k*pitch,w,.32,.17,'栏板')

    def tree(self,x,y,h):
        self.block(x,y,0,.37,.37,h*.65,'金属')
        n = 9
        rings = [(.3,.08),(.47,.29),(.72,.32),(.92,.19),(1,.035)]
        pts = [(x+h*r*math.cos(i*math.tau/n+z),y+h*r*math.sin(i*math.tau/n+z),h*z)
               for z,r in rings for i in range(n)]
        faces = [(i,i//n*n+(i+1)%n,i//n*n+(i+1)%n+n,i+n) for i in range(4*n)]
        self.add(pts,faces+[list(reversed(range(n))),list(range(4*n,5*n))],'冬青')

    def stairs(self,x,front,width,num,step=.22,depth=.5):
        for i in range(num):
            self.block(x,front-(num-i-.5)*depth,0,width,depth,(i+1)*step,'铺石')

    def entry(self,x,y,w,height=3.4):
        b = self.block
        b(x,y-.23,.36,w,.48,height,'玻璃')
        for i in range(5):
            b(x+w*(i/4-.5),y-.51,.36,.11,.13,height,'金属')
        b(x,y-1.12,height+.33,w+1.4,2.86,.32,'白檐')
        for s in (-1,1):
            b(x+s*w*.48,y-2.1,0,.29,.29,height+.34,'栏板')
        self.stairs(x,y-.5,w+1.4,3,.18)

    def finish(self,name):
        data = bpy.data.meshes.new(name)
        data.from_pydata(self.v,[],self.f)
        for mat in self.slots:
            data.materials.append(mats[mat])
        data.polygons.foreach_set('material_index',self.ids)
        data.update()
        return data


def library(a):
    b = a.block
    for s in (-1,1):
        a.wing(19*s,0,23,22,28,7,5,'瓷砖',True)
        a.wing(37*s,4,13,18,9,2,3)
        b(19*s,-11.43,8.52,23,.87,.47,'白檐')
        b(19*s,-11.4,24.1,23,1.25,.48,'白檐')
        b(6*s,1,28.6,5.9,8,3.7,'瓷砖')
        b(6*s,1,32.3,6.4,8.5,.29,'白檐')
        for j in range(5):
            b(s*(9.72+j*4.36),-11.42,.58,.36,.8,8.12,'白檐')
    b(0,2,0,15,18,28,'瓷砖')
    b(0,-7.28,4.5,13,.62,22.6,'玻璃')
    for x in range(-6,7,2):
        b(x,-7.69,4.6,.14,.22,22.6,'金属')
    for i in range(7):
        b(0,-7.72,5+i*3.52,13,.24,.14,'栏板')
    for x in (-7,-5,5,7):
        b(x,-11.58,4.6,.77,1.07,14.9,'瓷砖')
    b(0,-10,0,15,6.3,4.62,'台基')
    b(0,-10,19.5,15.5,6.4,.62,'白檐')
    b(0,-10,20.12,14.8,5.9,4,'天光')
    for x in range(-7,8):
        b(x,-13,20.12,.1,.18,4,'白檐')
    b(0,-10,24.12,15.5,6.5,.62,'白檐')
    b(0,0,28.12,63,26,.7,'白檐')
    b(0,0,28.82,59,22,.09,'防水层')
    a.stairs(0,-13.15,12,21,.22,.51)
    for s in (-1,1):
        for i in range(7):
            b(s*6.28,-14-i*1.53,0,.58,1.53,5-i*.66,'栏板')
        for i in range(3):
            b(s*19,-14-i*3,.02,20,2.68,2.5-i*.78,'草地')
            b(s*19,-15.1-i*3,.1,19,.42,2.76-i*.8,'冬青')
        for i in range(3):
            a.tree(s*(27+i*6),-19,6+i%2*2)
    for x in (-2.4,0,2.4):
        b(x,-8.15,4.62,2.26,.5,3.75,'天光')
        b(x,-8.44,4.62,.1,.12,3.75,'金属')
    b(0,-26,.02,18,5,.16,'铺石')


def office(a):
    b = a.block
    a.wing(-19,3,30,22,26,7,7,'暖灰',True)
    a.wing(-34,4,5,18,26,7,1,'瓷砖',True)
    b(-22,3,26.5,10,10,3.45,'暖灰')
    b(-22,3,29.95,10.5,10.5,.2,'白檐')
    a.wing(22,0,29,16,12.4,3,7,'瓷砖',True)
    b(1.75,-1.8,0,11.5,14.8,12.2,'天光')
    for j in range(6):
        b(-4+j*2.3,-9.34,0,.15,.32,12.2,'金属')
    for z in (4,8,12.2):
        b(1.75,-9.4,z,11.9,.61,.28,'白檐')
    a.entry(1.75,-9.4,7)
    b(1.75,-19,.01,8,15,.26,'铺石')
    for s in (-1,1):
        b(s*17,-16,.02,19,9,.31,'草地')
        for i in range(3):
            a.tree(s*(16+i*6),-17,5+i)
        b(s*17,-12,.23,17,1,.65,'冬青')


def teaching(a,key):
    b = a.block
    if key=='teach3':
        a.wing(0,0,69,14,23.5,7,19,'瓷砖',True)
        for s in (-1,1):
            a.wing(41*s,1,13,13,18,5,3,'白檐',True)
            a.wing(34*s,-13,11,12,15,4,3)
        b(0,-7.55,4.41,15,.62,1.03,'深红')
        a.entry(0,-7,12)
        a.stairs(0,-10,49,10,.053,.81)
        for x in (-27,27):
            a.tree(x,-15,7)
        for x in (-20,-10,10,20):
            b(x,1,24, .13,.13,3,'金属')
    else:
        is_two = key=='teach2'
        w = 74 if is_two else 80
        a.wing(0,0,w,13,21 if is_two else 19,6 if is_two else 5,17,
               '暖灰' if not is_two else '瓷砖',True)
        a.entry(0,-6.5,10)
        for x in (-31,-22,22,31):
            a.tree(x,-12,6 if is_two else 7.5)
        if not is_two:
            for level in range(1,5):
                for j in range(-7,8,2):
                    b(j*4.64,-7.03,level*3.66+1.45,1.03,.52,.67,'栏板')
                    b(j*4.64,-7.31,level*3.66+1.52,.77,.06,.47,'金属')
        for s in (-1,1):
            b(s*23,1,21.5 if is_two else 19.5,6,7,1.9,'栏板')
            if is_two:
                a.wing(s*33,17,9,21,18,5,2,'暖灰')
            else:
                b(s*22,-10,.02,26,5,.37,'草地')
                b(s*22,-10,.39,23,1,.63,'冬青')


def place(key,x,y,w=0,d=0,h=0,angle=0):
    landmark = key in landmarks
    label = landmarks.get(key,key)
    sig = (key,w,d,h)
    if sig not in cache:
        a = Model()
        if key=='lib':
            library(a)
        elif key=='office':
            office(a)
        elif landmark:
            teaching(a,key)
        else:
            brick = key in ('工科','工程训练','西区','兴湘','energy','chem')
            wall = '浅砖' if brick else '暖灰' if key.startswith(('北','南','琴')) else '瓷砖'
            floors = max(2,round(h/3.5))
            bays = max(3,round(w/3.6))
            a.wing(0,0,w,d,h,floors,bays,wall)
            b = a.block
            for s in (-1,1):
                b(s*(w/2-.37),-d/2-.14,0,.74,.34,h,'陶砖' if brick else '栏板')
            b(0,-d/2-.18,0,2.4,.45,h,'栏板')
            b(0,-d/2-.47,.02,2,.18,2.64,'玻璃')
            b(0,-d/2-.7,2.66,3.6,1.8,.26,'白檐')
            b(0,0,h+.49,4.2,4,1.8,'栏板')
            for k in range(1,floors):
                b(0,-d/2-.07,k*(h-.7)/floors+.64,w,.23,.15,'白檐')
        cache[sig] = a.finish(label)
    obj = bpy.data.objects.new(label,cache[sig])
    groups['地标建筑' if landmark else '普通楼群'].objects.link(obj)
    obj.location = (x,y,0)
    obj.rotation_euler.z = -math.radians(angle)
    obj['site_id'] = key
    obj['basis'] = {'lib':'D4','office':'D5','teach1':'D6','teach3':'D8'}.get(key,'estimated')
    inventory.append([obj.name,key,x,y,angle,obj.data.name,obj['basis']])


def export(out):
    with (out/'buildings.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer = csv.writer(f)
        writer.writerow(['object','id','x','y','clockwise_deg','mesh','reference'])
        writer.writerows(inventory)
    bpy.ops.object.select_all(action='DESELECT')
    for obj in groups['地标建筑'].objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/'landmarks.glb'),use_selection=True,
                              export_format='GLB',export_texcoords=False)
    bpy.ops.object.select_all(action='DESELECT')


def views(scene,out):
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (.54,.74,1.0,1)
    bg.inputs['Strength'].default_value = .36
    scene.render.resolution_x,scene.render.resolution_y = 1360,850
    scene.cycles.samples = 6
    for key,offset,aim in [('lib',(33,-93,29),(0,-4,13)),
                           ('office',(31,-88,31),(0,-2,12)),
                           ('teach1',(3,-46,23),(0,0,9)),
                           ('teach2',(-33,-81,48),(0,4,9)),
                           ('teach3',(25,-110,38),(0,-4,11))]:
        origin = bpy.data.objects[landmarks[key]].location.copy()
        bpy.ops.object.camera_add()
        cam = scene.camera = bpy.context.object
        cam.name = key
        cam.location = origin + Vector(offset)
        cam.rotation_euler = (Vector(aim)-Vector(offset)).to_track_quat('-Z','Y').to_euler()
        cam.data.lens = 17 if key=='teach1' else 33
        cam.data.clip_end = 2500
        scene.render.filepath = str(out/(key+'.png'))
        bpy.ops.render.render(write_still=True)
    scene.camera = bpy.data.objects['lib']
    scene.render.filepath = '//lib.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'campus.blend'))
