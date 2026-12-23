// X, TU Delft's sports and culture centre (Mekelweg 8-10; rebuilt 2016-18 by Kraaijvanger Architects).
//
// From the architects' own photographs of the building (kraaijvanger.nl, "X is the Playground of TU Delft"), looked at
// for reference, and the OpenStreetMap footprint. Everything on this plot lies square to one axis, so it is drawn in
// its own frame: w runs from the forecourt into the building (west), v along the front (south), y up.
//   Front   a white rendered plinth; on it a row of big square windows in deep black frames; a black glazed portal; a
//           giant X of two crossed strips of lime tape, one of them turning to clear film at its end
//   Inside  "the Playground", the main corridor: 60 m from the forecourt to the outdoor courts, open day and night. A
//           floor of big concrete slabs, charcoal walls below and white above, black-framed windows into the rooms, a
//           gallery with mesh railings and yellow reveals, skylights between black beams and white baffles, tube lamps;
//           the host's desk built like a vaulting box in front of glowing yellow shelves full of balls; a towel shop;
//           a glass cabin with a round timber pod; a table-tennis table
//   Around  the old sports halls: pale brick and panels with high strips of glass; the Culture building next door in
//           red-brown boards with small square white windows
// The corridor is a real gap between the two halves of the footprint, so nothing invisible stands in it.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, gridMaterial, tris, NOGRID, withUV } from './kit.js';
import { U } from '../look.js';
import { Wire } from '../mesh.js';
import { label } from '../label.js';
import { edgeOf, placer, front as glassFront, room, table, shelf, pendant, planter, lit } from './detail.js';
import { clearGlass, stick } from './kit.js';

const WHITE = '#efeeea', BLACK = '#1d1e20', LIME = '#dbe34a', CHAR = '#3c3e42', YELLOW = '#e2dd2c', CONC = '#b3b0a9', WOOD = '#a5673a', PLY = '#d2ad78';
export const PLOT = { o: [147.6, 355.5], w: [-0.9175, 0.3977], v: [0.3977, 0.9175] };
export const at = (w, v) => [PLOT.o[0] + PLOT.w[0] * w + PLOT.v[0] * v, PLOT.o[1] + PLOT.w[1] * w + PLOT.v[1] * v];
export const local = (x, z) => [(x - PLOT.o[0]) * PLOT.w[0] + (z - PLOT.o[1]) * PLOT.w[1], (x - PLOT.o[0]) * PLOT.v[0] + (z - PLOT.o[1]) * PLOT.v[1]];
// the corridor: from the front (w 0) to the back (w 59.5), 9 m wide
export const HALL = { w0: 0, w1: 59.5, v0: 46.2, v1: 55.2, top: 8.7 };
const yawOf = (dw, dv) => { const x = PLOT.w[0] * dw + PLOT.v[0] * dv, z = PLOT.w[1] * dw + PLOT.v[1] * dv; return Math.atan2(x, z); }; // turns +z toward a direction of the plot
const TURN = Math.atan2(-PLOT.w[1], PLOT.w[0]); // turns +x onto the w axis (then +z lies along -v)

const NORTH = [[0, 0], [0, 46.2], [59.5, 46.2], [59.5, 33.3], [87.9, 33.2], [88, 21.4], [88, 16], [113.2, 15.9], [113.2, -9.1], [90.3, -8.9], [90.3, -8.2], [87.9, -8.1], [88, -11.3], [59.2, -11.3], [59.2, -9.3], [51.8, -9.3], [51.8, -31.7], [16.6, -31.5], [16.7, -8.9], [32.5, -9], [32.5, -0.2]];
const SOUTH = [[0, 55.2], [0, 96.7], [-4.8, 100], [-4.9, 103.6], [0, 102.4], [0, 129.6], [40, 129.4], [39.9, 58.3], [56.3, 58.2], [56.3, 55.4], [59.5, 55.2]];
const DESK = [6.2, 13.4, 3.2], SHOP = [9.5, 14, 2.6]; // alcoves off the corridor: from w, to w, how deep

export default function x({ building, solidMat }) {
  const y0 = building.base, S = [], G = [], BIG = [], I = [], wire = new Wire(), group = new THREE.Group(), solids = [];
  const ring = pts => ccw(pts.map(p => at(...p))), rect = (w0, w1, v0, v1) => ring([[w0, v0], [w1, v0], [w1, v1], [w0, v1]]);
  // an upright box in the plot's frame
  const box = (L, w0, w1, v0, v1, a, b, hex, glow = 0) => { const [x, z] = at((w0 + w1) / 2, (v0 + v1) / 2); L.push(std(new THREE.BoxGeometry(Math.abs(w1 - w0), b - a, Math.abs(v1 - v0)).rotateY(TURN).translate(x, y0 + (a + b) / 2, z), hex, glow)); };
  const flat = (L, pts, hex, up, glow = 0) => { // a flat convex face through points [w, v, y], turned toward `up` [dw, dv, dy]
    const p = pts.map(([w, v, y]) => { const [x, z] = at(w, v); return new THREE.Vector3(x, y0 + y, z); }), out = new THREE.Vector3(PLOT.w[0] * up[0] + PLOT.v[0] * up[1], up[2], PLOT.w[1] * up[0] + PLOT.v[1] * up[1]).normalize(), P = [], N = [], UV = [];
    for (let i = 1; i < p.length - 1; i++) for (const q of [p[0], p[i], p[i + 1]]) { P.push(q.x, q.y, q.z); N.push(out.x, out.y, out.z); UV.push(NOGRID, NOGRID); }
    L.push(tris(P, N, UV, hex, glow));
  };
  const cyl = (L, w, v, r0, r1, a, b, hex, seg = 12, glow = 0) => { const [x, z] = at(w, v); L.push(std(new THREE.CylinderGeometry(r1, r0, b - a, seg).translate(x, y0 + (a + b) / 2, z), hex, glow)); };
  const ball = (L, w, v, y, r, hex, seg = 9) => { const [x, z] = at(w, v); L.push(std(new THREE.SphereGeometry(r, seg, 7).translate(x, y0 + y, z), hex)); };
  const pane = (L, a, b, lo, hi, out, hex, cw, ch) => { // a stretch of glass wall with uv in cells of the room shader
    const [p, q] = [at(...a), at(...b)], L0 = Math.hypot(q[0] - p[0], q[1] - p[1]), n = [PLOT.w[0] * out[0] + PLOT.v[0] * out[1], 0, PLOT.w[1] * out[0] + PLOT.v[1] * out[1]], P = [], N = [], UV = [];
    for (const [m, y, u] of [[p, lo, 0], [q, lo, L0], [q, hi, L0], [p, lo, 0], [q, hi, L0], [p, hi, 0]]) { P.push(m[0], y0 + y, m[1]); N.push(...n); UV.push(u / L0 * cw, (y - lo) / (hi - lo) * ch); }
    L.push(tris(P, N, UV, hex));
  };
  const solidBox = (id, w0, w1, v0, v1, h, extra = {}) => solids.push({ id: `x-${id}`, rings: [rect(w0, w1, v0, v1)], base: y0, top: y0 + h, h, ...extra });

  // ================= outside: the new front (w 0, v 26 to 96.7) and its back
  const H = 9.4, BASE = 3.7, PORT = [46.2, 55.2];
  const gridOpt = { cell: [3.6, 1.35], margin: 0.8 };
  // the black band: a deep frame round every window. from..to along an edge; `side`: the point on the edge at t, and out
  const frames = (from, to, P, out, n) => {
    const L = to - from, bay = L / n, edge = (t, o) => [P(t)[0] + out[0] * o, P(t)[1] + out[1] * o], D = 0.42;
    const bar = (t0, t1, a, b, o0, o1, hex) => { const p = edge(t0, o0), q = edge(t1, o1); box(S, Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1]), a, b, hex); };
    bar(from, to, BASE, BASE + 0.55, -0.1, D, BLACK); bar(from, to, H - 0.55, H, -0.1, D, BLACK);
    for (let i = 0; i <= n; i++) { const t = from + i * bay, k = i === 0 || i === n ? 0.32 : 0.5; bar(Math.max(from, t - k), Math.min(to, t + k), BASE + 0.55, H - 0.55, -0.1, D, BLACK); if (i && i < n) bar(t - 0.02, t + 0.02, BASE, H, D, D + 0.012, '#0f1011'); }
    for (let i = 0; i < n; i++) {
      const a = from + i * bay + (i ? 0.5 : 0.32), b = from + (i + 1) * bay - (i === n - 1 ? 0.32 : 0.5), lo = BASE + 0.55, hi = H - 0.55, split = hi - 1.15;
      pane(BIG, edge(a, 0.04), edge(b, 0.04), lo, split, out, '#2a3238', 1, 1);
      bar(a, b, split, hi, -0.05, 0.06, '#c3ccd0'); bar(a, b, split - 0.05, split + 0.05, 0, 0.12, '#d9dddd');                         // the pale screen in the top of each window
      for (const [c, d] of [[a, a + 0.07], [b - 0.07, b]]) bar(c, d, lo, hi, 0, 0.16, WHITE);                                         // pale reveals
      if (i % 3 !== 1) { const m = a + (b - a) * (i % 2 ? 0.34 : 0.66); bar(m - 0.04, m + 0.04, lo, split, 0, 0.1, '#e3e6e5'); }
    }
  };
  const base = (from, to, P, out, holes = []) => { // the white plinth with its few dark openings
    let t = from; const slab = (a, b, lo, hi, hex, o = 0) => { const p = [P(a)[0] + out[0] * (o - 0.25), P(a)[1] + out[1] * (o - 0.25)], q = [P(b)[0] + out[0] * o, P(b)[1] + out[1] * o]; box(S, Math.min(p[0], q[0]), Math.max(p[0], q[0]), Math.min(p[1], q[1]), Math.max(p[1], q[1]), lo, hi, hex); };
    for (const [a, b, h, open] of [...holes, [to, to, 0]]) {
      if (a > t) slab(t, a, 0, BASE, WHITE); if (b > a && open) slab(a, b, h, BASE, WHITE); else if (b > a) { slab(a, b, h, BASE, WHITE); slab(a, b, 0, h, BLACK, -0.18); const e = k => [P(k)[0] + out[0] * -0.16, P(k)[1] + out[1] * -0.16]; pane(BIG, e(a + 0.12), e(b - 0.12), 0.1, h - 0.1, out, '#232a2f', 1, 1); slab((a + b) / 2 - 0.04, (a + b) / 2 + 0.04, 0, h, BLACK, -0.12); }
      t = Math.max(t, b);
    }
    { let c = from; for (const [a, b, , open] of [...holes, [to, to, 0]]) if (open || a === to) { if (a > c) slab(c, a, 0, 0.12, '#8d8c88', 0.02); c = b; } }
  };
  const front = t => [0, t], F = [-1, 0];
  base(26, PORT[0], front, F, [[36, 40.6, 2.7]]); base(PORT[1], 96.7, front, F, [[72.4, 77.4, 2.7]]);
  frames(28, PORT[0], front, F, 4); frames(PORT[1], 96.7, front, F, 9);
  box(S, 0.02, 0.4, 26, 28.05, 0, H + 0.02, WHITE);                                                                                     // the white pier at the north end
  // the back, toward the courts: the same plinth and frames, shorter
  const B1 = t => [59.5, t], B2 = t => [39.9, t], B = [1, 0];
  base(33.4, PORT[0], B1, B); frames(33.4, PORT[0], B1, B, 3); base(58.4, 96.7, B2, B, [[62, 66, 2.8, 1], [67, 71, 2.8, 1], [72, 76, 2.8, 1], [79.4, 82.6, 2.6]]); frames(58.4, 96.7, B2, B, 8);
  box(S, 56.3, 59.45, 55.15, 55.45, 0, H, WHITE); box(S, 56.05, 56.35, 55.2, 58.3, 0, H, WHITE); box(S, 39.9, 56.35, 58.0, 58.3, 0, H, WHITE); // the step beside the exit
  // roofs of the new block, open above the corridor's skylights
  const SK = [48.1, 53.3], roof = '#7c7f82';
  for (const r of [[[0, 26], [0, SK[0]], [59.5, SK[0]], [59.5, 26]], [[0, SK[1]], [0, 96.7], [39.9, 96.7], [39.9, 58.3], [56.3, 58.2], [56.3, 55.4], [59.5, 55.3], [59.5, SK[1]]], [[0, SK[0]], [0, SK[1]], [2.6, SK[1]], [2.6, SK[0]]], [[57, SK[0]], [57, SK[1]], [59.5, SK[1]], [59.5, SK[0]]]]) S.push(cap([ring(r)], y0 + H - 0.05, roof), cap([ring(r)], y0 + H - 0.42, '#e8e8e5', true));
  for (const [a, b] of [[[0, 26], [0, 96.7]], [[59.5, 33.3], [59.5, 55.4]], [[39.9, 58.3], [39.9, 96.7]]]) box(S, a[0] - 0.12, b[0] + 0.12, a[1], b[1], H - 0.1, H + 0.35, BLACK);
  for (const [w, v, l, d, h] of [[12, 34, 5, 3, 1.6], [30, 66, 6, 3.4, 1.9], [24, 84, 4, 3, 1.4], [47, 38, 5, 3, 1.5]]) box(S, w - l / 2, w + l / 2, v - d / 2, v + d / 2, H - 0.05, H + h, '#a9adb0');

  // the portal: black frame, glass above, sliding doors standing open below, 4.8 m of free width
  const portal = (w, out) => {
    const f = (v0, v1, a, b, hex = BLACK, d = 0.28) => box(S, w - d, w + d + 0.0, v0, v1, a, b, hex);
    f(PORT[0], PORT[0] + 0.3, 0, H); f(PORT[1] - 0.3, PORT[1], 0, H); f(PORT[0], PORT[1], H - 0.6, H); f(PORT[0], PORT[1], 3.3, 3.85); f(PORT[0], PORT[1], 6.1, 6.2, BLACK, 0.08);
    for (const v of [48.45, 50.7, 52.95]) f(v - 0.05, v + 0.05, 3.85, H - 0.6, BLACK, 0.08);
    for (const v of [48.3, 53.1]) f(v - 0.06, v + 0.06, 0, 3.3);
    for (const [a, b] of [[PORT[0] + 0.3, 48.24], [53.16, PORT[1] - 0.3]]) { f(a, b, 0, 0.16); f(a, b, 2.45, 2.52, BLACK, 0.06); }
    for (const s of [-1, 1]) solidBox(`leaf${w}${s}`, w - 0.25, w + 0.25, ...(s < 0 ? [PORT[0], 48.36] : [53.04, PORT[1]]), H);
    solidBox(`lintel${w}`, w - 0.3, w + 0.3, 48.36, 53.04, 0, { base: y0 + 3.3, minY: y0 + 3.3, mh: 3.3, top: y0 + H, h: H - 3.3 });
    void out;
  };
  portal(0, F); portal(59.5, B);
  // the X: two strips of tape crossing left of the door. Uneven ends, slightly rumpled, one end turning to clear film
  const tape = (vc, yc, len, wide, tilt, hex, off, clear = 0) => {
    const n = 14, pt = (t, s) => { const u = (t - 0.5) * len, k = s * wide / 2 * (1 + 0.05 * Math.sin(t * 9 + s)), r = 0.02 * Math.sin(t * 23 + s * 2); return [-0.52 - off - r - 0.03 * Math.sin(t * 7), vc + Math.sin(tilt) * u + Math.cos(tilt) * k, yc + Math.cos(tilt) * u - Math.sin(tilt) * k]; };
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n, c = new THREE.Color(hex); if (clear && b > 1 - clear) c.lerp(new THREE.Color('#e9eeea'), 0.85); else c.multiplyScalar(0.985 + 0.015 * Math.sin(i * 2.7)); const q = [pt(a, -1), pt(b, -1), pt(b, 1), pt(a, 1)]; flat(S, q, '#' + c.getHexString(), [-1, 0, 0.02 * Math.sin(i * 3)]); flat(S, [...q].reverse(), '#' + c.getHexString(), [1, 0, 0]); }
  };
  tape(64.4, 5.35, 7.6, 1.45, -0.74, LIME, 0.02); tape(64.4, 5.35, 7.6, 1.45, Math.PI + 0.74, '#e6eb7c', 0.09, 0.3);
  const sign = (text, h, w, v, y, dw, dv, o = {}) => { const m = label(text, h, o), [x, z] = at(w, v); m.position.set(x, y0 + y, z); m.rotation.y = yawOf(dw, dv); group.add(m); return m; };
  sign('X TU Delft', 0.55, -0.33, 50.7, 3.57, -1, 0, { glow: 0.8 }); sign('X TU Delft', 0.55, 59.83, 50.7, 3.57, 1, 0, { glow: 0.8 });

  // ================= the older halls behind and beside
  const hall = (pts, h, hex, strip, o = {}) => {
    const r = ring(pts); G.push(walls(r, y0, y0 + h, hex, { gridY: y0 + h - strip - 1.35, ...gridOpt, cell: [3.6, 1.35], margin: 1.2, blank: o.blank ?? 9 })); S.push(cap([r], y0 + h, '#85888b'), ...band(r, y0 + h - 0.35, y0 + h + 0.35, 0.1, o.trim || '#d5d3cc'), ...band(r, y0, y0 + 0.5, 0.05, '#77746e'));
  };
  hall([[0, 0], [0, 26], [59.35, 26], [59.35, -9.3], [51.8, -9.3], [32.5, -9], [32.5, -0.2]], 7.2, '#b9b2a4', 0.6);
  hall([[16.7, -8.9], [16.6, -31.5], [51.8, -31.7], [51.8, -8.9]], 9.6, '#c4c2ba', 0.7);
  hall([[59.35, 26], [59.5, 33.3], [87.9, 33.2], [88, 21.4], [88, -11.3], [59.2, -11.3]], 8.6, '#b9b2a4', 0.7);
  hall([[88, 16], [113.2, 15.9], [113.2, -9.1], [88, -8.9]], 9.8, '#c9c7c0', 0.8);
  // the big sports hall at the south end: pale panels over timber-coloured boards, tall slots of glass high in the wall
  {
    const pts = [[0, 96.7], [-4.8, 100], [-4.9, 103.6], [0, 102.4], [0, 129.6], [40, 129.4], [39.9, 96.7]], r = ring(pts), h = 11.4;
    S.push(walls(r, y0, y0 + 2.9, '#c8a877', { grid: false }), walls(r, y0 + 2.9, y0 + h, '#e4e3de', { grid: false }), cap([r], y0 + h, '#8b8e91'), ...band(r, y0 + h - 0.3, y0 + h + 0.4, 0.12, BLACK), ...band(r, y0 + 2.8, y0 + 3.0, 0.06, '#8d8b85'));
    const slot = (w0, w1, v0, v1) => { box(S, w0, w1, v0, v1, 6.2, 10.2, '#27313a'); }, joint = (w0, w1, v0, v1) => box(S, w0, w1, v0, v1, 3, h - 0.3, '#cbcac5');
    for (let v = 105.5; v < 128; v += 3.2) { slot(-0.06, 0.04, v - 0.35, v + 0.35); joint(-0.03, 0.02, v + 1.58, v + 1.62); slot(39.92, 40.05, v - 0.35, v + 0.35); }
    for (let w = 4; w < 38; w += 3.2) { slot(w - 0.35, w + 0.35, 129.4, 129.62); joint(w + 1.58, w + 1.62, 129.4, 129.58); }
    for (const v of [100.5, 126.5]) box(S, 39.9, 40.04, v - 1, v + 1, 0, 2.3, '#eceae5');
  }

  // ================= inside: the Playground
  const V0 = PORT[0], V1 = PORT[1], T = HALL.top, wall0 = V0 - 0.02, wall1 = V1 + 0.02;
  // the floor: slabs of 1.2 x 2.4 m with open joints; a darker strip along the walls
  flat(I, [[0.3, V0, 0.03], [59.2, V0, 0.03], [59.2, V1, 0.03], [0.3, V1, 0.03]], CONC, [0, 0, 1]);
  for (let v = V0 + 1.5, k = 0; v < V1 - 0.2; v += 1.2, k++) {
    flat(I, [[0.3, v - 0.006, 0.034], [59.2, v - 0.006, 0.034], [59.2, v + 0.006, 0.034], [0.3, v + 0.006, 0.034]], '#8c8982', [0, 0, 1]);
    for (let w = 1.4 + (k % 2) * 1.2; w < 59; w += 2.4) { flat(I, [[w - 0.006, v, 0.034], [w + 0.006, v, 0.034], [w + 0.006, Math.min(V1, v + 1.2), 0.034], [w - 0.006, Math.min(V1, v + 1.2), 0.034]], '#8c8982', [0, 0, 1]); if ((w * 7 + k * 13) % 5 < 1.3) flat(I, [[w + 0.02, v + 0.02, 0.033], [w + 2.38, v + 0.02, 0.033], [w + 2.38, Math.min(V1, v + 1.18), 0.033], [w + 0.02, Math.min(V1, v + 1.18), 0.033]], (w | 0) % 2 ? '#aaa79f' : '#bbb8b1', [0, 0, 1]); }
  }
  // walls: s = 1 the south side (the host's), s = -1 the north side (the gallery's). Openings [w0, w1, height]
  const side = (s, holes) => {
    const v = s > 0 ? wall1 : wall0, out = [0, -s, 0], q = (a, b, lo, hi, hex) => flat(I, [[a, v, lo], [b, v, lo], [b, v, hi], [a, v, hi]], hex, out);
    let t = 0.28; for (const [a, b, h] of [...holes, [59.22, 59.22, 0]]) { if (a > t) q(t, a, 0, 3.9, CHAR); if (b > a) q(a, b, h, 3.9, CHAR); t = b; }
    q(0.28, 59.22, 3.9, T, '#f0efec'); box(I, 0.28, 59.22, v - (s > 0 ? 0.03 : 0), v + (s > 0 ? 0 : 0.03), 0, 0.14, '#232427');
  };
  side(1, [[DESK[0], DESK[1], 3.3]]); side(-1, [[SHOP[0], SHOP[1], 2.9]]);
  // ceiling: white baffles either side of the skylights, black beams across
  for (const [a, b] of [[V0, SK[0]], [SK[1], V1]]) { flat(I, [[0.28, a, T + 0.28], [59.22, a, T + 0.28], [59.22, b, T + 0.28], [0.28, b, T + 0.28]], '#cfcfcc', [0, 0, -1]); for (let w = 0.7; w < 59; w += 0.62) box(I, w - 0.03, w + 0.03, a + 0.05, b - 0.05, T - 0.12, T + 0.26, '#f3f3f1'); }
  for (let w = 2.6; w < 57.1; w += 5.44) box(I, w - 0.14, w + 0.14, V0, V1, T - 0.5, T + 0.5, '#2a2c2f');
  for (const v of SK) box(I, 2.6, 57, v - 0.07, v + 0.07, T - 0.1, H + 0.5, '#26282b');
  for (let w = 3.7; w < 57; w += 1.088) box(I, w - 0.03, w + 0.03, SK[0], SK[1], H + 0.32, H + 0.42, '#303337'); box(I, 2.6, 57, 50.65, 50.75, H + 0.3, H + 0.44, '#303337');
  { // the skylight glass: a faint film, letting the sun through (layer 1 casts no shadow)
    const g = []; flat(g, [[2.6, SK[0], H + 0.44], [57, SK[0], H + 0.44], [57, SK[1], H + 0.44], [2.6, SK[1], H + 0.44]], '#cfe2ee', [0, 0, 1]);
    const m = new THREE.Mesh(merge(g), new THREE.MeshBasicMaterial({ color: '#cfe2ee', transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide })); m.layers.set(1); m.renderOrder = 2; group.add(m);
  }
  for (let w = 5.3; w < 57; w += 5.44) { box(I, w - 0.04, w + 0.04, V0 + 1.1, V1 - 1.1, T - 0.62, T - 0.55, '#fffdf4', 1.1); for (const v of [V0 + 1.6, V1 - 1.6]) box(I, w - 0.01, w + 0.01, v - 0.01, v + 0.01, T - 0.55, T + 0.2, '#2a2c2f'); } // tube lamps
  box(I, 0.6, 59, V1 - 0.55, V1 - 0.35, T - 0.75, T - 0.55, '#c9cbcb'); box(I, 0.6, 59, V1 - 0.95, V1 - 0.85, T - 0.62, T - 0.52, '#b9bcbd');                   // a duct and a cable tray

  // windows into the rooms upstairs: black frames standing out of the white wall, a yellow lining, a lit room behind
  const opening = (s, a, b, lo, hi, lining) => {
    const v = s > 0 ? wall1 : wall0, d = k => v - s * k, fr = (w0, w1, y, z) => box(I, w0, w1, d(0.24), d(-0.05), y, z, BLACK);
    fr(a - 0.16, b + 0.16, lo - 0.16, lo); fr(a - 0.16, b + 0.16, hi, hi + 0.16); fr(a - 0.16, a, lo, hi); fr(b, b + 0.16, lo, hi); for (let k = 1, n = Math.round((b - a) / 1.7); k < n; k++) { const w = a + (b - a) * k / n; box(I, w - 0.05, w + 0.05, d(0.12), d(-0.02), lo, hi, BLACK); }
    if (lining) { box(I, a, a + 0.05, d(0.22), d(0), lo, hi, YELLOW); box(I, b - 0.05, b, d(0.22), d(0), lo, hi, YELLOW); box(I, a, b, d(0.22), d(0), lo, lo + 0.05, YELLOW); }
    pane(BIG, [a, d(0.02)], [b, d(0.02)], lo, hi, [0, -s], '#4a5358', Math.max(1, Math.round((b - a) / 3)), 1);
  };
  for (const [a, b] of [[3.2, 8.4], [11, 14.6], [18, 23.2], [27, 32.2], [36, 39.6], [43, 48.2], [51.5, 56]]) opening(1, a, b, 4.9, 7.4, false);
  for (const [a, b] of [[4, 9.2], [12.5, 17.7], [21, 26.2], [29.5, 34.7], [38, 43.2], [46.5, 51.7]]) opening(-1, a, b, 4.5, 7.3, true);
  // the gallery along the north wall: a charcoal fascia, a white soffit with spots, mesh railings
  const GV = V0 + 1.9; box(I, 0.6, 58.9, V0, GV, 3.55, 3.95, '#4a4c50'); flat(I, [[0.6, V0, 3.54], [58.9, V0, 3.54], [58.9, GV, 3.54], [0.6, GV, 3.54]], '#e9e9e6', [0, 0, -1]);
  for (let w = 3; w < 58; w += 3.6) cyl(I, w, V0 + 0.95, 0.07, 0.07, 3.5, 3.54, '#fff6df', 10, 1.2);
  for (let w = 0.8; w < 58.8; w += 2.42) { box(I, w - 0.025, w + 0.025, GV - 0.07, GV - 0.02, 3.95, 5.02, BLACK); const e = Math.min(58.8, w + 2.42); box(I, w, e, GV - 0.08, GV - 0.01, 4.98, 5.04, BLACK); box(I, w, e, GV - 0.06, GV - 0.03, 4.06, 4.1, BLACK); wire.wall(at(w, GV - 0.045), at(e, GV - 0.045), y0 + 4.08, y0 + 5.0, '#1f2123', 0.075, 0.007, true); }
  // the host's alcove: yellow shelves full of balls, and the desk built like a vaulting box
  {
    const [a, b, d] = DESK, back = wall1 + d; flat(I, [[a, wall1, 0.03], [b, wall1, 0.03], [b, back, 0.03], [a, back, 0.03]], '#5d5f63', [0, 0, 1]); flat(I, [[a, wall1, 3.3], [b, wall1, 3.3], [b, back, 3.3], [a, back, 3.3]], '#d9d9d6', [0, 0, -1]);
    for (const w of [a, b]) flat(I, [[w, wall1, 0], [w, back, 0], [w, back, 3.3], [w, wall1, 3.3]], w === a ? '#2f3134' : '#8b6a42', [w === a ? 1 : -1, 0, 0]);
    flat(I, [[a, back, 0], [b, back, 0], [b, back, 3.3], [a, back, 3.3]], '#c9c21f', [0, -1, 0], 0.25);
    const cols = 11, rows = 6, cw = (b - a - 0.3) / cols, rh = 0.48; for (let i = 0; i <= cols; i++) box(I, a + 0.15 + i * cw - 0.02, a + 0.15 + i * cw + 0.02, back - 0.42, back, 0.2, 0.2 + rows * rh, YELLOW, 0.18); for (let j = 0; j <= rows; j++) box(I, a + 0.15, b - 0.15, back - 0.42, back, 0.18 + j * rh, 0.22 + j * rh, YELLOW, 0.18);
    const gear = ['#d8622b', '#efece2', '#3f7fc0', '#c63d33', '#f3e04a', '#6b8f3c', '#7a4a2a']; for (let i = 0; i < cols; i++) for (let j = 1; j < rows; j++) { const k = (i * 7 + j * 11) % 9; if (k < 6) ball(I, a + 0.15 + (i + 0.5) * cw, back - 0.22, 0.22 + j * rh + 0.13, 0.115 + (k % 3) * 0.012, gear[k], 8); else if (k === 6) box(I, a + 0.2 + i * cw, a + 0.1 + (i + 1) * cw, back - 0.34, back - 0.06, 0.22 + j * rh, 0.38 + j * rh, '#dfe6e6'); }
    // the desk: five planks, narrowing upward, a leather top, plants on it
    const D = [a + 1.4, a + 4.6], dv = [wall1 - 0.35, wall1 + 0.55]; for (let k = 0; k < 5; k++) { const i = k * 0.055, y = 0.06 + k * 0.205; box(I, D[0] + i, D[1] - i, dv[0] + i, dv[1] - i * 0.4, y, y + 0.192, k % 2 ? '#9c5f34' : WOOD); for (const e of [0, 1]) box(I, e ? D[1] - i - 0.55 : D[0] + i + 0.35, e ? D[1] - i - 0.35 : D[0] + i + 0.55, dv[0] + i - 0.004, dv[0] + i + 0.01, y + 0.07, y + 0.12, '#4a2c1a'); }
    box(I, D[0] + 0.18, D[1] - 0.18, dv[0] + 0.16, dv[1], 1.08, 1.16, '#8a4b2a'); box(I, D[0] + 0.7, D[0] + 1.25, dv[0] + 0.55, dv[0] + 0.6, 1.18, 1.5, '#17181a'); box(I, D[1] - 1.0, D[1] - 0.7, dv[0] + 0.3, dv[0] + 0.5, 1.16, 1.2, '#e8e6e0');
    for (const w of [D[0] + 0.35, D[1] - 0.35]) { cyl(I, w, dv[0] + 0.32, 0.07, 0.09, 1.16, 1.3, '#efece6', 9); for (let k = 0; k < 6; k++) ball(I, w + Math.cos(k) * 0.07, dv[0] + 0.32 + Math.sin(k * 2.1) * 0.07, 1.37 + (k % 3) * 0.04, 0.06, k % 2 ? '#4f8a3c' : '#6ba34c', 6); }
    solidBox('desk', D[0], D[1], dv[0], dv[1], 1.16); solidBox('shelf', a, b, back - 0.45, back + 0.1, 3.3);
    sign('ASK YOUR HOST', 0.34, (a + b) / 2, wall1 - 0.03, 3.62, 0, -1, { color: '#e6e234', glow: 0.5 });
  }
  { // the towel and racket shop across the hall
    const [a, b, d] = SHOP, back = wall0 - d; flat(I, [[a, wall0, 0.03], [b, wall0, 0.03], [b, back, 0.03], [a, back, 0.03]], '#77797c', [0, 0, 1]); flat(I, [[a, wall0, 2.9], [b, wall0, 2.9], [b, back, 2.9], [a, back, 2.9]], '#cfcfcc', [0, 0, -1]);
    for (const w of [a, b]) flat(I, [[w, wall0, 0], [w, back, 0], [w, back, 2.9], [w, wall0, 2.9]], '#6c6e72', [w === a ? 1 : -1, 0, 0]); flat(I, [[a, back, 0], [b, back, 0], [b, back, 2.9], [a, back, 2.9]], '#8d8f92', [0, 1, 0]);
    box(I, a + 0.3, b - 0.3, back + 0.05, back + 0.75, 0.03, 0.8, PLY); for (let k = 0; k < 9; k++) box(I, a + 0.45 + k * 0.42, a + 0.78 + k * 0.42, back + 0.15, back + 0.6, 0.8, 0.88 + (k % 3) * 0.08, ['#f2f0ea', '#e8a7a0', '#cfdde6', '#e2dd7c'][k % 4]);
    for (let k = 0; k < 5; k++) { const w = a + 0.8 + k * 0.7; box(I, w - 0.02, w + 0.02, back + 0.04, back + 0.08, 1.2, 1.75, k % 2 ? '#e2dd2c' : '#232427'); const [x, z] = at(w, back + 0.07); I.push(std(new THREE.TorusGeometry(0.13, 0.016, 5, 16).scale(1, 1.25, 1).rotateY(yawOf(0, 1)).translate(x, y0 + 1.92, z), ['#c63d33', '#2f6fc0', '#e2dd2c'][k % 3])); }
    solidBox('shop', a, b, back - 0.05, back + 0.8, 0.95); box(I, (a + b) / 2 - 1.1, (a + b) / 2 + 1.1, back + 0.02, back + 0.05, 2.3, 2.36, '#fff6df', 1);
  }
  // posters and screens on the charcoal walls, doors to the halls, a radiator
  for (const [s, w, W, hh, y, hex, g] of [[1, 17.5, 1.5, 0.85, 1.9, '#3f86a8', 0.7], [1, 31, 1.2, 1.7, 1.75, '#e2dd2c', 0.1], [1, 33, 1.2, 1.7, 1.75, '#00a6d6', 0.1], [-1, 18.5, 1.6, 0.9, 1.9, '#2b6f95', 0.7], [-1, 40, 1.2, 1.7, 1.75, '#d8622b', 0.1], [1, 46, 1.6, 0.9, 1.9, '#4b8f5e', 0.7]]) { const v = s > 0 ? wall1 : wall0; box(I, w - W / 2 - 0.05, w + W / 2 + 0.05, v - s * 0.06, v, y - hh / 2 - 0.05, y + hh / 2 + 0.05, '#17181a'); box(I, w - W / 2, w + W / 2, v - s * 0.07, v - s * 0.05, y - hh / 2, y + hh / 2, hex, g); }
  for (const [s, w, text] of [[1, 22, 'SPORTS HALL'], [1, 38, 'FITNESS'], [1, 52, 'CAFÉ X'], [-1, 25, 'BODY & MIND'], [-1, 33.5, 'DOJO'], [-1, 47, 'CHANGING ROOMS']]) {
    const v = s > 0 ? wall1 : wall0, f = (a, b, lo, hi, d, hex) => box(I, a, b, v - s * d, v, lo, hi, hex); f(w - 1.12, w + 1.12, 0, 2.62, 0.05, '#17181a'); f(w - 1.04, w - 0.02, 0.04, 2.54, 0.07, '#55585d'); f(w + 0.02, w + 1.04, 0.04, 2.54, 0.07, '#55585d');
    for (const e of [-1, 1]) { f(w + e * 0.53 - 0.24, w + e * 0.53 + 0.24, 1.1, 2.3, 0.08, '#8fa3ab'); f(w + e * 0.1 - 0.015, w + e * 0.1 + 0.015, 0.95, 1.4, 0.12, '#d5d7d8'); } sign(text, 0.32, w, v - s * 0.02, 2.86, 0, -s, { color: '#e6e234', glow: 0.4 });
  }
  // in the middle, clear of both walking lanes: the glass cabin with its round timber pod, a table-tennis table, seats
  {
    const w0 = 20.6, w1 = 24.4, v0 = 50.9, v1 = 53.3, fr = (a, b, c, d, lo, hi) => box(I, a, b, c, d, lo, hi, '#eceae6'); for (const w of [w0, w1]) for (const v of [v0, v1]) fr(w - 0.05, w + 0.05, v - 0.05, v + 0.05, 0.03, 2.7);
    for (const y of [[0.03, 0.14], [2.6, 2.7]]) { fr(w0, w1, v0 - 0.05, v0 + 0.05, ...y); fr(w0, w1, v1 - 0.05, v1 + 0.05, ...y); fr(w0 - 0.05, w0 + 0.05, v0, v1, ...y); fr(w1 - 0.05, w1 + 0.05, v0, v1, ...y); } box(I, w0, w1, v0, v1, 0.05, 0.16, '#e2c48f');
    // the pod: a barrel of plywood ribs with a pointed arch, open toward the entrance
    const n = 22; for (let i = 0; i < n; i++) { const a = -0.25 + (Math.PI + 0.5) * i / (n - 1), r = 0.98, vv = (v0 + v1) / 2 + Math.cos(a) * r * 0.94, y = 0.2 + Math.max(0, Math.sin(a) + 0.24) * r * 1.62 + 0.16; const [x, z] = at((w0 + w1) / 2 + 0.2, vv); I.push(std(new THREE.BoxGeometry(2.5, 0.05, 0.33).rotateX((a - Math.PI / 2) * 0.92).rotateY(TURN).translate(x, y0 + y, z), i % 2 ? PLY : '#c99d63')); }
    for (const y of [0.75, 1.2, 1.65]) box(I, w0 + 1.4, w0 + 2.9, v1 - 0.5, v1 - 0.28, y, y + 0.04, PLY);
    const g = new Wire(); void g; solidBox('cabin', w0 - 0.05, w1 + 0.05, v0 - 0.05, v1 + 0.05, 2.7);
    // table tennis
    const t0 = 33.2, t1 = 35.94, u0 = 51.1, u1 = 52.625; box(I, t0, t1, u0, u1, 0.74, 0.765, '#2b63b0'); for (const [a, b, c, d] of [[t0, t1, u0, u0 + 0.025], [t0, t1, u1 - 0.025, u1], [t0, t0 + 0.025, u0, u1], [t1 - 0.025, t1, u0, u1], [t0, t1, (u0 + u1) / 2 - 0.005, (u0 + u1) / 2 + 0.005]]) flat(I, [[a, c, 0.767], [b, c, 0.767], [b, d, 0.767], [a, d, 0.767]], '#f4f4f2', [0, 0, 1]);
    const m = (t0 + t1) / 2; wire.wall(at(m, u0 - 0.14), at(m, u1 + 0.14), y0 + 0.77, y0 + 0.92, '#e8eaea', 0.03, 0.004); for (const v of [u0 - 0.14, u1 + 0.14]) box(I, m - 0.015, m + 0.015, v - 0.015, v + 0.015, 0.7, 0.93, '#232427'); for (const w of [t0 + 0.45, t1 - 0.45]) for (const v of [u0 + 0.2, u1 - 0.2]) box(I, w - 0.03, w + 0.03, v - 0.03, v + 0.03, 0.03, 0.74, '#3a3d40'); solidBox('pingpong', t0, t1, u0, u1, 0.78);
    // yellow benches and potted palms
    for (const w of [28, 42.5]) { box(I, w - 1.1, w + 1.1, 51.6, 52.2, 0.03, 0.36, '#202124'); box(I, w - 1.12, w + 1.12, 51.58, 52.22, 0.36, 0.47, YELLOW); solidBox(`seat${w}`, w - 1.1, w + 1.1, 51.6, 52.2, 0.47, { platform: true }); }
    for (const [w, v] of [[2.2, V1 - 0.8], [30.4, 51.9], [48.5, 51.9], [57.3, V1 - 0.8]]) palm(w, v, I);
  }
  function palm(w, v, L, s = 1) { // a palm in a tub
    cyl(L, w, v, 0.27 * s, 0.33 * s, 0.03, 0.6 * s, '#5a4a3c', 14); cyl(L, w, v, 0.29 * s, 0.29 * s, 0.55 * s, 0.61 * s, '#2f261f', 14); cyl(L, w, v, 0.05 * s, 0.035 * s, 0.6 * s, 1.45 * s, '#7a6248', 7);
    for (let k = 0; k < 11; k++) { const a = k * 2.4, r = (0.55 + (k % 3) * 0.13) * s, y = (1.45 + (k % 4) * 0.06) * s, dw = Math.cos(a), dv = Math.sin(a), side = 0.07 * s; for (const n of [1, -1]) flat(L, [[w, v, y], [w + dw * r * 0.55 - dv * side, v + dv * r * 0.55 + dw * side, y + 0.3 * s], [w + dw * r, v + dv * r, y + 0.02 * s], [w + dw * r * 0.55 + dv * side, v + dv * r * 0.55 - dw * side, y + 0.3 * s]], k % 2 ? '#4f8a3c' : '#5f9a48', [0.1, 0.1, n]); }
    solidBox(`palm${w}`, w - 0.27, w + 0.27, v - 0.27, v + 0.27, 0.6);
  }
  palm(-1.1, 56.6, S, 1.25); palm(60.7, 56.4, S, 1.25);

  { // Café X: from the terrace you look right into it. Ply and lime as in the hall, a long bar with taps, a wall of menus (free drawing)
    const e = edgeOf(at(39.75, 78), at(39.75, 60)), put = placer(S, e, y0), W = e.L, D = 9.4, H = 3.5, sv = v => 78 - v, GL = [], M = []; room(S, e, 0, W, D, y0, 0.06, H, { floor: '#a5a29a', wall: CHAR, back: '#2f3134', ceil: '#3a3c40', lamps: 0, rows: 0 });
    for (const [a, b] of [[62, 66], [67, 71], [72, 76]]) glassFront(S, GL, e, sv(b), sv(a), y0, 0.06, 2.8, { t: -0.12, step: 2, rails: [2.3], frame: BLACK });
    for (let s = 0.4; s < W; s += 0.5) put(s, -D / 2, H - 0.12, 0.12, 0.16, D - 0.2, PLY); for (let k = 0; k < 6; k++) for (const t of [-2.6, -5.2]) put(1.8 + k * 3, t, H - 0.24, 1.7, 0.05, 0.08, '#fffdf4', 1);
    // the bar along the back: ply boards, a lime top, taps, the coffee machine, bottles, stools
    put(W / 2, -7.0, 0.58, 11, 1.04, 0.8, '#8a6b45'); for (let q = -5.4; q < 5.5; q += 0.36) put(W / 2 + q, -6.58, 0.58, 0.3, 1.0, 0.04, Math.round(q / 0.36) % 3 ? PLY : '#c09a64'); put(W / 2, -6.98, 1.14, 11.2, 0.08, 1.0, LIME); shelf(S, e, W / 2 - 5.2, W / 2 + 5.2, -D + 0.45, y0 + 1.25, { levels: 3, h: 1.6, d: 0.3, frame: '#d2ad78', glow: 0.35, colours: ['#3f7d3a', '#b5742c', '#d9e2dc', '#7a2430', '#e3b53a', '#2f6b8f'] });
    { const [x, z] = e.at(W / 2 - 3.4, -7.1); S.push(std(new THREE.BoxGeometry(0.95, 0.5, 0.5).rotateY(e.yaw).translate(x, y0 + 1.44, z), '#c9cdcf')); for (let k = 0; k < 4; k++) { const [tx, tz] = e.at(W / 2 + 0.6 + k * 0.28, -6.9); S.push(std(new THREE.CylinderGeometry(0.025, 0.035, 0.42, 8).translate(tx, y0 + 1.39, tz), '#d5d8d9'), std(new THREE.CylinderGeometry(0.03, 0.02, 0.16, 8).translate(tx, y0 + 1.66, tz), ['#c63d33', LIME, '#2f6fc0', '#17181a'][k])); } }
    for (let k = 0; k < 9; k++) { const s = W / 2 - 4.8 + k * 1.2, [x, z] = e.at(s, -6.05); pendant(S, e, s, -6.9, y0, H, 2.45, k % 2 ? BLACK : LIME, 0.15); S.push(std(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 6).translate(x, y0 + 0.42, z), '#2c2e31'), std(new THREE.CylinderGeometry(0.19, 0.19, 0.07, 14).translate(x, y0 + 0.8, z), k % 2 ? YELLOW : '#2c2e31'), std(new THREE.CylinderGeometry(0.2, 0.2, 0.03, 14).translate(x, y0 + 0.08, z), '#2c2e31')); }
    for (const [s, w, t, c] of [[W / 2 - 3.7, 3.2, ['COFFEE', 'espresso  cappuccino', 'tea  chocolate'], '#f1efe8'], [W / 2, 3.2, ['TODAY', 'soup and bread', 'toasties  salads'], '#e6e234'], [W / 2 + 3.7, 3.2, ['AFTER THE MATCH', 'draught  lemonade', 'bitterballen'], '#f1efe8']]) { put(s, -D + 0.95, 3.05, w, 0.72, 0.05, '#17181a'); t.forEach((l, i) => M.push(lit(l, i ? 0.13 : 0.2, e, s, -D + 0.99, y0 + 3.24 - i * 0.19 - (i ? 0.03 : 0), { color: i ? '#d9d6cc' : c, weight: i ? 500 : 700, glow: 1 }))); }
    for (const [k, [s, t]] of [[2.2, -2.2], [5.4, -2.6], [8.7, -2.1], [12, -2.6], [15.4, -2.2], [3.8, -4.4], [13.6, -4.4]].entries()) table(S, e, s, t, y0 + 0.06, { chair: k % 2 ? YELLOW : '#2c2e31', top: PLY, k, high: k > 4, seats: k > 4 ? 3 : 4 });
    { const [x, z] = e.at(0.14, -4.6); S.push(std(new THREE.BoxGeometry(0.05, 1.7, 3.6).rotateY(e.yaw).translate(x, y0 + 1.95, z), LIME, 0.06)); }
    group.add(clearGlass(null, 0, 0, { list: GL }), ...M);
    // on the terrace: strings of lamps between four poles, boxes of grasses along the edge, a board
    const P = [[45.5, 62.5], [45.5, 76.5], [63, 76.5], [63, 62.5]].map(([w, v]) => at(w, v)); for (const [k, [x, z]] of P.entries()) { S.push(std(new THREE.CylinderGeometry(0.05, 0.06, 4, 8).translate(x, y0 + 2, z), BLACK)); solidBox(`pole${k}`, ...(([w, v]) => [w - 0.12, w + 0.12, v - 0.12, v + 0.12])([[45.5, 62.5], [45.5, 76.5], [63, 76.5], [63, 62.5]][k]), 4); }
    for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [0, 2], [1, 3]]) { let q = null; const n = 18; for (let k = 0; k <= n; k++) { const f = k / n, c = [P[a][0] + (P[b][0] - P[a][0]) * f, y0 + 3.9 - Math.sin(f * Math.PI) * 0.75, P[a][1] + (P[b][1] - P[a][1]) * f]; if (q) S.push(stick(q, c, 0.016, 0.016, '#1d1f21')); if (k % 2) S.push(std(new THREE.SphereGeometry(0.075, 8, 6).translate(c[0], c[1] - 0.09, c[2]), '#ffe6b0', 1)); q = c; } }
    const t = edgeOf(at(64, 77.6), at(45, 77.6)); for (const [k, s] of [2.2, 6.6, 11, 15.4].entries()) { planter(S, t, s, 0, y0, 3, { hex: BLACK, h: 0.55, d: 0.5, green: '#8fa055' }); solidBox(`grass${k}`, 64 - s - 1.5, 64 - s + 1.5, 77.35, 77.85, 0.9); }
  }
  // ================= the forecourt: racks are mapped; a low kerb round the trees, the terrace of Café X behind
  for (const [w, v] of [[47, 65], [51, 68.5], [47.5, 73], [55.5, 65.5], [59.5, 69.5], [55, 74], [61.5, 74.5]]) { // tables with four chairs
    cyl(S, w, v, 0.03, 0.03, 0.02, 0.72, '#2c2e31', 6); cyl(S, w, v, 0.42, 0.42, 0.72, 0.76, '#c9a26a', 14); cyl(S, w, v, 0.2, 0.2, 0.01, 0.04, '#2c2e31', 10); solidBox(`table${w}`, w - 0.32, w + 0.32, v - 0.32, v + 0.32, 0.76);
    for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + 0.5 + w, cw = w + Math.cos(a) * 0.78, cv = v + Math.sin(a) * 0.78, [x, z] = at(cw, cv), yaw = yawOf(Math.cos(a), Math.sin(a)), c = k % 2 ? '#e2dd2c' : '#2c2e31'; S.push(std(new THREE.BoxGeometry(0.42, 0.04, 0.42).rotateY(yaw).translate(x, y0 + 0.45, z), c), std(new THREE.BoxGeometry(0.42, 0.42, 0.04).translate(0, 0, 0.2).rotateY(yaw).translate(x, y0 + 0.7, z), c)); for (const [a1, b1] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) S.push(std(new THREE.CylinderGeometry(0.012, 0.012, 0.45, 4).translate(a1 * 0.18, 0.225, b1 * 0.18).rotateY(yaw).translate(x, y0, z), '#2c2e31')); }
  }
  for (const [w, v] of [[51, 68.5], [59.5, 69.5], [47.5, 73], [55.5, 65.5]]) { cyl(S, w, v, 0.025, 0.025, 0.7, 2.5, '#e6e4de', 6); const [x, z] = at(w, v); S.push(std(new THREE.ConeGeometry(1.7, 0.55, 8).translate(x, y0 + 2.55, z), '#e2dd2c'), std(new THREE.CylinderGeometry(1.7, 1.7, 0.06, 8).translate(x, y0 + 2.26, z), '#cfca2a')); }
  sign('CAFÉ X', 0.7, 40.35, 69, 3.25, 1, 0, { color: '#e6e234', glow: 0.8 });

  const glassMat = gridMaterial({ cell: gridOpt.cell, glass: [0.94, 0.86], frameHex: '#e6e4de', glassHex: '#3a464e', lit: 0.35 });
  const bigMat = gridMaterial({ cell: [1, 1], glass: [1, 1], frameHex: BLACK, glassHex: '#48555d', lit: 0.75, deep: 0, room: [3.8, 3.6] });
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat), new THREE.Mesh(merge(BIG), bigMat), new THREE.Mesh(merge(I), solidMat), wire.build());
  // the light indoors follows the building, not the weather (look.js): tell it where indoors is
  U.uHall.value.set(PLOT.o[0], PLOT.o[1], PLOT.w[0], PLOT.w[1]); U.uHallBox.value.set(HALL.w0 + 0.25, HALL.w1 - 0.25, V0 - 3, V1 + 3.6);

  // collision: the two halves of the building, with the alcoves cut out; the ceiling, for the camera
  const N1 = [...NORTH], S1 = [...SOUTH];
  N1.splice(2, 0, [SHOP[0], V0], [SHOP[0], V0 - SHOP[2]], [SHOP[1], V0 - SHOP[2]], [SHOP[1], V0]);
  S1.push([DESK[1], V1], [DESK[1], V1 + DESK[2]], [DESK[0], V1 + DESK[2]], [DESK[0], V1]);
  solids.push({ id: 'x-ceiling', rings: [rect(0, 59.5, V0, V1)], base: y0 + T, minY: y0 + T - 0.2, mh: T, top: y0 + H, h: H - T });
  solids.push({ id: 'x-gallery', rings: [rect(0.6, 58.9, V0, GV)], base: y0 + 3.54, minY: y0 + 3.5, mh: 3.5, top: y0 + 5, h: 1.5 });
  return { object: group, rings: [ring(N1), ring(S1)], solids, spots: { host: [at(DESK[0] + 3, V1 + 1.15), yawOf(0, 1)] } };
}

// X - Unit Culture, the building across the forecourt: red-brown boards, small square windows in white frames, standing
// on a dark open plinth
export function culture({ building, solidMat }) {
  const y0 = building.base, r = ccw(building.rings[0].map(p => [...p])), H = 12.4, S = [], G = [], group = new THREE.Group();
  G.push(walls(r, y0 + 2.6, y0 + H, '#a2543a', { gridY: y0 + 3.4, cell: [4.6, 3.0], margin: 1.6, blank: 7 }));
  S.push(walls(r, y0, y0 + 2.6, '#4a4744', { grid: false }), cap([r], y0 + H, '#7e7c78'), ...band(r, y0 + H - 0.2, y0 + H + 0.45, 0.08, '#8a4630'), ...band(r, y0 + 2.45, y0 + 2.7, 0.14, '#7a3c29'));
  for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let t = 2.3; t < L - 1; t += 4.6) { const x = a[0] + (b[0] - a[0]) * t / L, z = a[1] + (b[1] - a[1]) * t / L; S.push(std(new THREE.BoxGeometry(0.5, 2.6, 0.5).translate(x, y0 + 1.3, z), '#a9a59c')); } }
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), gridMaterial({ cell: [4.6, 3.0], glass: [0.3, 0.52], frameHex: '#f0eeea', glassHex: '#46535b', lit: 0.4, boards: 0.3 })));
  void withUV; return { object: group };
}
