// Hàm dựng khối dùng chung cho cửa hàng và nhân vật.
import * as THREE from '../lib/three.module.js';

const materials = new Map();
export function mat(color, extra) {
  const key = color + JSON.stringify(extra || {});
  if (!materials.has(key)) {
    // Màu khai báo theo sRGB, đổi sang tuyến tính để không bị bạc màu khi xuất hình.
    const c = new THREE.Color(color).convertSRGBToLinear();
    materials.set(key, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...extra }));
  }
  return materials.get(key);
}

export function add(parent, geometry, material, x, y, z) {
  const m = new THREE.Mesh(geometry, material);
  m.position.set(x, y, z);
  m.castShadow = !material.transparent;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}
export const box = (p, w, h, d, color, x, y, z, extra) =>
  add(p, new THREE.BoxGeometry(w, h, d), mat(color, extra), x, y, z);
export const cyl = (p, rTop, rBottom, h, color, x, y, z) =>
  add(p, new THREE.CylinderGeometry(rTop, rBottom, h, 14), mat(color), x, y, z);
export const ball = (p, r, color, x, y, z, sx = 1, sy = 1, sz = 1) => {
  const m = add(p, new THREE.SphereGeometry(r, 12, 10), mat(color), x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
};
