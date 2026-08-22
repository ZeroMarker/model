# 网页程序化建模最佳实践

本文约定本项目 Three.js 模型的设计、实现、测试和发布方式。目标是让模型在浏览器中可复现、可维护、性能稳定。

## 1. 基本原则

1. **源码是源文件,页面是产物。** 优先修改 `src/models/*.js`,不要直接编辑构建产物 `dist/`。
2. **先保证轮廓与比例,再增加表面细节。** 远景可见的剪影、主要体块和构件关系,比大量微小装饰更重要。
3. **每次生成应可重复。** 同一版本代码应生成结构一致的结果;随机细节必须固定种子。
4. **面向用途设计。** 网页展示对拓扑、材质与三角面有明确预算,不移植桌面级超高精度资产。
5. **自动化失败必须真实失败。** 不使用 `continue-on-error` 隐藏测试、构建错误。

## 2. 模块接口契约

每个模型文件导出 `buildXxx()` 返回 `THREE.Group`:

```js
import * as THREE from 'three';
import { mat, mesh, box, sphere, cylinder, cone } from './shared.js';

export function buildApple() {
  const group = new THREE.Group();
  // ... 构建几何
  return group;
}
```

- 坐标系:Z 轴向上,模型整体居中于原点附近,底平面大致落在 Z=0(站点用 `fitCamera` 自动取景)。
- 只返回模型 Group:**不要**添加灯光、相机、地面(站点统一提供)。
- 只允许依赖 `three` 与 `./shared.js`,不引入 CSG/布尔等额外库;布尔效果用几何叠加或 `ExtrudeGeometry` 轮廓表达。

## 3. shared.js 工具

| 函数 | 用途 |
|------|------|
| `mat(color, opts)` | 创建 `MeshStandardMaterial`;opts 支持 roughness/metalness/transmission/transparent/opacity/emissive |
| `mesh(parent, geometry, material, cfg)` | 加网格;cfg 支持 name/position/rotation/scale |
| `box(parent, material, w, h, d, cfg)` | 立方体 |
| `sphere(parent, material, cfg)` | 球体(cfg.radius/widthSegments/heightSegments) |
| `cylinder(parent, material, rTop, rBottom, h, cfg)` | 圆柱 |
| `cone(parent, material, radius, height, cfg)` | 锥体 |
| `fitCamera(obj, fov)` | 计算包围球并返回取景参数(站点用) |
| `triangleCount(obj)` | 统计三角面 |

## 4. 材质

- 相同用途复用同一材质实例,避免在循环中创建大量重复材质。
- 使用标准 PBR 通道:Base Color、Metalness、Roughness;金属件用高 metalness + 适中 roughness。
- 颜色从源素材取值时,注意 Blender sRGB 与 three.js 默认色彩空间的差异(可用 `THREE.Color` 处理)。
- 半透明用 `transparent + opacity`;`MeshStandardMaterial` 不支持 transmission。

## 5. 几何与细节预算

细节按视觉贡献分三层:

| 层级 | 示例 | 实现建议 |
|---|---|---|
| 一级轮廓 | 屋顶、猫耳、五角星外形 | 必须使用真实几何 |
| 二级结构 | 斗拱、眼睑、浮雕边框 | 中等面数,近景可见 |
| 三级表面 | 门钉、压印线 | 严格限量 |

性能预算(硬性):

- 单个模型三角面 < 100k;
- 材质数量 ≤ 10;
- 小构件用低分段(8-16),主体适中(24-48);
- 重复构件必须用循环,不要手写 N 份副本。

## 6. 命名

网格名用"位置 + 构件 + 序号",例如:

```text
下檐瓦垄_03
左前爪尖_2
果点_7
```

不要用自动生成的 `Cube.001` 之类名称。

## 7. 验证清单

### 提交前

```bash
npm test
npm run build
git diff --check
```

同时人工确认:

- 模型位于正确原点,Z=0 底面;
- 没有意外隐藏的对象;
- 材质没有丢失或变成默认灰色;
- 每个网格都有中文 name;
- 三角面和材质数符合预算。

### 测试

`tests/models.test.js` 覆盖每个模型:

- 可构建且三角面 > 0、< 100k;
- 全部网格具名且材质非空。

## 8. CI 与发布

- `validate.yml`:依赖安装 → 语法检查 → 模型测试 → 站点构建 → 拒绝误提交构建产物;
- `pages.yml`:依赖安装 → 测试 → 构建 → 校验 `dist/index.html` → 部署 GitHub Pages。

## 9. 新增模型步骤

1. 在 `src/models/` 新建 `xxx.js`,导出 `buildXxx()`。
2. 复用 `shared.js` 工具与材质工厂。
3. 在 `site/main.js` 的 `MODELS` 数组注册(名称、描述、标签、构建函数)。
4. 在 `tests/models.test.js` 注册模型。
5. 运行 `npm test` 与 `npm run build`,浏览器人工确认。
