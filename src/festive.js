// Trang trí ngày lễ, Tết. Mọi thứ treo sát hai bức tường hoặc đặt ở góc, không lơ lửng giữa trời.
import * as THREE from '../lib/three.module.js';
import { mat, add, box, cyl, ball } from './kit.js';

const BACK = -4.93; // mặt tường sau (z)
const LEFT = -5.92; // mặt tường trái (x)
const flat = { side: THREE.DoubleSide };

// Băng rôn chữ trên tường
function panel(text, w, h, bg, fg) {
  const c = document.createElement('canvas');
  c.width = Math.round(w * 200);
  c.height = Math.round(h * 200);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 6;
  ctx.strokeRect(9, 9, c.width - 18, c.height - 18);
  ctx.fillStyle = fg;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = `700 ${c.height * 0.5}px system-ui, "Segoe UI", sans-serif`;
  ctx.fillText(text, c.width / 2, c.height / 2, c.width - 30);
  const texture = new THREE.CanvasTexture(c);
  texture.encoding = THREE.sRGBEncoding;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
}

function place(parent, mesh, x, y, z, turn = 0) {
  mesh.position.set(x, y, z);
  mesh.rotation.y = turn;
  parent.add(mesh);
}

// Hình phẳng vẽ theo danh sách đỉnh: cờ đuôi nheo, ngôi sao
function shape(parent, points, color, x, y, z, turn = 0) {
  const s = new THREE.Shape(points.map(([px, py]) => new THREE.Vector2(px, py)));
  const mesh = add(parent, new THREE.ShapeGeometry(s), mat(color, flat), x, y, z);
  mesh.rotation.y = turn;
  mesh.castShadow = false;
  return mesh;
}

// Dây cờ chạy dọc mép trên hai bức tường, hơi võng giữa các móc
function bunting(g, right, colors) {
  const flag = [[-0.15, 0], [0.15, 0], [0, -0.3]];
  const sag = (i) => 4.24 - Math.sin(((i % 6) / 6) * Math.PI) * 0.12;
  for (let i = 0, x = -5.7; x < right; i++, x += 0.4) shape(g, flag, colors[i % colors.length], x, sag(i), BACK);
  for (let i = 0, z = -4.7; z < 4.9; i++, z += 0.4) shape(g, flag, colors[i % colors.length], LEFT, sag(i), z, Math.PI / 2);
}

// Cây hoa ngày Tết: mai vàng hoặc đào hồng
function blossom(p, x, z, color) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  p.add(g);
  cyl(g, 0.34, 0.26, 0.45, '#8a3a2a', 0, 0.23, 0);
  box(g, 0.3, 0.14, 0.02, '#f2c14e', 0, 0.25, 0.31);
  cyl(g, 0.05, 0.09, 1.4, '#6a4a30', 0, 1.1, 0);
  for (const [i, [bx, by, bz]] of [[0, 2, 0], [-0.4, 1.65, 0.15], [0.42, 1.72, -0.1], [0.15, 1.35, 0.3], [-0.2, 1.95, -0.25], [-0.3, 1.2, -0.15], [0.35, 1.15, 0.05]].entries()) {
    const branch = cyl(g, 0.02, 0.03, Math.hypot(bx, bz, 0.3), '#6a4a30', bx / 2, by - 0.15, bz / 2);
    branch.rotation.z = -Math.atan2(bx, 0.3);
    branch.rotation.x = Math.atan2(bz, 0.3);
    for (const [dx, dy, dz] of [[0, 0, 0], [0.15, 0.09, 0.07], [-0.13, 0.11, -0.05], [0.05, -0.11, 0.14], [-0.08, -0.05, -0.12]]) {
      ball(g, i % 2 ? 0.085 : 0.1, color, bx + dx, by + dy, bz + dz);
    }
    // Bao lì xì treo trên cành
    if (i % 3 === 1) box(g, 0.12, 0.18, 0.02, '#d8322a', bx, by - 0.22, bz + 0.16);
  }
}

// Bánh chưng xếp chồng và cặp dưa hấu
function tetTable(p, x, z) {
  for (const [dx, y] of [[-0.2, 0.09], [0.2, 0.09], [0, 0.27]]) {
    box(p, 0.36, 0.17, 0.36, '#4f7a3a', x + dx, y, z);
    box(p, 0.37, 0.175, 0.04, '#e8d59a', x + dx, y, z);
    box(p, 0.04, 0.175, 0.37, '#e8d59a', x + dx, y, z);
  }
  for (const dx of [0.65, 1.1]) {
    ball(p, 0.23, '#2f6b35', x + dx, 0.22, z, 1, 0.95, 1);
    box(p, 0.14, 0.14, 0.02, '#d8322a', x + dx, 0.25, z + 0.23);
  }
}

// kind: 'le' | 'tet'. level: số lần tiệm đã mở rộng.
export function buildDecor(kind, level) {
  const g = new THREE.Group();
  const right = 5.9 + level * 3; // mép phải tường sau
  const corner = 5.4 + level * 3; // góc trước bên phải
  const banner = (text) => place(g, panel(text, 2.9, 0.62, '#c0271d', '#ffd95a'), LEFT, 2.95, 1.7, Math.PI / 2);

  if (kind === 'tet') {
    bunting(g, right, ['#d8322a', '#f2c14e']);
    banner('CHÚC MỪNG NĂM MỚI');
    blossom(g, -5.2, 4.75, '#ffd028');
    blossom(g, corner, 4.6, '#f58ab0');
    tetTable(g, -4.4, 4.75);
  } else {
    bunting(g, right, ['#da251d', '#ffdd00']);
  }
  return g;
}
