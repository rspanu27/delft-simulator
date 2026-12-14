// TU Delft Library (Mecanoo, 1997), Prometheusplein 1.
// From photos (Wikimedia Commons "TU Delft Library building"): a lawn that tilts up out of the ground into a sloping
// grass roof, edged by crisp white walls; the street side is a tall, leaning glass facade; a white cone pierces the
// roof, its lower part solid white, the top an open steel spire. People walk up the roof: so can the player.
// Footprint: OSM w60302729 (the slot in the outline is the entrance cut into the slope).
import * as THREE from 'three';
import { tris, NOGRID, std, merge, ccw, gridMaterial, cap } from './kit.js';
import { inside } from '../geom.js';

const WHITE = '#ecebe6', GRASS = '#7aab4e', GLASS = '#4b6577';

export default function library({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p]));
  // slope: rises toward the street-side (east) edge, the longest edge facing +x
  let east = 0, best = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = (b[1] - a[1]) / L; // outward normal x
    if (L * nx > best) { best = L * nx; east = i; }
  }
  const a = ring[east], b = ring[(east + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
  const sOf = p => p[0] * n[0] + p[1] * n[1];
  const s1 = sOf(a), s0 = Math.min(...ring.map(sOf)), HMAX = 12.5;
  const h = (x, z) => y0 + HMAX * Math.max(0, Math.min(1, (sOf([x, z]) - s0) / (s1 - s0)));

  const S = [], G = [];
  // the grass roof: the footprint triangulated, lifted onto the slope (finely enough to follow the slight curve)
  const roof = cap([ring], 0, GRASS);
  const p = roof.attributes.position;
  for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i)) + 0.02);
  roof.computeVertexNormals();
  S.push(roof);
  // light paths running up the roof
  const strip = (from, to, w, hex) => {
    const dx = to[0] - from[0], dz = to[1] - from[1], l = Math.hypot(dx, dz), ox = -dz / l * w / 2, oz = dx / l * w / 2, P = [], N = [], UV = [];
    const steps = 12;
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 1) / steps;
      const q = [[from[0] + dx * t0 - ox, from[1] + dz * t0 - oz], [from[0] + dx * t0 + ox, from[1] + dz * t0 + oz], [from[0] + dx * t1 + ox, from[1] + dz * t1 + oz], [from[0] + dx * t1 - ox, from[1] + dz * t1 - oz]];
      for (const j of [0, 1, 2, 0, 2, 3]) { const [x, z] = q[j]; P.push(x, h(x, z) + 0.06, z); N.push(0, 1, 0); UV.push(NOGRID, NOGRID); }
    }
    return tris(P, N, UV, hex);
  };
  let cx = 0, cz = 0; for (const q of ring) { cx += q[0]; cz += q[1]; } cx /= ring.length; cz /= ring.length;
  // the cone stands toward the high side, on the middle of the slope
  const coneX = cx * 0.35 + (a[0] + b[0]) / 2 * 0.65 - n[0] * 22, coneZ = cz * 0.35 + (a[1] + b[1]) / 2 * 0.65 - n[1] * 22;
  const lowTip = ring.reduce((m, q) => (sOf(q) < sOf(m) ? q : m), ring[0]);
  S.push(strip(lowTip, [coneX, coneZ], 2.2, '#c9c6b8'));

  // walls: white wedges rising with the slope, a white parapet; the east side is the leaning glass facade
  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % ring.length], ha = h(...p0), hb = h(...p1);
    if (ha - y0 < 0.05 && hb - y0 < 0.05) continue;
    const ln = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), nx = (p1[1] - p0[1]) / ln, nz = -(p1[0] - p0[0]) / ln;
    if (i === east) { // glass, leaning out 2.5 m at the top
      const lean = 2.5, P = [], N = [], UV = [];
      const q = [[p0[0], y0, p0[1], 0, 0], [p1[0], y0, p1[1], ln, 0], [p1[0] + nx * lean, hb, p1[1] + nz * lean, ln, hb - y0], [p0[0] + nx * lean, ha, p0[1] + nz * lean, 0, ha - y0]];
      const nn = new THREE.Vector3(nx * (ha - y0), lean, nz * (ha - y0)).normalize().multiplyScalar(-1).setY(0.2).normalize();
      for (const j of [0, 1, 2, 0, 2, 3]) { P.push(q[j][0], q[j][1], q[j][2]); N.push(nx, -0.15, nz); UV.push(q[j][3], q[j][4]); }
      G.push(tris(P, N, UV, '#dfe2e4'));
      // the roof edge overhangs to meet the leaning glass
      const P2 = [], N2 = [], U2 = [];
      const r = [[p0[0], ha + 0.02, p0[1]], [p1[0], hb + 0.02, p1[1]], [p1[0] + nx * lean, hb + 0.02, p1[1] + nz * lean], [p0[0] + nx * lean, ha + 0.02, p0[1] + nz * lean]];
      for (const j of [0, 2, 1, 0, 3, 2]) { P2.push(...r[j]); N2.push(0, 1, 0); U2.push(NOGRID, NOGRID); }
      S.push(tris(P2, N2, U2, GRASS));
      const r2 = r.map(v => [v[0], v[1] - 0.6, v[2]]);
      const P3 = [], N3 = [], U3 = [];
      for (const j of [0, 1, 2, 0, 2, 3]) { const v = [r2[3], r2[2], r[2], r[3]][j]; P3.push(...v); N3.push(nx, 0, nz); U3.push(NOGRID, NOGRID); }
      S.push(tris(P3, N3, U3, WHITE));
      continue;
    }
    const P = [], N = [], UV = [], par = 0.55;
    const q = [[p0[0], y0 - 0.2, p0[1]], [p1[0], y0 - 0.2, p1[1]], [p1[0], hb + par, p1[1]], [p0[0], ha + par, p0[1]]];
    for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...q[j]); N.push(nx, 0, nz); UV.push(NOGRID, NOGRID); }
    // parapet inner face and top
    const iq = [[p0[0] - nx * 0.3, ha, p0[1] - nz * 0.3], [p1[0] - nx * 0.3, hb, p1[1] - nz * 0.3], [p1[0] - nx * 0.3, hb + par, p1[1] - nz * 0.3], [p0[0] - nx * 0.3, ha + par, p0[1] - nz * 0.3]];
    for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...iq[j]); N.push(-nx, 0, -nz); UV.push(NOGRID, NOGRID); }
    const tq = [q[3], q[2], iq[2], iq[3]];
    for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...tq[j]); N.push(0, 1, 0); UV.push(NOGRID, NOGRID); }
    S.push(tris(P, N, UV, WHITE));
  }

  // the cone: a white frustum through the roof, then an open steel spire
  const cy = h(coneX, coneZ), R0 = 8.2, R1 = 5.0, HW = 10, apex = cy + 30;
  S.push(std(new THREE.CylinderGeometry(R1, R0, HW + 4, 28, 1, true).translate(coneX, cy - 2 + (HW + 4) / 2, coneZ), '#f1f0ec'));
  S.push(std(new THREE.CylinderGeometry(R1, R1, 0.3, 28).translate(coneX, cy + HW + 2 - 0.15, coneZ), '#5f6b73'));
  const topY = cy + HW + 2, spireN = 14;
  for (let k = 0; k < spireN; k++) {
    const ang = k / spireN * Math.PI * 2, x0 = coneX + Math.cos(ang) * R1, z0 = coneZ + Math.sin(ang) * R1;
    const A = new THREE.Vector3(x0, topY, z0), B = new THREE.Vector3(coneX, apex, coneZ), len = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(0.07, 0.09, len, 4);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    S.push(std(g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), '#d9dcde'));
  }
  for (const f of [0.25, 0.5, 0.75]) {
    const r = R1 * (1 - f), y = topY + (apex - topY) * f;
    S.push(std(new THREE.TorusGeometry(r, 0.06, 3, 20).rotateX(Math.PI / 2).translate(coneX, y, coneZ), '#d9dcde'));
  }

  const glassMat = gridMaterial({ cell: [1.5, 3.3], glass: [0.92, 0.88], frameHex: '#d6dadc', glassHex: GLASS, lit: 0.6, side: THREE.DoubleSide });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));

  const coneRing = Array.from({ length: 16 }, (_, k) => [coneX + Math.cos(k / 16 * Math.PI * 2) * (R0 - 0.3), coneZ + Math.sin(k / 16 * Math.PI * 2) * (R0 - 0.3)]);
  return {
    object: group,
    surface: (x, z) => (inside([ring], x, z) ? h(x, z) : null),
    solids: [{ id: 'library-cone', rings: [ccw(coneRing)], base: y0, top: apex, h: apex - y0 }],
    spots: { cone: [coneX, coneZ, cy] },
  };
}
