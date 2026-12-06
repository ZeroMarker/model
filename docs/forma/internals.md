# 架构、设计取舍与限制

> [文档中心](../README.md) · [Forma 文档](README.md)

> 对应上游 `v0.4.5`。用于快速理解 Forma 的内部结构，以及它为什么适合/不适合某类任务。

## 1. 六个 crate，两层成员

Forma 用一个纯 Rust 几何/语言核心，外包四层薄运行时：

```text
默认核心（default-members）
├── forma-core   f64 PolyMesh 内核、布尔、倒角、抽壳、细分、渲染、导入导出
├── forma-lang   Forma-Pipe / Forma-DSL / GBNF / 规范
├── forma-cli    原生 CLI（forma）
└── forma-mcp    stdio JSON-RPC MCP server

可选层（excluded from default-members）
├── forma-wasm   wasm32-unknown-unknown + wasm-opt，支撑 npm forma-3d
└── forma-server 零依赖多线程 HTTP/1.1 微服务
```

另有独立可选的 `forma-print`（3D 打印 DFM 插件），同样不进入默认构建。

这样拆分的目的：

- 只用 CLI/MCP 的用户不承担 WASM/HTTP 的编译时间和依赖。
- 所有运行面共享同一套解析、求值、校验、渲染与导出代码，几何结果一致。
- 二进制体积和 MCP token 预算可控。

## 2. 事务式内核

每次脚本求值的生命周期：

```text
Pipe/DSL 脚本
  → forma-lang 解析
  → Scene 压入 O(1) Arc CoW 快照
  → PolyMesh 操作 / BVH CSG
  → MeshInvariants 校验（WT=ok、NM=0）
     ├─ 失败 → 自动回滚（恢复 Arc、标量、Unit）
     └─ 成功 → 输出约 100 token 的 delta 观察
                → 按需导出 GLB/STEP/3MF/PNG/SVG
```

关键点：

- **Copy-on-write 快照**：每个命名 part 存在 `BTreeMap<String, Arc<PolyMesh>>`，快照只复制智能指针，不复制顶点/面数组。
- **局部修改**：操作生成新的 `PolyMesh`，只替换被修改 part 的 `Arc`，未修改 part 在快照之间共享。
- **自动回滚**：任一操作报错或严格校验失败，恢复求值前的几何、标量和单位。
- **观察通道**：返回 `V/F/WT/NM/B/g/vol/bbox/size/tags`，让 agent 不必每步渲染图片。

## 3. 流形校验

`MeshInvariants::compute` 单遍排序半边 + Union-Find 组件分析，检查：

- 水密性（每条无向边恰好两个半边）；
- 非流形边数；
- 开放边界边数；
- 半边绕向一致性；
- 顶点坐标有限（无 NaN/Inf）；
- 退化面（面积 `< 1e-12` 或顶点数 `< 3`）；
- 有符号体积、表面积、紧致度；
- Euler 亏格、连通分量。

严格模式默认开启；关闭需要显式 `--no-strict`。

## 4. MCP 的渐进式披露

基础工具只有四个（`eval`、`inspect`、`tx`、`export`），核心语法内嵌在 `eval` 描述中。高级域（`deform`、`curves`、`uv`、`remesh`、`scene`）编译在 `forma-lang` 里，但只在 `inspect({ topic })` 时返回，不占基础提示 token。

## 5. 设计动机

上游把 headless Blender + `bpy` 的问题归纳为四类，并对应四个设计决策：

| 问题 | Forma 的做法 |
|---|---|
| 整数拓扑索引脆弱，布尔/细分后索引全变 | 语义选择器（`vertical`、`top_rim`、`outer_rim` 等） |
| 命令式脚本冗长、token 多 | 声明式管道 + 宏 + 列表推导 + 融合导出 |
| 布尔失败静默产生非流形网格 | 默认严格流形校验，失败回滚 |
| 桌面运行时体积大、部署重 | 纯 Rust、小二进制、无 GPU、WASM/Edge 可运行 |

## 6. 已知限制

### 几何与格式

- `.step` 是**平面面片 B-Rep**，不含解析圆柱、NURBS 或真实 CAD 曲面；需要高精度 CAD 交换时要评估。
- `.blend` 导出依赖本机 Blender，不是纯 Rust 实现。
- 渲染是零 GPU 的 studio 预览（SSAO-lite + 深度轮廓），不是影视级 PBR/EEVEE。
- 导入支持 `.glb`、`.obj`、`.stl`；不含 FBX、USD 等格式。

### 建模能力

- 面向参数化硬表面/机械件；有机形体、雕刻、复杂贴图绘制不是强项。
- 有 `deform`（bend/twist/taper/curve/lattice）、`subsurf`、`loft`、`sweep` 等，但没有 Blender 的雕刻笔刷与完整修改器栈。
- 动画、绑定、蒙皮、形态键、贴图烘焙明确列为核心范围之外（计划由独立 companion app 承担）。

### 工程与生态

- 版本仍在 `0.4.x` 快速迭代，MCP 参数、文档数字、命令行为可能变化。
- 上游文档内部存在口径差异（如 MCP token 数 721 / 723 / 900，二进制体积 1.3/1.7/1.8 MB），以实际构建和 `tools/list` 为准。
- 基准数据来自项目自述和其验证报告，未在本仓库独立复现。
- 许可证 **GPL-3.0-or-later**，闭源分发/嵌入需做许可证评估。

## 7. 路线图要点

上游 `ROADMAP.md` 的当前状态：

- **已可用**：水密内核、布尔/倒角/抽壳/细分/remesh/decimate、`pipe`/`loft`/`sweep`/`thread`/`text3d`、严格校验、事务回滚、PNG/SVG 输出、GLB/OBJ/STL 导入、GLB/STEP/3MF/STL/OBJ/SVG/BLEND 导出。
- **可选插件**：`forma-print` Tier 1（打印机配置、材料、DFM 检查、热力图、自动摆放、AMS/MMU 3MF、mm STEP、离线 RAG）。
- **计划中**：`forma-print` Tier 2/3、`forma-ue`（UE5/OpenUSD、碰撞体、Lightmap UV2、自动 LOD、`.usda`）、曲率对齐四边面重拓扑（`forma-retopo`，可行性阶段）。
- **明确不在核心**：完整 PBR/EEVEE 渲染器、角色绑定/动画/形态键/贴图烘焙（计划为独立应用）。

## 8. 与 Blender 的边界

| 任务 | 建议工具 |
|---|---|
| 参数化支架、外壳、齿轮、螺纹、管道、装配 | Forma |
| 需要流形校验、CI 批量生成、agent 自动建模 | Forma |
| 有机曲面、雕刻、毛发、复杂材质 | Blender |
| 骨骼、动画、形态键、影视渲染 | Blender |
| 需要解析曲面/NURBS 的 STEP | 专业 CAD（Forma 仅平面面片） |
| 需要 `.blend` 源文件 | Forma 生成后经本机 Blender 桥接，或直接用 Blender |

## 9. 参考

- 上游架构说明：<https://github.com/wrong-nebula/forma/blob/main/docs/explanation/architecture.md>
- 上游设计动机：<https://github.com/wrong-nebula/forma/blob/main/docs/explanation/why-forma.md>
- 上游路线图：<https://github.com/wrong-nebula/forma/blob/main/ROADMAP.md>
- 上游贡献预算：<https://github.com/wrong-nebula/forma/blob/main/CONTRIBUTING.md>
