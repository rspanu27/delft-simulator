// Industrial Design Engineering (Building 32, Landbergstraat 15).
// From photos (Wikimedia Commons "Landbergstraat 15, Delft"): a pale grey block with a regular window grid; at the
// entrance over the pond a bright blue panelled volume with dark window slots beside a glass hall shaded by silver
// horizontal louvres; inside, a big daylit atrium under a steel roof.
// Footprint: OSM w775124204.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, frame, gridMaterial, tris, NOGRID, passageParts } from './kit.js';

const GREY = '#d9d8d3', BLUE = '#2f5fae';

export default function ide({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [], H = 16;
  G.push(walls(ring, y0, y0 + H, GREY, { gridY: y0 + 0.5, passages: { list: building.passages, base: y0 } }));
  S.push(...passageParts([ring], building.passages, y0 - 0.3, y0, '#a9a8a2'));
  S.push(cap([ring], y0 + H, '#8d9093'));
  S.push(...band(ring, y0 + H, y0 + H + 0.7, 0.12, '#e8e7e2'));

  // the blue entrance volume on the longest east-facing wall, with the louvred glass hall beside it
  let best = null;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
    if (nx > 0.6 && (!best || L > best.L)) best = { a, b, L, nx, nz };
  }
  if (best) {
    const { a, b, L, nx, nz } = best, tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, yaw = Math.atan2(nx, nz);
    const at = (t, o) => [a[0] + tx * t + nx * o, a[1] + tz * t + nz * o];
    const bw = Math.min(26, L * 0.45), [bx, bz] = at(L * 0.3, 2.5);
    S.push(std(new THREE.BoxGeometry(bw, 10, 5).rotateY(yaw).translate(bx, y0 + 5, bz), BLUE));
    for (let r = 0; r < 3; r++) S.push(std(new THREE.BoxGeometry(bw * 0.8, 0.55, 5.1).rotateY(yaw).translate(bx, y0 + 2.4 + r * 2.8, bz), '#1d2633'));
    // glass hall with silver louvres
    const gw = Math.min(22, L * 0.4), [gx, gz] = at(L * 0.72, 3.5);
    G.push(std(new THREE.BoxGeometry(gw, 12, 7).rotateY(yaw).translate(gx, y0 + 6, gz), '#8a9aa3', 0));
    for (let k = 0; k < 14; k++) S.push(std(new THREE.BoxGeometry(gw + 0.4, 0.12, 0.7).rotateY(yaw).translate(gx + nx * 3.7, y0 + 1.5 + k * 0.78, gz + nz * 3.7), '#c7cbce'));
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
  return { object: group };
}
