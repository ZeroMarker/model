// 共享建模工具:材质工厂、网格辅助、取景计算
import * as THREE from 'three';

/**
 * 创建标准 PBR 材质。
 * @param {number|string} color 直觉 sRGB 颜色
 * @param {{roughness?:number, metalness?:number, transmission?:number, transparent?:boolean, opacity?:number, emissive?:number|string, emissiveIntensity?:number}} opts
 */
export function mat(color, opts = {}) {
  return new THREE.MeshStandardMaterial({
    color,
    roughness: 0.5,
    metalness: 0,
    ...opts,
  });
}

/**
 * 将几何体放入父级,返回 Mesh。
 * @param {THREE.Object3D} parent
 * @param {THREE.BufferGeometry} geometry
 * @param {THREE.Material} material
 * @param {{name?:string, position?:[number,number,number], rotation?:[number,number,number], scale?:[number,number,number]}} [cfg]
 */
export function mesh(parent, geometry, material, cfg = {}) {
  const m = new THREE.Mesh(geometry, material);
  if (cfg.name) m.name = cfg.name;
  if (cfg.position) m.position.set(...cfg.position);
  if (cfg.rotation) m.rotation.set(...cfg.rotation);
  if (cfg.scale) m.scale.set(...cfg.scale);
  parent.add(m);
  return m;
}

/** 球体辅助 */
export function sphere(parent, material, cfg = {}) {
  const r = cfg.radius ?? 1;
  const geo = new THREE.SphereGeometry(r, cfg.widthSegments ?? 24, cfg.heightSegments ?? 16);
  return mesh(parent, geo, material, cfg);
}

/** 立方体辅助 */
export function box(parent, material, w, h, d, cfg = {}) {
  const geo = new THREE.BoxGeometry(w, h, d);
  return mesh(parent, geo, material, cfg);
}

/** 圆柱辅助 */
export function cylinder(parent, material, radiusTop, radiusBottom, height, cfg = {}) {
  const geo = new THREE.CylinderGeometry(radiusTop, radiusBottom, height, cfg.radialSegments ?? 24);
  return mesh(parent, geo, material, cfg);
}

/** 锥体辅助 */
export function cone(parent, material, radius, height, cfg = {}) {
  const geo = new THREE.ConeGeometry(radius, height, cfg.radialSegments ?? 24);
  return mesh(parent, geo, material, cfg);
}

/**
 * 计算对象包围球并返回使相机恰好框住它的参数。
 * @param {THREE.Object3D} obj
 * @param {number} fov 垂直视场角(度)
 */
export function fitCamera(obj, fov = 40) {
  const box = new THREE.Box3().setFromObject(obj);
  const center = box.getCenter(new THREE.Vector3());
  const size = box.getSize(new THREE.Vector3());
  const maxDim = Math.max(size.x, size.y, size.z);
  const dist = maxDim / (2 * Math.tan((fov * Math.PI) / 360));
  return { center, size, distance: dist * 1.35 };
}

/** 统计三角面数 */
export function triangleCount(obj) {
  let count = 0;
  obj.traverse((child) => {
    if (child.isMesh) count += child.geometry.index ? child.geometry.index.count / 3 : child.geometry.attributes.position.count / 3;
  });
  return count;
}
