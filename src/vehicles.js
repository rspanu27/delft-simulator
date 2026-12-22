// vehicles.js: the shapes of cars, vans and buses. Each is a skin stretched over cross-sections from nose to tail
// (bonnet, windscreen, roof, tailgate), with wheels, lights and the yellow Dutch number plates. One merged geometry
// per type, painted per vehicle: aTint marks the parts that take the vehicle's own colour. They face -z, wheels on y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { prep, paint } from './look.js';

const GLASS = '#1d262d', TRIM = '#202326', RUBBER = '#17181a';
const fin = (g, tint, hex, glow = 0) => { const p = paint(prep(g), tint ? '#ffffff' : hex, glow); p.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count).fill(tint ? 1 : 0), 1)); return p; };
const box = (x, y, z, w, h, d, hex, glow = 0, tint = 0) => fin(new THREE.BoxGeometry(w, h, d).translate(x, y, z), tint, hex, glow);

// strips between cross-sections. st: [z, [[x, y], ...]] right-hand outlines, bottom to top; mirrored to the left
function skin(st, pick) {
  const by = new Map(), quad = (key, q) => { if (!by.has(key)) by.set(key, []); by.get(key).push(...[0, 1, 2, 0, 2, 3].flatMap(k => q[k])); };
  for (let i = 1; i < st.length; i++) { const [z0, a] = st[i - 1], [z1, b] = st[i];
    for (let k = 1; k < a.length; k++) { const key = pick(i, k); if (!key) continue;
      const q = [[a[k - 1][0], a[k - 1][1], z0], [a[k][0], a[k][1], z0], [b[k][0], b[k][1], z1], [b[k - 1][0], b[k - 1][1], z1]];
      quad(key, q); quad(key, q.map(([x, y, z]) => [-x, y, z]).reverse()); } }
  return [...by].map(([key, P]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return fin(g, key === 'body', key); });
}
let plain = false; // a plainer version for parked cars further away
const wheel = (x, z, r, w = 0.2) => { if (plain) return [fin(new THREE.CylinderGeometry(r, r, w, 9).rotateZ(Math.PI / 2).translate(x, r, z), 0, '#2a2c2e')]; const s = Math.sign(x); return [fin(new THREE.CylinderGeometry(r, r, w, 16).rotateZ(Math.PI / 2).translate(x, r, z), 0, RUBBER), fin(new THREE.CylinderGeometry(r * 0.64, r * 0.64, 0.02, 14).rotateZ(Math.PI / 2).translate(x + s * (w / 2 + 0.005), r, z), 0, '#a9aeb2'), ...[0, 1, 2, 3, 4].map(k => fin(new THREE.BoxGeometry(0.02, r * 1.1, 0.05).rotateX(k * Math.PI / 5).translate(x + s * (w / 2 + 0.012), r, z), 0, '#6d7276'))]; };

// W half width, belt and roof heights, and the z of: nose, bonnet end, windscreen top, roof end, tail
function car({ W = 0.89, L = 4.2, bonnet = 0.95, screen = 0.75, roofEnd = 1.35, belt = 0.92, roof = 1.47, wheelbase = 2.55, r = 0.32, boot = 0, plate = 1, high = 0 }) {
  const n = -L / 2, t = L / 2, lo = 0.24 + high, base = n + bonnet, top = base + screen, back = t - (L - bonnet - screen - 0.35) * 0 - (1.75 - roofEnd) - 0.35 - boot, cab = W - 0.2;
  const S = (z, w, yb, yt, w2 = w - 0.04, wr = null) => [z, [[w * 0.86, lo], [w, lo + 0.12], [w, yb - 0.12], [w2, yb], ...(wr === null ? [[w2 * 0.6, yt], [0, yt]] : [[wr, yt], [0, yt + 0.03]])]];
  const st = [S(n, W * 0.82, 0.62 + high, 0.64 + high), S(n + 0.14, W * 0.95, belt - 0.2, belt - 0.17), S(base - 0.03, W, belt, belt + 0.06), S(base, W, belt, belt + 0.07, W - 0.05, W - 0.1), S(top, W, belt + 0.02, roof - 0.03, W - 0.05, cab), S((top + back) / 2, W, belt + 0.03, roof, W - 0.05, cab), S(back, W, belt + 0.03, roof - 0.05, W - 0.05, cab - 0.01), S(boot ? back + 0.55 : t - 0.1, W * 0.97, belt + 0.02, boot ? belt + 0.1 : belt + 0.16, W * 0.95 - 0.05, W * 0.86), ...(boot ? [S(t - 0.08, W * 0.95, belt, belt + 0.05)] : []), S(t, W * 0.86, 0.72 + high, 0.74 + high)];
  // glass: the side windows between belt and roof, the windscreen and the rear window
  const g = 4, last = boot ? 7 : 7, parts = skin(st, (i, k) => k === 4 && i >= g && i <= last ? GLASS : k === 5 && (i === g || i === last) ? GLASS : k === 1 ? TRIM : 'body');
  const px = z => fin(new THREE.BoxGeometry(0.03, roof - belt - 0.08, 0.07).rotateZ(-0.27).translate(W - 0.115, (belt + roof) / 2, z), 1), pl = z => [px(z), fin(px(z).clone().scale(-1, 1, 1), 1)];
  const mid = (top + back) / 2; for (const z of [mid - 0.02, back - 0.06]) { const a = new THREE.BoxGeometry(0.035, roof - belt, 0.08).rotateZ(0.27).translate(W - 0.13, (belt + roof) / 2 + 0.01, z), b = a.clone().applyMatrix4(new THREE.Matrix4().makeTranslation(0, 0, 0)); parts.push(fin(a, 1)); const c = new THREE.BoxGeometry(0.035, roof - belt, 0.08).rotateZ(-0.27).translate(-W + 0.13, (belt + roof) / 2 + 0.01, z); parts.push(fin(c, 1)); void b; void pl; }
  for (const s of [-1, 1]) { parts.push(...wheel(s * (W - 0.09), -wheelbase / 2 + 0.05, r), ...wheel(s * (W - 0.09), wheelbase / 2 + 0.05, r)); for (const z of [-wheelbase / 2 + 0.05, wheelbase / 2 + 0.05]) if (!plain) parts.push(fin(new THREE.CylinderGeometry(r + 0.07, r + 0.07, 0.03, 18).rotateZ(Math.PI / 2).translate(s * (W - 0.005), r + 0.01, z), 0, '#101113'));
    parts.push(box(s * W * 0.62, belt - 0.26 + high * 0.2, n + 0.06, 0.34, 0.13, 0.1, '#eef4f8', 1.4), box(s * W * 0.68, belt - 0.12, t - 0.04, 0.24, 0.17, 0.08, '#a3151a', 0.9), box(s * (W + 0.07), belt + 0.08, base + 0.28, 0.16, 0.12, 0.09, '', 0, 1)); if (plain) parts.pop(); }
  parts.push(box(0, 0.42 + high, n + 0.02, 1.0, 0.2, 0.06, '#15171a'));
  if (plate) parts.push(box(0, 0.5 + high, n - 0.02, 0.5, 0.11, 0.02, '#f2c51d'), box(0, 0.62 + high, t + 0.005, 0.5, 0.11, 0.02, '#f2c51d'));
  return mergeGeometries(parts);
}
function van() { const g = car({ W: 0.97, L: 5.2, bonnet: 0.75, screen: 0.8, roofEnd: 1.65, belt: 1.16, roof: 2.12, wheelbase: 3.2, r: 0.35, high: 0.05 }); return mergeGeometries([g, ...[-1, 1].map(s => box(s * 0.915, 1.63, 0.95, 0.09, 0.86, 2.6, '', 0, 1)), box(0, 1.6, 2.5, 1.55, 0.9, 0.05, '', 0, 1)]); }

export function busGeo({ body = '#f2f1ed', stripe = '#c8202f', L = 12, W = 1.275, H = 3.1 } = {}) {
  const p = [], n = -L / 2, t = L / 2, low = 0.3;
  p.push(box(0, low + 0.42, 0, W * 2, 0.84, L - 0.3, body), box(0, 1.78, 0, W * 2 - 0.02, 1.24, L - 0.26, GLASS), box(0, 2.68, 0, W * 2, 0.6, L - 0.3, stripe), box(0, H + 0.02, 0.6, W * 1.6, 0.3, L * 0.62, stripe), box(0, low + 0.05, 0, W * 2 + 0.01, 0.12, L - 0.3, '#3a3d40'), ...[-1, 1].map(s => box(s * (W - 0.003), 1.2, L / 2 - 1.6, 0.03, 1.8, 2.7, stripe)));
  p.push(box(0, 1.55, n + 0.1, W * 2 - 0.06, 2.3, 0.14, GLASS), box(0, 0.66, n + 0.08, W * 2 - 0.04, 0.74, 0.2, body), box(0, 0.98, n + 0.0, W * 1.7, 0.1, 0.06, '#15181a'), box(0, 2.72, n + 0.08, W * 2 - 0.06, 0.46, 0.18, '#14171a'), box(0, 1.55, t - 0.1, W * 2 - 0.06, 2.2, 0.14, stripe), box(0, 2.0, t - 0.02, W * 1.5, 0.8, 0.03, GLASS));
  for (const s of [-1, 1]) { p.push(box(s * 0.92, 0.6, n - 0.03, 0.34, 0.16, 0.06, '#fff6d8', 1.4), box(s * 1.08, 1.1, t - 0.01, 0.14, 0.5, 0.05, '#a3151a', 0.9), box(s * (W + 0.16), 2.25, n + 0.12, 0.16, 0.42, 0.12, '#17191b')); for (const z of [n + 2.7, t - 3.2]) { p.push(...wheel(s * (W - 0.14), z, 0.48, 0.28), fin(new THREE.CylinderGeometry(0.58, 0.58, 0.02, 18).rotateZ(Math.PI / 2).translate(s * (W + 0.004), 0.5, z), 0, '#0f1011')); } for (let k = 0; k < 7; k++) p.push(box(s * (W - 0.005), 1.78, n + 1.7 + k * 1.5, 0.03, 1.24, 0.09, '#2c3338')); }
  for (const z of [n + 1.2, 0.2]) p.push(box(W + 0.006, 1.42, z, 0.02, 2.1, 1.15, '#2a343b'), box(W + 0.016, 1.42, z, 0.02, 2.1, 0.05, '#101214')); // doors on the right
  p.push(box(0, 0.45, n - 0.04, 0.5, 0.11, 0.02, '#f2c51d'), box(0, 0.72, t + 0.02, 0.5, 0.11, 0.02, '#f2c51d'));
  return mergeGeometries(p);
}

// the types on the road: geometry, half length and width, share of the traffic
export function carTypes(simple = false) {
  plain = simple; try { return types(); } finally { plain = false; }
}
function types() {
  return [
    { name: 'hatch', geo: car({ L: 3.95, roofEnd: 1.55, roof: 1.48 }), hl: 1.98, hw: 0.9, share: 0.36 },
    { name: 'estate', geo: car({ L: 4.6, bonnet: 1.1, roofEnd: 1.6, roof: 1.46, wheelbase: 2.7 }), hl: 2.3, hw: 0.9, share: 0.2 },
    { name: 'saloon', geo: car({ L: 4.65, bonnet: 1.15, screen: 0.85, roofEnd: 1.3, roof: 1.43, wheelbase: 2.8, boot: 0.45 }), hl: 2.33, hw: 0.9, share: 0.12 },
    { name: 'suv', geo: car({ W: 0.93, L: 4.4, bonnet: 1.0, roofEnd: 1.6, belt: 1.05, roof: 1.66, wheelbase: 2.65, r: 0.36, high: 0.06 }), hl: 2.2, hw: 0.94, share: 0.22 },
    { name: 'van', geo: van(), hl: 2.6, hw: 0.98, share: 0.1 },
  ];
}
export const CAR_COLOURS = ['#e9e9e6', '#e9e9e6', '#2b2e31', '#2b2e31', '#17181a', '#8d9296', '#8d9296', '#b9bdc0', '#5a6066', '#29476f', '#1d3350', '#8b2323', '#a83a2a', '#3f5a48', '#c9b48e', '#d9a62e', '#4f7f9c'];
