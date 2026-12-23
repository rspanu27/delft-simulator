// vehicles.js: the shapes of cars, vans and buses. Each is a smooth skin over cross-sections from nose to tail, with
// round wheel arches, a glass cabin, alloy wheels, lights, door seams and the yellow Dutch number plates (no real make). One merged geometry
// per type, painted per vehicle: aTint marks the parts that take the vehicle's own colour. They face -z, wheels on y = 0.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { prep, paint } from './look.js';

const GLASS = '#1d262d', TRIM = '#202326', RUBBER = '#17181a';
const fin = (g, tint, hex, glow = 0) => { const p = paint(prep(g), tint ? '#ffffff' : hex, glow); p.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(p.attributes.position.count).fill(tint ? 1 : 0), 1)); return p; };
const box = (x, y, z, w, h, d, hex, glow = 0, tint = 0) => fin(new THREE.BoxGeometry(w, h, d).translate(x, y, z), tint, hex, glow);

// a grid of points, rows[i][k], as one smooth skin; `pick(i, k)` gives the colour of the face before row i, column k
function loft(rows, pick) {
  const n = rows[0].length, P = rows.flat(2), by = new Map();
  for (let i = 1; i < rows.length; i++) for (let k = 1; k < n; k++) { const key = pick(i, k); if (!key) continue; if (!by.has(key)) by.set(key, []); const a = (i - 1) * n + k - 1, b = a + 1, c = i * n + k, d = c - 1; by.get(key).push(a, b, c, a, c, d); }
  const all = new THREE.BufferGeometry(); all.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); all.setIndex([...by.values()].flat()); all.computeVertexNormals();
  return [...by].map(([key, I]) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', all.attributes.position.clone()); g.setAttribute('normal', all.attributes.normal.clone()); g.setIndex(I); return fin(g.toNonIndexed(), key === 'body', key, key === GLASS ? -1 : 0); });
}
const lerp = (a, b, t) => a + (b - a) * t, ease = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const bar = (A, B, w, h, hex, tint = 0) => { const a = new THREE.Vector3(...A), b = new THREE.Vector3(...B), L = a.distanceTo(b), g = new THREE.BoxGeometry(w, h, L + 0.02); g.applyMatrix4(new THREE.Matrix4().lookAt(b, a, new THREE.Vector3(0, 1, 0))); return fin(g.translate((A[0] + B[0]) / 2, (A[1] + B[1]) / 2, (A[2] + B[2]) / 2), tint, hex); };
let plain = false; // a plainer version for parked cars further away
const wheel = (x, z, r, w = 0.2) => {
  if (plain) return [fin(new THREE.CylinderGeometry(r, r, w, 10).rotateZ(Math.PI / 2).translate(x, r, z), 0, RUBBER), fin(new THREE.CylinderGeometry(r * 0.66, r * 0.66, w + 0.01, 8).rotateZ(Math.PI / 2).translate(x, r, z), 0, '#8f9599')];
  const s = Math.sign(x), T = (g, dx, hex) => fin(g.translate(x + s * dx, r, z), 0, hex), turn = g => g.rotateZ(Math.PI / 2), o = w / 2, p = [];
  p.push(T(new THREE.LatheGeometry([[r * 0.68, -o], [r * 0.9, -o], [r * 0.985, -o * 0.72], [r, -o * 0.4], [r, o * 0.4], [r * 0.985, o * 0.72], [r * 0.9, o], [r * 0.68, o * 0.98]].map(q => new THREE.Vector2(...q)), 24).rotateZ(-Math.PI / 2), 0, RUBBER));
  p.push(T(turn(new THREE.CylinderGeometry(r * 0.66, r * 0.66, 0.02, 20)), o * 0.35, '#1b1d1f'), T(turn(new THREE.CylinderGeometry(r * 0.42, r * 0.42, 0.02, 16)), o * 0.45, '#7a7f83'), T(new THREE.TorusGeometry(r * 0.67, r * 0.045, 6, 24).rotateY(Math.PI / 2), o * 0.95, '#c3c8cb'));
  for (let k = 0; k < 5; k++) for (const d of [-0.13, 0.13]) p.push(T(new THREE.BoxGeometry(0.03, r * 0.62, r * 0.09).translate(0, r * 0.34, 0).rotateX(k * Math.PI * 0.4 + d), o * 0.88, '#b4babe'));
  p.push(T(turn(new THREE.CylinderGeometry(r * 0.15, r * 0.17, 0.05, 12)), o * 0.88, '#8d9397')); return p;
};

// A car, from the nose (s = 0) to the tail (s = L). The body is a skin over cross-sections, rounded at both ends and cut
// out over the wheels; the cabin a second skin over it. cowl and rear: where the glass meets the body; top0 and top1: where
// the roof begins and ends; glassTo: how far back the side windows run (a van has none behind the doors).
function car({ L = 4.2, W = 0.89, roof = 1.47, belt = 0.93, hood = 0.86, nose = 0.66, cowl = 1.0, top0 = 1.85, top1 = 3.45, rear = 4.0, deck = 0, front = 0.82, wheelbase = 2.6, r = 0.33, lo = 0.21, glassTo = 99, doors = [1.35, 2.25, 3.05], bars = false, cladding = false, tilt = 0.17 }) {
  const n = -L / 2, Ra = r + 0.065, ax = [front, front + wheelbase], p = [], S = new Set([0, 0.03, 0.1, 0.22, 0.42, 0.7, cowl, L * 0.5, L - 0.6, L - 0.32, L - 0.14, L - 0.04, L]);
  for (const a of ax) for (const k of plain ? [0, 2, 4, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8]) S.add(a - Ra * Math.cos(k * Math.PI / 8)); for (const a of ax) { S.add(a - Ra - 0.02); S.add(a + Ra + 0.02); }
  const st = [...S].filter(s => s >= 0 && s <= L).sort((a, b) => a - b).filter((s, i, l) => !i || s - l[i - 1] > 0.004);
  const wide = s => W * (1 - 0.2 * (1 - ease(-0.12, 0.6, s)) - 0.1 * (1 - ease(-0.1, 0.45, L - s)));
  const top = s => { const a = s < cowl ? lerp(nose, hood, ease(-0.05, 0.3, s)) + (belt - hood) * ease(0.3, cowl, s) : belt + 0.03 * ease(cowl, L, s); return deck && s > rear - 0.05 ? lerp(a, deck, ease(L - 0.12, L, s) * 0.5) - 0.1 * ease(L - 0.1, L, s) : a - 0.07 * ease(L - 0.12, L, s); };
  const low = s => lo + 0.13 * (1 - ease(0, 0.3, s)) + 0.08 * (1 - ease(0, 0.4, L - s)), arch = s => Math.max(0, ...ax.map(a => (Math.abs(s - a) < Ra ? r + Math.sqrt(Math.max(0, Ra * Ra - (s - a) ** 2)) : 0)));
  const rows = st.map(s => { const w = wide(s), y0 = low(s), y1 = top(s), A = arch(s), up = (x, y) => [x, Math.min(y1 - 0.09, Math.max(y, A))], crown = s < cowl ? 0.045 : 0.02;
    const half = plain ? [up(w * 0.93, y0), up(w, y0 + 0.2), [w, y1 - 0.09], [w * 0.95, y1], [w * 0.5, y1 + crown]] : [up(w * 0.86, y0), up(w * 0.97, y0 + 0.04), up(w, y0 + 0.17), up(w * 1.004, (y0 + y1) / 2), [w * 0.998, y1 - 0.09], [w * 0.978, y1 - 0.035], [w * 0.93, y1], [w * 0.62, y1 + crown * 0.8], [w * 0.3, y1 + crown]];
    return [...half.map(([x, y]) => [x, y, n + s]), [0, y1 + crown * 1.05, n + s], ...half.map(([x, y]) => [-x, y, n + s]).reverse()]; });
  const m = rows[0].length; p.push(...loft(rows, (i, k) => (cladding && (k < 3 || k > m - 3) ? TRIM : 'body')));
  for (const [row, d] of [[rows[0], 1], [rows.at(-1), -1]]) { const P = []; for (let k = 1; k < (m - 1) / 2; k++) { const a = row[k - 1], b = row[k], c = row[m - 1 - k], e = row[m - k]; for (const q of d > 0 ? [a, e, c, a, c, b] : [a, c, e, a, b, c]) P.push(...q); } { const a = row[(m - 3) / 2], b = row[(m - 1) / 2], c = row[(m + 1) / 2]; for (const q of d > 0 ? [a, c, b] : [a, b, c]) P.push(...q); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); p.push(fin(g, 1)); }
  p.push(box(0, lo + 0.1, 0, W * 1.55, 0.16, L - 0.7, '#0d0e0f')); for (const a of ax) p.push(box(0, r + 0.08, n + a, W * 1.5, 0.6, Ra * 2.05, '#0d0e0f'));   // the floor and the dark wheel houses

  // ---- the cabin
  const gw = W * 0.93, y0 = belt - 0.03, yt = s => (s <= top0 ? lerp(y0 + 0.02, roof - 0.025, Math.sin(ease(cowl, top0 + 0.35, s) * Math.PI / 2) / Math.sin(ease(cowl, top0 + 0.35, top0) * Math.PI / 2)) : s <= top1 ? roof - 0.025 + 0.025 * Math.sin((s - top0) / (top1 - top0) * Math.PI) : lerp(roof - 0.025, (deck || belt) + 0.02, ease(top1 - 0.25, rear, s) ** 1.15 - ease(top1 - 0.25, rear, top1) ** 1.15 * (1 - (s - top1) / (rear - top1))));
  const xs = y => gw - tilt * (y - y0) / (roof - y0) - 0.012, cs = [...new Set([cowl, ...(plain ? [0.5] : [0.25, 0.5, 0.75]).map(t => lerp(cowl, top0, t)), top0, (top0 + top1) / 2, top1, ...(plain ? [0.5] : [0.33, 0.66]).map(t => lerp(top1, rear, t)), rear, ...(glassTo < rear ? [glassTo] : [])])].sort((a, b) => a - b);
  const cab = cs.map(s => { const y = yt(s), x = xs(y), z = n + s, c = s > top0 && s < top1 ? 0.03 : 0.018, half = [[xs(y0), y0], [lerp(xs(y0), x, 0.94), lerp(y0, y, 0.93)], [x - 0.035, y], [x * 0.5, y + c]]; return [...half.map(([a, b]) => [a, b, z]), [0, y + c * 1.3, z], ...half.map(([a, b]) => [-a, b, z]).reverse()]; }), q = cab[0].length;
  const mid = i => (cs[i - 1] + cs[i]) / 2; p.push(...loft(cab, (i, k) => (k === 1 || k === q - 1 ? (mid(i) < glassTo ? GLASS : 'body') : k === 2 || k === q - 2 ? 'body' : mid(i) < top0 || (mid(i) > top1 && glassTo > rear) ? GLASS : 'body')));
  for (const sd of [1, -1]) {
    for (let i = 1; i < cs.length; i++) { const f = s => { const y = yt(s); return [sd * (xs(y) - 0.012), y + 0.002, n + s]; }; p.push(bar(f(cs[i - 1]), f(cs[i]), 0.075, 0.05, '', 1)); }                                     // the pillars and the edge of the roof, in the car's colour
    for (const [s, w, hex] of [[doors[1] - 0.02, 0.09, TRIM], ...(doors[2] < Math.min(glassTo, rear - 0.2) ? [[doors[2], 0.06, TRIM]] : [])]) { const y = yt(s) - 0.05; p.push(bar([sd * (xs(y0) + 0.004), y0, n + s], [sd * (xs(y) + 0.002), y, n + s + 0.05], 0.02, w, hex)); }
    p.push(bar([sd * (gw + 0.008), belt - 0.005, n + cowl + 0.1], [sd * (gw + 0.008), belt + 0.012, n + Math.min(glassTo, rear) - 0.05], 0.02, 0.022, plain ? TRIM : '#8f9598'));
    // lamps: white at the nose with a bright line under them, red at the tail, both wrapped round the corner
    const lamp = (s, x, y, w, h, d, yaw, hex, glow) => p.push(fin(new THREE.BoxGeometry(w, h, d).rotateY(yaw * sd).translate(sd * x, y, n + s), 0, hex, glow)), hy = nose - 0.045;
    lamp(0.115, W * 0.655, hy, 0.4, 0.115, 0.1, -0.5, '#20262b', 0); lamp(0.1, W * 0.655, hy + 0.012, 0.34, 0.06, 0.1, -0.5, '#f1f6fa', 1.4); lamp(0.095, W * 0.66, hy - 0.045, 0.38, 0.018, 0.1, -0.5, '#ffffff', 1.4);
    const ty = (deck || belt) - 0.13; lamp(L - 0.045, W * 0.745, ty, 0.3, 0.13, 0.12, 0.38, '#8f1116', 0.9); if (!plain) { lamp(L - 0.038, W * 0.745, ty + 0.035, 0.26, 0.03, 0.12, 0.38, '#ff3a30', 1.0); lamp(L - 0.06, W * 0.6, lo + 0.24, 0.16, 0.035, 0.05, 0.2, '#a3151a', 0.2); }
    for (const a of ax) { p.push(...wheel(sd * (W - 0.115), n + a, r)); if (!plain) p.push(fin(new THREE.TorusGeometry(Ra + 0.004, 0.016, 5, 18, Math.PI).rotateY(Math.PI / 2).translate(sd * (wide(a) - 0.004), r, n + a), 0, '#141618')); }
    p.push(fin(new THREE.SphereGeometry(1, plain ? 5 : 10, plain ? 4 : 7).scale(0.1, 0.068, 0.062).translate(sd * (W + 0.1), belt + 0.1, n + cowl + 0.42), 1), box(sd * (W - 0.01), belt + 0.04, n + cowl + 0.42, 0.16, 0.03, 0.05, TRIM)); if (plain) continue;
    p.push(box(sd * (W + 0.1), belt + 0.1, n + cowl + 0.478, 0.14, 0.085, 0.012, '#9fb2bd'));
    for (const s of doors) if (s < L - 0.5) p.push(box(sd * (W - 0.002), (lo + 0.2 + belt - 0.09) / 2, n + s, 0.012, belt - lo - 0.3, 0.012, '#101214')); p.push(box(sd * (W - 0.002), lo + 0.19, n + (doors[0] + doors[2]) / 2, 0.012, 0.012, doors[2] - doors[0], '#101214'));
    for (const s of [doors[1] - 0.17, doors[2] - 0.17]) if (s < glassTo + 0.3) p.push(box(sd * (W + 0.008), belt - 0.15, n + s, 0.03, 0.03, 0.17, '', 0, 1)); p.push(box(sd * (W * 0.985), lo + 0.06, n + (ax[0] + ax[1]) / 2, 0.05, 0.09, wheelbase - Ra * 2 - 0.04, TRIM));
    if (bars) p.push(bar([sd * (xs(roof) - 0.05), roof + 0.045, n + top0 + 0.25], [sd * (xs(roof) - 0.05), roof + 0.045, n + top1 - 0.15], 0.03, 0.03, '#a9aeb2'));
  }
  // the face: grille, badge, lower intake, fog lamps; the back: a dark apron, a plate in its recess, a third brake light
  p.push(box(0, nose - 0.07, n + 0.005, W * 0.98, 0.1, 0.05, '#0f1112'), box(0, lo + 0.17, n + 0.02, W * 1.2, 0.13, 0.08, '#121416')); if (!plain) { for (const y of [0.035, 0]) p.push(box(0, nose - 0.09 + y, n - 0.02, W * 0.94, 0.008, 0.02, '#6f767b')); p.push(fin(new THREE.CylinderGeometry(0.05, 0.05, 0.02, 14).rotateX(Math.PI / 2).translate(0, nose - 0.068, n - 0.03), 0, '#c9ced1')); }
  const py = deck ? deck - 0.14 : belt - 0.2; p.push(box(0, lo + 0.17, n + L - 0.02, W * 1.35, 0.16, 0.1, '#131517'), box(0, py, n + L + 0.0, 0.62, 0.17, 0.035, '#17191b'), box(0, yt(top1) - 0.005, n + top1 + 0.06, 0.3, 0.02, 0.05, '#a3151a', 0.5));
  for (const [y, z] of [[lo + 0.255, n - 0.03], [py, n + L + 0.025]]) { p.push(box(0, y, z, 0.52, 0.11, 0.015, '#f2c51d')); if (!plain) for (const [x, w] of [[-0.17, 0.09], [-0.03, 0.1], [0.13, 0.12]]) for (let k = 0; k < 2; k++) p.push(box(x - w / 4 + k * w / 2, y, z + Math.sign(z) * 0.009, w * 0.34, 0.066, 0.004, '#1b1c1e')); }
  if (!plain) { for (const x of [-0.3, 0.18]) p.push(bar([x, y0 + 0.035, n + cowl + 0.04], [x + 0.36, y0 + 0.075, n + cowl + 0.12], 0.018, 0.012, '#0c0d0e')); p.push(box(0, roof + 0.035, n + top1 - 0.14, 0.018, 0.05, 0.1, '', 0, 1)); }
  return mergeGeometries(p);
}
const van = () => car({ L: 5.1, W: 0.97, roof: 1.98, belt: 1.13, hood: 1.06, nose: 0.84, cowl: 0.85, top0: 1.72, top1: 4.92, rear: 5.05, front: 0.88, wheelbase: 3.2, r: 0.345, lo: 0.24, glassTo: 2.42, doors: [1.3, 2.35, 3.5], tilt: 0.12 });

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
    { name: 'hatch', geo: car({ L: 4.0, roof: 1.46, cowl: 0.98, top0: 1.78, top1: 3.42, rear: 3.88, front: 0.8, wheelbase: 2.55, doors: [1.3, 2.18, 2.98] }), hl: 2.0, hw: 0.9, share: 0.36 },
    { name: 'estate', geo: car({ L: 4.62, roof: 1.47, cowl: 1.22, top0: 2.05, top1: 4.22, rear: 4.52, front: 0.88, wheelbase: 2.72, doors: [1.55, 2.45, 3.3], bars: true }), hl: 2.31, hw: 0.9, share: 0.2 },
    { name: 'saloon', geo: car({ L: 4.7, roof: 1.43, belt: 0.92, cowl: 1.25, top0: 2.12, top1: 3.2, rear: 4.1, deck: 1.0, front: 0.86, wheelbase: 2.86, r: 0.34, doors: [1.6, 2.5, 3.32] }), hl: 2.35, hw: 0.9, share: 0.12 },
    { name: 'suv', geo: car({ L: 4.42, W: 0.93, roof: 1.66, belt: 1.05, hood: 0.99, nose: 0.78, cowl: 1.1, top0: 1.85, top1: 3.92, rear: 4.32, front: 0.86, wheelbase: 2.67, r: 0.37, lo: 0.27, doors: [1.42, 2.32, 3.14], bars: true, cladding: true }), hl: 2.21, hw: 0.94, share: 0.22 },
    { name: 'van', geo: van(), hl: 2.6, hw: 0.98, share: 0.1 },
  ];
}
export const CAR_COLOURS = ['#e9e9e6', '#e9e9e6', '#2b2e31', '#2b2e31', '#17181a', '#8d9296', '#8d9296', '#b9bdc0', '#5a6066', '#29476f', '#1d3350', '#8b2323', '#a83a2a', '#3f5a48', '#c9b48e', '#d9a62e', '#4f7f9c'];
