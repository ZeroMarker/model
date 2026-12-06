# 红苹果 · apple-1.0.0

> [文档中心](README.md) · [项目架构](project_documentation.md) · [建模约定](modeling_best_practices.md)

## 资产定义

- 源码：`blender/apple.py`
- 配置：`models/apple.json`（版本、固定随机种子、贴图分辨率、几何与材质预算）
- 正式构建工具：Blender 4.5.3；本地脚本兼容 Blender 4.x。
- 展示：Three.js `GLTFLoader` 加载 GLB，不在浏览器中构造模型。

旧文档中的“红色蜡质果皮、果洼、果点、弯曲果柄、绿色叶片”作为外形需求参考。新模型独立实现，不复刻旧模型的球体叠加、8 个浮动果点或分段圆柱结构。

## 建模

| 部件 | 实现 |
|---|---|
| 果身 | 160 × 112 参数曲面；宽肩收底、轻微不对称、五瓣冠部起伏 |
| 果洼 | 曲面直接形成顶部与底部凹陷，法线平滑 |
| 果皮 | 2048² 颜色贴图与粗糙度贴图；固定种子生成细纹、颜色变化和 2300 个细小果点 |
| 果柄 | 沿连续弯曲路径构造渐细截面，附加木纹与顶端切口 |
| 叶片 | 弯曲网格、锯齿边缘、实体厚度，独立主叶脉和 16 条侧叶脉 |
| 花萼 | 底部五片干褐色萼片 |

不通过额外“高光球”伪造光照；果皮使用 Principled BSDF 的基础颜色、粗糙度和涂层通道，导出为 glTF PBR 与 `KHR_materials_clearcoat`。颜色纹理直接生成图像并嵌入 GLB；无需运行时烘焙或外部纹理请求。

## 坐标与场景

Blender 建模使用 Z-up，自动将最低点移动到 Z=0。GLB 导出时转换为 Y-up，网页保持 Three.js 默认 Y-up。

GLB 只导出选中的模型网格。相机、地面、灯光在导出后添加，仅保存在 `.blend` 预览场景中。`.blend` 内图像均已打包，可单独下载打开。

## 质量检查

- Blender 阶段统计真实三角面与独立材质：三角面少于 100000，材质不超过 10。
- Khronos glTF Validator 阻断错误及警告。
- 打包阶段检查 GLB 头、内嵌贴图、几何与材质存在性、源文件和 PNG 魔数、版本一致性。
- 发布前校验 SHA-256；Pages 复制同一 GLB 文件。
- Playwright 实际加载模型，验证桌面与手机布局、控制按钮、加载失败反馈和减少动态效果设置。

具体面数、文件大小、生成器版本与校验值以 Release 附带的 `apple-1.0.0.json` 为准。

## 使用

```bash
npm run model:build
npm run model:validate
npm run model:package
npm run dev
```

发布和下载说明见项目 README。旧的 `src/models/apple.js` 仅作历史保留。
