# 历史资料归档

本目录保存早期 Three.js 浏览器实时建模阶段的题材资料。它们**不是当前正式资产**，不参与网页展示、Release 或 Pages 构建。

## 当前正式资产

仓库当前只发布 Blender 制作的 [`apple-1.0.0`](../apple_doc.md)。正式资产的建模、验证和发布规则见 [建模约定](../modeling_best_practices.md) 与 [项目架构](../project_documentation.md)。

## 归档文档

| 文档 | 说明 |
|---|---|
| [天安门城楼](tiananmen_doc.md) | `0de374f` 之前的 Three.js 实现；结构、尺寸、材质仅供日后迁移参考 |
| [圆头耄耋（橘猫）](maodie_cat_doc.md) | `0de374f` 之前的 Three.js 实现；角色资料、材质和历史优化待办 |

勋章、铁十字没有独立文档，规格仍保留在 `src/models/medal_of_republic.js` 和 `src/models/iron_cross.js`。

## 使用约定

- 归档内容中的尺寸、材质和结构描述的是旧实现，不能作为新 Blender 资产的质量依据。
- 如需把某个题材迁移为正式资产，应按 [建模约定](../modeling_best_practices.md) 重做，并通过 glTF Validator 与浏览器加载测试。
- 归档文档可以更新「迁移状态」说明，但不应把历史实现描述成当前资产。
