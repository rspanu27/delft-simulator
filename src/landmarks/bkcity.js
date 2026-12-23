// BK City, the Faculty of Architecture and the Built Environment (Julianalaan 134; built in the 1920s as the
// chemistry building, the "Rode Scheikunde").
// From photos (Wikimedia Commons "Julianalaan 134, Delft", 58 files): dark red-brown brick walls with tall white-framed
// windows in two tall storeys, stone trim and a stone cornice; above the cornice a low strip of windows whose frames are
// painted in bright colours (the faculty's signature); steep hipped slate roofs, with a pyramid on every wing end; a small
// copper-green cupola over the entrance; beside it the tall ribbed brick tower of the old boiler house with its green dome.
// Footprint: OSM w44383236; the chimney stands on the Ketelhuis (w44383240).
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, offset, gridMaterial, tris, NOGRID } from './kit.js';

const BRICK = '#573229', BRICK_D = '#42291f', STONE = '#c9bb9f', SLATE = '#4e545b', COPPER = '#6fa893', WHITE = '#ece8de';
const COLOURS = ['#e0402e', '#f2b632', '#2f8fd0', '#3fa35a', '#e5732a', '#8a5bb5', '#e85d9c', '#1fb3a6'];
const TOWER = [-196, -687];
// the building's own axes: a runs north-east along the long front, b south-east
const at = (a, b) => [-250 + 0.6402 * a + 0.7682 * b, -725 - 0.7682 * a + 0.6402 * b];
// every wing as a rectangle [a0, a1, b0, b1], read off the footprint; each gets a hipped roof and they run into each other
const WINGS = [[-92, -26, -24, -8.5], [-39, -26, -29, 74], [-26, 36, 4, 17], [-66, -39, 14, 28], [-94, -26, 51, 63], [36, 49, -29, 61], [36, 141.5, -24, -11.5], [82, 95, -24, 22], [49, 77, 28, 43]];
const PAVILIONS = [[-92, -79, -25, -6], [-39, -26, -29, -16], [-39, -26, 61, 74], [-94, -81, 37, 70], [36, 49, -29, -16], [36, 49, 48, 61], [128, 141.5, -25, -9], [-3, 13, 0, 18]];

export default function bkcity({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [], H = 11, EAVE = 12.5;
  G.push(walls(ring, y0, y0 + H, BRICK, { gridY: y0 + 0.9, cell: [2.35, 4.85], margin: 0.5, blank: 3 }));
  S.push(...band(ring, y0, y0 + 0.9, 0.12, '#6b5a4a'));
  S.push(...band(ring, y0 + 5.55, y0 + 5.8, 0.06, STONE), ...band(ring, y0 + H - 0.9, y0 + H - 0.25, 0.1, STONE), ...band(ring, y0 + H - 0.25, y0 + H + 0.1, 0.5, STONE));
  S.push(cap([offset(ring, 0.5)], y0 + H - 0.25, '#8d8068', true));
  // the strip above the cornice: glass between coloured frames, set back a little, under a white eave
  const strip = offset(ring, -0.35);
  S.push(walls(strip, y0 + H, y0 + EAVE, '#4d5962', { grid: false }));
  let k = 0;
  for (let i = 0; i < strip.length; i++) {
    const a = strip[i], b = strip[(i + 1) % strip.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1.5) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = uz, nz = -ux, n = Math.max(1, Math.round(L / 1.15)), yaw = Math.atan2(nx, nz);
    for (let j = 0; j <= n; j++) S.push(std(new THREE.BoxGeometry(0.2, EAVE - H, 0.3).rotateY(yaw).translate(a[0] + ux * L * j / n + nx * 0.06, y0 + (H + EAVE) / 2, a[1] + uz * L * j / n + nz * 0.06), COLOURS[(k++ * 5 + i) % COLOURS.length]));
  }
  S.push(...band(strip, y0 + H + 0.08, y0 + H + 0.24, 0.16, WHITE), ...band(strip, y0 + EAVE - 0.18, y0 + EAVE + 0.08, 0.6, WHITE), cap([offset(strip, 0.6)], y0 + EAVE - 0.18, WHITE, true));
  // hipped slate roofs, standing seams and all in one pitch so that crossing wings meet in clean valleys
  const hip = ([a0, a1, b0, b1], rise, base, o = 0.35) => {
    a0 -= o; a1 += o; b0 -= o; b1 += o;
    const long = a1 - a0 >= b1 - b0, w = Math.min(a1 - a0, b1 - b0) / 2, ma = (a0 + a1) / 2, mb = (b0 + b1) / 2;
    const p = (a, b, y) => { const [x, z] = at(a, b); return [x, y0 + base + y, z]; };
    const r0 = long ? p(a0 + w, mb, rise) : p(ma, b0 + w, rise), r1 = long ? p(a1 - w, mb, rise) : p(ma, b1 - w, rise);
    const c = [p(a0, b0, 0), p(a1, b0, 0), p(a1, b1, 0), p(a0, b1, 0)];
    const faces = long ? [[c[0], c[1], r1, r0], [c[2], c[3], r0, r1], [c[1], c[2], r1], [c[3], c[0], r0]] : [[c[1], c[2], r1, r0], [c[3], c[0], r0, r1], [c[0], c[1], r0], [c[2], c[3], r1]];
    faces.forEach((f, i) => {
      const V = f.map(q => new THREE.Vector3(...q)), n = V[1].clone().sub(V[0]).cross(V[2].clone().sub(V[0])).normalize(); if (n.y < 0) n.negate();
      const P = [], N = [], U = []; for (let j = 1; j < V.length - 1; j++) for (const q of [f[0], f[j], f[j + 1]]) { P.push(...q); N.push(n.x, n.y, n.z); U.push(NOGRID, NOGRID); }
      S.push(tris(P, N, U, i % 2 ? SLATE : '#555b62'));
    });
    return [r0, r1];
  };
  for (const w of WINGS) hip(w, Math.min(w[1] - w[0], w[3] - w[2]) / 2 * 0.86, EAVE);
  for (const w of PAVILIONS) hip(w, 8.2, EAVE + 0.02, 0.42);
  // anything the rectangles miss (bays, stair corners) gets a flat lead roof at the eaves
  S.push(cap([strip], y0 + EAVE + 0.05, '#6b7075'));

  // the entrance bay toward Julianalaan: three stone arches, tall windows above, and the cupola on its roof
  {
    const yaw = Math.atan2(-0.7682, -0.6402), put = (g, a, b, y, c, glow = 0) => { const [x, z] = at(a, b); S.push(std(g.rotateY(yaw).translate(x, y0 + y, z), c, glow)); };
    for (const q of [-1, 0, 1]) {
      const a = 5 + q * 4;
      put(new THREE.BoxGeometry(2.9, 3.9, 0.9), a, 0.5, 1.95, STONE); put(new THREE.BoxGeometry(2.0, 2.7, 0.06), a, 0.03, 1.45, '#4a2a1c');
      for (const d of [-0.5, 0.5]) { put(new THREE.BoxGeometry(0.72, 1.5, 0.05), a + d, 0.0, 1.95, '#ffdf9e', 0.45); put(new THREE.BoxGeometry(0.05, 1.5, 0.05), a + d, -0.02, 1.95, '#4a2a1c'); put(new THREE.BoxGeometry(0.72, 0.05, 0.05), a + d, -0.02, 1.95, '#4a2a1c'); put(new THREE.BoxGeometry(0.05, 0.34, 0.08), a + d * 0.2, -0.05, 1.35, '#c9a25a'); }
      put(new THREE.CylinderGeometry(1.0, 1.0, 0.06, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), a, 0.03, 2.8, '#4a2a1c'); put(new THREE.CylinderGeometry(0.84, 0.84, 0.06, 16, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2), a, 0.01, 2.84, '#ffdf9e', 0.45);
    }
    for (let i = 0; i < 3; i++) put(new THREE.BoxGeometry(14 - i, 0.16, 0.45), 5, -0.95 + i * 0.4, 0.08 + i * 0.16, '#9b9184');
    const [x, z] = at(5, 9), t = y0 + EAVE + 7.4;
    S.push(std(new THREE.CylinderGeometry(1.25, 1.4, 2.0, 8).translate(x, t + 1, z), WHITE), std(new THREE.CylinderGeometry(1.6, 1.6, 0.2, 8).translate(x, t + 2.1, z), COPPER));
    S.push(std(new THREE.SphereGeometry(1.4, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, t + 2.2, z), COPPER), std(new THREE.CylinderGeometry(0.05, 0.05, 1.8, 5).translate(x, t + 4.4, z), COPPER));
  }
  // the boiler-house tower: a square shaft with ribs that rise into pinnacles, a stepped octagon and a green dome
  {
    const [x, z] = TOWER, h = 40, turn = Math.atan2(0.6402, -0.7682), g = (q, c, dx = 0, y = 0, dz = 0) => S.push(std(q.translate(dx, y, dz).rotateY(turn).translate(x, y0, z), c));
    g(new THREE.BoxGeometry(6.0, h, 6.0), BRICK_D, 0, h / 2); g(new THREE.BoxGeometry(7.4, 6, 7.4), BRICK_D, 0, 3); g(new THREE.BoxGeometry(7.6, 0.4, 7.6), STONE, 0, 6.1);
    for (const sd of [-1, 1]) for (let i = 0; i < 6; i++) {
      const o = -2.75 + i * 1.1, corner = i === 0 || i === 5, top = corner ? h + 1.9 : h + (i % 2 ? 0.5 : 0.9), w = corner ? 0.95 : 0.42;
      g(new THREE.BoxGeometry(w, top - 6, 0.55), '#4c3026', o, (top + 6) / 2, sd * 3.15); g(new THREE.BoxGeometry(0.55, top - 6, w), '#4c3026', sd * 3.15, (top + 6) / 2, o);
    }
    for (const y of [h - 5.5, h - 0.6]) g(new THREE.BoxGeometry(6.8, 0.3, 6.8), '#7c6a56', 0, y);
    g(new THREE.CylinderGeometry(2.7, 2.9, 3.4, 8), BRICK_D, 0, h + 1.7); g(new THREE.CylinderGeometry(2.95, 2.95, 0.35, 8), STONE, 0, h + 3.5);
    g(new THREE.SphereGeometry(2.65, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 1.05, 1), COPPER, 0, h + 3.65); g(new THREE.CylinderGeometry(0.3, 0.4, 0.8, 8), COPPER, 0, h + 6.7);
  }
  const glassMat = gridMaterial({ cell: [2.35, 4.85], glass: [0.6, 0.8], frameHex: WHITE, glassHex: '#3a444c', lit: 0.45, bars: [2, 4], deep: 0.22, brick: true });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  const arches = [-1, 0, 1].map(q => { const a = 5 + q * 4; return { id: `bk-arch${q}`, rings: [ccw([at(a - 1.45, -0.05), at(a + 1.45, -0.05), at(a + 1.45, 1), at(a - 1.45, 1)])], base: y0, top: y0 + 3.9, h: 3.9 }; });
  return { object: group, solids: [...arches, { id: 'bk-chimney', rings: [ccw([[TOWER[0] - 3, TOWER[1] - 3], [TOWER[0] + 3, TOWER[1] - 3], [TOWER[0] + 3, TOWER[1] + 3], [TOWER[0] - 3, TOWER[1] + 3]])], base: y0, top: y0 + 44, h: 44 }] };
}
