// 共和国勋章(简化版) - 移植自 freecad/medal_of_republic_simple.py
// 结构:五角星主体(外径35/内径15,厚4)、圆边框(外38-内35,厚5,凸起1)、
//       中心圆盘(红底)、中心小五角星、左右麦穗×2、顶部挂环+绶带连接环
// 尺寸/位置/旋转均取自源脚本;Z 轴向上,底面落在 Z=0
import * as THREE from 'three';
import { mat, mesh, cylinder } from './shared.js';

// ---- 参数(与源脚本一致,单位 mm)----
const STAR_OUTER = 35.0;    // 五角星外半径
const STAR_INNER = 15.0;    // 五角星内半径
const THICKNESS = 4.0;      // 五角星厚度(勋章主体厚度)
const BORDER_WIDTH = 3.0;   // 边框宽度
const CENTER_RADIUS = 12.0; // 中心圆盘半径
const SMALL_OUTER = 8.0;    // 小五角星外半径
const SMALL_INNER = 3.2;    // 小五角星内半径
const WHEAT_RADIUS = 4.0;   // 麦穗圆柱半径
const WHEAT_LENGTH = 30.0;  // 麦穗圆柱长度
const RING_R = 6.0;         // 挂环大半径
const RING_TUBE = 2.0;      // 挂环管半径

// ---- 材质(颜色取自源脚本,复用实例)----
const goldMat = mat(0xf2c733, { metalness: 0.9, roughness: 0.3 });   // 金色主体 (0.95,0.78,0.2)
const silverMat = mat(0xd9d9d9, { metalness: 0.9, roughness: 0.3 }); // 银色边框 (0.85 灰)
const redMat = mat(0xbf1a1a, { metalness: 0.25, roughness: 0.5 });   // 中心红底 (0.75,0.1,0.1)

/** 五角星轮廓点:复刻源脚本 create_star_points 数学(偶外奇内,起始角 π/2) */
function starPoints(outerR, innerR, numPoints = 5) {
  const pts = [];
  for (let i = 0; i < numPoints * 2; i++) {
    const angle = Math.PI / 2 + (i * Math.PI) / numPoints;
    const r = i % 2 === 0 ? outerR : innerR;
    pts.push(new THREE.Vector2(r * Math.cos(angle), r * Math.sin(angle)));
  }
  return pts;
}

/** 五角星 2D 轮廓 Shape */
function starShape(outerR, innerR) {
  const pts = starPoints(outerR, innerR);
  const shape = new THREE.Shape();
  shape.moveTo(pts[0].x, pts[0].y);
  for (let i = 1; i < pts.length; i++) shape.lineTo(pts[i].x, pts[i].y);
  shape.closePath();
  return shape;
}

/** 直壁拉伸(无倒角),底面落在 z=0 */
function extrude(shape, depth) {
  return new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 64 });
}

export function buildMedalOfRepublic() {
  const group = new THREE.Group();
  group.name = '共和国勋章';

  // 五角星主体:外径 35/内径 15,拉伸厚 4
  mesh(group, extrude(starShape(STAR_OUTER, STAR_INNER), THICKNESS), goldMat, {
    name: '五角星_1',
  });

  // 圆边框:外圆 38 − 内圆 35 的圆环,厚 5(比星面高出 1)
  const ringShape = new THREE.Shape();
  ringShape.absarc(0, 0, STAR_OUTER + BORDER_WIDTH, 0, Math.PI * 2, false);
  const ringHole = new THREE.Path();
  ringHole.absarc(0, 0, STAR_OUTER, 0, Math.PI * 2, true);
  ringShape.holes.push(ringHole);
  mesh(group, extrude(ringShape, THICKNESS + 1), silverMat, { name: '边框_1' });

  // 中心圆盘:半径 12,厚 2.4,叠在五角星正面(z=4 起)
  cylinder(group, redMat, CENTER_RADIUS, CENTER_RADIUS, THICKNESS * 0.6, {
    name: '中心圆盘_1',
    position: [0, 0, THICKNESS + THICKNESS * 0.3],
    rotation: [Math.PI / 2, 0, 0],
    radialSegments: 32,
  });

  // 中心小五角星:外径 8/内径 3.2,厚 1.2,叠在圆盘上
  mesh(group, extrude(starShape(SMALL_OUTER, SMALL_INNER), 1.2), goldMat, {
    name: '小五角星_1',
    position: [0, 0, THICKNESS + THICKNESS * 0.6],
  });

  // 麦穗 ×2:水平倾斜圆柱(半径 4,长 30),沿 Z 轴 ±15° 对称放置于左右两侧
  for (const side of [-1, 1]) {
    cylinder(group, goldMat, WHEAT_RADIUS, WHEAT_RADIUS, WHEAT_LENGTH, {
      name: side < 0 ? '左麦穗_1' : '右麦穗_1',
      position: [side * (STAR_OUTER + BORDER_WIDTH + 8), -15, 0],
      rotation: [0, 0, -side * (Math.PI / 2 - Math.PI / 12)],
      radialSegments: 16,
    });
  }

  // 挂环:圆环(R=6, 管径 2),位于顶部
  mesh(group, new THREE.TorusGeometry(RING_R, RING_TUBE, 16, 32), goldMat, {
    name: '挂环_1',
    position: [0, STAR_OUTER + BORDER_WIDTH + 10, THICKNESS / 2],
  });

  // 绶带连接环:圆柱(半径 4,高 8),在挂环上方
  cylinder(group, goldMat, 4, 4, 8, {
    name: '绶带环_1',
    position: [0, STAR_OUTER + BORDER_WIDTH + 18, 0],
    rotation: [Math.PI / 2, 0, 0],
    radialSegments: 16,
  });

  return group;
}
