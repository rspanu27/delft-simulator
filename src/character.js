// character.js: the people of campus (you, other players, students). One smooth skinned body per person, built from a
// look (build, height, skin, hair, clothes) as a single mesh with one draw call; every part is a loft of rings along a
// bone, weighted so elbows, knees and shoulders bend without gaps.
//
// Motion is worked out each frame from what the person is doing (rig.js holds the mathematics):
//   - walking and running place the feet: a foot on the ground moves back exactly as fast as the body moves forward,
//     so it never slides, and the knees, hips and arms follow from that
//   - cycling puts each foot on its pedal and each hand on its grip
//   - sitting, lying, climbing, jumping, waving and the sports strokes are poses on the same bones
//   - every change of mode cross-fades from the pose the body was in
// The model faces -z (north at yaw 0); its right hand is +x.
import * as THREE from 'three';
import { solidMaterial } from './look.js';
import { BONES, REST, makeRig, bindArms } from './rig.js';

export const SKINS = ['#f3d3bd', '#e8b996', '#c98e66', '#a86b45', '#7a4b2e', '#4f3121'];
export const HAIRS = ['#2b211c', '#4a3022', '#7a5232', '#b88a4e', '#e0c27e', '#9c3d22', '#8d8d8d', '#e8e2d8', '#1b2a4a', '#c64d8a'];
export const CLOTHES = ['#00A6D6', '#0C2340', '#e6e1d6', '#2b2b2e', '#c8452f', '#e3a23a', '#5a8f45', '#7d5ba6', '#e86f8e', '#6e7781', '#2f6e8f', '#f2d64b',
  '#3b5573', '#5d6143', '#7a2e3a', '#c9b28f', '#f5f4f0', '#17181a'];
export const HAIR_STYLES = ['Short', 'Long', 'Bun', 'Ponytail', 'Buzz', 'Cap', 'Curly', 'Bob', 'Swept', 'Headscarf', 'Beanie'];
export const TOP_STYLES = ['T-shirt', 'Hoodie', 'Long sleeve', 'Jacket', 'Shirt', 'Sports shirt'];
export const BOTTOM_STYLES = ['Trousers', 'Slim', 'Shorts', 'Skirt', 'Track pants'];
export const BUILDS = ['Regular', 'Slim', 'Broad', 'Curvy', 'Full'];
export const HEIGHTS = ['Average', 'Tall', 'Short'];
export const BEARDS = ['None', 'Stubble', 'Beard', 'Moustache'];
export const EXTRAS = ['None', 'Glasses', 'Backpack', 'Headphones', 'Scarf'];
const SCALE = [1, 1.06, 0.94];

export function defaultLook() {
  return { skin: 1, hair: 1, hairStyle: 0, top: 0, topStyle: 1, bottom: 12, bottomStyle: 0, shoes: 2, build: 0, height: 0, beard: 0, extra: 0, name: '' };
}
// a believable stranger: hair colours, clothes and builds that go together, weighted toward what people wear
export function randomLook(r = Math.random) {
  const of = a => a[Math.floor(r() * a.length)], fem = r() < 0.48, dyed = r() < 0.05;
  const skin = of([0, 0, 1, 1, 1, 2, 2, 3, 4, 5]);
  const hair = dyed ? of([5, 8, 9]) : skin >= 3 ? of([0, 0, 0, 1]) : of([0, 1, 1, 2, 2, 3, 3, 4, 5]);
  const hairStyle = fem ? of([1, 1, 1, 3, 3, 2, 7, 7, 6, 9, 0]) : of([0, 0, 0, 8, 8, 4, 6, 5, 10, 0]);
  return {
    skin, hair, hairStyle, top: of([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 13, 14, 15, 16, 16, 17]), topStyle: of([0, 0, 1, 1, 2, 3, 3, 4]),
    bottom: of([1, 3, 3, 12, 12, 12, 13, 15, 9, 17]), bottomStyle: fem ? of([0, 1, 1, 1, 3, 2]) : of([0, 0, 0, 1, 4, 2]), shoes: of([2, 16, 16, 3, 17, 1, 4, 14]),
    build: fem ? of([1, 3, 3, 0, 4]) : of([0, 0, 1, 2, 2, 4]), height: fem ? of([2, 2, 0, 0, 1]) : of([0, 0, 1, 1, 2]),
    beard: fem ? 0 : of([0, 0, 0, 1, 2, 3]), extra: of([0, 0, 0, 1, 1, 2, 2, 3, 4]), name: '',
  };
}

// ---------------------------------------------------------------- building the body
const lin = h => { const c = new THREE.Color(h); return [c.r, c.g, c.b]; };
const mul = (c, k) => [c[0] * k, c[1] * k, c[2] * k];
const mix1 = (a, b, t) => a + (b - a) * t;
const mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const sm = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const B = BONES;

class Sculpt {
  constructor() { this.P = []; this.C = []; this.I = []; this.SI = []; this.SW = []; }
  vert(x, y, z, c, w) { // w: [bone, bone, share of the second]
    this.P.push(x, y, z); this.C.push(c[0], c[1], c[2]);
    this.SI.push(w[0], w[1] ?? 0, 0, 0); this.SW.push(1 - (w[2] || 0), w[2] || 0, 0, 0);
    return this.P.length / 3 - 1;
  }
  // rings: arrays of points in order; joined into a skin, closed at the ends unless told otherwise
  skin(rings, capA = true, capB = true) { // rings: [[index, ...], ...]
    const I = this.I;
    for (let r = 0; r < rings.length - 1; r++) { const a = rings[r], b = rings[r + 1], n = a.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n; I.push(a[i], b[i], a[j], a[j], b[i], b[j]); } }
    const cap = (r, flip) => { const n = r.length; let x = 0, y = 0, z = 0; for (const i of r) { x += this.P[i * 3]; y += this.P[i * 3 + 1]; z += this.P[i * 3 + 2]; }
      const k = r[0], c = this.vert(x / n, y / n, z / n, [this.C[k * 3], this.C[k * 3 + 1], this.C[k * 3 + 2]], [this.SI[k * 4], this.SI[k * 4 + 1], this.SW[k * 4 + 1]]);
      for (let i = 0; i < n; i++) { const j = (i + 1) % n; if (flip) I.push(c, r[i], r[j]); else I.push(c, r[j], r[i]); } };
    if (capA) cap(rings[0], true); if (capB) cap(rings[rings.length - 1], false);
  }
  // a tube of rings running down: each ring { p: centre, rx, rz, w, c, e } with its own axes (u right, v forward)
  tube(list, n, { u = [1, 0, 0], v = [0, 0, 1], capA = true, capB = true, shade = null } = {}) {
    const rings = list.map((r, k) => {
      const out = [], U = r.u || u, V = r.v || v;
      for (let i = 0; i < n; i++) {
        const a = i / n * Math.PI * 2, e = r.e || 1, ca = Math.cos(a), sa = Math.sin(a);
        const x = Math.sign(ca) * Math.abs(ca) ** e * r.rx, z = Math.sign(sa) * Math.abs(sa) ** e * (sa < 0 && r.rf ? r.rf : r.rz);
        const q = [r.p[0] + U[0] * x + V[0] * z, r.p[1] + U[1] * x + V[1] * z, r.p[2] + U[2] * x + V[2] * z];
        out.push(this.vert(...q, shade ? shade(r.c, a, k, q) : r.c, typeof r.w === 'function' ? r.w(q) : r.w));
      }
      return out;
    });
    // wind the rings so that the skin faces out, whichever way the tube runs
    const a = list[0].p, b = list[list.length - 1].p, U = list[0].u || u, V = list[0].v || v;
    const run = (U[1] * V[2] - U[2] * V[1]) * (b[0] - a[0]) + (U[2] * V[0] - U[0] * V[2]) * (b[1] - a[1]) + (U[0] * V[1] - U[1] * V[0]) * (b[2] - a[2]);
    if (run > 0) rings.forEach(q => q.reverse());
    this.skin(rings, capA, capB);
    return rings;
  }
  // an ellipsoid patch: lat 0 (top) to 1 (bottom)
  ball(p, r, c, w, nu = 10, nv = 7, from = 0, to = 1, rot = null) {
    const rings = [], m = rot && new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)), t = new THREE.Vector3();
    for (let j = 0; j <= nv; j++) {
      const f = (from + (to - from) * j / nv) * Math.PI, ring = [], s = Math.max(1e-3, Math.sin(f));
      for (let i = 0; i < nu; i++) { const a = i / nu * Math.PI * 2; t.set(Math.cos(a) * s * r[0], Math.cos(f) * r[1], Math.sin(a) * s * r[2]); if (m) t.applyMatrix4(m); ring.push(this.vert(p[0] + t.x, p[1] + t.y, p[2] + t.z, c, w)); }
      rings.push(ring.reverse());
    }
    this.skin(rings, from > 0, to < 1);
  }
  geometry() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(this.SI, 4)); g.setAttribute('skinWeight', new THREE.Float32BufferAttribute(this.SW, 4));
    g.setIndex(this.I); g.computeVertexNormals();
    return g;
  }
}

const SHAPE = [ // shoulders, chest, waist, hips, belly, limbs, bust
  { sh: 1, ch: 1, wa: 1, hi: 1, be: 0, li: 1, bu: 0 }, { sh: 0.93, ch: 0.91, wa: 0.88, hi: 0.94, be: 0, li: 0.87, bu: 0.25 }, { sh: 1.1, ch: 1.1, wa: 1.05, hi: 1, be: 0, li: 1.13, bu: 0 },
  { sh: 0.92, ch: 0.95, wa: 0.88, hi: 1.09, be: 0, li: 0.97, bu: 1 }, { sh: 1.06, ch: 1.12, wa: 1.24, hi: 1.13, be: 0.035, li: 1.14, bu: 0.4 }];

// the skull and face as a deformed sphere: direction in, surface point out (head space: origin at the middle of the head)
const HEAD = [0, 1.656, -0.006];
function headPoint(x, y, z, grow = 0) { // unit direction; grow: how far outside the skin
  let rx = 0.0785, ry = 0.118, rz = 0.097;
  const low = sm(0.1, -0.95, y), back = sm(-0.1, 0.8, z), front = sm(0.1, -0.7, z);
  rx *= 1 - 0.3 * low * (1 - 0.35 * back); rz *= 1 + 0.07 * back * sm(-0.5, 0.4, y) - 0.34 * low * back - 0.06 * front * sm(0.2, 0.9, y);
  const q = [x * (rx + grow), y * (ry + grow), z * (rz + grow)];
  if (z < 0) {
    q[2] += 0.007 * Math.exp(-(((Math.abs(q[0]) - 0.031) / 0.017) ** 2) - ((q[1] - 0.006) / 0.013) ** 2);    // eye sockets
    q[2] -= 0.004 * Math.exp(-((q[0] / 0.022) ** 2) - ((q[1] + 0.094) / 0.018) ** 2);                          // chin
    q[2] -= 0.0025 * Math.exp(-(((Math.abs(q[0]) - 0.04) / 0.02) ** 2) - ((q[1] + 0.026) / 0.02) ** 2);         // cheeks
  }
  return q;
}
// the skin's depth at a point of the face (x, y in head space): walk the direction until it lands there
function faceZ(x, y) {
  let dx = x / 0.0785, dy = y / 0.118, z = -1;
  for (let k = 0; k < 7; k++) { const l = Math.hypot(dx, dy); z = -Math.sqrt(Math.max(0.02, 1 - l * l)); const q = headPoint(dx, dy, z); dx += (x - q[0]) / 0.0785; dy += (y - q[1]) / 0.118; }
  return headPoint(dx, dy, z)[2];
}

function sculpt(l, fine) {
  const S = new Sculpt(), sh = SHAPE[l.build % SHAPE.length] || SHAPE[0], N = fine ? 14 : 9, M = fine ? 10 : 7;
  const skin = lin(SKINS[l.skin % SKINS.length]), hair = lin(HAIRS[l.hair % HAIRS.length]), top = lin(CLOTHES[l.top % CLOTHES.length]);
  const bot = lin(CLOTHES[l.bottom % CLOTHES.length]), shoe = lin(CLOTHES[l.shoes % CLOTHES.length]), white = lin('#f4f2ec'), dark = lin('#1c1a1b');
  const ts = l.topStyle % TOP_STYLES.length, bs = (l.bottomStyle || 0) % BOTTOM_STYLES.length, hs = l.hairStyle % HAIR_STYLES.length, ex = (l.extra || 0) % EXTRAS.length;
  const longSleeve = ts !== 0 && ts !== 5, thick = ts === 1 ? 0.012 : ts === 3 ? 0.015 : ts === 4 ? 0.004 : 0.003;
  const inner = ts === 3 ? lin(['#f1efe9', '#2b2b2e', '#8fa1ad'][l.top % 3]) : top;

  // ---- torso: from the hem to the collar
  const tw = q => { // weights by height; the outer shoulder follows the arm a little
    const [x, y] = q;
    if (y > 1.33 && Math.abs(x) > 0.125) return [B.chest, x < 0 ? B.uaL : B.uaR, 0.42 * sm(0.125, 0.19, Math.abs(x)) * sm(1.33, 1.4, y)];
    if (y < 1.1) return [B.pelvis, B.spine, sm(0.98, 1.1, y)];
    return [B.spine, B.chest, sm(1.12, 1.27, y)];
  };
  const hem = ts === 4 ? 0.9 : ts === 1 || ts === 3 ? 0.885 : 0.895;
  const seat = Math.max(1, (sh.li + sh.hi) / 2); // broad legs need a wider hem, or the trousers show through it
  const T = [[hem, 0.174 * sh.hi, 0.128 * seat, 0.121 * seat, 0.004], [hem + 0.03, 0.174 * sh.hi, 0.125 * seat, 0.12 * seat + sh.be * 0.6, 0.003], [1.0, 0.155 * (sh.hi + sh.wa) / 2, 0.106, 0.108 + sh.be, 0],
    [1.08, 0.139 * sh.wa, 0.098, 0.104 + sh.be * 1.2, 0], [1.16, 0.142 * (sh.wa + sh.ch) / 2, 0.101, 0.107 + sh.be, 0.002], [1.24, 0.157 * sh.ch, 0.107, 0.114 + sh.bu * 0.014, 0.004], [1.3, 0.168 * sh.ch, 0.109, 0.116 + sh.bu * 0.03, 0.006],
    [1.36, 0.175 * (sh.ch + sh.sh) / 2, 0.106, 0.108 + sh.bu * 0.012, 0.008], [1.4, 0.176 * sh.sh, 0.094, 0.09, 0.01], [1.432, 0.156 * sh.sh, 0.08, 0.073, 0.012], [1.46, 0.112, 0.069, 0.06, 0.012], [1.482, 0.076, 0.06, 0.055, 0.01]];
  const stripe = ts === 5;
  S.tube(T.map(([y, rx, rz, rf, z], i) => ({ p: [0, y, z], rx: rx + thick * (i > 9 ? 0.3 : 1), rz: rz + thick * (i > 9 ? 0.3 : 1), rf: rf + thick * (i > 9 ? 0.3 : 1), w: tw, c: top, e: i < 9 ? 0.86 : 1 })), fine ? 20 : 12, {
    capA: true, capB: false, shade: (c, a, k, q) => {
      let o = c;
      if (ts === 4 && Math.sin(a) < -0.97) o = mul(c, 0.86);
      if (stripe && Math.abs(Math.cos(a)) > 0.9 && q[1] < 1.33) o = white;
      if ((ts === 1 || ts === 2) && k === 0) o = mul(c, 0.86);
      if (k === 0) o = mul(o, 0.8);
      return mul(o, 0.93 + 0.07 * sm(1.0, 1.35, q[1]) + (sh.bu > 0.5 && k === 5 && Math.sin(a) < -0.3 ? -0.05 : 0));
    } });
  // a panel lying on the front of the torso, from x0 to x1 (an open jacket's shirt, a button strip)
  const front = (x, y, out) => {
    let i = 1; while (i < T.length - 1 && T[i][0] < y) i++;
    const a = T[i - 1], b = T[i], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))), k = i > 9 ? 0.3 : 1, rx = mix1(a[1], b[1], t) + thick * k, rf = mix1(a[3], b[3], t) + thick * k, e = 0.86;
    return mix1(a[4], b[4], t) - rf * Math.max(0, 1 - Math.abs(x / rx) ** (2 / e)) ** (e / 2) - out;
  };
  const panel = (x0, x1, y0, y1, out, c, taper = 0) => {
    const rows = []; for (let j = 0; j <= 10; j++) { const y = mix1(y0, y1, j / 10), w = 1 - taper * sm(0.7, 1, j / 10), row = []; for (let i = 0; i <= 4; i++) { const x = mix1(x0, x1, i / 4) * w; row.push([x, y, front(x, y, out)]); } for (let i = 4; i >= 0; i--) row.push([row[i][0], y, row[i][2] + out + 0.004]); rows.push(row.map(q => S.vert(...q, c, tw(q)))); }
    S.skin(rows);
  };
  if (ts === 3) { panel(-0.047, 0.047, hem + 0.012, 1.475, 0.0022, inner, 0.25); for (const s of [-1, 1]) panel(s * 0.054 - 0.011, s * 0.054 + 0.011, hem + 0.002, 1.462, 0.008, mul(top, 0.86), 0.2); }
  if (ts === 4) panel(-0.011, 0.011, hem + 0.004, 1.47, 0.0028, mul(top, 0.9));
  if (ts === 1) { // hoodie: the hood lying on the back, a pocket, two cords
    S.tube([0, 1, 2, 3, 4, 5, 6].map(i => { const a = -2.5 + i * 5 / 6, r = 0.088; return { p: [Math.sin(a) * r, 1.468 - 0.014 * Math.cos(a) + 0.012, 0.03 + Math.cos(a) * r * 0.86], rx: 0.02 + 0.016 * Math.cos(a / 2) ** 2, rz: 0.026 + 0.026 * Math.cos(a / 2) ** 2, w: [B.chest], c: mul(top, 0.94), u: [Math.sin(a), 0, Math.cos(a)], v: [0, 1, 0] }; }), 8);
    S.tube([[-0.082, 0.02], [-0.06, 0.05], [0.06, 0.05], [0.082, 0.02]].map(([x, h]) => ({ p: [x, 1.02, -0.112 - sh.be * 1.1 + Math.abs(x) * 0.12], rx: h, rz: 0.012, w: [B.pelvis, B.spine, 0.6], c: mul(top, 0.9), u: [0, 1, 0], v: [0, 0, 1] })), 6);
    for (const s of [-1, 1]) S.tube([0, 1].map(i => ({ p: [s * (0.026 + i * 0.006), 1.445 - i * 0.1, -0.075 - i * 0.045 - sh.bu * 0.012 * i], rx: 0.0035, rz: 0.0035, w: [B.chest], c: white })), 5);
  }
  if (ts === 3 || ts === 4) for (const s of [-1, 1]) S.tube([[0.012, 0.004], [0.05, 0.02], [0.07, 0.05], [0.05, 0.075]].map(([x, z], i) => ({ p: [s * x, 1.482 - i * 0.002 + (i === 0 ? -0.02 : 0), -0.066 + z * 1.6], rx: 0.02, rz: 0.006, w: [B.chest], c: mul(top, 1.06), u: [0, 1, 0], v: [s * 0.6, 0, -0.8] })), 6);
  if (ts !== 1 && ts !== 3 && ts !== 4) S.tube([0, 1].map(i => ({ p: [0, 1.482 + i * 0.012, 0.01], rx: 0.072 - i * 0.004, rz: 0.06, rf: 0.056, w: [B.chest], c: mul(top, 0.86) })), N, { capA: false, capB: false });

  // ---- arms, bound a little away from the body (rig.js bindArms)
  for (const s of [-1, 1]) {
    const ua = s < 0 ? B.uaL : B.uaR, fa = s < 0 ? B.faL : B.faR, ha = s < 0 ? B.haL : B.haR, [J, d, out] = bindArms(s);
    const along = t => [J[0] + d[0] * t, J[1] + d[1] * t, J[2] + d[2] * t], li = sh.li, V = [0, 0, 1];
    const wArm = t => (t < 0.06 ? [ua, B.chest, 0.45 * (1 - sm(-0.03, 0.06, t))] : t < 0.34 ? [ua, fa, sm(0.23, 0.33, t)] : [fa, ha, sm(0.5, 0.56, t)]);
    const flesh = [[-0.05, 0.012], [-0.032, 0.034], [0.0, 0.048], [0.05, 0.052], [0.12, 0.047], [0.2, 0.041], [0.27, 0.037], [0.31, 0.038], [0.36, 0.038], [0.44, 0.031], [0.51, 0.0255], [0.545, 0.0265]];
    const cut = longSleeve ? 0.5 : ts === 5 ? 0.2 : 0.185;
    const top0 = cut - 0.06, j = flesh.findIndex(([t]) => t > top0), [t0, r0] = flesh[j - 1], [t1, r1] = flesh[j]; // the skin starts well inside the sleeve
    S.tube([[top0, mix1(r0, r1, (top0 - t0) / (t1 - t0))], ...flesh.slice(j)].map(([t, r]) => ({ p: along(t), rx: r * li * (t > 0.48 ? 0.86 : 1), rz: r * li, w: wArm(t), c: skin, u: out, v: V })), M);
    const sl = longSleeve ? [-0.05, -0.032, 0.0, 0.05, 0.1, 0.16, 0.23, 0.28, 0.32, 0.38, 0.45, 0.505, 0.522] : [-0.05, -0.032, 0.0, 0.05, 0.11, cut - 0.005, cut];
    S.tube(sl.map((t, i) => { const f = flesh.reduce((a, b) => (Math.abs(b[0] - t) < Math.abs(a[0] - t) ? b : a))[1], loose = longSleeve ? (ts === 2 ? 0.004 : ts === 4 ? 0.007 : 0.012) : 0.008 + 0.007 * sm(0.02, 0.18, t);
      const last = longSleeve && (ts === 1 || ts === 3) && i >= sl.length - 2 ? -0.004 : 0;
      return { p: along(t), rx: f * li + (loose + thick * 0.4) * (i < 2 ? 0.4 : 1) + last, rz: f * li * (i < 3 ? 1.12 : 1) + (loose + thick * 0.4) * (i < 2 ? 0.4 : 1) + last, w: wArm(t), c: longSleeve && i >= sl.length - 2 ? mul(top, 0.84) : stripe && i > 5 ? white : top, u: out, v: V }; }), M + 1, { capB: true });
    // the hand: palm, thumb and fingers with a relaxed curl
    const palm = [[0.54, 0.017, 0.024], [0.565, 0.0165, 0.033], [0.6, 0.0155, 0.038], [0.628, 0.0135, 0.036]];
    S.tube(palm.map(([t, a, b]) => ({ p: along(t), rx: a, rz: b, w: [ha], c: skin, u: out, v: V, e: 0.85 })), M);
    const inn = [-out[0], -out[1], -out[2]];
    const fing = (z, len, r) => S.tube([0, 0.5, 1].map(f => { const p = along(0.622 + len * f), k = 0.03 * f * f; return { p: [p[0] + inn[0] * k, p[1] + inn[1] * k, z + p[2]], rx: r * (1 - 0.25 * f), rz: r * (1 - 0.25 * f), w: [ha], c: f === 1 ? mul(skin, 1.02) : skin, u: out, v: V }; }), 5);
    if (fine) { fing(-0.027, 0.066, 0.0088); fing(-0.009, 0.075, 0.0092); fing(0.009, 0.07, 0.0088); fing(0.026, 0.056, 0.0078); } else S.tube([0, 0.5, 1].map(f => { const p = along(0.622 + 0.07 * f), k = 0.03 * f * f; return { p: [p[0] + inn[0] * k, p[1] + inn[1] * k, p[2]], rx: 0.011 - 0.004 * f, rz: 0.034 - 0.01 * f, w: [ha], c: skin, u: out, v: V }; }), 6);
    S.tube([0, 0.5, 1].map(f => { const p = along(0.565 + 0.055 * f); return { p: [p[0] + inn[0] * 0.012 * f, p[1] + inn[1] * 0.012 * f, p[2] - 0.028 - 0.022 * f], rx: 0.0105 - 0.003 * f, rz: 0.0105 - 0.003 * f, w: [ha], c: skin, u: out, v: V }; }), 5);
    if (s < 0 && fine && l.skin % 2 === 0) S.tube([0.515, 0.53].map(t => ({ p: along(t), rx: 0.0275 * li, rz: 0.031 * li, w: [fa, ha, 0.5], c: dark, u: out, v: V })), M); // a watch
  }

  // ---- hips and legs
  const legCol = bs === 3 ? skin : bot, waist = bs === 3 ? bot : bot;
  S.tube([[1.0, 0.146 * (sh.hi + sh.wa) / 2, 0.1], [0.95, 0.153 * sh.hi, 0.107], [0.9, 0.156 * sh.hi, 0.108], [0.865, 0.146 * sh.hi, 0.1], [0.83, 0.115 * sh.hi, 0.08]].map(([y, rx, rz], i) => ({ p: [0, y, 0.004], rx, rz, rf: rz * 0.96, w: [B.pelvis], c: i === 0 ? mul(waist, 0.8) : waist, e: 0.86 })), N, { capB: true });
  for (const s of [-1, 1]) {
    const th = s < 0 ? B.thL : B.thR, sn = s < 0 ? B.shL : B.shR, ft = s < 0 ? B.ftL : B.ftR, li = (sh.li + sh.hi) / 2, X = s * REST.hip[0];
    const w = y => (y > 0.78 ? [th, B.pelvis, 0.55 * sm(0.78, 0.95, y)] : y > 0.4 ? [th, sn, 1 - sm(0.45, 0.56, y)] : [sn, ft, 1 - sm(0.07, 0.12, y)]);
    const leg = [[0.93, 0.062, 0.088], [0.87, 0.075, 0.092], [0.8, 0.078, 0.088], [0.72, 0.074, 0.08], [0.65, 0.067, 0.071], [0.55, 0.056, 0.059], [0.5, 0.053, 0.057], [0.44, 0.05, 0.055], [0.36, 0.05, 0.058], [0.27, 0.043, 0.049], [0.186, 0.0345, 0.039], [0.183, 0.036, 0.041], [0.17, 0.033, 0.037], [0.1, 0.031, 0.036], [0.075, 0.034, 0.04]];
    const row = (y, rx, rz, c, z = 0) => ({ p: [X * (1 + 0.06 * sm(0.9, 0.1, y)), y, z + (y < 0.42 && y > 0.2 ? 0.006 : 0)], rx: rx * li, rz: rz * li, w: w(y), c });
    const shorts = bs === 2, bare = shorts || bs === 3;
    if (bare) S.tube(leg.filter(([y]) => y < (shorts ? 0.72 : 0.8)).map(([y, a, b]) => row(y, a, b, y < 0.185 ? white : skin)), M);
    if (!bare || shorts) {
      const ease = { 0: 0.009, 1: 0.003, 2: 0.012, 4: 0.012 }[bs] ?? 0.006;
      const rows = leg.filter(([y]) => !shorts || y >= 0.55).map(([y, a, b]) => {
        const straight = bs === 0 || bs === 4 ? 0.02 * sm(0.45, 0.15, y) : 0, cuff = bs === 4 && y < 0.12 ? -0.014 : 0; const ez = ease * (1 - sm(0.76, 0.9, y)); // close to the body under the shirt
        return row(Math.max(y, 0.076), a + ez + straight + cuff, b + ez + straight + cuff, legCol, 0.002);
      });
      S.tube(rows, M + 1, { shade: (c, a, k, q) => (bs === 4 && Math.cos(a) * s > 0.88 ? white : mul(c, (q[1] < 0.1 || (shorts && k === rows.length - 1) ? 0.84 : 1) * (0.94 + 0.06 * sm(0.3, 0.7, q[1])))) });
    }
    // the shoe: heel to toe, a pale sole under a coloured upper
    const Z = [[0.068, 0.026, 0.05], [0.055, 0.034, 0.074], [0.015, 0.037, 0.083], [-0.04, 0.04, 0.07], [-0.1, 0.046, 0.054], [-0.15, 0.044, 0.045], [-0.185, 0.031, 0.036]];
    const rings = Z.map(([z, hw, h]) => { const ring = []; const n = fine ? 12 : 8; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, y = Math.sin(a), sole = y < -0.05; ring.push(S.vert(X * 1.06 + s * (z < -0.08 ? 0.006 : 0) + Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.7 * (hw + (sole ? 0.004 : 0)), sole ? 0.002 + (y + 1) * 0.024 : 0.026 + y * (h - 0.026), z, sole ? white : z < -0.14 ? mul(shoe, 0.93) : shoe, [ft])); } return ring; });
    S.skin(rings);
    if (fine) for (let k = 0; k < 3; k++) S.tube([-1, 1].map(e => ({ p: [X * 1.06 + e * 0.018, 0.078 - k * 0.009, -0.03 - k * 0.022], rx: 0.0035, rz: 0.0035, w: [ft], c: white, u: [0, 1, 0], v: [0, 0, 1] })), 4); // laces
  }
  if (bs === 3) { // skirt: half follows the hips, half the thigh on that side
    const sw = q => (q[1] > 0.9 ? [B.pelvis] : [B.pelvis, q[0] < 0 ? B.thL : B.thR, 0.62 * sm(0.9, 0.62, q[1]) * sm(0, 0.05, Math.abs(q[0]))]);
    S.tube([[0.99, 0.15 * sh.hi, 0.107], [0.9, 0.168 * sh.hi, 0.12], [0.78, 0.186 * sh.hi, 0.142], [0.62, 0.205 * sh.hi, 0.165]].map(([y, rx, rz], i) => ({ p: [0, y, 0.004], rx, rz, w: sw, c: i === 3 ? mul(bot, 0.85) : bot })), fine ? 20 : 12, { capA: false, shade: (c, a) => mul(c, 0.92 + 0.08 * Math.cos(a * 10)) });
  }

  // ---- neck and head
  S.tube([[1.44, 0.07, 0.06], [1.49, 0.054, 0.054], [1.54, 0.05, 0.052], [1.6, 0.05, 0.054]].map(([y, a, b], i) => ({ p: [0, y, 0.012 - i * 0.001], rx: a * (sh.li + 1) / 2, rz: b, w: i === 0 ? [B.chest, B.neck, 0.4] : [B.neck, B.head, i * 0.3], c: mul(skin, i > 1 ? 0.86 : 0.95) })), N);
  const H = [B.head], at = q => [HEAD[0] + q[0], HEAD[1] + q[1], HEAD[2] + q[2]], nu = fine ? 26 : 16, nv = fine ? 20 : 12;
  // the bearded part of the face: jaw, chin and upper lip
  const beard = l.beard || 0, bearded = (x, y) => (beard === 1 || beard === 2 ? sm(-0.018, -0.04, y + (Math.abs(x) > 0.05 ? -0.028 : 0)) : 0);
  const headGrid = (grow, col, keep = null) => {
    const rings = [];
    for (let j = 0; j <= nv; j++) { const f = j / nv * Math.PI, ring = [], s = Math.max(1e-3, Math.sin(f)), y = Math.cos(f);
      for (let i = 0; i < nu; i++) { const a = i / nu * Math.PI * 2, x = Math.cos(a) * s, z = Math.sin(a) * s, g = grow(x, y, z), q = headPoint(x, y, z, g); ring.push(S.vert(...at(q), col(x, y, z, q, g), keep ? keep(q) : H)); }
      rings.push(ring.reverse()); }
    S.skin(rings, false, false);
  };
  const stub = mix(skin, hair, 0.35);
  headGrid(() => 0, (x, y, z, q) => {
    let c = skin;
    if (z < 0) { // a little warmth in the cheeks, shade in the sockets and under the lip
      c = mix(c, [Math.min(1, skin[0] * 1.04), skin[1] * 0.83, skin[2] * 0.8], 0.45 * Math.exp(-(((Math.abs(q[0]) - 0.042) / 0.017) ** 2) - ((q[1] + 0.028) / 0.017) ** 2));
      c = mul(c, 1 - 0.1 * Math.exp(-(((Math.abs(q[0]) - 0.031) / 0.017) ** 2) - ((q[1] - 0.012) / 0.012) ** 2));
      if (beard) c = mix(c, stub, bearded(q[0], q[1]) * (beard === 1 ? 0.55 : 0.8));
    }
    return mul(c, 1 - 0.16 * sm(-0.6, -1, y));
  });
  if (beard === 2) headGrid((x, y, z) => { const q = headPoint(x, y, z), b = z < 0.25 ? bearded(q[0], q[1]) : 0, lips = Math.exp(-((q[0] / 0.019) ** 2) - ((q[1] + 0.052) / 0.008) ** 2); return b * (1 - sm(0.3, 0.7, lips)) > 0.3 ? 0.0055 + 0.004 * sm(-0.05, -0.1, q[1]) : -0.01; }, (x, y, z) => mul(hair, 0.86 + 0.14 * Math.sin(x * 60 + y * 44)));
  const ey = 0.007, ex0 = 0.0305, ez = faceZ(ex0, ey);
  const iris = lin(['#3a2a1e', '#4a3420', '#4f7596', '#5f7a50', '#3a2a1e'][(l.hair * 3 + l.skin) % (l.skin < 2 ? 4 : 2)]);
  const lash = mul(hair, 0.35);
  for (const s of [-1, 1]) {
    const c = [HEAD[0] + s * ex0, HEAD[1] + ey, HEAD[2] + ez + 0.0068], n = fine ? 12 : 8;
    S.ball(c, [0.0155, 0.0118, 0.0122], white, H, n, 7);
    const disc = (r, z, col, dx = 0, dy = 0) => { const k = S.vert(c[0] + dx, c[1] + dy, c[2] - z - 0.0004, col, H), ring = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; ring.push(S.vert(c[0] + dx + Math.cos(a) * r, c[1] + dy + Math.sin(a) * r, c[2] - z + r * r * 34, col, H)); } for (let i = 0; i < n; i++) S.I.push(k, ring[(i + 1) % n], ring[i]); };
    disc(0.0074, 0.0121, iris, -s * 0.0012); disc(0.0037, 0.0126, dark, -s * 0.0012); disc(0.0015, 0.0131, white, -s * 0.0012 + 0.0022, 0.0026);
    // lids: the upper one is on its own bone, so eyes can blink
    S.ball(c, [0.0172, 0.0134, 0.0138], mul(skin, 0.9), [B.lids], n, 4, 0, 0.36, [-0.12, 0, 0]);
    S.ball(c, [0.0166, 0.013, 0.0134], mul(skin, 0.95), H, n, 3, 0.72, 1);
    if (fine) S.tube([-1, -0.4, 0.3, 1].map(t => ({ p: [c[0] + t * 0.0165, c[1] + 0.0052 - t * t * 0.0042 + 0.0006, c[2] - 0.0128 + t * t * 0.0082], rx: 0.0013, rz: 0.0016, w: [B.lids], c: lash, u: [0, 1, 0], v: [0, 0, 1] })), 4);
    // brow
    S.tube([-1, -0.3, 0.4, 1].map((t, i) => { const x = s * ex0 + t * 0.0175, y = 0.0295 + (t * s > 0 ? -0.002 : 0) + 0.0028 * (1 - t * t); return { p: [HEAD[0] + x, HEAD[1] + y, HEAD[2] + faceZ(x, y) - 0.0008], rx: [0.0022, 0.0036, 0.0034, 0.0016][s > 0 ? i : 3 - i], rz: 0.0022, w: H, c: mul(hair, 0.72), u: [0, 1, 0], v: [0, 0, 1] }; }), 5);
    // ear
    const ear = [HEAD[0] + s * 0.0785, HEAD[1] - 0.006, HEAD[2] + 0.008];
    S.ball(ear, [0.0085, 0.0285, 0.0165], mul(skin, 0.95), H, 9, 7, 0, 1, [0.12, s * 0.35, s * 0.1]); if (fine) S.ball([ear[0] + s * 0.0045, ear[1] + 0.003, ear[2] - 0.003], [0.006, 0.017, 0.009], mul(skin, 0.8), H, 7, 5, 0, 1, [0.12, s * 0.35, 0]);
  }
  // nose and mouth
  const nz = faceZ(0, 0.012), nose = [[0.014, 0.0052, 0.003], [0.0, 0.0062, 0.0085], [-0.013, 0.0085, 0.0145], [-0.0225, 0.0118, 0.0175], [-0.029, 0.0095, 0.009]];
  S.tube(nose.map(([y, hw, out]) => ({ p: [HEAD[0], HEAD[1] + y, HEAD[2] + nz + 0.003], rx: hw, rz: 0.004, rf: out + 0.003, w: H, c: y < -0.026 ? mul(skin, 0.8) : mul(skin, 1.0), e: 1.25 })), fine ? 10 : 7);
  const lip = mix(skin, lin('#a8483f'), l.skin > 3 ? 0.25 : 0.42), my = -0.0525;
  for (const [dy, h, c, out] of [[0.0034, 0.0029, mul(lip, 0.86), 0.002], [-0.0034, 0.0037, lip, 0.0028]]) S.tube([-1, -0.5, 0, 0.5, 1].map(t => { const x = t * 0.0205, y = my + dy * (1 - t * t) + t * t * 0.0042; return { p: [HEAD[0] + x, HEAD[1] + y, HEAD[2] + faceZ(x, y) + 0.0012], rx: h * (1 - t * t * 0.75), rz: 0.001, rf: out * (1 - t * t * 0.6) + 0.001, w: H, c, u: [0, 1, 0], v: [0, 0, 1] }; }), 6);
  S.tube([-1, 0, 1].map(t => { const x = t * 0.0195, y = my + t * t * 0.0042; return { p: [HEAD[0] + x, HEAD[1] + y, HEAD[2] + faceZ(x, y) - 0.0012 + t * t * 0.002], rx: 0.0009, rz: 0.0012, w: H, c: mul(lip, 0.42), u: [0, 1, 0], v: [0, 0, 1] }; }), 4);
  if (beard === 3) S.tube([-1, -0.5, 0, 0.5, 1].map(t => { const x = t * 0.024, y = -0.0405 - t * t * 0.007; return { p: [HEAD[0] + x, HEAD[1] + y, HEAD[2] + faceZ(x, y) - 0.001], rx: 0.0052 * (1 - t * t * 0.7), rz: 0.004, w: H, c: mul(hair, 0.85), u: [0, 1, 0], v: [0, 0, 1] }; }), 6);

  // ---- hair: a shell over the skull; where there is none it dips under the skin, so the hairline is their crossing
  const line = (x, y, z, drop = 0) => { // > 0 inside the hair
    const side = Math.abs(x), front = z < 0 ? 1 : 0;
    const edge = front ? 0.5 - 0.62 * sm(0.45, 0.98, side) + (side > 0.3 && side < 0.75 ? 0.04 : 0) : -0.12 - 0.62 * sm(0.0, 0.7, z);
    return y - (edge - drop);
  };
  const strands = (x, y, z, k = 1) => 0.86 + 0.2 * Math.sin(Math.atan2(x, z) * 17 * k + y * 9) * 0.5 + 0.12 * sm(0.2, 1, y);
  const shell = (vol, opt = {}) => headGrid((x, y, z) => { const e = line(x, y, z, opt.drop || 0); return e > 0 ? Math.min(vol(x, y, z), 0.004 + e * (opt.steep || 0.12)) : -0.012; }, (x, y, z) => mul(hair, strands(x, y, z)), opt.w);
  const chestW = q => (q[1] > -0.09 ? H : [B.head, B.chest, 0.75 * sm(-0.09, -0.2, q[1])]);
  const drape = (len, w0, back = 1.15) => { // hair falling behind the ears and down the back
    const n = fine ? 9 : 7, rings = [];
    for (let k = 0; k <= 6; k++) { const f = k / 6, y = 0.055 - f * len, ring = []; for (let i = 0; i < n; i++) { const a = (-0.5 + i / (n - 1)) * Math.PI * back, r = 1 + 0.06 * Math.sin(i * 2.4 + 1) * f; ring.push([Math.sin(a) * (0.083 + w0 * f - 0.018 * f * f) * r, y - 0.012 * Math.cos(i * 1.9) * f, Math.cos(a) * (0.096 + 0.012 * Math.sin(f * 3)) * r + 0.004]); }
      const inn = ring.map(([x, yy, z]) => [x * 0.84, yy, z * 0.8]).reverse(); rings.push([...ring, ...inn].map(q => S.vert(...at(q), mul(hair, 0.82 + 0.16 * Math.abs(Math.sin(q[0] * 130))), chestW(q)))); }
    S.skin(rings);
  };
  const swept = (x, y, z) => 0.012 + 0.014 * sm(0.3, 0.9, y) + 0.01 * sm(0.2, -0.7, z) * sm(0.3, 0.7, y) + 0.0035 * Math.sin(x * 24 + z * 9);
  if (hs === 0) shell(swept);
  else if (hs === 4) shell(() => 0.0042, { steep: 0.4 });
  else if (hs === 8) shell((x, y, z) => (y > 0.36 ? 0.018 + 0.026 * sm(0.4, 0.95, y) * (0.65 + 0.5 * sm(-0.5, 0.7, x)) + 0.004 * Math.sin(z * 26) : 0.005), { steep: 0.2 });
  else if (hs === 6) shell((x, y, z) => 0.032 + 0.012 * sm(0.2, 1, y) + 0.0075 * Math.sin(x * 23) * Math.sin(y * 21 + 1) * Math.sin(z * 22 + 2), { drop: 0.1, steep: 0.22 });
  else if (hs === 1) { shell((x, y, z) => 0.013 + 0.007 * sm(0.4, 1, y) - 0.004 * Math.exp(-((x * 9) ** 2)) , { drop: 0.03 }); drape(0.31, 0.03); }
  else if (hs === 7) { shell((x, y, z) => 0.016 + 0.006 * sm(0.3, 1, y), { drop: 0.06 }); drape(0.15, 0.022, 1.32); }
  else if (hs === 2) { shell(() => 0.0095); S.ball(at([0, 0.075, 0.105]), [0.038, 0.036, 0.036], mul(hair, 0.92), H, 10, 8); S.tube([0, 1].map(i => ({ p: at([0, 0.06 + i * 0.006, 0.083 + i * 0.012]), rx: 0.021, rz: 0.021, w: H, c: dark, u: [1, 0, 0], v: [0, 1, -0.6] })), 8); }
  else if (hs === 3) { shell(() => 0.01); S.tube([[0.06, 0.1, 0.017], [0.052, 0.128, 0.026], [0.015, 0.15, 0.031], [-0.05, 0.152, 0.029], [-0.12, 0.142, 0.023], [-0.18, 0.138, 0.009]].map(([y, z, r], i) => ({ p: at([0, y, z]), rx: r, rz: r * 0.85, w: i < 2 ? H : [B.head, B.chest, Math.min(0.55, (i - 1) * 0.14)], c: i === 0 ? dark : mul(hair, 0.84 + 0.05 * (i % 2)), u: [1, 0, 0], v: i < 2 ? [0, 1, 0.2] : [0, 0.2, 1] })), 9); }
  else if (hs === 5 || hs === 10) { // cap or beanie, the hair showing below it
    const cap = hs === 5 ? top : lin(CLOTHES[(l.top + 4) % CLOTHES.length]);
    shell(() => 0.0075, { steep: 0.3 });
    headGrid((x, y, z) => (y - (hs === 5 ? 0.36 + 0.02 * z : 0.27 - 0.1 * z) > 0 ? (hs === 5 ? 0.0165 : 0.019 + (y > 0.93 ? 0.006 : 0)) : -0.02), (x, y, z) => mul(cap, hs === 10 ? (y < 0.42 ? 0.8 : 0.92 + 0.08 * Math.sin(Math.atan2(x, z) * 22)) : 0.93 + 0.07 * Math.cos(Math.atan2(x, z) * 6)));
    if (hs === 5) S.tube([0, 0.35, 0.75, 1].map(f => ({ p: at([0, 0.05 - f * 0.013, -0.082 - f * 0.068]), rx: 0.077 * Math.sqrt(Math.max(0.12, 1 - f * f * 0.75)), rz: 0.004, w: H, c: mul(cap, 0.86), u: [1, 0, 0], v: [0, 1, 0] })), 10);
  } else if (hs === 9) { // headscarf: close round the face, folds at the neck
    const sc = lin(CLOTHES[(l.top + 7) % CLOTHES.length]);
    headGrid((x, y, z) => { const open = z < 0 && (x / 0.72) ** 2 + ((y + 0.12) / 0.74) ** 2 < 1; return open ? -0.02 : 0.016 + 0.004 * Math.sin(y * 13 + x * 4); }, (x, y, z) => mul(sc, 0.9 + 0.1 * Math.sin(y * 15 + x * 6)), q => (q[1] < -0.08 ? [B.head, B.neck, 0.5] : H));
    S.tube([[1.6, 0.076, 0.08], [1.545, 0.083, 0.086], [1.49, 0.108, 0.098], [1.44, 0.148, 0.114], [1.41, 0.15, 0.112]].map(([y, a, b], i) => ({ p: [0, y, 0.006], rx: a, rz: b, w: i < 1 ? [B.head, B.neck, 0.5] : i < 2 ? [B.neck] : [B.chest], c: mul(sc, i % 2 ? 0.88 : 1) })), N, { capA: false });
  }

  // ---- extras
  if (ex === 1) for (const s of [-1, 1]) { // glasses
    const c = [s * 0.0315, 0.006, faceZ(0.031, 0.006) - 0.012], R = 0.0205, seg = fine ? 14 : 9, loop = [];
    for (let i = 0; i <= seg; i++) { const a = i / seg * Math.PI * 2; loop.push({ p: at([c[0] + Math.cos(a) * R, c[1] + Math.sin(a) * R * 0.86, c[2] + Math.abs(Math.cos(a) * s > 0 ? Math.cos(a) : 0) * 0.005]), rx: 0.0018, rz: 0.0018, w: H, c: dark, u: [Math.cos(a), Math.sin(a), 0], v: [0, 0, 1] }); }
    S.tube(loop, 4);
    S.tube([0, 1].map(i => ({ p: at([s * (0.052 + i * 0.03), 0.01, c[2] + 0.004 + i * 0.09]), rx: 0.0016, rz: 0.0016, w: H, c: dark, u: [0, 1, 0], v: [1, 0, 0] })), 4);
    if (s > 0) S.tube([-1, 1].map(i => ({ p: at([i * 0.011, 0.01, c[2] - 0.001]), rx: 0.0017, rz: 0.0017, w: H, c: dark, u: [0, 1, 0], v: [0, 0, 1] })), 4);
  }
  if (ex === 2) { // backpack
    const bag = lin(['#2b3a4a', '#7a2e3a', '#3d4a35', '#1d1d20', '#b0812f'][(l.top + l.shoes) % 5]), bw = [B.chest, B.spine, 0.25];
    S.tube([[1.45, 0.07, 0.03], [1.425, 0.118, 0.062], [1.33, 0.134, 0.082], [1.18, 0.138, 0.09], [1.05, 0.132, 0.084], [1.02, 0.1, 0.06]].map(([y, a, b], i) => ({ p: [0, y, 0.115 + b * 0.95], rx: a, rz: b, w: bw, c: i === 0 ? mul(bag, 0.8) : bag, e: 0.6 })), 12);
    S.tube([[1.24, 0.09], [1.21, 0.1], [1.09, 0.1], [1.07, 0.085]].map(([y, a]) => ({ p: [0, y, 0.283], rx: a, rz: 0.028, w: bw, c: mul(bag, 0.84), e: 0.6 })), 10);
    for (const s of [-1, 1]) S.tube([[1.43, 0.12], [1.478, 0.045], [1.455, -0.05], [1.37, -0.108 - sh.bu * 0.014], [1.24, -0.118 - sh.bu * 0.02], [1.12, -0.07], [1.09, 0.08]].map(([y, z], i) => ({ p: [s * (i > 4 ? 0.152 : 0.098) * sh.sh, y, z], rx: 0.02, rz: 0.007, w: y > 1.2 ? [B.chest] : [B.spine], c: mul(bag, 0.72), u: [1, 0, 0], v: i < 2 || i > 4 ? [0, 1, 0] : [0, 0, 1] })), 6);
  }
  if (ex === 3) { // headphones
    S.tube(Array.from({ length: 9 }, (_, i) => { const a = -1.62 + i * 3.24 / 8; return { p: at([Math.sin(a) * 0.101, Math.cos(a) * 0.137 - 0.002, 0.008]), rx: 0.005, rz: 0.012, w: H, c: dark, u: [Math.sin(a), Math.cos(a), 0], v: [0, 0, 1] }; }), 6);
    for (const s of [-1, 1]) S.tube([0.078, 0.092, 0.106].map((x, i) => ({ p: at([s * x, -0.006, 0.008]), rx: 0.031 - (i === 2 ? 0.006 : 0), rz: 0.027 - (i === 2 ? 0.006 : 0), w: H, c: i ? dark : lin('#55555a'), u: [0, 1, 0], v: [0, 0, s] })), 10);
  }
  if (ex === 4 && hs !== 9) { const sc = lin(CLOTHES[(l.top + 5) % CLOTHES.length]); // scarf
    S.tube([[1.535, 0.068, 0.07], [1.51, 0.083, 0.086], [1.478, 0.09, 0.09], [1.45, 0.08, 0.078]].map(([y, a, b], i) => ({ p: [0, y, 0.002], rx: a, rz: b, w: [B.neck, B.chest, 0.4 + i * 0.2], c: mul(sc, i % 2 ? 0.88 : 1) })), N, { capA: false, capB: false });
    S.tube([[1.47, 0], [1.38, 0.004], [1.24, 0.01], [1.19, 0.01]].map(([y, dx], i) => ({ p: [0.035 + dx, y, -0.098 - thick - sh.bu * 0.024 * (i === 1 || i === 2 ? 1 : 0) - sh.be * 0.5], rx: 0.033, rz: 0.01, w: [B.chest], c: mul(sc, i === 3 ? 0.75 : 0.94) })), 6);
  }
  // a slightly larger head: friendlier, and easier to read from a distance
  for (let i = 0; i < S.P.length / 3; i++) if (S.SI[i * 4] === B.head || S.SI[i * 4] === B.lids) { const w = 1 - S.SW[i * 4 + 1], k = 1 + 0.075 * w; S.P[i * 3] *= k; S.P[i * 3 + 1] = 1.555 + (S.P[i * 3 + 1] - 1.555) * k; S.P[i * 3 + 2] *= k; }
  return S.geometry();
}

// ---------------------------------------------------------------- a person
let sharedMat = null;
const cache = new Map(); // same look, same mesh: students who come round again cost nothing
function geometryOf(l, fine) {
  const key = [fine ? 1 : 0, l.skin, l.hair, l.hairStyle, l.top, l.topStyle, l.bottom, l.bottomStyle || 0, l.shoes, l.build || 0, l.beard || 0, l.extra || 0].join();
  let g = cache.get(key);
  if (!g) { g = sculpt({ ...defaultLook(), ...l, bottomStyle: l.bottomStyle || 0, build: l.build || 0 }, fine); g.userData.key = key; g.userData.users = 0; cache.set(key, g); }
  g.userData.users++;
  return g;
}
function release(g) { if (g && --g.userData.users <= 0) { cache.delete(g.userData.key); g.dispose(); } }

export function createCharacter(look = defaultLook(), { fine = true } = {}) {
  sharedMat ||= solidMaterial({ glow: false });
  const root = new THREE.Group(), rig = makeRig();
  const mesh = new THREE.SkinnedMesh(new THREE.BufferGeometry(), sharedMat);
  mesh.castShadow = true; mesh.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.9, 0), 1.7); // every pose fits in here
  mesh.add(rig.bones[0]); mesh.updateMatrixWorld(true);
  mesh.bind(rig.skeleton, new THREE.Matrix4());
  root.add(mesh);
  let cur = null, geo = null;
  function setLook(l) {
    cur = { ...l };
    const g = geometryOf(l, fine); release(geo); geo = g; mesh.geometry = g;
    mesh.scale.setScalar(SCALE[(l.height || 0) % SCALE.length]); rig.scale = mesh.scale.x;
  }
  setLook(look);
  rig.pose({}, 0);
  return { root, mesh, rig, setLook, pose: (p, dt = 1 / 60) => rig.pose(p, dt), hold: (hand, obj) => rig.hold(hand, obj), get look() { return cur; },
    dispose() { release(geo); geo = null; rig.skeleton.dispose(); } };
}
