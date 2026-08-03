"""
红苹果水果模型 - Blender Python脚本
特点：果身（顶部果洼+底部花萼凹陷）、果柄、叶片、果点细节
使用：blender --background --python apple.py
"""

import bpy
import bmesh
import math
import os

def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for m in bpy.data.materials:
        bpy.data.materials.remove(m)
    for m in bpy.data.meshes:
        bpy.data.meshes.remove(m)

def create_material(name, color, roughness=0.5, specular=0.5):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs[0].default_value = color
    bsdf.inputs[7].default_value = roughness
    bsdf.inputs[6].default_value = specular
    return mat

def smooth_object(obj):
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()

def add_subdivision(obj, levels=2):
    bpy.context.view_layer.objects.active = obj
    mod = obj.modifiers.new(name="Subdivision", type='SUBSURF')
    mod.levels = levels
    mod.render_levels = levels + 1

def add_apple_dimple(obj, strength=0.18, radius=0.4, top=True):
    """在果身顶部（果洼）或底部（花萼）压出凹陷。"""
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    mesh = bmesh.from_edit_mesh(obj.data)
    z_vals = [v.co.z for v in mesh.verts]
    z_ref = max(z_vals) if top else min(z_vals)
    for v in mesh.verts:
        d = math.sqrt(v.co.x ** 2 + v.co.y ** 2)
        if d < radius:
            t = (radius - d) / radius  # 中心为1，边缘为0
            if top and v.co.z > z_ref - 0.15:
                v.co.z -= strength * t * (v.co.z - (z_ref - 0.15)) * 5
            elif not top and v.co.z < z_ref + 0.15:
                v.co.z += strength * t * ((z_ref + 0.15) - v.co.z) * 5
    bmesh.update_edit_mesh(obj.data)
    bpy.ops.object.mode_set(mode='OBJECT')

def create_apple():
    clear_scene()

    # ========== 材质定义 ==========
    # 果皮（亮红色，带蜡质光泽）
    skin_mat = create_material("果皮红", (0.85, 0.12, 0.08, 1.0), 0.35, 0.7)
    # 高光斑（果皮局部提亮）
    highlight_mat = create_material("高光斑", (0.92, 0.2, 0.12, 1.0), 0.3, 0.8)
    # 果点（表面斑点）
    speckle_mat = create_material("果点", (0.6, 0.1, 0.05, 1.0), 0.5, 0.3)
    # 果柄（棕色木质）
    stem_mat = create_material("果柄", (0.45, 0.3, 0.15, 1.0), 0.9, 0.1)
    # 叶片（绿色，半透光）
    leaf_mat = create_material("叶片", (0.2, 0.6, 0.15, 1.0), 0.6, 0.2)
    leaf_mat.node_tree.nodes["Principled BSDF"].inputs[17].default_value = 0.3
    # 叶脉（深绿）
    vein_mat = create_material("叶脉", (0.1, 0.4, 0.1, 1.0), 0.7, 0.2)
    # 地面
    ground_mat = create_material("地面灰", (0.32, 0.32, 0.32, 1.0), 0.8)

    # ========== 果身 ==========
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1, location=(0, 0, 1))
    body = bpy.context.active_object
    body.name = "果身"
    body.scale = (1.0, 1.0, 0.92)  # 略扁
    body.data.materials.append(skin_mat)
    # 顶部果洼 + 底部花萼凹陷
    add_apple_dimple(body, strength=0.12, radius=0.35, top=True)
    add_apple_dimple(body, strength=0.08, radius=0.3, top=False)
    smooth_object(body)
    add_subdivision(body, 1)

    # ========== 高光斑（左上侧自然受光区） ==========
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.55, location=(-0.28, 0.28, 1.55))
    highlight = bpy.context.active_object
    highlight.name = "高光斑"
    highlight.scale = (1.1, 1.1, 0.5)
    highlight.rotation_euler = (math.radians(60), 0, math.radians(30))
    highlight.data.materials.append(highlight_mat)
    smooth_object(highlight)

    # ========== 果点（果皮斑点） ==========
    speckle_spots = [
        (-0.5, -0.15, 1.15), (0.35, -0.4, 1.05), (0.15, 0.5, 0.9),
        (-0.25, -0.5, 0.75), (0.55, 0.1, 1.45), (-0.15, 0.4, 1.6),
        (0.45, -0.45, 1.35), (-0.55, 0.35, 0.85),
    ]
    for i, pos in enumerate(speckle_spots):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=4, radius=0.06, location=pos)
        speckle = bpy.context.active_object
        speckle.name = f"果点_{i}"
        speckle.scale = (1.0, 1.0, 0.55)
        speckle.data.materials.append(speckle_mat)
        smooth_object(speckle)

    # ========== 果柄（棕色木质，微弯） ==========
    stem_segments = 3
    for i in range(stem_segments):
        t = i / stem_segments
        bpy.ops.mesh.primitive_cylinder_add(vertices=10, radius=0.055 - t * 0.012, depth=0.22,
                                            location=(0, 0, 1.42 + i * 0.2))
        stem = bpy.context.active_object
        stem.name = f"果柄_{i}"
        stem.rotation_euler = (math.radians(10 * (i + 1)), 0, 0)  # 微弯
        stem.data.materials.append(stem_mat)
        smooth_object(stem)

    # ========== 叶片（带叶脉） ==========
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=12, radius=0.45, location=(0.32, 0.35, 1.62))
    leaf = bpy.context.active_object
    leaf.name = "叶片"
    leaf.scale = (2.2, 1.0, 0.12)  # 扁平长叶
    leaf.rotation_euler = (math.radians(-35), math.radians(15), math.radians(-20))
    leaf.data.materials.append(leaf_mat)
    smooth_object(leaf)

    # 叶脉（中央主脉）
    bpy.ops.mesh.primitive_cylinder_add(radius=0.015, depth=0.8, location=(0.4, 0.38, 1.62))
    vein = bpy.context.active_object
    vein.name = "主叶脉"
    vein.scale = (1.0, 1.0, 0.3)
    vein.rotation_euler = (math.radians(-35), math.radians(15), math.radians(-20))
    vein.data.materials.append(vein_mat)
    smooth_object(vein)

    # ========== 地面 ==========
    bpy.ops.mesh.primitive_plane_add(size=8, location=(0, 0, 0))
    ground = bpy.context.active_object
    ground.name = "地面"
    ground.data.materials.append(ground_mat)

    # ========== 场景设置 ==========
    # 阳光
    bpy.ops.object.light_add(type='SUN', location=(5, -5, 10))
    sun = bpy.context.active_object
    sun.name = "主光"
    sun.data.energy = 4
    sun.rotation_euler = (math.radians(45), 0, math.radians(30))

    # 补光
    bpy.ops.object.light_add(type='AREA', location=(-4, 3, 5))
    fill = bpy.context.active_object
    fill.name = "补光"
    fill.data.energy = 80

    # 相机（正面略偏，突出果身）
    bpy.ops.object.camera_add(location=(3, -3, 1.6))
    cam = bpy.context.active_object
    cam.name = "相机"
    cam.rotation_euler = (math.radians(75), 0, math.radians(45))
    bpy.context.scene.camera = cam

    # 渲染设置
    bpy.context.scene.render.engine = 'CYCLES'
    bpy.context.scene.render.resolution_x = 1920
    bpy.context.scene.render.resolution_y = 1080

    # 世界背景
    world = bpy.data.worlds.new("苹果世界")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.95, 0.93, 0.88, 1.0)  # 暖色背景
    bg.inputs[1].default_value = 0.8

    print("=" * 50)
    print("红苹果模型创建完成！")
    print("=" * 50)
    print("\n模型特征：")
    print("- 果身（顶部果洼 + 底部花萼凹陷）")
    print("- 蜡质亮红色果皮 + 高光斑")
    print("- 果点细节（果皮斑点）")
    print("- 微弯棕色果柄")
    print("- 绿色叶片 + 主叶脉")
    print("- 半透明叶片材质")

    # 保存文件
    script_dir = os.path.dirname(os.path.abspath(__file__))
    blend_path = os.path.join(script_dir, "apple.blend")
    bpy.ops.wm.save_as_mainfile(filepath=blend_path)
    print(f"\n已保存：{blend_path}")

if __name__ == "__main__":
    create_apple()
