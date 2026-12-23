// Industrial Design Engineering (Building 32, Landbergstraat 15).
// From photos (Wikimedia Commons "Landbergstraat 15, Delft"): a pale grey block with a regular window grid; at the
// entrance over the pond a low, bright blue panelled volume with one row of dark window slots, beside a taller glass
// hall screened by vertical silver fins; inside, a big daylit atrium under a steel roof.
// Footprint: OSM w775124204.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, frame, gridMaterial, tris, NOGRID, passageParts } from './kit.js';
import { clearGlass, stick } from './kit.js';
import { edgeOf, placer, front, table, lit, pendant, flag, totem, box } from './detail.js';

const GREY = '#d9d8d3', BLUE = '#2f5fae';

export default function ide({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [], H = 16, solids = [], GL = [], M = [];
  G.push(walls(ring, y0, y0 + H, GREY, { gridY: y0 + 0.9, cell: [1.8, 3.5], margin: 0.6, passages: { list: building.passages, base: y0 } }));
  S.push(...passageParts([ring], building.passages, y0 - 0.3, y0, '#a9a8a2'));
  S.push(cap([ring], y0 + H, '#8d9093'));
  S.push(...band(ring, y0 + H, y0 + H + 0.7, 0.12, '#e8e7e2'));

  // the blue entrance volume on the longest east-facing front, with the finned glass hall beside it. A front may be two
  // walls in line joined by a short jog (the plaza side is 2 x 22 m; the 28 m wall behind Pulse must not win).
  let best = null;
  const n = ring.length, edge = i => { const a = ring[i % n], b = ring[(i + 1) % n], L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, b, L, nx: (b[1] - a[1]) / L, nz: -(b[0] - a[0]) / L }; };
  for (let i = 0; i < n; i++) {
    const e = edge(i); if (e.nx <= 0.6) continue;
    let end = e.b, k = i;
    while (k < i + n - 2) {   // absorb a short jog plus the next wall when it runs on in the same direction
      const j = edge(k + 1), f = edge(k + 2);
      if (j.L < 4 && f.nx * e.nx + f.nz * e.nz > 0.98) { end = f.b; k += 2; } else break;
    }
    const L = Math.hypot(end[0] - e.a[0], end[1] - e.a[1]);
    if (!best || L > best.L) best = { a: e.a, b: end, L, nx: (end[1] - e.a[1]) / L, nz: -(end[0] - e.a[0]) / L };
  }
  if (best) {
    // from the pond, right to left: a glass hall behind level silver louvres under a flat roof, the blue box floating over a
    // glass ground floor, and a black wall with the faculty's motto behind a row of curved white ribs
    const { a, b, L } = best, e = edgeOf(a, b), put = placer(S, e, y0), h1 = L * 0.37, b1 = L * 0.74, D = 6.5, st = (s, t, y) => { const [x, z] = e.at(s, t); return [x, y0 + y, z]; };
    const at = e.at;
    { // the hall
      const T = 9.4, m = h1 / 2, sides = [edgeOf(at(0.3, 0), at(0.3, D)), edgeOf(at(h1 - 0.3, D), at(h1 - 0.3, 0))];
      front(S, GL, e, 0.3, h1 - 0.3, y0, 0.1, T, { t: D, step: 1.9, rails: [2.9] }); for (const q of sides) front(S, GL, q, 0, D, y0, 0.1, T, { step: 2.1, rails: [2.9] });
      put(m, D / 2, 0.05, h1 - 0.4, 0.1, D, '#8b867d'); put(m, 0.04, T / 2, h1 - 0.5, T, 0.08, '#c9b18c', 0.1); put(m, D / 2 + 0.9, T + 0.2, h1 + 2.4, 0.38, D + 3.6, '#4a5055'); put(m, D / 2 + 0.9, T + 0.42, h1 + 2.0, 0.08, D + 3.2, '#8d9296');
      for (let y = 3.3; y < T - 0.2; y += 0.46) { put(m, D + 0.55, y, h1 - 0.2, 0.05, 0.36, '#c4c9cc'); for (const q of sides) { const [x, z] = q.at(D / 2, 0.5); box(S, x, y0 + y, z, D, 0.05, 0.36, q.yaw, '#c4c9cc'); } } for (let s = 0.6; s < h1; s += 3.6) put(s, D + 0.55, (T + 3) / 2, 0.08, T - 3, 0.42, '#8f969a');
      put(m, 1.3, 0.62, h1 * 0.6, 1.1, 0.7, '#3a3f42'); put(m, 1.3, 1.2, h1 * 0.62, 0.06, 0.86, '#d8b98a'); put(m, 0.12, 3.1, h1 * 0.6, 0.8, 0.06, '#20262a'); M.push(lit('Restaurant', 0.6, e, m, 0.17, y0 + 3.1, { color: '#ffffff', glow: 1 }));
      for (let s = 2, k = 0; s < h1 - 1; s += 2.9, k++) { table(S, e, s, 4.4, y0 + 0.1, { chair: ['#2f6fc0', '#e9e6df', '#e0772d'][k % 3], k }); pendant(S, e, s, 4.4, y0, T, 3.7, '#2f6fc0', 0.24); pendant(S, e, s + 1.2, 2.2, y0, T, 5.0, '#d8dad9', 0.2); }
      solids.push({ id: 'ide-hall', rings: [ccw([at(0, 0), at(h1, 0), at(h1, D + 0.8), at(0, D + 0.8)])], base: y0, top: y0 + T + 0.5, h: T + 0.5 });
    }
    { // the blue box: panels, and slots of light scattered over it in level rows
      const m = (h1 + b1) / 2, w = b1 - h1 - 0.4, lo = 3.1, hi = 8.6, d = 5; put(m, d / 2, (lo + hi) / 2, w, hi - lo, d, BLUE); put(m, d / 2, lo - 0.05, w, 0.08, d, '#1f2a3a');
      for (let s = m - w / 2 + 1.55; s < m + w / 2; s += 1.55) put(s, d + 0.005, (lo + hi) / 2, 0.03, hi - lo, 0.02, '#244c8f'); for (const y of [lo + 1.83, lo + 3.66]) put(m, d + 0.005, y, w, 0.03, 0.02, '#244c8f');
      for (let k = 0; k < 15; k++) { const v = Math.sin(k * 12.9) * 43758.5, r = v - Math.floor(v), ww = 0.9 + r * 1.7, s = m - w / 2 + 1.2 + ((k * 0.618) % 1) * (w - 3.4) + ww / 2; put(s, d + 0.02, lo + 0.75 + (k % 5) * 0.98, ww, 0.2, 0.05, r > 0.45 ? '#ffe6b4' : '#141c28', r > 0.45 ? 0.9 : 0); }
      front(S, GL, e, m - w / 2, m + w / 2, y0, 0.08, lo - 0.1, { t: d - 0.7, step: 1.55, rails: [2.35] }); put(m, d / 2, 0.05, w, 0.1, d, '#7d796f'); put(m, 0.06, lo / 2, w, lo, 0.08, '#d5cfc2', 0.18); for (let s = m - w / 2 + 1; s < m + w / 2; s += 1.9) put(s, d / 2, lo - 0.12, 0.9, 0.04, 0.14, '#fff1d2', 1);
      for (const q of [edgeOf(at(m - w / 2, 0), at(m - w / 2, d - 0.7)), edgeOf(at(m + w / 2, d - 0.7), at(m + w / 2, 0))]) front(S, GL, q, 0, d - 0.7, y0, 0.08, lo - 0.1, { step: 1.5, rails: [2.35] });
      put(m, d - 0.6, 1.3, 2.6, 2.5, 0.12, '#2a3036'); for (const q of [-0.62, 0.62]) { put(m + q, d - 0.53, 1.28, 1.1, 2.3, 0.05, '#bcd3da', 0.15); put(m + q * 0.25, d - 0.48, 1.2, 0.04, 0.7, 0.05, '#e4e6e6'); } M.push(lit('Industrial Design Engineering', 0.36, e, m, d + 0.03, y0 + lo + 0.28, { color: '#ffffff', glow: 0.8 }));
      for (const [k, s] of [m - w / 2 + 1.6, m + w / 2 - 1.6].entries()) { put(s, 1.8, 1.0, 0.7, 1.9, 0.7, ['#e0772d', '#e9e6df'][k]); put(s, 1.8, 2.05, 0.3, 0.35, 0.3, '#2b3034'); } // prototypes on show
      solids.push({ id: 'ide-blue', rings: [ccw([at(m - w / 2, 0), at(m + w / 2, 0), at(m + w / 2, d), at(m - w / 2, d)])], base: y0, top: y0 + hi, h: hi });
    }
    { // the motto, and the ribs
      const s0 = b1 + 0.3, s1 = L - 0.4, m = (s0 + s1) / 2, w = s1 - s0; put(m, 0.35, 4.0, w, 8, 0.7, '#1c2024'); put(m, 0.35, 8.1, w + 0.3, 0.22, 1.0, '#8d9296');
      ['DESIGN', 'FOR our', 'FUTURE'].forEach((t, i) => M.push(lit(t, 1.05, e, m, 0.73, y0 + 6.6 - i * 1.25, { color: '#ffffff', glow: 0.9 })));
      const n = Math.floor(w / 0.95); for (let k = 0; k <= n; k++) { const s = s0 + 0.2 + (w - 0.4) * k / n; for (let q = 0; q < 6; q++) { const f = i => { const u = i / 6 * Math.PI / 2; return st(s, 0.8 + Math.cos(u) * 3.1, Math.sin(u) * 3.3); }; S.push(stick(f(q), f(q + 1), 0.09, 0.26, '#f0f0ed', [e.u[0], 0, e.u[1]])); } }
      solids.push({ id: 'ide-ribs', rings: [ccw([at(s0, 0), at(s1, 0), at(s1, 4), at(s0, 4)])], base: y0, top: y0 + 3.3, h: 3.3 });
    }
    { const yaw = e.yaw; for (const [s, c, t] of [[b1 - 3, '#f3f3f0', ''], [b1 - 1.2, '#2b7de0', 'Industrial Design']]) { const [x, z] = at(s, 13); flag(S, M, x, z, y0, 8.4, c, t, yaw); solids.push({ id: `ide-flag-${s}`, rings: [ccw([[x - 0.12, z - 0.12], [x + 0.12, z - 0.12], [x + 0.12, z + 0.12], [x - 0.12, z + 0.12]])], base: y0, top: y0 + 8, h: 8 }); }
      const [x, z] = at(h1 + 0.6, 10.5); totem(S, M, x, z, y0, Math.atan2(e.n[0], e.n[1]), 32, ['TU Delft', 'Industrial', 'Design', 'Engineering']); solids.push({ id: 'ide-totem', rings: [ccw([[x - 0.35, z - 0.35], [x + 0.35, z - 0.35], [x + 0.35, z + 0.35], [x - 0.35, z + 0.35]])], base: y0, top: y0 + 3.5, h: 3.5 }); }
  }
  // floors marked on the long fronts, plant on the roof
  for (let y = 4.4; y < H - 1; y += 3.5) S.push(...band(ring, y0 + y - 0.12, y0 + y, 0.05, '#e8e7e2')); { const F = frame(ring); for (const [s, t, w, d, h] of [[-38, 16, 9, 5, 2.6], [30, -14, 7, 5, 2.4], [-14, 18, 4, 3, 1.6], [40, 12, 5, 4, 2]]) { const [x, z] = F.world(s, t); S.push(std(new THREE.BoxGeometry(d, h, w).rotateY(F.yaw).translate(x, y0 + H + h / 2, z), '#a3a7a8')); } }
  // the atrium roof: a long glazed vault along the building's axis
  const F = frame(ring), len = Math.min(70, F.L * 0.55), R = 8, segs = 10, P = [], N = [], UV = [];
  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI * i / segs, a1 = Math.PI * (i + 1) / segs;
    const pt = (s, a) => { const [x, z] = F.world(s, Math.cos(a) * R); return [x, y0 + H + Math.sin(a) * R * 0.55, z]; };
    const q = [pt(-len / 2, a0), pt(len / 2, a0), pt(len / 2, a1), pt(-len / 2, a1)];
    const am = (a0 + a1) / 2, [nx, nz] = [-F.uz * Math.cos(am), F.ux * Math.cos(am)];
    for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...q[k]); N.push(nx, Math.sin(am), nz); UV.push(NOGRID, NOGRID); }
  }
  S.push(tris(P, N, UV, '#a9b7bf', 0.3)); // lit from inside at night
  for (let s = -len / 2; s <= len / 2; s += 4) {
    for (let i = 0; i < segs; i++) {
      const a = Math.PI * (i + 0.5) / segs, [x, z] = F.world(s, Math.cos(a) * R);
      S.push(std(new THREE.BoxGeometry(0.15, 0.15, R * Math.PI / segs).rotateX(a).rotateY(F.yaw).translate(x, y0 + H + Math.sin(a) * R * 0.55 + 0.1, z), '#e1e3e4'));
    }
  }
  const glassMat = gridMaterial({ cell: [1.8, 3.5], glass: [0.72, 0.58], frameHex: '#e2e1dc', glassHex: '#3c4852', lit: 0.55, deep: 0.14 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat), clearGlass(null, 0, 0, { list: GL }), ...M);
  return { object: group, solids };
}
