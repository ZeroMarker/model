# Model · Blender 开源 3D 资产

在 Blender 中制作模型，导出自包含 GLB，再用 Three.js 在 GitHub Pages 中展示。

当前正式资产：**红苹果 `apple-1.0.0`**。模型按文档描述重新设计，包含五瓣起伏的果肩、上下果洼、蜡质果皮、果点、连续弯曲果柄、锯齿叶片与叶脉。旧版 JavaScript 模型保留为历史源码，不参与当前网页和 Release 构建。

- [在线展示](https://zeromarker.github.io/model/)
- [下载 apple-1.0.0](https://github.com/ZeroMarker/model/releases/tag/apple-1.0.0)

## 构建链路

```text
models/apple.json + blender/apple.py
                    ↓ Blender 4.5.3
     .blend + .glb + .png + 模型元数据
                    ↓ glTF 校验 / 打包 / 浏览器测试
       GitHub Release（apple-1.0.0）
                    ↓ 同一批构建产物
         Three.js GLTFLoader → GitHub Pages
```

果皮颜色、粗糙度与叶片颜色使用嵌入式图像贴图，导出后无需依赖 Blender 节点或外部贴图文件。Blender 源文件使用 Z-up，GLB 导出为 Y-up。

## 本地开发

需要 Node.js 22、Python 3 和 Blender 4.x（正式构建固定为 4.5.3）。

```bash
npm ci
# Linux x64：下载并校验固定版本；其他平台自行安装 Blender 并加入 PATH
bash scripts/install-blender.sh
export PATH="$PWD/.tools/blender-4.5.3-linux-x64:$PATH"

npm run model:build       # Blender 建模、导出、渲染预览 → output/
npm run model:validate    # Khronos glTF Validator：错误/警告均阻断
npm run model:package     # ZIP、SHA256SUMS；复制展示资产到 site/public/models/
npm run model:forma       # 实验：用 Forma 重建苹果原型 → output/forma/
npm run dev              # 打开控制台打印的 /model/ 地址
```

仅修改页面时可复用已经生成的模型文件，无需每次重新启动 Blender。

```bash
npm test                 # 历史 JS 模型回归测试
npm run build
npx playwright install chromium
npm run test:browser      # 桌面/手机、高分屏、加载失败、减少动态效果
npm run preview
```

## 发布

版本来源是 `models/apple.json`，Git 标签必须为 `apple-<version>`。

```bash
# 修改版本和模型、通过验证后提交代码
# 首次版本：
git tag -a apple-1.0.0 -m "Release apple-1.0.0"
git push origin apple-1.0.0
```

`Release Apple` 工作流会检查标签与配置一致，生成并验证资产，然后创建 GitHub Release 并部署同一批 GLB 到 Pages。已发布标签不应复用；后续修改模型应提升版本。

| 产物 | 内容 |
|---|---|
| `apple-1.0.0.glb` | 可直接加载的模型，嵌入 PBR 贴图 |
| `apple-1.0.0.blend` | 可编辑源文件，打包贴图，含预览相机与灯光 |
| `apple-1.0.0.png` | 1200 × 1200 Blender 渲染预览 |
| `apple-1.0.0.json` | 版本、几何统计、生成器、文件大小和 SHA-256 |
| `apple-1.0.0.zip` | 上述文件与 MIT 许可证 |
| `SHA256SUMS` | 发布文件校验值 |

推送 `main` 会重新构建当前源码并更新开发展示。标签发布会将该版本构建产物同步到展示站。网页使用站内同源 GLB，不依赖浏览器跨域访问 GitHub Release。

## 目录

```text
blender/apple.py            Blender 建模、贴图生成、GLB 导出、预览渲染
models/apple.json           版本与模型预算（单一来源）
forma/apple.forma           Forma 版苹果原型脚本（实验，不参与正式资产）
docs/                       项目文档；入口 docs/README.md
scripts/install-blender.sh  固定版本与 SHA-256 校验
scripts/package-model.py   资产检查、发布打包、站点资源准备
scripts/validate-glb.mjs    Khronos glTF 校验
site/                      Three.js 展示页面
src/models/                历史 JavaScript 模型，不用于正式资产
tests/browser/             实际 GLB 加载与交互测试
.github/workflows/         构建、验证、Release、Pages
```

详细说明：[文档中心](docs/README.md) · [项目架构](docs/project_documentation.md) · [苹果模型](docs/apple_doc.md) · [建模约定](docs/modeling_best_practices.md) · [工作流](.github/WORKFLOWS.md) · [Forma 资料](docs/forma/README.md) · [Forma 苹果原型](docs/forma/apple.md) · [差距评估](docs/forma/apple-comparison.md)

## 许可证

源码与本项目生成的模型均采用 MIT License。
