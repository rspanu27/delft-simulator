// courts.js: the sports grounds behind and beside X: what they look like and where everything stands.
//
// Positions come from OpenStreetMap (leisure=pitch, with sport and surface): eight clay tennis courts in three fenced
// blocks, the sand courts for beach volleyball at the back door of X, artificial-turf football and hockey fields, the
// rugby fields, a little round panna cage. Markings are to the official measures. All of it lies square to X, so it is
// drawn in the same frame (landmarks/x.js: w away from the forecourt, v along the front).
// The ground is one mesh with one shader (clay, sand, turf, lines), drawn in order without writing depth, like the paths
// (surfaces.js). Nets and fences are wire (mesh.js); posts, goals, lights and benches are ordinary solids. Everything
// you could walk into is handed to crowd.js.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, LIGHT, FOG, solidMaterial, paint, prep } from '../look.js';
import { Wire } from '../mesh.js';
import { at, PLOT } from '../landmarks/x.js';

export const GROUNDS = new Set(['w737860415', 'w1062928804', 'w1062928805', 'w1062928806', 'w1062928807', 'w1062928808', 'w1062928809', 'w1062928810', 'w1062928811', 'w737860416', 'w149267263', 'w28326876', 'w28326877', 'w149267264', 'w1078030496']); // drawn here, no lawn on them
const CLAY = 0, SAND = 1, TURF = 2, LINE = 3, PAVE = 4;

// a playing field: centre (w, v), the way its length runs ('v' or 'w'). x across, z along, metres; both sides of z = 0
export function field(id, w, v, along, o = {}) {
  const c = at(w, v), Z = along === 'v' ? PLOT.v : PLOT.w, X = along === 'v' ? PLOT.w : [-PLOT.v[0], -PLOT.v[1]];
  return { id, c, X, Z, ...o, world: (x, z) => [c[0] + X[0] * x + Z[0] * z, c[1] + X[1] * x + Z[1] * z], local: (px, pz) => { const a = px - c[0], b = pz - c[1]; return [a * X[0] + b * X[1], a * Z[0] + b * Z[1]]; },
    yaw: (x, z) => Math.atan2(-(X[0] * x + Z[0] * z), -(X[1] * x + Z[1] * z)), dir: (x, z) => [X[0] * x + Z[0] * z, X[1] * x + Z[1] * z] }; // yaw: facing along (x, z)
}
export const TENNIS = [ // the two beside the terrace first
  field('t1', 59.2, 115.3, 'v'), field('t2', 76.6, 115.3, 'v'), field('t3', 46.4, 168.7, 'v'), field('t4', 62.8, 168.7, 'v'), field('t5', 79.1, 168.6, 'v'), field('t6', 111.1, 174.3, 'v'), field('t7', 127.9, 174.2, 'v'), field('t8', 144.6, 174.1, 'v')];
export const BEACH = [field('b1', 80.2, 44.6, 'w'), field('b2', 80.2, 57.9, 'w'), field('b3', 80.2, 71.2, 'w')];
export const FOOTBALL = field('f1', 143.6, -12.1, 'v', { hw: 20, hl: 31, goal: 5, gh: 2 }); // seven-a-side size, across half of the big field
export const BIGFIELD = field('f0', 170.4, -12.1, 'w', { hw: 32, hl: 50, goal: 7.32, gh: 2.44 });

export function buildCourts({ heightAt, crowd, coarse = false, roads = null }) {
  const group = new THREE.Group(), P = [], K = [], E = [], S = [], wire = new Wire(), lights = [], Y = 0.0125;
  // ---- ground
  const quad = (f, x0, x1, z0, z1, kind, tone = 1) => { // in the field's own metres
    const q = [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([x, z]) => [...f.world(x, z), x, z]);
    for (const i of [0, 1, 2, 0, 2, 3]) { const [px, pz, x, z] = q[i]; P.push(px, heightAt(px, pz) + Y, pz); K.push(kind, tone, x, z);
      if (kind !== LINE) { E.push(0, 0, 1); continue; } // a line knows its width, so far away it can fade instead of flicker
      const thin = x1 - x0 < z1 - z0, sd = thin ? (x === x0 ? -1 : 1) : (z === z0 ? -1 : 1), n = f.dir(thin ? sd : 0, thin ? 0 : sd); E.push(n[0], n[1], Math.min(x1 - x0, z1 - z0) / 2); }
  };
  const line = (f, x0, x1, z0, z1, tone = 1) => quad(f, x0, x1, z0, z1, LINE, tone);
  const rectLine = (f, hx, hz, t, tone) => { line(f, -hx, hx, -hz, -hz + t, tone); line(f, -hx, hx, hz - t, hz, tone); line(f, -hx, -hx + t, -hz, hz, tone); line(f, hx - t, hx, -hz, hz, tone); };
  const arc = (f, cx, cz, r, a0, a1, t, tone) => { const n = Math.ceil(Math.abs(a1 - a0) * r / 0.8) + 2; for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, q = [[a, r - t], [b, r - t], [b, r], [a, r]].map(([g, k]) => [cx + Math.cos(g) * k, cz + Math.sin(g) * k]); for (const j of [0, 1, 2, 0, 2, 3]) { const [px, pz] = f.world(...q[j]); P.push(px, heightAt(px, pz) + Y, pz); K.push(LINE, tone ?? 1, q[j][0], q[j][1]); const g = j === 0 || j === 3 ? a : b, o = j < 2 ? -1 : 1, n = f.dir(Math.cos(g) * o, Math.sin(g) * o); E.push(n[0], n[1], t / 2); } } };

  // ---- solids in a field's frame: x across, z along
  const M = (g, c, glow = 0) => S.push(paint(prep(g), c, glow));
  const turn = f => Math.atan2(-f.X[1], f.X[0]);
  const box = (f, x, y, z, sx, sy, sz, c, glow) => { const [px, pz] = f.world(x, z); M(new THREE.BoxGeometry(sx, sy, sz).rotateY(turn(f)).translate(px, heightAt(px, pz) + y, pz), c, glow); };
  const pole = (f, x, z, r, y0, y1, c, seg = 8) => { const [px, pz] = f.world(x, z); M(new THREE.CylinderGeometry(r, r, y1 - y0, seg).translate(px, heightAt(px, pz) + (y0 + y1) / 2, pz), c); };
  const rod = (a, b, r, c, seg = 6) => { const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), g = new THREE.CylinderGeometry(r, r, A.distanceTo(B), seg); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())); M(g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), c); };
  const pt = (f, x, y, z) => { const [px, pz] = f.world(x, z); return [px, heightAt(px, pz) + y, pz]; };
  const wall = (f, x0, z0, x1, z1, r, h, o = {}) => { const a = f.world(x0, z0), b = f.world(x1, z1); return crowd.solid({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r, h, ...o }); };
  const bench = (f, x, z, len, alongZ = true) => { const s = alongZ ? [0.42, len] : [len, 0.42]; for (const k of [-0.13, 0, 0.13]) box(f, x + (alongZ ? k : 0), 0.45, z + (alongZ ? 0 : k), alongZ ? 0.1 : len, 0.04, alongZ ? len : 0.1, '#a5794f'); for (const e of [-1, 1]) box(f, x + (alongZ ? 0 : e * (len / 2 - 0.2)), 0.21, z + (alongZ ? e * (len / 2 - 0.2) : 0), alongZ ? 0.36 : 0.06, 0.42, alongZ ? 0.06 : 0.36, '#3a3d40'); void s; alongZ ? wall(f, x, z - len / 2 + 0.2, x, z + len / 2 - 0.2, 0.2, 0.5) : wall(f, x - len / 2 + 0.2, z, x + len / 2 - 0.2, z, 0.2, 0.5); };
  const clear = (f, x, z, m) => !roads?.on(...f.world(x, z), m);
  function mast(f, x, z, h, dx, dz, n = 2, big = false) { // a floodlight mast, its lamps turned toward (dx, dz)
    const l = Math.hypot(dx, dz) || 1, ux = dx / l, uz = dz / l;
    { const o = [0, -0.6, 0.6, -1.2, 1.2, -1.8, -2.4, -3, -3.4, -4, -5].flatMap(o => [[o, 0], [o, 2], [o, -2], [o, 5], [o, -5]]).find(([o, e]) => clear(f, x + ux * o - uz * e, z + uz * o + ux * e, 0.35)) ?? [0, 0]; x += ux * o[0] - uz * o[1]; z += uz * o[0] + ux * o[1]; } // beside the footpath, not on it
    pole(f, x, z, big ? 0.13 : 0.075, 0, h, '#8d9296'); wall(f, x, z, x, z, big ? 0.16 : 0.1, h);
    for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * (big ? 0.75 : 0.6), [px, py, pz] = pt(f, x - uz * o + ux * 0.18, h, z + ux * o + uz * 0.18), [wx, wz] = f.dir(ux, uz), yaw = Math.atan2(wx, wz);
      M(new THREE.BoxGeometry(big ? 0.62 : 0.46, big ? 0.42 : 0.3, 0.16).rotateX(0.75).rotateY(yaw).translate(px, py, pz), '#3c4043'); M(new THREE.BoxGeometry(big ? 0.54 : 0.4, big ? 0.34 : 0.23, 0.02).translate(0, 0, 0.09).rotateX(0.75).rotateY(yaw).translate(px, py, pz), '#fbf9ef', 1.6); }
    if (n > 1) { const o = (n - 1) / 2 * (big ? 0.75 : 0.6) + 0.1; rod(pt(f, x - uz * -o, h - 0.1, z + ux * -o), pt(f, x - uz * o, h - 0.1, z + ux * o), 0.035, '#8d9296'); }
    const [lx, lz] = f.world(x + ux * h * 0.75, z + uz * h * 0.75); lights.push({ x: lx, z: lz, r: big ? 34 : 21, k: big ? 0.8 : 0.72 });
  }
  // chain-link fence with rails and posts, gates left open: gaps [from, to] in metres along it
  function fence(f, x0, z0, x1, z1, gaps = [], h = 3) {
    const L = Math.hypot(x1 - x0, z1 - z0), p = t => [x0 + (x1 - x0) * t / L, z0 + (z1 - z0) * t / L], col = '#2e4a3a'; let t = 0;
    const run = (a, b) => { if (b - a < 0.05) return; const A = p(a), B = p(b); wire.wall(f.world(...A), f.world(...B), 0.04, h, col, 0.055, 0.0035, true); wall(f, ...A, ...B, 0.06, h); for (const y of [0.06, h / 2, h]) rod(pt(f, A[0], y, A[1]), pt(f, B[0], y, B[1]), 0.022, col, 5); const n = Math.max(1, Math.round((b - a) / 3)); for (let i = 0; i <= n; i++) pole(f, ...p(a + (b - a) * i / n), 0.032, 0, h + 0.04, col, 6); };
    for (const [a, b] of [...gaps, [L, L]]) { run(t, a); if (b > a) { const A = p(a), B = p(b); rod(pt(f, A[0], 2.25, A[1]), pt(f, B[0], 2.25, B[1]), 0.025, col, 5); wire.wall(f.world(...A), f.world(...B), 2.27, h, col, 0.055, 0.0035, true); rod(pt(f, A[0], h, A[1]), pt(f, B[0], h, B[1]), 0.022, col, 5); } t = b; }
  }

  // ================= tennis: 10.97 x 23.77 m, net 0.914 m in the middle, 1.07 m at the posts
  const block = (w0, w1, v0, v1) => ({ f: field('block', (w0 + w1) / 2, (v0 + v1) / 2, 'v'), hw: (w1 - w0) / 2, hl: (v1 - v0) / 2, w0, v0 });
  const B1 = block(50.4, 85.3, 96.4, 133.8), B2 = block(38.2, 87.4, 150.8, 186.5), B3 = block(102.6, 153, 156, 192.4);
  for (const b of [B1, B2, B3]) quad(b.f, -b.hw, b.hw, -b.hl, b.hl, CLAY);
  for (const f of TENNIS) {
    const t = 0.05; rectLine(f, 5.485, 11.885, t); for (const s of [-1, 1]) { line(f, s * 4.115 - (s > 0 ? t : 0), s * 4.115 + (s > 0 ? 0 : t), -11.885, 11.885); line(f, -4.115, 4.115, s * 6.4 - t / 2, s * 6.4 + t / 2); line(f, -t / 2, t / 2, s > 0 ? 11.735 : -11.885, s > 0 ? 11.885 : -11.735); } line(f, -t / 2, t / 2, -6.4, 6.4);
    // the net sags to the strap in the middle
    const seg = 8, nh = x => 0.914 + 0.156 * Math.min(1, Math.abs(x) / 6.4) ** 1.4; for (let i = 0; i < seg * 2; i++) { const a = -6.4 + i * 6.4 / seg, b = a + 6.4 / seg, A = pt(f, a, 0.02, 0), Bp = pt(f, b, 0.02, 0); wire.quad(A, Bp, [Bp[0], nh(b) - 0.03, Bp[2]], [A[0], nh(a) - 0.03, A[2]], '#23282a', 0.045, 0.004); rod(pt(f, a, nh(a) - 0.025, 0), pt(f, b, nh(b) - 0.025, 0), 0.026, '#f2f1ec', 5); }
    box(f, 0, 0.45, 0, 0.05, 0.9, 0.012, '#f2f1ec'); for (const s of [-1, 1]) { pole(f, s * 6.4, 0, 0.045, 0, 1.09, '#2e4a3a', 10); }
    wall(f, -6.4, 0, 6.4, 0, 0.07, 1.0);
    // an umpire's chair, a bench for the players, a basket of balls
    const ux = 7.35; for (const [a, b] of [[-0.3, -0.3], [0.3, -0.3], [0.3, 0.3], [-0.3, 0.3]]) rod(pt(f, ux + a * 1.25, 0, b * 1.25), pt(f, ux + a * 0.8, 1.7, b * 0.8), 0.025, '#e9e7e0'); for (let k = 1; k < 5; k++) rod(pt(f, ux + 0.36 - k * 0.015, k * 0.34, -0.33 + k * 0.02), pt(f, ux + 0.36 - k * 0.015, k * 0.34, 0.33 - k * 0.02), 0.018, '#e9e7e0'); box(f, ux, 1.72, 0, 0.55, 0.06, 0.6, '#2f6e4f'); box(f, ux + 0.26, 2.05, 0, 0.05, 0.6, 0.6, '#2f6e4f'); wall(f, ux, 0, ux, 0, 0.42, 2.2);
    for (const s of [-1, 1]) bench(f, 7.3, s * 2.6, 1.6);
  }
  fence(B1.f, -B1.hw, -B1.hl, B1.hw, -B1.hl, [[7.2, 9.6], [24.8, 27.2]]); fence(B1.f, B1.hw, -B1.hl, B1.hw, B1.hl); fence(B1.f, -B1.hw, B1.hl, B1.hw, B1.hl, [[16.2, 18.8]]); fence(B1.f, -B1.hw, -B1.hl, -B1.hw, B1.hl);
  fence(B2.f, -B2.hw, -B2.hl, B2.hw, -B2.hl, [[15, 17.4], [31.4, 33.8]]); fence(B2.f, B2.hw, -B2.hl, B2.hw, B2.hl); fence(B2.f, -B2.hw, B2.hl, B2.hw, B2.hl); fence(B2.f, -B2.hw, -B2.hl, -B2.hw, B2.hl);
  fence(B3.f, -B3.hw, -B3.hl, B3.hw, -B3.hl, [[15.7, 18.1], [32.4, 34.8]]); fence(B3.f, B3.hw, -B3.hl, B3.hw, B3.hl); fence(B3.f, -B3.hw, B3.hl, B3.hw, B3.hl); fence(B3.f, -B3.hw, -B3.hl, -B3.hw, B3.hl);
  for (const [b, n] of [[B1, 2], [B2, 3], [B3, 3]]) for (let i = 0; i <= n; i++) for (const s of [-1, 1]) mast(b.f, -b.hw + 0.35 + (2 * b.hw - 0.7) * i / n, s * 7.5, 8, i === 0 ? 1 : i === n ? -1 : (s > 0 ? 0.7 : -0.7), 0.001, i && i < n ? 2 : 1);

  // ================= beach volleyball: 8 x 16 m, net top 2.43 m; blue tape for lines, padded posts
  { const f = field('sand', 80.15, 57.9, 'w'); quad(f, -20.65, 20.65, -12.3, 12.3, SAND); for (const s of [-1, 1]) { box(f, s * 20.75, 0.09, 0, 0.2, 0.2, 24.8, '#9b7a55'); if (s > 0) box(f, 0, 0.09, 12.4, 41.7, 0.2, 0.2, '#9b7a55'); }
    for (const x of [-20.6, 20.6]) for (const s of [-1, 1]) mast(f, x, s * 7, 9, -x, 0.001, 2); }
  for (const f of BEACH) {
    const t = 0.06; rectLine(f, 4, 8, t, 2);
    for (const s of [-1, 1]) { pole(f, s * 4.9, 0, 0.055, 0, 2.55, '#d8dadb', 10); pole(f, s * 4.9, 0, 0.13, 0.02, 1.9, '#2f6fc0', 12); wall(f, s * 4.9, 0, s * 4.9, 0, 0.14, 2.5); rod(pt(f, s * 4.9, 2.38, 0), pt(f, s * 4.25, 2.38, 0), 0.008, '#d8dadb', 4); rod(pt(f, s * 4.9, 1.5, 0), pt(f, s * 4.25, 1.5, 0), 0.008, '#d8dadb', 4); pole(f, s * 4.03, 0, 0.012, 1.45, 3.2, '#e34b3c', 6); }
    wire.wall(f.world(-4.25, 0), f.world(4.25, 0), 1.47, 2.4, '#2a2d30', 0.1, 0.006); for (const y of [1.47, 2.4]) box(f, 0, y, 0, 8.5, 0.07, 0.02, '#e6d53a');
    wall(f, -4.9, 0, 4.9, 0, 0.05, 1.05, { y: 1.42 });
  }

  // ================= football: the big field with its own lines, a smaller one in yellow across the near half
  const goal = (f, z, w, h, d, r, c = '#f4f4f1') => { // a goal on the line z, opening toward the middle
    const s = Math.sign(z), H = pt(f, 0, h, z)[1]; for (const e of [-1, 1]) { pole(f, e * w / 2, z, r, 0, h, c, 10); rod(pt(f, e * w / 2, 0.03, z), pt(f, e * w / 2, 0.03, z + s * d), 0.025, '#c9cccd'); rod(pt(f, e * w / 2, h, z), pt(f, e * w / 2, h, z + s * d * 0.4), 0.02, '#c9cccd'); rod(pt(f, e * w / 2, h, z + s * d * 0.4), pt(f, e * w / 2, 0.03, z + s * d), 0.02, '#c9cccd'); wall(f, e * w / 2, z, e * w / 2, z + s * d, r, h); }
    rod(pt(f, -w / 2 - r, h, z), pt(f, w / 2 + r, h, z), r, c, 10); rod(pt(f, -w / 2, 0.03, z + s * d), pt(f, w / 2, 0.03, z + s * d), 0.025, '#c9cccd'); wall(f, -w / 2, z + s * d, w / 2, z + s * d, 0.06, h * 0.8); void H;
    const q = (a, b, cc, dd) => wire.quad(pt(f, ...a), pt(f, ...b), pt(f, ...cc), pt(f, ...dd), '#eef0ee', 0.12, 0.007), zb = z + s * d, zt = z + s * d * 0.4;
    q([-w / 2, 0.03, zb], [w / 2, 0.03, zb], [w / 2, h, zt], [-w / 2, h, zt]); q([-w / 2, h, z], [w / 2, h, z], [w / 2, h, zt], [-w / 2, h, zt]); for (const e of [-1, 1]) q([e * w / 2, 0.03, z], [e * w / 2, 0.03, zb], [e * w / 2, h, zt], [e * w / 2, h, z]);
  };
  { const f = BIGFIELD, L = f.hl, W = f.hw, t = 0.12; quad(f, -35.2, 35.2, -53.2, 53.2, TURF);
    rectLine(f, W, L, t); line(f, -W, W, -t / 2, t / 2); arc(f, 0, 0, 9.15, 0, Math.PI * 2, t); arc(f, 0, 0, 0.18, 0, Math.PI * 2, 0.18);
    for (const s of [-1, 1]) { const g = s * L; for (const [hw, d] of [[20.16, 16.5], [9.16, 5.5]]) { line(f, -hw, hw, g - s * d - t / 2, g - s * d + t / 2); for (const e of [-1, 1]) line(f, e * hw - t / 2, e * hw + t / 2, Math.min(g, g - s * d), Math.max(g, g - s * d)); } arc(f, 0, g - s * 11, 9.15, -s * Math.PI / 2 - 0.926, -s * Math.PI / 2 + 0.926, t); arc(f, 0, g - s * 11, 0.15, 0, Math.PI * 2, 0.15); for (const e of [-1, 1]) arc(f, e * W, g, 1, e > 0 ? (s > 0 ? Math.PI : Math.PI / 2) : (s > 0 ? -Math.PI / 2 : 0), e > 0 ? (s > 0 ? 1.5 * Math.PI : Math.PI) : (s > 0 ? 0 : Math.PI / 2), t); goal(f, g, 7.32, 2.44, 2, 0.06); }
    const y = FOOTBALL; rectLine(y, y.hw, y.hl, 0.1, 3); line(y, -y.hw, y.hw, -0.05, 0.05, 3); arc(y, 0, 0, 6, 0, Math.PI * 2, 0.1, 3); for (const s of [-1, 1]) { line(y, -8, 8, s * (y.hl - 9) - 0.05, s * (y.hl - 9) + 0.05, 3); for (const e of [-1, 1]) line(y, e * 8 - 0.05, e * 8 + 0.05, Math.min(s * y.hl, s * (y.hl - 9)), Math.max(s * y.hl, s * (y.hl - 9)), 3); goal(y, s * y.hl, y.goal, y.gh, 1.4, 0.05); }
    for (const z of [-34, 0, 34]) for (const s of [-1, 1]) mast(f, s * 37, z, 15, -s, 0.001, 3, true);
    for (const s of [-1, 1]) for (const z of [-12, 12]) { const o = [0, 0.4, 0.8, 1.2, 1.6, 2].find(o => [-2, 0, 2].every(e => clear(f, s * (36 - o), z + e, 0.2))) ?? 0, X = 36 - o; box(f, s * X, 1.15, z, 0.06, 2.1, 4, '#cfdde2'); box(f, s * (X - 0.5), 2.2, z, 1.1, 0.06, 4.1, '#2f3a40'); bench(f, s * (X - 0.4), z, 3.4); wall(f, s * X, z - 2, s * X, z + 2, 0.06, 2.2); }
  }
  // hockey: 55 x 91.4 m, striking circles, goals 3.66 x 2.14
  for (const [w, v] of [[166.5, 56.1], [145.5, 119.5]]) {
    const f = field('h', w, v, 'w'), t = 0.08; quad(f, -29.3, 29.3, -49.4, 49.4, TURF, 0.8); rectLine(f, 27.5, 45.7, t); line(f, -27.5, 27.5, -t / 2, t / 2);
    for (const s of [-1, 1]) { line(f, -27.5, 27.5, s * 22.9 - t / 2, s * 22.9 + t / 2); const g = s * 45.7; line(f, -1.83, 1.83, g - s * 14.63 - t / 2, g - s * 14.63 + t / 2); for (const e of [-1, 1]) arc(f, e * 1.83, g, 14.63, e > 0 ? 0 : (s > 0 ? -Math.PI : Math.PI), e > 0 ? (s > 0 ? -Math.PI / 2 : Math.PI / 2) : (s > 0 ? -Math.PI / 2 : Math.PI / 2), t); goal(f, g, 3.66, 2.14, 1.2, 0.045); }
    if (!coarse) for (const s of [-1, 1]) for (const z of [-30, 30]) mast(f, s * 31, z, 15, -s, 0.001, 3, true);
  }
  // rugby posts on the grass fields beyond the canal
  for (const [cx, cz, along] of [[414.7, 405.2, 1], [335.8, 437.1, 1]]) { const f = { ...field('r', 0, 0, 'v'), c: [cx, cz] }; f.world = (x, z) => [cx + f.X[0] * x + f.Z[0] * z, cz + f.X[1] * x + f.Z[1] * z]; void along; for (const s of [-1, 1]) { for (const e of [-1, 1]) { pole(f, e * 2.8, s * 45, 0.07, 0, 9, '#f1f0ec', 10); wall(f, e * 2.8, s * 45, e * 2.8, s * 45, 0.1, 9); } rod(pt(f, -2.8, 3, s * 45), pt(f, 2.8, 3, s * 45), 0.05, '#f1f0ec'); } for (const z of [-45, -23, 0, 23, 45]) line(f, -33, 33, z - 0.06, z + 0.06, 0.9); for (const e of [-33, 33]) line(f, e - 0.06, e + 0.06, -45, 45, 0.9); }
  // the panna cage: a little round court with low goals, between the terrace and the sand
  { const f = field('p', 55.9, 87.0, 'v'), n = 10, R = 3.3; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, q = [[0, 0], [Math.cos(a) * R, Math.sin(a) * R], [Math.cos(b) * R, Math.sin(b) * R]]; for (const [x, z] of q) { const [px, pz] = f.world(x, z); P.push(px, heightAt(px, pz) + Y, pz); K.push(PAVE, 1, x, z); E.push(0, 0, 1); }
      const A = [Math.cos(a) * R, Math.sin(a) * R], Bq = [Math.cos(b) * R, Math.sin(b) * R], open = i === 2; if (open) { for (const e of [A, Bq]) pole(f, ...e, 0.04, 0, 1.1, '#e2dd2c'); continue; }
      const g = i === 7 || i === 4; for (const y of g ? [0.65, 1.05] : [0.12, 0.42, 0.72, 1.05]) rod(pt(f, A[0], y, A[1]), pt(f, Bq[0], y, Bq[1]), y > 1 ? 0.04 : 0.02, g ? '#f4f4f1' : '#3a3d40'); pole(f, ...A, 0.04, 0, 1.1, '#e2dd2c'); wall(f, ...A, ...Bq, 0.05, 1.05); } }

  // ---- the ground mesh
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); geo.setAttribute('aK', new THREE.Float32BufferAttribute(K, 4)); geo.setAttribute('aE', new THREE.Float32BufferAttribute(E, 3));
  const C = h => ({ value: new THREE.Color(h) });
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uClay: C('#b05c3d'), uSand: C('#dcc694'), uTurf: C('#4e8a41'), uWhite: C('#f1efe8'), uBlue: C('#2f6fc0'), uYellow: C('#e6cf3c'), uPave: C('#8b8f93') },
    vertexShader: /* glsl */`attribute vec4 aK; attribute vec3 aE; varying vec4 vK; varying vec3 vWorld; varying float vA;
      void main() { vK = aK; vec3 q = position; float w = max(aE.z, distance(position, cameraPosition) * 0.0011); vA = aK.x > 2.5 && aK.x < 3.5 ? aE.z / w : 1.0; q.xz += aE.xy * (w - aE.z); vWorld = q; gl_Position = projectionMatrix * viewMatrix * vec4(q, 1.0); }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG} uniform vec3 uClay, uSand, uTurf, uWhite, uBlue, uYellow, uPave; varying vec4 vK; varying vec3 vWorld; varying float vA;
      void main() {
        int k = int(vK.x + 0.5); vec2 p = vWorld.xz; vec3 n = vec3(0.0, 1.0, 0.0), c;
        float d = length(vWorld - cameraPosition), near = 1.0 - smoothstep(18.0, 60.0, d);
        float a = texture2D(uNoise, p * 0.05).r, b = texture2D(uNoise, p * 0.41).g, f = texture2D(uNoise, p * 2.3).a;
        if (k == 0) { // clay: worn paler behind the baselines, fine grit, the odd slide mark
          float worn = texture2D(uNoise, vec2(p.x * 0.35 + p.y * 0.1, p.y * 0.05)).g;
          c = uClay * (0.86 + 0.24 * a) * (0.95 + 0.1 * f * near); c = mix(c, uClay * vec3(1.22, 1.3, 1.35), 0.35 * smoothstep(0.55, 0.8, worn));
        } else if (k == 1) { // sand: soft dimples, lit by their slope
          float e = 0.12; vec2 q = p * 0.62; float h0 = texture2D(uNoise, q).g + 0.45 * texture2D(uNoise, q * 3.1).a, hx = texture2D(uNoise, q + vec2(e * 0.62, 0.0)).g + 0.45 * texture2D(uNoise, (q + vec2(e * 0.62, 0.0)) * 3.1).a, hz = texture2D(uNoise, q + vec2(0.0, e * 0.62)).g + 0.45 * texture2D(uNoise, (q + vec2(0.0, e * 0.62)) * 3.1).a;
          n = normalize(vec3((h0 - hx) * 1.5 * near, 1.0, (h0 - hz) * 1.5 * near)); c = uSand * (0.86 + 0.16 * a + 0.12 * h0 * near) * (0.94 + 0.12 * f * near);
          c *= 0.92 + 0.12 * smoothstep(0.86, 1.0, dot(n, normalize(uSunDir + vec3(0.0, 0.9, 0.0))));
        } else if (k == 2) { // artificial turf in mown-looking stripes
          float s = step(0.5, fract(vK.w / 11.0)); c = uTurf * vK.y * (0.9 + 0.13 * s) * (0.9 + 0.2 * a) * (0.9 + 0.2 * f * near + 0.06 * b);
        } else if (k == 3) c = (vK.y > 2.5 ? uYellow : vK.y > 1.5 ? uBlue : uWhite * min(vK.y, 1.0)) * (0.88 + 0.14 * b);
        else c = uPave * (0.92 + 0.14 * a) * (0.95 + 0.08 * f * near);
        c *= 1.0 - 0.2 * uWet;
        gl_FragColor = vec4(fog(lightAt(c, n, vWorld), vWorld), vA);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2,
  });
  const ground = new THREE.Mesh(geo, mat); ground.layers.set(1); ground.renderOrder = 0.9; geo.computeBoundingSphere();
  const solid = new THREE.Mesh(mergeGeometries(S), solidMaterial()); solid.geometry.computeBoundingSphere();
  group.add(ground, solid, wire.build());
  return { group, lights, stats: { triangles: P.length / 9 + solid.geometry.attributes.position.count / 3 } };
}
