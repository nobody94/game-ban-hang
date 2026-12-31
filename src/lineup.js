// Trang xem toàn bộ nhân vật.
import * as THREE from '../lib/three.module.js';
import { buildPerson, PEOPLE } from './people.js';

const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
camera.position.set(0, 6, 30);
camera.lookAt(0, 0, 0);
scene.add(new THREE.HemisphereLight(0xfff1da, 0x5a4634, 0.68));
const sun = new THREE.DirectionalLight(0xffe2b0, 0.7);
sun.position.set(5, 10, 9);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10 });
sun.shadow.bias = -0.0005;
scene.add(sun);

const items = Object.values(PEOPLE).map((spec) => {
  const person = buildPerson(spec);
  person.rotation.y = 0.18;
  const stand = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.66, 0.12, 20),
    new THREE.MeshStandardMaterial({ color: new THREE.Color('#c4945a').convertSRGBToLinear() }),
  );
  stand.position.y = -0.06;
  stand.receiveShadow = true;
  const slot = new THREE.Group();
  slot.add(stand, person);
  scene.add(slot);
  const label = document.createElement('span');
  label.innerHTML = `<small>${spec.group}</small>${spec.name}`;
  document.body.append(label);
  return { slot, label };
});

// Màn ngang xếp 7 người một hàng, màn dọc xếp 3 người một hàng.
function resize() {
  const aspect = innerWidth / innerHeight;
  const cols = aspect > 1 ? 7 : 3;
  const rows = Math.ceil(items.length / cols);
  const dx = 1.65, dy = 3.1;
  const halfH = Math.max((rows * dy) / 2 + 0.3, (cols * dx) / 2 / aspect + 0.2);
  Object.assign(camera, { left: -halfH * aspect, right: halfH * aspect, top: halfH, bottom: -halfH });
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  items.forEach(({ slot }, i) => {
    slot.position.set(((i % cols) - (cols - 1) / 2) * dx, ((rows - 1) / 2 - Math.floor(i / cols)) * dy - 1.05, 0);
  });
  scene.updateMatrixWorld();
  renderer.render(scene, camera);
  for (const { slot, label } of items) {
    const p = slot.position.clone().add(new THREE.Vector3(0, -0.22, 0.6)).project(camera);
    label.style.left = `${((p.x + 1) / 2) * innerWidth}px`;
    label.style.top = `${((1 - p.y) / 2) * innerHeight}px`;
  }
}
addEventListener('resize', resize);
resize();
