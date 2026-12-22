// Industrial Design Engineering (Building 32, Landbergstraat 15).
// From photos (Wikimedia Commons "Landbergstraat 15, Delft"): a pale grey block with a regular window grid; at the
// entrance over the pond a low, bright blue panelled volume with one row of dark window slots, beside a taller glass
// hall screened by vertical silver fins; inside, a big daylit atrium under a steel roof.
// Footprint: OSM w775124204.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, frame, gridMaterial, tris, NOGRID, passageParts } from './kit.js';

const GREY = '#d9d8d3', BLUE = '#2f5fae';

export default function ide({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [], H = 16, solids = [];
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
    const { a, b, L, nx, nz } = best, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, yaw = Math.atan2(nx, nz);
    const at = (t, o) => [a[0] + tx * t + nx * o, a[1] + tz * t + nz * o];
    const bw = Math.min(26, L * 0.45), [bx, bz] = at(L * 0.3, 2.5);
    S.push(std(new THREE.BoxGeometry(bw, 7.5, 5).rotateY(yaw).translate(bx, y0 + 3.75, bz), BLUE));
    // footprint of a box standing out from the wall: centre (cx, cz), width w along the wall, depth d out from it
    const foot = (cx, cz, w, d) => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([u, v]) => [cx + tx * u * w / 2 + nx * v * d / 2, cz + tz * u * w / 2 + nz * v * d / 2]);
    solids.push({ id: 'ide-blue', rings: [ccw(foot(bx, bz, bw, 5))], base: y0, top: y0 + 7.5, h: 7.5 });
    // panel joints on the blue front, and one row of dark window slots
    for (let t = -bw / 2 + 2.4; t < bw / 2; t += 2.4) S.push(std(new THREE.BoxGeometry(0.06, 7.4, 0.06).translate(t, 0, 0).rotateY(yaw).translate(bx + nx * 2.52, y0 + 3.75, bz + nz * 2.52), '#244c8f'));
    for (let t = -bw / 2 + 2.5; t < bw / 2 - 1.5; t += 3.1) S.push(std(new THREE.BoxGeometry(1.7, 0.9, 0.1).translate(t, 0, 0).rotateY(yaw).translate(bx + nx * 2.53, y0 + 3.0, bz + nz * 2.53), '#1d2633'));
    S.push(std(new THREE.BoxGeometry(bw * 0.4, 2.6, 0.1).translate(-bw * 0.22, 0, 0).rotateY(yaw).translate(bx + nx * 2.53, y0 + 1.3, bz + nz * 2.53), '#2a3440')); // glazed entrance
    // the taller glass hall beside it, screened by vertical silver fins
    const gw = Math.min(22, L * 0.4), [gx, gz] = at(L * 0.72, 3.5), gh = 14;
    G.push(std(new THREE.BoxGeometry(gw, gh, 7).rotateY(yaw).translate(gx, y0 + gh / 2, gz), '#8a9aa3', 0));
    solids.push({ id: 'ide-hall', rings: [ccw(foot(gx + nx * 0.3, gz + nz * 0.3, gw, 7.6))], base: y0, top: y0 + gh + 0.5, h: gh + 0.5 });
    for (let t = -gw / 2 + 0.3; t <= gw / 2; t += 0.6) S.push(std(new THREE.BoxGeometry(0.08, gh - 1.2, 0.55).translate(t, 0, 0).rotateY(yaw).translate(gx + nx * 3.85, y0 + 0.6 + (gh - 1.2) / 2, gz + nz * 3.85), '#c7cbce'));
    S.push(std(new THREE.BoxGeometry(gw + 0.6, 0.5, 8).rotateY(yaw).translate(gx, y0 + gh + 0.25, gz), '#e4e5e3'));   // white roof edge
  }
  // the atrium roof: a long glazed vault along the building's axis
  const F = frame(ring), len = Math.min(70, F.L * 0.55), R = 8, segs = 10, P = [], N = [], UV = [];
  for (let i = 0; i < segs; i++) {
    const a0 = Math.PI * i / segs, a1 = Math.PI * (i + 1) / segs;
    const pt = (s, a) => { const [x, z] = F.world(s, Math.cos(a) * R); return [x, y0 + H + Math.sin(a) * R * 0.55, z]; };
    const q = [pt(-len / 2, a0), pt(len / 2, a0), pt(len / 2, a1), pt(-len / 2, a1)];
    const am = (a0 + a1) / 2, [nx, nz] = [-F.uz * Math.cos(am), F.ux * Math.cos(am)];
    for (const k of [0, 1, 2, 0, 2, 3]) { P.push(...q[k]); N.push(nx, Math.sin(am), nz); UV.push(NOGRID, NOGRID); }
  }
  S.push(tris(P, N, UV, '#a9b7bf'));
  for (let s = -len / 2; s <= len / 2; s += 4) {
    for (let i = 0; i < segs; i++) {
      const a = Math.PI * (i + 0.5) / segs, [x, z] = F.world(s, Math.cos(a) * R);
      S.push(std(new THREE.BoxGeometry(0.15, 0.15, R * Math.PI / segs).rotateX(a).rotateY(F.yaw).translate(x, y0 + H + Math.sin(a) * R * 0.55 + 0.1, z), '#e1e3e4'));
    }
  }
  const glassMat = gridMaterial({ cell: [1.8, 3.5], glass: [0.72, 0.58], frameHex: '#e2e1dc', glassHex: '#3c4852', lit: 0.4 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  return { object: group, solids };
}
