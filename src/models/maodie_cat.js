// 圆头耄耋(橘猫)角色模型 —— 移植自 blender/maodie_cat_detail.py
// 圆头、胖橘、飞机耳、哈气表情、竖瞳、虎斑纹;Z 轴向上,脸部朝 +Y
import * as THREE from 'three';
import { mat, box, sphere, cylinder, cone } from './shared.js';

const D = Math.PI / 180;

export function buildMaodieCat() {
  const group = new THREE.Group();
  group.name = '圆头耄耋';

  // ========== 材质(全模型复用,共 10 种) ==========
  const orange = mat(new THREE.Color(0.95, 0.55, 0.15), { roughness: 0.75 }); // 橘猫橙
  const bellyM = mat(new THREE.Color(0.98, 0.85, 0.65), { roughness: 0.75 }); // 腹部浅色
  const pink = mat(new THREE.Color(0.95, 0.6, 0.65), { roughness: 0.3 }); // 鼻头粉(鼻头/唇/舌/内耳)
  const padM = mat(new THREE.Color(0.92, 0.65, 0.65), { roughness: 0.35 }); // 肉垫粉
  const mouthM = mat(new THREE.Color(0.8, 0.3, 0.3), { roughness: 0.4 }); // 口腔红
  const stripeM = mat(new THREE.Color(0.7, 0.35, 0.08), { roughness: 0.7 }); // 虎斑纹深
  const irisM = mat(new THREE.Color(0.6, 0.8, 0.2), { roughness: 0.1 }); // 猫眼黄绿
  const pupilM = mat(new THREE.Color(0.02, 0.02, 0.02), { roughness: 0.05 }); // 瞳孔黑(兼眼眶/鼻孔)
  const white = mat(new THREE.Color(0.95, 0.95, 0.92), { roughness: 0.1 }); // 眼白(兼牙齿/爪尖)
  const lidM = mat(new THREE.Color(0.85, 0.5, 0.12), { roughness: 0.7 }); // 眼睑

  // ========== 身体主体(胖椭圆) ==========
  sphere(group, orange, {
    name: '身体', radius: 1, widthSegments: 32, heightSegments: 20,
    position: [0, 0, 1.2], scale: [1.15, 0.9, 1.0],
  });
  sphere(group, orange, { // 胸部肌肉
    name: '胸部', radius: 0.4, widthSegments: 24, heightSegments: 16,
    position: [0, 0.35, 1.4], scale: [1.8, 0.8, 1.0],
  });
  sphere(group, bellyM, { // 腹部(浅色)
    name: '肚子', radius: 0.7, widthSegments: 24, heightSegments: 16,
    position: [0, 0.1, 1.0], scale: [0.85, 0.75, 0.9],
  });
  sphere(group, orange, { // 臀部
    name: '臀部', radius: 0.45, widthSegments: 24, heightSegments: 16,
    position: [0, -0.35, 1.1], scale: [1.6, 0.9, 1.1],
  });

  // ========== 头部(圆头) ==========
  sphere(group, orange, {
    name: '头部', radius: 0.75, widthSegments: 32, heightSegments: 20,
    position: [0, 0, 2.35], scale: [1.08, 1.02, 0.98],
  });
  for (const side of [-1, 1]) { // 脸颊(胖脸)
    sphere(group, bellyM, {
      name: side < 0 ? '左脸颊' : '右脸颊', radius: 0.3, widthSegments: 16, heightSegments: 12,
      position: [side * 0.3, 0.15, 2.25], scale: [1.0, 0.8, 0.9],
    });
  }
  sphere(group, bellyM, { // 脸部浅色区域
    name: '脸部浅色', radius: 0.55, widthSegments: 24, heightSegments: 16,
    position: [0, 0.2, 2.2], scale: [0.75, 0.55, 0.7],
  });
  sphere(group, orange, { // 额头(圆润饱满)
    name: '额头', radius: 0.35, widthSegments: 16, heightSegments: 12,
    position: [0, 0.2, 2.65], scale: [1.5, 0.9, 0.6],
  });
  sphere(group, bellyM, { // 下巴
    name: '下巴', radius: 0.2, widthSegments: 12, heightSegments: 8,
    position: [0, 0.3, 2.05], scale: [1.2, 0.8, 0.8],
  });

  // ========== 飞机耳(向外平躺约 60°) ==========
  for (const side of [-1, 1]) {
    const label = side < 0 ? '左' : '右';
    const rot = [-65 * D, 0, side * -25 * D];
    cone(group, orange, 0.28, 0.45, {
      name: `${label}耳`, radialSegments: 12,
      position: [side * 0.5, -0.05, 2.9], rotation: rot,
    });
    cone(group, pink, 0.18, 0.35, {
      name: `${label}耳内侧`, radialSegments: 12,
      position: [side * 0.47, -0.03, 2.87], rotation: rot,
    });
    cone(group, bellyM, 0.08, 0.15, {
      name: `${label}耳毛`, radialSegments: 8,
      position: [side * 0.55, -0.1, 2.85], rotation: rot,
    });
  }

  // ========== 精细眼睛(眼白+黄绿虹膜+竖瞳+半闭眼睑) ==========
  for (const side of [-1, 1]) {
    const label = side < 0 ? '左眼' : '右眼';
    const [x, y, z, s] = [side * 0.27, 0.5, 2.42, 0.16];
    sphere(group, pupilM, { // 眼眶凹陷
      name: `${label}眼眶`, radius: s * 1.3, widthSegments: 16, heightSegments: 10,
      position: [x, y - 0.02, z], scale: [1.1, 0.8, 1.2],
    });
    sphere(group, white, {
      name: `${label}眼白`, radius: s, widthSegments: 16, heightSegments: 10,
      position: [x, y, z], scale: [1.0, 0.6, 1.1],
    });
    sphere(group, irisM, {
      name: `${label}虹膜`, radius: s * 0.8, widthSegments: 16, heightSegments: 10,
      position: [x, y + 0.02, z], scale: [1.0, 0.4, 1.0],
    });
    sphere(group, pupilM, { // 竖瞳(纵向拉伸)
      name: `${label}瞳孔`, radius: s * 0.5, widthSegments: 16, heightSegments: 10,
      position: [x, y + 0.03, z], scale: [0.35, 0.4, 1.0],
    });
    sphere(group, white, { // 高光
      name: `${label}高光`, radius: s * 0.15, widthSegments: 10, heightSegments: 8,
      position: [x - s * 0.3, y + 0.04, z + s * 0.3],
    });
    sphere(group, lidM, { // 上眼睑(半闭下压,凶相)
      name: `${label}上眼睑`, radius: s * 1.15, widthSegments: 16, heightSegments: 10,
      position: [x, y + 0.01, z + s * 0.2], scale: [1.2, 0.7, 0.6], rotation: [-15 * D, 0, 0],
    });
    sphere(group, lidM, {
      name: `${label}下眼睑`, radius: s * 1.1, widthSegments: 16, heightSegments: 10,
      position: [x, y + 0.01, z - s * 0.1], scale: [1.1, 0.6, 0.5],
    });
  }

  // ========== 眉弓(皱眉,向内倾斜) ==========
  for (const side of [-1, 1]) {
    sphere(group, orange, {
      name: side < 0 ? '左眉弓' : '右眉弓', radius: 0.14, widthSegments: 12, heightSegments: 8,
      position: [side * 0.3, 0.42, 2.58], scale: [1.6, 0.9, 0.45], rotation: [0, 0, side * -18 * D],
    });
  }

  // ========== 泪痕(橘猫特征) ==========
  for (const side of [-1, 1]) {
    box(group, stripeM, 0.04, 0.015, 0.1, {
      name: side < 0 ? '左泪痕' : '右泪痕',
      position: [side * 0.2, 0.48, 2.3],
    });
  }

  // ========== 鼻子(粉色三角猫鼻) ==========
  sphere(group, orange, { // 鼻梁
    name: '鼻梁', radius: 0.08, widthSegments: 12, heightSegments: 8,
    position: [0, 0.62, 2.28], scale: [0.8, 0.6, 0.5],
  });
  cone(group, pink, 0.09, 0.07, { // 鼻头
    name: '鼻头', radialSegments: 8,
    position: [0, 0.68, 2.25], rotation: [90 * D, 0, 0],
  });
  for (const side of [-1, 1]) { // 鼻孔
    sphere(group, pupilM, {
      name: side < 0 ? '左鼻孔' : '右鼻孔', radius: 0.025, widthSegments: 8, heightSegments: 6,
      position: [side * 0.03, 0.7, 2.22],
    });
  }
  box(group, stripeM, 0.024, 0.021, 0.108, { // 鼻梁纹
    name: '鼻梁纹', position: [0, 0.58, 2.38],
  });

  // ========== 嘴巴(哈气状态,上下颚分离) ==========
  sphere(group, pink, { // 上唇
    name: '上唇', radius: 0.12, widthSegments: 16, heightSegments: 10,
    position: [0, 0.6, 2.15], scale: [1.8, 0.7, 0.5],
  });
  sphere(group, orange, { // 上颚
    name: '上颚', radius: 0.18, widthSegments: 16, heightSegments: 10,
    position: [0, 0.55, 2.1], scale: [1.4, 0.75, 0.55],
  });
  sphere(group, orange, { // 下颚(张嘴)
    name: '下颚', radius: 0.16, widthSegments: 16, heightSegments: 10,
    position: [0, 0.48, 2.0], scale: [1.3, 0.65, 0.5],
  });
  sphere(group, pink, { // 下唇
    name: '下唇', radius: 0.1, widthSegments: 16, heightSegments: 10,
    position: [0, 0.52, 2.0], scale: [1.5, 0.6, 0.4],
  });
  sphere(group, mouthM, { // 口腔内部(红色)
    name: '口腔', radius: 0.12, widthSegments: 12, heightSegments: 8,
    position: [0, 0.52, 2.05], scale: [1.1, 0.55, 0.75],
  });
  sphere(group, pink, { // 舌头(伸出)
    name: '舌头', radius: 0.07, widthSegments: 12, heightSegments: 8,
    position: [0, 0.58, 1.98], scale: [1.2, 0.9, 0.35], rotation: [-10 * D, 0, 0],
  });
  for (const side of [-1, 1]) { // 犬齿(尖牙)
    const label = side < 0 ? '左' : '右';
    cone(group, white, 0.035, 0.12, {
      name: `${label}犬齿`, radialSegments: 10,
      position: [side * 0.1, 0.62, 2.08], rotation: [15 * D, 0, 0],
    });
    cone(group, white, 0.025, 0.08, {
      name: `${label}下犬齿`, radialSegments: 10,
      position: [side * 0.08, 0.55, 2.02], rotation: [-10 * D, 0, 0],
    });
  }

  // ========== 胡须(左右各 4 根) ==========
  for (let i = 0; i < 4; i++) {
    for (const side of [-1, 1]) {
      const label = side < 0 ? '左' : '右';
      cylinder(group, bellyM, 0.006, 0.006, 0.6, {
        name: `${label}胡须_${i}`, radialSegments: 6,
        position: [side * (0.35 + i * 0.06), 0.58, 2.22 - i * 0.04],
        rotation: [(-8 + i * 4) * D, side * (25 + i * 5) * D, 0],
      });
      sphere(group, bellyM, { // 胡须根部凸起
        name: `${label}胡须根_${i}`, radius: 0.015, widthSegments: 6, heightSegments: 4,
        position: [side * (0.32 + i * 0.06), 0.6, 2.22 - i * 0.04],
      });
    }
  }

  // ========== 虎斑纹路 ==========
  for (const side of [-1, 1]) { // 额头 M 纹
    box(group, stripeM, 0.072, 0.028, 0.028, {
      name: side < 0 ? 'M纹左' : 'M纹右',
      position: [side * 0.22, 0.38, 2.7], rotation: [0, 0, side * -35 * D],
    });
  }
  for (let i = 0; i < 3; i++) { // 额头条纹
    box(group, stripeM, 0.036, 0.018, 0.015, {
      name: `额头纹_${i}`,
      position: [-0.15 + i * 0.15, 0.35, 2.75],
    });
  }
  for (let i = 0; i < 5; i++) { // 身体条纹
    box(group, stripeM, 0.05, 0.03, 0.12, {
      name: `身体纹_${i}`,
      position: [-0.3 + i * 0.15, -0.15, 1.5], rotation: [0, 0, (-10 + i * 5) * D],
    });
  }

  // ========== 前肢(腿+爪+脚趾+肉垫) ==========
  for (const side of [-1, 1]) {
    const label = side < 0 ? '左' : '右';
    sphere(group, orange, { // 前腿上段
      name: `${label}前腿上`, radius: 0.18, widthSegments: 16, heightSegments: 12,
      position: [side * 0.45, 0.25, 0.7], scale: [0.85, 0.85, 1.3],
    });
    cylinder(group, orange, 0.13, 0.13, 0.5, { // 前腿下段
      name: `${label}前腿下`, radialSegments: 12,
      position: [side * 0.45, 0.28, 0.3],
    });
    sphere(group, orange, { // 前爪
      name: `${label}前爪`, radius: 0.13, widthSegments: 12, heightSegments: 8,
      position: [side * 0.45, 0.32, 0.08], scale: [1.3, 1.4, 0.6],
    });
    for (let i = 0; i < 4; i++) { // 前脚趾
      sphere(group, orange, {
        name: `${label}前脚趾_${i}`, radius: 0.04, widthSegments: 8, heightSegments: 6,
        position: [side < 0 ? -0.5 + i * 0.06 : 0.44 + i * 0.06, 0.38, 0.04],
        scale: [0.9, 1.1, 0.7],
      });
    }
    sphere(group, padM, { // 前肉垫
      name: `${label}前肉垫`, radius: 0.09, widthSegments: 10, heightSegments: 6,
      position: [side * 0.45, 0.38, 0.02], scale: [1.1, 1.1, 0.5],
    });
  }

  // ========== 后肢(粗壮) ==========
  for (const side of [-1, 1]) {
    const label = side < 0 ? '左' : '右';
    sphere(group, orange, { // 后腿大腿
      name: `${label}后腿大腿`, radius: 0.25, widthSegments: 20, heightSegments: 14,
      position: [side * 0.5, -0.2, 0.7], scale: [0.9, 1.0, 1.4],
    });
    cylinder(group, orange, 0.14, 0.14, 0.45, { // 后腿小腿
      name: `${label}后腿小腿`, radialSegments: 12,
      position: [side * 0.48, -0.18, 0.3],
    });
    sphere(group, orange, { // 后爪
      name: `${label}后爪`, radius: 0.14, widthSegments: 12, heightSegments: 8,
      position: [side * 0.48, -0.12, 0.08], scale: [1.3, 1.4, 0.6],
    });
  }

  // ========== 尾巴(分段弯曲,相间虎斑环纹) ==========
  const tailPoints = [
    [0, -0.75, 1.05],
    [0.05, -0.95, 1.15],
    [0.15, -1.1, 1.3],
    [0.3, -1.2, 1.5],
    [0.5, -1.25, 1.7],
    [0.7, -1.2, 1.85],
    [0.85, -1.1, 1.95],
    [0.95, -0.95, 2.0],
  ];
  tailPoints.forEach((p, i) => {
    sphere(group, i % 2 === 0 ? stripeM : orange, {
      name: `尾巴_${i}`, radius: 0.12 - i * 0.012, widthSegments: 14, heightSegments: 10,
      position: p, scale: [1.0, 1.0, 1.2],
    });
  });
  sphere(group, stripeM, { // 尾巴尖(深色)
    name: '尾巴尖', radius: 0.05, widthSegments: 8, heightSegments: 6,
    position: [1.0, -0.85, 2.02],
  });

  // ========== 前爪尖 ==========
  for (const side of [-1, 1]) {
    const label = side < 0 ? '左' : '右';
    for (let i = 0; i < 4; i++) {
      cone(group, white, 0.018, 0.07, {
        name: `${label}前爪尖_${i}`, radialSegments: 8,
        position: [side * 0.45 + (i - 1.5) * 0.055, 0.43, 0.065],
        rotation: [72 * D, 0, 0],
      });
    }
  }

  // ========== 轮廓毛束(增强剪影) ==========
  const tufts = [
    [-0.5, 0.1, 2.72, -18],
    [0.5, 0.1, 2.72, 18],
    [-0.62, 0.02, 2.5, -28],
    [0.62, 0.02, 2.5, 28],
    [-0.72, -0.05, 1.45, -35],
    [0.72, -0.05, 1.45, 35],
  ];
  tufts.forEach(([x, y, z, tilt], i) => {
    cone(group, orange, 0.055, 0.18, {
      name: `轮廓毛束_${String(i).padStart(2, '0')}`, radialSegments: 6,
      position: [x, y, z], rotation: [0, tilt * D, 0],
    });
  });

  return group;
}
