# 项目架构

> [文档中心](README.md) · [苹果模型](apple_doc.md) · [建模约定](modeling_best_practices.md)

当前主线是 **Blender → GLB → Three.js → GitHub Pages**，首个资产版本为 `apple-1.0.0`。

## 职责划分

| 层级 | 源码 | 职责 |
|---|---|---|
| 注册表 | `models/index.json` | 多资产索引与来源类型（`blender-script` / `imported-mesh`） |
| 配置 | `models/<id>.json` | 版本、种子、预算、贴图分辨率 |
| 建模/清理 | `blender/<id>.py` / `blender/cleanup.py` | Blender 脚本建模或外部网格规范化、GLB 导出与预览 |
| 校验 | `scripts/validate-glb.mjs` | Khronos glTF Validator |
| 打包 | `scripts/package-model.py` | 资产完整性、元数据、SHA-256、ZIP、站点资源 |
| 展示 | `site/main.js` | GLTFLoader、PBR 灯光、取景、交互、资源释放 |
| 发布 | `.github/workflows/` | 构建、验证、Release、Pages 部署 |

网页通过 `BASE_URL` 加载同源 `models/apple-1.0.0.glb`（三维模型）、`models/apple-1.0.0.png`（加载前封面）和 `models/apple.json`（版本与几何元数据），支持 GitHub Pages 的 `/model/` 子路径。版本号统一来自 `models/apple.json`，页面在运行时校验 `apple.json` 的 `tag` 与之一致，不匹配即报错。展示层使用 Y-up、响应式取景，尺寸变化由 ResizeObserver 处理。模型不在视口内或标签页隐藏时停止渲染；减少动态效果偏好关闭自动旋转。

## 发布资产

一个 Release 包含 `.blend`、`.glb`、`.png`、`.json`、`.zip`、`SHA256SUMS`。GLB 与展示站使用同一次构建的相同文件；模型元数据包含版本、生成器、三角面、材质数、文件大小与哈希。

main 推送构建开发展示；`<id>-<version>` 标签（如 `apple-1.0.0`）创建对应模型的版本 Release 并部署。发布与 Pages 共用并发组，避免同时部署。

操作说明见 [README](../README.md)，苹果结构见 [apple_doc.md](apple_doc.md)，外部 AI/扫描模型接入见 [image_video_to_3d.md](image_video_to_3d.md)，完整文档索引见 [docs/README.md](README.md)。
