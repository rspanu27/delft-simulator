// Aula (Van den Broek en Bakema, 1966), Mekelweg 5.
//
// The outside. From photos (Wikimedia Commons "Aula, TU Delft", 37 files viewed) and the elevations and plans in the
// Conservation Management Plan of 2024, looked at for reference; the measures are in aulaplan.js, the inside in aulahall.js.
// In the building's own axes: s runs from the Library side (0) to Mekelweg (110), t across it (+ is the south side), y up.
// - West: the auditorium, a concrete bowl held up by two raking legs. Its underside is one flat plate low in the
//   middle, folded up on three sides to a rim 10 m above the ground; from each leg a rib climbs to the corner. On the
//   rim a terrace with a red-brown railing, behind it the wall of the auditorium that steps in seven times, a wide roof
//   slab with a concrete edge, and a dark folded roof. The service road runs underneath, between the legs and the glass
//   entrance between two concrete towers.
// - East, facing the Library: two lecture halls behind tall folded concrete fins (19 m) with a V-shaped cleft in the
//   middle, over a second sloping underside on leaning fins, the restaurant behind glass, and one box window.
// - Between them the hall, glass on both sides, with a low folded roof. Along both sides a two-storey wing hangs out over
//   the ground: concrete bands that climb with the stairs inside, windows between red-brown posts; at its west end
//   concrete landings joined by outside stairs, from the square up to the terrace.
// You can walk under the bowl and under the wings, and in through the front, the back and the terrace.
import * as THREE from 'three';
import { tris, NOGRID, merge, ccw, cap, offset, gridMaterial, clearGlass } from './kit.js';
import { edgeOf, lit } from './detail.js';
import { solidMaterial } from '../look.js';
import * as Q from './aulaplan.js';
import { buildInside } from './aulahall.js';

const { at, H0, LOW: L0, M1, F1, M2, F2, G2 } = Q;
const CONC = '#aba294', CONC_L = '#b9b1a3', CONC_D = '#9a9184', FIN = '#959790', RUST = '#8f4a30', RUST_L = '#a4583a', RUST_D = '#7c3f2a', SLATE = '#3d4147', DARK = '#26292c', GLOW = '#ffe2ac';
const A = Q.FRAME.u, T = Q.FRAME.v; // the s axis (toward Mekelweg), the t axis
// the students' way through the hall and the restaurant, as [s, t]: in under the auditorium, out toward the Library
export const WALKWAY = [[81, -0.55], [77.4, -0.3], [73.3, -0.2], [70, 0.4], [66, 1.2], [62, 1.6], [56, 3], [50, 4], [44, 4.1], [40.2, 4.1], [37.2, 3.8], [33.6, 3.7], [30, 3.6], [26.4, 0.2], [20, 0], [16.6, 0], [12.4, 0], [8.4, 0], [4.4, 0.1], [0.5, 0.2]];

export default function aula({ building, solidMat, coarse = false }) {
  const y0 = building.base, C = [], S = [], G = [], O = [], GL = [], M = []; // concrete, plain, glass seen from far away, windows you never look through, clear glass from near by, signs
  const P = (s, t, y) => { const [x, z] = at(s, t); return new THREE.Vector3(x, y0 + y, z); };
  const dir = (s, t, y) => new THREE.Vector3(A[0] * s + T[0] * t, y, A[1] * s + T[1] * t);

  // ---- parts. A face is a convex polygon of [s, t, y] corners; `out` is roughly the way it faces
  const face = (pts, hex, out, glow = 0) => {
    const v = pts.map(p => P(...p)), Q = [], N = [], UV = [];
    for (let i = 1; i < v.length - 1; i++) {
      const n = v[i].clone().sub(v[0]).cross(v[i + 1].clone().sub(v[0])); if (n.lengthSq() < 1e-8) continue;
      n.normalize(); if (n.dot(out) < 0) n.negate();
      for (const p of [v[0], v[i], v[i + 1]]) { Q.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); UV.push(NOGRID, NOGRID); }
    }
    return tris(Q, N, UV, hex, glow);
  };
  // a solid with six flat faces: four corners below, the matching four above
  const block = (list, lo, hi, hex, { top = hex, under = hex, glow = 0 } = {}) => {
    const mid = [0, 1, 2].map(k => [...lo, ...hi].reduce((a, p) => a + p[k], 0) / 8);
    const away = pts => { const m = [0, 1, 2].map(k => pts.reduce((a, p) => a + p[k], 0) / pts.length - mid[k]); return dir(...m); };
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4, q = [lo[i], lo[j], hi[j], hi[i]]; list.push(face(q, hex, away(q), glow)); }
    list.push(face(hi, top, away(hi), glow), face(lo, under, away(lo), glow));
  };
  const box = (list, s0, s1, t0, t1, a, b, hex, o) => { const r = y => [[s0, t0, y], [s1, t0, y], [s1, t1, y], [s0, t1, y]]; block(list, r(a), r(b), hex, o); };
  // a bar of width w (level) and height h between two points
  const bar = (list, p, q, w, h, hex, glow = 0) => {
    const ds = q[0] - p[0], dt = q[1] - p[1], L = Math.hypot(ds, dt) || 1, a = -dt / L * w / 2, b = ds / L * w / 2;
    const r = y => [[p[0] - a, p[1] - b, p[2] + y], [q[0] - a, q[1] - b, q[2] + y], [q[0] + a, q[1] + b, q[2] + y], [p[0] + a, p[1] + b, p[2] + y]];
    block(list, r(-h / 2), r(h / 2), hex, { glow });
  };
  // a window you cannot look through, from (s, t) p to q between two heights; uv in metres for the curtain-wall shader
  const glass = (list, p, q, a, b, outS, outT, hex = '#5b5a55') => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = dir(outS, outT, 0).normalize(), Q = [], N = [], UV = [];
    const c = [[p, a, 0], [q, a, L], [q, b, L], [p, b, 0]].map(([m, y, u]) => [P(m[0], m[1], y), u, y - a]);
    for (const i of [0, 1, 2, 0, 2, 3]) { Q.push(c[i][0].x, c[i][0].y, c[i][0].z); N.push(n.x, n.y, n.z); UV.push(c[i][1], c[i][2]); }
    list.push(tris(Q, N, UV, hex));
  };
  // a glass wall along s or t: ordinary windows from far away, real glass from near by, with a frame. Also a slanted one: pts, corners [s, t, y]
  const pane = (p, q, a, b, outS, outT, { step = 1.5, rails = [], hex = '#3a3e40', w = 0.045 } = {}) => {
    glass(G, p, q, a, b, outS, outT); GL.push(face([[...p, a], [...q, a], [...q, b], [...p, b]], '#a9c4c6', dir(outS, outT, 0)));
    const al = Math.abs(q[0] - p[0]) > Math.abs(q[1] - p[1]), n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / step)), put = (x0, x1, y1, y2) => (al ? box(S, Math.min(x0, x1), Math.max(x0, x1), p[1] - 0.06, p[1] + 0.06, y1, y2, hex) : box(S, p[0] - 0.06, p[0] + 0.06, Math.min(x0, x1), Math.max(x0, x1), y1, y2, hex)), c = al ? 0 : 1;
    for (let k = 0; k <= n; k++) { const x = p[c] + (q[c] - p[c]) * k / n; put(x - w, x + w, a, b); } for (const y of [a + 0.04, ...rails, b - 0.04]) put(p[c], q[c], y - 0.04, y + 0.04);
  };
  // a railing along a line of points: three red-brown rails on posts, standing on height y
  const railing = (pts, y, hex = RUST_L, rails = [0.3, 0.62, 0.95]) => {
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), h = rails.at(-1) + 0.05;
      for (const r of rails) bar(S, [...p, y + r], [...q, y + r], 0.07, 0.11, hex);
      for (let k = 0, n = Math.max(1, Math.round(L / 2.2)); k <= n; k++) { const f = k / n; bar(S, [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, y + h / 2], [p[0] + (q[0] - p[0]) * f + 0.08, p[1] + (q[1] - p[1]) * f, y + h / 2], 0.08, h, hex === RUST_L ? RUST_D : hex); }
    }
  };

  // ================= the bowl
  const LOW = 4.7, RIM = 9.7, PAR = 10.8;                     // the low plate, the underside of the rim, the top of its edge
  const LEG = [100, 7], BACK = [76, 12];
  const rim = k => [[110.2, 18.5 * k], [84.5, 26 * k], [66, 26 * k]];     // one side: front corner, bend, back
  face3([[110.2, -18.5, RIM], [110.2, 18.5, RIM], [100, 7, LOW], [100, -7, LOW]], [1, 0, -1]);
  function face3(pts, o) { C.push(face(pts, CONC, dir(...o))); }
  for (const k of [-1, 1]) {
    const a = [LEG[0], LEG[1] * k, LOW], b = [BACK[0], BACK[1] * k, LOW], [e, d, c] = rim(k).map(p => [...p, RIM]);
    face3([a, d, e], [0, k, -1]); face3([a, b, d], [0, k, -1]);                 // the folded side
    face3([b, d, [76, 26 * k, RIM]], [0, k, -1]);
    face3([[76, 18.9 * k, RIM - 0.01], [76, 26 * k, RIM], [62.9, 26 * k, RIM], [62.9, 18.3 * k, RIM]], [0, 0, -1]);  // over the outside stairs
    // the tower beside the entrance, and the triangle where the fold meets the soffit
    const yt = t => LOW + (RIM - LOW) * (t - 12) / 14;
    C.push(face([[75.9, 7.1 * k, 0], [75.9, 18.95 * k, 0], [75.9, 18.95 * k, yt(18.95) + 0.3], [75.9, 12 * k, LOW + 0.3], [75.9, 7.1 * k, LOW + 0.3]], CONC_D, dir(1, 0, 0)), face([[76, 18.9 * k, yt(18.9)], [76, 26 * k, RIM], [76, 18.9 * k, RIM]], CONC, dir(-1, 0, 0)), face([[76, 18.9 * k, yt(18.9)], [76, 26 * k, RIM], [76, 18.9 * k, RIM]], CONC, dir(1, 0, 0)));
    C.push(face([[76, 18.95 * k, 0], [70, 18.95 * k, 0], [70, 18.95 * k, RIM + 0.05], [76, 18.95 * k, RIM + 0.05]], CONC_D, dir(0, k, 0)), face([[70, 18.3 * k, 0], [70, 18.95 * k, 0], [70, 18.95 * k, RIM + 0.05], [70, 18.3 * k, RIM + 0.05]], CONC_D, dir(-1, 0, 0)));
    C.push(face([[75.9, 7.1 * k, 0], [74.6, 7.1 * k, 0], [74.6, 7.1 * k, LOW], [75.9, 7.1 * k, LOW]], CONC_D, dir(0, -k, 0)));
    // the leg: broad at the foot, folded like a crystal, leaning into its rib
    const lt = LEG[1] * k;
    block(C, [[98.3, lt - 1.5 * k, 0], [101.4, lt - 1.2 * k, 0], [101.4, lt + 1.4 * k, 0], [98.3, lt + 1.5 * k, 0]],
      [[98.6, lt - 1.1 * k, 3.6], [101.2, lt - 0.7 * k, 3.6], [101.9, lt + 1.3 * k, 3.6], [98.8, lt + 1.9 * k, 3.6]], CONC_L);
    block(C, [[98.6, lt - 1.1 * k, 3.6], [101.2, lt - 0.7 * k, 3.6], [101.9, lt + 1.3 * k, 3.6], [98.8, lt + 1.9 * k, 3.6]],
      [[99.8, lt - 1.2 * k, 5.4], [103.2, lt + 0.2 * k, 6.0], [102.0, lt + 3.4 * k, 6.1], [99.2, lt + 1.6 * k, 5.4]], CONC_L);
    // the rib: a tapering beam under the fold, from the leg to near the corner, with two long slots
    const rib = f => [LEG[0] + 10.2 * f, (LEG[1] + 11.5 * f) * k, LOW + (RIM - LOW) * f], across = [11.5 * k / 15.37, -10.2 / 15.37]; // level, square to the rib
    const cross = (f, w, drop) => { const p = rib(f); return [[p[0] - across[0] * w, p[1] - across[1] * w, p[2] - drop], [p[0] + across[0] * w, p[1] + across[1] * w, p[2] - drop]]; };
    const beam = (f0, f1, w0, w1, d0, d1, up, hex, list) => { const [a0, b0] = cross(f0, w0, d0), [a1, b1] = cross(f1, w1, d1), lift = ([s, t, y], u) => [s, t, y + u];
      block(list, [a0, a1, b1, b0], [lift(a0, up), lift(a1, up), lift(b1, up), lift(b0, up)], hex); };
    beam(0.04, 0.62, 1.25, 1.05, 0.95, 0.7, 1.3, CONC_L, C);
    beam(0.62, 0.9, 1.05, 0.7, 0.7, 0.12, 0.9, CONC_L, C);
    beam(0.22, 0.42, 0.34, 0.34, 0.9, 0.82, 0.03, '#6d665b', C);
    beam(0.47, 0.57, 0.34, 0.34, 0.8, 0.76, 0.03, '#6d665b', C);
  }
  // the low plate: a downstand beam on its front edge, and the ceiling behind it with rows of lamps
  C.push(face([[100, -7, LOW], [100, 7, LOW], [76, 12, LOW], [76, -12, LOW]], CONC_D, dir(0, 0, -1)));
  C.push(face([[76, -7.1, LOW], [76, 7.1, LOW], [74.6, 7.1, LOW], [74.6, -7.1, LOW]], CONC_D, dir(0, 0, -1)));
  box(C, 99.2, 100.2, -7, 7, LOW - 0.9, LOW + 0.25, CONC_L);
  for (let t = -9; t <= 9; t += 3) bar(S, [Math.abs(t) > 7 ? 76.4 : 75.4, t, LOW - 0.06], [92, t * 0.72, LOW - 0.06], 0.16, 0.08, GLOW, 1);

  // ================= the entrance: a glass front between the towers, its doors open; behind it the hall (aulahall.js)
  for (const [a, b, lo] of [[-1.7, 1.7, L0 + Q.DOOR_H], ...[-1, 1].flatMap(k => [[1.7, 4.2, 0], [4.2, 6.2, L0 + Q.DOOR_H], [6.2, 7.08, 0]].map(([p, q, l]) => [p * k, q * k, l]))]) pane([74.75, a], [74.75, b], lo, LOW, 1, 0, { step: 1.7, rails: lo ? [] : [L0 + Q.DOOR_H + 0.04] });
  box(S, 74.8, 75.2, -4.5, 4.5, 2.75, 3.4, '#33373a'); { const e = edgeOf(at(74.7, 12), at(74.7, -12)); M.push(lit('Aula', 0.5, e, e.L / 2, 0.52, y0 + 3.07, { color: '#f0c46a', weight: 700, glow: 1 })); }

  // the rim: a concrete edge, the terrace floor, the red-brown railing on top
  const line = [[61, -26], [84.5, -26], [110.2, -18.5], [110.2, 18.5], [84.5, 26], [61, 26]];
  const inset = d => [[61, -26 + d], [84.5 - d * 0.14, -26 + d], [110.2 - d, -18.5 + d * 0.75], [110.2 - d, 18.5 - d * 0.75], [84.5 - d * 0.14, 26 - d], [61, 26 - d]];
  for (let i = 0; i < 5; i++) {
    const [p, q] = [line[i], line[i + 1]], [pi, qi] = [inset(0.35)[i], inset(0.35)[i + 1]];
    block(C, [[...p, RIM], [...q, RIM], [...qi, RIM], [...pi, RIM]], [[...p, PAR], [...q, PAR], [...qi, PAR], [...pi, PAR]], CONC_L);
  }
  const flatHalf = (half, y, hex, down, list) => { for (const k of [-1, 1]) list.push(cap([half.map(([s, v]) => at(s, v * k))], y0 + y, hex, down)); };
  const OUT = [...Q.AUD_OUT, [107.7, 11.1], [107.7, 0]]; // the wall of the auditorium, from the corner by the gallery round to the front
  flatHalf([[62.93, 25.75], [84.4, 25.75], [109.95, 18.3], [109.95, 0], ...[...OUT].reverse(), [62.93, 22.05]], G2, CONC_D, false, C);
  railing(inset(0.18), PAR);

  // the set-back storey: the wall of the auditorium. Along the gallery red-brown boards, then seven bays that step in, each with a wide dark window, and in front boards with a glazed slot
  const Y1 = G2, Y2 = 13.05;
  for (const k of [-1, 1]) {
    const boards = (s0, s1, v) => { for (let s = s0, i = 0; s < s1 - 0.05; s += 0.62, i++) box(S, s, Math.min(s1, s + 0.59), v * k - 0.1, v * k + 0.1, Y1, Y2, [RUST, RUST_L, RUST, RUST_D][(i * 7) % 4]); };
    boards(70.65, 84.9, 22.1); box(S, 70.65, 84.9, Math.min(22.03 * k, 22.12 * k), Math.max(22.03 * k, 22.12 * k), Y1, Y2, DARK);
    for (const [i, b] of Q.BAYS.entries()) { const v = b.v * k, v1 = (i ? Q.BAYS[i - 1].v : 22.05) + 0.3; glass(O, [b.s0 + 0.15, v], [b.s1 - 0.15, v], Y1 + 0.9, Y2, 0, k); box(S, b.s0, b.s1, v - 0.02, v + 0.12 * k, Y1, Y1 + 0.95, i % 2 ? RUST_D : RUST); box(C, b.s0 + 0.02, b.s0 + 0.35, Math.min(v, v1 * k), Math.max(v, v1 * k), Y1, Y2, CONC_L); }
    glass(O, [106.06, 11.1 * k], [106.06, 15.74 * k], Y1, Y2, 1, 0); box(C, 106.06, 106.25, 15.6 * k - 0.15, 15.6 * k + 0.3, Y1, Y2, CONC_L); for (const v of [11.4, 12.75, 14.1]) box(S, 106.02, 106.14, v * k - 0.05, v * k + 0.05, Y1, Y2, '#3a3e40'); box(S, 106.02, 106.13, Math.min(11.4 * k, 14.1 * k), Math.max(11.4 * k, 14.1 * k), Y1 + 2.2, Y1 + 2.3, '#3a3e40');
    box(S, 106.0, 107.75, 11.05 * k - 0.08, 11.05 * k + 0.08, Y1, Y2, RUST_D);
  }
  glass(O, [107.7, -11.1], [107.7, 11.1], Y1, Y2, 1, 0); for (let t = -9.3, i = 0; t < 9.2; t += 0.62, i++) if (Math.abs(t + 0.3 - 0.9) > 0.6) box(S, 107.68, 107.84, t, t + 0.58, Y1, 12.75, [RUST, RUST_L, RUST, RUST_D][(i * 7) % 4]);

  // the roof slab with its deep concrete edge, over the terrace and on along the hall; lamps in its underside
  const slab = [[23.7, -24], [84.22, -24], [108.2, -17], [108.2, 17], [84.22, 24], [23.7, 24]], y3 = 13.05, y4 = 14.05;
  for (let i = 0; i < 5; i++) { const p = slab[i], q = slab[i + 1], m = [(p[0] + q[0]) / 2 - 80, (p[1] + q[1]) / 2]; C.push(face([[...p, y3], [...q, y3], [...q, y4], [...p, y4]], CONC_L, dir(i === 2 ? 1 : 0.2, m[1] / 20, 0))); }
  C.push(face(slab.map(p => [...p, y4]), '#6d6f70', dir(0, 0, 1))); flatHalf([[57.9, 24], [84.22, 24], [108.2, 17], [108.2, 0], ...[...OUT].reverse(), [57.9, 22.05]], y3, CONC_D, true, C);
  for (const k of [-1, 1]) { for (const [s, v] of [[107.3, 12.6], [107.2, 15.2], ...Q.BAYS.map(b => [(b.s0 + b.s1) / 2, b.v + 1.0]), [81.5, 23.1], [77.5, 23.1], [73.5, 23.1], [68.7, 23.1], [64, 23.1]]) box(S, s - 0.3, s + 0.3, v * k - 0.1, v * k + 0.1, y3 - 0.07, y3 + 0.02, GLOW, { glow: 1 }); for (const s of [70.5, 74]) box(S, s - 0.6, s + 0.6, 22.4 * k - 0.12, 22.4 * k + 0.12, RIM - 0.08, RIM + 0.02, GLOW, { glow: 1 }); }

  // ================= the folded roof. Over the auditorium six high folds that run out flat above the front, over the hall twelve low ones
  const y5 = y4 + 0.05, TOP = Q.ROOF.tall, LOWR = Q.ROOF.ridge, R = (pts, o, hex = SLATE) => S.push(face(pts, hex, dir(...o))), SL = ['#42464d', '#3b3f45'];
  for (const k of [-1, 1]) {
    // each fold: its two valleys and its ridge, as v at s 65 to 85 and v at the front (s 107.6), where all is flat
    for (const [a, r, b, a1, r1, b1] of [[0, 3.7, 7.4, 0, 3.6, 7.2], [7.4, 11.1, 14.8, 7.2, 10.4, 13.4], [14.8, 18.5, 23.4, 13.4, 15.2, 16.7]]) for (const [v, w, c, sg] of [[a, a1, SL[0], -1], [b, b1, SL[1], 1]]) {
      R([[69.9, v * k, y5], [84.8, v * k, y5], [84.8, r * k, TOP], [69.9, r * k, TOP]], [0, sg * k, 1], c); R([[84.8, v * k, y5], [107.6, r1 * k, y5 + 0.02], [84.8, r * k, TOP]], [0.2, sg * k, 1], c); R([[84.8, v * k, y5], [107.6, w * k, y5], [107.6, r1 * k, y5 + 0.02]], [0, 0, 1], c);
      R([[65.4, Math.min(v, 22.2) * k, y5], [69.9, v * k, y5], [69.9, r * k, TOP]], [-0.1, sg * k, 1], c);
      // toward the hall every fold ends in a slanting window
      O.push(window3([[65.4, Math.min(v, 22.2) * k, y5], [65.4, r * k, y5], [69.9, r * k, TOP]], r * k)); bar(S, [65.4, Math.min(v, 22.2) * k, y5], [69.9, r * k, TOP], 0.16, 0.16, CONC_L);
    }
    for (let i = 0; i < 6; i++) { const v = 1.85 + 3.7 * i; for (const sg of [-1, 1]) R([[23.6, (v + 1.85 * sg) * k, y5], [67.4, (v + 1.85 * sg) * k, y5], [67.4, v * k, LOWR], [23.6, v * k, LOWR]], [0, sg * k, 1], SL[(i + (sg > 0 ? 1 : 0)) % 2]); }
  }
  function window3(pts, r) { const g = face(pts, '#5b5a55', dir(-1, 0, 0.4)), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) { const p = [g.attributes.position.getX(i), g.attributes.position.getZ(i)], t = Q.st(...p)[1]; uv.setXY(i, t - r + 30, g.attributes.position.getY(i) - y0 - y5); } return g; }

  // ================= the lecture halls, toward the Library
  // the sloping underside, its rim and railing, a strip of dark glass above it, and the sheltered walk in front of the restaurant
  const FOOT = 3.3, IN = 6.5, FACE = Q.REST.s0;
  C.push(face([[0, -26, 9.0], [0, 26, 9.0], [IN, 26, FOOT], [IN, -26, FOOT]], CONC, dir(-0.6, 0, -1)), face([[IN, -26, FOOT], [IN, 26, FOOT], [FACE + 0.1, 26, FOOT], [FACE + 0.1, -26, FOOT]], CONC_D, dir(0, 0, -1)));
  box(C, 0, 0.35, -26, 26, 9.0, 10.5, CONC_L); box(C, 0, 1.0, -26, 26, 10.3, 10.5, CONC_L);
  glass(O, [0.98, -25.7], [0.98, 25.7], 10.4, 11.4, -1, 0); for (let t = -24.6; t < 25; t += 2.46) box(S, 0.9, 1.05, t - 0.06, t + 0.06, 10.4, 11.4, '#33373a');
  for (const k of [-1, 1]) {
    // the end walls, cut off along the slope; the leaning fins that carry the overhang
    for (const pts of [[[12.9, 0], [9.6, 0], [6.3, 3.42], [4.3, 5.19], [4.3, 8.6], [12.9, 8.6]], [[4.3, 5.19], [0, 9.0], [0, 10.5], [4.3, 10.5]], [[4.3, 10.5], [0.95, 10.5], [0.95, 12.8], [4.3, 12.8]]]) C.push(face(pts.map(([s, y]) => [s, 26 * k, y]), CONC, dir(0, k, 0)));
    C.push(face([[12.9, 25.45 * k, 0], [9.6, 25.45 * k, 0], [6.4, 25.45 * k, FOOT + 0.05], [12.9, 25.45 * k, FOOT + 0.05]], CONC, dir(0, -k, 0)), face([[12.9, 25.45 * k, 0], [12.9, 26 * k, 0], [12.9, 26 * k, FOOT + 0.05], [12.9, 25.45 * k, FOOT + 0.05]], CONC, dir(1, 0, 0)), face([[9.6, 26 * k, 0], [9.6, 25.45 * k, 0], [6.4, 25.45 * k, FOOT + 0.05], [6.4, 26 * k, FOOT + 0.05]], CONC, dir(-1, 0, 0)));
    for (const v of Q.PROPS.v) { const [a, b] = [v * k - 0.3, v * k + 0.3]; block(C, [[9.75, a, 0], [12.9, a, 0], [12.9, b, 0], [9.75, b, 0]], [[5.6, a, 4.05], [13.2, a, 3.4], [13.2, b, 3.4], [5.6, b, 4.05]], CONC_L); }
    // the restaurant: glass toward the Library, on the south side the kitchens behind panels
    for (const [a, b] of [[1.0, 1.7], [2.3, 8.85], [9.45, 18.0]]) pane([FACE, a * k], [FACE, b * k], 0, FOOT, -1, 0, { rails: [2.45], step: 1.6 }); pane([FACE, 0], [FACE, 1.0 * k], L0 + Q.DOOR_H, FOOT, -1, 0, { step: 1 });
    if (k < 0) { pane([FACE, -18.6], [FACE, -25.4], 0, FOOT, -1, 0, { rails: [2.45], step: 1.6 }); pane([12.9, -25.7], [18.7, -25.7], 0, FOOT, 0, -1, { rails: [2.45], step: 1.6 }); } else { glass(O, [FACE, 18.6], [FACE, 25.4], 0.2, FOOT, -1, 0); glass(O, [12.9, 25.7], [18.7, 25.7], 0.2, FOOT, 0, 1); }
    glass(O, [18.7, 25.7 * k], [39.85, 25.7 * k], 0.2, FOOT, 0, k); box(S, 12.9, 39.85, 25.7 * k - 0.05, 25.7 * k + 0.05, 0, 0.25, '#4b4c4a'); for (const s of [22.9, 29.2, 36.8]) box(S, s - 0.55, s + 0.55, 25.72 * k - 0.05, 25.72 * k + 0.05, 0.1, 2.3, '#50565a');
    for (const s of Q.COLS_E) box(C, s - 0.32, s + 0.32, 25.7 * k - 0.35, 25.7 * k + 0.35, 0, FOOT + 0.1, CONC);
    box(C, 39.6, 39.95, Math.min(19.2 * k, 25.85 * k), Math.max(19.2 * k, 25.85 * k), 0, 4.05, CONC_D); box(S, 39.93, 40.0, 22.4 * k - 0.6, 22.4 * k + 0.6, 0.1, 2.3, '#50565a');
    // over it the heavy wall that carries the lecture halls, two small windows in it
    for (const pts of [[[12.8, FOOT], [15.9, FOOT], [15.9, 7.35], [13.5, 8.6], [12.8, 8.6]], [[15.9, FOOT], [31.1, FOOT], [31.1, 4.1], [24, 7.35], [15.9, 7.35]]]) C.push(face(pts.map(([s, y]) => [s, 26 * k, y]), CONC, dir(0, k, 0))); // up to the underside of the wing
    C.push(face([[31.1, 26 * k, FOOT], [39.95, 26 * k, FOOT], [39.95, 26 * k, 4.1], [31.1, 26 * k, 4.1]], CONC, dir(0, k, 0)), face([[12.8, 26 * k, FOOT], [39.95, 26 * k, FOOT], [39.95, 25.6 * k, FOOT], [12.8, 25.6 * k, FOOT]], CONC_D, dir(0, 0, -1)));
    for (const [s0, s1] of [[16.7, 18.9], ...(k < 0 ? [[22.3, 24.5]] : [])]) { box(C, s0 - 0.15, s1 + 0.15, 26 * k - 0.02, 26 * k + 0.1 * k, 5.25, 7.1, CONC_L); glass(O, [s0, 26.12 * k], [s1, 26.12 * k], 5.4, 6.95, 0, k); }
  }
  railing([[0.18, -25.8], [0.18, 25.8]], 10.5, '#8b8f90', [0.55, 1.0]);
  // the porch of the back door
  for (const k of [-1, 1]) pane([FACE, 1.0 * k], [14.5, 1.0 * k], 0, 2.6, 0, k, { step: 1.5 }); box(S, FACE, 14.55, -1.05, 1.05, 2.6, 2.7, '#3a3e40');

  for (const t of [-21.5, -13.5, -5.5, 5.5, 13.5, 21.5]) for (const [f0, f1] of [[0.34, 0.42], [0.52, 0.6]]) { // pairs of louvres in the slope
    const on = (f, o) => [IN * (1 - f) - 0.04 * 0.66, t + o, FOOT + (9.0 - FOOT) * f - 0.05];
    S.push(face([on(f0, -1), on(f0, 1), on(f1, 1), on(f1, -1)], '#4c4f50', dir(-0.6, 0, -1)));
  }
  // the box window over the back door
  block(C, [[0.9, -1.5, 5.0], [2.6, -1.5, 5.4], [2.6, 1.5, 5.4], [0.9, 1.5, 5.0]], [[0.5, -1.7, 8.2], [2.0, -1.7, 8.2], [2.0, 1.7, 8.2], [0.5, 1.7, 8.2]], CONC_L);
  S.push(face([[0.8, -1.3, 5.75], [0.8, 1.3, 5.75], [0.5, 1.4, 7.95], [0.5, -1.4, 7.95]], '#3d4a52', dir(-1, 0, 0)));
  for (const t of [-0.45, 0.45]) bar(S, [0.72, t, 5.75], [0.44, t, 7.95], 0.07, 0.07, '#d8d6cf');

  // two groups of six fins. Each fin is a folded plate: a narrow front, splayed sides, and a ridge that runs level over the
  // big lecture halls and then down to the roof of the hall; the wall between two fins leans back as it rises
  const FT = TOP, FB = 10.45, FC = 12.75, S0 = 0.35, KN = 19.2, END = 23.8, yb = LOWR; // foot, where they start to lean, front, where the ridge bends down, end
  box(C, 1.02, 1.12, -25.8, 25.8, 11.4, FC + 0.05, '#85877f');
  for (const k of [-1, 1]) {
    const first = 3.95, step = 3.74, n = 6;
    for (let i = 0; i < n; i++) {
      const c = (first + step * i) * k, q = [c - 0.75, c + 0.75], w = [c - 1.45, c + 1.45], hex = i % 2 ? FIN : '#9a9c95', foot = y => [[S0, q[0], y], [S0 + 0.76, w[0] - 0.1, y], [S0 + 0.76, w[1] + 0.1, y], [S0, q[1], y]];
      block(C, foot(FB), foot(FC), hex); block(C, foot(FC), [[S0, q[0], FT], [S0 + 2.4, w[0], FT], [S0 + 2.4, w[1], FT], [S0, q[1], FT]], hex, { top: '#6f7275' });
      block(C, [[S0 + 0.76, w[0], FC], [KN, w[0], FC], [KN, w[1], FC], [S0 + 0.76, w[1], FC]], [[S0 + 2.4, w[0], FT], [KN, w[0], FT], [KN, w[1], FT], [S0 + 2.4, w[1], FT]], FIN, { top: SLATE });
      block(C, [[KN, w[0], FC], [END, w[0], FC], [END, w[1], FC], [KN, w[1], FC]], [[KN, w[0], FT], [END, w[0], yb], [END, w[1], yb], [KN, w[1], FT]], FIN, { top: SLATE });
      if (i < n - 1) { // the leaning wall and the valley behind it
        const a = c + 1.35 * k, b = c + (step - 1.35) * k, lo = 1.15;
        C.push(face([[1.1, a, FC], [1.1, b, FC], [S0 + 2.7, b, FT - lo], [S0 + 2.7, a, FT - lo]], '#85877f', dir(-1, 0, 0)));
        S.push(face([[S0 + 2.7, a, FT - lo], [S0 + 2.7, b, FT - lo], [KN, b, FT - lo], [KN, a, FT - lo]], '#383c41', dir(0, 0, 1)), face([[KN, a, FT - lo], [KN, b, FT - lo], [END, b, yb - lo], [END, a, yb - lo]], '#383c41', dir(0.2, 0, 1)));
      }
    }
    // the canted ends: toward the cleft in the middle, and the outer flank running down to the wing
    const inner = (first - 0.75) * k, outer = (first + step * 5 + 0.75) * k;
    box(C, S0, 1.05, Math.min(0.35 * k, inner), Math.max(0.35 * k, inner), FB, FC, FIN); box(C, S0, 1.05, Math.min(outer, 25.8 * k), Math.max(outer, 25.8 * k), FB, FC, FIN);
    box(C, 0.93, 1.4, Math.min(25.7 * k, 25.99 * k), Math.max(25.7 * k, 25.99 * k), 10.45, 12.95, CONC); // and up to the end wall
    for (const [s0, s1, y1, y2, o1, o2] of [[S0, KN, FT, FT, 0, 0.45], [KN, END, FT, yb, 0.45, 0.6]]) {
      block(C, [[s0, 0.35 * k, FC], [s1, 0.35 * k, FC], [s1, inner, FC], [s0, inner, FC]], [[s0, inner - (0.02 + o1) * k, y1], [s1, inner - o2 * k, y2], [s1, inner, y2], [s0, inner, y1]], FIN, { top: SLATE });
      block(C, [[s0, outer, FC], [s1, outer, FC], [s1, 25.9 * k, FC], [s0 + (s0 > 1 ? 0 : 0.4), 25.75 * k, FC]], [[s0, outer, y1], [s1, outer, y2], [s1, outer + 0.5 * k, y2], [s0, outer + 0.02 * k, y1]], FIN, { top: SLATE });
    }
  }
  S.push(face([[S0 + 0.5, -1.2, FB], [S0 + 0.5, 1.2, FB], [S0 + 0.5, 0, FB + 2.6]], '#2e3a44', dir(-1, 0, 0))); // glass low in the cleft
  box(S, END - 0.2, END, -23.9, 23.9, y4 - 0.2, LOWR + 0.02, SLATE); // where they meet the low folds

  // ================= the hall between them: glass above a concrete parapet, between the columns that carry the wing
  for (const k of [-1, 1]) {
    const v = 18.4 * k, w = Q.WING, V1 = w.v1, lift = Q.climbOf(w.line), dip = Q.climbOf(w.dip);
    for (const [a, b] of [[42.1, 46.4], [48.3, 70]]) box(C, a, b, v - 0.18, v + 0.18, 0, 1.6, CONC); for (const [a, b] of [[42.1, 57.3], [58.35, 70]]) pane([a, v], [b, v], 1.6, 4.05, 0, k, { step: 1.85 });
    pane([46.4, v], [48.3, v], 0, 1.62, 0, k, { step: 0.95 }); for (const s of [57.8, 42.8]) { box(C, s - 0.52, s + 0.52, 25.7 * k - 0.52, 25.7 * k + 0.52, 0, 4.05, CONC_L); box(C, s - 0.52, s + 0.52, 18.35 * k - 0.52, 18.35 * k + 0.52, 0, 4.05, CONC_L); }
    box(C, 57.85, 70, Math.min(v - 0.13 * k, v + 0.2 * k), Math.max(v - 0.13 * k, v + 0.2 * k), 4.0, 4.95, CONC); pane([57.95, v], [70, v], 4.95, 8.62, 0, k, { step: 1.85, rails: [7.1] }); box(C, 62.95, 70, Math.min(18.43 * k, 18.8 * k), Math.max(18.43 * k, 18.8 * k), 8.6, RIM + 0.02, CONC); box(S, 40, 42.1, 18.3 * k, 19.3 * k, 0, 4.05, '#d4642a'); // the shaft: orange tiles
    // the undersides: of the first floor, over the landings, of the second floor and the terrace
    for (const pts of [[[42.05, 18.2], [57.9, 18.2], [57.9, 29.7], [42.05, 29.7]], [[39.8, 19.2], [42.05, 19.2], [42.05, 29.7], [39.8, 29.7]]]) C.push(face(pts.map(([s, t]) => [s, t * k, 4.02]), CONC_D, dir(0, 0, -1)));
    C.push(face([[57.9, 18.2 * k, 8.6], [62.95, 18.2 * k, 8.6], [62.95, 26 * k, 8.6], [57.9, 26 * k, 8.6]], CONC_D, dir(0, 0, -1)), face([[62.95, 18.2 * k, 8.6], [62.95, 26 * k, 8.6], [62.95, 26 * k, RIM], [62.95, 18.2 * k, RIM]], CONC_D, dir(1, 0, 0)));
    for (let s = 44.6; s < 57.5; s += 3.7) { box(C, s - 0.2, s + 0.2, Math.min(18.6 * k, 29.6 * k), Math.max(18.6 * k, 29.6 * k), 3.72, 4.03, CONC); box(S, s + 1.2, s + 2.6, 22 * k - 0.06, 22 * k + 0.06, 3.94, 4.02, GLOW, { glow: 1 }); box(S, s + 1.2, s + 2.6, 27.5 * k - 0.06, 27.5 * k + 0.06, 3.94, 4.02, GLOW, { glow: 1 }); }

    // ================= the wing: two storeys of windows between concrete bands that climb with the stairs behind them
    const cut = [...new Set([...w.line, ...w.dip].map(p => p[0]))].sort((a, b) => a - b), top = w.top[0], bandOf = (s0, s1, lo, hi, f) => block(C, [[s0, 29.55 * k, lo + f(s0)], [s1, 29.55 * k, lo + f(s1)], [s1, V1 * k, lo + f(s1)], [s0, V1 * k, lo + f(s0)]], [[s0, 29.55 * k, hi + f(s0)], [s1, 29.55 * k, hi + f(s1)], [s1, V1 * k, hi + f(s1)], [s0, V1 * k, hi + f(s0)]], CONC);
    const win = (s0, s1, lo, hi) => { for (const list of [G, GL]) { const pts = [[s0, 30.0 * k, lo(s0)], [s1, 30.0 * k, lo(s1)], [s1, 30.0 * k, hi(s1)], [s0, 30.0 * k, hi(s0)]]; if (list === GL) list.push(face(pts, '#a9c4c6', dir(0, k, 0))); else { const g = face(pts, '#5b5a55', dir(0, k, 0)), uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, Q.st(g.attributes.position.getX(i), g.attributes.position.getZ(i))[0], g.attributes.position.getY(i) - y0 - 4.98 + 0.01); list.push(g); } } };
    for (let i = 1; i < cut.length; i++) { const [a, b] = [cut[i - 1], cut[i]], two = a > 30.9, lo = s => w.base[1] + lift(s), hi = s => (two ? w.band[0] + dip(s) : top);
      bandOf(a, b, ...w.base, lift); win(a, b, lo, hi); C.push(face([[a, 25.95 * k, w.base[0] + lift(a) + 0.02], [b, 25.95 * k, w.base[0] + lift(b) + 0.02], [b, 29.6 * k, w.base[0] + lift(b) + 0.02], [a, 29.6 * k, w.base[0] + lift(a) + 0.02]], CONC_D, dir(0, 0, -1))); if (two) { bandOf(a, b, ...w.band, dip); win(a, b, s => w.band[1] + dip(s), () => top); } }
    box(C, w.s0, w.s1 + 0.3, Math.min(29.5 * k, (V1 + 0.05) * k), Math.max(29.5 * k, (V1 + 0.05) * k), top, 13.12, CONC_L); S.push(face([[w.s0, 23.9 * k, 13.06], [w.s1 + 0.3, 23.9 * k, 13.06], [w.s1 + 0.3, V1 * k, 13.06], [w.s0, V1 * k, 13.06]], '#7b7c7d', dir(0, 0, 1)));
    for (let s = w.s0 + 0.9, i = 0; s < w.s1; s += w.posts, i++) { const hex = i % 3 ? RUST : RUST_L, two = s > 31, y = w.base[1] + lift(s) - 0.12, p = (lo, hi) => box(S, s - 0.2, s + 0.2, 29.82 * k - 0.14, 29.82 * k + 0.4 * k, lo, hi, hex); p(y, two ? w.band[0] + dip(s) + 0.1 : top + 0.05); if (two) p(w.band[1] + dip(s) - 0.12, top + 0.05); if ((i * 7) % 5 < 1) box(S, s + 0.24, s + w.posts - 0.24, 29.9 * k - 0.03, 29.9 * k + 0.03, top - 0.5 - ((i * 13) % 4) * 0.35, top, '#d9d5ca'); }
    // its two ends: concrete toward the Library, glass and boards over the landings
    box(C, w.s0, w.s0 + 0.25, Math.min(25.95 * k, V1 * k), Math.max(25.95 * k, V1 * k), 8.5, 13.1, CONC_L);
    for (const [y, y1, v] of [[4.0, F1 - 0.01, 18.2], [8.55, F2 - 0.01, 18.65], [F2 - 0.01, 9.5, 22.2], [12.17, 13.12, 22.2]]) box(C, 57.85, 58.2, Math.min(v * k, V1 * k), Math.max(v * k, V1 * k), y, y1, CONC);
    pane([58, 18.6 * k], [58, 22.3 * k], F1, 8.55, 1, 0, { step: 1.8 }); pane([58, 22.3 * k], [58, 24.4 * k], F1 + Q.DOOR_H, 8.55, 1, 0, { step: 1.05 }); pane([58, 24.4 * k], [58, 25.9 * k], F1, 8.55, 1, 0); glass(O, [58, 25.9 * k], [58, 29.6 * k], F1, 8.55, 1, 0); for (let v = 26.0, i = 0; v < 29.5; v += 0.62, i++) box(S, 57.95, 58.12, Math.min(v * k, (v + 0.58) * k), Math.max(v * k, (v + 0.58) * k), F1, 6.6, i % 2 ? RUST : RUST_L);
    for (let v = 22.1, i = 0; v < 29.5; v += 0.62, i++) box(S, 57.9, 58.1, Math.min(v * k, (v + 0.58) * k), Math.max(v * k, (v + 0.58) * k), 9.4, 12.2, [RUST, RUST_L, RUST_D][i % 3]);
    // the gallery behind its glass, with a door to the terrace
    for (const [a, b, lo] of [[58.0, 59.8, F2 + Q.DOOR_H], [59.8, 62.93, F2], [62.93, 67.7, G2], [67.7, 69.7, G2 + Q.DOOR_H], [69.7, 70.65, G2]]) pane([a, 22.05 * k], [b, 22.05 * k], lo, 13.05, 0, k, { step: 1.6, rails: lo < 11 ? [lo + 2.25] : [] });
    box(C, 57.9, 62.95, Math.min(21.95 * k, 25.9 * k), Math.max(21.95 * k, 25.9 * k), 8.62, F2, CONC_D); box(C, 62.9, 63.1, Math.min(22 * k, 25.9 * k), Math.max(22 * k, 25.9 * k), 8.62, G2, CONC);

    // ================= the outside stairs: flights between concrete cheeks, landings like trays, one pier that carries them
    const vv = (a, b) => [Math.min(a * k, b * k), Math.max(a * k, b * k)];
    box(C, 60.95, 65.25, ...vv(25.5, 26.05), 0, RIM + 0.02, CONC_D);
    for (const f of Q.STAIRS) { if (!f.out) continue; const d = Math.sign(f.s1 - f.s0), n = f.n, rise = (f.y1 - f.y0) / n, tread = Math.abs(f.s1 - f.s0) / (n - 1);
      for (let i = 0; i < n - 1; i++) { const a = f.s0 + d * tread * i, b = a + d * tread, y = f.y0 + rise * (i + 1); box(C, Math.min(a, b), Math.max(a, b), ...vv(f.v0, f.v1), Math.max(0, y - rise - 0.24), y, CONC_D, { top: '#a39b8f' }); }
      const up = s => Q.slope(f, s, f.s0, f.s1), [a, b] = [Math.min(f.s0, f.s1), Math.max(f.s0, f.s1)], cheek = (v, w0) => block(C, [[a, v * k, Math.max(0, up(a) - 0.42)], [b, v * k, Math.max(0, up(b) - 0.42)], [b, (v + w0) * k, Math.max(0, up(b) - 0.42)], [a, (v + w0) * k, Math.max(0, up(a) - 0.42)]], [[a, v * k, up(a) + 0.62], [b, v * k, up(b) + 0.62], [b, (v + w0) * k, up(b) + 0.62], [a, (v + w0) * k, up(a) + 0.62]], CONC_L), hand = v => { for (const r of [0.8, 1.02]) bar(S, [a, v * k, up(a) + r], [b, v * k, up(b) + r], 0.07, 0.1, RUST_L); };
      if (f.name === 'second to terrace') continue; if (f.v0 < 25) { cheek(f.v0 - 0.25, 0.25); hand(f.v0 - 0.12); hand(f.v1 - 0.1); } else { cheek(f.v1, 0.3); hand(f.v1 + 0.14); hand(f.v0 + 0.08); } }
    for (const [y, u, hi, s0] of [[M1, 1.82, 3.64, 64.75], [M2, 6.3, 8.15, 65.05]]) { // the two trays
      box(C, s0, 70, ...vv(21.25, 30.0), y - 0.42, y, CONC_D, { top: '#a39b8f' }); box(C, 70, 70.28, ...vv(21.0, 30.3), u, hi, CONC_L); box(C, s0, 70, ...vv(30.0, 30.3), u, hi, CONC_L); box(C, s0, 70, ...vv(21.0, 21.25), u, hi, CONC_L); railing([[s0, 30.15 * k], [70.14, 30.15 * k], [70.14, 21.12 * k], [s0, 21.12 * k]], hi - 0.02, RUST_L, [0.12, 0.3]); box(S, 66.6, 68.2, 25.6 * k - 0.1, 25.6 * k + 0.1, u + 0.28, u + 0.36, GLOW, { glow: 1 });
    }
    box(C, 58.1, 61.25, ...vv(21.25, 30.05), 4.02, F1, CONC_D, { top: '#a39b8f' }); box(C, 58.1, 61.25, ...vv(30.0, 30.3), 3.95, 5.55, CONC_L); box(C, 58.1, 61.25, ...vv(21.0, 21.25), 3.95, 5.55, CONC_L); railing([[58.2, 30.15 * k], [61.2, 30.15 * k]], 5.5, RUST_L, [0.2, 0.42]); railing([[58.2, 21.12 * k], [61.2, 21.12 * k]], 5.5, RUST_L, [0.2, 0.42]);
    box(C, 58.1, 60.95, ...vv(25.9, 30.05), 8.62, F2, CONC_D, { top: '#a39b8f' }); box(C, 58.1, 60.95, ...vv(30.0, 30.3), 8.55, 10.0, CONC_L); railing([[58.2, 30.15 * k], [60.95, 30.15 * k]], 9.95, RUST_L, [0.2, 0.45]);
    { const f = Q.STAIRS.find(q => q.name === 'second to terrace'); for (let i = 0; i < f.n; i++) { const a = f.s0 + 0.302 * i; box(C, a, 62.95, ...vv(22.1, 25.6), F2 - 0.02, F2 + (G2 - F2) / f.n * (i + 1), CONC_D, { top: '#a39b8f' }); } }
    box(C, 65.1, 69.8, ...vv(21.5, 25.8), 0, 2.25, CONC_D); box(S, 69.78, 69.86, ...vv(22.4, 23.5), 0.05, 2.05, '#50565a'); // a closed store under the lowest tray
  }

  // ================= the ground in front: stacked concrete blocks on the Mekelweg lawn, low walls on the south lawn
  const low = [];
  const stone = (s0, s1, t0, t1, a, b, hex = CONC) => { box(C, s0, s1, t0, t1, a, b, hex); if (a < 0.6) low.push([s0, s1, t0, t1, b]); };
  stone(118.4, 121.0, 11.5, 18.5, 0, 1.5); stone(121.0, 122.2, 13.5, 17.6, 0, 0.55, CONC_D); stone(118.6, 121.6, 18.5, 22.4, 0, 0.8);
  box(C, 118.0, 121.4, 17.4, 21.4, 1.5, 2.1, CONC_L); box(C, 119.0, 120.8, 19.0, 21.0, 0.8, 1.5, CONC_D);
  box(C, 118.8, 120.6, 18.4, 20.4, 2.1, 2.7, CONC); box(C, 117.8, 121.0, 18.8, 22.8, 2.7, 3.3, CONC_L);
  stone(43.5, 56.5, 34.2, 34.55, 0, 0.95); stone(61.5, 75.5, 34.2, 34.55, 0, 0.95);

  // ================= put together. Far away the inside is not drawn: ordinary windows stand in for the glass
  const concMat = solidMaterial({ concrete: true });
  const glassMat = gridMaterial({ cell: [1.5, 2.9], glass: [0.94, 0.94], frameHex: '#34383a', glassHex: '#39434a', lit: 0.45 });
  const hall = buildInside({ frame: Q.FRAME, y0, coarse }), group = new THREE.Group(), near = new THREE.Group(), far = new THREE.Mesh(merge(G), glassMat); far.visible = false; far.name = 'aula-far';
  near.add(hall.group, clearGlass(null, 0, 0, { list: GL })); group.add(new THREE.Mesh(merge(C), concMat), new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(O), glassMat), far, near, ...M);
  const mid = at(56, 0), update = cam => { const on = Math.hypot(cam.x - mid[0], cam.z - mid[1]) < 180; if (on !== near.visible) { near.visible = on; far.visible = !on; } };

  // collision: the walls, doors and railings of the plan (aulahall.js), the stairs and landings (surface), and what stands outside
  const ring = pts => ccw(pts.map(p => at(...p))), rect = (s0, s1, t0, t1) => ring([[s0, t0], [s1, t0], [s1, t1], [s0, t1]]), solid = (id, r, a, b) => ({ id: `aula-${id}`, rings: [r], base: y0 + a, top: y0 + b, h: b - a });
  const front = at(110.2, 0); delete building.passages; // the mapped paths run in under the hall and on through its glass front
  const ground = Q.both([[74.8, 0], [74.8, 7.1], [75.95, 7.1], [75.95, 18.95], [70, 18.95], [70, 18.6], [42.1, 18.6], [42.1, 19.3], [39.95, 19.3], [39.95, 25.8], [10.05, 25.8], [10.05, 0]]);
  // for everything that asks whether a spot is free (trees, bikes, students on their way): a building, but for the way through it; narrow in the doors
  const DOORWAY = new Set([1, 2, 8, 9, 15, 16]), passages = WALKWAY.slice(1).map((p, i) => { const [ax, az] = at(...WALKWAY[i]), [bx, bz] = at(...p); return { ax, az, bx, bz, hw: DOORWAY.has(i) ? 0.55 : 0.95, clear: 3 }; });
  const keep = [offset(ring(ground), 0.6), ...[-1, 1].map(k => rect(59.4, 70.8, 20.8 * k, 30.7 * k))].map((r, i) => ({ id: `aula-keep-${i}`, rings: [r], base: y0 - 2, top: y0 - 1, h: 1, passages }));
  const surface = (x, z, y) => hall.place(x, z, y); surface.low = hall.low; surface.solidAt = hall.solidAt;
  return {
    object: group, surface, update, seats: hall.seats, people: hall.people, at, uv: Q.st, floor: y0, indoors: hall.indoors, noBikes: hall.steps,
    rings: [ring(ground)],
    spots: { front: { x: front[0], z: front[1], nx: A[0], nz: A[1] }, under: at(81, 9) },
    solids: [
      ...keep, ...hall.solids,
      { id: 'aula-bowl', rings: [ring([[99.5, 7], [76.5, 12], [76.5, -12], [99.5, -7]])], base: y0 + 4.2, minY: y0 + 4.2, mh: 4, top: y0 + 4.7, h: 0.5 }, // the plate over your head: it makes the sound of a roof
      ...[-1, 1].flatMap(k => [
        solid(`leg${k}`, rect(98.4, 101.4, 7 * k - 1.5, 7 * k + 1.5), 0, 6), solid(`end${k}`, rect(9.0, 12.9, 25.45 * k, 26 * k), 0, 3.3), solid(`pier${k}`, rect(60.95, 65.25, 25.5 * k, 26.05 * k), 0, 9.7), solid(`store${k}`, rect(65.1, 69.85, 21.3 * k, 25.85 * k), 0, 2.2),
        ...Q.PROPS.v.map(v => solid(`prop${v * k}`, rect(9.0, 13.0, v * k - 0.32, v * k + 0.32), 0, 3.3)), ...[57.8, 42.8].map(s => solid(`column${s}${k}`, rect(s - 0.52, s + 0.52, 25.7 * k - 0.52, 25.7 * k + 0.52), 0, 4)),
      ]),
      ...low.map(([s0, s1, t0, t1, h], i) => ({ id: `aula-stone${i}`, rings: [rect(s0, s1, t0, t1)], base: y0, top: y0 + h, h, platform: true })),
    ],
  };
}
