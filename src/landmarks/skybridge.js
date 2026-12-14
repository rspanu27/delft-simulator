// The glass skybridges at Civil Engineering (over Stevinweg and Pieter Calandweg). From the user's street-level
// photos: a long glass tube on a dark deck, red steel trusses zig-zagging inside the glass, carried on red columns.
// Footprints: OSM w968533578, w968533580 (building:min_level 1); you can walk and cycle underneath.
import * as THREE from 'three';
import { std, walls, cap, merge, ccw, frame, gridMaterial } from './kit.js';

const RED = '#c4472f';

export default function skybridge({ building, solidMat }) {
  const ring = ccw(building.rings[0].map(p => [...p])), F = frame(ring), S = [], G = [];
  const y0 = building.base + (building.mh || 3.6) + 1.2, y1 = Math.max(y0 + 3.6, building.top), h = y1 - y0;
  const rect = F.rect(-F.L / 2, F.L / 2, -F.W / 2, F.W / 2);
  G.push(walls(rect, y0 + 0.5, y1 - 0.3, '#3b4148', { gridY: y0 + 0.5 }));
  S.push(walls(rect, y0, y0 + 0.5, '#33373c', { grid: false }), cap([rect], y0, '#2b2e32', true), cap([rect], y0 + 0.5, '#5d5a55'));
  S.push(walls(rect, y1 - 0.3, y1, '#3a3e43', { grid: false }), cap([rect], y1, '#4d5156'));
  // trusses: a red zig-zag inside each long glass wall
  const bay = 3.2, n = Math.max(1, Math.round(F.L / bay)), b = F.L / n;
  for (const t of [-F.W / 2 + 0.35, F.W / 2 - 0.35]) {
    for (let k = 0; k < n; k++) {
      const s0 = -F.L / 2 + k * b, up = k % 2 === 0;
      const [x0, z0] = F.world(s0, t), [x1, z1] = F.world(s0 + b, t);
      const A = new THREE.Vector3(x0, up ? y0 + 0.5 : y1 - 0.3, z0), B = new THREE.Vector3(x1, up ? y1 - 0.3 : y0 + 0.5, z1);
      const g = new THREE.BoxGeometry(0.22, A.distanceTo(B), 0.22);
      g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
      S.push(std(g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), RED));
    }
    for (const y of [y0 + 0.6, y1 - 0.4]) { const [x, z] = F.world(0, t); S.push(std(new THREE.BoxGeometry(F.L, 0.2, 0.2).rotateY(F.yaw - Math.PI / 2).translate(x, y, z), RED)); }
  }
  // red columns at both ends
  for (const s of [-F.L / 2 + 0.6, F.L / 2 - 0.6]) for (const t of [-F.W / 2 + 0.4, F.W / 2 - 0.4]) {
    const [x, z] = F.world(s, t); S.push(std(new THREE.BoxGeometry(0.5, y0 - building.base, 0.5).translate(x, building.base + (y0 - building.base) / 2, z), RED));
  }
  const glassMat = gridMaterial({ cell: [b / 2, h], glass: [0.94, 0.9], frameHex: '#2f3337', glassHex: '#6f8894', lit: 0.8 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  void h;
  return { object: group };
}
