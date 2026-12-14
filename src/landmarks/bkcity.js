// BK City, the Faculty of Architecture and the Built Environment (Julianalaan 134; built in the 1920s as the
// chemistry building, the "Rode Scheikunde").
// From photos (Wikimedia Commons "Julianalaan 134, Delft", 58 files): dark red-brown brick walls with tall white-framed
// windows and stone trim; steep slate mansard roofs; a band of brightly coloured window frames under the eaves (the
// faculty's signature); a copper-green cupola over the entrance pavilion; beside it the tall square brick chimney of
// the old boiler house.
// Footprint: OSM w44383236; the chimney stands on the Ketelhuis (w44383240).
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, offset, gridMaterial, tris, NOGRID } from './kit.js';

const BRICK = '#6f3a2c', STONE = '#d8d0bf', SLATE = '#4b5056';
const COLOURS = ['#e0402e', '#f2b632', '#2f8fd0', '#3fa35a', '#e5732a', '#8a5bb5', '#e85d9c', '#1fb3a6'];
const CHIMNEY = [-196, -687], CUPOLA = [-246, -728];

export default function bkcity({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [], H = 14;
  G.push(walls(ring, y0, y0 + H, BRICK, { gridY: y0 + 0.4 }));
  S.push(...band(ring, y0, y0 + 0.9, 0.1, '#5c3127'));
  S.push(...band(ring, y0 + H - 0.5, y0 + H, 0.2, STONE));
  // the colourful window band just under the eaves
  let k = 0;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 2) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = uz, nz = -ux;
    for (let t = 1; t < L - 0.6; t += 1.7) {
      const x = a[0] + ux * (t + 0.6) + nx * 0.06, z = a[1] + uz * (t + 0.6) + nz * 0.06;
      S.push(std(new THREE.BoxGeometry(1.2, 0.9, 0.08).rotateY(Math.atan2(nx, nz)).translate(x, y0 + H - 1.25, z), COLOURS[(k++ * 7 + i) % COLOURS.length]));
    }
  }
  // mansard: a steep slate slope from the eaves to a flat top set 2 m in
  const inner = offset(ring, -2.0), top = y0 + H + 4.2, P = [], N = [], U = [];
  for (let i = 0; i < ring.length; i++) {
    const j = (i + 1) % ring.length, q = [[ring[i][0], y0 + H, ring[i][1]], [ring[j][0], y0 + H, ring[j][1]], [inner[j][0], top, inner[j][1]], [inner[i][0], top, inner[i][1]]];
    const e1 = new THREE.Vector3(q[1][0] - q[0][0], 0, q[1][2] - q[0][2]), e2 = new THREE.Vector3(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]);
    const n = e1.cross(e2).normalize(); if (n.y < 0) n.negate();
    for (const v of [0, 1, 2, 0, 2, 3]) { P.push(...q[v]); N.push(n.x, n.y, n.z); U.push(NOGRID, NOGRID); }
  }
  S.push(tris(P, N, U, SLATE));
  S.push(cap([inner], top, '#5a5f65'));
  // the boiler-house chimney
  {
    const [x, z] = CHIMNEY, h = 44;
    S.push(std(new THREE.BoxGeometry(4.6, h, 4.6).translate(x, y0 + h / 2, z), '#5e3226'));
    S.push(std(new THREE.BoxGeometry(5.2, 1.4, 5.2).translate(x, y0 + h - 0.7, z), '#4d2a20'));
    for (const s of [-1, 1]) for (const ax of ['x', 'z']) S.push(std(new THREE.BoxGeometry(ax === 'x' ? 0.6 : 4.7, h - 6, ax === 'x' ? 4.7 : 0.6).translate(x + (ax === 'x' ? s * 1.4 : 0), y0 + (h - 6) / 2 + 2, z + (ax === 'z' ? s * 1.4 : 0)), '#542c21'));
  }
  // the entrance pavilion with its copper cupola
  {
    const [x, z] = CUPOLA;
    S.push(std(new THREE.ConeGeometry(6.5, 5, 4).rotateY(Math.PI / 4 + 0.7).translate(x, y0 + H + 2.5, z), SLATE));
    S.push(std(new THREE.CylinderGeometry(1.5, 1.7, 2.6, 8).translate(x, y0 + H + 5.6, z), '#e9e4d8'));
    S.push(std(new THREE.SphereGeometry(1.8, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y0 + H + 6.9, z), '#5f9c88'));
    S.push(std(new THREE.CylinderGeometry(0.06, 0.06, 2.2, 5).translate(x, y0 + H + 9.4, z), '#5f9c88'));
  }
  const glassMat = gridMaterial({ cell: [2.2, 4.4], glass: [0.6, 0.66], frameHex: '#ece8de', glassHex: '#2f363d', lit: 0.45 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  return { object: group, solids: [{ id: 'bk-chimney', rings: [ccw([[CHIMNEY[0] - 2.3, CHIMNEY[1] - 2.3], [CHIMNEY[0] + 2.3, CHIMNEY[1] - 2.3], [CHIMNEY[0] + 2.3, CHIMNEY[1] + 2.3], [CHIMNEY[0] - 2.3, CHIMNEY[1] + 2.3]])], base: y0, top: y0 + 44, h: 44 }] };
}
