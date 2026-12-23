// Civil Engineering and Geosciences (Building 23, Stevinweg 1, 1975).
// From photos (Wikimedia Commons "Gebouw voor Civiele Techniek"): a long seven-storey slab striped with ribbon
// windows between brown-grey exposed-aggregate spandrels, lower wings along its west side, a 24 m block at the
// north end (Geoscience, a cube of blue glass), pale concrete lecture halls standing forward on the west side; yellow
// railings on every ledge; the big "23" by the entrance.
// Footprint: OSM w253721837; heights from its building parts (wings 10 m, north block 24 m, slab 26.7 m).
import * as THREE from 'three';
import { walls, cap, band, merge, ccw, offset, frame, tris, NOGRID, gridMaterial, std, passageParts, stick } from './kit.js';
import { inside, post } from '../geom.js';
import { edgeOf, placer, flag, totem, lit, planter } from './detail.js';

const SPANDREL = '#7c6f63';
const U = [0.396, 0.918], V = [0.918, -0.396];
const at = (t, s) => [U[0] * t + V[0] * s, U[1] * t + V[1] * s];
const NORTH = [[75.0, -59.9], [76.7, -56.0], [59.0, -48.4], [57.3, -52.4], [55.6, -51.7], [41.0, -85.6], [62.3, -94.7], [77.0, -60.8]];

export default function citg({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = []; let CUBE = [];
  const slab = ccw([at(-22, 72.2), at(168, 72.2), at(168, 94.4), at(-22, 94.4)]);
  const north = offset(NORTH, 0.15);
  const ways = (building.passages || []).map(p => { // the slab stands out past the footprint, so the ways through it run on 2.5 m
    const L = Math.hypot(p.bx - p.ax, p.bz - p.az), dx = (p.bx - p.ax) / L * 2.5, dz = (p.bz - p.az) / L * 2.5; return { ...p, ax: p.ax - dx, az: p.az - dz, bx: p.bx + dx, bz: p.bz + dz }; });
  const pass = { list: ways, base: y0 };
  const block = (r, h) => {
    G.push(walls(r, y0, y0 + h, SPANDREL, { gridY: y0 + 0.3, passages: pass, cell: [1.5, 3.6], margin: 0.1 }));
    S.push(cap([r], y0 + h, '#8b8b88'));
    S.push(...band(r, y0 + h, y0 + h + 0.8, 0.1, '#9c9184'));
  };
  block(ring, 10);
  // the slab: six floors, then a dark glazed storey set back behind the roof edge
  block(slab, 22.9);
  {
    const r = offset(slab, -1.7);
    G.push(walls(r, y0 + 22.9, y0 + 26.7, '#35373a', { gridY: y0 + 23.0, cell: [1.5, 3.6], margin: 0.1 }));
    S.push(cap([r], y0 + 26.7, '#77797a'), ...band(r, y0 + 26.3, y0 + 26.9, 0.7, '#4a4a48'));
    for (const t of [20, 62, 104, 146]) { const [x, z] = at(t, 83.3), g = new THREE.BoxGeometry(7, 2.6, 9).rotateY(Math.atan2(V[0], V[1])).translate(x, y0 + 28, z); S.push(std(g, '#8d9092')); } // plant rooms
  }
  // the north end is Geoscience: a cube of blue printed glass with boxes jutting out and stairs running up behind it
  {
    const N = []; // its own curtain wall
    N.push(walls(north, y0, y0 + 24, '#7f97a8', { gridY: y0 + 0.2, cell: [1.35, 3.85], margin: 0.05 }));
    S.push(cap([north], y0 + 24, '#9aa3a8'), ...band(north, y0 + 23.7, y0 + 24.5, 0.12, '#dfe6e9'));
    const a = [41.0, -85.6], b = [55.6, -51.7], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz, nz = ux; // the west front, facing out
    const p = (t, o) => [a[0] + ux * t + nx * o, a[1] + uz * t + nz * o];
    for (const [t0, t1, lo, hi, o] of [[1, 9, 3.9, 8.15, 1.8], [1, 9, 11.6, 15.85, 1.8], [15, 31, 15.6, 23.7, 1.4]]) {
      const r = ccw([p(t0, -0.5), p(t1, -0.5), p(t1, o), p(t0, o)]);
      N.push(walls(r, y0 + lo, y0 + hi, '#8fa6b5', { gridY: y0 + lo, cell: [1.35, 3.85], margin: 0.05 }));
      S.push(cap([r], y0 + lo, '#c9d2d7', true), cap([r], y0 + hi, '#aab4ba'));
    }
    for (const [t0, h0, t1, h1] of [[11, 3.6, 17, 7.2], [17, 7.2, 23, 10.8], [23, 10.8, 29, 14.4]]) { // the stairs behind the glass
      const [x0, z0] = p(t0, 0.12), [x1, z1] = p(t1, 0.12), A = new THREE.Vector3(x0, y0 + h0, z0), B = new THREE.Vector3(x1, y0 + h1, z1), g = new THREE.BoxGeometry(0.12, 0.45, A.distanceTo(B));
      g.applyMatrix4(new THREE.Matrix4().lookAt(B, A, new THREE.Vector3(0, 1, 0))); S.push(std(g.translate((x0 + x1) / 2, y0 + (h0 + h1) / 2, (z0 + z1) / 2), '#cfd9de'));
    }
    CUBE = N;
  }
  // the lecture-hall blocks along the west side: pale ribbed concrete, blank but for blue angular windows, with the lower
  // corners cut away
  for (const id of ['w775001004', 'w775001005']) {
    const pt = (building.parts || []).find(q => q.id === id); if (!pt) continue;
    const r = offset(ccw(pt.rings[0].map(q => [...q])), 0.3), F = frame(r), west = F.world(0, F.W / 2)[0] < F.world(0, -F.W / 2)[0] ? 1 : -1;
    S.push(walls(r, y0, y0 + 10.1, '#aaa08f', { grid: false, passages: pass }), ...band(r, y0 + 8.3, y0 + 10.7, 0.18, '#b9b09f'));
    const flat = (pts, hex, o) => { // a shape on the west face: points are (along, up)
      const sh = new THREE.ShapeGeometry(new THREE.Shape(pts.map(([s, y]) => new THREE.Vector2(s, y)))), P = sh.attributes.position, I = sh.index.array, Q = [], N = [], UV = [];
      const n = [F.vx * west, 0, F.vz * west];
      for (const i of I) { const [x, z] = F.world(P.getX(i), west * (F.W / 2 + o)); Q.push(x, y0 + P.getY(i), z); N.push(...n); UV.push(NOGRID, NOGRID); }
      S.push(tris(Q, N, UV, hex));
    };
    for (const e of [-1, 1]) {
      const E = e * F.L / 2;
      flat([[E, 0], [E - e * 7.5, 0], [E - e * 1.2, 5.4], [E, 5.4]], '#2b2a29', 0.02);                                  // the cut-away corner, in shadow
      flat([[E - e * 8, 3.4], [E - e * 12, 3.4], [E - e * 13.2, 4.6], [E - e * 12, 5.6], [E - e * 7.2, 5.6]], '#2f6fc0', 0.03);
      flat([[E - e * 8.4, 3.7], [E - e * 11.8, 3.7], [E - e * 12.7, 4.6], [E - e * 11.8, 5.3], [E - e * 7.8, 5.3]], '#33424e', 0.05);
    }
    for (let s = -F.L / 2 + 0.6; s < F.L / 2; s += 1.2) { const [x, z] = F.world(s, west * (F.W / 2 + 0.2)); S.push(std(new THREE.BoxGeometry(0.1, 2.2, 0.1).translate(x, y0 + 9.5, z), '#8f8675')); }
  }
  // every floor of the slab: a projecting concrete ledge and a yellow railing in front of the glass (user's photos)
  for (const [r, h] of [[slab, 22.9]]) {
    for (let y = 7.2; y < h - 1; y += 3.6) { // from the second floor up: the ground floor is open where Stevinweg runs under
      S.push(...band(r, y0 + y - 0.3, y0 + y + 0.05, 1.0, '#857a6e'), cap([offset(r, 1.0)], y0 + y - 0.3, '#5f574e', true));
      S.push(...band(r, y0 + y + 0.95, y0 + y + 1.02, 0.9, '#e2c23a', false), ...band(r, y0 + y + 0.5, y0 + y + 0.55, 0.9, '#e2c23a', false));
    }
  }
  for (const r of [ring, slab]) S.push(...passageParts([r], ways, y0 - 0.3, y0, '#8a8178'));
  // the open ground floor where Stevinweg runs under the slab: a row of columns either side
  const columns = [];
  for (const p of building.passages || []) {
    const L = Math.hypot(p.bx - p.ax, p.bz - p.az), ux = (p.bx - p.ax) / L, uz = (p.bz - p.az) / L;
    for (let t = 3; t < L - 1; t += 6) for (const sd of [-1, 1]) {
      const x = p.ax + ux * t - uz * (p.hw - 0.4) * sd, z = p.az + uz * t + ux * (p.hw - 0.4) * sd;
      if (inside([ring], x, z)) { S.push(std(new THREE.BoxGeometry(0.7, p.clear, 0.7).translate(x, y0 + p.clear / 2, z), '#8f877c')); columns.push(post('ceg-column', x, z, 0.35, y0, p.clear)); }
    }
  }
  // the "23" by the entrance, on the slab's west face near the north end
  const [ex, ez] = at(10, 71.6), yaw = Math.atan2(-V[0], -V[1]);
  S.push(std(new THREE.BoxGeometry(2.4, 3.4, 0.3).rotateY(yaw).translate(ex, y0 + 4.5, ez), '#2a2730'));
  for (const [dx, w, h, y] of [[-0.55, 0.7, 0.18, 1.2], [0.55, 0.7, 0.18, 1.2]]) S.push(std(new THREE.BoxGeometry(w, h, 0.1).rotateY(yaw).translate(ex + Math.cos(yaw) * dx - V[0] * 0.2, y0 + 3.3 + y, ez - Math.sin(yaw) * dx - V[1] * 0.2), '#e94c8a'));
  // the way in, between the two lecture-hall blocks (photos): the faculty's name on the slab, a wall of coloured glass, the
  // column with the building's number, flags, two-storey bike racks under the overhang, lamps everywhere
  const M = [], more = [], lot = (id, x, z, r, h) => more.push({ id, rings: [ccw([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]])], base: y0, top: y0 + h, h });
  // what is drawn reaches past the mapped footprint: the slab, the cube and the lecture halls stop people at their own walls
  more.push({ id: 'ceg-slab', rings: [slab], base: y0, top: y0 + 22.9, h: 22.9, passages: ways }, { id: 'ceg-cube', rings: [north], base: y0, top: y0 + 24, h: 24, passages: ways });
  for (const pt of building.parts || []) if (pt.id === 'w775001004' || pt.id === 'w775001005') more.push({ id: 'ceg-hall', rings: [offset(ccw(pt.rings[0].map(q => [...q])), 0.3)], base: y0, top: y0 + 10.1, h: 10.1, passages: ways });
  {
    const w = edgeOf(at(82, 72.2), at(44, 72.2)), flip = w.n[0] > 0 ? edgeOf(at(44, 72.2), at(82, 72.2)) : w, put = placer(S, flip, y0), L = flip.L;
    M.push(lit('Civil Engineering', 1.05, flip, L / 2, 1.14, y0 + 11.15, { color: '#f2f0ea', weight: 700, glow: 0.9 }), lit('and Geosciences', 1.05, flip, L / 2, 1.14, y0 + 7.55, { color: '#f2f0ea', weight: 700, glow: 0.9 }));
    const low = ring.map((a, i) => edgeOf(a, ring[(i + 1) % ring.length])).filter(e => e.L > 8 && e.n[0] > -1.1 && e.n[0] < -0.7).reduce((m, e) => { const [x, z] = at(63, 71), [px, pz] = e.at(Math.min(e.L, Math.max(0, (x - e.a[0]) * e.u[0] + (z - e.a[1]) * e.u[1]))), d = Math.hypot(px - x, pz - z); return !m || d < m.d ? { d, e } : m; }, null).e, pl = placer(S, low, y0), s0 = Math.max(0, Math.min(...[at(47, 72), at(80, 72)].map(([x, z]) => (x - low.a[0]) * low.u[0] + (z - low.a[1]) * low.u[1]))), s1 = Math.min(low.L, s0 + 33);
    const free = s => !(building.passages || []).some(p => { const [x, z] = low.at(s, 0), l = Math.hypot(p.bx - p.ax, p.bz - p.az); return Math.abs((x - p.ax) * (p.bz - p.az) - (z - p.az) * (p.bx - p.ax)) / l < p.hw + 1.2; });
    const hues = ['#c8302f', '#2e8f55', '#2e6fc4', '#e2a82c', '#7a3f8f', '#2aa7b8']; for (let s = s0 + 1, k = 0; s < s1 - 1; s += 1.15, k++) if (free(s)) { pl(s, 0.16, 1.75, 1.05, 3.1, 0.06, hues[(k * 5 + (k >> 2)) % 6], 0.35); pl(s + 0.57, 0.18, 1.75, 0.06, 3.2, 0.1, '#23282b'); }
    for (let s = 2; s < L; s += 4.2) { put(s, 1.3, 6.68, 0.55, 0.05, 0.55, '#fff0cf', 1); }
  }
  for (const id of ['w775001004', 'w775001005']) { // on the lecture blocks: a strip of windows with blinds round the end that faces the entrance, a rust panel, lamps, a duct
    const pt = (building.parts || []).find(q => q.id === id); if (!pt) continue; const F = frame(offset(ccw(pt.rings[0].map(q => [...q])), 0.3)), south = F.world(F.L / 2, 0)[1] > F.world(-F.L / 2, 0)[1] ? 1 : -1, wst = F.world(0, F.W / 2)[0] < F.world(0, -F.W / 2)[0] ? 1 : -1, end = id === 'w775001005' ? south : -south;
    const c = [[end, -1], [end, 1]].map(([s, t]) => F.world(s * F.L / 2, t * F.W / 2)); let e = edgeOf(...c); const [mx, mz] = F.world(0, 0), [ex2, ez2] = e.at(e.L / 2, 1); if (Math.hypot(ex2 - mx, ez2 - mz) < Math.hypot(e.at(e.L / 2)[0] - mx, e.at(e.L / 2)[1] - mz)) e = edgeOf(c[1], c[0]);
    const put = placer(S, e, y0); put(e.L / 2, 0.06, 6.3, e.L - 0.2, 2.5, 0.12, '#2a2f33'); for (let s = 0.2, k = 0; s < e.L - 1.2; s += 1.55, k++) for (const y of [5.75, 6.95]) put(s + 0.78, 0.13, y, 1.42, 1.08, 0.04, (k + (y > 6 ? 1 : 0)) % 3 ? '#e4ece8' : '#9fb6bb', 0.7); for (let s = 0.35; s < e.L; s += 0.62) { put(s, 0.09, 9.0, 0.16, 2.2, 0.16, '#9c927f'); put(s, 0.09, 4.0, 0.16, 1.6, 0.16, '#9c927f'); } put(e.L / 2, 0.05, 1.6, e.L * 0.9, 3.1, 0.1, '#2a2826');
    const wa = F.world(-F.L / 2, wst * F.W / 2), wb = F.world(F.L / 2, wst * F.W / 2); let q = edgeOf(wa, wb); if (q.n[0] > 0) q = edgeOf(wb, wa); const pw = placer(S, q, y0), m = q.L / 2; pw(m, 0.1, 4.4, 6.2, 6.4, 0.16, '#7c4430'); for (let k = 1; k < 4; k++) pw(m - 3.1 + k * 1.55, 0.19, 4.4, 0.03, 6.4, 0.02, '#5f3323'); pw(m + 8.5, 0.35, 7.6, 1.7, 1.3, 0.7, '#6d6a65'); for (let k = -2; k <= 2; k++) pw(m + 8.5 + k * 0.32, 0.72, 7.6, 0.05, 1.1, 0.04, '#3b3a38');
    for (let s = 3; s < q.L; s += 5.4) { pw(s, 0.28, 8.35, 0.34, 0.34, 0.5, '#8b8272'); pw(s, 0.55, 8.35, 0.2, 0.2, 0.05, '#ffe9bf', 1); }
  }
  { // out on the forecourt
    const p = (x, z) => [x, z], yaw = Math.atan2(-U[0], -U[1]) + Math.PI / 2; const [tx, tz] = p(74.8, 19.8); totem(S, M, tx, tz, y0, Math.atan2(-V[0], -V[1]), 23, ['TU Delft', 'Civil Engineering', 'and', 'Geosciences']); lot('ceg-totem', tx, tz, 0.35, 3.5);
    for (const [k, x, z, c, t] of [[0, 75.2, 24.4, '#f3f3f0', ''], [1, 76.6, 27.6, '#5f9fdc', 'Civil Engineering'], [2, 80.4, 36.4, '#5f9fdc', 'Geosciences']]) { flag(S, M, x, z, y0, 8.2, c, t, yaw - 0.6); lot(`ceg-flag-${k}`, x, z, 0.12, 8); }
    // two-storey racks: steel frames with a row of wheels up and down
    const e = edgeOf(at(80, 69.4), at(70, 69.4)), f = e.n[0] > 0 ? edgeOf(e.b, e.a) : e, put = placer(S, f, y0); for (let s = 0; s <= f.L; s += 2.5) for (const t of [0, 1.7]) put(s, t, 1.15, 0.07, 2.3, 0.07, '#8f979b'); for (const [y, t] of [[1.25, 0.85], [2.3, 0.05]]) put(f.L / 2, t, y, f.L, 0.06, y < 2 ? 1.7 : 0.07, '#a4abaf');
    for (let s = 0.35, k = 0; s < f.L; s += 0.5, k++) for (const y of [0, 1.3]) { if ((k * 7 + y * 10) % 5 > 3.4) continue; const col = ['#20242a', '#b5322c', '#2e5fa3', '#d9d6cd', '#3a6f45'][(k * 3 + (y ? 2 : 0)) % 5]; for (const t of [0.42, 1.38]) { const [x, z] = f.at(s, t); S.push(std(new THREE.TorusGeometry(0.31, 0.022, 4, 14).rotateY(f.yaw + Math.PI / 2).translate(x, y0 + y + 0.36, z), '#1b1d20')); } const g = (t, yy) => { const [x, z] = f.at(s, t); return [x, y0 + y + yy, z]; }; for (const [A, B] of [[g(0.42, 0.36), g(0.85, 0.36)], [g(0.85, 0.36), g(1.2, 0.78)], [g(0.72, 0.78), g(1.2, 0.78)], [g(0.72, 0.85), g(0.85, 0.36)], [g(1.17, 0.95), g(1.38, 0.36)]]) S.push(stick(A, B, 0.035, 0.035, col)); }
    more.push({ id: 'ceg-racks', rings: [ccw([f.at(0, 0), f.at(f.L, 0), f.at(f.L, 1.8), f.at(0, 1.8)])], base: y0, top: y0 + 2.4, h: 2.4 });
    const h = edgeOf(at(57, 65.4), at(50, 65.4)), hh = h.n[0] > 0 ? edgeOf(h.b, h.a) : h; planter(S, hh, hh.L / 2, 0, y0, hh.L * 0.9, { hex: '#8f897c', h: 0.45, d: 0.9 }); more.push({ id: 'ceg-hedge', rings: [ccw([hh.at(0.3, -0.5), hh.at(hh.L - 0.3, -0.5), hh.at(hh.L - 0.3, 0.5), hh.at(0.3, 0.5)])], base: y0, top: y0 + 0.9, h: 0.9 });
  }
  for (const p of building.passages || []) { const L = Math.hypot(p.bx - p.ax, p.bz - p.az); for (let t = 2; t < L; t += 5) { const x = p.ax + (p.bx - p.ax) * t / L, z = p.az + (p.bz - p.az) * t / L; if (inside([ring], x, z)) S.push(std(new THREE.CylinderGeometry(0.32, 0.32, 0.1, 14).translate(x, y0 + p.clear - 0.06, z), '#fff0cf', 1)); } }
  const glassMat = gridMaterial({ cell: [1.5, 3.6], glass: [0.96, 0.42], frameHex: '#d6d3cc', glassHex: '#37434c', lit: 0.55 });
  const cubeMat = gridMaterial({ cell: [1.35, 3.85], glass: [0.95, 0.9], frameHex: '#cdd8de', glassHex: '#4a6a86', variety: 0.35, varietyHex: '#8fa9ba', lit: 0.45 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(CUBE), cubeMat));
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat), ...M);
  return { object: group, solids: [...more, ...columns] };
}
