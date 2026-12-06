# 部署与 agent 接入

> [文档中心](../README.md) · [Forma 文档](README.md)

> 对应上游 `v0.4.5`。Forma 的核心优势是零 GPU、小体积、无运行时依赖，适合 Edge、Serverless、CI 和离线沙箱。

## 1. 运行形态一览

| 形态 | 入口 | 适用 |
|---|---|---|
| 原生 CLI | `forma` | 本机、CI、容器、Serverless 自定义运行时 |
| 原生 MCP | `forma-mcp` | Claude Code、Cursor、Codex 等 MCP 客户端 |
| WASM CLI | `npx forma-3d` | 跨平台零安装、Node/Bun/Deno |
| WASM 库 | `forma-3d`（npm） | Node、Cloudflare Workers、Edge、浏览器 |
| HTTP 服务 | `forma-server` | 微服务、容器、需要 HTTP 的调用方 |
| 离线 Python 包 | `sandbox/forma.py` | ChatGPT VM、无网络 Lambda、空气隔离环境 |

体积与内存（上游自述）：

- 原生 CLI/MCP：约 1.7–1.8 MB（静态 `musl` 约 1.3 MB）。
- WASM：约 0.8–0.99 MB，无 WASI、无顶层 `node:*` import。
- 运行内存：约 6–14 MB，无 GPU。

## 2. 本机 / CI

```bash
# 原生构建
cargo build --release
./target/release/forma spec
./target/release/forma eval --strict --out part.glb script.forma

# 或零安装
npx -y forma-3d eval --strict --out part.glb script.forma
```

CI 中建议：

- 始终加 `--strict`，用退出码判断几何是否有效（`0` 成功，`3` 流形失败）。
- 需要多 part 时加 `--scene`。
- 需要 CAD/打印产物时同时输出 `.glb`、`.step`、`.3mf` 和 `.png` 预览。

## 3. Docker（`forma-server`）

仓库提供 `< 5 MB` 的 `FROM scratch` Dockerfile，构建静态 `musl` 二进制：

```bash
docker build -t forma-server:0.4.5 .
docker run --rm -p 8080:8080 -e FORMA_WORKERS=4 forma-server:0.4.5
curl -s http://127.0.0.1:8080/health
```

特点：

- 无 GPU、约 15 MB 内存即可运行。
- 可直接部署到 AWS ECS/Fargate/App Runner、Cloudflare Containers、Google Cloud Run、Azure Container Apps、Fly.io、Railway、Render。
- 默认 `FORMA_BIND=0.0.0.0:8080`。

## 4. AWS Lambda

| 运行时 | 做法 |
|---|---|
| Node.js | `npm install forma-3d`，使用架构无关的 WASM，128 MB 内存即可 |
| Python | 打包 `forma-sandbox-linux-{x86_64,aarch64}.zip`，或把 `forma` 放进 Layer 的 `/opt/bin`，然后 `import forma` |
| 容器 / 自定义运行时 | 用 Dockerfile + AWS Lambda Web Adapter（`AWS_LWA_PORT=8080`） |

GitHub Releases 提供：

- `forma-linux-{x86_64,aarch64}-musl.tar.gz`：独立 CLI。
- `forma-server-linux-{x86_64,aarch64}-musl.tar.gz`：独立 HTTP worker。
- `forma-sandbox-linux-{x86_64,aarch64}.zip`：离线套件（`forma` + `sandbox/forma.py` + `SKILL.md`）。

## 5. Edge 与浏览器

### Cloudflare Workers

无需 `nodejs_compat`，Wrangler 会通过 `workerd` 条件选择 `lib/workerd.mjs`，自动导入 WASM：

```js
import { exportMesh } from "forma-3d";

export default {
  async fetch(req) {
    const glb = await exportMesh(await req.text(), "glb", { strict: true });
    return new Response(glb, {
      headers: { "content-type": "model/gltf-binary" },
    });
  },
};
```

### Vercel Edge / Netlify Edge / Fastly

```js
import formaWasm from "forma-3d/forma.wasm";
import { exportMesh } from "forma-3d";

const glb = await exportMesh("a = box(1, 1, 1)", "glb", {
  wasm: formaWasm,
  strict: true,
});
```

### 浏览器 / Web Worker

```js
import { loadForma } from "forma-3d/edge";

const engine = await loadForma(fetch("/forma.wasm"));
const session = engine.createSession();
try {
  session.eval("part = box(2, 2, 1) | bevel(vertical, 0.2)", { strict: true });
  const glb = session.exportBytes("glb");
} finally {
  session.free();
}
```

WASM 调用若抛 `WebAssembly.RuntimeError`，加载器会自动驱逐坏实例并在下次调用时重建。

## 6. 离线 / 无网络沙箱

适用于 ChatGPT Code Interpreter、Custom GPT、无外网 Lambda、空气隔离容器：

```python
import sys, zipfile
zipfile.ZipFile("/mnt/data/forma-sandbox-linux-x86_64.zip").extractall("/tmp/forma_kit")
sys.path.insert(0, "/tmp/forma_kit")
import forma

print(forma.eval_pipe(
    "flange = box(4, 2, 0.4) | cut(cyl(0.5, 1))",
    out="/mnt/data/flange.glb",
    render="/mnt/data/flange.png",
))
```

`sandbox/forma.py` 会自动把二进制从 `noexec` 挂载点（如 `/mnt/data`）复制到 `/tmp/forma` 并 `chmod 0755`。

## 7. 接入 AI agent

### 方式 A：MCP（交互式 agent 首选）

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

四个工具：`eval`、`inspect`、`tx`、`export`。详见 [apis.md](apis.md)。

### 方式 B：Shell + CLI

有终端工具的 agent 可直接调用：

```bash
forma spec
forma eval --strict --critique --scene --out part.glb --render preview.png --draw blueprint.svg script.forma
forma lint --json script.forma
```

把 `SKILL.md` 放进 agent 的 skill 目录即可获得建模工作流与配方。

### 方式 C：GBNF 约束解码

本地模型（llama.cpp、vLLM、XGrammar）可导出语法，保证只生成合法 `Forma-Pipe`：

```bash
forma spec --gbnf > forma_pipe.gbnf
# llama-cli / llama-server: --grammar-file forma_pipe.gbnf
```

也可直接使用仓库中的 `grammar/forma_pipe.gbnf`。

### 方式 D：离线沙箱

见上一节；适合无法安装 Node/Rust 或没有外网的 agent 环境。

## 8. 面向 agent 的工作流建议

1. **先读规范**：`forma spec`（约 485 tokens）；高级操作按需 `spec --topic`。
2. **一次完成构建与导出**：MCP `eval` 传 `out: [...]`，CLI 一次 `eval` 带 `--out/--render/--draw`。
3. **用观察结果替代反复渲染**：检查 `WT=ok NM=0 B=0`、`size`、`vol`、`g`、`bbox`。
4. **多 part 用 `--scene`**，不要为了预览做布尔合并。
5. **严格模式不要关**：失败自动回滚比导出坏网格更便宜。
6. **清理临时对象**：`_` 前缀或 `del("name")`。

## 9. 生产注意事项

- `forma-server` 默认禁止宿主文件系统导入，外部网格必须通过 `assets` base64 传入。
- 请求体上限 16 MiB，单请求最多 1024 条语句。
- 队列饱和返回 `503`，需要上游负载均衡/重试。
- 不支持 chunked 请求体，必须带 `Content-Length`。
- 暴露到公网时放在 TLS 终止代理之后。
- GPL-3.0-or-later：分发或闭源集成前确认许可证义务。
