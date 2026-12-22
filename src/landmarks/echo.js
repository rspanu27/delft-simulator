// Echo (UNStudio, 2022), Van Mourik Broekmanweg 5: the energy-positive inter-faculty teaching building.
// From photos (the architects' own and Wikimedia Commons "Echo building (Delft University of Technology)"): two tall
// storeys of clear glass between thin, nearly black floor edges, over a ground floor set well back behind glass: warm
// timber inside, ribs that rise off the inner walls and bend out along the ceiling like branches. The first floor and
// the blade-thin roof reach out furthest; fine steel cables run between them with climbers growing up from below.
// A dark portal on the long sides, a round slatted timber wall beside it, solar panels in rows on top.
// Footprint: OSM w886526035.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, offset, frame, placeIn, gridMaterial, clearGlass, mullions, stick, skirt } from './kit.js';

const DARK = '#212427', TIMBER = ['#c1915c', '#b5834e', '#cb9d69'];

export default function echo({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [];
  const F1 = 5.0, F2 = 9.6, TOP = 14.2, gr = offset(ring, -1.6), F = frame(ring);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---- the ground floor: a real room behind clear glass
  S.push(cap([offset(ring, 2.3)], y0 + 0.035, '#8f8d88'), ...band(gr, y0 - 0.05, y0 + 0.16, 0.05, '#77756f', false), cap([gr], y0 + 0.12, '#a99a83'), cap([gr], y0 + F1 - 0.36, '#a47c4c', true));
  const glass = clearGlass(gr, y0 + 0.16, y0 + F1 - 0.36); S.push(...mullions(gr, y0 + 0.12, y0 + F1 - 0.36, 1.5, DARK, { rails: [y0 + 0.2, y0 + 3.0, y0 + F1 - 0.42] }));
  const sa = -F.L / 2 + 10, sb = F.L / 2 - 12, ta = -F.W / 2 + 8.5, tb = F.W / 2 - 8.5, core = F.rect(sa, sb, ta, tb), hc = F1 - 0.36;
  S.push(walls(core, y0, y0 + hc, '#8a6038', { grid: false }));
  const rib = (s, t, os, ot, k) => { // one rib: up the wall, then out along the ceiling
    const P = (o, y) => { const [x, z] = F.world(s + os * o, t + ot * o); return [x, y0 + y, z]; }, side = [F.ux * ot * -1 + F.vx * os, 0, F.uz * ot * -1 + F.vz * os], hex = TIMBER[k % 3], N = 5, reach = 3.4 + 0.5 * Math.sin(k * 0.55);
    S.push(stick(P(0.12, 0.1), P(0.12, 1.5), 0.09, 0.24, hex, side, 0.18));
    for (let i = 0; i < N; i++) { const a = i / N * Math.PI / 2, b = (i + 1) / N * Math.PI / 2, q = e => P(0.12 + reach * (1 - Math.cos(e)), 1.5 + (hc - 1.62) * Math.sin(e)); S.push(stick(q(a), q(b), 0.09, 0.24, hex, side, 0.18)); }
  };
  let k = 0; for (let s = sa; s <= sb; s += 1.3) { rib(s, ta, 0, -1, k); rib(s, tb, 0, 1, k++); } for (let t = ta + 1; t < tb; t += 1.3) { rib(sa, t, -1, 0, k); rib(sb, t, 1, 0, k++); }
  for (let i = 0; i < 26; i++) { // tables with stools between the glass and the timber
    const s = -F.L / 2 + 6 + (i >> 1) * (F.L - 14) / 12, t = (i & 1 ? 1 : -1) * (F.W / 2 - 4.4), [x, z] = F.world(s, t); if (Math.abs(s) < 5) continue;
    S.push(std(new THREE.CylinderGeometry(0.5, 0.5, 0.05, 14).translate(x, y0 + 0.85, z), '#e2ddd0'), std(new THREE.CylinderGeometry(0.04, 0.04, 0.75, 6).translate(x, y0 + 0.48, z), DARK));
    for (let j = 0; j < 3; j++) { const a = i + j * 2.1; S.push(std(new THREE.CylinderGeometry(0.17, 0.15, 0.42, 8).translate(x + Math.cos(a) * 0.85, y0 + 0.33, z + Math.sin(a) * 0.85), ['#c56a3c', '#3f6f72', '#d9b25a'][(i + j) % 3])); }
    if (i % 2) S.push(std(new THREE.CylinderGeometry(0.28, 0.4, 0.22, 12).translate(x, y0 + 3.3, z), '#fff1d2', 1.3));
  }

  // ---- the two entrances, where the paths arrive, each with its portal and the round timber wall beside it
  for (const [sx, sz] of [[234, -38], [268, -50]]) {
    const [s, tt] = F.local(sx, sz), sg = Math.sign(tt), t = sg * (F.W / 2 - 1.6), B = (l, h, d, ds, y, dt, hex, glow) => S.push(placeIn(F, std(new THREE.BoxGeometry(l, h, d), hex, glow), s + ds, t + sg * dt, y0 + y));
    for (const e of [-1, 1]) B(0.3, 3.4, 1.3, e * 3.1, 1.75, 0.15, DARK); B(6.5, 0.32, 1.3, 0, 3.5, 0.15, DARK); for (const e of [-1.5, 0, 1.5]) B(0.07, 3.2, 0.1, e, 1.7, 0.05, '#3a3e42'); for (const e of [-0.12, 0.12]) B(0.03, 1.1, 0.05, e, 1.25, 0.16, '#c9ccce'); B(5.8, 0.03, 1.4, 0, 0.17, 0.9, '#55585a');
    const R = 3.6, cs = s + 8.6 * sg, ct = t - sg * 4.6; for (let i = 0; i < 44; i++) { const a = i / 44 * Math.PI * 2, [x, z] = F.world(cs + Math.cos(a) * R, ct + Math.sin(a) * R); S.push(std(new THREE.BoxGeometry(0.16, hc - 0.1, 0.3).rotateY(-a - Math.atan2(F.uz, F.ux)).translate(x, y0 + hc / 2 + 0.05, z), TIMBER[i % 3], 0.2)); }
    S.push(placeIn(F, std(new THREE.CylinderGeometry(R - 0.1, R - 0.1, hc - 0.1, 24, 1, true), '#7d5833'), cs, ct, y0 + hc / 2 + 0.05));
  }

  // ---- the first floor's broad edge, warm underneath, and the thin edge of the second
  const e1 = offset(ring, 2.7), e2 = offset(ring, 1.0);
  S.push(skirt(gr, y0 + F1 - 0.36, e1, y0 + F1 - 0.12, '#94703f'), walls(e1, y0 + F1 - 0.12, y0 + F1 + 0.1, DARK, { grid: false }), cap([e1], y0 + F1 + 0.1, '#4a4e51'));
  S.push(cap([e2], y0 + F2 - 0.16, '#2e3235', true), walls(e2, y0 + F2 - 0.16, y0 + F2 + 0.12, DARK, { grid: false }), cap([e2], y0 + F2 + 0.12, '#4a4e51'), ...band(offset(ring, 0.05), y0 + F1 + 0.1, y0 + F1 + 0.4, 0.04, DARK), ...band(offset(ring, 0.05), y0 + F2 - 0.75, y0 + F2 - 0.16, 0.05, '#2b2f32', false));
  for (const [b, t] of [[F1 + 0.1, F2 - 0.16], [F2 + 0.12, TOP]]) G.push(walls(ring, y0 + b, y0 + t, '#4c4f50', { gridY: y0 + b }));

  // ---- the roof: a blade, dark underneath, with a light line along its edge
  const roofR = offset(ring, 3.2);
  S.push(skirt(offset(ring, 0.5), y0 + TOP - 0.45, roofR, y0 + TOP + 0.12, '#26292c'), cap([offset(ring, 0.5)], y0 + TOP - 0.45, '#26292c', true), walls(roofR, y0 + TOP + 0.12, y0 + TOP + 0.42, DARK, { grid: false }), cap([roofR], y0 + TOP + 0.42, '#55595c'), ...band(roofR, y0 + TOP + 0.36, y0 + TOP + 0.45, 0.03, '#8b9094'));
  for (let s = -F.L / 2 + 5; s < F.L / 2 - 14; s += 1.75) S.push(placeIn(F, std(new THREE.BoxGeometry(1.25, 0.05, F.W - 9).rotateZ(0.16).translate(0, 0.24, 0), s % 3.5 < 1.75 ? '#1f3052' : '#24375c'), s, 0, y0 + TOP + 0.42));

  // ---- cables from the roof edge to the first floor, climbers on some of them
  const rod = offset(ring, 2.45), y1 = y0 + F1 + 0.1, y2 = y0 + TOP + 0.05;
  for (let i = 0; i < rod.length; i++) {
    const a = rod[i], b = rod[(i + 1) % rod.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 1.0);
    for (let j = 0; j < n; j++) { const f = (j + 0.5) / n, x = a[0] + (b[0] - a[0]) * f, z = a[1] + (b[1] - a[1]) * f; S.push(std(new THREE.CylinderGeometry(0.017, 0.017, y2 - y1, 3, 1, true).translate(x, (y1 + y2) / 2, z), '#7d8286'));
      if (rnd() < 0.34) for (let h = 0.15, top = 0.7 + rnd() * rnd() * 5; h < top; h += 0.24) { const r = 0.09 + rnd() * 0.12; S.push(std(new THREE.OctahedronGeometry(r).rotateY(rnd() * 3).translate(x + (rnd() - 0.5) * 0.2, y1 + h, z + (rnd() - 0.5) * 0.2), ['#5f8a3f', '#4d7a35', '#7a9c4c'][Math.floor(rnd() * 3)])); } }
  }
  const glassMat = gridMaterial({ cell: [1.5, 4.7], glass: [0.965, 0.95], frameHex: '#2b2f32', glassHex: '#7d9aa1', lit: 0.75, room: [3.0, 4.4] });
  const group = new THREE.Group(); group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat), glass);
  return { object: group, solids: [{ id: 'echo-roof', rings: [roofR], base: y0 + TOP - 0.5, top: y0 + TOP + 0.7, h: 1.2 }] };
}
