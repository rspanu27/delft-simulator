// Civil Engineering and Geosciences (Building 23, Stevinweg 1, 1975).
// From photos (Wikimedia Commons "Gebouw voor Civiele Techniek"): a long seven-storey slab striped with ribbon
// windows between brown-grey exposed-aggregate spandrels, lower wings along its west side, a 24 m block at the
// north end; the big "23" by the entrance.
// Footprint: OSM w253721837; heights from its building parts (wings 10 m, north block 24 m, slab 26.7 m).
import * as THREE from 'three';
import { walls, cap, band, merge, ccw, offset, gridMaterial, std } from './kit.js';

const SPANDREL = '#7c6f63';
const U = [0.396, 0.918], V = [0.918, -0.396];
const at = (t, s) => [U[0] * t + V[0] * s, U[1] * t + V[1] * s];
const NORTH = [[75.0, -59.9], [76.7, -56.0], [59.0, -48.4], [57.3, -52.4], [55.6, -51.7], [41.0, -85.6], [62.3, -94.7], [77.0, -60.8]];

export default function citg({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [];
  const slab = ccw([at(-22, 72.2), at(168, 72.2), at(168, 94.4), at(-22, 94.4)]);
  const north = offset(NORTH, 0.15);
  const block = (r, h) => {
    G.push(walls(r, y0, y0 + h, SPANDREL, { gridY: y0 + 0.3 }));
    S.push(cap([r], y0 + h, '#8b8b88'));
    S.push(...band(r, y0 + h, y0 + h + 0.8, 0.1, '#9c9184'));
  };
  block(ring, 10);
  block(slab, 26.7);
  block(north, 24);
  // the "23" by the entrance, on the slab's west face near the north end
  const [ex, ez] = at(10, 71.6), yaw = Math.atan2(-V[0], -V[1]);
  S.push(std(new THREE.BoxGeometry(2.4, 3.4, 0.3).rotateY(yaw).translate(ex, y0 + 4.5, ez), '#2a2730'));
  for (const [dx, w, h, y] of [[-0.55, 0.7, 0.18, 1.2], [0.55, 0.7, 0.18, 1.2]]) S.push(std(new THREE.BoxGeometry(w, h, 0.1).rotateY(yaw).translate(ex + Math.cos(yaw) * dx - V[0] * 0.2, y0 + 3.3 + y, ez - Math.sin(yaw) * dx - V[1] * 0.2), '#e94c8a'));
  const glassMat = gridMaterial({ cell: [1.5, 3.6], glass: [0.96, 0.42], frameHex: '#d6d3cc', glassHex: '#37434c', lit: 0.4 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  return { object: group };
}
