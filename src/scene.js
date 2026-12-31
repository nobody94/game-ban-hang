// Cảnh cửa hàng: phòng nhìn chéo từ trên xuống, mọi đồ vật dựng bằng khối cơ bản.
import * as THREE from '../lib/three.module.js';
import { mat, add, box, cyl, ball } from './kit.js';
import { buildPerson, PEOPLE } from './people.js';
import { THEMES } from './themes.js';
import { findPath } from './path.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
camera.position.set(20, 17, 20);
camera.lookAt(0, 1.2, 0);

scene.add(new THREE.HemisphereLight(0xfff1da, 0x5a4634, 0.62));
const sun = new THREE.DirectionalLight(0xffe2b0, 0.75);
sun.position.set(7, 13, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -11, right: 11, top: 11, bottom: -11 });
sun.shadow.bias = -0.0005;
sun.shadow.radius = 4;
scene.add(sun);
const lamp = new THREE.PointLight(0xffc877, 0.35, 12);
lamp.position.set(0, 4, -1);
scene.add(lamp);

const glass = { transparent: true, opacity: 0.18, roughness: 0.1 };

function group(x, y, z, rotY = 0, parent = scene) {
  const g = new THREE.Group();
  g.position.set(x, y, z);
  g.rotation.y = rotY;
  parent.add(g);
  return g;
}

// ---- Hàng hóa: mỗi hàm đặt một món lên mặt phẳng tại (x, y, z) ----
const goods = {
  chai: (color) => (p, x, y, z) => {
    cyl(p, 0.09, 0.09, 0.32, color, x, y + 0.16, z);
    cyl(p, 0.035, 0.07, 0.1, color, x, y + 0.37, z);
    cyl(p, 0.04, 0.04, 0.05, '#f4f1ea', x, y + 0.445, z);
  },
  hop: (color, w = 0.2, h = 0.3, d = 0.18) => (p, x, y, z) => {
    box(p, w, h, d, color, x, y + h / 2, z);
    box(p, w * 0.7, h * 0.3, 0.01, '#fff6e0', x, y + h * 0.55, z + d / 2 + 0.006);
  },
  goi: (color) => (p, x, y, z) => ball(p, 0.13, color, x, y + 0.13, z, 1, 1.15, 0.6),
  bao: (color) => (p, x, y, z) => {
    box(p, 0.36, 0.34, 0.3, color, x, y + 0.17, z);
    box(p, 0.3, 0.07, 0.14, color, x, y + 0.37, z);
    box(p, 0.22, 0.12, 0.01, '#c0392b', x, y + 0.18, z + 0.156);
  },
  cuon: (color) => (p, x, y, z) => {
    cyl(p, 0.12, 0.12, 0.2, color, x, y + 0.1, z);
    cyl(p, 0.035, 0.035, 0.205, '#b08d5f', x, y + 0.1, z);
  },
};

const displays = {};
function slot(key, parent) {
  const g = group(0, 0, 0, 0, parent);
  (displays[key] ??= []).push(g);
  return g;
}

function row(parent, draw, count, x0, x1, y, z) {
  for (let i = 0; i < count; i++) draw(parent, x0 + ((x1 - x0) * i) / (count - 1), y, z);
}

// ---- Đồ nội thất (mặt trước hướng về +z của chính nó) ----
function shelf(g, width, levels, keys) {
  const wood = '#cbb592';
  box(g, width, 1.9, 0.06, '#8d7a5c', 0, 0.95, -0.36);
  for (const sx of [-width / 2, width / 2]) box(g, 0.08, 1.95, 0.8, '#6f7a5a', sx, 0.975, 0);
  levels.forEach((draws, i) => {
    const y = 0.14 + i * 0.6;
    box(g, width, 0.07, 0.78, wood, 0, y, 0);
    box(g, width, 0.09, 0.03, '#4f6b45', 0, y, 0.4);
    const part = (width - 0.16) / draws.length;
    draws.forEach((draw, j) => {
      const left = -width / 2 + 0.08 + j * part;
      for (const z of [-0.14, 0.18]) {
        for (let k = 0; k < 3; k++) draw(slot(keys[i][j], g), left + 0.18 + ((part - 0.36) * k) / 2, y + 0.035, z);
      }
    });
  });
}

function cooler(g) {
  const frame = '#4f6b45';
  box(g, 1.7, 2.7, 0.1, '#e9efe9', 0, 1.35, -0.42);
  for (const sx of [-0.85, 0.85]) box(g, 0.1, 2.7, 0.9, frame, sx, 1.35, 0);
  box(g, 1.8, 0.35, 0.95, frame, 0, 2.75, 0);
  box(g, 1.8, 0.3, 0.95, frame, 0, 0.15, 0);
  box(g, 1.4, 0.16, 0.02, '#fdf6d8', 0, 2.75, 0.49, { emissive: 0xffe9a8, emissiveIntensity: 0.5 });
  return [0.32, 0.9, 1.48, 2.06].map((y) => {
    box(g, 1.62, 0.04, 0.8, '#b9c4bd', 0, y, 0);
    return y + 0.02;
  });
}
const coolerDoor = (g) => {
  box(g, 1.62, 2.28, 0.03, '#cfeaf2', 0, 1.44, 0.45, glass);
  box(g, 0.05, 0.9, 0.06, '#d9d9d9', 0.65, 1.45, 0.5);
};

function freezer(g) {
  box(g, 3.2, 0.75, 1.1, '#e8ece9', 0, 0.375, 0);
  box(g, 3.24, 0.14, 1.14, '#4f6b45', 0, 0.55, 0);
  box(g, 3.0, 0.06, 0.9, '#d5e9f0', 0, 0.78, 0);
  box(g, 3.2, 0.25, 0.08, '#e8ece9', 0, 0.87, -0.51);
  for (const sx of [-1.56, 0, 1.56]) box(g, 0.06, 0.25, 1.1, '#cfd6d2', sx, 0.87, 0);
  // Thịt bên trái, cá bên phải
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) {
    const x = -1.3 + i * 0.34, z = -0.2 + j * 0.42;
    const meat = slot('thit', g), fish = slot('ca', g);
    box(meat, 0.28, 0.12, 0.32, '#c8453f', x, 0.87, z);
    box(meat, 0.28, 0.02, 0.07, '#f3d9cf', x, 0.94, z + 0.05);
    const fx = 0.25 + i * 0.35;
    ball(fish, 0.14, '#8fa9b8', fx, 0.87, z, 0.7, 0.45, 1.25);
    const tail = cyl(fish, 0, 0.09, 0.12, '#6f8a9a', fx, 0.87, z - 0.21);
    tail.rotation.x = Math.PI / 2;
    tail.scale.z = 0.35;
  }
  box(g, 3.1, 0.03, 0.9, '#cfeaf2', 0, 1.02, 0.02, glass);
}

function vegStand(g) {
  const wood = '#a8743f';
  for (const sx of [-1.15, 1.15]) for (const sz of [-0.45, 0.45]) box(g, 0.1, 0.6, 0.1, wood, sx, 0.3, sz);
  const top = group(0, 0.68, 0, 0, g);
  top.rotation.x = 0.22;
  box(top, 2.5, 0.08, 1.2, wood, 0, 0, 0);
  for (const sx of [-1.25, -0.42, 0.42, 1.25]) box(top, 0.06, 0.24, 1.2, '#8a5c30', sx, 0.12, 0);
  for (const sz of [-0.6, 0.6]) box(top, 2.5, 0.24, 0.06, '#8a5c30', 0, 0.12, sz);
  for (let i = 0; i < 3; i++) for (let j = 0; j < 4; j++) {
    const z = -0.42 + j * 0.28, dx = i * 0.22 - 0.22;
    const veg = slot('rau', top);
    ball(veg, 0.13, (i + j) % 2 ? '#6fae4a' : '#86c25a', -0.83 + dx, 0.16, z);
    const carrot = cyl(veg, 0.07, 0.01, 0.34, '#e8812c', dx, 0.12, z);
    carrot.rotation.z = Math.PI / 2 - 0.2;
    ball(slot('traiCay', top), 0.11, (i + j) % 3 ? '#d9432f' : '#e9b32f', 0.83 + dx, 0.15, z);
  }
}

function counter(g) {
  box(g, 2.6, 0.95, 0.9, '#5d7048', 0, 0.475, 0);
  for (const x of [-0.82, 0, 0.82]) {
    box(g, 0.66, 0.66, 0.03, '#c9a875', x, 0.48, 0.46);
    box(g, 0.54, 0.54, 0.03, '#6c8154', x, 0.48, 0.475);
  }
  box(g, 2.8, 0.1, 1.05, '#d8b783', 0, 1.0, 0);
  // Máy tính tiền, màn hình quay về phía chủ tiệm
  box(g, 0.62, 0.16, 0.5, '#4a4a4f', 0.55, 1.13, -0.05);
  box(g, 0.08, 0.25, 0.08, '#4a4a4f', 0.55, 1.33, -0.15);
  const screen = group(0.55, 1.55, -0.15, 0, g);
  screen.rotation.x = -0.12;
  box(screen, 0.55, 0.38, 0.05, '#35353a', 0, 0, 0);
  box(screen, 0.47, 0.3, 0.01, '#bfeee0', 0, 0, 0.032, { emissive: 0x7fd8c0, emissiveIntensity: 0.5 });
  for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++)
    box(g, 0.08, 0.03, 0.08, '#e8e4da', 0.38 + i * 0.11, 1.22, 0.04 + j * 0.11);
  goods.hop('#3f7fb5', 0.22, 0.32, 0.14)(g, -0.95, 1.05, 0);
  goods.goi('#e0533d')(g, -0.6, 1.05, 0.1);
}

function basket(g) {
  const red = '#c4372b';
  box(g, 0.7, 0.06, 0.48, red, 0, 0.06, 0);
  for (const z of [-0.25, 0.25]) box(g, 0.76, 0.3, 0.05, red, 0, 0.22, z);
  for (const x of [-0.37, 0.37]) box(g, 0.05, 0.3, 0.52, red, x, 0.22, 0);
  const handle = add(g, new THREE.TorusGeometry(0.3, 0.025, 8, 20, Math.PI), mat('#2f2f33'), 0, 0.36, 0);
  handle.scale.y = 0.8;
}

function carton(g, x, y, z, s, rot) {
  const c = group(x, y, z, rot, g);
  box(c, s, s * 0.65, s * 0.8, '#b7874f', 0, s * 0.325, 0);
  box(c, s * 0.18, 0.012, s * 0.81, '#e0c08a', 0, s * 0.65, 0);
}

function textPanel(text, w, h, bg, fg) {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = Math.round((1024 * h) / w);
  const ctx = c.getContext('2d');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.strokeStyle = fg;
  ctx.lineWidth = 12;
  ctx.strokeRect(18, 18, c.width - 36, c.height - 36);
  ctx.fillStyle = fg;
  ctx.font = `700 ${c.height * 0.5}px system-ui, "Segoe UI", sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, c.width / 2, c.height / 2, c.width - 80);
  const texture = new THREE.CanvasTexture(c);
  texture.encoding = THREE.sRGBEncoding;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: texture }));
}

// ---- Phòng: rộng 12, sâu 10, hai tường phía sau ----
box(scene, 12, 0.3, 10, '#c4945a', 0, -0.15, 0);
for (let i = 1; i < 16; i++) box(scene, 12, 0.004, 0.025, '#a97a45', 0, 0.002, -5 + i * 0.625);
box(scene, 12.3, 4.6, 0.3, '#ecd9ae', -0.15, 2.0, -5.15);
box(scene, 0.3, 4.6, 10, '#e2cb9c', -6.15, 2.0, 0);
box(scene, 12, 0.22, 0.05, '#9a7448', 0, 0.11, -4.98);
box(scene, 0.05, 0.22, 10, '#9a7448', -5.98, 0.11, 0);

// Cửa sổ và bảng hiệu
const win = group(-0.4, 2.35, -4.98);
box(win, 2.0, 1.7, 0.08, '#8b6236', 0, 0, 0);
box(win, 1.8, 1.5, 0.02, '#6f9a86', 0, 0, 0.045);
box(win, 0.08, 1.5, 0.04, '#8b6236', 0, 0, 0.06);
box(win, 1.8, 0.08, 0.04, '#8b6236', 0, 0.1, 0.06);
let sign, shopName;
let signColor = THEMES.la.sign;
export function setShopName(name) {
  if (sign) {
    scene.remove(sign);
    sign.material.map.dispose();
  }
  shopName = name;
  sign = textPanel(name.toUpperCase(), 3.6, 0.6, signColor, '#ffe6a3');
  sign.position.set(-0.4, 3.75, -4.97);
  scene.add(sign);
}
setShopName('Siêu thị mini');

// ---- Bày đồ ----
const freezerGroup = group(-3.7, 0, -4.35);
freezer(freezerGroup);

const coolerA = group(2.55, 0, -4.45);
const coolerB = group(4.45, 0, -4.45);
for (const [g, kind] of [[coolerA, 'sua'], [coolerB, 'nuoc']]) {
  cooler(g).forEach((y, level) => {
    if (kind === 'nuoc') {
      const draw = goods.chai(['#c0392b', '#e8912c', '#3c9d5d', '#c0392b'][level]);
      for (let i = 0; i < 6; i++) draw(slot('nuocNgot', g), -0.64 + i * 0.256, y, 0.12);
    } else if (level < 2) {
      // Hai tầng dưới: khay trứng
      for (const x of [-0.42, 0.42]) {
        box(g, 0.7, 0.07, 0.4, '#b9a184', x, y + 0.035, 0.12);
        for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++)
          ball(slot('trung', g), 0.07, '#f6e3c5', x - 0.24 + i * 0.16, y + 0.13, 0.02 + j * 0.2, 1, 1.3, 1);
      }
    } else {
      const draw = goods.hop(level === 2 ? '#3b7fc4' : '#e06b8b');
      for (let i = 0; i < 6; i++) draw(slot('sua', g), -0.64 + i * 0.256, y, 0.12);
    }
  });
  coolerDoor(g);
}

const food = group(-5.5, 0, -1.6, Math.PI / 2);
shelf(food, 3.4, [
  [goods.bao('#eae3d2'), goods.chai('#8a4a1f')],
  [goods.hop('#d9432f', 0.24, 0.18, 0.22), goods.hop('#f0a03a', 0.24, 0.18, 0.22), goods.hop('#3c8a52', 0.24, 0.18, 0.22)],
  [goods.hop('#7a4b2a', 0.22, 0.2, 0.16), goods.hop('#c98a3a', 0.22, 0.2, 0.16), goods.hop('#7a4b2a', 0.22, 0.2, 0.16)],
], [['gao', 'nuocMam'], ['mi', 'mi', 'mi'], ['banh', 'banh', 'banh']]);

const veg = group(-3.9, 0, 3.7);
vegStand(veg);
for (const [node, area] of [[veg, 'rau'], [freezerGroup, 'dong'], [coolerA, 'mat'], [coolerB, 'mat'], [food, 'ke']]) {
  node.userData.area = area;
}

const counterGroup = group(2.7, 0, 1.2);
counter(counterGroup);

// Quầy thu ngân thứ hai, chỉ hiện sau khi mua
const counter2Group = group(4.5, 0, 3.5);
counter(counter2Group);
counter2Group.visible = false;

const basketGroup = group(-2.15, 0, 4.4, 0.15);
basket(basketGroup);
const stock = group(5.0, 0, 0.3);
stock.visible = false;
carton(stock, 0, 0, 0, 0.9, 0.2);
carton(stock, -0.75, 0, 0.75, 0.7, -0.3);
carton(stock, 0.02, 0.59, 0, 0.6, -0.15);

// ---- Phần mở rộng: sàn và tường nối thêm bên phải ----
const annex = group(0, 0, 0);
box(annex, 3, 0.3, 10, '#c4945a', 7.5, -0.15, 0);
for (let i = 1; i < 16; i++) box(annex, 3, 0.004, 0.025, '#a97a45', 7.5, 0.002, -5 + i * 0.625);
box(annex, 3, 4.6, 0.3, '#ecd9ae', 7.5, 2.0, -5.15);
box(annex, 3, 0.22, 0.05, '#9a7448', 7.5, 0.11, -4.98);

// ---- Kệ mới mua thêm ----
// Kệ mới nằm ngang, xếp thành một hàng dọc mép phải, bắt đầu từ góc tường phía sau.
// Chưa mở rộng thì chỉ có một kệ, đặt ở mép phải của phòng chính. Mở rộng lần hai thì dời ra gian ngoài cùng.
const extraSpots = (level) => (level ? [-4.55, -2.35, -0.15].map((z) => [level > 1 ? 10.75 : 7.75, z]) : [[4.7, -1.8]]);
const EXTRA_LOOKS = {
  dauAn: goods.chai('#e8b62c'), keo: goods.hop('#f2c230', 0.24, 0.28, 0.08),
  bimBim: goods.hop('#e8552f', 0.24, 0.28, 0.08), tra: goods.hop('#3c8a52'), dauGoi: goods.chai('#7b4fb0'),
  suaTam: goods.chai('#2f9c95'), kemDanhRang: goods.hop('#e8e8ee', 0.12, 0.34, 0.1),
  botGiat: goods.bao('#3a78c2'), giayVeSinh: goods.cuon('#f7f5ef'),
};
function buildExtra(keys, [x, z]) {
  const g = group(x, 0, z);
  box(g, 2.4, 1.9, 0.06, '#8d7a5c', 0, 0.95, -0.36);
  for (const sx of [-1.2, 1.2]) box(g, 0.08, 1.95, 0.8, '#6f7a5a', sx, 0.975, 0);
  const items = Object.fromEntries(keys.map((key) => [key, []]));
  for (let level = 0; level < 3; level++) {
    const y = 0.14 + level * 0.6;
    box(g, 2.4, 0.07, 0.78, '#cbb592', 0, y, 0);
    box(g, 2.4, 0.09, 0.03, '#4f6b45', 0, y, 0.4);
    for (const dz of [-0.14, 0.18]) {
      for (let k = 0; k < 6; k++) {
        const item = group(0, 0, 0, 0, g);
        const key = keys[Math.floor((k * keys.length) / 6)];
        EXTRA_LOOKS[key](item, -0.95 + k * 0.38, y + 0.035, dz);
        items[key].push(item);
      }
    }
  }
  return { g, items };
}

// ---- Tông màu ----
// Tách vật liệu riêng cho phòng và đồ đạc để đổi màu mà không đụng tới quần áo nhân vật
const tinted = Object.fromEntries(['main', 'side', 'body', 'panel', 'wallA', 'wallB', 'floor', 'plank']
  .map((role) => [role, mat(THEMES.la[role]).clone()]));
// Đổi vật liệu gốc sang vật liệu theo tông, dùng cho cả đồ dựng sau như kệ mới mua
const applyTint = (root) => root.traverse((node) => {
  const role = Object.keys(tinted).find((r) => node.material === mat(THEMES.la[r]));
  if (role) node.material = tinted[role];
});
applyTint(scene);
export function setTheme(key) {
  const theme = THEMES[key] ?? THEMES.la;
  for (const [role, material] of Object.entries(tinted)) material.color.set(theme[role]).convertSRGBToLinear();
  signColor = theme.sign;
  setShopName(shopName);
  const css = document.documentElement.style;
  css.setProperty('--tone', theme.sign);
  css.setProperty('--nen1', theme.bg1);
  css.setProperty('--nen2', theme.bg2);
}

// ---- Người trong tiệm ----

// Đường từ lối ra cạnh quầy tới từng kệ
const PATHS = {
  rau: [[-0.5, 3.2], [-2.9, 2.7]],
  dong: [[0, -1.6], [-3.6, -3.4]],
  mat: [[3.2, -3.2]],
  ke: [[0, -1.6], [-4.5, -1.6]],
};
const AISLE = [0.6, -0.2];
const BOXES = [4.9, -0.6];

function createWorker(key, home, facing) {
  const person = buildPerson(PEOPLE[key]);
  person.position.set(home[0], 0, home[1]);
  person.rotation.y = facing;
  const load = new THREE.Group();
  box(load, 0.56, 0.34, 0.34, '#b7874f', 0, 0.86, 0.43);
  box(load, 0.1, 0.012, 0.35, '#e0c08a', 0, 1.036, 0.43);
  load.visible = false;
  person.add(load);
  scene.add(person);
  let at = null; // kệ đang đứng cạnh
  const wayBack = () => (at ? [...(PATHS[at]?.slice(0, -1).reverse() ?? []), AISLE] : []);
  return {
    person,
    // Đổi chỗ đứng khi quầy đổi hướng. Đang đi hay đang ở kệ thì lúc về mới sang chỗ mới.
    move(spot, angle) {
      home = spot;
      facing = angle;
      if (at || [...walkers].some((w) => w.person === person)) return;
      person.position.set(home[0], 0, home[1]);
      person.rotation.y = facing;
    },
    // Ra chỗ thùng lấy hàng rồi bê tới kệ
    async fetchToShelf(area) {
      await walk(person, [...wayBack(), BOXES]);
      load.visible = true;
      await walk(person, [AISLE, ...(PATHS[area] ?? [standOf(area)])]);
      load.visible = false;
      at = area;
    },
    async goHome() {
      if (!at) return;
      const route = [...wayBack(), ...(vertical && home[0] > 3 && home[1] < 2 ? [[3.6, -1]] : []), home];
      at = null;
      await walk(person, route);
      person.rotation.y = facing;
    },
    person,
    dismiss() { remove(person); },
  };
}

export let owner;
export function setOwner(key) {
  owner?.dismiss();
  owner = createWorker(key, [2.5, 0.25], 0.25);
}

// Chỗ đứng của từng nhân viên
const POSTS = { thuNgan: [[1.35, 0.3], 0.4], thuNgan2: [[6.2, 1.45], 0.2], xepKe: [[4.2, -1.8], 0.3], giaoHang: [[5.1, 2.4], -0.4] };
const hired = {};
export function setStaff(staff) {
  for (const [key, [spot, facing]] of Object.entries(POSTS)) {
    // Thu ngân quầy 2 mặc đồ giống thu ngân quầy 1
    if (staff[key] && !hired[key]) hired[key] = createWorker(key === 'thuNgan2' ? 'thuNgan' : key, spot, facing);
    else if (!staff[key] && hired[key]) {
      hired[key].dismiss();
      delete hired[key];
    }
  }
}
export const worker = (key) => hired[key];

// Vị trí quầy và người đứng quầy. mot: một quầy. doc: hai quầy xoay dọc (tiệm nhỏ). doi: hai quầy ngang hàng (tiệm to).
const LAYOUTS = {
  mot: { turn: 0, desks: [[2.7, 1.2], [6.2, 2.4]], owner: [[2.5, 0.25], 0.25], thuNgan: [[1.35, 0.3], 0.4], thuNgan2: [[6.2, 1.45], 0.2] },
  doc: { turn: -Math.PI / 2, desks: [[2.7, 0.85], [2.7, 3.65]], owner: [[3.65, 0.5], -1.4], thuNgan: [[3.65, 1.5], -1.57], thuNgan2: [[3.65, 3.65], -1.57] },
  doi: { turn: 0, desks: [[2.2, 2.4], [6.2, 2.4]], owner: [[2.0, 1.45], 0.25], thuNgan: [[0.9, 1.5], 0.4], thuNgan2: [[6.2, 1.45], 0.2] },
};
let vertical = false;
export function setCounters(name) {
  vertical = name === 'doc';
  const second = name !== 'mot';
  const layout = LAYOUTS[name];
  [counterGroup, counter2Group].forEach((g, i) => {
    g.position.set(layout.desks[i][0], 0, layout.desks[i][1]);
    g.rotation.y = layout.turn;
  });
  counter2Group.visible = second;
  ['Quầy thu ngân', 'Quầy thu ngân 2'].forEach((name, i) => {
    const label = labels.find((l) => l.text === name);
    label.pos.set(layout.desks[i][0], 0.9, layout.desks[i][1]);
  });
  labels.find((l) => l.text === 'Quầy thu ngân 2').el.hidden = !second;
  owner?.move(...layout.owner);
  hired.thuNgan?.move(...layout.thuNgan);
  hired.thuNgan2?.move(...layout.thuNgan2);
}

// Bấm vào kệ trong cảnh
let onShelf = () => {};
export const onShelfClick = (handler) => { onShelf = handler; };
const ray = new THREE.Raycaster();
function areaAt(event) {
  ray.setFromCamera({ x: (event.clientX / innerWidth) * 2 - 1, y: 1 - (event.clientY / innerHeight) * 2 }, camera);
  for (let node = ray.intersectObjects(scene.children, true)[0]?.object; node; node = node.parent) {
    if (node.userData.area) return node.userData.area;
  }
  return null;
}
renderer.domElement.addEventListener('click', (event) => {
  const area = areaAt(event);
  if (area) onShelf(area);
});
renderer.domElement.addEventListener('pointermove', (event) => {
  renderer.domElement.style.cursor = areaAt(event) ? 'pointer' : '';
});
setOwner('chu1');

// Hàng đủ `full` món thì bày kín, ít hơn thì vơi theo tỉ lệ
export function setStock(countOf, fullOf = () => 12) {
  const fill = (key, list) => {
    const full = fullOf(key);
    const visible = Math.ceil((Math.min(countOf(key), full) / full) * list.length);
    list.forEach((g, i) => { g.visible = i < visible; });
  };
  for (const [key, list] of Object.entries(displays)) fill(key, list);
  for (const extra of extras) for (const [key, list] of Object.entries(extra.items)) fill(key, list);
}
export const setBoxes = (show) => {
  stock.visible = show;
  labels.at(-1).el.hidden = !show;
};
// Bấm nhãn "Hàng mới về" để chọn cất kho hay lên kệ
export const onBoxesClick = (handler) => {
  const { el } = labels.at(-1);
  el.classList.add('can-cat');
  el.onclick = handler;
};

const walkers = new Set();
export function spawn(key) {
  const person = buildPerson(PEOPLE[key]);
  person.position.set(0.2, 0, 5.2);
  scene.add(person);
  return person;
}
// Những thứ đang bày trong tiệm mà người phải đi vòng
export function obstacles() {
  const solid = [veg, freezerGroup, coolerA, coolerB, food, counterGroup, counter2Group, basketGroup, stock,
    ...plants.children, ...extras.map((e) => e.g)];
  const shown = (node) => {
    for (; node; node = node.parent) {
      if (!node.visible) return false;
      if (node === scene) return true;
    }
    return false;
  };
  return solid.filter(shown).map((node) => {
    const { min, max } = new THREE.Box3().setFromObject(node);
    return { x0: min.x, x1: max.x, z0: min.z, z1: max.z };
  });
}
// Đi tới điểm cuối của points, tự tìm đường vòng quanh kệ và quầy, xong thì báo lại
export function walk(person, points) {
  const floor = { x0: -5.75, x1: 5.75 + level * 3, z0: -4.9, z1: 5.4 };
  const route = findPath([person.position.x, person.position.z], points.at(-1), obstacles(), floor);
  // Lệnh đi mới thay lệnh cũ. Để hai lệnh cùng chạy thì người bị kéo hai phía, đứng yên mãi.
  for (const w of walkers) if (w.person === person) { walkers.delete(w); w.done(); }
  return new Promise((done) => walkers.add({ person, points: route, done }));
}
export function remove(person) {
  for (const w of walkers) if (w.person === person) { walkers.delete(w); w.done(); }
  scene.remove(person);
}
// Vị trí trên màn hình của đỉnh đầu, để đặt khung lời nói
export function screenOf(person) {
  const p = person.position.clone();
  p.y = 2.15 * person.scale.y;
  p.project(camera);
  return { x: ((p.x + 1) / 2) * innerWidth, y: ((1 - p.y) / 2) * innerHeight };
}

function step(dt) {
  for (const w of walkers) {
    const { person, points } = w;
    const [x, z] = points[0];
    const dx = x - person.position.x, dz = z - person.position.z;
    const distance = Math.hypot(dx, dz), move = 2.6 * dt;
    if (distance <= move) {
      person.position.set(x, 0, z);
      points.shift();
      if (!points.length) { walkers.delete(w); w.done(); }
    } else {
      person.position.x += (dx / distance) * move;
      person.position.z += (dz / distance) * move;
      person.position.y = Math.abs(Math.sin(performance.now() / 110)) * 0.07;
      person.rotation.y = Math.atan2(dx, dz);
    }
  }
}

// Ảnh chân dung để chọn chủ tiệm
export function portraits(keys) {
  const small = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  small.outputEncoding = THREE.sRGBEncoding;
  small.setSize(200, 280);
  const view = new THREE.OrthographicCamera(-0.75, 0.75, 1.05, -1.05, 0.1, 20);
  view.position.set(0, 1.05, 6);
  const images = keys.map((key) => {
    const studio = new THREE.Scene();
    studio.add(new THREE.HemisphereLight(0xfff1da, 0x5a4634, 0.75));
    const light = new THREE.DirectionalLight(0xffe2b0, 0.65);
    light.position.set(3, 6, 5);
    const person = buildPerson(PEOPLE[key]);
    person.rotation.y = 0.2;
    studio.add(light, person);
    small.render(studio, view);
    return small.domElement.toDataURL();
  });
  small.dispose();
  return images;
}

// ---- Nhãn khu vực ----
const labelBox = document.getElementById('nhan');
const labels = [
  ['Thịt, cá', -3.7, 1.7, -4.35, 'dong'],
  ['Trứng, sữa', 2.55, 3.2, -4.45, 'mat'],
  ['Nước ngọt', 4.45, 3.2, -4.45, 'mat'],
  ['Gạo, mì, bánh', -5.5, 2.3, -1.6, 'ke'],
  ['Rau củ', -3.9, 1.4, 3.7, 'rau'],
  ['Quầy thu ngân', 2.7, 0.9, 1.2],
  ['Quầy thu ngân 2', 4.5, 0.9, 3.5],
  ['Hàng mới về', 5.0, 1.4, 0.3],
].map(([text, x, y, z, area]) => {
  const el = document.createElement('span');
  el.textContent = text;
  if (area) el.onclick = () => onShelf(area);
  labelBox.append(el);
  return { el, text, area, pos: new THREE.Vector3(x, y, z) };
});
// Bảng tên đi theo đầu chủ tiệm
const nameTag = document.createElement('span');
nameTag.className = 'ten-chu';
nameTag.hidden = true;
labelBox.append(nameTag);
export function setOwnerName(name) {
  nameTag.textContent = name;
  nameTag.hidden = !name;
}

// Chỗ đứng trước kệ mới
export function standOf(area) {
  const { x, z } = extras.find((e) => e.area === area).g.position;
  return [x, z + 1];
}

// Kệ mới: dựng lại khi mua thêm kệ. list: [{ area, name, goods }]
let extras = [];
let extraSignature = '';
export function setExtraShelves(list) {
  const spots = extraSpots(level);
  const signature = JSON.stringify([level, list]);
  if (signature === extraSignature) return;
  extraSignature = signature;
  for (const extra of extras) {
    scene.remove(extra.g);
    extra.el.remove();
  }
  extras = list.map(({ area, name, goods: keys }, i) => {
    const [x, z] = spots[i];
    const { g, items } = buildExtra(keys, spots[i]);
    g.userData.area = area;
    applyTint(g);
    const el = document.createElement('span');
    el.textContent = name;
    el.onclick = () => onShelf(area);
    labelBox.append(el);
    return { g, items, el, text: name, area, pos: new THREE.Vector3(x, 2.3, z) };
  });
}

// Tiệm mở rộng thì khung nhìn lệch sang phải cho vừa phần mới
let expanded = false;
let level = 0; // số lần đã mở rộng
export function setExpanded(value) {
  if (value) scene.add(annex);
  else scene.remove(annex);
  if (value > 1) scene.add(annex2, plants);
  else scene.remove(annex2, plants);
  if (value === level) return;
  level = value;
  expanded = value > 0;
  const shift = value * 0.75;
  camera.position.set(20 + shift, 17, 20 - shift);
  camera.lookAt(shift, 1.2, -shift);
  resize();
}
scene.remove(annex);

// Gian mở rộng lần hai, nối tiếp bên phải gian thứ nhất
const annex2 = group(3, 0, 0);
for (const part of annex.children) annex2.add(part.clone());
scene.remove(annex2);

// Cây cảnh trang trí khi tiệm đã rộng hết cỡ: cạnh kệ gạo và hai bên tủ mát
const plants = group(0, 0, 0);
for (const [x, z] of [[-5.55, 0.5], [-1.75, -4.5], [1.1, -4.5], [5.75, -4.5]]) {
  cyl(plants, 0.26, 0.2, 0.45, '#a8623c', x, 0.23, z);
  ball(plants, 0.42, '#4f7a3a', x, 0.8, z);
}
scene.remove(plants);

// Tủ đông chỉ có trong tiệm sau khi nâng cấp. Gỡ khỏi cảnh để không bấm trúng được.
export function setFreezer(owned) {
  if (owned) scene.add(freezerGroup);
  else scene.remove(freezerGroup);
  labels.find((l) => l.area === 'dong').el.hidden = !owned;
}
setFreezer(false);
labels.find((l) => l.text === 'Quầy thu ngân 2').el.hidden = true;

export function setShelfHints(countOf) {
  for (const { el, text, area } of [...labels, ...extras]) {
    if (!area) continue;
    const n = countOf(area);
    const full = n ? `${text} · xếp ${n}` : text;
    if (el.textContent !== full) el.textContent = full;
    el.classList.toggle('can-xep', n > 0);
  }
}

function render() {
  renderer.render(scene, camera);
  for (const { el, pos } of [...labels, ...extras]) {
    const p = pos.clone().project(camera);
    el.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
    el.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
  }
  const head = screenOf(owner.person);
  nameTag.style.left = `${head.x}px`;
  nameTag.style.top = `${head.y}px`;
}

// Khung nhìn luôn chứa trọn căn phòng, kể cả màn hình dọc.
function resize() {
  const aspect = innerWidth / innerHeight;
  const halfH = Math.max(6.9, [8.6, 9.7, 11.2][level] / aspect);
  Object.assign(camera, { left: -halfH * aspect, right: halfH * aspect, top: halfH, bottom: -halfH });
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  render();
}
addEventListener('resize', resize);
resize();

let last = performance.now();
renderer.setAnimationLoop((now) => {
  step(Math.min(0.1, (now - last) / 1000));
  last = now;
  render();
});
