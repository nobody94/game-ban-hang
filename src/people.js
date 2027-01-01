// Nhân vật tròn mịn, đầu to. Mặt quay về +z, chân đứng ở y = 0.
import * as THREE from '../lib/three.module.js';
import { mat, add } from './kit.js';

const flat = (color) => mat(color);
const block = (p, w, h, d, color, x, y, z) => add(p, new THREE.BoxGeometry(w, h, d), flat(color), x, y, z);
const tube = (p, rTop, rBottom, h, color, x, y, z, seg = 24) =>
  add(p, new THREE.CylinderGeometry(rTop, rBottom, h, seg), flat(color), x, y, z);
function orb(p, r, color, x, y, z, sx = 1, sy = 1, sz = 1) {
  const m = add(p, new THREE.SphereGeometry(r, 32, 24), flat(color), x, y, z);
  m.scale.set(sx, sy, sz);
  return m;
}
// Chỏm cầu úp lên đầu, ngả ra sau để lộ trán
function cap(p, r, color, angle, tilt, y = 0) {
  const g = new THREE.SphereGeometry(r, 32, 16, 0, Math.PI * 2, 0, angle);
  const m = add(p, g, flat(color), 0, y, -0.01);
  m.rotation.x = -tilt;
  return m;
}

const HEAD = 0.31;
const CHILD_SIZE = 0.72;

function face(head, spec) {
  for (const s of [-1, 1]) {
    orb(head, 0.05, '#ffffff', s * 0.11, 0.01, 0.27, 1, 1.1, 0.45);
    orb(head, 0.031, spec.eyes || '#3a2418', s * 0.107, 0.005, 0.296, 1, 1.15, 0.45);
    orb(head, 0.009, '#ffffff', s * 0.097, 0.022, 0.312);
    const brow = block(head, 0.09, 0.018, 0.02, spec.hair, s * 0.11, 0.095, 0.285);
    brow.rotation.z = -s * 0.08;
    orb(head, 0.04, '#e98a7c', s * 0.175, -0.075, 0.245, 1, 0.55, 0.3);
    orb(head, 0.06, spec.skin, s * 0.3, -0.01, 0, 0.5, 1, 0.8);
  }
  orb(head, 0.032, spec.skin, 0, -0.05, 0.29, 1, 0.9, 0.9);
  if (spec.smile) {
    add(head, new THREE.TorusGeometry(0.055, 0.012, 8, 20, Math.PI), flat('#b8433f'), 0, -0.105, 0.277).rotation.z = Math.PI;
  } else block(head, 0.085, 0.018, 0.02, '#8d3b33', 0, -0.13, 0.268);
  if (spec.mustache) block(head, 0.17, 0.04, 0.05, spec.hair, 0, -0.1, 0.285);
  if (spec.beard) {
    orb(head, 0.2, spec.hair, 0, -0.19, 0.13, 1.15, 0.7, 0.85);
    block(head, 0.075, 0.016, 0.02, '#8d3b33', 0, -0.135, 0.302);
  }
  if (spec.glasses) {
    for (const s of [-1, 1]) add(head, new THREE.TorusGeometry(0.072, 0.011, 6, 16), flat('#4a3b32'), s * 0.11, 0.008, 0.315);
    block(head, 0.075, 0.014, 0.014, '#4a3b32', 0, 0.02, 0.315);
  }
}

function hair(head, spec) {
  const c = spec.hair;
  const style = spec.style || 'short';
  if (style === 'bald') {
    for (const s of [-1, 1]) orb(head, 0.11, c, s * 0.25, 0.04, -0.08, 0.7, 1, 1.2);
    orb(head, 0.2, c, 0, -0.01, -0.17, 1.2, 0.8, 0.8);
    return;
  }
  cap(head, HEAD + 0.022, c, Math.PI * 0.5, 0.45, 0.01);
  if (style !== 'short') orb(head, 0.25, c, 0, -0.04, -0.11, 1.18, 1.05, 0.8);
  else orb(head, 0.22, c, 0, 0.02, -0.12, 1.2, 1, 0.8);
  if (style === 'bun') orb(head, 0.13, c, 0, 0.34, -0.09);
  if (style === 'twin') for (const s of [-1, 1]) orb(head, 0.12, c, s * 0.24, 0.27, -0.04);
  if (style === 'long') block(head, 0.52, 0.42, 0.14, c, 0, -0.2, -0.2);
  if (style === 'xoa') {
    // Mái tóc liền một khối ôm đầu, chừa mặt, đuôi cụp nhẹ ngang vai
    const profile = [[0.27, -0.46], [0.36, -0.42], [0.385, -0.28], [0.36, -0.06], [0.345, 0.08], [0.29, 0.21], [0.17, 0.31], [0.001, 0.35]]
      .map(([x, y]) => new THREE.Vector2(x, y));
    add(head, new THREE.LatheGeometry(profile, 40, 0.92, Math.PI * 2 - 1.84), mat(c, { side: THREE.DoubleSide }), 0, 0, -0.015);
    orb(head, 0.17, c, -0.09, 0.225, 0.165, 1.4, 0.52, 0.85).rotation.z = 0.34;
    orb(head, 0.12, c, 0.15, 0.245, 0.15, 1.2, 0.55, 0.9).rotation.z = -0.45;
  }
  if (style === 'braid') for (let i = 0; i < 4; i++) orb(head, 0.085 - i * 0.008, c, 0.27, -0.1 - i * 0.12, 0.02 - i * 0.005);
  if (style === 'pony') orb(head, 0.12, c, 0, -0.04, -0.38, 0.8, 1.6, 0.8);
}

function hat(head, spec) {
  const c = spec.hatColor || '#d9432f';
  if (spec.hat === 'non-la') {
    tube(head, 0.02, 0.56, 0.3, '#e8cf8e', 0, 0.35, -0.02, 32);
    tube(head, 0.3, 0.33, 0.035, c, 0, 0.3, -0.02, 32);
  } else if (spec.hat === 'cap') {
    cap(head, HEAD + 0.045, c, Math.PI * 0.42, 0.22, 0.03);
    block(head, 0.3, 0.035, 0.2, c, 0, 0.21, 0.32).rotation.x = 0.12;
  } else if (spec.hat === 'helmet') {
    cap(head, HEAD + 0.06, c, Math.PI * 0.44, 0.18, 0.04);
    tube(head, 0.385, 0.385, 0.035, c, 0, 0.17, -0.02, 32).rotation.x = -0.18;
  } else if (spec.hat === 'flat') {
    orb(head, 0.34, c, 0, 0.24, -0.02, 1.05, 0.36, 1.05);
    block(head, 0.28, 0.035, 0.16, c, 0, 0.21, 0.31);
  } else if (spec.hat === 'band') {
    tube(head, 0.3, 0.32, 0.07, c, 0, 0.19, -0.02, 32).rotation.x = -0.28;
  }
}

function arm(p, side, spec, raise) {
  const shoulder = new THREE.Group();
  shoulder.position.set(side * 0.27, 1.17, 0);
  shoulder.rotation.set(raise ? -0.9 : 0, 0, side * 0.14);
  p.add(shoulder);
  orb(shoulder, 0.095, spec.top, 0, -0.02, 0);
  if (spec.shortSleeve) {
    tube(shoulder, 0.085, 0.075, 0.22, spec.top, 0, -0.13, 0);
    tube(shoulder, 0.062, 0.055, 0.3, spec.skin, 0, -0.37, 0);
  } else {
    tube(shoulder, 0.085, 0.065, 0.48, spec.top, 0, -0.26, 0);
    tube(shoulder, 0.07, 0.07, 0.05, spec.cuff || spec.top, 0, -0.49, 0);
  }
  orb(shoulder, 0.072, spec.glove || spec.skin, 0, -0.57, 0);
  return shoulder;
}

const props = {
  basket(p) {
    block(p, 0.34, 0.18, 0.24, '#c4372b', 0.44, 0.53, 0.04);
    add(p, new THREE.TorusGeometry(0.13, 0.014, 6, 14, Math.PI), flat('#2f2f33'), 0.44, 0.62, 0.04);
    orb(p, 0.07, '#6fae4a', 0.38, 0.65, 0.04);
    block(p, 0.08, 0.2, 0.08, '#e8b62c', 0.5, 0.66, 0.04);
  },
  bag(p) {
    block(p, 0.26, 0.28, 0.16, '#b98a55', 0.42, 0.46, 0.03);
    add(p, new THREE.TorusGeometry(0.07, 0.012, 6, 12, Math.PI), flat('#7a5530'), 0.42, 0.6, 0.03);
    tube(p, 0.03, 0.045, 0.14, '#4d9a3f', 0.37, 0.65, 0.03);
  },
  carton(p) {
    block(p, 0.56, 0.34, 0.34, '#b7874f', 0, 0.86, 0.43);
    block(p, 0.1, 0.012, 0.35, '#e0c08a', 0, 1.036, 0.43);
  },
  briefcase(p) {
    block(p, 0.09, 0.26, 0.36, '#6b4326', 0.4, 0.43, 0);
    block(p, 0.05, 0.05, 0.12, '#3d2616', 0.4, 0.58, 0);
  },
  cane(p) {
    tube(p, 0.018, 0.018, 0.64, '#6b4326', 0.42, 0.32, 0.06).rotation.z = 0.06;
    orb(p, 0.04, '#6b4326', 0.4, 0.66, 0.06);
  },
  balloon(p) {
    const s = tube(p, 0.005, 0.005, 1.25, '#f4f1ea', 0.52, 1.25, 0.02);
    s.rotation.z = -0.12;
    orb(p, 0.19, '#d9342b', 0.6, 2.02, 0.02, 1, 1.18, 1);
  },
  phone(p) {
    block(p, 0.09, 0.15, 0.03, '#35353a', 0.39, 0.62, 0.08);
  },
};

// seated: ngồi lái xe, đùi đưa ra trước, tay vịn ghi đông
export function buildPerson(spec, seated = false) {
  const person = new THREE.Group();
  const bottom = spec.bottom || '#3f5570';

  for (const s of [-1, 1]) {
    if (seated) {
      tube(person, 0.11, 0.1, 0.4, bottom, s * 0.12, 0.6, 0.18).rotation.x = Math.PI / 2;
      tube(person, 0.1, 0.09, 0.48, bottom, s * 0.12, 0.37, 0.36);
      block(person, 0.18, 0.14, 0.27, spec.shoes || '#3a2a22', s * 0.125, 0.12, 0.4);
      continue;
    }
    tube(person, 0.11, 0.09, 0.5, spec.skirt || spec.shorts ? spec.skin : bottom, s * 0.12, 0.38, 0);
    if (spec.shorts) tube(person, 0.125, 0.118, 0.23, bottom, s * 0.12, 0.515, 0);
    block(person, 0.18, 0.14, 0.27, spec.shoes || '#3a2a22', s * 0.125, 0.07, 0.035);
  }
  tube(person, 0.22, 0.23, 0.16, bottom, 0, 0.64, 0).scale.z = 0.78;
  if (spec.skirt) tube(person, 0.23, 0.33, 0.36, bottom, 0, 0.53, 0, 32).scale.z = 0.8;

  tube(person, 0.23, 0.245, 0.52, spec.top, 0, 0.97, 0).scale.z = 0.76;
  tube(person, 0.15, 0.23, 0.07, spec.top, 0, 1.26, 0).scale.z = 0.78;
  tube(person, 0.09, 0.09, 0.1, spec.skin, 0, 1.3, 0);
  for (const s of [-1, 1]) block(person, 0.11, 0.05, 0.03, spec.collar || '#f7f3ea', s * 0.065, 1.245, 0.16).rotation.z = -s * 0.5;

  if (spec.apron) {
    block(person, 0.34, 0.56, 0.03, spec.apron, 0, 0.83, 0.2);
    for (const s of [-1, 1]) block(person, 0.035, 0.26, 0.025, spec.apron, s * 0.11, 1.19, 0.18).rotation.x = -0.1;
    block(person, 0.18, 0.1, 0.02, '#fff3d6', 0, 0.76, 0.222);
  } else if (spec.stripes) {
    for (const y of [0.86, 1.02]) tube(person, 0.249, 0.249, 0.045, spec.stripes, 0, y, 0).scale.z = 0.79;
  } else {
    for (const y of [0.82, 0.96, 1.1]) orb(person, 0.022, spec.button || '#fff3d6', 0, y, 0.19);
  }
  if (spec.tie) block(person, 0.06, 0.34, 0.025, spec.tie, 0, 1.04, 0.19);

  const holding = seated || spec.prop === 'carton';
  for (const s of [-1, 1]) arm(person, s, spec, holding);
  if (spec.prop) props[spec.prop](person);

  const head = new THREE.Group();
  head.position.y = 1.6;
  person.add(head);
  orb(head, HEAD, spec.skin, 0, 0, 0, 1.02, 0.98, 0.94);
  face(head, spec);
  hair(head, spec);
  if (spec.hat) hat(head, spec);

  // Người lớn một cỡ, trẻ con một cỡ
  person.scale.setScalar(spec.child ? CHILD_SIZE : 1);
  return person;
}

export const PEOPLE = {
  // Chủ cửa hàng (4 lựa chọn ở màn chơi mới)
  chu1: { smile: true, group: 'Chủ tiệm', name: 'Mẫu 1', skin: '#f2c39c', hair: '#4a2c1c', style: 'bun', eyes: '#3f6b3a', top: '#e79a9a', bottom: '#5b86ad', apron: '#3f7a4c', shoes: '#8a5a34' },
  chu2: { smile: true, group: 'Chủ tiệm', name: 'Mẫu 2', skin: '#e8b084', hair: '#2b1d14', style: 'short', top: '#4f86b8', bottom: '#4b4a52', apron: '#b5502f', shortSleeve: true },
  chu3: { group: 'Chủ tiệm', name: 'Mẫu 3', skin: '#d99c6c', hair: '#3b3330', style: 'short', mustache: true, top: '#f2efe6', bottom: '#6b5138', apron: '#5d7048', hat: 'flat', hatColor: '#8a6a45' },
  chu4: { group: 'Chủ tiệm', name: 'Mẫu 4', skin: '#f6cfae', hair: '#1f1612', style: 'xoa', top: '#f0c04a', bottom: '#3f5570', apron: '#6d5a9e', smile: true, glasses: true },
  // Nhân viên
  thuNgan: { smile: true, group: 'Nhân viên', name: 'Thu ngân', skin: '#f0bd95', hair: '#33211a', style: 'long', glasses: true, top: '#f7f3ea', bottom: '#35415c', apron: '#4f6b45', collar: '#c9a875' },
  xepKe: { group: 'Nhân viên', name: 'Xếp kệ', skin: '#b9784e', hair: '#1c120d', top: '#4f6b45', bottom: '#8d7a5c', hat: 'cap', hatColor: '#3f5a37', prop: 'carton', shortSleeve: true },
  giaoHang: { group: 'Nhân viên', name: 'Giao nhận', skin: '#d8986a', hair: '#1c120d', top: '#e8812c', bottom: '#33373f', stripes: '#f4f1ea', hat: 'helmet', hatColor: '#e9b32f', glove: '#2f2f33', prop: 'phone' },
  // Khách
  baCu: { group: 'Khách', name: 'Bà Sáu', skin: '#eab893', hair: '#c9c6c2', style: 'bun', glasses: true, top: '#8f6fb0', bottom: '#7a7458', skirt: true, shoes: '#7d2f36', prop: 'bag' },
  ongCu: { group: 'Khách', name: 'Ông Ba', skin: '#dfa678', hair: '#b9b5b0', style: 'bald', mustache: true, glasses: true, top: '#5f7a52', bottom: '#a3814f', hat: 'flat', hatColor: '#9a7448', prop: 'cane' },
  beNa: { smile: true, group: 'Khách', name: 'Bé Na', skin: '#f4c7a0', hair: '#2b1d14', style: 'twin', top: '#f2c230', bottom: '#3f8a86', shoes: '#c4372b', button: '#ffffff', prop: 'balloon', child: true },
  vanPhong: { group: 'Khách', name: 'Anh Khoa', skin: '#a86b45', hair: '#17100c', top: '#5a4c44', bottom: '#463b35', tie: '#b5332b', prop: 'briefcase' },
  beBin: { smile: true, group: 'Khách', name: 'Bé Bin', skin: '#eeb98f', hair: '#241812', style: 'short', top: '#3f8fd0', bottom: '#54606e', shorts: true, shortSleeve: true, shoes: '#c4372b', stripes: '#f4f1ea', hat: 'cap', hatColor: '#d9432f', child: true },
  chiHoa: { smile: true, group: 'Khách', name: 'Chị Hoa', skin: '#f5caa5', hair: '#5a3120', style: 'xoa', top: '#5fb3a8', bottom: '#d9697f', skirt: true, shoes: '#f4f1ea', prop: 'bag' },
  coChin: { smile: true, group: 'Khách', name: 'Cô Chín', skin: '#e3a97c', hair: '#241812', style: 'braid', top: '#c4503f', bottom: '#4a78a0', hat: 'non-la', hatColor: '#4f8a4a', prop: 'basket' },
};
