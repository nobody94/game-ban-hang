// Quang cảnh ngoài tiệm: vỉa hè, đường phố, nhà cửa, cây cối, người đi bộ và xe cộ. Chỉ để ngắm.
import * as THREE from '../lib/three.module.js';
import { mat, box, cyl, ball } from './kit.js';
import { buildPerson, PEOPLE } from './people.js';
import { sedan, taxi, pickup, van, truck, motorbike, bicycle, headGlow, tailGlow } from './vehicles.js';

const END = 24; // người và xe đi quá mốc này thì vòng lại đầu kia
const LOOKS = ['baCu', 'ongCu', 'beNa', 'beBin', 'vanPhong', 'chiHoa', 'coChin'];

// Đèn đường, cửa sổ nhà và đèn xe: ban ngày tắt, trời tối thì sáng dần
const glow = (color, light) => mat(color, { emissive: light, emissiveIntensity: 0 });
const bulbGlow = glow('#ffe9a8', 0xffd060);
const windowGlow = glow('#7fb0c4', 0xffb84a);
// Ánh đèn đường: một vệt sáng hắt xuống đất và một quầng quanh bóng, đậm dần theo trời tối
function fade(inner) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const gradient = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  gradient.addColorStop(0, `rgba(255, 214, 130, ${inner})`);
  gradient.addColorStop(0.5, `rgba(255, 196, 100, ${inner * 0.45})`);
  gradient.addColorStop(1, 'rgba(255, 180, 80, 0)');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 128, 128);
  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  return { map, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending };
}
const poolLight = new THREE.MeshBasicMaterial(fade(0.75));
const haloLight = new THREE.SpriteMaterial(fade(0.9));
const poolShape = new THREE.PlaneGeometry(4.2, 4.2).rotateX(-Math.PI / 2);

export function setStreetNight(night) {
  poolLight.opacity = haloLight.opacity = night;
  for (const material of [bulbGlow, windowGlow, headGlow, tailGlow]) material.emissiveIntensity = night;
}

function part(parent, x = 0, z = 0, turn = 0) {
  const g = new THREE.Group();
  g.position.set(x, 0, z);
  g.rotation.y = turn;
  parent.add(g);
  return g;
}

function tree(p, x, z, size = 1) {
  const g = part(p, x, z);
  cyl(g, 0.12, 0.17, 1.1, '#7a5636', 0, 0.3, 0);
  ball(g, 0.68, '#4f7f3c', 0, 1.15, 0);
  ball(g, 0.45, '#639647', 0.34, 1.55, 0.1);
  g.scale.setScalar(size);
}

function bush(p, x, z) {
  ball(p, 0.32, '#568540', x, -0.08, z, 1.3, 0.9, 1);
}

// Nhà ống mái ngói, cửa quay theo hướng turn
function house(p, x, z, turn, wall, roof, height = 2.6) {
  const g = part(p, x, z, turn);
  box(g, 2.8, height, 2.2, wall, 0, height / 2 - 0.3, 0);
  box(g, 3.1, 0.25, 2.6, roof, 0, height - 0.18, 0);
  box(g, 2.3, 0.3, 1.7, roof, 0, height + 0.08, 0);
  box(g, 0.7, 1.3, 0.05, '#6b4a30', -0.6, 0.35, 1.12);
  for (const [wx, wy] of [[0.6, 0.75], [-0.6, 1.75], [0.6, 1.75]]) {
    if (wy > height - 0.7) continue;
    box(g, 0.75, 0.6, 0.05, '#f4efe2', wx, wy, 1.11);
    box(g, 0.62, 0.48, 0.05, '#7fb0c4', wx, wy, 1.13).material = windowGlow;
  }
  // Cửa sổ sau, vì nhiều nhà quay lưng về phía người xem
  for (const wx of [-0.6, 0.6]) box(g, 0.62, 0.48, 0.05, '#7fb0c4', wx, height - 1, -1.13).material = windowGlow;
}

const WALLS = ['#efc9a0', '#cfe0d2', '#f3e2b0', '#d9dbe8', '#f2cfc4', '#dcead0'];
const ROOFS = ['#a9573a', '#8a4b3a', '#5f7187'];
// Một dãy nhà thẳng hàng, màu và độ cao xen kẽ
function row(p, xs, z, turn, heights = [2.6, 2.2, 2.4, 2]) {
  xs.forEach((x, i) => house(p, x, z, turn, WALLS[i % WALLS.length], ROOFS[i % ROOFS.length], heights[i % heights.length]));
}
const line = (from, to, step) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);

function bench(p, x, z, turn = 0) {
  const g = part(p, x, z, turn);
  for (const lx of [-0.5, 0.5]) box(g, 0.1, 0.35, 0.35, '#48505a', lx, -0.12, 0);
  box(g, 1.3, 0.08, 0.42, '#a5754a', 0, 0.07, 0);
  box(g, 1.3, 0.3, 0.07, '#a5754a', 0, 0.35, -0.2);
}

// Công viên: bãi cỏ, lối đi, hồ nước, ghế đá và cây
function park(p) {
  const flat = (w, d, color, x, y, z) => { box(p, w, 0.06, d, color, x, y, z).castShadow = false; };
  flat(18, 12.5, '#9dbd73', -18.4, -0.34, -6);
  flat(18, 1.1, '#dccfae', -18.4, -0.3, -5);
  flat(1.1, 12.5, '#dccfae', -15, -0.29, -6);
  cyl(p, 2.2, 2.2, 0.08, '#dccfae', -20, -0.31, -8.5);
  cyl(p, 1.9, 1.9, 0.1, '#6fb3cf', -20, -0.29, -8.5);
  for (const [x, z] of [[-11.5, -3.8], [-18, -3.8], [-23, -6.2]]) bench(p, x, z, z < -5 ? 0 : Math.PI);
  for (const [x, z, size] of [[-10.5, -1, 1], [-13, -8, 1.2], [-11, -10.5, 0.9], [-13.2, -1.5, 0.8], [-17, -1.2, 1.1],
    [-21.5, -2, 0.9], [-25, -3.5, 1.2], [-17.2, -11, 1], [-23.5, -11.2, 1.1], [-25.5, -8, 0.9], [-12.6, -6.8, 0.7]]) tree(p, x, z, size);
  for (const [x, z] of [[-16.2, -6.3], [-23, -3], [-17.5, -8], [-11.2, -6.2]]) bush(p, x, z);
}

function lampPost(p, x, z) {
  cyl(p, 0.06, 0.09, 2.4, '#48505a', x, 0.9, z);
  // Tay đèn chĩa ra lòng đường (đường nằm quanh z = 8.65)
  const out = z < 8.65 ? 1 : -1;
  box(p, 0.16, 0.1, 0.6, '#48505a', x, 2.1, z + out * 0.25);
  ball(p, 0.12, '#ffe9a8', x, 2.0, z + out * 0.5).material = bulbGlow;
  const pool = new THREE.Mesh(poolShape, poolLight);
  pool.position.set(x, -0.24, z + out * 0.5); // ngay trên mặt vỉa hè và vạch qua đường
  const halo = new THREE.Sprite(haloLight);
  halo.position.set(x, 2.0, z + out * 0.5);
  halo.scale.setScalar(1.3);
  p.add(pool, halo);
}

export function buildStreet(scene) {
  const street = part(scene);
  // Nền đất, vỉa hè trước tiệm, lòng đường và vỉa hè bên kia
  const slab = (w, d, color, x, y, z) => { box(street, w, 0.1, d, color, x, y, z).castShadow = false; };
  slab(180, 180, '#8faa68', 0, -0.4, 0);
  slab(60, 1.5, '#d8cdb8', 0, -0.34, 5.95);
  slab(60, 0.2, '#f1ead8', 0, -0.31, 6.8);
  slab(60, 3.6, '#5c5f66', 0, -0.36, 8.65);
  slab(60, 0.2, '#f1ead8', 0, -0.31, 10.5);
  slab(60, 1.4, '#d8cdb8', 0, -0.34, 11.3);
  for (let x = -29; x < 30; x += 1.9) slab(0.9, 0.12, '#f3e6a8', x, -0.3, 8.65);
  for (let i = 0; i < 5; i++) slab(1.4, 0.28, '#eeeae0', -3.4, -0.3, 7.15 + i * 0.74); // vạch qua đường

  // Nhà dọc hai bên đường, quay mặt ra đường. Chừa chỗ cho tiệm, kể cả khi đã mở rộng.
  row(street, [...line(-24, -10, 3.5), ...line(15.5, 26, 3.5)], 3.4, 0);
  // Dãy bên kia đường thấp và lùi ra để không che xe, che người
  row(street, line(-26.5, 27, 3.5), 14.6, Math.PI, [1.8, 1.6, 2]);
  // Phía sau: công viên bên trái, nhà và cây ở sau tiệm và bên phải
  park(street);
  row(street, line(-6, 10, 4), -11.5, 0);
  row(street, line(15.5, 26, 3.5), -3.4, 0);
  row(street, line(15.5, 26, 3.5), -10, 0);
  row(street, line(-24, 25, 4.1), -17.5, 0);
  row(street, line(-23, 24, 5.2), 20, Math.PI, [2, 1.7]);
  for (const [x, z, size] of [[-7.6, -7.6, 1.1], [-7.4, -0.4, 0.8], [-2, -8, 0.9], [2.4, -8.2, 1], [7.6, -7.6, 0.8],
    [12.6, -8, 1.1], [13.2, -11.5, 0.9], [13.6, -3, 1.1], [13.8, 1.5, 0.9], [-8, 3.8, 1]]) tree(street, x, z, size);
  for (const x of line(-24, 25, 4.6)) tree(street, x, -14.4, 0.9);
  for (const x of line(-25, 25, 3.7)) tree(street, x, 17.2, 0.8);
  for (const x of line(-23, 23, 4.3)) bush(street, x, 12.4);
  for (const [x, z] of [[-6.6, 6.75], [6.4, 6.75], [-8.6, 10.55], [-18, 6.75], [17, 6.75], [12, 10.55], [-22, 10.55]]) lampPost(street, x, z);

  // Đi tới đi lui: speed âm là đi về bên trái
  const movers = [];
  const move = (node, x, z, speed, walking) => {
    node.position.set(x, node.position.y, z);
    node.rotation.y = walking ? Math.sign(speed) * (Math.PI / 2) : speed < 0 ? Math.PI : 0;
    movers.push({ node, speed, walking, phase: Math.random() * 6 });
  };
  // Mỗi lối đi một tốc độ chung nên không ai đuổi kịp mà đi xuyên qua người trước.
  // Đi ngược chiều thì đi hai hàng riêng.
  const people = [[6.4, 0.9, [-14, 10]], [5.55, -0.8, [3, -21]], [11.75, 0.75, [9]], [10.95, -0.85, [-6]]];
  people.flatMap(([z, speed, xs]) => xs.map((x) => [x, z, speed])).forEach(([x, z, speed], i) => {
    const person = buildPerson(PEOPLE[LOOKS[(i * 3) % LOOKS.length]]);
    person.position.y = -0.29;
    street.add(person);
    move(person, x, z, speed, true);
  });
  // Làn gần tiệm chạy sang phải, làn xa chạy ngược lại. Xe cùng làn chạy đều nhau, cách nhau 12.
  for (const [z, speed, lane] of [
    [7.65, 2.6, [[motorbike, '#d8463a', -20, 'vanPhong'], [sedan, '#3f86d6', -8], [bicycle, '#2e9b73', 4, 'chu2'], [pickup, '#3fa45c', 16]]],
    [9.6, -2.8, [[truck, '#3fa45c', -14], [motorbike, '#7a5bc0', -2, 'chu4'], [taxi, '#f2b92e', 10], [van, '#e4573d', 22]]],
  ]) {
    for (const [build, color, x, driver] of lane) {
      const vehicle = part(street);
      build(vehicle, color, driver);
      move(vehicle, x, z, speed, false);
    }
  }

  return (dt) => {
    for (const m of movers) {
      const { node, speed } = m;
      node.position.x += speed * dt;
      // Bánh xe đạp lăn theo quãng đường đi được (bán kính cả lốp chừng 0.38)
      for (const wheel of node.userData.wheels ?? []) wheel.rotation.z -= (Math.abs(speed) * dt) / 0.38;
      if (node.position.x > END) node.position.x -= END * 2;
      if (node.position.x < -END) node.position.x += END * 2;
      if (m.walking) {
        m.phase += dt * 9;
        node.position.y = -0.29 + Math.abs(Math.sin(m.phase)) * 0.05;
      }
    }
  };
}
