# MCP、JS/WASM 与 HTTP API

> [文档中心](../README.md) · [Forma 文档](README.md)

> 对应上游 `v0.4.5`。接口以源码 `crates/forma-mcp`、`lib/*.mjs`、`crates/forma-server` 为准。

## 1. MCP stdio server

### 基本约定

- 可执行文件：原生 `forma-mcp`，或 npm `forma-3d-mcp` / `forma-3d mcp`。
- 传输：stdin/stdout 上的**逐行 JSON-RPC 2.0**。
- 协议版本：`2024-11-05`。
- 服务标识：`{ "name": "forma-mcp", "version": "0.4.5" }`。
- 方法：`initialize`、`ping`、`tools/list`、`tools/call`。
- 工具数：4 个（`eval`、`inspect`、`tx`、`export`）。
- Token 预算：上游不同文档记为 721–900 `o200k` tokens（统计口径不同），硬上限为 `< 800`（另一处写 `< 900`），以实际 `tools/list` 为准。

### 客户端配置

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

原生构建：

```json
{
  "mcpServers": {
    "forma": {
      "command": "/absolute/path/to/forma/target/release/forma-mcp"
    }
  }
}
```

验证：

```bash
printf '%s\n%s\n' \
  '{"jsonrpc":"2.0","id":1,"method":"initialize","params":{}}' \
  '{"jsonrpc":"2.0","id":2,"method":"tools/list","params":{}}' \
  | npx -y -p forma-3d forma-3d-mcp
```

应返回两行 JSON-RPC 响应，第二行包含四个工具。

### 工具 schema

#### `eval`

| 参数 | 类型 | 说明 |
|---|---|---|
| `code` | string（必填） | `Forma-Pipe` 脚本 |
| `strict` | boolean | 默认 `true`；失败自动回滚 |
| `out` | string[] | 构建时一并导出/渲染；`.png` 内联返回 |
| `part` | string | 指定 part |
| `scene` | boolean | 导出/渲染所有 part |
| `size` | integer | PNG 尺寸 |
| `view` | string | `quad`、`front`、`back`、`right`、`left`、`top`、`iso` |

行为要点：

- 事务式执行，错误或违反严格不变量时自动回滚。
- 自动运行 lint；干净构建不额外输出 token。
- 返回 delta-first 观察结果：`V`、`F`、`WT`、`NM`、`B`、`g`、`vol`、`bbox`、`size`、tags。
- 多 part 增量编辑时，未变化的健康 part 会折叠。
- `sync:` 提示此前的渲染/导出是否已过期（`render=rM(stale)` / `export=rM(stale)`）。

#### `inspect`

| 参数 | 类型 | 说明 |
|---|---|---|
| `topic` | string | `deform`、`curves`、`uv`、`remesh`、`scene` |
| `part` | string | 深入检查单个 part：不变量、CAD 特征、壁厚等 |
| `lint` | boolean | 运行 Layer A lint + 装配接触图 |

不传参数时返回当前场景摘要，不修改状态。

#### `tx`

| 参数 | 类型 | 说明 |
|---|---|---|
| `action` | string（必填） | `checkpoint`、`rollback`、`undo`、`reset` |
| `tag` | string | 默认 `"default"` |

使用 O(1) copy-on-write 快照，几何与标量变量一起回滚。

#### `export`

| 参数 | 类型 | 说明 |
|---|---|---|
| `path` | string | 单个输出路径 |
| `paths` | string[] | 批量输出路径 |
| `part` | string | 指定 part |
| `scene` | boolean | 导出/渲染所有 part |
| `size` | integer | PNG 尺寸，默认 `512` |
| `view` | string | 预览视角 |

支持 `.glb`、`.step`、`.3mf`、`.stl`、`.obj`、`.svg`、`.blend`（本机 Blender 桥接）、`.png`。

### Token 友好的 agent 循环

1. **一次 `eval` 完成构建 + 导出**：把完整 part/装配写进一个脚本，用 `out: ["preview.png", "scene.glb"]` 融合构建、渲染、导出（上游称中位轮次从 6 降到 1）。
2. **用标量、宏、列表推导减少重复代码**：
   - 标量跨 MCP `eval` 持久；
   - `def name(p1, p2=default) = expr`；
   - `[expr for i in range(n)]`；
   - `_tmp = ...` 保持局部；
   - `del("name")` 清理。
3. **少用 checkpoint**：`strict: true` 已自动回滚；只在真正探索性修改前 `tx(checkpoint)`。
4. **按需加载高级主题**：`inspect({ topic })`，避免把不常用操作塞进系统提示。
5. **多 part 不要布尔合并**：用 `scene: true` / `--scene` 导出/预览。

## 2. JS / TS / Edge WASM API（`forma-3d`）

零运行时依赖，零顶层 `node:*` import。

### 入口选择

| 导入 / 条件 | 目标 | 行为 |
|---|---|---|
| `"forma-3d"`（`workerd`） | `lib/workerd.mjs` | Cloudflare Workers 零样板入口，静态导入 `../wasm/forma.wasm` |
| `"forma-3d"`（`edge-light`、`fastly`、`browser`）或 `"forma-3d/edge"` | `lib/edge.mjs` | 纯 Web 标准加载器，接受 `WebAssembly.Module`、`Response`、`Uint8Array`、URL |
| `"forma-3d"`（`node`、`default`） | `lib/index.mjs` | Node.js `>=18`、Bun、Deno，惰性加载本地 WASM |
| `"forma-3d/forma.wasm"` / `"forma-3d/wasm"` | `wasm/forma.wasm` | 预构建 `wasm32-unknown-unknown` 模块 |

### 顶层函数

| 函数 | 签名 | 返回 |
|---|---|---|
| `loadForma` | `loadForma(wasmSource?, opts?)` | `Promise<FormaEngine>` |
| `evalPipe` | `evalPipe(code, opts?)` | `Promise<FormaObservation>` |
| `exportMesh` | `exportMesh(code, format?, opts?)` | `Promise<Uint8Array>` |
| `renderPng` | `renderPng(code, size?, opts?)` | `Promise<Uint8Array>` |
| `drawSvg` | `drawSvg(code, opts?)` | `Promise<string>` |
| `getSpec` | `getSpec(opts?)` | `Promise<string>` |
| `getSpecTopic` | `getSpecTopic(topic, opts?)` | `Promise<string>` |

`exportMesh` 支持格式：`glb`、`step`、`stp`、`3mf`、`stl`、`obj`、`svg`、`png`。

### 一次性调用示例

```js
import { writeFile } from "node:fs/promises";
import { evalPipe, exportMesh, renderPng, drawSvg } from "forma-3d";

const code = `
units("mm")
flange = box(80, 40, 8)
  | cut(cyl(10, 20))
  | bevel(vertical, 2.5)
  | mat("steel", color=(0.55, 0.68, 0.85), metallic=0.9, roughness=0.25)
`;

const obs = await evalPipe(code, { strict: true });
console.log(obs.text);

const [glb, png, svg] = await Promise.all([
  exportMesh(code, "glb", { strict: true }),
  renderPng(code, 512, { strict: true }),
  drawSvg(code, { strict: true }),
]);

await Promise.all([
  writeFile("flange.glb", glb),
  writeFile("flange.png", png),
  writeFile("flange.svg", svg),
]);
```

### 有状态会话

```js
import { loadForma } from "forma-3d";

const engine = await loadForma();
const session = engine.createSession();

try {
  session.eval('base = box(4, 4, 0.4)', { strict: true });
  session.tx("checkpoint", "after_base");
  session.eval('post = cyl(0.4, 2.0, z0=0.4)', { strict: true });

  const inv = session.invariants("post");
  const glb = session.exportSceneBytes();   // 所有命名 part → 多节点 glTF
  session.tx("rollback", "after_base");
} finally {
  session.free();                            // 必须释放 WASM 侧句柄
}
```

### `FormaEngine` / `FormaSession`

- `engine.spec(opts?)`、`engine.specTopic(topic)`。
- `engine.createSession()`。
- `session.setUnit(unit)`。
- `session.eval(code, opts?)`。
- `session.inspect()`：只读返回当前观察。
- `session.tx(action, tag?)`。
- `session.exportBytes(format, opts?)`。
- `session.exportSceneBytes()`。
- `session.invariants(part?)`。
- `session.free()`。

### 类型要点

- `FormaObservation`：`{ ok, elapsed_ms, parts, diff, warnings, text }`。
- `FormaInvariants`：`{ verts, edges, faces, tris, watertight, non_manifold_edges, boundary_edges, euler, genus, consistent_winding, degenerate_faces, nan_verts, components, signed_volume, volume, surface_area, bbox_min, bbox_max, size, tags }`。
- `LoadFormaOptions`：`{ fresh?: boolean }`；`fresh: true` 创建独立 `WebAssembly.Instance`。
- `SessionEvalOptions`：`{ dialect?, strict?, unit? }`，`strict` 默认 `true`。

### 崩溃恢复

任何 WASM 调用抛出 `WebAssembly.RuntimeError`（如 OOM）时，`FormaEngine` 会自动从内部缓存驱逐被污染的实例，下一次调用使用干净实例。

## 3. HTTP 服务（`forma-server`，可选 crate）

构建：

```bash
cargo build --profile static-release -p forma-server
./target/static-release/forma-server --bind 127.0.0.1:8080 --workers 4
```

### 配置

| CLI | 环境变量 | 默认 |
|---|---|---|
| `--bind`, `-b` | `FORMA_BIND` | `127.0.0.1:8080`（Docker 中为 `0.0.0.0:8080`） |
| `--workers`, `-w` | `FORMA_WORKERS` | `available_parallelism().clamp(1, 8)`，范围 `1..=64` |

### 路由

| 方法与路径 | 请求 | 响应 |
|---|---|---|
| `GET /health` | 无 | `{"status":"ok","version":"0.4.5","workers":N}` |
| `GET /spec` | `gbnf=1`、`dialect=compact`、`topic=<name>` | `text/plain` 规范文本 |
| `POST /v1/eval` | `{ code, strict?, dialect?, format?, size?, part?, unit?, assets? }` | `format=json`（默认）返回观察 JSON；`text` 返回纯文本；网格/图片格式返回二进制 + `X-Forma-*` 头 |
| `POST /v1/process` | `{ asset_base64, input_format?, output_format?, size?, yup?, scale?, center_z0?, decimate?, target_faces?, unit? }` | 二进制网格/渲染 + `X-Forma-*` 头 |

`/v1/process` 的 `scale` 支持统一数值或 `[sx, sy, sz]`；`target_faces` 可与 `decimate` 一起使用。

### 二进制响应头

- `X-Forma-Exec-Ms`
- `X-Forma-Watertight`
- `X-Forma-NonManifold`
- `X-Forma-Verts`
- `X-Forma-Faces`

### 安全限制

| 限制 | 值 | 违反时状态码 |
|---|---|---|
| 宿主文件系统访问 | `allow_fs_import = false`，资源只能经 base64 传入 | `422` |
| 单请求最大语句数 | `1_024` | `422` |
| 请求体上限 | `16 MiB` | `413` |
| 单行/头部数量 | `16 KiB` / `128` 行 / `64` 个唯一头 | `431` |
| chunked 请求体 | 拒绝，要求 `Content-Length` | `501` |
| 工作队列 | `workers * 8` 有界队列 | `503` |
| Socket 读写超时 | 各 `15` 秒 | 连接关闭 |
| Worker panic | `catch_unwind` | `500` |

生产环境应放在 TLS 终止反向代理（Caddy/nginx/Envoy）之后。

## 4. 示例：HTTP 求值并取回 GLB

```bash
curl -sS -D - http://127.0.0.1:8080/v1/eval \
  -H 'Content-Type: application/json' \
  -d '{
    "code": "p = box(40, 20, 6) | cut(cyl(5, 10)) | bevel(vertical, 1.5)",
    "unit": "mm",
    "strict": true,
    "format": "glb"
  }' \
  -o bracket.glb
```

## 5. 示例：HTTP 处理外部网格

```bash
MESH_B64=$(base64 < input.glb | tr -d '\n')
curl -sS http://127.0.0.1:8080/v1/process \
  -H 'Content-Type: application/json' \
  -d "{
    \"asset_base64\": \"$MESH_B64\",
    \"input_format\": \"glb\",
    \"output_format\": \"glb\",
    \"yup\": true,
    \"center_z0\": true,
    \"decimate\": 0.5
  }" \
  -o cleaned.glb
```
