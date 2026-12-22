// Civil Engineering and Geosciences (Building 23, Stevinweg 1, 1975).
// From photos (Wikimedia Commons "Gebouw voor Civiele Techniek"): a long seven-storey slab striped with ribbon
// windows between brown-grey exposed-aggregate spandrels, lower wings along its west side, a 24 m block at the
// north end (Geoscience, a cube of blue glass), pale concrete lecture halls standing forward on the west side; yellow
// railings on every ledge; the big "23" by the entrance.
// Footprint: OSM w253721837; heights from its building parts (wings 10 m, north block 24 m, slab 26.7 m).
import * as THREE from 'three';
import { walls, cap, band, merge, ccw, offset, frame, tris, NOGRID, gridMaterial, std, passageParts } from './kit.js';
import { inside } from '../geom.js';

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
  for (const p of building.passages || []) {
    const L = Math.hypot(p.bx - p.ax, p.bz - p.az), ux = (p.bx - p.ax) / L, uz = (p.bz - p.az) / L;
    for (let t = 3; t < L - 1; t += 6) for (const sd of [-1, 1]) {
      const x = p.ax + ux * t - uz * (p.hw - 0.4) * sd, z = p.az + uz * t + ux * (p.hw - 0.4) * sd;
      if (inside([ring], x, z)) S.push(std(new THREE.BoxGeometry(0.7, p.clear, 0.7).translate(x, y0 + p.clear / 2, z), '#8f877c'));
    }
  }
  // the "23" by the entrance, on the slab's west face near the north end
  const [ex, ez] = at(10, 71.6), yaw = Math.atan2(-V[0], -V[1]);
  S.push(std(new THREE.BoxGeometry(2.4, 3.4, 0.3).rotateY(yaw).translate(ex, y0 + 4.5, ez), '#2a2730'));
  for (const [dx, w, h, y] of [[-0.55, 0.7, 0.18, 1.2], [0.55, 0.7, 0.18, 1.2]]) S.push(std(new THREE.BoxGeometry(w, h, 0.1).rotateY(yaw).translate(ex + Math.cos(yaw) * dx - V[0] * 0.2, y0 + 3.3 + y, ez - Math.sin(yaw) * dx - V[1] * 0.2), '#e94c8a'));
  const glassMat = gridMaterial({ cell: [1.5, 3.6], glass: [0.96, 0.42], frameHex: '#d6d3cc', glassHex: '#37434c', lit: 0.4 });
  const cubeMat = gridMaterial({ cell: [1.35, 3.85], glass: [0.95, 0.9], frameHex: '#cdd8de', glassHex: '#4a6a86', variety: 0.35, varietyHex: '#8fa9ba', lit: 0.45 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(CUBE), cubeMat));
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  return { object: group };
}
