# Three.js 与 Blender：生成 3D 模型比较

> [文档中心](README.md) · [建模约定](modeling_best_practices.md)

如果重点是生成精细、可编辑的 3D 模型，优先考虑 Blender；如果重点是在网页中根据参数实时生成模型并进行交互，优先考虑 Three.js。

Three.js 是 JavaScript 3D 渲染库，可以用代码构造几何体。Blender 是完整的 3D 创作软件，提供建模、雕刻、修改器和 UV 等工具。两者可以配合使用。

## 能力比较

| 比较项 | Three.js | Blender |
|---|---|---|
| 生成方式 | JavaScript 编写几何体、顶点和生成规则 | 手工建模、Geometry Nodes、Python 脚本 |
| 适合的模型 | 参数化物体、规则建筑、地形、数据可视化 | 人物、复杂产品、雕塑、精细场景 |
| 复杂形状制作 | 可以实现，但需要自行编写较多几何逻辑 | 工具齐全，修改和打磨更方便 |
| 批量生成 | 适合网页运行时按参数生成 | 适合制作资产、批量导出模型 |
| 网页交互 | 容易连接按钮、滑块和业务数据 | 通常先导出模型，再交给网页渲染 |
| 精细调整 | 主要修改代码和参数 | 可以直接选择点、边、面进行编辑 |
| 学习成本 | 需要 JavaScript 和一定的 3D 数学基础 | 需要学习建模操作；程序化生成另学节点或脚本 |

Blender 的 Geometry Nodes 支持通过节点规则修改或生成几何体，因此程序化建模和批量生成并非 Three.js 独有。模型精细度取决于几何、材质和制作过程，不能只凭工具判断。

## 用 AI 编写代码生成模型

- **快速生成可交互原型**：优先 Three.js，例如可调尺寸的桌子、积木、简单房屋。生成代码后可以直接在网页查看效果。
- **生成后需要精修、贴图或制作动画**：优先 Blender，用 Python 生成基础结构，再在软件里调整。
- **复杂人物或写实模型**：单靠 AI 编写脚本通常难以直接得到高质量成品，还需要建模、雕刻或专门的生成工具。

这些是工作流选型建议，并非在相同模型、硬件和时间预算下得出的性能或质量测试结论。

## 本项目的选型结论

本项目当前采用 **Blender 生成资产 → 导出 GLB → Three.js 加载展示** 的分工：Blender 负责建模、贴图与导出，Three.js 只作为网页展示与交互层，不再在浏览器中构造模型几何。

```text
blender/apple.py  →  .blend / .glb / 预览图
                        ↓
                 Three.js GLTFLoader
                        ↓
                  GitHub Pages
```

**为什么从 Three.js 运行时建模切换。** 早期版本用 JavaScript 在浏览器实时构建五个简化模型，源码仍保留在 `src/models/` 作为历史实现。实践中暴露的问题是：有机形体（苹果、猫）需要大量曲面与比例调整，用代码描述曲面既难维护也难精修；材质只能是简单色值加粗糙度，无法承载果皮细纹、果点这类微观细节；模型精度、材质丰富度和文件体积之间难以同时兼顾。改为 Blender 后，这些外观可以由真实几何与导出兼容的 PBR 贴图承担。

**现在的角色划分。** Blender 侧遵循 [建模约定](modeling_best_practices.md)（单模型三角面 < 100000、独立材质 ≤ 10、Z-up 建模、Y-up 导出、纹理打包进 `.blend` 与 `.glb`）；Three.js 侧不再有建模约定，只负责加载、灯光、取景、交互与资源释放。

**切换的实际代价**（已解决，记录备查）：模型体积增大，需要在网页侧改为按需加载 GLB 并在移动端控制取景；材质兼容性要求 Blender 侧只用可导出的 Principled BSDF 通道；版本管理从“改代码即发布”变为“改版本号 + 打标签 + 重新构建”。

规则建筑、勋章这类规整形体日后若要迁移到 Blender，用脚本生成参数化几何仍然合适；猫、苹果等有机形体则更适合在 Blender 中用曲面与雕刻处理。

## 官方参考

- [Three.js：创建场景与基础几何体](https://threejs.org/manual/en/creating-a-scene.html)
- [Three.js：内置几何体](https://threejs.org/manual/en/primitives.html)
- [Blender：建模功能](https://www.blender.org/features/modeling/)
- [Blender：Geometry Nodes 简介](https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/introduction.html)
