// Pulse (2018), the energy-neutral teaching building between Industrial Design and Mechanical Engineering.
// From photos (Wikimedia Commons "Pulse (TU Delft)"): a fully glazed, slightly recessed ground floor; above it two
// storeys wrapped in horizontal timber slats; "TU Delft" on the glass by the entrance.
// Footprint: OSM w385279659.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, offset, gridMaterial, withUV } from './kit.js';
import { wordmark } from '../sign.js';

export default function pulse({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [], L = [];
  const H = 12.5, GF = 4.4;
  G.push(walls(offset(ring, -0.9), y0, y0 + GF, '#5a5047', { gridY: y0 }));
  S.push(cap([ring], y0 + GF, '#8a6f55', true));
  L.push(walls(ring, y0 + GF, y0 + H, '#a67b52', { gridY: y0 + GF }));   // slats: the grid shader draws them
  S.push(cap([ring], y0 + H, '#7d7f80'));
  S.push(...band(ring, y0 + H - 0.1, y0 + H + 0.5, 0.08, '#8e6a47'));
  // "TU Delft" on the glass by the main entrance
  const [ex, ez] = [-210, -273];
  let best = null;
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, d = Math.hypot(mx - ex, mz - ez); if (!best || d < best.d) best = { d, a, b }; }
  if (best) {
    const { a, b } = best, len = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / len, nz = -(b[0] - a[0]) / len;
    const wm = wordmark({ ink: '#f3f3f1', accent: '#00A6D6', depth: 0.05, y0: 0, withFlame: false }), s = 0.55;
    const g = merge(wm.parts.map(withUV)).translate(-wm.total / 2, 0, 0).scale(s, s, s);
    g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(nz, 0, -nx), new THREE.Vector3(0, 1, 0), new THREE.Vector3(nx, 0, nz)).setPosition((a[0] + b[0]) / 2 - nx * 0.8, y0 + 1.6, (a[1] + b[1]) / 2 - nz * 0.8));
    S.push(g);
  }
  const glassMat = gridMaterial({ cell: [1.8, GF], glass: [0.96, 0.92], frameHex: '#2e2b28', glassHex: '#566770', lit: 0.6 });
  const slatMat = gridMaterial({ cell: [3.0, 0.55], glass: [1.0, 0.3], frameHex: '#b8895a', glassHex: '#4a3a2c', lit: 0.0 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat), new THREE.Mesh(merge(L), slatMat));
  void std;
  return { object: group };
}
