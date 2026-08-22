// 红苹果模型 - 移植自 blender/apple.py
// 结构:果身(顶部果洼+底部花萼凹陷)、高光斑、果点×8、分段微弯果柄×3、叶片+主叶脉
// 尺寸/位置/旋转/颜色均取自源脚本;Z 轴向上,果身中心 (0,0,1),底部大致落在 Z=0
import * as THREE from 'three';
import { mat, mesh, sphere, cylinder } from './shared.js';

const DEG = Math.PI / 180;

/** 复刻源脚本 add_apple_dimple:在球体局部坐标的顶部(果洼)/底部(花萼)压出凹陷 */
function dimple(geo, strength, radius, top) {
  const pos = geo.attributes.position;
  let zRef = top ? -Infinity : Infinity;
  for (let i = 0; i < pos.count; i++) {
    const z = pos.getZ(i);
    zRef = top ? Math.max(zRef, z) : Math.min(zRef, z);
  }
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const d = Math.sqrt(x * x + y * y);
    if (d >= radius) continue;
    const t = (radius - d) / radius; // 中心为1,边缘为0
    if (top && z > zRef - 0.15) {
      pos.setZ(i, z - strength * t * (z - (zRef - 0.15)) * 5);
    } else if (!top && z < zRef + 0.15) {
      pos.setZ(i, z + strength * t * ((zRef + 0.15) - z) * 5);
    }
  }
  pos.needsUpdate = true;
}

export function buildApple() {
  const group = new THREE.Group();
  group.name = '红苹果';

  // ========== 材质(颜色取自源脚本,全模型复用) ==========
  const skinMat = mat(0xd91f14, { roughness: 0.35 });                              // 果皮红 (0.85,0.12,0.08)
  const highlightMat = mat(0xeb331f, { roughness: 0.3 });                          // 高光斑 (0.92,0.2,0.12)
  const speckleMat = mat(0x991a0d, { roughness: 0.5 });                            // 果点 (0.6,0.1,0.05)
  const stemMat = mat(0x734d26, { roughness: 0.9 });                               // 果柄 (0.45,0.3,0.15)
  const leafMat = mat(0x339926, { roughness: 0.6, transparent: true, opacity: 0.8 }); // 叶片 (0.2,0.6,0.15) 半透明
  const veinMat = mat(0x1a661a, { roughness: 0.7 });                               // 叶脉 (0.1,0.4,0.1)

  // ========== 果身(UV球 48×24,scale=(1,1,0.92),顶部果洼+底部花萼凹陷) ==========
  const bodyGeo = new THREE.SphereGeometry(1, 48, 24);
  dimple(bodyGeo, 0.12, 0.35, true);  // 顶部果洼
  dimple(bodyGeo, 0.08, 0.3, false);  // 底部花萼凹陷
  bodyGeo.computeVertexNormals();
  mesh(group, bodyGeo, skinMat, { name: '果身', position: [0, 0, 1], scale: [1, 1, 0.92] });

  // ========== 高光斑(左上侧自然受光区) ==========
  sphere(group, highlightMat, {
    name: '高光斑', radius: 0.55, widthSegments: 16, heightSegments: 8,
    position: [-0.28, 0.28, 1.55], rotation: [60 * DEG, 0, 30 * DEG], scale: [1.1, 1.1, 0.5],
  });

  // ========== 果点×8(果皮斑点) ==========
  const spots = [
    [-0.5, -0.15, 1.15], [0.35, -0.4, 1.05], [0.15, 0.5, 0.9],
    [-0.25, -0.5, 0.75], [0.55, 0.1, 1.45], [-0.15, 0.4, 1.6],
    [0.45, -0.45, 1.35], [-0.55, 0.35, 0.85],
  ];
  for (let i = 0; i < spots.length; i++) {
    sphere(group, speckleMat, {
      name: `果点_${i}`, radius: 0.06, widthSegments: 8, heightSegments: 4,
      position: spots[i], scale: [1, 1, 0.55],
    });
  }

  // ========== 果柄×3段(渐细,每段递增倾斜 10°/20°/30° 形成微弯) ==========
  // 源脚本圆柱轴沿局部 Z;three.js 圆柱轴沿局部 Y,故先把几何轴旋转对齐 Z,再套源脚本欧拉角
  for (let i = 0; i < 3; i++) {
    const t = i / 3;
    const r = 0.055 - t * 0.012; // 0.055 → 0.047 渐细
    const seg = cylinder(group, stemMat, r, r, 0.22, {
      name: `果柄_${i}`, radialSegments: 10,
      position: [0, 0, 1.42 + i * 0.2], rotation: [10 * (i + 1) * DEG, 0, 0],
    });
    seg.geometry.rotateX(Math.PI / 2);
  }

  // ========== 叶片(压扁拉长椭球,半透明) ==========
  sphere(group, leafMat, {
    name: '叶片', radius: 0.45, widthSegments: 24, heightSegments: 12,
    position: [0.32, 0.35, 1.62], rotation: [-35 * DEG, 15 * DEG, -20 * DEG], scale: [2.2, 1, 0.12],
  });

  // ========== 主叶脉(沿叶中轴的细圆柱) ==========
  const vein = cylinder(group, veinMat, 0.015, 0.015, 0.8, {
    name: '主叶脉', radialSegments: 8,
    position: [0.4, 0.38, 1.62], rotation: [-35 * DEG, 15 * DEG, -20 * DEG], scale: [1, 1, 0.3],
  });
  vein.geometry.rotateX(Math.PI / 2);

  return group;
}
