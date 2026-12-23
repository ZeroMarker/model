# 文档中心

本仓库的文档索引。根目录 [README](../README.md) 负责项目概览、构建与发布；这里按「资产与架构 / 选型与参考 / 工作流」分类。

## 资产与架构

当前正式资产为 Blender 制作的 `apple-1.0.0`，同时支持通过 `blender/cleanup.py` 接入外部原始网格（Image/Video-to-3D、扫描模型）。

| 文档 | 内容 |
|---|---|
| [项目架构](project_documentation.md) | 多来源资产 → Blender 规范化 → GLB → Three.js → Pages 的职责划分 |
| [红苹果 apple-1.0.0](apple_doc.md) | 苹果的建模方式、坐标、质量检查与使用命令 |
| [湘潭大学校园建模方案](xtu-campus-plan.md) | 三道拱门样板、全校布局、分区制作与验收 |
| [湘大建模记录](xtu/README.md) | 参考资料、比例限制、南门广场与建筑清单 |
| [湘大校园导览发布说明](xtu/release.md) | 离线查看、分区部署、性能和验收记录 |
| [湘大校园地形](xtu/terrain.md) | 原始地表、整平模型、配准误差和离线查看 |
| [建模约定](modeling_best_practices.md) | 新资产的源码、几何、材质、导出与验证规则 |

## 选型与参考

| 文档 | 内容 |
|---|---|
| [Image/Video-to-3D 方案调研](image_video_to_3d.md) | 图生/视频生 3D 主流开源模型、API、3DGS 重建与本仓库衔接方案 |
| [Three.js 与 Blender](threejs_vs_blender.md) | 两种生成方式的比较与本项目选型结论 |
| [3D 格式参考](3d_formats.md) | OBJ、FBX、glTF/GLB、USD、3MF、STEP 等格式速查 |

## 工作流

| 文档 | 内容 |
|---|---|
| [GitHub Actions](../.github/WORKFLOWS.md) | 构建、Release、Pages、校验工作流说明 |

## 阅读路径

- **第一次接触项目**：根 [README](../README.md) → [项目架构](project_documentation.md) → [苹果模型](apple_doc.md)。
- **要新增/修改模型或发布**：[建模约定](modeling_best_practices.md) → [工作流](../.github/WORKFLOWS.md)。
- **要接入图生/视频生 3D 模型**：[Image/Video-to-3D 方案调研](image_video_to_3d.md) → `blender/cleanup.py`。
