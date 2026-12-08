# Image-to-3D 与 Video-to-3D 方案调研

> [文档中心](README.md) · [建模约定](modeling_best_practices.md) · [3D 格式参考](3d_formats.md) · [Three.js 与 Blender](threejs_vs_blender.md)

本文整理当前（2025–2026）主流的 **图生 3D（Image-to-3D）** 与 **视频生 3D（Video-to-3D）** 技术路线，涵盖开源本地模型、商用云端 API、COLMAP-Free 现代重建管线及传统摄影测量工具，并给出与本仓库 `Blender → GLB → glTF 校验 → Three.js` 工作流的衔接方式。

> 本文属于技术调研与选型参考，**不改变**当前正式资产以 Blender 脚本为单一来源的构建约定。

---

## 一、核心定位与选型直觉

- **Image-to-3D（单图 / 多图 → 3D）**：本质是**生成式 AI（Generative 3D）**。输入 1~8 张参考图，模型推断完整几何与 PBR 贴图，直接输出 `.glb` / `.obj`。速度快、容错高，适合概念原型、单物体资产、缺乏多角度实拍的场景；背面和遮挡部分含 AI 补全。
- **Video-to-3D（视频 → 3D）**：按目标分为两类：
  - **单物体资产（要干净 GLB）**：可走「抽帧 → 多视角生成模型」，或「VGGT + 2DGS/摄影测量 → 网格提取」。
  - **完整实景/环境（要照片级漫游）**：主流已从 NeRF 全面转向 **3D Gaussian Splatting（3DGS / 2DGS）**，但原生产物是点云/高斯体（`.ply` / `.splat`），进入传统 WebGL 网格管线需额外做表面提取与贴图烘焙。

---

## 二、Image-to-3D 主流方案对比

### 1. 开源本地部署模型

| 模型 | 开发方 | 核心技术与特点 | 输出格式与材质 | 硬件与耗时参考 | 开源协议 | 适用场景 |
|---|---|---|---|---|---|---|
| **TRELLIS / TRELLIS.2** | Microsoft Research | 基于 O-Voxel 结构化潜空间（4B 参数），极擅长**薄壁、镂空、叶片、毛发、透明/开放曲面**等传统网格易糊掉的结构 | GLB / PLY，内置 PBR 贴图（粗糙度、金属度等） | 建议 24GB VRAM（如 RTX 4090）；草图数秒，高精模型约 1~3 分钟 | **MIT** | 开源本地自托管首选，兼顾细节质量与商用合规 |
| **Hunyuan3D (2.x / 3.x)** | Tencent | 几何（DiT）与贴图（Hunyuan3D-Paint）分离；支持**文本、单图、多图（最多 8 视角）**，可控目标面数，偏水密流形网格 | GLB / OBJ，高分辨率 PBR（新版本支持至 8K） | 16~24GB VRAM，数十秒至数分钟（v3.x 亦有云端 API） | 社区/自定义协议（需核查商用与地域限制；v2.1 等开放权重） | 硬表面产品、需要水密网格（3D 打印）或严格面数预算 |
| **SAM 3D** | Meta AI | 结合 SAM 2/3 分割掩码，直接从**杂乱实拍背景**中抠出目标物体并重建 3D 形状与空间布局（含 Objects / Body 专用分支） | 3D 网格与姿态 | 需 NVIDIA GPU | 开源研究生态 | 实拍场景中按掩码提取单个物体 |
| **TripoSR / TripoSG** | Tripo / Stability AI | 轻量前馈 Transformer，主打极致推理速度 | GLB / OBJ | 6~8GB VRAM，亚秒~数秒 | **MIT** | 低配显卡、大批量快速草稿（细节明显弱于前两者） |

### 2. 商用云端 API（免本地高端显卡）

| 平台 | 核心优势 | 典型成本（商用付费档） | 导出格式 | 适用场景 |
|---|---|---|---|---|
| **Tripo (Tripo3D)** | 生成快（通常 <2 分钟）、API 与 Webhook 体验好、支持多图与智能四边面/拓扑优化 | Pro ~$20/月，约 **$0.10 / 模型** | GLB, FBX, OBJ, USDZ, STL | 自动化管线集成、高性价比批量生成 |
| **Meshy** | 一体化资产生产流（AI 重贴图、拓扑清理、角色自动绑骨）、Blender/Unity/Unreal 插件完善 | Pro ~$20/月，约 **$0.20–0.40 / 模型** | GLB, BLEND, FBX, OBJ, USDZ | 游戏资产、角色动画与后续手工精修 |
| **Hyper3D Rodin** | 几何细节、高模表面锐度与复杂造型还原度顶尖 | Creator ~$30/月，约 **$0.30–1.00+ / 模型** | GLB, GLTF, FBX, OBJ, USDZ | 高精度展示级 Hero Asset |

> 注：以上平台免费档通常限制商用权利、强制公开资产或限制下载；实际集成前以各平台最新 API 价格与服务条款为准。

---

## 三、Video-to-3D 三大技术路线对比

### 路线总览

| 路线 | 核心流程 | 代表工具 / 项目 | 优点 | 局限 | 推荐用途 |
|---|---|---|---|---|---|
| **路线 A：视频抽帧 → 多视角生成** | `ffmpeg` 抽帧 → 背景抠图（SAM）→ 选 4~8 视角送多图 Image-to-3D | `ffmpeg` + SAM + **Hunyuan3D / Tripo 多图模式** | 分钟级出干净 GLB + PBR；对拍摄抖动、弱纹理、轻微反光容错极高 | 细节含 AI 脑补，不保证毫米级几何测量精度 | **单物体资产（商品、水果、手办）快速转 GLB** |
| **路线 B：COLMAP-Free 现代重建（VGGT + 2DGS/3DGS）** | 视频抽帧 → **VGGT / DUSt3R** 秒级估相机位姿与稠密点云 → **gsplat / 2DGS** 训练 → TSDF / SuGaR 提取网格 | `recon3d`、VGGT + `gsplat`、2DGS、SuGaR | 省去耗时且易失败的 COLMAP；2DGS（表面对齐圆盘）比标准 3DGS 更易提取平滑网格 | 显存要求高；原生 3DGS 为 `.ply/.splat`，转 GLB 需额外网格化与贴图烘焙 | **本地开源高保真重建（物体或中小型场景）** |
| **路线 C：传统摄影测量 & 一体化扫描工具** | 视频自动抽帧 → SfM 特征匹配 / 3DGS → 网格重建与 UV 贴图导出 | 开源本地：**Meshroom**、**LichtFeld Studio**<br>商用/App：**KIRI Engine**、**Polycam**、**RealityScan** | 几何比例与纹理忠于实拍；KIRI/Polycam 支持手机环拍直出 GLB 与 AI 抠背景 | 纯色、镜面、玻璃、透明物体易重建失败；本地 Meshroom 计算耗时较长 | **实景文物/商品扫描、对真实尺寸还原要求高** |

### 路线 B 典型本地流水线（COLMAP-Free）

```text
视频 (MP4)
  ↓ 均匀采样 / 最远点采样（去冗余模糊帧）
关键帧序列
  ↓ VGGT / DUSt3R（前馈秒级估计相机位姿 + 深度/点云，替代 COLMAP）
位姿与初始点云
  ↓ 2DGS / gsplat（表面对齐高斯训练）
高斯场 (.ply)
  ↓ TSDF 融合 / SuGaR 表面提取 + UV 烘焙
原始网格 (.obj / .glb)
```

---

## 四、常见坑与工程注意事项

1. **3DGS 产物不等于 GLB 网格**：标准 3DGS 导出的是 `.ply` / `.splat` 辐射场点云，Three.js 原生 `GLTFLoader` 无法直接加载（需要专用 Splat 渲染器）。若要走本仓库的标准 GLB 展示链路，必须经过 **2DGS / SuGaR / TSDF 网格提取与贴图烘焙**。
2. **面数与拓扑失控**：AI 生成与重建网格动辄数十万三角面，且常含非流形边、孤立碎面、反向法线，直接放进网页会导致体积暴涨与移动端卡顿。
3. **坐标系与尺寸漂移**：不同工具导出的轴向（Z-up / Y-up）、原点位置（质心 vs 底面中心）和物理尺寸（无尺度单位）各不相同，不统一会导致网页相机取景异常。
4. **贴图与材质兼容性**：部分工具导出顶点色（Vertex Color）或非标准材质扩展，进入 Three.js 可能偏暗或丢失高光；需要统一转换到标准 Principled BSDF（Metallic-Roughness PBR）并内嵌图像贴图。
5. **协议与商用合规**：开源模型并非全部 MIT（如部分权重含商用规模或地域限制），引入正式资产前必须核对许可证。

---

## 五、与本仓库工作流的衔接方案

本仓库（见 [项目架构](project_documentation.md) 与 [建模约定](modeling_best_practices.md)）对正式资产有明确质量红线：**三角面 < 100000、独立材质 ≤ 10、Blender Z-up 底面 Z=0、GLB Y-up 导出、内嵌 PBR 贴图、Khronos glTF Validator 0 error / 0 warning**。

因此，Image/Video-to-3D 最适合作为**上游粗模/初稿生成器**，再由 Blender 脚本执行标准化后处理，无缝接入现有验证与发布链路：

```text
图片 / 视频
  ↓ Image-to-3D（TRELLIS.2 / Tripo API）或 Video-to-3D（抽帧多图 / VGGT+2DGS / KIRI）
原始网格 (raw.glb / raw.obj)
  ↓ Blender 4.5.3 自动清理脚本（修补法线、减面/重拓扑、对齐底面 Z=0、烘焙内嵌 PBR）
规范化产物 (.blend + .glb + 预览图)
  ↓ 复用本仓库现有命令
npm run model:validate  →  npm run model:package  →  Three.js 展示与 Playwright 测试
```

### Blender 后处理检查清单

- **几何清理**：合并重复顶点、删除孤立碎面、统一法线朝向、Decimate 或 Remesh 将三角面压至 `models/<id>.json` 预算内（`< 100000`）。
- **坐标与尺度**：在 Blender（Z-up）中居中并将包围盒底面贴齐 `Z = 0`，缩放到真实物理尺度；导出 GLB 时由导出器转换为 Y-up。
- **材质规范**：统一映射到标准 Principled BSDF（Base Color、Roughness、Metallic、Normal），贴图尺寸压缩至合理分辨率（如 1024 / 2048）并内嵌到 `.glb` 与 `.blend`。
- **自动验收**：运行 `npm run model:validate` 确认 glTF Validator 零错误零警告，再运行 `npm run test:browser` 验证桌面与移动端渲染效果。

---

## 六、选型速查

| 你的情况 | 推荐方案 |
|---|---|
| 有 24GB 显存本地 GPU，追求**开源 + MIT 商用安全 + 细节好** | **TRELLIS.2**（单图）+ Blender 后处理 |
| 需要**水密网格、严格控面数、多视角参考图融合** | **Hunyuan3D**（开源版或 API，注意核对商用条款） |
| **无本地高端 GPU**，想最快通过脚本批量出 GLB | **Tripo API**（单图/多图，约 $0.10/个） |
| 需要**手机环拍实物视频**最快拿到 GLB | **KIRI Engine** 或 **Polycam** 导出 GLB → Blender 清理 |
| 想在本地用开源方案把**实拍视频**转成高保真 3D 网格 | **VGGT + 2DGS / `recon3d`**（或传统 **Meshroom**）→ Blender 清理 |
| 要从**杂乱实拍照片**里只提取某一个物体 | **Meta SAM 3D**（掩码分割 + 3D 重建） |
