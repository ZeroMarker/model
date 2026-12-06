# Forma 文档整理

> [文档中心](../README.md) · [本仓库苹果原型](apple.md) · [苹果与 Blender 差距评估](apple-comparison.md)
>
> 来源：<https://github.com/wrong-nebula/forma>（整理时 `main` 分支，文档标注版本 `v0.4.5`）
> 整理日期：2026-12-05
>
> 本文是面向本仓库的中文第三方整理，不是 Forma 官方文档。上游接口与数字会变化，落地前请以仓库当前代码和 `forma spec` 输出为准。

## Forma 是什么

Forma 是一个**纯 Rust、无头、面向 AI agent 的 3D 多面体建模引擎**。它用声明式管道语言 `Forma-Pipe` 描述模型，内置几何内核、布尔/倒角/抽壳/细分等操作、流形校验、事务回滚、软件渲染和多种格式导出，并提供 CLI、WASM/npm、MCP server、HTTP 服务等运行形态。

它替代的是「headless Blender + `bpy` 脚本」这条链路中的**建模、布尔、预览**部分，而不是完整的 Blender：

- 适合：参数化零件、支架、外壳、齿轮、螺纹、管道、放样件、简单装配。
- 不适合：雕刻、角色绑定/动画、影视级 PBR 渲染、复杂有机曲面精修。

## 上游自述指标

下表来自上游 README，属于项目自报数据，未在本仓库独立复现：

| 指标 | Headless Blender 5.3 (`bpy`) | Forma |
|---|---:|---:|
| 冷启动 eval + GLB 导出 | 1,306.8 ms | 约 15.3 ms（8 模型套件） |
| 12 模型补全 token 总量 | 294,661 | 84,551（约 3.49× 更少） |
| 12 模型通过率 | 79.1% | 95.5%–100% |
| 安装体积 | 953 MB | 约 1.7–1.8 MB 原生 / 约 0.8–0.99 MB WASM |
| 峰值内存 | 223 MB | 约 6–14 MB |
| MCP 工具 schema | — | 约 0.7–0.9k `o200k` tokens（不同文档口径不一） |

## 快速开始

### 方式一：npm 零安装（跨平台 WASM）

```bash
npx -y forma-3d eval --strict --out flange.glb --render flange.png --draw flange.svg <<'EOF'
flange = box(4, 2, 0.4)
  | mat("brushed_steel", color=(0.55, 0.68, 0.85), metallic=0.9, roughness=0.25)
  | cut(cyl(0.5, 1))
  | cut(cyl(0.25, 1), at=[(-1.4,-0.5,0), (-1.4,0.5,0), (1.4,-0.5,0), (1.4,0.5,0)])
section(flange, 0.0)
EOF
```

### 方式二：原生 Rust 构建

```bash
git clone https://github.com/wrong-nebula/forma.git
cd forma
cargo build --release

./target/release/forma eval --strict --out flange.glb --render flange.png --draw flange.svg <<'EOF'
flange = box(4, 2, 0.4) | cut(cyl(0.5, 1))
EOF
```

### 方式三：接入 MCP 客户端

```json
{
  "mcpServers": {
    "forma": {
      "command": "npx",
      "args": ["-y", "-p", "forma-3d", "forma-3d-mcp"]
    }
  }
}
```

原生构建后也可以直接指向 `target/release/forma-mcp`。

## 本机验证

2026-12-05 在本机实际运行：

```text
$ npx -y forma-3d --version
forma 0.4.5
```

README 中的五孔法兰示例执行成功（退出码 `0`），观察结果为 `WT=ok NM=0 B=0 g=5`，并生成 `.glb`、`.png`、`.svg` 三个文件。

## 文档地图

| 文档 | 内容 |
|---|---|
| [language.md](language.md) | `Forma-Pipe` 语法、图元、操作、选择器、查询、单位与格式 |
| [cli.md](cli.md) | `forma` / `forma-3d` 子命令、参数、退出码、环境变量 |
| [apis.md](apis.md) | MCP 工具、JS/TS/WASM API、HTTP 服务接口 |
| [deployment.md](deployment.md) | Docker、Lambda、Edge、浏览器、离线沙箱与 agent 接入 |
| [internals.md](internals.md) | 六 crate 架构、事务内核、设计取舍、限制与路线图 |
| [apple.md](apple.md) | 本仓库的 Forma 苹果原型：运行方式、建模实现、产物与已知差异 |
| [apple-comparison.md](apple-comparison.md) | Forma 苹果与 Blender `apple-1.0.0` 的量化对比、视觉差距与选型结论 |

上游原始文档：

- [README](https://github.com/wrong-nebula/forma/blob/main/README.md)
- [docs/README.md](https://github.com/wrong-nebula/forma/blob/main/docs/README.md)
- [AGENTS.md](https://github.com/wrong-nebula/forma/blob/main/AGENTS.md)
- [SKILL.md](https://github.com/wrong-nebula/forma/blob/main/SKILL.md)
- [llms.txt](https://github.com/wrong-nebula/forma/blob/main/llms.txt)
- [grammar/forma_pipe.gbnf](https://github.com/wrong-nebula/forma/blob/main/grammar/forma_pipe.gbnf)

## 选型建议

**适合使用 Forma 的场景**

- 让 LLM/agent 批量生成结构明确、尺寸精确的硬表面零件。
- 需要严格的「水密、零非流形边」校验，并在失败时自动回滚。
- 需要在 CI、Edge、Lambda、浏览器或离线沙箱中跑 3D 建模。
- 需要一次调用同时产出 `.glb`、`.3mf`、`.step`、预览图和 SVG 工程图。

**应继续使用 Blender 的场景**

- 有机形体雕刻、角色、毛发、复杂贴图绘制。
- 骨骼、蒙皮、形态键、动画。
- 影视级光照与渲染。
- 需要解析圆柱/NURBS 的真实 B-Rep STEP。

## 关键限制

- 许可证是 **GPL-3.0-or-later**，商业闭源集成前需要单独评估。
- `.step` 是**平面面片**组成的实体，不含解析圆柱/NURBS。
- `.blend` 导出依赖本机安装的 Blender（`BLENDER_BIN` 或 `PATH` 中的 `blender`）。
- 内置渲染是零 GPU 的 studio 预览（SSAO-lite），不是生产级 PBR 渲染器。
- 动画、绑定、形态键、贴图烘焙明确不在核心范围内。
- 项目处于快速迭代期（`v0.4.x`），MCP 参数和文档数字可能随版本变化。
