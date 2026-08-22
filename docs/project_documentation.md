# 网页程序化建模项目文档

## 项目概述

本项目用 Three.js 在浏览器中实时程序化生成 3D 模型,完全替代原 Blender/FreeCAD 桌面建模方案。

**模型列表:**

| 模型 | 网页源码 | 三角面 | 材质数 |
|------|---------|--------|--------|
| 天安门城楼 | `src/models/tiananmen.js` | ~7.2k | 5 |
| 圆头耄耋（橘猫） | `src/models/maodie_cat.js` | ~19k | 10 |
| 红苹果 | `src/models/apple.js` | ~3.5k | 6 |
| 铁十字勋章 | `src/models/iron_cross.js` | — | 4 |
| 共和国勋章 | `src/models/medal_of_republic.js` | ~2.4k | 3 |

---

## 一、架构

```
site/                 # Vite 展示站点
  index.html          # 页面骨架(模型卡片)
  main.js             # Three.js 渲染器 + OrbitControls + 灯光 + 取景
src/models/           # 模型构建模块(纯 Three.js)
  shared.js           # 材质工厂/网格辅助/fitCamera/triangleCount
  *.js                # 每个模型一个文件,导出 buildXxx()
tests/models.test.js  # Node 原生测试:构建 + 面数预算 + 命名/材质
.github/workflows/    # validate.yml / pages.yml(Node/Vite 全流程)
```

## 二、模型开发流程

1. 在 `src/models/` 新建 `xxx.js`:
   ```js
   import * as THREE from 'three';
   import { mat, mesh } from './shared.js';

   export function buildXxx() {
     const group = new THREE.Group();
     // 构建几何,中文命名,复用材质
     return group;
   }
   ```
2. 在 `site/main.js` 的 `MODELS` 数组注册卡片。
3. 在 `tests/models.test.js` 注册模型测试。
4. `npm test` + `npm run build`,浏览器确认。

## 三、共享约定

- Z 轴向上,底面 Z=0,模型居中于原点。
- 只返回几何+材质,不含灯光/相机/地面。
- 中文命名"位置+构件+序号",材质复用实例,三角面 < 100k。
- 详见 [docs/modeling_best_practices.md](modeling_best_practices.md)。

## 四、CI/CD

| 工作流 | 触发 | 内容 |
|--------|------|------|
| `validate.yml` | push/PR | npm ci → 语法检查 → 模型测试 → 构建 → 拒绝误提交产物 |
| `pages.yml` | push main | npm ci → 测试 → 构建 → 校验 → 部署 GitHub Pages |

无任何 Blender/FreeCAD 依赖,纯 Node.js 工具链。

## 五、历史迁移说明

本项目原使用 Blender Python API 与 FreeCAD Python 脚本程序化建模,通过 CI 安装桌面工具渲染并导出 GLB,再用 model-viewer 展示。

迁移后:

- 建模代码 → `src/models/*.js`(Three.js,浏览器运行时构建)
- 展示 → Three.js + OrbitControls(实时交互,无需预生成资产文件)
- CI → Node.js + Vite(无需安装桌面工具,构建更快更稳)
- 文档 → 同步更新为网页建模规范
