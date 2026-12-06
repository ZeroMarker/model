# 苹果 · Forma 原型

> [文档中心](../README.md) · [Forma 文档](README.md) · [与 Blender 差距评估](apple-comparison.md)

用 [Forma](README.md) 重新制作的苹果实验模型。它**不替代**正式资产 `apple-1.0.0`，也不参与当前 Release / Pages 构建；正式资产仍由 `blender/apple.py` 生成。

## 运行

```bash
# 首次运行会从 npm 拉取 forma-3d（WASM，约 1 MB）
mkdir -p output/forma
npx -y forma-3d eval --strict --scene \
  --out output/forma/apple-forma.glb \
  --render output/forma/apple-forma.png \
  --view quad --size 1200 \
  --draw output/forma/apple-forma.svg \
  forma/apple.forma
```

或使用 npm script：

```bash
npm run model:forma

# 可选：等轴视图
npx -y forma-3d eval --strict --scene \
  --render output/forma/apple-forma-iso.png \
  --view iso --size 1200 forma/apple.forma
```

> 多部件场景必须加 `--scene`。Forma 默认只导出最后修改的 part。

## 产物

| 文件 | 内容 |
|---|---|
| `output/forma/apple-forma.glb` | 多节点 glTF 2.0（Y-up），含果身、果柄、叶柄、叶片、叶脉、花萼 |
| `output/forma/apple-forma.png` | 1200 px 四视图 studio 预览 |
| `output/forma/apple-forma-iso.png` | 1200 px 等轴视图 |
| `output/forma/apple-forma.svg` | 三视图 SVG 工程图 |
| `output/forma/compare-blender-vs-forma.png` | Blender 官方预览与 Forma 等轴渲染并排对比 |

`output/` 已被 `.gitignore` 忽略，产物不进入版本库。

## 建模方式

| 部件 | Forma 实现 |
|---|---|
| 果身 | `revolve` 旋转轮廓：上宽下窄、顶部果洼、底部果洼；`scale` 压扁 3% |
| 果柄 | `sweep` 沿 `bezier` 路径扫掠，`scale_end=0.55` 渐细；5 条纵棱用细 `sweep` 近似树皮 |
| 叶柄 | `tube` 沿四点路径连接果柄与叶片 |
| 叶片 | `extrude2d` 锯齿轮廓 + `deform("bend")` 沿长度弯曲 + 旋转/平移 |
| 叶脉 | `sweep` 主脉 + 6 组 V 形 `tube` 侧脉，应用相同弯曲变换 |
| 花萼 | 5 片 `extrude2d` 萼片，`deform("bend")` 微弯后绕 Z 轴径向排列 |
| 材质 | 6 个 `mat`：果皮红、果柄木色、果柄切口、叶片绿、叶脉黄绿、花萼干褐 |

## 结果

本机（`forma-3d 0.4.5`）构建结果：

- 21 个 part，全部 `WT=ok NM=0 B=0`。
- 整场景 `7,732` 顶点 / `10,814` 面 / `15,380` 三角面。
- 果身体积约 `4.14` 立方模型单位；包围盒约 `2.03 × 1.97 × 2.29`。
- 引擎求值约 `174 ms`；含 `npx` 启动和 GLB/PNG/SVG 导出的整条命令约 `1.48 s`。
- `.glb` 约 `319 KB`，四视图 PNG 约 `641 KB`。
- Khronos glTF Validator：`0 errors / 0 warnings`。

## 与 Blender 版的差异

Forma 是参数化硬表面引擎，不是完整 DCC，因此这个版本是**外形近似**：

- **没有图像贴图**：Blender 版的 2048² 果皮颜色/粗糙度贴图、2300 个果点、叶面斑驳无法在 Forma 中复现；Forma 只使用纯色 PBR 材质。
- **没有清漆层**：Blender 果皮有 `Coat Weight`，Forma 的 `mat` 没有 clearcoat 通道。
- **没有五瓣果肩**：当前果身是旋转体，顶部为正圆；Blender 版有 ±2% 的五瓣起伏。
- **叶片细节简化**：Forma 有 6 组侧脉，Blender 有 8 组主侧脉（左右各 8，共 16 条）+ 连续弯曲叶面。
- **花萼简化**：5 片微弯薄片，不是 Blender 版的软边萼片。
- **没有 `.blend` 源文件**：Forma 脚本本身就是源；如需要 `.blend`，可在本机安装 Blender 后用 `--out ... .blend` 桥接导出。

完整的量化对比、视觉对比图和结论见 [`apple-comparison.md`](apple-comparison.md)。

## 优点

- 脚本约 100 行，单次构建几百毫秒，几何全部为水密流形。
- 无 Blender、无 GPU、无贴图文件依赖，`npx` 即可在 CI / Edge / 浏览器环境重建。
- 可直接导出 `.glb`、`.3mf`、`.step`、`.stl`、`.obj`、`.png`、`.svg`。

## 后续可改进

- 五瓣果肩：尝试过 `loft` + 角向半径调制，但非单调顶部截面会在果洼处产生台阶/锐边；需要自定义顶盖或更精细的布尔方案。
- 果点与斑驳：Forma 核心无图像纹理；可行路线是导出 GLB 后在 Blender 中补 UV/贴图。
- 叶片：继续增加侧脉、叶缘细锯齿与叶面起伏。
- 果柄：把 5 条纵棱改成更细的连续树皮纹理。
- 渲染：Forma 只有零 GPU studio 预览；正式展示仍应交给 Blender/Cycles 或 Web 端 PBR。
