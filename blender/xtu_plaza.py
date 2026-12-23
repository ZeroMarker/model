"""South plaza, in local drawing units. Positive y points towards campus."""
import math
import os
import random
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector, Matrix

palette = {
    '瓷白': (.91,.88,.78), '侧缝': (.39,.38,.34), '基石': (.36,.38,.37),
    '铺地': (.64,.6,.52), '拼缝': (.38,.36,.31), '台阶': (.81,.77,.68),
    '草坪': (.24,.39,.086), '深绿': (.045,.16,.055), '新绿': (.14,.31,.072),
    '树干': (.16,.085,.038), '红花': (.68,.041,.016), '青铜': (.15,.085,.045),
    '红岩': (.26,.055,.032), '题字': (.58,.018,.008), '灯罩': (.99,.92,.72)
}
rotation = Matrix.Identity(4)


def build(scene, points, out):
    global rotation
    dx,dy = (b-a for a,b in zip(points['gate'], points['statue']))
    length = math.hypot(dx,dy)
    assert dy > 0 and abs(length-80)<1
    rotation = Matrix.Rotation(math.atan2(dx,dy),4,'Z')
    rng = random.Random(1958)
    group = bpy.data.collections.new('三拱门与铜像广场')
    scene.collection.children.link(group)
    mats = {}
    for key,color in palette.items():
        mat = mats[key] = bpy.data.materials.new(key)
        mat.use_nodes = True
        shader = mat.node_tree.nodes.get('Principled BSDF')
        shader.inputs['Base Color'].default_value = mat.diffuse_color = (*color,1)
        shader.inputs['Metallic'].default_value = .55 if key=='青铜' else 0
        shader.inputs['Roughness'].default_value = .55

    def shape(name, vertices, faces, material, bevel=0):
        data = bpy.data.meshes.new(name)
        data.from_pydata(vertices, [], faces)
        bm = bmesh.new()
        bm.from_mesh(data)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(data)
        bm.free()
        obj = bpy.data.objects.new(name,data)
        group.objects.link(obj)
        data.materials.append(mats[material])
        obj.matrix_world = rotation
        if bevel:
            mod = obj.modifiers.new('倒角','BEVEL')
            mod.width,mod.segments = bevel,2
        return obj

    def profile(name,x,y,z,path,d,material,bevel=0):
        # Extrude a closed x/z outline along the plaza axis.
        vertices = [(x+a,y+t,z+b) for t in (-d/2,d/2) for a,b in path]
        n = len(path)
        faces = [list(range(n)),list(range(n,2*n))]
        for i in range(n):
            j = (i+1)%n
            faces.append((i,j,j+n,i+n))
        return shape(name,vertices,faces,material,bevel)

    def block(name,x,y,z,w,d,h,mat,bevel=0):
        profile(name,x,y,z,[(-w/2,0),(w/2,0),(w/2,h),(-w/2,h)],d,mat,bevel)

    def ball(name,x,y,z,w,d,h,mat):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1)
        bm.verts.index_update()
        vertices = [(x+v.co.x*w,y+v.co.y*d,z+v.co.z*h) for v in bm.verts]
        faces = [[v.index for v in f.verts] for f in bm.faces]
        bm.free()
        shape(name,vertices,faces,mat)

    block('广场铺装',0,-72,0,38,166,.36,'铺地')
    for i in range(-154,11,3):
        block('横缝',0,i,.36,37.98,.035,.008,'拼缝')
    for x in range(-18,19,3):
        block('纵缝',x,-72,.36,.032,165.98,.01,'拼缝')
    for x in (-17,17):
        block('边带',x,-72,.36,.35,166,.045,'基石')
    for i in range(4):
        block('拱门前阶',0,0,.37+i*.18,36-i*.65,19-i*1.05,.18,'台阶',.022)
    # Each half is a continuous tapered pier and sloping lintel.
    for k in (-1,0,1):
        x = k*10.65
        for side in (-1,1):
            path = [(side*u,v) for u,v in [(4.65,0),(3.48,15.45),(.055,16.97),
                    (.055,15.87),(2.56,14.7),(3.35,0)]]
            profile('折拱',x,0,1.09,path,2.25,'瓷白',.055)
            block('柱脚',x+side*4,0,1.09,1.58,2.54,.32,'基石',.045)
        block('顶缝',x,0,16.99,.11,2.08,.96,'侧缝')
    for y,depth in [(-39,43),(-113,47)]:
        block('草坪收边',0,y,.37,25,depth,.12,'台阶')
        block('中轴草坪',0,y,.49,24.5,depth-.5,.05,'草坪')
    block('脚印石边框',0,-120,.54,4.9,34,.12,'台阶',.03)
    block('脚印石',0,-120,.66,3.7,33,.04,'基石')
    for j in range(18):
        ball('足迹',.37*(-1)**j,-134+1.6*j,.7,.14,.34,.016,'侧缝')

    y = -length
    for i in range(5):
        block('铜像台阶',0,y,.37+.19*i,17-i*.92,14-i*.87,.19,'台阶',.03)
    for z,w,h in [(1.32,5.6,.4),(1.72,4.9,.32),(2.04,4.25,4.1),(6.14,4.6,.25)]:
        block('红石基座',0,y,z,w,w*.83,h,'红岩',.05)
    # Abstract silhouette only.
    for side in (-1,1):
        block('鞋',side*.51,y-.16,6.39,.65,1.25,.38,'青铜',.12)
        block('裤腿',side*.5,y,6.73,.8,.83,2.67,'青铜',.13)
    profile('铜像轮廓占位',0,y,8.23,[(-1.21,0),(-1,2.3),(-1.14,3.78),
        (-.46,4.12),(.46,4.12),(1.14,3.78),(1,2.3),(1.48,.42),(.36,0)],1.22,'青铜',.15)
    for side in (-1,1):
        ball('背手',side*1.08,y+.34,10.85,.34,.53,1.28,'青铜')
    ball('头部占位',0,y,12.89,.63,.67,.89,'青铜')
    profile('校名石',0,-15,.37,[(-6,0),(-5.75,2.38),(-4.2,3.13),
            (3.7,3.22),(5.55,2.76),(6,0)],1.56,'基石',.14)
    font_path = Path(os.environ.get('XTU_FONT','C:/Windows/Fonts/simkai.ttf'))
    font = bpy.data.fonts.load(str(font_path))
    curve = bpy.data.curves.new('校名代排','FONT')
    curve.font,curve.body = font,'湘潭大学'
    curve.align_x,curve.align_y = 'CENTER','CENTER'
    curve.size,curve.space_character,curve.extrude = 2.26,1.12,.034
    obj = bpy.data.objects.new('校名楷体示意',curve)
    group.objects.link(obj)
    obj.matrix_world = rotation @ Matrix.Translation((0,-15.81,2.16)) @ Matrix.Rotation(math.pi/2,4,'X')
    obj.data.materials.append(mats['题字'])
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')
    bpy.data.fonts.remove(font,do_unlink=True)
    for side in (-1,1):
        for j in range(20):
            x,y = side*18,-149+j*8
            block('树池',x,y,.37,1.9,1.9,.19,'基石')
            block('树干',x,y,.56,.38,.38,6,'树干')
            h = rng.uniform(2.7,4.3)
            ball('行道树',x,y,5.8+h*.38,2.22,2.32,h,'新绿' if j%3 else '深绿')
            if j%3==0:
                block('灯柱',side*15,y,.37,.14,.14,7,'侧缝')
                block('灯臂',side*14.48,y,7.26,1.2,.17,.12,'侧缝')
                block('灯头',side*13.87,y,7.18,.83,.41,.16,'灯罩')
        for j in range(3):
            block('入口花坛',side*9,-141-j*5,.37,6,2.9,.62,'深绿',.16)
        for j in range(14):
            x = side*(.24+.42*j)
            ball('花丛',x,-16.36,.7,.46,.44,.38,'深绿')
            ball('杜鹃',x,-16.4,1,.31,.26,.16,'红花')
    bpy.ops.object.select_all(action='DESELECT')
    for obj in group.objects:
        obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/'plaza.glb'),use_selection=True,
                              export_format='GLB',export_texcoords=False)
    bpy.ops.object.select_all(action='DESELECT')


def views(scene,out):
    scene.render.resolution_x,scene.render.resolution_y = 1440,900
    scene.cycles.samples = 9
    scene.world.use_nodes = True
    bg = scene.world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (.48,.76,1.25,1)
    bg.inputs['Strength'].default_value = .78
    for name,eye,target,lens in [
        ('gate',(7,-42,2.75),(0,0,8.1),37),
        ('reverse',(-12,6,5),(0,-78,4),42),
        ('plaza',(63,-200,139),(0,-83,1),29)]:
        bpy.ops.object.camera_add()
        cam = scene.camera = bpy.context.object
        cam.name = name
        cam.location = rotation @ Vector(eye)
        cam.rotation_euler = (rotation @ Vector(target)-cam.location).to_track_quat('-Z','Y').to_euler()
        cam.data.lens = lens
        cam.data.clip_end = 2000
        scene.render.filepath = str(out/(name+'.png'))
        bpy.ops.render.render(write_still=True)
    scene.camera = bpy.data.objects['gate']
    scene.render.filepath = '//gate.png'
    bpy.ops.wm.save_as_mainfile(filepath=str(out/'campus.blend'))
