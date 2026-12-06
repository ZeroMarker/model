# Forma-Pipe 语言参考

> [文档中心](../README.md) · [Forma 文档](README.md)

> 对应上游 `v0.4.5`。精确的实时规范请运行 `forma spec`（约 485 `o200k` tokens）或 `npx forma-3d spec`。

## 1. 坐标、单位与求值规则

- **坐标系**：内部右手系 **Z-up**。导出 `.glb` 时自动转成 glTF 的 Y-up（`[x, z, -y]`）。
- **默认单位**：`1.0` = 1 米。可用脚本内 `units("mm")`，或 CLI `--unit mm`、JS `{ unit: "mm" }`、HTTP `"unit": "mm"` 覆盖。
- **支持单位**：`um`、`mm`、`cm`、`m`、`in`、`ft`（含常见全称别名，大小写不敏感）。
- **默认导出对象**：最后赋值或最后修改的 part；多 part 装配需显式 `--scene` / `scene: true`。
- **变量作用域**：
  - 标量变量在 MCP 的有状态 `eval` 调用之间保持，并随 `tx` 回滚。
  - 以 `_` 开头的网格变量（如 `_tmp = ...`）只在本脚本内有效，不进入 `scene.parts`，也不会被 `scene: true` 导出。
  - `del("name")` 从场景中删除指定 part。
- **事务**：每次 `eval_script` 执行前自动压入撤销快照；任一语句失败或违反严格流形约束时，几何、标量和 `Scene.unit` 一起回滚。

## 2. 两种方言

| 方言 | CLI `--dialect` | 形式 |
|---|---|---|
| `Forma-Pipe`（默认） | `pipe`、`forma-pipe`、`a`、`default` | 表达式管道：`name = prim \| op \| op` |
| `Forma-DSL`（紧凑） | `compact`、`dsl`、`forma-dsl`、`b` | 面向行的命令式语句：`new`、`add`、`sub`、`int`、`bev`、`shl`、`ext`、`ins`、`subdiv`、`mov`、`rot`、`scl`、`z0`、`mir`、`del`、`ckpt`、`rb`、`undo`、`units` |

日常与 agent 场景优先使用 `Forma-Pipe`。

## 3. 语法要点

```forma
# 赋值 + 多行管道
part = box(4, 2, 0.4)
  | bevel(vertical, 0.1)
  | shell(0.15, open_top=true)

# 标量参数
m = 2.0
z1 = 12
cd = m * (z1 + z2) / 2

# 宏
def ring(n, r, z=0) = [(r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), z) for i in range(n)]

# 列表推导（range 支持 1/2/3 个参数）
holes = [(r * cos(2 * pi * i / n), r * sin(2 * pi * i / n), 0) for i in range(n)]

# 预置几何参数：at / z0 / rot
cyl(0.5, 1, at=(1, 2, 0), rot=(0, 0, 30))
```

- 运算符：`+ - * /`；数学函数：`sqrt sin cos tan asin acos atan atan2 abs`；常量：`pi`。
- 关键字参数与坐标列表：`at=(x,y,z)`、`at=[(x,y,z), ...]`（批量）、`z0=Z`、`rot=(rx,ry,rz)`。
- `z0=` 表示让物体底面落在指定 Z；同时给出 `at` 时 `z0` 优先。

## 4. 图元

| 图元 | 签名 | 说明 |
|---|---|---|
| `box` | `box(sx, sy, sz, at=, z0=)` | 轴对齐长方体，默认中心在原点 |
| `cyl` | `cyl(r, h, segs=32, axis=z, at=, z0=)` | 圆柱；`segs=6` 时顶点位于 `k*60°` |
| `cone` | `cone(r0, r1, h, segs=32, axis=z)` | 圆台/圆锥（`r1=0` 为锥） |
| `sphere` | `sphere(r, segs=32)` | 闭合水密球 |
| `torus` | `torus(R, r, segs=32)` | 主半径 `R`、管半径 `r` |
| `pipe` | `pipe(ro, ri, h, segs=32, axis=z)` | 空心圆柱 |
| `revolve` | `revolve([(r, z), ...], segs=32)` | 绕 Z 轴旋转轮廓，自动在 `r=0` 闭合 |
| `arc_tube` | `arc_tube(center=(x,y,z), rx=, rz=, start=-90, end=90, r=0.08)` | 沿 XZ 椭圆弧扫掠的圆管 |
| `tube` | `tube([(x,y,z), ...], r=0.08, closed=false)` | 沿 3D 折线/贝塞尔/NURBS 路径的圆管 |
| `extrude2d` | `extrude2d([(x,y), ...], z0=0, z1=1, holes=)` | 2D 多边形挤出，可带内孔 |
| `gear` | `gear(teeth, module=1.0, h=1.0, pressure_angle=20, bore=0)` | 渐开线直齿轮；0 号齿在 `+X` |
| `loft` | `loft([(z, [(x,y), ...]), ...], segs=24)` | 多个平面截面之间放样（`segs` 8..128） |
| `thread` | `thread(r0, r1, pitch, turns, segs=28)` | 螺旋螺纹实体（`r0` 小径，`r1` 大径） |
| `sweep` | `sweep(profile2d, path3d, scale_end=1.0, twist=0.0, closed=false)` | 平行传输扫掠，可锥化/扭转 |
| `text3d` | `text3d("TEXT", height=0.5, depth=0.1)` | 水密 3D 挤出文字（`size=` 为别名） |
| `load` | `load("path.glb|obj|stl", yup=)` | 导入现有网格；HTTP 服务中读取 `assets` 键 |

## 5. 操作与查询

| 类别 | 操作 |
|---|---|
| 布尔 | `add(b, at=)`、`cut(b, at=)`、`intersect(b)`；`at=[...]` 会批量执行不相交布尔 |
| 拓扑修改 | `shell(t, open_top=true)`、`subsurf(levels=1, crease=false)`、`bevel(edges, w, segs=1)`、`extrude(faces, d)`、`inset(faces, amt, depth=0)` |
| 变换与放置 | `move(x,y,z)`、`rot(rx,ry,rz)`（度）、`scale(sx,sy,sz)`、`align(x|y|z, min|center|max, val)`、`on(base, gap=0)`、`align_z0(z)` |
| 阵列/对称 | `mirror(x|y|z)`、`array(n, step)` / `pattern_linear(n, step)`、`radial(n, r=, axis=z)` / `pattern_radial(n, r=, axis=z)` |
| 网格处理 | `decimate(ratio=0.5, faces=)`、`remesh(voxel_size=0.0)`、`bisect(normal=(0,0,1), offset=0.0, clear_inner=false)`、`smooth(angle=35, weighted=true)`、`flat()`、`unwrap(angle=45, margin=0.01)` |
| 材质 | `mat(name, color=(r,g,b[,a]), metallic=0.0, roughness=0.5, alpha=1.0, emissive=(r,g,b), emissive_strength=1.0, transmission=0.0, ior=1.5, double_sided=false, faces=)`、`color(r,g,b[,a], alpha=)` |
| 查询/状态/单位 | `clearance(a, b)`、`section(part, z)`、`features(part)` / `facts(part)`、`units("m|cm|mm|um|in|ft")`、`checkpoint(tag)`、`rollback(tag)`、`undo()`、`del(name)` |

### 语义选择器

不要使用整数顶点/边索引。Forma 用语义标签定位：

| 用途 | 内置选择器 |
|---|---|
| 边选择（`bevel`） | `vertical`、`horizontal`、`top_rim`、`bottom_rim`、`outer_rim`、`sharp`、`sharp:<deg>`、`boundary`、`all` |
| 面选择（`extrude`、`inset`、`mat`） | `top`、`bottom`、`front`、`back`、`left`、`right`、`sides`、`all` |

几何操作会自动传播面标签（`top`、`bottom`、`hole`、`bevel`、`side` 等），所以连续布尔之后仍可 `bevel(vertical, w)`。

## 6. 渐进式主题（高级操作）

基础语法只包含常用操作。高级能力通过 `forma spec --topic <name>`、MCP `inspect({ topic })`、HTTP `GET /spec?topic=<name>` 或 `getSpecTopic(name)` 按需加载：

| 主题 | 包含内容 |
|---|---|
| `deform` | `solidify(t, offset=-1.0, open_top=false)`；`deform("bend"|"twist"|"taper", axis=, angle=, factor=, subdivs=)`；`deform("curve", path=, axis=)`；`deform("lattice", corners=[8 个 Vec3])` |
| `curves` | `bezier([...], segs=24)`、`nurbs([...], degree=3, segs=32, weights=)`、`extrude2d(..., holes=...)`、`sweep(profile2d, path3d, ...)` |
| `uv` / `normals` | `smooth(angle=35, weighted=true)`、`flat()`、`unwrap(angle=45, margin=0.01)`、`decimate(ratio=0.5, faces=)` |
| `remesh` | `remesh(voxel_size=0.0)`（`0` 表示自动 `diag/28`）、`bisect(...)`、`load(...)` |
| `scene` | 多对象场景导出/渲染、`_` 局部变量、`del("name")` |

## 7. 严格校验指标

严格模式（默认开启）要求：

| 指标 | 观察键 | 要求 |
|---|---|---|
| 水密 | `WT=ok` | `boundary_edges == 0`，每条无向边恰被两个半边共享 |
| 非流形边 | `NM=0` | 必须为 0 |
| 开放边界 | `B=0` | 必须为 0 |
| 绕向一致 | 计入 `ok` | 共享边两侧半边方向相反 |
| 非法顶点 | 计入 `ok` | 无 NaN/Inf |
| 退化面 | 计入 `ok` | 面积不小于 `1e-12`，且至少 3 个顶点 |
| 体积/面积 | `vol=...` | 正体积，紧致度 `volume / surface_area^1.5 >= 1e-9` |
| 拓扑统计 | `V=`、`F=`、`g=` | 顶点、面、Euler 亏格 |

失败时 `eval --strict` 会回滚并返回退出码 `3`。

## 8. 完整示例

### 五孔法兰

```forma
flange = box(4, 2, 0.4)
  | mat("brushed_steel", color=(0.55, 0.68, 0.85), metallic=0.9, roughness=0.25)
  | cut(cyl(0.5, 1.0))
  | cut(cyl(0.25, 1.0), at=[(-1.4,-0.5,0), (-1.4,0.5,0), (1.4,-0.5,0), (1.4,0.5,0)])
  | bevel(vertical, 0.08)
section(flange, 0.0)
```

### 带倒角与抽壳的外壳

```forma
enclosure = box(3.0, 2.0, 1.0, z0=0)
  | bevel(vertical, 0.2, segs=3)
  | shell(0.15, open_top=true)
  | mat("anodized_teal", color=(0.18, 0.56, 0.60), metallic=0.7, roughness=0.35)
```

### 螺纹六角螺栓

```forma
_head = cyl(0.7, 0.4, segs=6, z0=0)
_shank = thread(0.32, 0.42, 0.16, 6) | align_z0(0.38)
bolt = _head | add(_shank)
  | mat("titanium", color=(0.74, 0.78, 0.84), metallic=0.92, roughness=0.22)
```

### 齿轮啮合

```forma
units("mm")
m = 2.0
z1 = 12
z2 = 24
h = 8.0
cd = m * (z1 + z2) / 2

pinion = gear(z1, module=m, h=h, bore=3, z0=0)
wheel = gear(z2, module=m, h=h, bore=4, z0=0)
  | rot(0, 0, 180 / z2)
  | move(cd, 0, 0)
```

规则：0 号齿在 `+X`；中心距为 `m*(z1+z2)/2`；`z2` 为偶数时第二齿轮绕 Z 旋转 `180/z2` 度，奇数时为 0 度。

## 9. 常见坑

- **通孔切割**：切刀要比目标板厚，例如 `0.4` 厚的板用 `cyl(0.5, 1.0)`，避免共面薄片。
- **拼接**：`add()` 连接两个实体时让它们轻微重叠（如 `0.02`），不要恰好零厚度相切。
- **倒角顺序**：抽壳前先 `bevel(vertical, w)`，内外壁更干净。
- **批量开孔**：用 `at=[...]` 一次 `cut`，比多次链式 `cut` 更快、拓扑更干净。
- **多 part 导出**：必须 `--scene` / `scene: true`，否则只导出最后一个修改的 part；不要为了导出而用布尔把装配体合成一个网格。
- **临时对象**：用 `_` 前缀，避免污染 `scene.parts` 和场景导出。
- **3D 打印**：先用 `units("mm")`；功能配合面和孔优先，装饰性倒角后做。

## 10. 格式与单位

| 格式 | 导入 | 导出 | 单位行为 |
|---|---|---|---|
| `.glb` | 是 | 是 | 顶点按 `meters_per_unit()` 缩放到米，Z-up → Y-up；支持 PBR、透明、自发光、UV、多节点场景 |
| `.step` / `.stp` | 否 | 是 | 头部声明单位；平面面片 B-Rep，无解析圆柱/NURBS |
| `.3mf` | 否 | 是 | `model/@unit` 声明单位；适合 3D 打印切片器 |
| `.stl` | 是 | 是 | 无单位字段，保留模型单位；三角网格 |
| `.obj` | 是 | 是 | 无单位字段，保留模型单位；支持多对象 `o <name>` |
| `.png` | 否 | 是 | 软件光栅预览（4 视图 `quad` 或单视图） |
| `.svg` | 否 | 是 | 三视图正交工程图，标注模型单位 |
| `.blend` | 否 | 是 | 通过本机 Blender 桥接导出 |

导出时的默认值：

- `.glb` 总是米（glTF 规范）。
- `.3mf` / `.step` 携带声明的单位。
- `.stl` / `.obj` 不做单位换算。
