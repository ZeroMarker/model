// 天安门城楼模型(Three.js 移植版)
// 源脚本:blender/create_tiananmen.py
// 坐标系:Z 轴向上,模型底部贴 Z=0;布尔挖洞用深色拱形洞口构件近似
import * as THREE from 'three';
import { mat, mesh, box, sphere, cylinder, cone } from './shared.js';

export function buildTiananmen() {
  const group = new THREE.Group();

  // ---------- 材质(5 种,复用实例) ----------
  const wallRed = mat(new THREE.Color(0.8, 0.1, 0.1), { roughness: 0.3 });       // 城墙红:城墙/城楼/立柱
  const roofYellow = mat(new THREE.Color(0.9, 0.8, 0.2), { roughness: 0.2 });    // 屋顶黄:屋顶/屋脊/匾额
  const brickGray = mat(new THREE.Color(0.5, 0.5, 0.5), { roughness: 0.7 });     // 城砖灰:平台/石狮
  const marbleWhite = mat(new THREE.Color(0.95, 0.95, 0.95), { roughness: 0.1 });// 汉白玉:华表/桥/标语牌
  const windowBrown = mat(new THREE.Color(0.2, 0.15, 0.1), { roughness: 0.1 });  // 窗户深棕:窗/门洞

  // ---------- 城墙基础 12×3×2 ----------
  box(group, wallRed, 12, 3, 2, { name: '城墙基础', position: [0, 0, 1] });

  // ---------- 城门洞:拱形洞口轮廓(替代布尔挖洞) ----------
  // 洞宽2.5、高2:直腿高1.1 + 半圆拱半径0.9
  const archShape = new THREE.Shape();
  const AW = 2.5, LEG = 1.1, ARCH_R = 0.9;
  archShape.moveTo(-AW / 2, 0);
  archShape.lineTo(-AW / 2, LEG);
  archShape.lineTo(-ARCH_R, LEG);
  archShape.absarc(0, LEG, ARCH_R, Math.PI, 0, true);
  archShape.lineTo(AW / 2, LEG);
  archShape.lineTo(AW / 2, 0);
  archShape.lineTo(-AW / 2, 0);
  const archGeo = new THREE.ExtrudeGeometry(archShape, { depth: 0.06, bevelEnabled: false });
  // 旋转 +π/2:形状平面(x,高度)→世界(x,z),形状前脸落在 y=1.52 略凸出于城墙前脸(y=1.5)
  mesh(group, archGeo, windowBrown, {
    name: '城门洞',
    position: [0, 1.52, 0],
    rotation: [Math.PI / 2, 0, 0],
  });
  // 城墙顶面被门洞贯穿的通道槽
  box(group, windowBrown, 2.5, 3, 0.02, { name: '城门洞顶槽', position: [0, 0, 2.01] });

  // ---------- 城墙垛口 ×22(前后各11) ----------
  for (let i = -5; i <= 5; i++) {
    box(group, wallRed, 0.4, 0.2, 0.3, { name: `前垛口_${i + 5}`, position: [i * 0.8, 1.4, 2.15] });
    box(group, wallRed, 0.4, 0.2, 0.3, { name: `后垛口_${i + 5}`, position: [i * 0.8, -1.4, 2.15] });
  }

  // ---------- 城楼主体 10×2×4 ----------
  box(group, wallRed, 10, 2, 4, { name: '城楼主体', position: [0, 0, 4] });

  // ---------- 红色立柱 ×18(前后各9) ----------
  for (let i = -4; i <= 4; i++) {
    cylinder(group, wallRed, 0.15, 0.15, 4, { name: `前柱_${i + 4}`, position: [i, 1, 4], rotation: [Math.PI / 2, 0, 0], radialSegments: 16 });
    cylinder(group, wallRed, 0.15, 0.15, 4, { name: `后柱_${i + 4}`, position: [i, -1, 4], rotation: [Math.PI / 2, 0, 0], radialSegments: 16 });
  }

  // ---------- 城楼平台 ----------
  box(group, brickGray, 10.5, 2.5, 0.2, { name: '城楼平台', position: [0, 0, 6.1] });

  // ---------- 重檐歇山顶(四棱锥 + 缩放 + 绕Z转45°) ----------
  // three.js 圆锥轴为 Y:先绕X立起(π/2),再绕Z转45°(Euler 顺序 ZYX)
  // Blender 基面在 X-Y 平面,缩放(3.5,1.2,1);移植到 X-Z 平面 → 缩放(3.5,1,1.2)
  // 下层屋顶:基半径3、高2
  const roofLower = cone(group, roofYellow, 3, 2, {
    name: '下层屋顶',
    position: [0, 0, 7.5],
    rotation: [Math.PI / 2, 0, Math.PI / 4],
    scale: [3.5, 1, 1.2],
    radialSegments: 4,
  });
  roofLower.rotation.order = 'ZYX';
  // 上层屋顶:基半径2.5、高1.5,缩放(3,1,1)
  const roofUpper = cone(group, roofYellow, 2.5, 1.5, {
    name: '上层屋顶',
    position: [0, 0, 8.5],
    rotation: [Math.PI / 2, 0, Math.PI / 4],
    scale: [3, 1, 1],
    radialSegments: 4,
  });
  roofUpper.rotation.order = 'ZYX';

  // ---------- 正脊 ----------
  box(group, roofYellow, 6, 0.2, 0.15, { name: '正脊', position: [0, 0, 8.7] });

  // ---------- 垂脊 ×5 ----------
  for (let i = -2; i <= 2; i++) {
    box(group, roofYellow, 0.1, 2, 0.1, { name: `垂脊_${i + 2}`, position: [i, 0, 8.6] });
  }

  // ---------- 窗户 ×14(前后各7) ----------
  for (let i = -3; i <= 3; i++) {
    box(group, windowBrown, 0.6, 0.1, 1, { name: `前窗_${i + 3}`, position: [i * 1.2, 2.05, 4.5] });
    box(group, windowBrown, 0.6, 0.1, 1, { name: `后窗_${i + 3}`, position: [i * 1.2, -2.05, 4.5] });
  }

  // ---------- 匾额 ×2 ----------
  box(group, roofYellow, 3, 0.1, 0.8, { name: '中央匾额', position: [0, 2.1, 5] });
  box(group, roofYellow, 3, 0.1, 0.8, { name: '后匾额', position: [0, -2.1, 5] });

  // ---------- 标语牌 ×2 ----------
  box(group, marbleWhite, 2, 0.1, 0.6, { name: '左侧标语牌', position: [-4.5, 1.5, 1.8] });
  box(group, marbleWhite, 2, 0.1, 0.6, { name: '右侧标语牌', position: [4.5, 1.5, 1.8] });

  // ---------- 华表 ×2(柱身+柱头+柱座) ----------
  for (const side of [-1, 1]) {
    const s = side > 0 ? '右' : '左';
    cylinder(group, marbleWhite, 0.15, 0.15, 6, { name: `华表柱身_${s}`, position: [side * 8, 2, 3], rotation: [Math.PI / 2, 0, 0], radialSegments: 16 });
    sphere(group, marbleWhite, { name: `华表柱头_${s}`, position: [side * 8, 2, 6.3], radius: 0.3, widthSegments: 12, heightSegments: 8 });
    cylinder(group, marbleWhite, 0.4, 0.4, 0.5, { name: `华表柱座_${s}`, position: [side * 8, 2, 0.25], rotation: [Math.PI / 2, 0, 0], radialSegments: 16 });
  }

  // ---------- 石狮 ×2(球体简化) ----------
  sphere(group, brickGray, { name: '石狮_左', position: [-6, 2, 0.5], radius: 0.5, scale: [1, 1, 1.2], widthSegments: 12, heightSegments: 8 });
  sphere(group, brickGray, { name: '石狮_右', position: [6, 2, 0.5], radius: 0.5, scale: [1, 1, 1.2], widthSegments: 12, heightSegments: 8 });

  // ---------- 金水桥:桥面 + 栏杆 ×14 + 栏板 ----------
  box(group, marbleWhite, 8, 2, 0.2, { name: '金水桥_桥面', position: [0, 4, 0.2] });
  for (let i = -3; i <= 3; i++) {
    cylinder(group, marbleWhite, 0.05, 0.05, 0.8, { name: `左栏杆_${i + 3}`, position: [i, 5, 0.6], rotation: [Math.PI / 2, 0, 0], radialSegments: 8 });
    cylinder(group, marbleWhite, 0.05, 0.05, 0.8, { name: `右栏杆_${i + 3}`, position: [i, 3, 0.6], rotation: [Math.PI / 2, 0, 0], radialSegments: 8 });
  }
  box(group, marbleWhite, 3.25, 0.055, 0.1, { name: '金水桥栏板_3', position: [0, 3.0, 0.68] });
  box(group, marbleWhite, 3.25, 0.055, 0.1, { name: '金水桥栏板_5', position: [0, 5.0, 0.68] });

  // ---------- 建筑细节:琉璃瓦垄 / 斗拱 / 正门门钉 ----------
  // 瓦垄:两层檐口处横排细圆柱,形成瓦垄节奏(半径0.055)
  // three.js 圆柱轴本就是 Y(横向),无需旋转(Blender 源脚本需绕X转90°)
  for (const [level, z, halfWidth, depth] of [['下檐', 7.3, 8.4, 2.75], ['上檐', 8.35, 6.4, 2.15]]) {
    for (let i = -12; i <= 12; i++) {
      cylinder(group, roofYellow, 0.055, 0.055, depth * 2, {
        name: `${level}瓦垄_${String(i + 12).padStart(2, '0')}`,
        position: [(i * halfWidth) / 12, 0, z],
        radialSegments: 8,
      });
    }
  }

  // 斗拱:红黄相间的叠涩块(偶数为黄,奇数为红,共68块)
  for (const [floor, z, width] of [['下层', 6.55, 8.8], ['上层', 7.75, 6.8]]) {
    for (const side of [-1, 1]) {
      for (let i = -8; i <= 8; i++) {
        box(group, i % 2 === 0 ? roofYellow : wallRed, 0.34, 0.26, 0.1, {
          name: `${floor}斗拱_${side > 0 ? '右' : '左'}_${String(i + 8).padStart(2, '0')}`,
          position: [(i * width) / 8, side * 1.72, z],
        });
      }
    }
  }

  // 正门朱漆门扇与铜门钉(门扇以城墙红近似朱漆,门钉为黄色)
  for (const side of [-1, 1]) {
    const s = side < 0 ? '左' : '右';
    box(group, wallRed, 0.56, 0.08, 1.1, { name: `正门门扇_${s}`, position: [side * 0.62, 1.53, 1.1] });
    for (let row = 0; row < 5; row++) {
      for (let col = 0; col < 4; col++) {
        sphere(group, roofYellow, {
          name: `门钉_${s}_${row}_${col}`,
          position: [side * 0.62 + (col - 1.5) * 0.22, 1.63, 0.38 + row * 0.34],
          radius: 0.035,
          widthSegments: 6,
          heightSegments: 4,
        });
      }
    }
  }

  return group;
}
