// Xe cộ kiểu đồ chơi: thân bo tròn, bánh to. Đầu xe quay về +x, mặt đường ở y = ROAD.
import * as THREE from '../lib/three.module.js';
import { mat, add, box } from './kit.js';
import { buildPerson, PEOPLE } from './people.js';

const ROAD = -0.31;
const DARK = '#3b3e48';
const GLASS = '#bfe3f2';
const WHITE = '#f4f1ea';

// Đèn xe: ban ngày tắt, trời tối thì sáng dần (street.js chỉnh độ sáng)
export const headGlow = mat('#fff1b8', { emissive: 0xffe9a0, emissiveIntensity: 0 });
export const tailGlow = mat('#d8463a', { emissive: 0xff2a1a, emissiveIntensity: 0 });

// Khối có mặt bên vẽ theo đường viền (x, y), dày `width` theo z, các cạnh bo tròn
function solid(g, shape, width, color, bevel = 0.08, z = 0) {
  const depth = width - bevel * 2;
  const geometry = new THREE.ExtrudeGeometry(shape, {
    depth, curveSegments: 8, bevelThickness: bevel, bevelSize: bevel, bevelOffset: -bevel, bevelSegments: 2,
  });
  geometry.translate(0, 0, -depth / 2);
  return add(g, geometry, mat(color), 0, 0, z);
}
const outline = (points) => new THREE.Shape(points.map(([x, y]) => new THREE.Vector2(x, y)));
const prism = (g, points, width, color, bevel, z) => solid(g, outline(points), width, color, bevel, z);
const block = (g, x0, x1, y0, y1, width, color, bevel, z) =>
  prism(g, [[x0, y0], [x1, y0], [x1, y1], [x0, y1]], width, color, bevel, z);

// Thanh tròn nối hai điểm (x, y): khung xe đạp, phuộc xe máy
function bar(g, [x0, y0], [x1, y1], r, color, z = 0) {
  const length = Math.hypot(x1 - x0, y1 - y0);
  const m = add(g, new THREE.CylinderGeometry(r, r, length, 8), mat(color), (x0 + x1) / 2, (y0 + y1) / 2, z);
  m.rotation.z = Math.atan2(y1 - y0, x1 - x0) - Math.PI / 2;
}

function disc(g, r, width, color, x, y, z) {
  add(g, new THREE.CylinderGeometry(r, r, width, 24), mat(color), x, y, z).rotation.x = Math.PI / 2;
}
function wheel(g, x, z, r, width) {
  disc(g, r, width, '#2a2a31', x, ROAD + r, z);
  disc(g, r * 0.55, width + 0.03, '#d5d8de', x, ROAD + r, z);
  disc(g, r * 0.18, width + 0.06, '#8d919c', x, ROAD + r, z);
}

// Gầm xe khoét hai vòm bánh ở x = ±axle
function chassis(g, { half, axle, arch, hub, top, color }) {
  const bottom = -0.08;
  const s = new THREE.Shape();
  s.moveTo(-half, bottom);
  for (const x of [-axle, axle]) {
    s.lineTo(x - arch, bottom);
    s.lineTo(x - arch, hub);
    s.absarc(x, hub, arch, Math.PI, 0, true);
    s.lineTo(x + arch, bottom);
  }
  s.lineTo(half, bottom);
  s.lineTo(half + 0.04, top - 0.2);
  s.lineTo(half - 0.12, top - 0.04);
  s.lineTo(axle - 0.15, top);
  s.lineTo(-half + 0.1, top);
  s.lineTo(-half - 0.04, top - 0.18);
  solid(g, s, 1.38, color, 0.1);
}

// Kính nghiêng nằm trên cạnh (a → b) của ca bin; out = 1 là kính trước, -1 là kính sau
function slopedGlass(g, a, b, out, width) {
  const dx = b[0] - a[0], dy = b[1] - a[1], length = Math.hypot(dx, dy);
  const nx = (out * Math.abs(dy)) / length, ny = Math.abs(dx) / length;
  const pane = box(g, length * 0.68, 0.04, width, GLASS, (a[0] + b[0]) / 2 + nx * 0.005, (a[1] + b[1]) / 2 + ny * 0.005, 0);
  pane.rotation.z = Math.atan(dy / dx);
}

// Ca bin: rearFoot → rearRoof → frontRoof → frontFoot, kèm kính trước sau và cửa sổ hông
function cabin(g, color, corners, windows) {
  const [rearFoot, rearRoof, frontRoof, frontFoot] = corners;
  prism(g, corners, 1.26, color, 0.1);
  slopedGlass(g, frontFoot, frontRoof, 1, 1.0);
  slopedGlass(g, rearFoot, rearRoof, -1, 0.96);
  for (const points of windows) for (const z of [-0.625, 0.625]) prism(g, points, 0.04, GLASS, 0.012, z);
}

// Đèn, cản và gương, xe nào cũng có
function trim(g, half, mirrorX) {
  for (const end of [-1, 1]) block(g, end * half - 0.08, end * half + 0.1, -0.1, 0.1, 1.44, DARK, 0.05);
  for (const z of [-0.43, 0.43]) {
    box(g, 0.08, 0.15, 0.26, WHITE, half + 0.02, 0.29, z).material = headGlow;
    box(g, 0.08, 0.14, 0.22, '#d8463a', -half - 0.02, 0.31, z).material = tailGlow;
  }
  box(g, 0.06, 0.13, 0.4, DARK, half + 0.02, 0.28, 0);
  for (const z of [-0.74, 0.74]) block(g, mirrorX - 0.07, mirrorX + 0.07, 0.62, 0.76, 0.12, DARK, 0.03, z);
}

function carBase(g, color) {
  chassis(g, { half: 1.45, axle: 0.9, arch: 0.42, hub: 0.05, top: 0.62, color });
  for (const x of [-0.9, 0.9]) for (const z of [-0.64, 0.64]) wheel(g, x, z, 0.36, 0.28);
}

export function sedan(g, color) {
  carBase(g, color);
  cabin(g, color, [[-0.95, 0.56], [-0.62, 1.2], [0.28, 1.2], [0.76, 0.56]], [
    [[-0.74, 0.69], [-0.55, 1.07], [-0.14, 1.07], [-0.14, 0.69]],
    [[-0.02, 0.69], [-0.02, 1.07], [0.25, 1.07], [0.54, 0.69]],
  ]);
  trim(g, 1.45, 0.72);
}

export function taxi(g, color) {
  sedan(g, color);
  block(g, -0.38, 0.06, 1.18, 1.36, 0.6, WHITE, 0.05);
  for (const z of [-0.685, 0.685]) box(g, 1.0, 0.1, 0.03, DARK, 0, 0.42, z);
}

export function pickup(g, color) {
  carBase(g, color);
  cabin(g, color, [[-0.3, 0.56], [-0.22, 1.24], [0.46, 1.24], [0.88, 0.56]], [
    [[-0.14, 0.7], [-0.09, 1.1], [0.42, 1.1], [0.66, 0.7]],
  ]);
  // Thùng sau hở
  for (const z of [-0.61, 0.61]) block(g, -1.42, -0.28, 0.56, 0.9, 0.14, color, 0.05, z);
  block(g, -1.46, -1.3, 0.56, 0.9, 1.34, color, 0.05);
  box(g, 1.1, 0.04, 1.1, DARK, -0.8, 0.64, 0);
  trim(g, 1.45, 0.84);
}

export function van(g, color) {
  carBase(g, color);
  cabin(g, color, [[-1.44, 0.56], [-1.38, 1.42], [0.5, 1.42], [0.98, 0.56]], [
    [[0.02, 0.76], [0.02, 1.26], [0.46, 1.26], [0.74, 0.76]],
    [[-0.66, 0.76], [-0.66, 1.26], [-0.12, 1.26], [-0.12, 0.76]],
  ]);
  trim(g, 1.45, 0.94);
}

export function truck(g, color) {
  chassis(g, { half: 1.75, axle: 1.15, arch: 0.46, hub: 0.09, top: 0.5, color: DARK });
  for (const x of [-1.15, 1.15]) for (const z of [-0.66, 0.66]) wheel(g, x, z, 0.4, 0.3);
  // Ca bin trắng phía trước, thùng hàng màu phía sau
  prism(g, [[0.66, 0.45], [0.66, 1.62], [1.4, 1.62], [1.8, 1.05], [1.82, 0.45]], 1.36, WHITE, 0.12);
  slopedGlass(g, [1.8, 1.05], [1.4, 1.62], 1, 1.1);
  for (const z of [-0.675, 0.675]) prism(g, [[0.84, 1.0], [0.84, 1.46], [1.34, 1.46], [1.62, 1.0]], 0.04, GLASS, 0.012, z);
  block(g, -1.82, 0.54, 0.48, 1.92, 1.46, color, 0.12);
  trim(g, 1.78, 1.68);
}

// Người lái dùng chung mẫu với người đi bộ nên đủ mắt mũi và cùng cỡ, ngồi tay vịn ghi đông
function rider(g, look, x, y, helmet) {
  const person = buildPerson({ ...PEOPLE[look], apron: null, skirt: false, prop: null, hat: 'helmet', hatColor: helmet }, true);
  person.position.set(x, y, 0);
  person.rotation.y = Math.PI / 2;
  g.add(person);
}

export function motorbike(g, color, look) {
  wheel(g, -0.64, 0, 0.35, 0.22);
  wheel(g, 0.74, 0, 0.35, 0.22);
  prism(g, [[-0.96, 0.22], [-0.86, 0.42], [0.02, 0.42], [0.08, -0.1], [-0.3, -0.12]], 0.4, color, 0.1); // yếm sau
  block(g, -0.76, 0.02, 0.37, 0.48, 0.3, DARK, 0.04); // yên
  block(g, -0.1, 0.5, -0.18, -0.08, 0.38, DARK, 0.03); // sàn để chân
  prism(g, [[0.42, -0.18], [0.62, -0.14], [0.44, 0.66], [0.26, 0.66]], 0.44, color, 0.08); // mặt nạ trước
  prism(g, [[0.5, 0.36], [0.68, 0.48], [0.94, 0.44], [1.06, 0.24], [0.9, 0.32], [0.68, 0.36]], 0.3, color, 0.05); // chắn bùn
  for (const z of [-0.14, 0.14]) bar(g, [0.74, 0.04], [0.42, 0.6], 0.04, '#9a9ea8', z);
  box(g, 0.08, 0.08, 0.66, DARK, 0.27, 0.71, 0); // ghi đông
  box(g, 0.14, 0.15, 0.2, WHITE, 0.4, 0.68, 0).material = headGlow;
  box(g, 0.08, 0.1, 0.18, '#d8463a', -0.97, 0.28, 0).material = tailGlow;
  rider(g, look, -0.2, -0.12, color);
}

export function bicycle(g, color, look) {
  const hub = ROAD + 0.38;
  // Vành và nan hoa gom thành một cụm để quay được quanh trục
  g.userData.wheels = [-0.66, 0.66].map((x) => {
    const wheel = new THREE.Group();
    wheel.position.set(x, hub, 0);
    add(wheel, new THREE.TorusGeometry(0.34, 0.045, 8, 28), mat('#2a2a31'), 0, 0, 0);
    for (const turn of [0, Math.PI / 3, -Math.PI / 3]) box(wheel, 0.64, 0.018, 0.018, '#c9ccd1', 0, 0, 0).rotation.z = turn;
    g.add(wheel);
    return wheel;
  });
  const crank = [0.1, -0.06], seat = [-0.24, 0.27], head = [0.36, 0.38];
  for (const [a, b] of [[[-0.66, hub], crank], [[-0.66, hub], seat], [crank, seat], [crank, head], [seat, head],
    [[0.66, hub], [0.3, 0.57]]]) bar(g, a, b, 0.035, color);
  block(g, -0.4, -0.06, 0.25, 0.31, 0.16, DARK, 0.02); // yên
  box(g, 0.07, 0.07, 0.62, DARK, 0.28, 0.58, 0); // ghi đông
  box(g, 0.1, 0.06, 0.5, DARK, 0.2, -0.17, 0); // bàn đạp
  rider(g, look, -0.2, -0.25, '#f1c24a');
}
