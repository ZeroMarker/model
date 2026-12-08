# GitHub Actions

## Build 3D Assets / build-model.yml

可复用构建工作流，由 Pages、Release 或 PR 校验调用：

1. 校验 `models/index.json` 注册表、各模型配置与可选发布标签。
2. 安装 Node.js 22、Playwright Chromium、固定 Blender 4.5.3（SHA-256 验证）。
3. Blender 无界面构建/规范化模型、导出 GLB、保存 `.blend`、渲染 PNG。
4. glTF 校验、资产完整性检查、ZIP/SHA-256 打包与按标签拆分发布校验文件。
5. 注册表测试、Vite 构建、实际浏览器 GLB 加载测试。
6. 上传 `<id>-<version>` Actions Artifact 和 `github-pages` Artifact。

失败会终止后续发布，不使用 `continue-on-error`。

## Release Model / release.yml

触发：推送 `<id>-<version>` 标签（匹配 `*-*.*.*`，如 `apple-1.0.0`）。

标签必须与 `models/index.json` 中对应模型的配置版本严格相符。构建完成后下载版本化 Artifact，检查 SHA-256，创建 GitHub Release，上传 `.blend`、`.glb`、`.png`、`.json`、`.zip` 和 `SHA256SUMS`，随后直接部署同一构建中的 Pages Artifact。

```bash
git tag -a apple-1.0.0 -m "Release apple-1.0.0"
git push origin apple-1.0.0
```

Release 不依赖“由 Actions 创建的 Release 再触发另一个工作流”，避免 `GITHUB_TOKEN` 的递归事件限制。已发布版本不覆盖；更新资产请提升配置版本并创建新标签。

## Deploy to GitHub Pages / pages.yml

触发：推送 main 或手动运行。复用 Blender 构建，部署当前源码的展示页面。Release 和 main 部署使用同一 `pages` 并发组。

仓库 Settings → Pages → Source 选择 **GitHub Actions**。如果 `github-pages` Environment 限制了部署来源，应允许 `main` 分支和 `*-*.*.*` 标签（标签规则类型为 Tag）。部署地址：<https://zeromarker.github.io/model/>。

## Validate Sources / validate.yml

触发：main push、PR、手动运行。校验 JS/Python 语法（含全部 `blender/*.py` 与 `scripts/*.py`）、模型注册表测试、diff 格式与误提交的生成文件。PR 额外运行完整 Blender 和浏览器验证。

## 本地与 CI 差异

正式资产使用 Linux x64 Blender 4.5.3。其他平台自行安装 Blender 4.x 后可使用同一建模脚本；不支持 OpenImageDenoiser 的本地构建会关闭预览降噪。发布元数据记录实际生成器版本。

生成文件均位于被 Git 忽略的 `output/`、`site/public/models/` 和 `dist/`。
