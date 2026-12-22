// detail.js: the small things that make a front look used, shared by the landmarks: rooms you can look into, shop fronts,
// terraces, flags, totems, sun blinds. Everything is drawn from an `edge` of a footprint: at(s, t) is s metres along it
// and t metres out from the wall. Parts go into S (plain), G (clear glass) and M (signs, meshes of their own).
import * as THREE from 'three';
import { std, ccw, stick, cap, clearGlass, merge } from './kit.js';
import { label } from '../label.js';

export const box = (S, x, y, z, sx, sy, sz, yaw, hex, glow = 0) => S.push(std(new THREE.BoxGeometry(sx, sy, sz).rotateY(yaw).translate(x, y, z), hex, glow));
export const pole = (S, x, y0, y1, z, r, hex, n = 10, glow = 0) => S.push(std(new THREE.CylinderGeometry(r, r, y1 - y0, n).translate(x, (y0 + y1) / 2, z), hex, glow));
export const edgeOf = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { a, b, L, u, n: [u[1], -u[0]], yaw: Math.atan2(-u[1], u[0]), at: (s, t = 0) => [a[0] + u[0] * s + u[1] * t, a[1] + u[1] * s - u[0] * t] }; };
export const edges = r => r.map((a, i) => edgeOf(a, r[(i + 1) % r.length]));
export const lit = (text, h, e, s, t, y, o = {}) => { const m = label(text, h, o), [x, z] = e.at(s, t); m.position.set(x, y, z); m.rotation.y = Math.atan2(e.n[0], e.n[1]); return m; };
export const group = (S, solidMat, G, ...more) => { const g = new THREE.Group(); if (S.length) g.add(new THREE.Mesh(merge(S), solidMat)); if (G?.length) g.add(clearGlass(null, 0, 0, { list: G })); for (const m of more.flat()) if (m) g.add(m); return g; };
const rnd = k => { const v = Math.sin(k * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
export const solid = (id, e, s0, s1, t0, t1, base, h) => ({ id, rings: [ccw([e.at(s0, t0), e.at(s1, t0), e.at(s1, t1), e.at(s0, t1)])], base, top: base + h, h });

// things placed along an edge: put(s, t, y, along, high, deep, colour, glow)
export const placer = (S, e, y0) => (s, t, y, w, h, d, hex, glow = 0) => { const [x, z] = e.at(s, t); box(S, x, y0 + y, z, w, h, d, e.yaw, hex, glow); };

// a pane of clear glass in the front, with its frame: posts every `step` metres and a rail at each height
export function front(S, G, e, s0, s1, y0, lo, hi, { t = 0, step = 1.8, frame = '#23282b', rails = [] } = {}) {
  const put = placer(S, e, y0), n = Math.max(1, Math.round((s1 - s0) / step)), [x, z] = e.at((s0 + s1) / 2, t);
  G.push(std(new THREE.BoxGeometry(s1 - s0, hi - lo, 0.02).rotateY(e.yaw).translate(x, y0 + (lo + hi) / 2, z), '#a9c4c6'));
  for (let k = 0; k <= n; k++) put(s0 + (s1 - s0) * k / n, t, (lo + hi) / 2, 0.07, hi - lo, 0.13, frame);
  for (const y of [lo + 0.04, ...rails, hi - 0.04]) put((s0 + s1) / 2, t, y, s1 - s0, 0.08, 0.12, frame);
}
// a room behind the front: floor, ceiling, back and side walls, and rows of lamps
export function room(S, e, s0, s1, depth, y0, lo, hi, { floor = '#8b867c', wall = '#6f6a62', side = wall, ceil = '#3c3f41', lamps = 3, rows = 2, lamp = '#fff1d2', back = null } = {}) {
  const put = placer(S, e, y0), m = (s0 + s1) / 2, L = s1 - s0;
  put(m, -depth / 2, lo - 0.05, L, 0.1, depth, floor); put(m, -depth / 2, hi + 0.05, L, 0.1, depth, ceil); put(m, -depth, (lo + hi) / 2, L, hi - lo, 0.1, back || wall, 0.1);
  for (const s of [s0 + 0.05, s1 - 0.05]) put(s, -depth / 2, (lo + hi) / 2, 0.1, hi - lo, depth, side, 0.06);
  for (let k = 0; k < lamps; k++) for (let q = 0; q < rows; q++) put(s0 + L * (k + 0.5) / lamps, -depth * (q + 0.5) / rows, hi - 0.08, Math.min(1.6, L / lamps * 0.5), 0.05, 0.16, lamp, 1);
}
export function pendant(S, e, s, t, y0, top, y, hex, r = 0.17) { const [x, z] = e.at(s, t); pole(S, x, y0 + y, y0 + top, z, 0.012, '#26282a', 4); S.push(std(new THREE.CylinderGeometry(r * 0.35, r, r * 1.1, 10).translate(x, y0 + y, z), hex), std(new THREE.SphereGeometry(r * 0.5, 8, 6).translate(x, y0 + y - r * 0.5, z), '#ffe9bf', 1)); }

// a table with chairs round it, and maybe a parasol over it; returns its collision block
export function table(S, e, s, t, y0, { chair = '#2f8fd0', top = '#d9d7d1', seats = 4, shade = null, k = 0, high = false } = {}) {
  const [x, z] = e.at(s, t), H = high ? 1.08 : 0.73, a0 = rnd(k + s) * 6; pole(S, x, y0, y0 + H, z, 0.035, '#3a3e41', 6); S.push(std(new THREE.CylinderGeometry(0.4, 0.4, 0.04, 14).translate(x, y0 + H, z), top)); pole(S, x, y0, y0 + 0.03, z, 0.22, '#3a3e41', 10);
  for (let q = 0; q < seats; q++) {
    const a = a0 + q * Math.PI * 2 / seats, d = high ? 0.62 : 0.72, cx = x + Math.cos(a) * d, cz = z + Math.sin(a) * d, yaw = Math.PI / 2 - a, sh = high ? 0.76 : 0.45;
    if (high) { pole(S, cx, y0, y0 + sh, cz, 0.025, '#3a3e41', 5); S.push(std(new THREE.CylinderGeometry(0.17, 0.17, 0.05, 10).translate(cx, y0 + sh, cz), chair)); continue; }
    const p = (lx, ly, lz, w, h, l) => S.push(std(new THREE.BoxGeometry(w, h, l).translate(lx, ly, lz).rotateY(yaw).translate(cx, y0, cz), chair)); // the back stands on the far side of the table
    p(0, sh, 0, 0.42, 0.035, 0.42); p(0, sh + 0.24, 0.2, 0.42, 0.24, 0.03); for (const u of [-0.18, 0.18]) { p(u, sh / 2, -0.18, 0.03, sh, 0.03); p(u, sh / 2 + 0.17, 0.2, 0.03, sh + 0.36, 0.03); }
  }
  if (shade) { pole(S, x, y0, y0 + 2.55, z, 0.03, '#e8e6e0', 6); S.push(std(new THREE.ConeGeometry(1.55, 0.5, 8).translate(x, y0 + 2.5, z), shade), std(new THREE.CylinderGeometry(1.55, 1.55, 0.05, 8).translate(x, y0 + 2.24, z), shade)); }
  return { id: `table-${Math.round(x * 10)}-${Math.round(z * 10)}`, rings: [ccw(Array.from({ length: 8 }, (_, j) => [x + Math.cos(j * Math.PI / 4) * 0.8, z + Math.sin(j * Math.PI / 4) * 0.8]))], base: y0, top: y0 + 0.8, h: 0.8 };
}
// a planter box with something green in it
export function planter(S, e, s, t, y0, w, { hex = '#26282a', h = 0.7, d = 0.5, green = '#6f8f45' } = {}) {
  const put = placer(S, e, y0); put(s, t, h / 2, w, h, d, hex); const n = Math.max(2, Math.round(w / 0.5));
  for (let k = 0; k < n; k++) { const [x, z] = e.at(s - w / 2 + w * (k + 0.5) / n, t + (rnd(k + s) - 0.5) * 0.12); S.push(std(new THREE.IcosahedronGeometry(0.3 + rnd(k * 3 + s) * 0.12, 1).scale(1, 0.95 + rnd(k + 5) * 0.4, 1).translate(x, y0 + h + 0.16, z), k % 2 ? green : '#5c7d3a')); }
}
export function flag(S, M, x, z, y0, h, hex, text, yaw) { // a tall banner on a white pole
  pole(S, x, y0, y0 + h, z, 0.06, '#e9eaea', 8); const c = Math.cos(yaw), s = Math.sin(yaw), w = 1.05, H = h * 0.52;
  S.push(std(new THREE.BoxGeometry(w, H, 0.02).translate(w / 2 + 0.07, 0, 0).rotateY(yaw).translate(x, y0 + h - H / 2 - 0.15, z), hex)); pole(S, x, y0 + h, y0 + h + 0.08, z, 0.09, '#c9cccd', 8);
  if (text) for (const k of [1, -1]) { const m = label(text, 0.42, { color: '#ffffff', weight: 700, glow: 0.2 }); m.rotation.order = 'YXZ'; m.rotation.set(0, yaw + (k > 0 ? 0 : Math.PI), -Math.PI / 2 * k); m.position.set(x + c * (w / 2 + 0.07) + s * 0.02 * k, y0 + h - H / 2 - 0.15, z - s * (w / 2 + 0.07) + c * 0.02 * k); m.scale.setScalar(Math.min(1, H * 0.9 / m.geometry.parameters.width)); M.push(m); }
}
export function totem(S, M, x, z, y0, yaw, number, lines, hex = '#2b7de0') { // the campus way-finding column: a dark head with the building's number, a blue body
  const b = (y, h, c, g = 0) => box(S, x, y0 + y, z, 0.62, h, 0.22, yaw, c, g); b(2.95, 1.1, '#23262c'); b(1.75, 1.3, hex, 0.25); b(0.85, 0.5, '#39b3e6', 0.25); b(0.32, 0.56, '#4fd6c4', 0.2);
  for (const k of [0, Math.PI]) { const a = yaw + k, put = (t, h, y, c) => { const m = label(t, h, { color: c, glow: 0.7 }); m.rotation.y = a; m.position.set(x + Math.sin(a) * 0.125, y0 + y, z + Math.cos(a) * 0.125); m.scale.setScalar(Math.min(1, 0.56 / m.geometry.parameters.width)); M.push(m); }; put(String(number), 0.42, 2.85, '#ffffff'); lines.forEach((l, i) => put(l, 0.17, 2.15 - i * 0.22, '#ffffff')); }
}
// canvas sun blinds over windows: [s, y] = the middle of the top of each window, w wide
export function awning(S, e, s, y, w, hex = '#ece7da', out = 0.95, drop = 0.75) { const [ax, az] = e.at(s, 0.06), [bx, bz] = e.at(s, out); S.push(stick([ax, y, az], [bx, y - drop, bz], w, 0.03, hex, [e.u[0], 0, e.u[1]])); for (const k of [-w / 2 + 0.06, w / 2 - 0.06]) { const p = e.at(s + k, 0.04), q = e.at(s + k, out); S.push(stick([p[0], y - drop - 0.15, p[1]], [q[0], y - drop, q[1]], 0.025, 0.025, '#4a4e50', [e.u[0], 0, e.u[1]])); } }
export function railing(S, e, s0, s1, t, y0, { h = 1.0, hex = '#4b5054', step = 1.6, bars = 3 } = {}) { const put = placer(S, e, y0), n = Math.max(1, Math.round((s1 - s0) / step)); for (let k = 0; k <= n; k++) put(s0 + (s1 - s0) * k / n, t, h / 2, 0.04, h, 0.04, hex); for (let q = 1; q <= bars; q++) put((s0 + s1) / 2, t, h * q / bars, s1 - s0, 0.035, 0.035, hex); }
// shelves full of goods: `levels` boards, packets in a few colours
export function shelf(S, e, s0, s1, t, y0, { levels = 5, h = 1.9, d = 0.4, frame = '#d9dadb', glow = 0.15, colours = ['#c8302f', '#e8b52c', '#3d8f4e', '#2e6fb3', '#e9e4d8', '#7a3f8f', '#d9772b'] } = {}) {
  const put = placer(S, e, y0), L = s1 - s0, n = Math.max(2, Math.round(L / 0.42)); put((s0 + s1) / 2, t - d / 2, h / 2, L, h, 0.04, frame);
  for (let q = 0; q < levels; q++) { const y = 0.1 + q * (h - 0.1) / levels; put((s0 + s1) / 2, t, y, L, 0.03, d, frame); for (let k = 0; k < n; k++) { const v = rnd(k * 7.3 + q * 3.1 + s0 + t); if (v > 0.93) continue; const ph = (h / levels) * (0.45 + 0.35 * rnd(k + q * 9)); put(s0 + L * (k + 0.5) / n, t + 0.02, y + 0.02 + ph / 2, L / n * 0.86, ph, d * 0.7, colours[Math.floor(v * 7.4) % colours.length], glow); } }
}
void cap;
