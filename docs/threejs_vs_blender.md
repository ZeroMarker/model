# Three.js 与 Blender：生成 3D 模型比较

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

## 对本项目的建议

本项目以 JavaScript 源码为模型源文件，在浏览器运行时生成模型，因此继续使用 Three.js 符合现有架构。规则建筑、勋章和可参数化物体适合通过几何组合与自定义轮廓构建；猫、苹果等有机形体需要更多曲面和比例调整。

项目现有约定包括单模型三角面少于 100k、材质数量不超过 10，以及复用共享建模工具。具体实现遵循 [网页程序化建模最佳实践](modeling_best_practices.md)。

如果未来需要精细外部资产，可以考虑“Blender 制作模型 → 导出 GLB/glTF → Three.js 展示和交互”的工作流。这需要调整当前全部模型由网页源码生成的约定，并评估资产加载、材质兼容和性能预算。

## 官方参考

- [Three.js：创建场景与基础几何体](https://threejs.org/manual/en/creating-a-scene.html)
- [Three.js：内置几何体](https://threejs.org/manual/en/primitives.html)
- [Blender：建模功能](https://www.blender.org/features/modeling/)
- [Blender：Geometry Nodes 简介](https://docs.blender.org/manual/en/latest/modeling/geometry_nodes/introduction.html)
