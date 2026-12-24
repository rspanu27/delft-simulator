// bike.js: a Dutch city bike (upright bars, rear rack, chain guard, mudguards). Faces -z.
// parkedGeometry(): one merged geometry for InstancedMesh (frame takes the instance colour via aTint, tyres stay black).
// rideBike(): a group with spinning wheels and a crank, for the bike under the player (or a remote player).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial } from './look.js';

const R = 0.34, WB = 0.56; // wheel radius, half wheelbase
const tag = (g, hex, tint) => {
  if (g.index) g = g.toNonIndexed();
  g.deleteAttribute('uv');
  const n = g.attributes.position.count, c = new THREE.Color(hex), a = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) a.set([c.r, c.g, c.b], i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3));
  g.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(n).fill(tint), 1));
  return g;
};
const tube = (a, b, r = 0.022) => {
  const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), L = A.distanceTo(B);
  const g = new THREE.CylinderGeometry(r, r, L, 5);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
  return g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2);
};
const wheel = (seg = 14) => [tag(new THREE.TorusGeometry(R, 0.03, seg > 14 ? 6 : 4, seg).rotateY(Math.PI / 2), '#1c1c1e', 0),
  tag(new THREE.CylinderGeometry(0.03, 0.03, 0.08, 6).rotateZ(Math.PI / 2), '#9a9a9a', 0),
  ...[0, 1, 2].map(k => tag(new THREE.BoxGeometry(0.008, R * 2, 0.008).rotateX(k * Math.PI / 3), '#b8b8b8', 0))];

function frameParts() {
  const F = '#ffffff';
  const head = [0, 0.86, -0.44], seat = [0, 0.8, 0.12], bb = [0, 0.3, 0.02], rear = [0, R, WB], front = [0, R, -WB];
  return [
    tag(tube(head, bb, 0.026), F, 1), tag(tube([0, 0.7, -0.42], [0, 0.5, 0.05], 0.022), F, 1), // step-through frame
    tag(tube(seat, bb, 0.024), F, 1), tag(tube(bb, rear), F, 1), tag(tube(seat, rear, 0.018), F, 1),
    tag(tube(head, front, 0.02), F, 1), tag(tube([0, 0.95, -0.46], head, 0.024), F, 1),
    tag(tube([0, 0.95, -0.46], [0, 1.05, -0.45], 0.018), '#aeb4b8', 0), // the stem and the bars, swept back to the grips
    ...[-1, 1].flatMap(s => [tag(tube([0, 1.05, -0.45], [s * 0.19, 1.06, -0.47], 0.015), '#aeb4b8', 0), tag(tube([s * 0.19, 1.06, -0.47], [s * 0.26, 1.03, -0.39], 0.015), '#aeb4b8', 0), tag(tube([s * 0.258, 1.032, -0.4], [s * 0.285, 1.0, -0.27], 0.023), '#1d1d1f', 0)]),
    tag(new THREE.BoxGeometry(0.16, 0.05, 0.26).translate(0, 0.86, 0.14), '#3a2e28', 0),   // saddle
    tag(new THREE.BoxGeometry(0.16, 0.012, 0.34).translate(0, 0.76, 0.56), F, 1),           // rack
    tag(tube([0, 0.76, 0.4], [0, R, WB], 0.01), F, 1),
    tag(new THREE.BoxGeometry(0.04, 0.12, 0.4).translate(0.07, 0.33, 0.26), '#202022', 0),   // chain guard
    tag(new THREE.TorusGeometry(R + 0.04, 0.03, 3, 10, Math.PI * 0.8).rotateY(Math.PI / 2).rotateX(-0.3).translate(0, R, WB), F, 1), // mudguards
    tag(new THREE.TorusGeometry(R + 0.04, 0.03, 3, 10, Math.PI * 0.6).rotateY(Math.PI / 2).rotateX(0.9).translate(0, R, -WB), F, 1),
    tag(new THREE.BoxGeometry(0.09, 0.07, 0.07).translate(0, 0.78, -0.55), '#e8e2c8', 0),     // lamp
  ];
}

export function parkedGeometry() {
  const parts = [...frameParts(), ...wheel().map(g => g.translate(0, R, WB)), ...wheel().map(g => g.translate(0, R, -WB)),
    tag(new THREE.BoxGeometry(0.04, 0.04, 0.24).rotateX(0.5).translate(-0.06, 0.25, 0.02), '#2a2a2a', 0)]; // kickstand
  return mergeGeometries(parts);
}
// the same bike in one colour, to build into a landmark (racks where the bikes belong to the building): not for riding
export function fixedBike(hex) {
  const g = parkedGeometry(), col = g.attributes.color, t = g.attributes.aTint, c = new THREE.Color(hex); for (let i = 0; i < col.count; i++) if (t.getX(i) > 0.5) col.setXYZ(i, c.r, c.g, c.b);
  g.deleteAttribute('aTint'); return g;
}

const material = solidMaterial({ tintAttr: true, glow: false, side: THREE.DoubleSide });
export const bikeMaterial = material;

const models = new Map(), rideMaterial = solidMaterial({ tintAttr: false, glow: false, tint: '#ffffff' }); // made once for each colour and used by everybody: people get on and off all day
const model = (key, make) => { if (!models.has(key)) models.set(key, make()); return models.get(key); };
function painted(hex) { // vertex colours are white where aTint = 1
  const g = mergeGeometries(frameParts()), col = g.attributes.color, t = g.attributes.aTint, c = new THREE.Color(hex);
  for (let i = 0; i < col.count; i++) if (t.getX(i) > 0.5) col.setXYZ(i, c.r, c.g, c.b); return g;
}
export function rideBike(frameColor = '#1f1f22') {
  const g = new THREE.Group();
  const frame = new THREE.Mesh(model(frameColor, () => painted(frameColor)), rideMaterial);
  const wf = new THREE.Mesh(model('wheel', () => mergeGeometries(wheel(30))), rideMaterial), wr = wf.clone();
  wf.position.set(0, R, -WB); wr.position.set(0, R, WB);
  const crank = new THREE.Mesh(model('crank', () => mergeGeometries([tag(new THREE.BoxGeometry(0.02, 0.34, 0.03), '#333', 0),
    tag(new THREE.BoxGeometry(0.1, 0.02, 0.06).translate(0.06, 0.17, 0), '#222', 0), tag(new THREE.BoxGeometry(0.1, 0.02, 0.06).translate(-0.06, -0.17, 0), '#222', 0)])), rideMaterial);
  crank.position.set(0, 0.3, 0.02);
  g.add(frame, wf, wr, crank);
  return { group: g, spin(dist) { const a = -dist / R; wf.rotation.x = a; wr.rotation.x = a; crank.rotation.x = a / 2.4; } };
}
export const BIKE_R = R;
