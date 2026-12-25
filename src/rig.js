// rig.js: the skeleton of a person and how it moves. No meshes here (character.js), only bones and mathematics.
//
// pose(p, dt) works out where every bone should be for what the person is doing, then cross-fades from the pose they
// were in, so changes of mode are never a jump. p:
//   mode    walk (also standing still), air, bike, sit, study, sitHigh, sitGround, lie, climb
//   speed   metres per second; phase 0..1 of the stride (advance it by distance / strideOf(speed)); move [x, z]: the
//           direction of travel in the body's own frame when it is not straight ahead (side steps on a court)
//   crank   turns of the pedals; lean; vy (vertical speed in the air); land (1 just landed .. 0)
//   wave 0..1; look: turn of the head; stance 0..1: knees bent, ready to play; act { name, u 0..1 }: a stroke or kick
//   emote { k, t }: gesture k of EMOTES, t seconds in
// Joint signs: +x swings a limb forward, a knee bends with -x, an elbow with +x; +z lifts the RIGHT arm sideways
// (left-hand poses are mirrored).
import * as THREE from 'three';

export const BONES = { pelvis: 0, spine: 1, chest: 2, neck: 3, head: 4, lids: 5, uaL: 6, faL: 7, haL: 8, uaR: 9, faR: 10, haR: 11, thL: 12, shL: 13, ftL: 14, thR: 15, shR: 16, ftR: 17 };
export const REST = { pelvis: [0, 0.95, 0], spine: [0, 1.09, 0], chest: [0, 1.24, 0], neck: [0, 1.49, 0.01], head: [0, 1.56, 0], eyes: [0, 1.671, -0.09], shoulder: [0.168, 1.396, 0.006], hip: [0.092, 0.92, 0], knee: 0.5, ankle: 0.085, upper: 0.28, fore: 0.25 };
const NAMES = Object.keys(BONES), N = NAMES.length, B = BONES, ABDUCT = 0.6;
const THIGH = REST.hip[1] - REST.knee, SHIN = REST.knee - REST.ankle, TAU = Math.PI * 2;

// how the arms stand while the body is modelled: joint, direction and the side facing away from the body
export const bindArms = s => [[s * REST.shoulder[0], REST.shoulder[1], REST.shoulder[2]], [s * Math.sin(ABDUCT), -Math.cos(ABDUCT), 0], [s * Math.cos(ABDUCT), Math.sin(ABDUCT), 0]];

// metres covered by one full stride (two steps) at a given speed
export const strideOf = v => (v < 2 ? 0.95 + 0.47 * v : 1.89 + (v - 2) * 0.42);

const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const mix = (a, b, t) => a + (b - a) * t;

// ---- gestures to make at others (emotes.js): how long they take; body: the whole body joins in, so only while you stand
// still; hand: one hand is enough, so on a bike too. The order is what players tell each other: add new ones at the end
export const EMOTES = [
  { name: 'Wave', time: 2.2, hand: true }, { name: 'Cheer', time: 2.6 }, { name: 'Clap', time: 3 }, { name: 'Dance', time: 10, body: true }, { name: 'Laugh', time: 3 },
  { name: 'Shrug', time: 2 }, { name: 'Facepalm', time: 2.8 }, { name: 'Point', time: 2.4, hand: true }, { name: 'Bow', time: 2.4, body: true },
];
const FREE = new Set(['walk', 'air', 'sit', 'sitGround', 'sign', 'ride']); // the hands have nothing else to do
export const emoteFits = (k, mode, v = 0) => { const E = EMOTES[k]; return !!E && (E.body ? mode === 'walk' && v < 0.6 : FREE.has(mode) || (!!E.hand && mode === 'bike')); };
export const EMOTE_END = 0.35; // the last part, in which the body goes back to what it was doing

// ---- strokes and kicks: keys are [moment, x, y, z]; `legs` ones replace the walk while they last; y: height offset
const R = (...k) => k;
export const ACTS = {
  forehand: { time: 0.62, hit: 0.5, keys: {
    chest: R([0, 0, 0, 0], [0.28, 0, -0.75, 0], [0.5, 0, 0.1, 0], [0.75, 0, 0.7, 0], [1, 0, 0, 0]), pelvis: R([0, 0, 0, 0], [0.28, 0, -0.35, 0], [0.75, 0, 0.3, 0], [1, 0, 0, 0]),
    uaR: R([0, 0.3, 0.2, 0.4], [0.28, -0.1, -0.75, 1.05], [0.5, 0.1, 0.55, 1.05], [0.75, 0.5, 1.7, 1.35], [1, 0.4, 0.3, 0.3]), faR: R([0, 1, 0, 0], [0.28, 0.85, 0, 0], [0.5, 0.3, 0, 0], [0.75, 1.6, 0, 0], [1, 1, 0, 0]),
    uaL: R([0, 0.6, 0, -0.2], [0.28, 1.2, -0.3, -0.5], [0.6, 0.5, 0, -0.6], [1, 0.5, 0, -0.2]), faL: R([0, 1, 0, 0], [0.3, 0.4, 0, 0], [1, 1, 0, 0]) } },
  backhand: { time: 0.62, hit: 0.5, keys: {
    chest: R([0, 0, 0, 0], [0.28, 0, 0.95, 0], [0.5, 0, 0.15, 0], [0.75, 0, -0.55, 0], [1, 0, 0, 0]), pelvis: R([0, 0, 0, 0], [0.28, 0, 0.4, 0], [0.75, 0, -0.25, 0], [1, 0, 0, 0]),
    uaR: R([0, 0.4, 0.3, 0.3], [0.28, 0.35, 1.5, 0.75], [0.5, 0.2, 0.9, 1.0], [0.75, 0.2, -0.2, 1.75], [1, 0.4, 0.3, 0.3]), faR: R([0, 1, 0, 0], [0.28, 0.75, 0, 0], [0.5, 0.25, 0, 0], [0.75, 0.7, 0, 0], [1, 1, 0, 0]),
    uaL: R([0, 0.6, 0, -0.2], [0.28, 0.4, -0.4, -0.7], [0.5, 0.6, -0.9, -0.5], [0.75, 0.3, 0.3, -1.0], [1, 0.5, 0, -0.2]), faL: R([0, 1, 0, 0], [0.5, 0.7, 0, 0], [1, 1, 0, 0]) } },
  serve: { time: 1.25, hit: 0.66, y: R([0, 0], [0.42, -0.09], [0.66, 0.07], [0.85, 0], [1, 0]), keys: {
    chest: R([0, 0, -0.3, 0], [0.45, 0.32, -0.7, -0.18], [0.66, -0.05, 0.1, 0.12], [0.82, -0.55, 0.45, 0], [1, 0, 0, 0]),
    uaR: R([0, 0.5, 0.2, 0.2], [0.25, -0.5, 0, 0.5], [0.46, 0, -0.55, 1.65], [0.58, 2.2, -0.3, 0.5], [0.66, 2.95, 0, 0.1], [0.84, 0.75, 0, -0.35], [1, 0.4, 0.3, 0.3]), faR: R([0, 0.6, 0, 0], [0.25, 0.3, 0, 0], [0.46, 1.95, 0, 0], [0.58, 1.7, 0, 0], [0.66, 0.12, 0, 0], [0.84, 0.4, 0, 0], [1, 1, 0, 0]),
    uaL: R([0, 0.5, 0, 0.1], [0.2, 0.4, 0, 0], [0.4, 2.85, 0, -0.1], [0.55, 2.3, 0, -0.3], [0.75, 0.6, 0, 0.3], [1, 0.5, 0, -0.2]), faL: R([0, 0.6, 0, 0], [0.4, 0.05, 0, 0], [0.75, 1.5, 0, 0], [1, 1, 0, 0]), neck: R([0, 0, 0, 0], [0.45, 0.5, 0, 0], [0.7, 0.1, 0, 0], [1, 0, 0, 0]) } },
  smash: { time: 0.7, hit: 0.5, y: R([0, 0], [0.4, 0.05], [0.5, 0.14], [0.8, 0], [1, 0]), keys: {
    chest: R([0, 0, 0, 0], [0.3, 0.2, -0.6, 0], [0.5, -0.1, 0.1, 0], [0.75, -0.5, 0.4, 0], [1, 0, 0, 0]), uaR: R([0, 0.4, 0.3, 0.3], [0.3, 0, -0.5, 1.7], [0.5, 2.9, 0, 0.1], [0.75, 0.8, 0, -0.3], [1, 0.4, 0.3, 0.3]), faR: R([0, 1, 0, 0], [0.3, 1.9, 0, 0], [0.5, 0.12, 0, 0], [1, 1, 0, 0]),
    uaL: R([0, 0.6, 0, -0.2], [0.3, 2.5, 0, -0.2], [0.6, 0.6, 0, 0], [1, 0.5, 0, -0.2]), faL: R([0, 1, 0, 0], [0.3, 0.2, 0, 0], [1, 1, 0, 0]) } },
  bump: { time: 0.6, hit: 0.45, y: R([0, 0], [0.3, -0.16], [0.5, -0.05], [1, 0]), keys: {
    chest: R([0, 0, 0, 0], [0.3, -0.28, 0, 0], [0.5, -0.05, 0, 0], [1, 0, 0, 0]), uaR: R([0, 0.6, 0, 0.1], [0.3, 0.75, 0, -0.3], [0.5, 1.25, 0, -0.32], [0.8, 1.1, 0, -0.2], [1, 0.6, 0, 0.1]), faR: R([0, 0.8, 0, 0], [0.3, 0.02, 0, 0], [0.6, 0.02, 0, 0], [1, 0.8, 0, 0]),
    uaL: R([0, 0.6, 0, -0.1], [0.3, 0.75, 0, 0.3], [0.5, 1.25, 0, 0.32], [0.8, 1.1, 0, 0.2], [1, 0.6, 0, -0.1]), faL: R([0, 0.8, 0, 0], [0.3, 0.02, 0, 0], [0.6, 0.02, 0, 0], [1, 0.8, 0, 0]) } },
  set: { time: 0.55, hit: 0.45, y: R([0, 0], [0.25, -0.1], [0.5, 0.04], [1, 0]), keys: {
    neck: R([0, 0, 0, 0], [0.3, 0.45, 0, 0], [0.7, 0.4, 0, 0], [1, 0, 0, 0]), uaR: R([0, 1, 0, 0.2], [0.25, 2.25, 0, 0.35], [0.5, 2.85, 0, 0.12], [0.75, 2.6, 0, 0.15], [1, 0.8, 0, 0.1]), faR: R([0, 1.2, 0, 0], [0.25, 1.35, 0, 0], [0.5, 0.15, 0, 0], [1, 0.8, 0, 0]),
    uaL: R([0, 1, 0, -0.2], [0.25, 2.25, 0, -0.35], [0.5, 2.85, 0, -0.12], [0.75, 2.6, 0, -0.15], [1, 0.8, 0, -0.1]), faL: R([0, 1.2, 0, 0], [0.25, 1.35, 0, 0], [0.5, 0.15, 0, 0], [1, 0.8, 0, 0]) } },
  spike: { time: 0.7, hit: 0.5, y: R([0, -0.1], [0.2, 0.1], [0.45, 0.42], [0.6, 0.38], [0.85, 0], [1, 0]), legs: R([0, 0], [0.15, 0], [0.3, 1], [0.7, 1], [0.86, 0], [1, 0]), keys: {
    chest: R([0, -0.2, 0, 0], [0.35, 0.3, -0.5, 0], [0.5, -0.1, 0.15, 0], [0.7, -0.4, 0.3, 0], [1, 0, 0, 0]), uaR: R([0, -0.7, 0, 0.2], [0.35, 1.2, -0.7, 1.5], [0.5, 2.9, 0, 0.1], [0.7, 0.9, 0, -0.2], [1, 0.6, 0, 0.1]), faR: R([0, 0.2, 0, 0], [0.35, 1.9, 0, 0], [0.5, 0.08, 0, 0], [1, 0.8, 0, 0]),
    uaL: R([0, -0.7, 0, -0.2], [0.35, 2.4, 0, -0.2], [0.6, 0.5, 0, 0], [1, 0.6, 0, -0.1]), faL: R([0, 0.2, 0, 0], [0.35, 0.3, 0, 0], [1, 0.8, 0, 0]), thL: R([0, 0.6, 0, 0], [0.4, -0.1, 0, 0], [1, 0.2, 0, 0]), shL: R([0, -1, 0, 0], [0.4, -1.1, 0, 0], [1, -0.3, 0, 0]), thR: R([0, 0.6, 0, 0], [0.4, -0.3, 0, 0], [1, 0.2, 0, 0]), shR: R([0, -1, 0, 0], [0.4, -1.4, 0, 0], [1, -0.3, 0, 0]) } },
  kick: { time: 0.55, hit: 0.45, rightLeg: R([0, 0], [0.12, 1], [0.8, 1], [1, 0]), keys: {
    chest: R([0, 0, 0, 0], [0.25, 0.1, 0.35, 0], [0.5, -0.25, -0.3, 0], [1, 0, 0, 0]), pelvis: R([0, 0, 0, 0], [0.25, 0, -0.3, 0], [0.5, 0.1, 0.25, 0], [1, 0, 0, 0]), thR: R([0, 0, 0, 0], [0.25, -0.75, 0, 0.12], [0.45, 0.55, 0, 0.02], [0.65, 1.1, 0, -0.12], [1, 0.1, 0, 0]), shR: R([0, -0.1, 0, 0], [0.25, -1.45, 0, 0], [0.45, -0.18, 0, 0], [0.65, -0.1, 0, 0], [1, -0.1, 0, 0]), ftR: R([0, 0, 0, 0], [0.4, -0.7, 0, 0], [0.7, -0.6, 0, 0], [1, 0, 0, 0]),
    uaL: R([0, 0.2, 0, -0.3], [0.3, 0.9, 0, -0.9], [0.6, -0.3, 0, -1.0], [1, 0.1, 0, -0.2]), uaR: R([0, 0.2, 0, 0.3], [0.3, -0.7, 0, 0.7], [0.6, 0.5, 0, 0.6], [1, 0.1, 0, 0.2]), faL: R([0, 0.4, 0, 0], [1, 0.4, 0, 0]), faR: R([0, 0.4, 0, 0], [1, 0.4, 0, 0]) } },
  cheer: { time: 1.5, hit: 0, y: R([0, 0], [0.12, 0.09], [0.25, 0], [0.4, 0.09], [0.52, 0], [1, 0]), keys: {
    uaR: R([0, 0.5, 0, 0.4], [0.2, 2.8, 0, 0.45], [0.8, 2.7, 0, 0.5], [1, 0.2, 0, 0.1]), uaL: R([0, 0.5, 0, -0.4], [0.2, 2.8, 0, -0.45], [0.8, 2.7, 0, -0.5], [1, 0.2, 0, -0.1]), faR: R([0, 0.5, 0, 0], [0.5, 0.3, 0, 0], [1, 0.4, 0, 0]), faL: R([0, 0.5, 0, 0], [0.5, 0.3, 0, 0], [1, 0.4, 0, 0]) } },
  save: { time: 0.9, hit: 0.35, y: R([0, -0.1], [0.3, 0.05], [0.6, -0.1], [1, 0]), keys: {
    chest: R([0, -0.1, 0, 0], [0.35, 0, 0, 0], [1, 0, 0, 0]), uaR: R([0, 1, 0, 0.4], [0.35, 2.3, 0, 0.9], [0.7, 1.6, 0, 0.3], [1, 0.5, 0, 0.2]), uaL: R([0, 1, 0, -0.4], [0.35, 2.3, 0, -0.9], [0.7, 1.6, 0, -0.3], [1, 0.5, 0, -0.2]), faR: R([0, 0.8, 0, 0], [0.35, 0.1, 0, 0], [1, 0.6, 0, 0]), faL: R([0, 0.8, 0, 0], [0.35, 0.1, 0, 0], [1, 0.6, 0, 0]) } },
};
function key(k, u, out) { // the value of a key list at moment u
  let i = 1; while (i < k.length - 1 && k[i][0] < u) i++;
  const a = k[i - 1], b = k[i], t = sm(a[0], b[0], u);
  for (let j = 1; j < a.length; j++) out[j - 1] = a[j] + (b[j] - a[j]) * t;
  return out;
}

export function makeRig() {
  const bones = NAMES.map(n => { const b = new THREE.Bone(); b.name = n; return b; }), at = (n, p, parent) => { bones[B[n]].position.set(p[0], p[1], p[2]); if (parent) bones[B[parent]].add(bones[B[n]]); };
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  at('pelvis', REST.pelvis); at('spine', sub(REST.spine, REST.pelvis), 'pelvis'); at('chest', sub(REST.chest, REST.spine), 'spine'); at('neck', sub(REST.neck, REST.chest), 'chest'); at('head', sub(REST.head, REST.neck), 'neck'); at('lids', sub(REST.eyes, REST.head), 'head');
  for (const [s, k] of [[-1, 'L'], [1, 'R']]) {
    at('ua' + k, sub([s * REST.shoulder[0], REST.shoulder[1], REST.shoulder[2]], REST.chest), 'chest'); at('fa' + k, [0, -REST.upper, 0], 'ua' + k); at('ha' + k, [0, -REST.fore, 0], 'fa' + k);
    at('th' + k, sub([s * REST.hip[0], REST.hip[1], REST.hip[2]], REST.pelvis), 'pelvis'); at('sh' + k, [0, -THIGH, 0], 'th' + k); at('ft' + k, [0, -SHIN, 0], 'sh' + k);
  }
  bones[B.uaL].rotation.z = -ABDUCT; bones[B.uaR].rotation.z = ABDUCT;
  bones[0].updateMatrixWorld(true);
  const skeleton = new THREE.Skeleton(bones);

  const T = NAMES.map(() => new THREE.Quaternion()), from = NAMES.map(() => new THREE.Quaternion()), cur = NAMES.map(() => new THREE.Quaternion());
  const pos = new THREE.Vector3(...REST.pelvis), posFrom = pos.clone(), posCur = pos.clone();
  const e = new THREE.Euler(), q1 = new THREE.Quaternion(), q2 = new THREE.Quaternion(), q3 = new THREE.Quaternion(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3(), v4 = new THREE.Vector3(), v5 = new THREE.Vector3(), m4 = new THREE.Matrix4();
  const X = new THREE.Vector3(1, 0, 0), k3 = [0, 0, 0], seed = Math.random() * 100;
  let waved = 0, lift = 0, waveWas = 0, mode = '', blend = 1, blendTime = 0.3, blink = 2 + Math.random() * 3, first = true;
  const rig = { bones, skeleton, scale: 1, pose, hold };

  const set = (b, x = 0, y = 0, z = 0) => T[b].setFromEuler(e.set(x, y, z));
  const hipsOf = s => v1.set(s * REST.hip[0], REST.hip[1] - REST.pelvis[1], 0);
  // a leg: the ankle goes to (x, y, z) in the body's frame, the knee forward, the foot pitched (toes up +) and turned out
  function leg(s, x, y, z, pitch = 0, out = 0.09) {
    const th = s < 0 ? B.thL : B.thR, i = 1 / rig.scale;
    v2.set(x * i, y * i, z * i).sub(pos); q1.copy(T[0]).invert(); v2.applyQuaternion(q1).sub(hipsOf(s));
    const d = Math.min(THIGH + SHIN - 0.0015, Math.max(0.2, v2.length())); v2.normalize();
    const a = Math.acos(Math.min(1, Math.max(-1, (THIGH * THIGH + d * d - SHIN * SHIN) / (2 * THIGH * d)))), k = Math.PI - Math.acos(Math.min(1, Math.max(-1, (THIGH * THIGH + SHIN * SHIN - d * d) / (2 * THIGH * SHIN))));
    const rz = Math.asin(Math.min(0.9, Math.max(-0.9, v2.x))), rx = Math.atan2(-v2.z, -v2.y);
    T[th].setFromAxisAngle(X, rx).multiply(q1.setFromEuler(e.set(0, 0, rz))).multiply(q2.setFromAxisAngle(X, a));
    T[th + 1].setFromAxisAngle(X, -k);
    q1.copy(T[0]).multiply(T[th]).multiply(T[th + 1]).invert();
    T[th + 2].copy(q1).multiply(q2.setFromEuler(e.set(pitch, -s * out, 0, 'YXZ'))); e.order = 'XYZ';
  }
  // an arm: the wrist goes to (x, y, z) in the body's frame, the elbow toward (px, py, pz)
  function arm(s, x, y, z, px, py, pz) {
    const ua = s < 0 ? B.uaL : B.uaR, i = 1 / rig.scale, a = REST.upper, b = REST.fore;
    q3.copy(T[0]).multiply(T[1]).multiply(T[2]);                                     // the chest's turn, and the shoulder's place
    v3.set(0, REST.spine[1] - REST.pelvis[1], 0).applyQuaternion(T[0]).add(pos);
    v3.add(v4.set(0, REST.chest[1] - REST.spine[1], 0).applyQuaternion(q1.copy(T[0]).multiply(T[1])));
    v3.add(v4.set(s * REST.shoulder[0], REST.shoulder[1] - REST.chest[1], REST.shoulder[2]).applyQuaternion(q3));
    q3.invert(); v2.set(x * i, y * i, z * i).sub(v3).applyQuaternion(q3); v5.set(px, py, pz).applyQuaternion(q3);
    const d = Math.min(a + b - 0.002, Math.max(0.12, v2.length())); v2.normalize();
    v5.addScaledVector(v2, -v5.dot(v2)).normalize();
    const ca = Math.min(1, Math.max(-1, (a * a + d * d - b * b) / (2 * a * d))), sa = Math.sqrt(1 - ca * ca);
    v3.copy(v2).multiplyScalar(ca).addScaledVector(v5, sa);                               // upper arm direction
    v4.copy(v2).multiplyScalar(d).addScaledVector(v3, -a).normalize();                     // forearm direction
    const flex = Math.acos(Math.min(1, Math.max(-1, v3.dot(v4))));
    v4.addScaledVector(v3, -v4.dot(v3)); if (v4.lengthSq() < 1e-6) v4.copy(v5).negate(); v4.normalize().negate(); v3.negate();
    v5.crossVectors(v3, v4); T[ua].setFromRotationMatrix(m4.makeBasis(v5, v3, v4)); T[ua + 1].setFromAxisAngle(X, flex); T[ua + 2].identity();
  }

  function step(u, L, duty, run) { // one foot's path: [forward, height, pitch], u: 0 at touch-down
    const loss1 = 0.12 * mix(0.4, 0.1, run), loss2 = 0.38 * mix(0.4, 0.2, run), sum = L * (1 - loss1 - loss2), Af = sum * mix(0.45, 0.4, run), Ab = sum - Af, end = mix(0.085, 0.13, run);
    if (u < duty) {
      const s = u / duty, w = s < 0.12 ? s * (1 - loss1 / 0.12) : s < 0.62 ? s - loss1 : 0.62 - loss1 + (s - 0.62) * (1 - loss2 / 0.38);
      k3[0] = Af - L * w; k3[1] = REST.ankle + end * sm(0.55, 1, s) ** 1.3; k3[2] = s < 0.14 ? mix(0.3, 0.02, run) * (1 - s / 0.14) : -mix(0.72, 0.9, run) * sm(0.6, 1, s);
    } else {
      const s = (u - duty) / (1 - duty), x = sm(0, 1, s) * 0.55 + s * 0.45;
      k3[0] = -Ab + sum * x; k3[1] = REST.ankle + end * (1 - sm(0, 0.75, s)) + Math.sin(Math.PI * Math.min(1, s * 1.06)) ** 1.2 * mix(0.055, 0.12 + 0.2 * Math.min(1, L), run) * (run > 0.5 ? 1.15 - 0.5 * s : 1);
      k3[2] = mix(-mix(0.72, 0.9, run) - mix(0, 0.35, run) * Math.sin(Math.PI * Math.min(1, s * 1.8)), mix(0.3, 0.05, run), sm(0.15, 0.9, s));
    }
    return k3;
  }

  function stand(p) { // standing, walking, running, ready to play
    const v = p.speed ?? 0, t = (p.t ?? 0) + seed, g = sm(0.05, 0.6, v), run = sm(2.0, 3.1, v), fast = sm(3, 6.2, v), ph = p.phase || 0, ready = p.stance || 0, [mx, mz] = p.move || [0, -1];
    const C = strideOf(Math.max(0.4, v)), duty = mix(mix(0.62, 0.4, run), 0.31, fast), L = C * duty, land = p.land || 0;
    const c1 = Math.cos(ph * TAU), bob = Math.cos((ph - duty / 2) * TAU * 2);
    const sway = Math.sin(t * 0.55) * (1 - g) * (1 - ready), breath = Math.sin(t * 1.7);
    pos.set(REST.pelvis[0] + 0.022 * sway + 0.014 * g * (1 - run) * Math.sin((ph - duty / 2 + 0.25) * TAU), REST.pelvis[1] - g * mix(0.034, 0.062, run) + g * bob * mix(0.019, -0.034, run) - 0.004 * Math.abs(sway) - 0.1 * ready * (1 - 0.4 * g) - 0.17 * land, 0.02 * ready);
    const fwd = Math.abs(mz) > 0.5 ? -Math.sign(mz) : 0;
    set(B.pelvis, -0.02 * g - 0.06 * run - 0.12 * ready - 0.25 * land, -0.11 * c1 * g * fwd, 0.03 * sway - 0.035 * g * Math.sin((ph - duty / 2 + 0.25) * TAU));
    set(B.spine, -0.02 * g - 0.05 * run - 0.05 * fast - 0.1 * ready - 0.12 * land, 0.1 * c1 * g * fwd, -0.025 * sway);
    set(B.chest, 0.008 * breath - 0.03 * run - 0.05 * fast - 0.08 * ready, 0.12 * c1 * g * fwd, -0.01 * sway);
    const look = p.look || 0, idleLook = (Math.sin(t * 0.37) * Math.sin(t * 0.23 + 1.3)) * 0.4 * (1 - g) * (1 - ready);
    set(B.neck, 0.05 * g + 0.07 * run + 0.13 * ready, (look + idleLook) * 0.45 - 0.05 * c1 * g * fwd); set(B.head, 0.02 * breath * (1 - g) + 0.05 * run + 0.12 * ready + 0.05 * fast, (look + idleLook) * 0.55 - 0.05 * c1 * g * fwd);
    for (const s of [-1, 1]) {
      const a = s * c1, amp = g * mix(0.4, 0.72, run) * (1 - 0.6 * ready), z = s * (0.075 + 0.025 * (1 - g) + 0.12 * run + 0.16 * ready), k = s < 0 ? 6 : 9;
      set(k, (a > 0 ? a : a * 0.95) * amp * fwd + 0.03 - 0.1 * run + 0.55 * ready + (p.carry && s > 0 ? 0.25 : 0), s * 0.12 * run + s * 0.1 * (1 - g), z);
      set(k + 1, 0.2 + 0.02 * breath + 0.16 * g + (0.16 * a) * g + mix(0, 1.05, run) + 0.75 * ready * (1 - 0.5 * run) + (p.carry && s > 0 ? 0.5 : 0)); set(k + 2, 0.08, 0, 0);
      const [f, h, pitch] = step((ph + (s > 0 ? 0.5 : 0)) % 1, L, duty, run);
      const width = mix(REST.hip[0] + 0.022, 0.066, g * (1 - 0.35 * ready)) + 0.13 * ready * (1 - 0.7 * g), rest = 0.012 * s * (1 - g);
      leg(s, s * width + mx * f * g, REST.ankle + (h - REST.ankle) * g, mz * f * g + rest, pitch * g * Math.max(0.2, Math.abs(mz)), mix(0.1, 0.06, g));
    }
  }
  function talk(t) { // hands that talk along, now one, now the other
    const a = Math.max(0, Math.sin(t * 0.9)), b = Math.max(0, Math.sin(t * 0.9 + 2.6));
    T[9].slerp(q1.setFromEuler(e.set(0.55 + 0.12 * Math.sin(t * 5), 0.1, 0.16)), 0.9 * a); T[10].slerp(q1.setFromEuler(e.set(1.25 + 0.25 * Math.sin(t * 5.6), 0, 0)), 0.9 * a);
    T[6].slerp(q1.setFromEuler(e.set(0.5 + 0.12 * Math.sin(t * 4.6), -0.1, -0.16)), 0.9 * b); T[7].slerp(q1.setFromEuler(e.set(1.2 + 0.25 * Math.sin(t * 5.1), 0, 0)), 0.9 * b);
    T[B.head].multiply(q1.setFromEuler(e.set(0.05 * Math.sin(t * 2.1), 0, 0.04 * Math.sin(t * 1.3))));
  }
  // a wave: the arm swings out and up with a little overshoot, the elbow stays beside the shoulder and the forearm goes
  // from side to side over it, the hand trailing behind. The swings start wide, die away as the arm comes down, and the
  // whole body goes along: shoulder up, weight on the other leg, head tilted toward the hand.
  function wave(w, dt) {
    // up in a third of a second, down in half a second, whatever way the signal comes (yours, or over the net)
    lift = w >= waveWas && w > 0.02 ? Math.min(1, lift + dt / 0.34) : Math.max(0, lift - dt / 0.5); waveWas = w; if (!lift) { waved = 0; return; }
    waved += dt; const up = sm(0, 1, lift), t = waved, over = 0.16 * Math.exp(-t * 5) * Math.sin(Math.min(t, 0.63) * 5), a = t * 11.5 - 1.1, wide = 0.5 * sm(0.12, 0.4, t) * up * (0.82 + 0.18 * Math.cos(t * 1.7));
    const s = Math.sin(a) * wide, lag = Math.sin(a - 0.95) * wide;
    aim(v3.set(0.72, -0.14 + over + 0.05 * Math.sin(a + 0.5) * wide, -0.46), v4.set(0.16 + s, 1, -0.16)); T[B.uaR].slerp(q1, up); T[B.faR].slerp(q2, sm(0.1, 1, lift));
    T[B.haR].slerp(q3.setFromEuler(e.set(0.12, 0.05, -0.75 * lag)), up);
    T[B.chest].multiply(q1.setFromEuler(e.set(-0.02 * up, 0.07 * up + 0.05 * s, 0.075 * up + 0.05 * s)));
    T[B.neck].multiply(q1.setFromEuler(e.set(0.03 * up, -0.05 * up, -0.04 * up))); T[B.head].multiply(q1.setFromEuler(e.set(0.05 * up * Math.max(0, Math.sin(t * 3.4)), -0.07 * up, -0.09 * up - 0.05 * s)));
  }
  // the right arm along two directions in the chest's frame: q1 gets the upper arm, q2 the elbow
  function aim(upper, fore) {
    upper.normalize(); fore.normalize(); const flex = Math.acos(Math.min(1, Math.max(-1, upper.dot(fore))));
    fore.addScaledVector(upper, -fore.dot(upper)).normalize().negate(); upper.negate();
    v5.crossVectors(upper, fore); q1.setFromRotationMatrix(m4.makeBasis(v5, upper, fore)); q2.setFromAxisAngle(X, flex);
  }
  // the gestures: the back and head turn along, then the hands go to a place given for somebody of 1.82 m who stands up
  // straight. That place moves along with the chest, so it is right in every pose: sitting, leaning back, on a bike.
  // w fades each in and out over whatever the body was doing
  const arms = Array.from({ length: 6 }, () => new THREE.Quaternion()), bent = [0, 1, 2].map(() => new THREE.Quaternion()), was = new THREE.Vector3(), g1 = new THREE.Vector3(), g2 = new THREE.Vector3(), g3 = new THREE.Vector3(), r1 = new THREE.Quaternion(), r2 = new THREE.Quaternion(), LOW = REST.spine[1] - REST.pelvis[1], HIGH = REST.chest[1] - REST.spine[1];
  const turn = (b, x, y = 0, z = 0) => { q1.setFromEuler(e.set(x, y, z)); T[b].multiply(q1); if (b < 3) bent[b].multiply(q1); };
  const chestOf = (Q, at, turned) => { at.add(g3.set(0, LOW, 0).applyQuaternion(Q[0])); turned.copy(Q[0]).multiply(Q[1]); at.add(g3.set(0, HIGH, 0).applyQuaternion(turned)); turned.multiply(Q[2]); return at; };
  function reach(s, x, y, z, px, py, pz, level = false) { // level: the height goes along with the chest, the direction does not
    chestOf(bent, g1.copy(pos).sub(was).add(g2.set(...REST.pelvis)), r1); g2.set(x, y, z).sub(g1); chestOf(T, g1.copy(pos), r2); r2.multiply(r1.invert()); const pole = v4.set(px, py, pz); if (!level) { g2.applyQuaternion(r2); pole.applyQuaternion(r2); }
    g2.add(g1).multiplyScalar(rig.scale); arm(s, g2.x, g2.y, g2.z, pole.x, pole.y, pole.z);
  }
  const feet = (w, wide = 0.114) => { for (const s of [-1, 1]) leg(s, s * mix(0.114, wide, w), REST.ankle, 0.012 * s); };
  const DO = [null,
    (t, w, up) => { // cheer: both fists up, with little jumps
      const j = Math.abs(Math.sin(t * 6.6)), p = Math.sin(t * 13.2) * 0.05; if (up) pos.y += 0.13 * j * w; turn(B.chest, 0.1 * w); turn(B.head, 0.16 * w);
      for (const s of [-1, 1]) reach(s, s * 0.31, 1.86 + p, -0.1, s * 0.9, 0.1, 0.2);
    },
    (t, w) => { // clap
      const g = 0.5 + 0.5 * Math.cos(t * 17), y = 1.27 + 0.015 * Math.sin(t * 3); turn(B.chest, -0.03 * w, 0, 0.02 * Math.sin(t * 3) * w); turn(B.head, 0.05 * Math.sin(t * 4) * w);
      for (const s of [-1, 1]) { reach(s, s * (0.04 + 0.12 * g), y, -0.33, s * 0.55, -1, 0.35); T[s < 0 ? B.haL : B.haR].setFromEuler(e.set(0.1, 0, s * 0.3 * g)); }
    },
    (t, w) => { // dance: from foot to foot, first with the fists, then with an arm in the air
      const a = t * TAU, b = Math.sin(a), d = Math.cos(2 * a), hi = sm(3.8, 4.4, t) * (1 - sm(7.8, 8.4, t));
      pos.x += 0.055 * b * w; pos.y -= (0.035 + 0.022 * d) * w; turn(B.pelvis, -0.05 * w, 0.2 * b * w, 0.1 * b * w); turn(B.spine, -0.03 * w, -0.12 * b * w, -0.07 * b * w); turn(B.chest, 0.04 * d * w, -0.2 * b * w, -0.08 * b * w); turn(B.head, (0.1 * d - 0.03) * w, 0.12 * b * w, 0.06 * b * w);
      for (const s of [-1, 1]) {
        const lift = Math.max(0, -s * b); leg(s, s * mix(0.114, 0.15, w), REST.ankle + 0.075 * lift * w, 0.012 * s - 0.05 * lift * w, -0.35 * lift * w);
        const beat = Math.sin(a * 2 + s * 0.9), up = s > 0 ? hi : hi * 0.35; reach(s, s * mix(0.25 + 0.03 * beat, 0.24 + 0.13 * b * s, up), mix(1.2 + 0.09 * beat, 1.9 + 0.04 * beat, up), mix(-0.32 + 0.05 * beat, -0.12, up), s * 0.9, -0.45, 0.3);
      }
    },
    (t, w, up) => { // laugh: head back, then doubled up with the hands on the belly; less deep when the knees are in the way
      const q = Math.sin(t * 21) * 0.028 * w, back = 1 - sm(0.5, 1, t) * (1 - sm(1.9, 2.4, t)), deep = up ? 0.2 : 0.09, high = up ? 0 : 0.075; turn(B.spine, (mix(-deep, 0.05, back) + q) * w); turn(B.chest, (mix(-deep, 0.08, back) + q) * w); turn(B.neck, mix(-0.05, 0.2, back) * w); turn(B.head, (mix(-0.1, 0.24, back) + q * 1.5) * w, 0, 0.05 * Math.sin(t * 5) * w);
      const lean = (1 - back) * deep / 0.2; for (const s of [-1, 1]) { reach(s, s * 0.075, 1.09 + high - 0.03 * lean + (s < 0 ? -0.05 : 0.02), -0.185 - 0.07 * lean, s * 0.9, -0.3, -0.05); T[s < 0 ? B.haL : B.haR].setFromEuler(e.set(0.2, 0, 0)); }
    },
    (t, w) => { // shrug
      const u = sm(0.05, 0.4, t), y = 1.15 + 0.05 * u; turn(B.chest, 0.05 * w); turn(B.neck, -0.04 * w, 0, 0.05 * w); turn(B.head, 0.06 * w, 0.06 * Math.sin(t * 5) * w, 0.17 * w);
      for (const s of [-1, 1]) { reach(s, s * 0.44, y, -0.24, s * 0.55, -0.85, 0.35); T[s < 0 ? B.haL : B.haR].setFromEuler(e.set(0.5, -s * 1.7, 0)); }
    },
    (t, w) => { // a hand over the face, the head shaking slowly; wherever you were looking, the face comes to the hand
      const n = Math.sin(t * 4.2) * 0.13 * sm(0.5, 0.9, t); for (const b of [B.neck, B.head]) T[b].slerp(r1.identity(), w); turn(B.spine, -0.05 * w); turn(B.chest, -0.08 * w); turn(B.neck, -0.16 * w, n * 0.5 * w); turn(B.head, -0.24 * w, n * w);
      reach(1, 0.055, 1.545, -0.205, 0.75, -1, -0.2); T[B.haR].setFromEuler(e.set(0.35, 0, 0.12));
    },
    (t, w) => { // point straight ahead
      const k = 0.03 * Math.sin(Math.min(t, 1.4) * 9) * (1 - sm(0.9, 1.4, t)); turn(B.chest, 0, 0.12 * w); turn(B.head, 0.02 * w, -0.1 * w);
      reach(1, 0.13, 1.45, -0.62 - k, 0.7, -0.6, 0.2, true); T[B.haR].setFromEuler(e.set(0, 0, 0));
    },
    (t, w) => { // a deep bow, one arm in front, one behind
      const d = sm(0.1, 0.75, t) * (1 - sm(1.5, 2.1, t)) * w; pos.z += 0.1 * d; pos.y -= 0.02 * d; turn(B.pelvis, -0.5 * d); turn(B.spine, -0.28 * d); turn(B.chest, -0.2 * d); turn(B.neck, -0.12 * d); turn(B.head, -0.1 * d); feet(w, 0.1);
      reach(1, -0.03, mix(1.1, 1, d), mix(-0.19, -0.27, d), 0.85, -0.4, 0.1); reach(-1, -0.1, 1.02, 0.2, -0.8, 0.1, 0.45);
    }];
  function emote(k, t, m) {
    const E = EMOTES[k], w = sm(0, 0.24, t) * (1 - sm(E.time - EMOTE_END, E.time, t)); if (!DO[k] || w <= 0) return;
    for (let i = 0; i < 6; i++) arms[i].copy(T[6 + i]); for (const q of bent) q.identity(); was.copy(pos); DO[k](t, w, m === 'walk'); for (let i = 0; i < 6; i++) T[6 + i].copy(arms[i].slerp(T[6 + i], w));
  }
  function sitOn(h, t, knees = 0.42) { // on a seat h metres up
    pos.set(0, h + 0.1, 0.06); set(B.pelvis, 0.12); set(B.spine, -0.06); set(B.chest, 0.01 * Math.sin(t * 1.6) - 0.03);
    leg(-1, -0.13, REST.ankle, -knees + 0.03, 0, 0.12); leg(1, 0.12, REST.ankle, -knees - 0.05, 0.02, 0.15);
    arm(-1, -0.13, h + 0.21, -0.22, -0.6, -0.3, 0.6); arm(1, 0.11, h + 0.21, -0.25, 0.6, -0.3, 0.6);
    set(B.neck, -0.04, Math.sin(t * 0.3) * 0.25); set(B.head, 0.02 + Math.sin(t * 0.43) * 0.05, Math.sin(t * 0.3) * 0.25);
  }

  const poses = {
    walk: stand,
    air(p) { // up: arms and knees lifted; down: legs reaching for the ground
      const up = sm(-3, 4, p.vy ?? 0);
      pos.set(0, REST.pelvis[1], 0); set(B.pelvis, -0.1); set(B.spine, -0.08); set(B.chest, -0.05); set(B.neck, 0.05); set(B.head, 0.06);
      for (const s of [-1, 1]) {
        const k = s < 0 ? 6 : 9; set(k, mix(0.1, 0.9, up) * (s < 0 ? 1 : 0.7), 0, s * mix(0.75, 0.35, up)); set(k + 1, mix(0.5, 1.0, up)); set(k + 2);
        leg(s, s * 0.1, mix(0.13, 0.33, up) + (s < 0 ? 0.1 * up : 0), s < 0 ? mix(-0.1, -0.26, up) : mix(0.06, 0.16, up), mix(-0.25, -0.5, up));
      }
    },
    bike(p) { // feet on the pedals, hands on the grips, looking ahead
      const a = (p.crank || 0) * TAU, push = Math.sin(a), hard = sm(5, 9, p.speed ?? 0), i = 1 / rig.scale;
      pos.set(0.012 * push - 0.05 * (p.halt || 0), 0.955 * i + 0.012 - 0.02 * (p.halt || 0), 0.15 * i - 0.05 * (p.halt || 0)); set(B.pelvis, -0.1 - 0.05 * hard, 0.03 * push, 0.035 * push); set(B.spine, -0.1 - 0.14 * hard); set(B.chest, -0.07 - 0.12 * hard, -0.02 * push, -0.025 * push);
      set(B.neck, 0.12 + 0.14 * hard, (p.look || 0) * 0.5); set(B.head, 0.12 + 0.14 * hard, (p.look || 0) * 0.5);
      for (const s of [-1, 1]) {
        const y = 0.3 + s * 0.17 * Math.cos(a), z = 0.02 - s * 0.17 * Math.sin(a), pitch = 0.02 - 0.24 * Math.cos(Math.atan2(z - 0.02, y - 0.3) + 0.6);
        const h = s < 0 ? sm(0, 1, p.halt || 0) : 0; leg(s, mix(s * 0.1, s * 0.27, h), mix(y + 0.095, REST.ankle * rig.scale, h), mix(z + 0.075, -0.06, h), mix(pitch, 0, h), 0.05 + 0.15 * h); // standing still: one foot on the ground
        arm(s, s * 0.262, 1.07, -0.315, s * 0.75, -0.6, 0.35); T[s < 0 ? 8 : 11].setFromEuler(e.set(0.55, 0, 0));
      }
    },
    sit: p => sitOn(0.47, (p.t ?? 0) + seed),
    study(p) { // at a desk: hands on the keyboard, looking down at the screen, up again now and then
      const t = (p.t ?? 0) + seed, up = sm(0.55, 0.9, Math.sin(t * 0.21)); sitOn(0.47, t); set(B.spine, -0.12); set(B.chest, 0.01 * Math.sin(t * 1.6) - 0.08);
      for (const s of [-1, 1]) arm(s, s * 0.12, 0.8 + 0.008 * Math.sin(t * (9 + s)) * (1 - up), -0.36 + 0.012 * Math.sin(t * 3.1 + s), s * 0.7, -0.6, 0.35);
      set(B.neck, -0.16 + 0.16 * up, 0.45 * up * Math.sin(t * 0.33)); set(B.head, -0.2 + 0.2 * up, 0.35 * up * Math.sin(t * 0.33) + 0.05 * Math.sin(t * 0.4));
    },
    sitHigh(p) { // on top of a letter: legs dangle over the front edge
      const t = (p.t ?? 0) + seed; pos.set(0, 0.11, 0.06); set(B.pelvis, 0.1); set(B.spine, -0.05); set(B.chest, 0.01 * Math.sin(t * 1.6)); set(B.neck, -0.03, 0.2 * Math.sin(t * 0.3)); set(B.head, 0, 0.2 * Math.sin(t * 0.3));
      for (const s of [-1, 1]) { const w = Math.sin(t * 1.4 + s); set(s < 0 ? 12 : 15, 1.5, 0, s * 0.1); set(s < 0 ? 13 : 16, -1.32 + 0.22 * w); set(s < 0 ? 14 : 17, -0.2 - 0.1 * w); arm(s, s * 0.29, 0.06, 0.02, s * 0.5, 0.1, 0.8); }
    },
    sitGround(p) { // one leg out along the grass, the other knee up, leaning back on the hands
      const t = (p.t ?? 0) + seed; pos.set(0, 0.115, 0.04); set(B.pelvis, 0.3); set(B.spine, 0.02); set(B.chest, -0.06 + 0.01 * Math.sin(t * 1.6)); set(B.neck, -0.12, 0.3 * Math.sin(t * 0.27)); set(B.head, -0.1, 0.25 * Math.sin(t * 0.27));
      leg(-1, -0.15, 0.075, -0.79, 1.15, 0.25); leg(1, 0.13, REST.ankle, -0.44, 0.02, 0.1);
      arm(-1, -0.27, 0.055, 0.33, -0.4, 0.3, 0.9); arm(1, 0.27, 0.055, 0.31, 0.4, 0.3, 0.9); for (const k of [8, 11]) T[k].setFromEuler(e.set(-1.0, 0, 0));
    },
    lie(p) { // on the back, hands behind the head, one knee up
      const t = (p.t ?? 0) + seed; pos.set(0, 0.125, 0.1); set(B.pelvis, 1.52); set(B.spine, 0.02); set(B.chest, -0.02 + 0.012 * Math.sin(t * 1.4)); set(B.neck, -0.22); set(B.head, -0.12, 0.15 * Math.sin(t * 0.2));
      leg(-1, -0.14, 0.075, -0.72, 1.2, 0.3); leg(1, 0.12, REST.ankle, -0.45, 0.02, 0.1);
      arm(-1, -0.09, 0.09, 0.83, -1, 0, 0.35); arm(1, 0.09, 0.09, 0.83, 1, 0, 0.35);
    },
    climb(p) {
      const c = Math.sin((p.t ?? 0) * 8); pos.set(0.02 * c, REST.pelvis[1] - 0.02, 0.04); set(B.pelvis, -0.08, 0, 0.05 * c); set(B.spine, -0.05); set(B.chest, -0.04); set(B.neck, 0.2); set(B.head, 0.25);
      leg(-1, -0.12, 0.32 + 0.2 * c, -0.2, -0.3); leg(1, 0.12, 0.32 - 0.2 * c, -0.2, -0.3); arm(-1, -0.17, 1.66 - 0.17 * c, -0.26, -0.8, -0.3, 0.4); arm(1, 0.17, 1.66 + 0.17 * c, -0.26, 0.8, -0.3, 0.4);
    },
  };

  function pose(p, dt = 1 / 60) {
    if (p.speed === undefined) p.speed = p.run > 0 ? 2.9 + p.run * 3.3 : (p.k || 0) * 2.9;
    let m = p.mode || 'walk'; if (m === 'idle') m = 'walk'; if (!poses[m]) m = 'walk';
    if (m !== mode) {
      if (!first) { for (let i = 0; i < N; i++) from[i].copy(cur[i]); posFrom.copy(posCur); blend = 0; blendTime = m === 'air' ? 0.13 : mode === 'air' ? 0.12 : /sit|lie/.test(m + mode) ? 0.5 : 0.28; }
      mode = m;
    }
    T[B.lids].identity();
    poses[m](p);
    if (p.talk) talk((p.t ?? 0) + seed);
    if (p.emote && EMOTES[p.emote.k]) emote(p.emote.k, p.emote.t, m);
    wave(Math.min(1, p.wave || 0), dt);
    const A = p.act && ACTS[p.act.name];
    if (A) {
      const u = Math.min(1, Math.max(0, p.act.u)), w = sm(0, 0.12, u) * (1 - sm(0.8, 1, u)), legs = A.legs ? key(A.legs, u, k3)[0] : 0, right = A.rightLeg ? key(A.rightLeg, u, k3)[0] : 0;
      if (A.y) { const y = key(A.y, u, k3)[0]; pos.y += y; if (y < 0 && !A.legs) { for (const s of [-1, 1]) leg(s, s * 0.15, REST.ankle, s * 0.05, 0); } } // crouching keeps the feet where they are
      for (const n in A.keys) { const b = B[n], isLeg = b >= 12, z = isLeg ? Math.max(legs, b >= 15 ? right : 0) : w; if (z <= 0) continue; key(A.keys[n], u, k3); q1.setFromEuler(e.set(k3[0], k3[1], k3[2])); if (b <= 4) T[b].multiply(q2.identity().slerp(q1, z)); else T[b].slerp(q1, z); }
    }
    // blinking
    blink -= dt; if (blink < 0) blink = 1.8 + Math.random() * 4.2; if (blink < 0.16) T[B.lids].setFromAxisAngle(X, -1.05 * Math.sin(blink / 0.16 * Math.PI)); if (m === 'lie') T[B.lids].setFromAxisAngle(X, -1.05);
    // cross-fade, then on to the bones
    if (blend < 1) { blend = Math.min(1, blend + dt / blendTime); const k = sm(0, 1, blend); for (let i = 0; i < N; i++) cur[i].copy(from[i]).slerp(T[i], k); posCur.lerpVectors(posFrom, pos, k); } else { for (let i = 0; i < N; i++) cur[i].copy(T[i]); posCur.copy(pos); }
    for (let i = 0; i < N; i++) bones[i].quaternion.copy(cur[i]);
    bones[0].position.copy(posCur); first = false;
  }
  function hold(hand, obj) { const b = bones[hand === 'L' ? B.haL : B.haR]; for (const c of [...b.children]) b.remove(c); if (obj) b.add(obj); }
  return rig;
}
