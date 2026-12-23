// Aula (Van den Broek en Bakema, 1966), Mekelweg 5.
//
// From photos (Wikimedia Commons "Aula, TU Delft", 37 files viewed), worked out in the building's own axes:
//   s runs from the Library side (0) to Mekelweg (110), t across it (+ is the south side), y up.
// - West: the auditorium, a concrete bowl held up by two raking legs. Its underside is one flat plate low in the
//   middle, folded up on three sides to a rim 10 m above the ground; from each leg a rib climbs to the corner. On the
//   rim a terrace with a red-brown railing, a set-back storey in red-brown wood, a wide roof slab with a concrete
//   edge, and a big dark hipped roof. The service road runs underneath, between the legs and the glass entrance hall.
// - East, facing the Library: two lecture halls behind tall folded concrete fins (19 m) with a V-shaped cleft in the
//   middle, over a second sloping underside on slanted props, a glazed ground floor, and one box window.
// - Along both sides a two-storey wing hanging out over the ground: concrete bands, windows between red-brown posts;
//   at its west end stacked concrete balconies joined by outside stairs.
// Footprint: OSM w44383989 (19 m), drawn here in the (s, t) frame. You can walk under the bowl and under the wings.
import * as THREE from 'three';
import { tris, NOGRID, merge, ccw, gridMaterial, clearGlass, std } from './kit.js';
import { edgeOf, placer, front as pane, room, table, pendant, lit, pole } from './detail.js';
import { solidMaterial } from '../look.js';

const CONC = '#aba294', CONC_L = '#b9b1a3', CONC_D = '#9a9184', FIN = '#959790', RUST = '#8f4a30', RUST_L = '#a4583a', RUST_D = '#7c3f2a', SLATE = '#3d4147', DARK = '#26292c', GLOW = '#ffe2ac';
const O = [13.25, -356.4], A = [-0.91746, 0.39784], T = [0.39784, 0.91746]; // origin, the s axis (toward Mekelweg), the t axis
const at = (s, t) => [O[0] + A[0] * s + T[0] * t, O[1] + A[1] * s + T[1] * t];

export default function aula({ building, solidMat }) {
  const y0 = building.base, C = [], S = [], G = [], GL = [], M = []; // concrete, plain, glass, clear glass, signs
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
  // a window wall from (s, t) p to q between two heights; uv in metres for the curtain-wall shader
  const glass = (p, q, a, b, outS, outT, hex = '#5b5a55') => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), n = dir(outS, outT, 0).normalize(), Q = [], N = [], UV = [];
    const c = [[p, a, 0], [q, a, L], [q, b, L], [p, b, 0]].map(([m, y, u]) => [P(m[0], m[1], y), u, y - a]);
    for (const i of [0, 1, 2, 0, 2, 3]) { Q.push(c[i][0].x, c[i][0].y, c[i][0].z); N.push(n.x, n.y, n.z); UV.push(c[i][1], c[i][2]); }
    G.push(tris(Q, N, UV, hex));
  };
  // a railing along a line of points: three red-brown rails on posts, standing on height y
  const railing = (pts, y, hex = RUST_L, rails = [0.3, 0.62, 0.95]) => {
    for (let i = 1; i < pts.length; i++) {
      const [p, q] = [pts[i - 1], pts[i]], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      for (const r of rails) bar(S, [...p, y + r], [...q, y + r], 0.07, 0.11, hex);
      for (let k = 0, n = Math.max(1, Math.round(L / 2.2)); k <= n; k++) { const f = k / n; bar(S, [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f, y + 0.5], [p[0] + (q[0] - p[0]) * f + 0.08, p[1] + (q[1] - p[1]) * f, y + 0.5], 0.08, 1.0, hex === RUST_L ? RUST_D : hex); }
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
    face3([[76, 19 * k, RIM - 0.01], [76, 26 * k, RIM], c, [66, 19 * k, RIM]], [0, 0, -1]);  // over the balconies
    // the wall that closes the bowl at the back: its top follows the fold
    const yt = t => LOW + (RIM - LOW) * (t - 12) / 14;
    C.push(face([[76, 12 * k, 0], [76, 19 * k, 0], [76, 19 * k, yt(19)], [76, 12 * k, LOW]], CONC_D, dir(1, 0, 0)));
    C.push(face([[76, 19 * k, 0], [69, 19 * k, 0], [69, 19 * k, RIM], [76, 19 * k, yt(19)]], CONC_D, dir(0, k, 0)));
    C.push(face([[76, 12 * k, 0], [68.4, 12 * k, 0], [68.4, 12 * k, LOW], [76, 12 * k, LOW]], CONC_D, dir(0, -k, 0)));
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
  C.push(face([[76, -12, LOW], [76, 12, LOW], [68.4, 12, LOW], [68.4, -12, LOW]], CONC_D, dir(0, 0, -1)));
  box(C, 99.2, 100.2, -7, 7, LOW - 0.9, LOW + 0.25, CONC_L);
  for (let t = -9; t <= 9; t += 3) bar(S, [70, t, LOW - 0.06], [92, t * 0.72, LOW - 0.06], 0.16, 0.08, GLOW, 1);

  // the glass entrance hall, set back under the plate
  for (let t = -12; t <= 12; t += 3) box(S, 68.45, 68.75, t - 0.12, t + 0.12, 0, LOW, '#33373a');
  box(S, 68.6, 69.1, -4.5, 4.5, 2.7, 3.35, '#33373a');                                // the name board over the doors
  { // the hall behind it (TU Delft: "a very spacious foyer, various mezzanines, a reception desk"); how it looks is a free drawing
    const e = edgeOf(at(68.5, 12), at(68.5, -12)), put = placer(S, e, y0), L = e.L, m = L / 2, W = '#8a5a34'; M.push(lit('Aula', 0.5, e, m, 0.63, y0 + 3.02, { color: '#f0c46a', weight: 700, glow: 1 }));
    pane(S, GL, e, 0.1, L - 0.1, y0, 0.05, LOW - 0.02, { step: 3, rails: [2.62], frame: '#33373a' }); room(S, e, 0.1, L - 0.1, 11, y0, 0.06, LOW - 0.08, { floor: '#4c4a47', wall: '#a8a196', back: '#6e4a2e', ceil: '#8c857a', lamps: 0, rows: 0 });
    for (let s = 0.5; s < L; s += 0.42) put(s, -10.9, 2.35, 0.2, 4.5, 0.12, Math.round(s / 0.42) % 3 ? W : '#7a4c2a'); for (let s = 2; s < L; s += 2.5) for (const t of [-1.6, -4.4, -7.2]) { const [x, z] = e.at(s, t); S.push(std(new THREE.CylinderGeometry(0.34, 0.34, 0.06, 16).translate(x, y0 + LOW - 0.14, z), '#fff0cf', 1)); }
    for (const s of [5.4, L - 5.4]) { const [x, z] = e.at(s, -5.4); pole(S, x, y0, y0 + LOW - 0.1, z, 0.34, '#b9b1a3', 18); }
    // the reception desk, its screen, the people behind it left out
    put(m, -7.6, 0.6, 7, 1.08, 0.9, '#d8d2c4'); put(m, -7.12, 0.6, 6.6, 0.75, 0.05, '#ffe2ac', 0.7); put(m, -7.6, 1.18, 7.2, 0.07, 1.05, '#5a3a22'); for (const s of [m - 2, m + 1.6]) { put(s, -7.7, 1.42, 0.6, 0.38, 0.04, '#17191b'); put(s, -7.7, 1.22, 0.08, 0.1, 0.08, '#3a3d40'); } put(m, -10.75, 3.0, 4.6, 1.5, 0.06, '#0f2a44', 0); put(m, -10.71, 3.0, 4.3, 1.25, 0.03, '#2b84c8', 0.7); M.push(lit('Welcome', 0.62, e, m, -10.67, y0 + 3.0, { color: '#ffffff', weight: 700, glow: 1 }));
    // stairs up to the mezzanine on one side, the cloakroom on the other
    for (let k = 0; k < 20; k++) put(2.4, -2.2 - k * 0.3, 0.14 + k * 0.165, 2.6, 0.12, 0.34, '#8f8779'); for (const s of [1.05, 3.75]) { const p = (t, y) => { const [x, z] = e.at(s, t); return [x, y0 + y, z]; }; const A1 = p(-2.1, 1.05), B1 = p(-8.1, 4.3); S.push(std(new THREE.BoxGeometry(0.06, 0.06, Math.hypot(6, 3.25)).applyMatrix4(new THREE.Matrix4().lookAt(new THREE.Vector3(...B1), new THREE.Vector3(...A1), new THREE.Vector3(0, 1, 0))).translate((A1[0] + B1[0]) / 2, (A1[1] + B1[1]) / 2, (A1[2] + B1[2]) / 2), RUST_L)); for (let k = 0; k < 6; k++) put(s, -2.4 - k * 1.1, 0.6 + k * 0.6, 0.05, 1.05, 0.05, RUST_D); }
    for (let k = 0; k < 4; k++) { const t = -4.2 - k * 1.5; put(L - 2.2, t, 1.75, 2.8, 0.05, 0.05, '#c9cccd'); for (const q of [-1.35, 1.35]) put(L - 2.2 + q, t, 0.9, 0.05, 1.75, 0.05, '#c9cccd'); for (let j = 0; j < 9; j++) if ((j * 7 + k * 3) % 5) put(L - 3.4 + j * 0.3, t, 1.25, 0.09, 0.9, 0.42, ['#22303f', '#7a2e2a', '#3c4a3a', '#8a7a5c', '#1d1f22'][(j + k * 2) % 5]); } M.push(lit('Cloakroom', 0.3, e, L - 2.2, -2.9, y0 + 2.9, { color: '#ffffff', glow: 0.9 })); put(L - 2.2, -2.95, 2.9, 1.9, 0.44, 0.05, '#33373a'); for (const q of [-0.8, 0.8]) put(L - 2.2 + q, -2.95, 3.85, 0.03, 1.5, 0.03, '#33373a');
    // red benches, plants, a panel with posters
    for (const s of [7.6, 12, 16.4]) { put(s, -2.7, 0.44, 2.1, 0.14, 0.7, '#a83a2c'); put(s, -2.7, 0.2, 1.8, 0.36, 0.5, '#2c2e31'); } for (const [s, t] of [[5.4, -1.5], [L - 5.6, -1.5]]) { const [x, z] = e.at(s, t); S.push(std(new THREE.CylinderGeometry(0.34, 0.26, 0.6, 14).translate(x, y0 + 0.36, z), '#d8d2c4')); for (let k = 0; k < 7; k++) S.push(std(new THREE.ConeGeometry(0.09, 1.1, 4).rotateZ(0.35).rotateY(k * 0.9).translate(x, y0 + 1.15, z), k % 2 ? '#4f7f3c' : '#6a9a4c')); }
    for (const [s, c] of [[8.4, '#c8452f'], [9.6, '#e3a23a'], [15.6, '#2f6e8f']]) { put(s, -10.8, 1.7, 0.9, 1.3, 0.05, '#f1efe8'); put(s, -10.77, 1.85, 0.74, 0.8, 0.03, c, 0.15); }
  }
  for (const t of [-3, 0, 3]) { box(S, 68.6, 68.95, t - 1.3, t + 1.3, 2.42, 2.55, '#4a4f52'); box(S, 68.6, 68.95, t - 0.04, t + 0.04, 0, 2.45, '#4a4f52'); }

  // the rim: a concrete edge, the terrace floor, the red-brown railing on top
  const line = [[66, -26], [84.5, -26], [110.2, -18.5], [110.2, 18.5], [84.5, 26], [66, 26]];
  const inset = d => [[66, -26 + d], [84.5 - d * 0.14, -26 + d], [110.2 - d, -18.5 + d * 0.75], [110.2 - d, 18.5 - d * 0.75], [84.5 - d * 0.14, 26 - d], [66, 26 - d]];
  for (let i = 0; i < 5; i++) {
    const [p, q] = [line[i], line[i + 1]], [pi, qi] = [inset(0.35)[i], inset(0.35)[i + 1]];
    block(C, [[...p, RIM], [...q, RIM], [...qi, RIM], [...pi, RIM]], [[...p, PAR], [...q, PAR], [...qi, PAR], [...pi, PAR]], CONC_L);
  }
  C.push(face(inset(0.3).map(p => [...p, PAR - 0.55]), CONC_D, dir(0, 0, 1)));
  railing(inset(0.18), PAR);

  // the set-back storey: red-brown boards with a few windows, dark at the corners
  const wallLine = inset(3.7), Y1 = PAR - 0.55, Y2 = 13.05;
  for (let i = 0; i < 5; i++) {
    const [p, q] = [wallLine[i], wallLine[i + 1]], L = Math.hypot(q[0] - p[0], q[1] - p[1]), on = f => [p[0] + (q[0] - p[0]) * f, p[1] + (q[1] - p[1]) * f];
    const os = i === 2 ? 1 : i === 1 || i === 3 ? 0.28 : 0, ot = i < 2 ? -1 : i > 2 ? 1 : 0;
    glass(p, q, Y1, Y2, os, ot);
    const front = i === 2, w = front ? 0.62 : 2.6;
    for (let d = 0.1, k = 0; d < L - 0.3; d += w, k++) {
      if (front) { // boards across the front, a glazed slot off centre and glazed ends
        const f = d / L; if (f < 0.1 || f > 0.9 || Math.abs(f - 0.54) < 0.025) continue;
        const [a, b] = [on(d / L), on(Math.min(1, (d + 0.58) / L))];
        block(S, [[...a, Y1], [...b, Y1], [b[0] + 0.12, b[1], Y1], [a[0] + 0.12, a[1], Y1]], [[...a, 12.7], [...b, 12.7], [b[0] + 0.12, b[1], 12.7], [a[0] + 0.12, a[1], 12.7]], [RUST, RUST_L, RUST, RUST_D][(k * 7) % 4]);
      } else { // along the sides: a low board front and posts between big windows
        const [a, b] = [on(d / L), on(Math.min(1, (d + 0.5) / L))], c = on(Math.min(1, (d + w) / L)), n = [os * 0.16, ot * 0.16];
        const slab = (m, r, lo, hi, hex) => block(S, [[...m, lo], [...r, lo], [r[0] + n[0], r[1] + n[1], lo], [m[0] + n[0], m[1] + n[1], lo]], [[...m, hi], [...r, hi], [r[0] + n[0], r[1] + n[1], hi], [m[0] + n[0], m[1] + n[1], hi]], hex);
        slab(a, b, Y1, Y2, k % 2 ? RUST : RUST_L); slab(b, c, Y1, Y1 + 0.95, k % 3 ? RUST_D : RUST);
      }
    }
  }
  // the roof slab with its deep concrete edge, lamps in its underside
  const slab = inset(2.0).map((p, i) => (i === 0 || i === 5 ? [60, p[1]] : p)), y3 = 13.05, y4 = 14.05;
  for (let i = 0; i < 6; i++) { const p = slab[i], q = slab[(i + 1) % 6], m = [(p[0] + q[0]) / 2 - 80, (p[1] + q[1]) / 2]; C.push(face([[...p, y3], [...q, y3], [...q, y4], [...p, y4]], CONC_L, dir(i === 5 ? -1 : i === 2 ? 1 : 0.2, m[1] / 20, 0))); }
  C.push(face(slab.map(p => [...p, y3]), CONC_D, dir(0, 0, -1)), face(slab.map(p => [...p, y4]), '#6d6f70', dir(0, 0, 1)));
  for (let i = 1; i < 4; i++) { const [p, q] = [inset(2.9)[i], inset(2.9)[i + 1] || inset(2.9)[i]], n = i === 2 ? 5 : 4; for (let k = 0; k < n; k++) { const f = (k + 0.5) / n, s = p[0] + (q[0] - p[0]) * f, t = p[1] + (q[1] - p[1]) * f; box(S, s - 0.3, s + 0.3, t - 0.12, t + 0.12, y3 - 0.07, y3 + 0.02, GLOW, { glow: 1 }); } }
  for (const k of [-1, 1]) for (const s of [70.5, 74]) box(S, s - 0.6, s + 0.6, 22.4 * k - 0.12, 22.4 * k + 0.12, RIM - 0.08, RIM + 0.02, GLOW, { glow: 1 });

  // the big dark roof: low at the front edge, rising to a short ridge over the stage, dropping behind it
  const PEAK = 21.6, e = inset(2.7), ridge = [[73, -7, PEAK], [73, 7, PEAK]], y5 = y4 + 0.12;
  const R = (pts, o, hex = SLATE) => S.push(face(pts, hex, dir(...o)));
  R([[...e[2], y5], [...e[3], y5], ridge[1], ridge[0]], [0.3, 0, 1]);
  for (const k of [0, 1]) {
    const g = k ? 1 : -1, corner = [...e[k ? 3 : 2], y5], bend = [...e[k ? 4 : 1], y5], end = [60, 23.3 * g, y5];
    R([corner, bend, ridge[k]], [0, g * 0.3, 1], '#42464d'); R([bend, end, ridge[k]], [0, g * 0.3, 1], '#3f4349');
    // standing seams running up the slope
    for (let q = 1; q < 14; q++) { const f = q / 14, p = [corner[0] + (bend[0] - corner[0]) * f, corner[1] + (bend[1] - corner[1]) * f, y5]; bar(S, [p[0], p[1], p[2] + 0.02], [p[0] + (ridge[k][0] - p[0]) * 0.97, p[1] + (ridge[k][1] - p[1]) * 0.97, y5 + (PEAK - y5) * 0.97 + 0.02], 0.05, 0.08, '#4a4f56'); }
  }
  R([ridge[0], ridge[1], [60, 23.3, y5], [60, -23.3, y5]], [-0.3, 0, 1], '#3b3f45');
  for (let q = 1; q < 18; q++) { const f = q / 18, a = e[2][1] + (e[3][1] - e[2][1]) * f, b = -7 + 14 * f; bar(S, [e[2][0], a, y5 + 0.02], [73.4, b, PEAK - 0.02], 0.05, 0.08, '#4a4f56'); }
  C.push(face([[60, -23.3, 10], [60, 23.3, 10], [60, 23.3, y5], [60, -23.3, y5]], FIN, dir(-1, 0, 0)));
  for (const k of [-1, 1]) C.push(face([[60, 23.3 * k, 10], [68, 23.3 * k, 10], [68, 23.3 * k, y5], [60, 23.3 * k, y5]], FIN, dir(0, k, 0)));

  // ================= the lecture halls, toward the Library
  // the flat roof between and around them
  C.push(face([[1, -26, 10.35], [1, 26, 10.35], [68, 26, 10.35], [68, -26, 10.35]], '#77787a', dir(0, 0, 1)));
  // the sloping underside, its rim and railing, and the glazed ground floor behind the props
  const FOOT = 3.3, IN = 6.5;
  C.push(face([[0, -26, 9.0], [0, 26, 9.0], [IN, 26, FOOT], [IN, -26, FOOT]], CONC, dir(-0.6, 0, -1)));
  box(C, 0, 0.35, -26, 26, 9.0, 10.5, CONC_L); box(C, 0, 1.2, -26, 26, 10.3, 10.5, CONC_L);
  for (const k of [-1, 1]) { // the end walls of the underside, cut off along the slope, and the rim's return
    C.push(face([[IN, 26 * k, 0], [IN - 1.7, 26 * k, 0], [IN - 1.2, 26 * k, FOOT - 0.4], [0, 26 * k, 9.0], [0, 26 * k, 10.5], [IN, 26 * k, 10.5]], CONC, dir(0, k, 0)));
    C.push(face([[IN, 25.4 * k, 0], [IN - 1.7, 25.4 * k, 0], [IN - 1.2, 25.4 * k, FOOT - 0.4], [IN, 25.4 * k, FOOT]], CONC, dir(0, -k, 0)));
    C.push(face([[IN - 1.7, 26 * k, 0], [IN - 1.7, 25.4 * k, 0], [IN - 1.2, 25.4 * k, FOOT - 0.4], [IN - 1.2, 26 * k, FOOT - 0.4]], CONC, dir(-1, 0, 0)));
  }
  railing([[0.18, -25.8], [0.18, 25.8]], 10.5, '#8b8f90', [0.55, 1.0]);
  glass([IN, -26], [IN, 26], 0.25, FOOT, -1, 0);
  box(S, IN - 0.08, IN, -26, 26, 0, 0.25, '#4b4c4a'); box(S, IN - 0.1, IN, -26, 26, 2.35, 2.45, '#3c3f41');
  for (const t of [-17.6, -9.4, 9.4, 17.6]) // slanted props
    block(C, [[IN - 2.0, t - 0.28, 0], [IN - 1.0, t - 0.28, 0], [IN - 1.0, t + 0.28, 0], [IN - 2.0, t + 0.28, 0]], [[IN - 4.2, t - 0.28, 6.9], [IN - 3.3, t - 0.28, 6.1], [IN - 3.3, t + 0.28, 6.1], [IN - 4.2, t + 0.28, 6.9]], CONC_L);
  for (const t of [-1.7, 1.7]) box(C, IN - 1.6, IN, t - 0.25, t + 0.25, 0, FOOT + 1.2, CONC_L);      // the door frame
  box(S, IN - 0.14, IN, -1.45, 1.45, 0, 2.5, '#3a3d40'); for (const t of [-0.7, 0.7]) box(S, IN - 0.2, IN, t - 0.6, t + 0.6, 0.15, 2.35, '#7c8890');
  for (const t of [-21.5, -13.5, -5.5, 5.5, 13.5, 21.5]) for (const [f0, f1] of [[0.34, 0.42], [0.52, 0.6]]) { // pairs of louvres in the slope
    const on = (f, o) => [IN * (1 - f) - 0.04 * 0.66, t + o, FOOT + (9.0 - FOOT) * f - 0.05];
    S.push(face([on(f0, -1), on(f0, 1), on(f1, 1), on(f1, -1)], '#4c4f50', dir(-0.6, 0, -1)));
  }
  // the box window over the entrance
  block(C, [[0.9, -1.5, 5.0], [2.6, -1.5, 5.4], [2.6, 1.5, 5.4], [0.9, 1.5, 5.0]], [[0.5, -1.7, 8.2], [2.0, -1.7, 8.2], [2.0, 1.7, 8.2], [0.5, 1.7, 8.2]], CONC_L);
  S.push(face([[0.8, -1.3, 5.75], [0.8, 1.3, 5.75], [0.5, 1.4, 7.95], [0.5, -1.4, 7.95]], '#3d4a52', dir(-1, 0, 0)));
  for (const t of [-0.45, 0.45]) bar(S, [0.72, t, 5.75], [0.44, t, 7.95], 0.07, 0.07, '#d8d6cf');

  // two groups of six fins. Each fin is a folded plate: a narrow front, splayed sides, and a ridge running back down
  // over the hall; the wall between two fins leans back as it rises
  const FT = 19, FB = 10.35, S0 = 2.0, END = 40, yb = 10.9, top = s => FT - (FT - yb) * (s - S0) / (END - S0);
  for (const k of [-1, 1]) {
    const first = 3.95, step = 3.74, n = 6;
    for (let i = 0; i < n; i++) {
      const c = (first + step * i) * k, q = [c - 0.75, c + 0.75], w = [c - 1.45, c + 1.45];
      block(C, [[S0, q[0], FB], [S0 + 0.9, w[0] - 0.1, FB], [S0 + 0.9, w[1] + 0.1, FB], [S0, q[1], FB]], [[S0, q[0], FT], [S0 + 2.4, w[0], top(S0 + 2.4)], [S0 + 2.4, w[1], top(S0 + 2.4)], [S0, q[1], FT]], i % 2 ? FIN : '#9a9c95', { top: '#6f7275' });
      block(C, [[S0 + 0.9, w[0], FB], [END, w[0], FB], [END, w[1], FB], [S0 + 0.9, w[1], FB]], [[S0 + 2.4, w[0], top(S0 + 2.4)], [END, w[0], yb], [END, w[1], yb], [S0 + 2.4, w[1], top(S0 + 2.4)]], FIN, { top: SLATE });
      if (i < n - 1) { // the leaning wall and the valley behind it
        const a = c + 1.35 * k, b = c + (step - 1.35) * k, lo = 1.15;
        C.push(face([[S0 + 0.95, a, FB], [S0 + 0.95, b, FB], [S0 + 2.7, b, top(S0 + 2.7) - lo], [S0 + 2.7, a, top(S0 + 2.7) - lo]], '#85877f', dir(-1, 0, 0)));
        S.push(face([[S0 + 2.7, a, top(S0 + 2.7) - lo], [S0 + 2.7, b, top(S0 + 2.7) - lo], [END, b, yb - 0.4], [END, a, yb - 0.4]], '#383c41', dir(-0.2, 0, 1)));
      }
    }
    // the canted ends: toward the cleft in the middle, and the outer flank running down to the wing
    const inner = (first - 0.75) * k, outer = (first + step * 5 + 0.75) * k;
    block(C, [[S0, 0.35 * k, FB], [END, 0.35 * k, FB], [END, inner, FB], [S0, inner, FB]], [[S0, inner - 0.02 * k, FT], [END, inner - 0.6 * k, yb], [END, inner, yb], [S0, inner, FT]], FIN, { top: SLATE });
    block(C, [[S0, outer, FB], [END, outer, FB], [END, 25.9 * k, FB], [S0 + 0.4, 25.7 * k, FB]], [[S0, outer, FT], [END, outer, yb], [END, outer + 0.5 * k, yb], [S0, outer + 0.02 * k, FT]], FIN, { top: SLATE });
  }
  S.push(face([[S0 + 0.3, -1.2, FB], [S0 + 0.3, 1.2, FB], [S0 + 0.3, 0, FB + 2.6]], '#2e3a44', dir(-1, 0, 0)));   // glass low in the cleft

  // the restaurant on the ground floor of the south wing: a long room of tables, the counters along the back
  function restaurant(e) {
    const put = placer(S, e, y0), L = e.L, H = 3.32; pane(S, GL, e, 0, L, y0, 0.3, H, { step: 1.625, rails: [2.45], frame: '#34383a' }); room(S, e, 0, L, 8.6, y0, 0.12, H, { floor: '#8a7358', wall: '#d6cfc0', back: '#5c4030', ceil: '#d9d3c6', lamps: 0, rows: 0 });
    for (let s = 1.6, k = 0; s < L - 1; s += 3.05, k++) for (const t of [-1.6, -4.1]) { const q = s + (t < -2 ? 0.9 : 0); if (q > L - 1) continue; table(S, e, q, t, y0 + 0.12, { chair: ['#a83a2c', '#e8dfcf', '#2f6e8f'][(k + (t < -2 ? 1 : 0)) % 3], top: '#c59a63', k: k + t }); pendant(S, e, q, t, y0, H, 2.25, t < -2 ? '#a83a2c' : '#e8dfcf', 0.2); }
    for (const [s, w, c, name] of [[5.5, 7, '#a83a2c', 'Warm'], [16.2, 9, '#3f7d5a', 'Salads & soup'], [27, 7.4, '#c58a2c', 'Bread']]) { put(s, -6.6, 0.62, w, 1.02, 0.8, c); put(s, -6.6, 1.16, w + 0.2, 0.06, 1.0, '#e9e4d8'); put(s, -6.35, 1.42, w - 0.6, 0.03, 0.5, '#cfe0e4', 0.1); put(s, -8.35, 1.9, w, 1.2, 0.1, '#33312e'); put(s, -7.9, 2.75, w, 0.5, 0.08, '#2a2826'); for (const q of [-w / 2 + 0.3, w / 2 - 0.3]) put(s + q, -8.25, 2.85, 0.05, 0.05, 0.75, '#2a2826'); put(s, -6.9, 3.17, w - 0.6, 0.35, 0.05, '#d9d3c6'); M.push(lit(name, 0.34, e, s, -7.84, y0 + 2.75, { color: '#ffe2ac', weight: 600, glow: 1 })); for (let k = 0; k < Math.floor(w / 1.1); k++) { const [x, z] = e.at(s - w / 2 + 0.8 + k * 1.1, -6.6); S.push(std(new THREE.CylinderGeometry(0.2, 0.15, 0.1, 12).translate(x, y0 + 1.25, z), ['#d9d3c6', '#c9702c', '#8a9a3a', '#b5392c'][(k + Math.round(s)) % 4])); } for (let q = -w / 2 + 0.7; q < w / 2; q += 1.4) put(s + q, -6.9, 2.98, 0.5, 0.05, 0.14, '#fff0cf', 1); }
    M.push(lit('Restaurant', 0.36, e, L / 2, 0.12, y0 + 2.93, { color: '#f3ead8', weight: 700, glow: 0.9 }));
  }

  // ================= the wings
  const core = 26, mid = 28.3, far = 30.3, PIERS = [[70, 70.9, 27.6, 29.2], [75.4, 76.3, 27.6, 29.2]];
  for (const k of [-1, 1]) {
    const o = [0, k, 0];
    // ground floor, set back under the wing: windows between concrete piers, a blank stretch at the east end
    if (k < 0) glass([14, core * k], [66, core * k], 0.3, 3.45, 0, k); else { glass([14, core], [20.5, core], 0.3, 3.45, 0, k); glass([53, core], [66, core], 0.3, 3.45, 0, k); restaurant(edgeOf(at(20.5, core), at(53, core))); }
    C.push(face([[14, core * k, 3.4], [66, core * k, 3.4], [66, core * k, 10.4], [14, core * k, 10.4]], CONC_D, dir(...o))); // the wall behind the upper floors
    box(C, 14, 66, core * k - 0.1 * k, core * k + 0.06 * k, 0, 0.3, CONC_D);
    for (let s = 14; s <= 66; s += 6.5) box(C, s - 0.45, s + 0.45, (core - 0.3) * k, (core + 0.35) * k, 0, 3.4, CONC);
    C.push(face([[IN, core * k, 0], [14, core * k, 0], [14, core * k, 7], [IN, core * k, 7]], CONC, dir(...o)));
    C.push(face([[66, core * k, 0], [69, core * k, 0], [69, core * k, 10.4], [66, core * k, 10.4]], CONC_D, dir(...o)));
    box(S, 10.4, 11.7, (core - 0.02) * k, (core + 0.04) * k, 5.2, 5.75, DARK);
    // first floor: a concrete band with a chamfered foot, then glass
    const band = (s0, s1, tIn, tOut, lo, hi, foot) => block(C, [[s0, tIn * k, lo - foot], [s1, tIn * k, lo - foot], [s1, (tOut - 1.1) * k, lo - foot], [s0, (tOut - 1.1) * k, lo - foot]], [[s0, tIn * k, hi], [s1, tIn * k, hi], [s1, tOut * k, hi], [s0, tOut * k, hi]], CONC);
    band(17, 64, core, mid, 3.75, 4.35, 0.4);
    glass([17, (mid - 0.35) * k], [64, (mid - 0.35) * k], 4.35, 6.85, 0, k);
    C.push(face([[17, core * k, 4.3], [17, mid * k, 4.3], [17, mid * k, 6.9], [17, core * k, 6.9]], CONC, dir(-1, 0, 0)), face([[64, core * k, 4.3], [64, mid * k, 4.3], [64, mid * k, 6.9], [64, core * k, 6.9]], RUST, dir(1, 0, 0)));
    block(C, [[14, core * k, 3.35], [17, core * k, 3.35], [17, (mid - 1.1) * k, 3.35], [14, core * k + 0.01 * k, 3.35]], [[11.5, core * k, 6.6], [17, core * k, 6.6], [17, mid * k, 6.6], [11.5, mid * k, 6.6]], CONC); // where the lower floor ends, folding up into the upper one
    // second floor: hangs out further; at the east end it closes in a blank concrete box
    band(4.3, 66, core, far, 7.05, 7.75, 0.55);
    glass([11, (far - 0.35) * k], [66, (far - 0.35) * k], 7.75, 10.35, 0, k);
    box(C, 4.3, 11, (core - 0.5) * k, far * k, 7.6, 11.1, CONC_L);
    C.push(face([[66, core * k, 7.7], [66, (far - 0.35) * k, 7.7], [66, (far - 0.35) * k, 10.4], [66, core * k, 10.4]], RUST_L, dir(1, 0, 0)));
    box(C, 4.3, 68.5, (core - 0.5) * k, (far + 0.12) * k, 10.35, 11.1, CONC_L, { top: '#7b7c7d' });
    // red-brown posts between the windows, and pale blinds half down in some
    for (let s = 11.4, i = 0; s < 66; s += 1.62, i++) {
      box(S, s - 0.22, s + 0.22, (far - 0.4) * k, (far + 0.02) * k, 7.75, 10.35, i % 3 ? RUST : RUST_L);
      if ((i * 7) % 5 < 2) box(S, s + 0.3, s + 1.35, (far - 0.36) * k, (far - 0.3) * k, 10.35 - 0.7 - ((i * 13) % 4) * 0.45, 10.3, '#d9d5ca');
      if (s > 17.2 && s < 63.5) { box(S, s - 0.22, s + 0.22, (mid - 0.4) * k, (mid + 0.02) * k, 4.35, 6.85, i % 3 ? RUST_L : RUST); if ((i * 11) % 5 < 2) box(S, s + 0.3, s + 1.35, (mid - 0.36) * k, (mid - 0.3) * k, 6.8 - 0.6 - ((i * 5) % 4) * 0.45, 6.8, '#d9d5ca'); }
    }
    for (let s = 20; s < 64; s += 7) box(S, s - 0.45, s + 0.45, (core + 1.0) * k - 0.12, (core + 1.0) * k + 0.12, 3.28, 3.36, GLOW, { glow: 1 });
    // the balconies at the west end: two concrete trays, each reached by a flight of stairs along the wing
    for (const [lo, hi, up] of [[2.75, 4.05, 4.35], [5.75, 7.1, 7.75]]) {
      const x0 = 69.5, x1 = 77.5, ti = 19 * k, to = 30.6 * k;
      C.push(face([[x0, ti, lo], [x1, ti, lo], [x1, to, lo], [x0, to, lo]], CONC_D, dir(0, 0, -1)), face([[x0, ti, lo + 0.3], [x1, ti, lo + 0.3], [x1, to, lo + 0.3], [x0, to, lo + 0.3]], CONC_D, dir(0, 0, 1)));
      box(C, x1 - 0.3, x1, ti, to, lo, hi, CONC_L); box(C, x0, x1, to - 0.3 * k, to, lo, hi, CONC_L);
      box(C, x0 - 0.02, x0 + 0.28, 27.6 * k, to, lo, hi, CONC_L);
      railing([[x0 + 0.15, 27.7 * k], [x0 + 0.15, to - 0.15 * k], [x0 + 3.2, to - 0.15 * k]], hi - 0.1, RUST_L, [0.35, 0.7]);
      box(S, 73, 74.2, 24 * k - 0.14, 24 * k + 0.14, lo - 0.07, lo + 0.02, GLOW, { glow: 1 });
      // the stairs: a sloping concrete cheek with a handrail, and the steps behind it
      const a = [66, up - 0.75], b = [x0, lo];
      block(C, [[a[0], to - 0.25 * k, a[1]], [b[0], to - 0.25 * k, b[1]], [b[0], to, b[1]], [a[0], to, a[1]]], [[a[0], to - 0.25 * k, up + 0.05], [b[0], to - 0.25 * k, hi], [b[0], to, hi], [a[0], to, up + 0.05]], CONC_L);
      for (const r of [0.35, 0.7]) bar(S, [a[0], to - 0.12 * k, up + r - 0.05], [b[0], to - 0.12 * k, hi + r - 0.1], 0.07, 0.1, RUST_L);
      // the slab the steps lie on, the cheek and rail on the other side, and the landing where the stairs leave the wing
      block(C, [[a[0], 28.3 * k, up - 0.95], [b[0] + 0.4, 28.3 * k, lo], [b[0] + 0.4, to - 0.2 * k, lo], [a[0], to - 0.2 * k, up - 0.95]], [[a[0], 28.3 * k, up - 0.5], [b[0] + 0.4, 28.3 * k, lo + 0.3], [b[0] + 0.4, to - 0.2 * k, lo + 0.3], [a[0], to - 0.2 * k, up - 0.5]], CONC_D);
      block(C, [[a[0], 28.2 * k, a[1] - 0.2], [b[0], 28.2 * k, b[1]], [b[0], 28.4 * k, b[1]], [a[0], 28.4 * k, a[1] - 0.2]], [[a[0], 28.2 * k, up + 0.05], [b[0], 28.2 * k, lo + 0.45], [b[0], 28.4 * k, lo + 0.45], [a[0], 28.4 * k, up + 0.05]], CONC_L); for (const r of [0.45, 0.9]) bar(S, [a[0], 28.3 * k, up + r], [b[0], 28.3 * k, lo + 0.4 + r], 0.07, 0.1, RUST_L);
      if (lo < 3) { box(C, 62.4, 66.04, core * k, to, up - 0.95, up, CONC_D); box(C, 62.4, 66.04, to - 0.25 * k, to, up - 0.95, up + 0.05, CONC_L); box(C, 62.4, 62.62, mid * k, to, up - 0.95, up + 0.05, CONC_L); railing([[62.5, mid * k], [62.5, to - 0.12 * k], [66, to - 0.12 * k]], up, RUST_L, [0.4, 0.75]); box(S, 64, 64.06, (core + 0.5) * k, (core + 1.6) * k, up, up + 2.1, '#2c2f31'); }
      // what carries them: two piers from the ground up through both trays (photo)
      for (const p of PIERS) box(C, p[0], p[1], p[2] * k, p[3] * k, lo < 3 ? 0 : 3.05, lo + 0.02, CONC_D);
      for (let q = 0; q < 8; q++) { const f = q / 8, y = up - 0.15 - (up - 0.15 - lo - 0.3) * f; box(C, a[0] + 3.5 * f, a[0] + 3.5 * (f + 0.14), 28.4 * k, to - 0.25 * k, y - 0.32, y, CONC_D); }
      // the way in from the balcony: a dark glazed front between concrete walls
      glass([69.4, 19.2 * k], [69.4, 26 * k], lo + 0.3, lo + 2.9, 1, 0);
    }
    C.push(face([[69, 19 * k, 0], [69, 26 * k, 0], [69, 26 * k, RIM], [69, 19 * k, RIM]], CONC_D, dir(1, 0, 0)));
  }

  // ================= the ground in front: stacked concrete blocks on the Mekelweg lawn, low walls on the south lawn
  const low = [];
  const stone = (s0, s1, t0, t1, a, b, hex = CONC) => { box(C, s0, s1, t0, t1, a, b, hex); if (a < 0.6) low.push([s0, s1, t0, t1, b]); };
  stone(118.4, 121.0, 11.5, 18.5, 0, 1.5); stone(121.0, 122.2, 13.5, 17.6, 0, 0.55, CONC_D); stone(118.6, 121.6, 18.5, 22.4, 0, 0.8);
  box(C, 118.0, 121.4, 17.4, 21.4, 1.5, 2.1, CONC_L); box(C, 119.0, 120.8, 19.0, 21.0, 0.8, 1.5, CONC_D);
  box(C, 118.8, 120.6, 18.4, 20.4, 2.1, 2.7, CONC); box(C, 117.8, 121.0, 18.8, 22.8, 2.7, 3.3, CONC_L);
  stone(43.5, 56.5, 34.2, 34.55, 0, 0.95); stone(61.5, 75.5, 34.2, 34.55, 0, 0.95);

  const concMat = solidMaterial({ concrete: true });
  const glassMat = gridMaterial({ cell: [1.5, 2.9], glass: [0.94, 0.94], frameHex: '#34383a', glassHex: '#39434a', lit: 0.45 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(C), concMat), new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat), clearGlass(null, 0, 0, { list: GL }), ...M);

  // collision. The core stands on the ground; what hangs over it has mh (its height above the ground), so you, the
  // students and the ducks can pass underneath.
  const ring = pts => ccw(pts.map(p => at(...p))), rect = (s0, s1, t0, t1) => ring([[s0, t0], [s1, t0], [s1, t1], [s0, t1]]);
  const over = (id, r, lo, hi) => ({ id, rings: [r], base: y0 + lo, minY: y0 + lo, mh: lo, top: y0 + hi, h: hi - lo });
  const front = at(110.2, 0); delete building.passages; // the mapped paths run in under the hall and on through its glass front: what hangs over them has mh
  return {
    object: group,
    rings: [ring([[IN, -26], [IN, 26], [69, 26], [69, 19], [76, 19], [76, 12], [68.4, 12], [68.4, -12], [76, -12], [76, -19], [69, -19], [69, -26]])],
    spots: { front: { x: front[0], z: front[1], nx: A[0], nz: A[1] }, under: at(81, 9) },
    solids: [
      over('aula-bowl', ring([...line, [76, 12], [76, -12]]), 3.8, 14), over('aula-halls', rect(0, IN, -26, 26), 3.3, 10.5),
      ...[-1, 1].flatMap(k => [
        over(`aula-wing${k}`, rect(4.3, 69, 26 * k, 30.3 * k), 3.3, 11.1), over(`aula-balcony${k}`, rect(69, 77.5, 19 * k, 30.6 * k), 2.7, 7.1),
        { id: `aula-doorframe${k}`, rings: [rect(IN - 1.6, IN, 1.45 * k, 1.95 * k)], base: y0, top: y0 + 4.5, h: 4.5 }, ...PIERS.map((p, i) => ({ id: `aula-pier${k}${i}`, rings: [rect(p[0], p[1], p[2] * k, p[3] * k)], base: y0, top: y0 + 2.75, h: 2.75 })), { id: `aula-leg${k}`, rings: [rect(98.4, 101.4, 7 * k - 1.5, 7 * k + 1.5)], base: y0, top: y0 + 6, h: 6 },
        { id: `aula-end${k}`, rings: [rect(IN - 1.7, IN, 26 * k, 25.4 * k)], base: y0, top: y0 + 9, h: 9 },
      ]),
      ...[-17.6, -9.4, 9.4, 17.6].map(t => ({ id: `aula-prop${t}`, rings: [rect(IN - 2.3, IN - 0.9, t - 0.3, t + 0.3)], base: y0, top: y0 + 6, h: 6 })),
      ...low.map(([s0, s1, t0, t1, h], i) => ({ id: `aula-stone${i}`, rings: [rect(s0, s1, t0, t1)], base: y0, top: y0 + h, h, platform: true })),
    ],
  };
}
