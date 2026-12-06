# CLI 参考（`forma` 与 `forma-3d`）

> [文档中心](../README.md) · [Forma 文档](README.md)

> 对应上游 `v0.4.5`。两个可执行文件共享同一套 `forma-lang` + `forma-core`。

- `forma`：原生 Rust 二进制，由 `crates/forma-cli` 构建。
- `forma-3d`：npm 包内的 WASM CLI，Node.js `>=18`，入口 `bin/forma.mjs`。

## 1. 子命令

| 子命令 | 原生 `forma` | WASM `forma-3d` | 作用 |
|---|---:|---:|---|
| `eval` | 是 | 是 | 求值脚本（文件或 stdin），打印观察结果，可选导出网格/PNG/SVG |
| `lint` | 是 | 是 | 求值并运行确定性的 Layer A 工艺 lint + 装配接触图 |
| `render` | 是 | 是 | 求值并渲染软件 PNG 预览（必须 `--out preview.png`） |
| `draw` | 是 | 是 | 求值并生成三视图 SVG 工程图（必须 `--out blueprint.svg`） |
| `spec` | 是 | 是 | 打印 `Forma-Pipe` / `Forma-DSL` 规范、主题规范或 GBNF 语法 |
| `inspect` | 是 | 上游文档未列 | 检查已有网格文件或场景，输出不变量与 CAD 特征 |
| `mcp` | 独立二进制 `forma-mcp` | 是（`forma-3d mcp` / `forma-3d-mcp`） | 启动 stdio JSON-RPC MCP server |
| `version` | 是 | 是 | 打印版本（如 `forma 0.4.5`） |
| `help` | 是 | 是 | 打印用法 |

## 2. `eval` 参数

| 参数 | 默认 | 说明 |
|---|---|---|
| `--dialect`, `-d <pipe\|compact>` | `pipe` | 选择 `Forma-Pipe` 或 `Forma-DSL` |
| `--unit`, `-u <m\|cm\|mm\|um\|in\|ft>` | `m` | 求值前设置场景单位 |
| `--strict` | **开启** | 强制水密、零非流形边、有限顶点、非退化体积 |
| `--no-strict` | — | 关闭严格校验（失败不再返回退出码 3） |
| `--critique` | 关闭 | 追加确定性工艺 lint 与装配接触诊断 |
| `--json` | 关闭 | 输出完整 `Observation` JSON |
| `--scene` | 关闭 | 导出/渲染所有命名 part；不加时只导出最后修改的 part |
| `--out`, `-o <path>` | 无 | 导出网格：`.glb`、`.obj`、`.stl`、`.3mf`、`.step`、`.blend` |
| `--render <path.png>` | 无 | 同时渲染 PNG 预览 |
| `--view <view>` | `quad` | `quad`、`front`、`back`、`right`、`left`、`top`、`iso` |
| `--size <px>` | `512` | PNG 尺寸 |
| `--draw <path.svg>` | 无 | 生成三视图 SVG 工程图 |
| `[file\|-]` | stdin | 脚本路径；省略或 `-` 时读 stdin |

`--scene` 的适用范围：`.glb`（多节点）、`.blend`、`.obj`（多对象）、`.3mf`（多对象）、`.step`（多实体）、`.stl`（合并）、`.png` / `.svg`（整个场景）。

## 3. `render`、`draw`、`spec`

```bash
# 渲染预览
forma render --view iso --size 1024 --out preview.png part.forma
npx forma-3d render --scene --view quad --out scene.png scene.forma

# 生成工程图
forma draw --out blueprint.svg part.forma
forma draw --scene --out scene.svg scene.forma

# 语言规范
forma spec                          # 核心 Forma-Pipe 规范
forma spec --dialect compact        # Forma-DSL 规范
forma spec --topic deform           # 高级主题
forma spec deform                   # 主题也可作为位置参数
forma spec --gbnf                   # GBNF 语法，用于约束解码
```

## 4. `inspect` 与 `lint`

`inspect` 用于检查已有网格或当前场景的几何事实，不修改模型：

```bash
forma inspect part.glb
forma inspect part.stl --json
forma inspect scan.obj --yup --unit mm
```

输出包含：不变量（水密、非流形边、体积等）、平面区域、圆柱孔/凸台、对称性、壁厚（`min` / `p01` / `med`）等。

`lint` 输出确定性工艺问题与 part 间接触关系：

```bash
forma lint --json script.forma
```

接触图状态：`INTERSECTING`、`CONTACT`、`NEAR_GAP`、`DISJOINT`。

## 5. 退出码

| 码 | 含义 |
|---:|---|
| `0` | 求值及所有导出/渲染成功 |
| `1` | 脚本语法/求值错误、导出错误或文件 I/O 错误 |
| `2` | CLI 参数非法、缺少参数值或未知子命令 |
| `3` | 严格流形/不变量校验失败（`WT!=ok`、`NM>0`、自相交等） |

自动化脚本应显式检查退出码：`0` 才是有效几何，`3` 表示严格校验失败。

## 6. 环境变量

| 变量 | 作用面 | 默认 | 作用 |
|---|---|---|---|
| `BLENDER_BIN` | 原生与 Node 的 CLI/MCP | `PATH` 中的 `blender`（macOS 有默认路径） | `.blend` 导出时调用的 Blender |
| `FORMA_BIN` | `sandbox/forma.py` | 自动发现 | 离线 Python 沙箱中的 `forma` 二进制路径 |

## 7. 原生 vs WASM 能力对照

| 能力 | 原生 `forma` | WASM `forma-3d` | 备注 |
|---|---:|---:|---|
| `Forma-Pipe` / `Forma-DSL` 求值 | 是 | 是 | 同一套 `forma-lang` / `forma-core` |
| 脚本内 `units(...)` | 是 | 是 | 跨运行面一致 |
| `--unit` | 是 | 是 | — |
| `--view` | 是 | 是 | 支持全部 7 种视图 |
| `.glb/.step/.3mf/.stl/.obj/.png/.svg` | 是 | 是 | 同一套导出器与光栅器 |
| `.blend` 桥接 | 是 | 是（Node CLI/MCP） | 需要本机 Blender |
| 内置 `mcp` 子命令 | 独立 `forma-mcp` | 是 | 原生构建拆成两个二进制 |

## 8. 常用命令示例

```bash
# 一次构建 + 校验 + 导出 + 预览 + 工程图
forma eval --strict --critique --scene \
  --out scene.glb \
  --render preview.png \
  --draw blueprint.svg \
  script.forma

# 毫米尺寸的打印件
forma eval --unit mm --out bracket.3mf bracket.forma

# 读取规范给 agent
forma spec

# 启动 MCP（原生）
./target/release/forma-mcp
```
