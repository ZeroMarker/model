# 文档中心

本仓库的文档索引。根目录 [README](../README.md) 负责项目概览、构建与发布；这里按「正式资产 / 工具资料 / 历史资料」分类。

## 正式资产

当前正式资产只有 Blender 制作的 `apple-1.0.0`。

| 文档 | 内容 |
|---|---|
| [项目架构](project_documentation.md) | Blender → GLB → Three.js → Pages 的职责划分与发布资产 |
| [红苹果 apple-1.0.0](apple_doc.md) | 苹果的建模方式、坐标、质量检查与使用命令 |
| [建模约定](modeling_best_practices.md) | 新资产的源码、几何、材质、导出与验证规则 |
| [Three.js 与 Blender](threejs_vs_blender.md) | 两种生成方式的比较与本项目选型结论 |
| [3D 格式参考](3d_formats.md) | OBJ、FBX、glTF/GLB、USD、3MF、STEP 等格式速查 |

## Forma 资料

Forma 是用于实验的纯 Rust 参数化建模引擎，**不参与正式资产构建**。

| 文档 | 内容 |
|---|---|
| [Forma 文档整理](forma/README.md) | 工具总览、快速开始、安装/部署、与 Blender 的边界 |
| [语言参考](forma/language.md) | `Forma-Pipe` 语法、图元、操作、选择器、单位与格式 |
| [CLI 参考](forma/cli.md) | `forma` / `forma-3d` 子命令、参数、退出码 |
| [MCP / JS / HTTP API](forma/apis.md) | MCP 四工具、WASM API、HTTP 服务接口 |
| [部署](forma/deployment.md) | Docker、Lambda、Edge、浏览器、离线沙箱 |
| [架构与限制](forma/internals.md) | 六 crate、事务内核、设计取舍、路线图 |
| [苹果 Forma 原型](forma/apple.md) | 本仓库的 Forma 苹果：运行方式、实现细节、产物 |
| [苹果差距评估](forma/apple-comparison.md) | Forma 原型与 Blender `apple-1.0.0` 的量化/视觉对比 |

## 工作流

| 文档 | 内容 |
|---|---|
| [GitHub Actions](../.github/WORKFLOWS.md) | 构建、Release、Pages、校验工作流说明 |

## 历史资料

早期 Three.js 运行时建模的题材资料，已归档，**不参与当前构建和发布**。

| 文档 | 内容 |
|---|---|
| [归档说明](archive/README.md) | 归档范围与使用约定 |
| [天安门](archive/tiananmen_doc.md) | 历史 Three.js 天安门模型的结构、尺寸与材质 |
| [圆头耄耋（橘猫）](archive/maodie_cat_doc.md) | 历史 Three.js 橘猫模型的结构与角色资料 |

勋章、铁十字没有独立文档，规格仅存在于 `src/models/medal_of_republic.js` 和 `src/models/iron_cross.js`。

## 阅读路径

- **第一次接触项目**：根 [README](../README.md) → [项目架构](project_documentation.md) → [苹果模型](apple_doc.md)。
- **要改模型/发布**：[建模约定](modeling_best_practices.md) → [工作流](../.github/WORKFLOWS.md)。
- **要评估 Forma**：[Forma 文档整理](forma/README.md) → [苹果原型](forma/apple.md) → [差距评估](forma/apple-comparison.md)。
- **要找历史题材**：[归档说明](archive/README.md)。
