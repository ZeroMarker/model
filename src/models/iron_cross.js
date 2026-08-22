// 铁十字勋章 - 移植自 freecad/iron_cross_detail.py
// 结构:十字主体(中心方块+四臂)、凸起银边框、中心圆环+圆盘、四臂压印线、
//       年份 "1813" 浮雕、上下橡叶装饰、顶部挂环
// 尺寸/位置/旋转均取自源脚本;Z 轴向上,底面落在 Z=0
import * as THREE from 'three';
import { mat, mesh, cylinder } from './shared.js';

// ---- 参数(与源脚本一致,单位 mm)----
const OUTER = 50.0;          // 十字外臂长
const ARM_W_OUTER = 14.0;    // 臂宽(外端)
const ARM_W_INNER = 22.0;    // 臂宽(中心)
const THICKNESS = 3.5;       // 主体厚度
const BORDER_W = 2.5;        // 边框宽度
const BORDER_H = 1.2;        // 边框凸起高度
const CENTER_SIZE = 16.0;    // 中心区域大小
const CENTER_R = CENTER_SIZE / 2; // 8

// ---- 材质(颜色与金属质感,复用实例)----
const ironMat = mat(0x262626, { metalness: 0.8, roughness: 0.45 });   // 黑铁主体
const silverMat = mat(0xd9d9d9, { metalness: 0.9, roughness: 0.3 });  // 银质边框/挂环
const goldMat = mat(0xe6bd2e, { metalness: 0.9, roughness: 0.3 });    // 年份/橡叶/中心装饰
const grooveMat = mat(0x0a0a0a, { metalness: 0.6, roughness: 0.6 });  // 压印线(深色凹槽感)

/** 十字 2D 轮廓:中心方块(半宽 centerHalf)+ 四臂(半宽 armHalf,全长 reach) */
function crossShape(centerHalf, reach, armHalf) {
  const s = new THREE.Shape();
  s.moveTo(-centerHalf, -centerHalf);
  s.lineTo(centerHalf, -centerHalf);
  s.lineTo(centerHalf, -armHalf);
  s.lineTo(reach, -armHalf);
  s.lineTo(reach, armHalf);
  s.lineTo(centerHalf, armHalf);
  s.lineTo(centerHalf, centerHalf);
  s.lineTo(-centerHalf, centerHalf);
  s.lineTo(-centerHalf, armHalf);
  s.lineTo(-reach, armHalf);
  s.lineTo(-reach, -armHalf);
  s.lineTo(-centerHalf, -armHalf);
  s.closePath();
  return s;
}

/** 直壁拉伸 */
function extrude(shape, depth) {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 32 });
}

/** 中心圆环 Shape(外 R − 内 r) */
function ringShape(outerR, innerR) {
  const s = new THREE.Shape();
  s.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const hole = new THREE.Path();
  hole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  s.holes.push(hole);
  return s;
}

export function buildIronCross() {
  const group = new THREE.Group();
  group.name = '铁十字勋章';

  // ========== 十字主体(中心 22×22 + 四臂,外端宽 14,厚 3.5) ==========
  mesh(group, extrude(crossShape(ARM_W_INNER / 2, OUTER, ARM_W_OUTER / 2), THICKNESS), ironMat, {
    name: '十字主体_1',
  });

  // ========== 凸起银边框:外十字(52.5/27/19) − 内十字(50/22/14),高 1.2,叠在主体上 ==========
  const borderShape = crossShape(ARM_W_INNER / 2 + BORDER_W, OUTER + BORDER_W, ARM_W_OUTER / 2 + BORDER_W);
  const innerCut = new THREE.Path();
  innerCut.setFromPoints(crossShape(ARM_W_INNER / 2, OUTER, ARM_W_OUTER / 2).getPoints(0));
  borderShape.holes.push(innerCut);
  mesh(group, extrude(borderShape, BORDER_H), silverMat, {
    name: '银质边框_1',
    position: [0, 0, THICKNESS],
  });

  // ========== 中心圆环(外 8 内 5,高 0.96)与中心圆盘(半径 5,高 0.6) ==========
  mesh(group, extrude(ringShape(CENTER_R, CENTER_R - 3), BORDER_H * 0.8), silverMat, {
    name: '中心圆环_1',
    position: [0, 0, THICKNESS],
  });
  cylinder(group, goldMat, CENTER_R - 3, CENTER_R - 3, BORDER_H * 0.5, {
    name: '中心圆盘_1',
    position: [0, 0, THICKNESS + (BORDER_H * 0.5) / 2],
    rotation: [Math.PI / 2, 0, 0],
    radialSegments: 32,
  });

  // ========== 四臂压印线(细长盒,贴在各臂表面) ==========
  const grooves = [
    ['左臂压印_1', -31, 0, 34, 0.8],
    ['右臂压印_1', 31, 0, 34, 0.8],
    ['下臂压印_1', 0, -31, 0.8, 34],
    ['上臂压印_1', 0, 31, 0.8, 34],
  ];
  for (const [name, x, y, len, wid] of grooves) {
    const g = mesh(group, new THREE.BoxGeometry(len, wid, 0.45), grooveMat, {
      name,
      position: [x, y, THICKNESS + 0.225],
    });
    g.geometry.translate(0, 0, 0);
  }

  // ========== 年份 "1813" 浮雕(高 0.72,叠在主体顶面) ==========
  const yearZ = THICKNESS + (BORDER_H * 0.6) / 2;
  // 数字 "1":2×8 竖条
  mesh(group, new THREE.BoxGeometry(2, 8, BORDER_H * 0.6), goldMat, {
    name: '数字_1_1',
    position: [-12, -4, yearZ],
  });
  // 数字 "8":外 R4 − 内 R2 圆环
  mesh(group, extrude(ringShape(4, 2), BORDER_H * 0.6), goldMat, {
    name: '数字_8_1',
    position: [-5, 0, yearZ],
  });
  // 数字 "1":2×8 竖条
  mesh(group, new THREE.BoxGeometry(2, 8, BORDER_H * 0.6), goldMat, {
    name: '数字_1_2',
    position: [2, -4, yearZ],
  });
  // 数字 "3":6×2 横条
  mesh(group, new THREE.BoxGeometry(6, 2, BORDER_H * 0.6), goldMat, {
    name: '数字_3_1',
    position: [8, -4, yearZ],
  });

  // ========== 橡叶装饰 ×2(锥体,上下臂末端外侧) ==========
  const oakY = OUTER + BORDER_W + 2;
  const oakTop = new THREE.ConeGeometry(6, 12, 16);
  oakTop.translate(0, 0, 6);
  mesh(group, oakTop, goldMat, { name: '橡叶上_1', position: [0, oakY, THICKNESS] });
  const oakBottom = new THREE.ConeGeometry(6, 12, 16);
  oakBottom.translate(0, 0, 6);
  mesh(group, oakBottom, goldMat, {
    name: '橡叶下_1',
    position: [0, -oakY, THICKNESS],
    rotation: [Math.PI, 0, 0],
  });

  // ========== 挂环(Torus R5 tube1.5,顶部) ==========
  mesh(group, new THREE.TorusGeometry(5, 1.5, 12, 32), silverMat, {
    name: '挂环_1',
    position: [0, OUTER + BORDER_W + 15, THICKNESS / 2],
  });

  return group;
}
