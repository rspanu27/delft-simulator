// EEMCS (EWI, Mekelweg 4, building 36): the 90 m tower, the tallest building in Delft, and its long low wing on Mekelpark.
// From photos (Wikimedia Commons "EWI Gebouw, TU Delft", "Faculty EEMCS", "EWI-gebouw TU-Delft", "Mekelweg"):
//   Tower     two slabs side by side, one shifted 18 m south. The one toward the park has blue-grey end walls and a dark band at the
//             top with "TU Delft"; the one behind it red-orange ends, with a clock on the south one, and a red crown
//             that stands out all round. Long sides: a dense silver grid, blue-grey glass, scattered light panels.
//   Low wing  240 m along the park: three floors of pale wired glass in two rows, steel-blue strips between the floors,
//             slender white fins every 1.85 m, a thin red-orange edge under it; below, set back, a black ground floor of
//             piers, louvred doors and dark windows, with a few blue doorways.
//   Entrance  the first 19 m of the low wing stand on columns (OSM: min_height 3): you walk in under it, over the court, to the
//             glass porch at the foot of the tower. The porch is on the map; how the lobby looks inside is made up.
// Footprints from OSM building parts, worked out along the building: s runs south from the origin, t toward the park.
import * as THREE from 'three';
import { walls, wall, cap, band, ccw, offset, merge, gridMaterial, withUV, std, prism, clearGlass } from './kit.js';
import { wordmark } from '../sign.js';
import { edgeOf, placer, front, room, table, pendant, planter, totem, lit, box, pole } from './detail.js';
import { post } from '../geom.js';

const U = [0.3964, 0.9181], N = [0.9181, -0.3964], at = (s, t) => [U[0] * s + N[0] * t, U[1] * s + N[1] * t];
const LOW = [[80.9, 241.9], [64.9, 204.8], [56.9, 186.4], [15.7, 204.0], [17.1, 207.4], [13.2, 209.1], [10.6, 203.7], [5.0, 206.0], [5.9, 208.2], [-1.1, 211.3], [-2.1, 209.1], [-17.1, 215.5], [-22.5, 203.2], [5.3, 191.3], [-37.1, 94.0], [8.6, 74.5], [-1.0, 52.4], [-22.8, 61.7], [-25.6, 55.3], [-17.7, 54.5], [-2.8, 48.1], [-3.8, 45.7], [5.5, 42.1], [93.4, 245.4], [84.1, 249.3]];
const HEAD = [[-11.4, 28.3], [-2.1, 24.2], [5.5, 42.1], [-3.8, 45.7]]; // the raised north end of the low wing
const WEST = [[-54.9, 12.8], [-40.7, 46.0], [-84.6, 64.8], [-98.8, 31.6]];
const HV = [[64.9, 204.8], [80.9, 241.9], [57.2, 252.5], [34.2, 262.5], [24.2, 238.1], [17.5, 224.0], [63.8, 204.1]];
const RED = '#c8452f', DARK = '#2a3036', STEEL = '#566b7d', BLUE = '#35607f', FIN = '#eef1f1', BLACK = '#25282b', LOWWALL = '#dddbd4', ROOF = '#8a8d90';
const GF = 4.0, CELL = [1.85, 3.65], DOORS = [49.5, 110.4, 210.7]; // where the paths on the map meet the long front

export default function eemcs({ building, solidMat }) {
  const y0 = building.base, S = [], G1 = [], G2 = [], GL = [], M = [], solids = [], solid = (id, ring, h, base = 0) => solids.push({ id, rings: [ring], base: y0 + base, top: y0 + h, h: h - base, passages: building.passages, ...(base ? { mh: base, minY: y0 + base } : {}) });
  const towerMat = gridMaterial({ cell: [1.8, 3.65], glass: [0.9, 0.8], frameHex: '#cfd4d8', glassHex: '#465d73', variety: 0.3, varietyHex: '#93a5b3', lit: 0.4, pi: true }); // at night the lit windows spell a pi
  const lowMat = gridMaterial({ cell: CELL, glass: [0.96, 0.74], frameHex: '#e9eded', glassHex: '#a3b0b3', variety: 0.12, varietyHex: '#6f7d82', lit: 0.4, bars: [1, 2], deep: 0.04 });

  // ---- the tower: the slab toward the park (A) and the one behind it (B)
  const top = y0 + 84, band1 = y0 + 89.5, A = { s0: -22.2, s1: 40.4, t0: -48, t1: -38.55 }, B = { s0: -10, s1: 58.4, t0: -55.5, t1: -45.45 };
  const face = (list, p, q, a, b, hex, o) => list.push(wall(at(...p), at(...q), a, b, hex, o)), glassy = (p, q, sign = false, from = y0 + 4.6) => {
    face(G1, p, q, from, top, LOWWALL, { gridY: from }); face(S, p, q, top, band1, DARK, { grid: false });
    if (!sign) return; const a = at(...p), b = at(...q), L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L], k = 2.3; // "TU Delft" on the dark band, white with the cyan U
    const wm = wordmark({ ink: '#f3f3f1', accent: '#00A6D6', depth: 0.2, y0: 0, withFlame: false }), g = merge(wm.parts.map(withUV)).translate(-wm.total / 2, 0, 0).scale(k, k, k);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(n[1], 0, -n[0]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, n[1])).setPosition((a[0] + b[0]) / 2 + n[0] * 0.25, top + 0.35, (a[1] + b[1]) / 2 + n[1] * 0.25)); S.push(g);
  };
  glassy([A.s0, A.t1], [A.s1, A.t1], true); glassy([B.s0, A.t0], [A.s0, A.t0]);                                       // A: the park side, and the stretch at the back that stands free
  glassy([B.s1, B.t0], [B.s0, B.t0], true); glassy([A.s1, B.t1], [B.s1, B.t1]);                                      // B: the west side, and the stretch that sticks out south of A
  face(S, [A.s0, A.t0], [A.s0, A.t1], y0, band1, STEEL, { grid: false }); face(S, [A.s1, A.t1], [A.s1, A.t0], y0, band1, STEEL, { grid: false }); face(S, [B.s0, B.t0], [B.s0, A.t0], y0, band1, RED, { grid: false }); face(S, [B.s1, B.t1], [B.s1, B.t0], y0, band1, RED, { grid: false });
  const ringA = ccw([at(A.s0, A.t0), at(A.s1, A.t0), at(A.s1, A.t1), at(A.s0, A.t1)]), ringB = ccw([at(B.s0, B.t0), at(B.s1, B.t0), at(B.s1, B.t1), at(A.s1, B.t1), at(A.s1, A.t0), at(B.s0, A.t0)]), rectB = ccw([at(B.s0, B.t0), at(B.s1, B.t0), at(B.s1, B.t1), at(B.s0, B.t1)]);
  S.push(cap([ringA], band1, '#5d6268'), cap([ringB], band1, '#5d6268')); solid('ewi-a', ringA, 95); solid('ewi-b', ringB, 95);
  // joints in the panels of the end walls, the dark slot in the red one, and its clock
  for (const [s, dir, t0, t1, hex] of [[A.s0, -1, A.t0, A.t1, '#4c606f'], [A.s1, 1, B.t1, A.t1, '#4c606f'], [B.s0, -1, B.t0, A.t0, '#b53c28'], [B.s1, 1, B.t0, B.t1, '#b53c28']]) { const e = dir > 0 ? edgeOf(at(s, t1), at(s, t0)) : edgeOf(at(s, t0), at(s, t1)), put = placer(S, e, y0); for (let h = 4; h < 89; h += 3.65) put(e.L / 2, 0.005, h, e.L, 0.05, 0.02, hex); for (let q = 1; q < e.L; q += 1.7) put(q, 0.005, 45, 0.04, 89, 0.02, hex);
    if (s === B.s1) { put(e.L - 1.0, 0.02, 45, 1.1, 89, 0.05, '#2b2f33'); const c = e.L / 2 - 0.6, h = 84.2; for (let k = 0; k < 12; k++) { const a = k * Math.PI / 6, [x, z] = e.at(c + Math.sin(a) * 2.1, 0.12); S.push(std(new THREE.BoxGeometry(0.2, k % 3 ? 0.6 : 0.95, 0.12).rotateZ(-a).rotateY(Math.atan2(e.n[0], e.n[1])).translate(x, y0 + h + Math.cos(a) * 2.1, z), '#24272a')); } for (const [a, l, w] of [[0.9, 1.3, 0.24], [-0.35, 1.9, 0.16]]) { const [x, z] = e.at(c + Math.sin(a) * l / 2, 0.16); S.push(std(new THREE.BoxGeometry(w, l, 0.08).rotateZ(-a).rotateY(Math.atan2(e.n[0], e.n[1])).translate(x, y0 + h + Math.cos(a) * l / 2, z), '#24272a')); } } }
  // on top: B under its red crown with ribs, a plant room; A with a railing; masts and a dish
  S.push(cap([offset(rectB, 1.5)], band1 + 0.02, '#33383d', true), ...band(rectB, band1, band1 + 2.7, 1.5, RED), cap([offset(rectB, 1.5)], band1 + 2.7, '#7d3a2c')); for (const e of [edgeOf(at(B.s0, B.t1), at(B.s1, B.t1)), edgeOf(at(B.s1, B.t0), at(B.s0, B.t0)), edgeOf(at(B.s1, B.t1), at(B.s1, B.t0)), edgeOf(at(B.s0, B.t0), at(B.s0, B.t1))]) { const put = placer(S, e, 0); for (let q = -1.2; q < e.L + 1.3; q += 0.9) put(q, 1.53, band1 + 1.35, 0.1, 2.7, 0.08, '#a93a27'); }
  S.push(...prism(offset(rectB, -2.5), band1 + 2.7, band1 + 5.6, DARK, '#4d5258', { grid: false }), ...prism(offset(ringA, -2.6), band1, band1 + 2.6, '#6d7276', '#4d5258', { grid: false })); { const e = edgeOf(at(A.s0, A.t1), at(A.s1, A.t1)), put = placer(S, e, 0); for (const h of [0.55, 1.1]) put(e.L / 2, -0.15, band1 + h, e.L, 0.05, 0.05, '#c9cdd0'); for (let q = 0; q <= e.L; q += 1.8) put(q, -0.15, band1 + 0.55, 0.05, 1.1, 0.05, '#c9cdd0'); }
  for (const [s, h] of [[2, 9], [38, 6.5]]) { const [x, z] = at(s, -51); S.push(std(new THREE.CylinderGeometry(0.12, 0.2, h, 6).translate(x, band1 + 5.6 + h / 2, z), '#d9dbdc'), std(new THREE.BoxGeometry(1.4, 0.1, 0.1).translate(x, band1 + 5.6 + h * 0.8, z), '#d9dbdc')); }
  { const [x, z] = at(16, -50); S.push(std(new THREE.SphereGeometry(1.1, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2.6).scale(1, 0.45, 1).rotateZ(1.1).translate(x, band1 + 7.2, z), '#f1f1ef'), std(new THREE.CylinderGeometry(0.1, 0.1, 1.8, 5).translate(x, band1 + 6.3, z), '#c9cbcc')); }
  // the foot of the tower: dark glass between steel columns, all round
  const foot = (p, q) => { const e = edgeOf(at(...p), at(...q)), put = placer(S, e, y0), n = Math.max(1, Math.round(e.L / 3.6)); put(e.L / 2, -0.05, 2.3, e.L, 4.6, 0.1, '#3a464e'); put(e.L / 2, 0.06, 4.45, e.L, 0.36, 0.24, '#8f979c'); put(e.L / 2, 0.06, 0.2, e.L, 0.4, 0.2, '#6d6a65'); for (let k = 0; k <= n; k++) put(e.L * k / n, 0.08, 2.3, 0.22, 4.6, 0.26, '#aeb5b9'); for (let k = 0; k < n; k++) put(e.L * (k + 0.5) / n, 0.02, 2.4, 0.06, 4, 0.08, '#c9cfd2'); };
  foot([B.s0, A.t0], [A.s0, A.t0]); foot([B.s1, B.t0], [B.s0, B.t0]); foot([A.s1, B.t1], [B.s1, B.t1]); foot([A.s0, A.t1], [9, A.t1]); foot([35, A.t1], [A.s1, A.t1]);

  // ---- the way in: the lobby behind clear glass, the porch with its revolving door, a canopy
  {
    const e = edgeOf(at(9, A.t1), at(35, A.t1)), put = placer(S, e, y0), L = e.L, D = 8.2, H = 4.25; front(S, GL, e, 0, L, y0, 0.12, H, { step: 2.17, rails: [2.7], frame: '#aeb5b9' }); room(S, e, 0, L, D, y0, 0.12, H, { floor: '#5b5f63', wall: '#d3d6d6', back: '#2f4a5f', ceil: '#e4e6e4', lamps: 7, rows: 3 }); put(L / 2, 0.06, 4.45, L, 0.36, 0.24, '#8f979c');
    put(7.5, -5.4, 0.62, 7, 1.06, 0.9, '#e9ebea'); put(7.5, -4.94, 0.62, 6.6, 0.5, 0.04, '#00a6d6', 0.5); put(7.5, -5.4, 1.18, 7.2, 0.06, 1.05, '#33383d'); for (const s of [6, 9]) { put(s, -5.5, 1.44, 0.6, 0.38, 0.04, '#17191b'); put(s, -5.5, 1.24, 0.08, 0.1, 0.08, '#3a3d40'); } M.push(lit('TU Delft', 0.62, e, 7.5, -D + 0.08, y0 + 2.9, { color: '#ffffff', weight: 700, glow: 1 }), lit('Electrical Engineering, Mathematics', 0.27, e, 18.5, -D + 0.08, y0 + 3.2, { color: '#ffffff', glow: 0.9 }), lit('and Computer Science', 0.27, e, 18.5, -D + 0.08, y0 + 2.8, { color: '#ffffff', glow: 0.9 }));
    for (const s of [14.4, 16.4, 20.6, 22.6]) { put(s, -D + 0.1, 1.3, 1.3, 2.35, 0.1, '#b9bfc2'); put(s, -D + 0.16, 1.25, 0.03, 2.2, 0.03, '#4a4f52'); put(s, -D + 0.16, 2.62, 0.4, 0.14, 0.04, '#ff9a3c', 1); } for (let k = 0; k < 5; k++) { table(S, e, 2 + k * 5.4, -1.9, y0 + 0.12, { chair: k % 2 ? '#c8452f' : '#35607f', k }); pendant(S, e, 2 + k * 5.4, -1.9, y0, H, 2.6, k % 2 ? '#c8452f' : '#35607f', 0.22); }
    { const [x, z] = e.at(24.4, -3.6); for (let k = 0; k < 9; k++) { const a = k * 0.7; S.push(std(new THREE.BoxGeometry(0.12, 0.12, 1.6).rotateY(a).translate(x, y0 + 0.5 + k * 0.32, z), ['#c8452f', '#00a6d6', '#e2a82c'][k % 3])); } pole(S, x, y0 + 0.1, y0 + 3.4, z, 0.05, '#8f979c', 8); }
    // the porch (OSM w455235678), 7 m wide, standing 6 m out into the court
    const c = 13.1, w = 3.6, P = 5.9, HP = 3.05, o = edgeOf(e.at(c - w, P), e.at(c + w, P)), sides = [edgeOf(e.at(c - w, 0), e.at(c - w, P)), edgeOf(e.at(c + w, P), e.at(c + w, 0))]; front(S, GL, o, 0, w - 1.25, y0, 0.1, HP, { step: 1.2, frame: '#33383d' }); front(S, GL, o, w + 1.25, w * 2, y0, 0.1, HP, { step: 1.2, frame: '#33383d' }); for (const q of sides) front(S, GL, q, 0, P, y0, 0.1, HP, { step: 1.5, frame: '#33383d' });
    put(c, P / 2, 0.05, w * 2, 0.1, P, '#4c5054'); put(c, P / 2 + 0.8, HP + 0.16, w * 2 + 1.8, 0.32, P + 2.2, '#33383d'); put(c, P / 2 + 0.8, HP - 0.01, w * 2 + 1.6, 0.03, P + 2, '#e4e6e4'); put(c, P + 1.92, HP + 0.16, w * 2 + 1.84, 0.34, 0.08, RED); for (const s of [-3.2, -1.1, 1.1, 3.2]) for (const t of [1.6, 4.4, P + 1]) put(c + s, t, HP - 0.04, 0.4, 0.04, 0.4, '#fff0cf', 1);
    { const [x, z] = e.at(c, P - 0.2); GL.push(std(new THREE.CylinderGeometry(1.2, 1.2, 2.5, 20, 1, true).translate(x, y0 + 1.35, z), '#a9c4c6')); for (const h of [2.72, 0.12]) S.push(std(new THREE.CylinderGeometry(1.27, 1.27, h > 1 ? 0.3 : 0.06, 24).translate(x, y0 + h, z), '#33383d')); for (let k = 0; k < 4; k++) S.push(std(new THREE.BoxGeometry(1.15, 2.3, 0.04).translate(0.58, 0, 0).rotateY(k * Math.PI / 2 + 0.5).translate(x, y0 + 1.35, z), '#8fa3ab')); pole(S, x, y0 + 0.1, y0 + 2.6, z, 0.05, '#c9cfd2', 8); }
    M.push(lit('EEMCS', 0.85, o, w, 1.98, y0 + HP + 0.82, { color: '#ffffff', weight: 700, glow: 1 })); { const q = placer(S, o, y0); q(w, 1.86, HP + 0.82, 4.2, 1.0, 0.08, '#33383d'); } solid('ewi-porch', ccw([e.at(c - w, 0), e.at(c + w, 0), e.at(c + w, P + 0.9), e.at(c - w, P + 0.9)]), 3.4);
    // the court: benches with green, bicycle hoops along the tower, lamps
    for (const [k, s] of [[0, 2.5], [1, 22]]) { planter(S, e, s, 8.6, y0, 4.4, { hex: '#8f979c', h: 0.5, d: 1.1, green: '#7d9148' }); put(s, 9.45, 0.44, 4.2, 0.08, 0.5, '#a8743f'); for (const q of [-1.7, 0, 1.7]) put(s + q, 9.45, 0.2, 0.12, 0.4, 0.4, '#6d7276'); solids.push({ id: `ewi-bench${k}`, rings: [ccw([e.at(s - 2.2, 8.0), e.at(s + 2.2, 8.0), e.at(s + 2.2, 9.7), e.at(s - 2.2, 9.7)])], base: y0, top: y0 + 0.8, h: 0.8 }); }
  }

  // ---- the low-rise. Its glass wall: strips of pale panes, steel blue between the floors, white fins standing out
  const glassWall = (ring, h, lo = GF) => { S.push(...band(ring, y0 + lo, y0 + lo + 0.24, 0.1, RED)); G2.push(walls(ring, y0 + lo + 0.24, y0 + h, BLUE, { gridY: y0 + lo + 0.3, cell: CELL, margin: 0.1 }));
    for (let i = 0; i < ring.length; i++) { const e = edgeOf(ring[i], ring[(i + 1) % ring.length]), n = Math.floor((e.L - 0.2) / CELL[0]); if (n < 1) continue; const put = placer(S, e, y0), g0 = (e.L - n * CELL[0]) / 2; for (let k = 0; k <= n; k++) put(g0 + k * CELL[0], 0.12, (lo + 0.24 + h) / 2, 0.075, h - lo - 0.24, 0.24, FIN); }
    S.push(cap([ring], y0 + h, ROOF), ...band(ring, y0 + h - 0.12, y0 + h + 0.45, 0.16, '#5f666b')); };
  const FRONT = edgeOf([5.5, 42.1], [93.4, 245.4]), isFront = p => Math.hypot(p[0] - 5.5, p[1] - 42.1) < 0.2, SET = 0.8, off = 40.8; // s along the front = position - off
  S.push(walls(LOW, y0, y0 + GF, BLACK, { grid: false, skip: isFront })); glassWall(ccw(LOW), 15.5); solid('ewi-low', LOW, 15.5);
  S.push(walls(WEST, y0, y0 + GF, BLACK, { grid: false })); glassWall(ccw(WEST), 8); solid('ewi-west', WEST, 8);
  S.push(walls(HV, y0, y0 + 18, '#9aa1a8', { grid: false }), cap([HV], y0 + 18, ROOF), ...band(HV, y0 + 17.9, y0 + 18.7, 0.12, '#e3e5e6')); solid('ewi-hall', HV, 18);
  { // the black ground floor on Mekelpark, 0.8 m back: piers every other fin, and between them louvres, doors, dark windows
    const e = FRONT, put = placer(S, e, y0), L = e.L, W2 = CELL[0] * 2, n = Math.floor(L / W2), g0 = (L - n * W2) / 2; put(L / 2, -SET - 0.05, GF / 2, L, GF, 0.1, '#1d2023'); put(L / 2, -SET / 2, GF - 0.04, L, 0.08, SET, '#4a4f53'); put(L / 2, -SET + 0.06, 0.16, L, 0.32, 0.14, '#3a3d40');
    const doors = DOORS.map(s => Math.round((s - off - g0) / W2 - 0.5));
    for (let k = 0; k <= n; k++) { put(g0 + k * W2, -SET + 0.16, GF / 2, 0.46, GF, 0.32, '#2b2e32'); for (let h = 0.4; h < GF; h += 0.36) put(g0 + k * W2, -SET + 0.325, h, 0.46, 0.02, 0.012, '#1a1c1e'); }
    for (let k = 0; k < n; k++) { const s = g0 + (k + 0.5) * W2, w = W2 - 0.46, kind = doors.includes(k) ? 'door' : ['louvre', 'glass', 'glass', 'gate', 'high', 'glass', 'louvre', 'gate'][(k * 5 + (k >> 3)) % 8];
      if (kind === 'louvre') for (let h = 0.5; h < GF - 0.3; h += 0.17) put(s, -SET + 0.04, h, w, 0.05, 0.09, '#33373b');
      if (kind === 'gate') { put(s, -SET + 0.03, 1.55, w - 0.1, 2.7, 0.07, '#303438'); for (const q of [-w / 4, 0, w / 4]) put(s + q, -SET + 0.075, 1.55, 0.03, 2.6, 0.02, '#17191b'); put(s + 0.4, -SET + 0.08, 2.35, 0.34, 0.2, 0.02, '#e9ebe8'); put(s, -SET + 0.05, 3.4, w - 0.1, 0.7, 0.05, '#4b5a62', 0.25); }
      if (kind === 'glass' || kind === 'high') { const lo = kind === 'high' ? 2.3 : 0.75, on = (k * 7) % 5 < 3; put(s, -SET + 0.03, (lo + GF - 0.35) / 2, w - 0.1, GF - 0.35 - lo, 0.05, on ? '#5b6c74' : '#3d4a52', on ? 0.55 : 0.05); for (const q of [-w / 3, 0, w / 3]) put(s + q * 0.98, -SET + 0.07, (lo + GF - 0.35) / 2, 0.05, GF - 0.35 - lo, 0.06, '#aeb5b9'); for (const h of [lo, 2.7, GF - 0.35]) put(s, -SET + 0.07, h, w - 0.1, 0.05, 0.06, '#aeb5b9'); }
      if (kind === 'door') { // a blue doorway with glass doors, a light over it, a red canopy
        put(s, -SET + 0.02, 1.75, w, 3.5, 0.06, '#2f6fa8'); for (const q of [-0.62, 0.62]) { put(s + q, -SET + 0.07, 1.25, 1.14, 2.3, 0.05, '#26313a'); put(s + q, -SET + 0.1, 1.3, 0.9, 1.95, 0.03, '#ffe2ac', 0.5); put(s + q * 0.25, -SET + 0.14, 1.2, 0.04, 0.8, 0.05, '#d9dcdd'); } put(s, 0.75, 3.05, w + 1.0, 0.16, 3.0, RED); put(s, 0.75, 2.95, w + 0.8, 0.04, 2.8, '#e4e6e4'); put(s, 0.9, 2.92, 1.5, 0.04, 0.2, '#fff0cf', 1); for (const q of [-1, 1]) { const [x, z] = e.at(s + q * (w / 2 + 0.3), 2.0); pole(S, x, y0, y0 + 3, z, 0.05, '#c9cfd2', 8); solids.push(post('ewi-door-post', x, z, 0.09, y0, 3)); } put(s, 0.6, 0.03, w + 0.4, 0.06, 2.8, '#8d9092'); M.push(lit('EEMCS', 0.34, e, s, 2.27, y0 + 3.05, { color: '#ffffff', weight: 700, glow: 1 })); } }
    // the lowest strip of the glass wall is dark: louvres over the whole length
    put(L / 2, 0.02, GF + 0.62, L, 0.62, 0.05, '#3a4349'); for (const h of [0.45, 0.62, 0.79]) put(L / 2, 0.05, GF + h, L, 0.03, 0.03, '#59646b');
    for (let s = 9; s < L - 6; s += 17.5) { const [x, z] = e.at(s, -5); box(S, x, y0 + 16.3, z, 3.4, 1.5, 2.2, e.yaw, '#9a9fa2'); pole(S, ...[e.at(s + 6, -4)].flatMap(([a, b]) => [a, y0 + 15.5, y0 + 17.4, b]), 0.25, '#b9bdbf', 10); }
  }
  { // the raised end: the same glass wall over a white soffit, dark columns, lamps, the number of the building
    const h = ccw(HEAD.map(p => [...p])), e = edgeOf([-2.1, 24.2], [5.5, 42.1]), put = placer(S, e, y0); glassWall(h, 15.5); S.push(cap([h], y0 + GF + 0.02, '#dfe2e1', true)); solid('ewi-head', h, 15.5, GF);
    for (const s of [1.3, 7.1, 12.9, 18.4]) for (const t of [-1.2, -8.9]) { const [x, z] = e.at(s, t); box(S, x, y0 + GF / 2, z, 0.5, GF, 0.5, e.yaw, '#2b2e32'); box(S, x, y0 + 0.1, z, 0.62, 0.2, 0.62, e.yaw, '#8d9092'); solids.push(post('ewi-column', x, z, 0.34, y0, GF)); } for (const s of [4.2, 10, 15.7]) for (const t of [-3, -5, -7]) put(s, t, GF - 0.02, 1.5, 0.05, 0.14, '#fff6e0', 1);
    M.push(lit('Electrical Engineering, Mathematics and Computer Science', 0.42, e, e.L / 2, 0.3, y0 + GF + 0.62, { color: '#ffffff', weight: 600, glow: 1 })); put(e.L / 2, 0.24, GF + 0.62, 12.6, 0.62, 0.06, '#2f3a42');
    const [x, z] = e.at(-1.6, 3.4); totem(S, M, x, z, y0, Math.atan2(e.n[0], e.n[1]), 36, ['TU Delft', 'Electrical Eng.', 'Mathematics', 'Computer Sc.']); solids.push(post('ewi-totem', x, z, 0.35, y0, 3.5));
  }
  const group = new THREE.Group(); group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G1), towerMat), new THREE.Mesh(merge(G2), lowMat), clearGlass(null, 0, 0, { list: GL }), ...M);
  return { object: group, hollow: true, solids };
}
