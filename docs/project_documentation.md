# 项目架构

> [文档中心](README.md) · [苹果模型](apple_doc.md) · [建模约定](modeling_best_practices.md)

当前主线是 **Blender → GLB → Three.js → GitHub Pages**，首个资产版本为 `apple-1.0.0`。

## 职责划分

| 层级 | 源码 | 职责 |
|---|---|---|
| 配置 | `models/apple.json` | 版本、种子、预算、贴图分辨率 |
| 建模 | `blender/apple.py` | 高精度苹果曲面、贴图、果柄/叶片、GLB 导出与预览 |
| 校验 | `scripts/validate-glb.mjs` | Khronos glTF Validator |
| 打包 | `scripts/package-model.py` | 资产完整性、元数据、SHA-256、ZIP、站点资源 |
| 展示 | `site/main.js` | GLTFLoader、PBR 灯光、取景、交互、资源释放 |
| 发布 | `.github/workflows/` | 构建、验证、Release、Pages 部署 |

网页通过 `BASE_URL` 加载同源 `models/apple-1.0.0.glb`（三维模型）、`models/apple-1.0.0.png`（加载前封面）和 `models/apple.json`（版本与几何元数据），支持 GitHub Pages 的 `/model/` 子路径。版本号统一来自 `models/apple.json`，页面在运行时校验 `apple.json` 的 `tag` 与之一致，不匹配即报错。展示层使用 Y-up、响应式取景，尺寸变化由 ResizeObserver 处理。模型不在视口内或标签页隐藏时停止渲染；减少动态效果偏好关闭自动旋转。

## 发布资产

一个 Release 包含 `.blend`、`.glb`、`.png`、`.json`、`.zip`、`SHA256SUMS`。GLB 与展示站使用同一次构建的相同文件；模型元数据包含版本、生成器、三角面、材质数、文件大小与哈希。

main 推送构建开发展示；`apple-*` 标签创建版本 Release 并部署该版本。发布与 Pages 共用并发组，避免同时部署。

## 历史实现

仓库之前使用 Three.js 在浏览器实时构建五个简化模型，源码仍保留在 `src/models/`。当前 Blender 资产仅包含苹果，其余题材（天安门、橘猫、勋章等）尚未迁移，其文档已标注为历史资料：[`archive/tiananmen_doc.md`](archive/tiananmen_doc.md)、[`archive/maodie_cat_doc.md`](archive/maodie_cat_doc.md)；勋章与铁十字没有独立文档，规格仅存在于 `src/models/medal_of_republic.js` 和 `iron_cross.js`。

操作说明见 [README](../README.md)，苹果结构见 [apple_doc.md](apple_doc.md)；Forma 原型见 [forma/apple.md](forma/apple.md)，完整文档索引见 [docs/README.md](README.md)。
