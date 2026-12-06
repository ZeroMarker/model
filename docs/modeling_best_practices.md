# Blender 资产建模约定

> [文档中心](README.md) · [项目架构](project_documentation.md)

## 源码与产物

1. Blender 脚本是建模源；现有文字文档可作为题材与外观参考，不要求复制旧粗模。
2. 版本和预算放在 `models/<id>.json`；发布标签使用 `<id>-<version>`。
3. `.blend`、`.glb`、预览图、贴图、ZIP 等均由工作流生成，不提交到 Git。
4. 同一源码与种子应产生相同的几何和纹理设计；不承诺不同 Blender 版本/平台的二进制文件逐字节一致。

## 建模质量

- 先确定轮廓、比例、曲面连续性，再增加材质与微观细节。
- 优先使用连续曲面和明确拓扑，避免大量相交基础体模拟有机形态。
- 细微色斑和表皮变化放入纹理；轮廓、果柄、叶片等使用真实几何。
- 平滑法线；单模型三角面 < 100000，独立材质 ≤ 10。
- 物体命名表达真实部件，随机内容固定种子。
- Blender 中 Z-up、底面 Z=0；GLB 导出为 Y-up，不在网页重复旋转轴向。

## 材质与导出

- 使用可导出的 Principled BSDF PBR 通道与图像纹理。
- 不假设 Blender 程序化节点会被 GLB 保存；需要的外观先转换为图像贴图。
- `.blend` 打包纹理，`.glb` 内嵌纹理，不依赖本地路径。
- 导出只包含模型；拍摄用地面、灯光、相机只存于 `.blend`。
- 导出后用 glTF Validator 检查并在真实浏览器中加载。

## 验证与发布

```bash
npm run model:build
npm run model:validate
npm run model:package
npm test
npm run build
npm run test:browser
git diff --check
```

同时人工检查 Blender 预览与网页 GLB：轮廓、连接、叶片朝向、纹理接缝、反光、阴影以及移动端取景。

Release 上传版本化文件和 SHA-256。Pages 使用同一构建中的 GLB，发布链路直接部署，不依赖 `GITHUB_TOKEN` 创建 Release 后再次触发工作流。

`src/models/*.js` 和对应 Node 测试属于历史实现，不能作为 Blender 新资产质量通过的依据。
