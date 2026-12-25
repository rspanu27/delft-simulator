// Pulse (Ector Hoogstad, 2018), Landbergstraat 19: the energy-neutral teaching building between Industrial Design and Mechanical
// Engineering. From photos (the architects' own, Archello, Bouwen met Staal 268, Wikimedia Commons "Delft University of
// Technology Pulse building"): a low glass ground floor between the two neighbours, and across it a long box in warm grey
// metal that juts out 11 m over the square, with one huge window beside the white letters. The long west side carries two
// pairs of framed screens of fine mesh over its windows. At the back the box hangs lower, over the service road that runs
// under it to the courtyard. The measures are in pulseplan.js, the inside in pulsehall.js. Footprint: OSM w385279659.
import * as THREE from 'three';
import { std, walls, merge, ccw, offset, gridMaterial, clearGlass, withUV, boxGeo } from './kit.js';
import { wordmark } from '../sign.js';
import { edgeOf, table } from './detail.js';
import { lightRoom } from '../look.js';
import { Bag } from './bag.js';
import { FRAME, LEN, WID, F0, FM, F1, F2, S0, S1, SM, C2, ROOF, TOP, WING, DOORS, WALKWAY, inWing, inBlock, at } from './pulseplan.js';
import { buildInside } from './pulsehall.js';

const METAL = '#aaa297', PALE = '#bcb5a9', JOINT = '#857e73', DARK = '#23272a', UNDER = '#33363a';

export default function pulse({ building, solidMat, coarse = false }) {
  const y0 = building.base, X = new Bag(), S = [], solids = [], group = new THREE.Group(), near = new THREE.Group(), far = new THREE.Group();
  const bx = (u0, u1, v0, v1, lo, hi, hex, glow = 0) => X.box((u0 + u1) / 2, (lo + hi) / 2, (v0 + v1) / 2, u1 - u0, hi - lo, v1 - v0, hex, 0, glow), rect = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
  const { v0: W0, v1: W1, u0: U0, u1: U1, notch: [UN, VN], glass: VG, roof: RW, top: TW } = WING;

  // ---- the paving under the ends that jut out, on both sides of the road; the foot of the ground floor
  for (const r of [rect(U1 + 0.05, 44.82, VN, W1), rect(49.18, 51.55, -14, W1)]) X.flat(r, 0.03, true, '#8f8d88'); X.flat([[U0 - 0.1, W0], [U0 - 0.1, W1], [U1 + 0.1, W1], [U1 + 0.1, VN], [UN, VN], [UN, W0]], F0 - 0.03, true, '#77756f'); bx(U0 - 0.12, U0 + 0.1, W0, VG, 0, F0 - 0.005, '#77756f'); bx(U1 - 0.1, U1 + 0.12, 3.7, 15.4, 0, F0 - 0.005, '#77756f');

  // ---- the box: its long sides. Bands of metal with joints, rows of windows between them (glass and posts come with the inside)
  const joints = (put, a, b, lo, hi) => { const n = Math.round((b - a) / 2.6); for (let k = 1; k < n; k++) put(a + (b - a) * k / n, lo, hi); };
  for (const [v, s] of [[0, -1], [WID, 1]]) { const o = v + s * 0.14, i = v - s * 0.12, [a, b] = [Math.min(o, i), Math.max(o, i)], hex = s < 0 ? PALE : METAL, seam = (u, lo, hi) => X.box(u, (lo + hi) / 2, o + s * 0.004, 0.025, hi - lo, 0.012, JOINT);
    bx(0.1, U1, a, b, S0, F1 + 0.04, hex); bx(U1 - 0.3, LEN - 0.05, a, b, SM, F1 + 0.04, hex); bx(0.1, LEN - 0.05, a, b, S1 - 0.04, F2 + 0.05, hex); bx(0.1, LEN - 0.05, a, b, C2 - 0.05, TOP, hex); for (const [c, d] of [[0.1, 0.45], [51.0, LEN - 0.05]]) bx(c, d, a, b, c < 1 ? S0 : SM, TOP, hex);
    joints(seam, 0, LEN, C2 - 0.05, TOP); joints(seam, 0, LEN, S1 - 0.04, F2 + 0.05); joints(seam, 0, U1, S0, F1 + 0.04); joints(seam, U1, LEN, SM, F1 + 0.04); }
  // the mesh screens, hung 60 cm out in dark frames
  for (const [a, b] of [[1.0, 24.2], [28.4, 50.5]]) { for (const [lo, hi] of [[10.35, 12.75], [13.75, 17.15]]) { bx(a, b, -0.66, -0.61, lo, hi, '#988b78'); for (let u = a + 0.35; u < b - 0.1; u += 0.7) X.box(u, (lo + hi) / 2, -0.69, 0.05, hi - lo, 0.07, '#b3a58f'); for (const y of [lo, hi]) bx(a - 0.05, b + 0.05, -0.74, -0.54, y - 0.06, y + 0.06, DARK); for (let u = a; u <= b + 0.01; u += (b - a) / 6) for (const y of [lo + 0.12, hi - 0.12]) if ((y > S1 && y < F2) || y > C2) bx(u - 0.04, u + 0.04, -0.6, -0.1, y - 0.04, y + 0.04, DARK); } for (const u of [a, b]) { bx(u - 0.07, u + 0.07, -0.74, -0.44, 10.3, 17.2, DARK); for (const y of [12.3, 16.6]) bx(u - 0.05, u + 0.05, -0.46, -0.1, y - 0.05, y + 0.05, DARK); } }
  // the front on the square: metal, one great window, and beside it a panel set back with the letters
  { const seam = (v, lo, hi) => X.box(-0.124, (lo + hi) / 2, v, 0.012, hi - lo, 0.025, JOINT), [a, b, c] = [3.44, 15.33, 21.5], [lo, hi] = [F1, 14.1], f = (v0, v1, y0_, y1) => bx(-0.12, 0.1, v0, v1, y0_, y1, METAL);
    f(-0.14, WID + 0.14, S0, lo); f(-0.14, WID + 0.14, hi, TOP); f(-0.14, a, lo, hi); f(c, WID + 0.14, lo, hi); joints(seam, 0, WID, hi, TOP); joints(seam, 0, WID, S0, lo); bx(0.12, 0.24, b, c, lo, hi, '#8d867b'); for (let v = b + 1.03; v < c - 0.2; v += 1.03) X.box(0.115, (lo + hi) / 2, v, 0.012, hi - lo, 0.02, '#7a7469');
    for (const v of [a, c]) bx(-0.14, 0.2, v - 0.05, v + 0.05, lo, hi, DARK); for (const y of [lo, hi]) bx(-0.14, 0.2, a - 0.05, c + 0.05, y - 0.05, y + 0.05, DARK); bx(-0.02, 0.24, b - 0.06, b + 0.06, lo, hi, DARK);
    const wm = wordmark({ ink: '#f6f6f3', depth: 0.12, y0: 0 }), k = 0.5, g = merge(wm.parts.map(withUV)).translate(-wm.total / 2, 0, 0).scale(k, k, k), [x, z] = at(0.04, c - 0.45 - wm.total * k / 2); g.attributes.aGlow.array.fill(0.5); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(-FRAME.v[0], 0, -FRAME.v[1]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-FRAME.u[0], 0, -FRAME.u[1])).setPosition(x, y0 + 8.75, z)); S.push(g); }
  bx(LEN - 0.35, LEN - 0.03, 0.12, WID - 0.12, SM, TOP, METAL); // the back, against Mechanical Engineering
  // its undersides, with spots over the square and lamps over the road
  X.flat(rect(-0.12, U0 + 0.2, -0.14, WID + 0.14), S0 - 0.02, false, UNDER); X.flat(rect(U1 - 0.2, LEN - 0.03, -0.14, WID + 0.14), SM - 0.02, false, UNDER);
  for (let v = 1.6; v < WID; v += 1.99) X.box(U0 / 2, S0 - 0.024, v, U0, 0.01, 0.02, '#232629'); for (let u = 1.8; u < U0; u += 1.8) X.box(u, S0 - 0.024, WID / 2, 0.02, 0.01, WID, '#232629');
  for (let v = 2.6; v < WID; v += 3.7) { for (const u of [2.6, 7.2]) S.push(std(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 10).translate(at(u, v)[0], y0 + S0 - 0.04, at(u, v)[1]), '#fff0cf', 1)); X.box(50.2, SM - 0.06, v, 0.12, 0.07, 1.4, '#fff0cf', 0, 1); }

  // ---- the roof: saw-teeth, solar panels on the sunny side of each, light from the north
  { const [a, b, c, d] = [0.1, LEN - 0.35, 0.12, WID - 0.12], H = TOP - ROOF, n = 18, t = (b - a) / n; X.flat(rect(a, b, c, d), ROOF, true, '#74777a');
    for (let k = 0; k < n; k++) { const u = a + 0.25 + (t - 0.02) * k, e = u + t - 0.25, y = ROOF + H - 0.08, lit = (k > 1 && k < 7) || (k > 9 && k < 15), [p, q] = [c + 0.8, d - 0.8]; X.face([u, p], [u, q], ROOF, y, lit ? '#a9c0c9' : '#8d9295', 0, lit ? 0.3 : 0); X.quad([u, y, p], [e, ROOF + 0.04, p], [e, ROOF + 0.04, q], [u, y, q], [H / t, 1, 0], '#5d6165'); for (const [v, s] of [[p, -1], [q, 1]]) X.tri([u, ROOF, v], [e, ROOF, v], [u, y, v], [0, 0, s], '#8d9295'); const m = 14, w = (q - p) / m, h = x => y + (ROOF + 0.04 - y) * x + 0.05; for (let i = 0; i < m; i++) X.quad([u + (e - u) * 0.06, h(0.06), p + w * i + 0.06], [u + (e - u) * 0.93, h(0.93), p + w * i + 0.06], [u + (e - u) * 0.93, h(0.93), p + w * (i + 1) - 0.06], [u + (e - u) * 0.06, h(0.06), p + w * (i + 1) - 0.06], [H / t, 1, 0], (i + k) % 7 ? '#1c2a44' : '#22345a'); }
    for (const [u, v] of [[1.2, 0.0], [1.2, WID], [26, 0], [26, WID], [50.4, 0], [50.4, WID]]) X.cyl(u, v, TOP - 0.4, TOP + 2.6, 0.03, '#c9cccd', 5); }

  // ---- the ground floor beside the box: dark edges, roof terraces with grass, skylights and a way across to the neighbours
  for (const [a, b, r] of [[W0, -0.14, [[U0, W0], [U0, -0.14], [U1, -0.14], [U1, VN], [UN, VN], [UN, W0]]], [WID + 0.14, W1, rect(U0, U1, WID + 0.14, W1)]]) {
    X.flat(r, RW, true, '#8f8c86'); bx(U0 - 0.12, U0 + 0.14, a, b, S0 - 0.02, TW, DARK); bx(U0 + 0.14, U0 + 0.3, a, b, RW - 0.02, TW, DARK); const c = a < 0 ? VN : a; bx(U1 - 0.14, U1 + 0.12, c, b, S0 - 0.02, TW, DARK); bx(U1 - 0.3, U1 - 0.14, c, b, RW - 0.02, TW, DARK); bx(U1 - 0.05, U1 + 0.08, c + 0.01, b, 0, S0, '#8d8a84'); // the closed back wall on the road
    for (let v = c + 1.3; v < b - 0.3; v += 1.3) X.box(U1 + 0.084, S0 / 2, v, 0.012, S0, 0.02, '#6f6c67'); const p0 = a < 0 ? a + 1.2 : a + 1.0, p1 = a < 0 ? b - 1.0 : b - 1.2; for (const [u0, u1] of [[U0 + 1.0, 20.9], [26.0, a < 0 ? 29.8 : U1 - 1.0]]) { bx(u0, u1, p0, p1, RW, RW + 0.12, '#6f8f45'); bx(u0 + 1.6, u1 - 1.4, p0 + 2.6, p1 - 3.0, RW + 0.1, RW + 0.6, '#55585b'); X.flat(rect(u0 + 1.75, u1 - 1.55, p0 + 2.75, p1 - 3.15), RW + 0.61, true, '#9fb6bf', 0, 0.12); }
    bx(21.7, 25.2, a, b, RW, RW + 0.06, '#b3aea4'); const e = a < 0 ? b : a, s = a < 0 ? -1 : 1; for (let k = 0; k < 4; k++) bx(21.9, 25.0, Math.min(e, e + s * (1.6 - k * 0.4)), Math.max(e, e + s * (1.6 - k * 0.4)), RW + 0.05 + k * 0.155, RW + 0.05 + (k + 1) * 0.155, '#a5a099'); for (const u of [21.8, 25.1]) { for (let v = a + 0.4; v < b; v += 1.6) X.box(u, RW + 0.55, v, 0.04, 1.1, 0.04, '#4b5054'); for (const y of [0.55, 1.1]) X.box(u, RW + y, (a + b) / 2, 0.04, 0.04, b - a - 0.4, '#4b5054'); } }
  bx(U0 - 0.1, U0 + 0.14, VG + 0.01, W1, 0, S0, '#8d8a84'); bx(U1 - 0.05, U1 + 0.08, -0.14, 3.72, 0, SM, '#8d8a84'); bx(U1 - 0.05, U1 + 0.08, 15.38, WID + 0.14, 0, SM, '#8d8a84'); // closed walls: behind the tower of 3mE, and beside the lounge at the back
  for (const [v, w] of [[20.6, 2.4], [25.4, 2.4]]) { bx(U1 + 0.07, U1 + 0.12, v - w / 2, v + w / 2, 0.05, 2.9, '#5b6064'); for (let y = 0.5; y < 2.8; y += 0.4) X.box(U1 + 0.125, y, v, 0.01, 0.03, w, '#474b4f'); } // where the kitchen gets its goods

  // ---- the chairs and tables on the square, closed parasols between them; the way to the open doors stays free
  { const e = edgeOf(at(U0, W0), at(U0, 0)), out = Math.sign((at(0, -8)[0] - at(U0, -8)[0]) * e.n[0] + (at(0, -8)[1] - at(U0, -8)[1]) * e.n[1]); let k = 0; for (const [s, t] of [[1.6, 2.4], [4.6, 2.4], [14.9, 2.4], [2.6, 5.1], [5.6, 5.3], [13.6, 5.3], [16.2, 5.3], [3.6, 7.8], [8.6, 7.4], [11.6, 7.6], [14.6, 8.0]]) solids.push(table(S, e, s, t * out, y0, { chair: '#2077c4', top: '#2077c4', shade: null, k: k++ }));
    for (const [s, t] of [[3.2, 3.8], [14.2, 3.9], [15.4, 6.6]]) { const [x, z] = e.at(s, t * out), r = 0.24, ring = ccw([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]]); S.push(std(new THREE.CylinderGeometry(0.04, 0.04, 3.4, 6).translate(x, y0 + 1.7, z), '#7d8184'), std(new THREE.CylinderGeometry(0.1, 0.24, 2.2, 8).translate(x, y0 + 2.4, z), '#6d6a67'), std(boxGeo(0.6, 0.08, 0.6).translate(x, y0 + 0.04, z), '#55585b')); solids.push({ id: `pulse-shade-${s}`, rings: [ring], base: y0, top: y0 + 3.4, h: 3.4 }); } }
  group.add(new THREE.Mesh(merge([...S, X.geometry(FRAME, y0, true)]), solidMat));

  // ---- far away the inside is not drawn: ordinary panes with lit rooms behind them stand in for the glass
  { const lowMat = gridMaterial({ cell: [2.45, 3.6], glass: [0.97, 0.97], frameHex: '#202427', glassHex: '#75827f', lit: 1, room: [2.45, 6.8] }), upMat = gridMaterial({ cell: [1.3, 3.7], glass: [0.94, 0.95], frameHex: '#3a3d41', glassHex: '#75827f', lit: 1 }), W = (a, b, lo, hi) => walls([at(...a), at(...b)], y0 + lo, y0 + hi, '#343a3d', { gridY: y0 + lo });
    far.add(new THREE.Mesh(merge([W([U0, W0], [U0, VG], F0, S0), W([U1, 3.7], [U1, 15.4], F0, SM)]), lowMat), new THREE.Mesh(merge([W([0.06, 3.44], [0.06, 15.33], F1, 14.1), ...[0, WID].flatMap(v => [W([0.45, v], [51, v], F1 + 0.04, S1 - 0.04), W([0.45, v], [51, v], F2 + 0.05, C2 - 0.05)])]), upMat)); far.visible = false; }

  const hall = buildInside({ frame: FRAME, y0, coarse }); near.add(hall.group);
  // ---- the revolving door: its drum, and wings that turn along with you. The leaves of the doors on the terrace stand open
  const [DV, R] = DOORS.round, H = DOORS.h, wing = new THREE.Group();
  { const D = new Bag(), G = new Bag(), n = 6, held = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), x = -(b[1] - a[1]) / L * 0.05, z = (b[0] - a[0]) / L * 0.05; solids.push({ id: `pulse-door-${solids.length}`, rings: [ccw([[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]].map(p => at(...p)))], base: y0, top: y0 + H, h: H, mh: 99, minY: y0 }); };
    for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const p = t => [U0 + Math.sin(t) * R, DV + s * Math.cos(t) * R], a = p((i / n - 0.5) * 1.5), b = p(((i + 1) / n - 0.5) * 1.5); held(a, b); G.face(a, b, F0, H, '#a9c4c6'); D.box(a[0], (F0 + H) / 2, a[1], 0.05, H - F0, 0.05, DARK); if (i === n - 1) D.box(b[0], (F0 + H) / 2, b[1], 0.05, H - F0, 0.05, DARK); } D.cyl(U0, DV, H, H + 0.75, R + 0.06, '#e4e5e3', 28); D.cyl(U0, DV, F0, F0 + 0.02, R - 0.02, '#4b4d50', 26); solids.push({ id: 'pulse-door-post', rings: [ccw(Array.from({ length: 8 }, (_, k) => at(U0 + Math.cos(k * Math.PI / 4) * 0.1, DV + Math.sin(k * Math.PI / 4) * 0.1)))], base: y0, top: y0 + H, h: H, mh: 99, minY: y0 });
    const open = (u, v, du, dv, h) => { const a = [u, v], b = [u + du, v + dv]; G.face(a, b, F0, h, '#a9c4c6'); for (const y of [F0 + 0.06, h]) D.bar([a[0], y, a[1]], [b[0], y, b[1]], 0.05, 0.08, '#c9cccd'); for (const p of [a, b]) D.box(p[0], (F0 + h) / 2, p[1], 0.06, h - F0, 0.06, '#c9cccd'); held(a, b); };
    for (const [a, b] of DOORS.terrace) { open(U0 - 0.12, a + 0.03, -1.0, 0, H); open(U0 - 0.12, b - 0.03, -1.0, 0, H); } for (const [u, [a, b], s] of [[U0, DOORS.side, 1], [U1, DOORS.south, -1]]) { open(u + s * 0.12, a + 0.03, s * 0.78, 0, H); open(u + s * 0.12, b - 0.03, s * 0.78, 0, H); D.box(u + s * 1.0, F0 + 0.008, (a + b) / 2, 1.7, 0.016, b - a, '#4b4d50'); }
    const F = [], L = []; for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3, bar = (x, y, w, h) => F.push(std(boxGeo(w, h, 0.05).translate(x, y, 0).rotateY(a), DARK)), r = R - 0.08; bar(r - 0.04, H / 2, 0.07, H - 0.06); bar(r / 2, 0.08, r, 0.12); bar(r / 2, H - 0.08, r, 0.1); bar(r / 2, 1.05, r, 0.04); L.push(std(boxGeo(r, H - 0.1, 0.012).translate(r / 2, H / 2, 0).rotateY(a), '#a9c4c6')); } F.push(std(new THREE.CylinderGeometry(0.07, 0.07, H, 10).translate(0, H / 2, 0), DARK));
    const [x, z] = at(U0, DV), m = new THREE.Mesh(merge(F), solidMat), frames = new THREE.Mesh(D.geometry(FRAME, y0, true), solidMat); m.layers.set(1); frames.layers.set(1); wing.position.set(x, y0 + F0, z); wing.add(m, clearGlass(null, 0, 0, { list: L })); near.add(wing, frames, clearGlass(null, 0, 0, { list: [G.geometry(FRAME, y0)] })); }
  group.add(far, near);

  // ---- light: the ground floor, 0+ over the road, the Square and hall 8 under their skylights, and the rest of the box
  const lit = (box, lo, hi, o) => lightRoom({ frame: FRAME, box, y: [y0 + lo, y0 + hi], ...o });
  lit([U0 + 0.1, U1 - 0.1, W0 + 0.05, W1 - 0.05], -0.05, 7.28, { side: 0.9, lamp: 0.86 }); lit([U1 - 0.1, 51.4, 0.13, WID - 0.13], SM + 0.05, 7.28, { side: 0.8, lamp: 0.9 });
  lit([6.0, 20.4, 3.87, 15.4], 7.28, 17.0, { side: 0.8, top: 0.8, lamp: 0.86 }); lit([28.95, 44.4, 3.46, 15.75], F2 - 0.1, 17.0, { side: 0.8, top: 0.8, lamp: 0.86 }); lit([0.13, 51.4, 0.13, WID - 0.13], 7.28, 17.0, { side: 1, lamp: 0.9 });

  const mid = at(LEN / 2, 14), THIRD = Math.PI * 2 / 3;
  const update = (cam, me = null, dt = 0) => {
    const on = Math.hypot(cam.x - mid[0], cam.z - mid[1]) < 175; if (on !== near.visible) { near.visible = on; far.visible = !on; }
    if (!on || !me) return; const g = wing, dx = me.x - g.position.x, dz = me.z - g.position.z, d = Math.hypot(dx, dz); if (d > 9 || me.y > y0 + 3) return;
    if (d < R + 0.5 && d > 0.05) { const want = Math.atan2(-dz, dx) + THIRD / 2, off = ((want - g.rotation.y) % THIRD + THIRD * 1.5) % THIRD - THIRD / 2; g.rotation.y += off * Math.min(1, dt * 14); } else g.rotation.y += dt * 0.35;
  };
  const surface = (x, z, y) => hall.place(x, z, y); surface.low = hall.low; surface.solidAt = hall.solidAt;
  // for everything that asks whether a spot is free (trees, bikes, students on their way): the ground floor, but for the way through it
  // at each door the free strip opens like a funnel, so that nobody who comes at it from aside is caught on its corner
  const strip = (a, b, hw, clear = 3) => { const [ax, az] = at(...a), [bx_, bz] = at(...b); return { ax, az, bx: bx_, bz, hw, clear }; }, dN = WALKWAY[3][1], dS = WALKWAY[10][1];
  const passages = [...WALKWAY.slice(3, 11).map((p, i) => strip(p, WALKWAY[i + 4], [0.62, 1.3, 1.3, 1.3, 1.3, 1.3, 0.75, 1.5][i])), ...[-1, 1].flatMap(k => [strip([8.4, dN + k * 1.1], [10.9, dN], 0.6), strip([13.0, dN + k * 1.1], [10.9, dN], 0.6), strip([44.8, dS + k * 1.1], [42.1, dS], 0.75), strip([39.6, dS + k * 1.1], [42.1, dS], 0.75)])];
  const foot = ccw([[U0, W0], [U0, W1], [U1, W1], [U1, VN], [UN, VN], [UN, W0]].map(p => at(...p))), drum = ccw(Array.from({ length: 12 }, (_, k) => at(U0 + Math.cos(k * Math.PI / 6) * 2.1, DV + Math.sin(k * Math.PI / 6) * 2.1))), leaves = DOORS.terrace.map(([a, b]) => ccw(rect(U0 - 1.4, U0, a - 0.3, b + 0.3).map(p => at(...p))));
  // the space over the service road too: no lamp post or bin under the hanging end, but the road and the way onto it stay free
  const [ra, rb] = [at(47, -20), at(47, 60)], under = { rings: [ccw(rect(U1, LEN - 0.02, -0.3, WID + 0.3).map(p => at(...p)))], passages: [...passages, { ax: ra[0], az: ra[1], bx: rb[0], bz: rb[1], hw: 2.6, clear: 4 }] };
  const keep = [...[offset(foot, 0.6), drum, ...leaves].map(r => ({ rings: [r], passages })), under].map((q, i) => ({ ...q, id: `pulse-keep-${i}`, base: y0 - 2, top: y0 - 1, h: 1 })), lid = (id, r, lo, hi) => ({ id, rings: [ccw(r.map(p => at(...p)))], base: y0 + lo, minY: y0 + lo, mh: 99, top: y0 + hi, h: hi - lo });
  return { object: group, surface, update, seats: hall.seats, people: hall.people, at, uv: hall.uv, floor: y0,
    indoors: (x, y, z) => { const [u, v] = hall.uv(x, z), h = y - y0; return (inWing(u, v) && h < S0) || (inBlock(u, v) && h < TOP && h > (u > U1 ? FM - 0.4 : inWing(u, v) ? -9 : F1 - 0.4)); },
    solids: [...keep, ...solids, ...hall.solids, lid('pulse-roof', rect(-0.14, LEN, -0.7, WID + 0.14), C2, TOP + 0.1), lid('pulse-roof-west', [[U0 - 0.12, W0], [U0 - 0.12, 0], [U1, 0], [U1, VN], [UN, VN], [UN, W0]], S0, TW), lid('pulse-roof-east', rect(U0 - 0.12, U1, WID, W1), S0, TW)] };
}
