# 苹果：Blender 与 Forma 差距评估

> [文档中心](../README.md) · [Forma 文档](README.md) · [Forma 苹果原型](apple.md)

> 对比对象
>
> - **Blender**：仓库正式资产 `apple-1.0.0`，Blender 4.5.3 LTS + Cycles，数据来自 Release 元数据与 GitHub Actions 记录。
> - **Forma**：`forma/apple.forma`（说明见 [apple.md](apple.md)），`forma-3d 0.4.5`，本机实测。
>
> 并排视觉对比：[`output/forma/compare-blender-vs-forma.png`](../../output/forma/compare-blender-vs-forma.png)（左 Blender，右 Forma）。

## 结论

Forma 能生成**几何正确、尺寸可控、严格水密**的苹果，且构建速度和体积优势明显；但在**外观真实度**上仍与 Blender 版有代差。当前它适合做参数化原型、CI 批量资产和 blockout，不适合直接替代作为展示主资产的 Blender 苹果。

推荐的落地方式是混合流程：**Forma 生成参数化基础网格 → Blender 做 UV、贴图、清漆和最终渲染**，或继续用 Blender 制作正式苹果，把 Forma 用在支架、外壳、装配件等硬表面部分。

## 量化对比

| 指标 | Blender `apple-1.0.0` | Forma 原型 | 差距 / 说明 |
|---|---:|---:|---|
| 三角面 | 45,802 | 15,380 | Forma 少 **2.98×** |
| 网格 / part 数 | 35 meshes | 21 parts | Forma 更少，但部件拆分方式不同 |
| 材质数 | 6 | 6 | 数量相同，能力不同 |
| 纹理 | 2048² 颜色 + 粗糙度贴图 | 无图像纹理 | 最大外观差距 |
| GLB 体积 | 9,130,160 B（约 9.13 MB） | 319,024 B（约 319 KB） | Forma 小 **28.6×** |
| 构建 + 导出 + 预览 | 约 **82 s**（CI 单步） | 引擎 **0.174 s**；整条命令 **1.48 s** | 约 **55×–470×** |
| 预览渲染 | Cycles，48 samples，1200² | 软件光栅，SSAO-lite，1200² | Forma 无路径追踪/软阴影 |
| 水密 / 流形 | 项目自定义检查 + glTF Validator | 21 parts 全部 `WT=ok NM=0 B=0`；Validator 0/0 | 两者都通过 |
| 运行依赖 | Blender 4.5.3（约 953 MB 安装） | `npx forma-3d`（约 1 MB WASM） | Forma 部署轻 |
| 源文件 | `blender/apple.py` + `.blend` | `forma/apple.forma` | Forma 无 `.blend` 源 |

数据来源：

- Blender 三角面 / 网格 / 材质 / GLB 字节：Release 的 `apple-1.0.0.json`。
- Blender 构建步耗时：GitHub Actions run [`34200023956`](https://github.com/ZeroMarker/model/actions/runs/34200023956)，步骤 “Build apple, export GLB, render preview” 从 `07:35:13` 到 `07:36:35`，约 82 秒。
- Forma 数据：本机 `forma-3d 0.4.5`，`forma eval --json` 与 `npm run model:forma` 实测。

> 注意：Blender 的 82 秒包含 Blender 启动、建模、GLB 导出和 Cycles 预览渲染；Forma 的 1.48 秒包含 `npx` 启动、求值、GLB/PNG/SVG 导出。两者渲染质量不同，时间差不能全部归因于几何内核。

## 视觉差距

| 维度 | Blender | Forma |
|---|---|---|
| 果皮 | 2048² 颜色/粗糙度贴图，条纹、色斑、2300 个果点、蜡质 clearcoat | 单一红色 PBR，无纹理、无 clearcoat |
| 光照 | Cycles 三点柔光 + 地面接触阴影 | 软件 studio 光，白底，无地面/投影 |
| 果身 | 160×112 参数曲面，五瓣果肩、双端果洼、轻微不对称 | 128 段旋转体，双端果洼，无五瓣果肩 |
| 果柄 | 连续弯曲、渐细、9 条纵纹、顶端切口 | `sweep` 渐细 + 5 条纵棱，顶端无切口 |
| 叶片 | 连续弯曲叶面、锯齿边缘、8 对侧脉、叶面纹理 | 挤出薄片 + 弯曲、6 组 V 形侧脉、纯色 |
| 花萼 | 5 片软边干褐萼片 | 5 片微弯薄片 |
| 整体观感 | 写实、有体积感和高光细节 | 干净的卡通/产品草模感 |

从并排图看，**轮廓和比例已经接近**，主要差距集中在材质、光照和微观细节，而不是基本形体。

## 几何差距

- **果身**：Blender 直接在参数曲面上生成 160×112 网格，能同时表达五瓣果肩和双端果洼；Forma 用 `revolve` 旋转轮廓，果洼自然，但截面只能旋转对称，因此没有五瓣果肩。
- **五瓣果肩**：按 2.1% 半径调制的 `loft` 方案已尝试，但顶部果洼需要非单调截面，`loft` 会在顶/底产生台阶或锐边；加 `subsurf`/`bevel` 也不能稳定消除。要补上这一特征，需要自定义顶盖拓扑或更精细的布尔方案。
- **叶片与叶脉**：Forma 已从 4 组侧脉增加到 6 组，并加入锯齿、弯曲和叶柄；Blender 是 16 条细侧脉 + 连续曲面 + 纹理，仍更细。
- **果柄**：Forma 用 5 条独立 `sweep` 近似树皮棱纹，Blender 有 9 条并带顶端切口。

## 工程差距

| 维度 | Blender | Forma |
|---|---|---|
| 可编程性 | Python `bpy`，功能全但 API 冗长、易受拓扑索引影响 | 声明式 `Forma-Pipe`，语义选择器，token 少 |
| 几何保证 | 需要自定义检查；布尔失败可能静默产生非流形 | 严格模式默认水密/非流形校验，失败自动回滚 |
| 可部署性 | 完整桌面运行时，CI 安装重 | 单二进制/WASM，无 GPU，Edge/Lambda/浏览器可跑 |
| 材质/渲染 | 完整 PBR、Cycles/EEVEE | 基础 PBR 纯色 + 软件预览，无纹理/清漆 |
| 动画/绑定 | 完整 | 不在核心范围 |
| 生态 | 建模、雕刻、UV、渲染、动画全链路 | 聚焦参数化硬表面/机械件 |

## 分项评分（主观，10 分制）

| 维度 | Blender | Forma |
|---|---:|---:|
| 外形还原（本苹果） | 9 | 6 |
| 材质与渲染 | 10 | 3 |
| 几何可靠性 | 7 | 9 |
| 构建速度 | 3 | 10 |
| 产物体积 | 2 | 10 |
| Agent / 自动化友好度 | 5 | 9 |
| 功能完整度 | 10 | 4 |

## 适用建议

- **要发布展示级苹果**：继续用 Blender 版；Forma 版可作为轮廓/比例参考。
- **要批量生成大量参数化苹果或零件**：用 Forma，速度快、体积小、校验严格。
- **要两者兼得**：Forma 生成基础 GLB → 导入 Blender 做 UV、贴图、清漆和 Cycles 渲染；几何和材质各取所长。
- **要在 CI/Edge 中验证几何**：用 Forma 的严格模式，不需要安装 Blender。

## 复现

```bash
cd /home/ubuntu/model
npm run model:forma
npx -y forma-3d eval --strict --scene \
  --render output/forma/apple-forma-iso.png \
  --view iso --size 1200 forma/apple.forma
```

Blender 侧数据来自：

- <https://github.com/ZeroMarker/model/releases/tag/apple-1.0.0>
- <https://github.com/ZeroMarker/model/actions/runs/34200023956>

## 要缩小差距，优先级是什么

1. **材质/渲染（差距最大）**：Forma 核心没有图像纹理与 clearcoat，单靠脚本无法复现果点、条纹和蜡质高光；应走 Blender 后处理或 Web 端 PBR。
2. **五瓣果肩（中等）**：需要自定义顶盖/布尔方案，当前 `loft` 尝试会在果洼处产生台阶。
3. **叶片与果柄细节（中等）**：继续增加侧脉、锯齿和树皮棱纹，属于几何工作量，Forma 可以完成。
4. **渲染光照（大）**：Forma 的零 GPU 预览不是渲染器；正式出图仍应使用 Blender/Cycles 或 Three.js PBR。
