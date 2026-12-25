// The glass skybridges at Civil Engineering (over Stevinweg and Pieter Calandweg). From the user's street-level
// photos: a long glass tube on a dark deck, red steel trusses zig-zagging inside the glass, carried on red columns.
// Footprints: OSM w968533578, w968533580 (building:min_level 1); you can walk and cycle underneath.
import * as THREE from 'three';
import { std, walls, cap, merge, ccw, frame, gridMaterial, clearGlass, boxGeo } from './kit.js';
import { edgeOf, placer } from './detail.js';

import { post } from '../geom.js';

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
    for (const y of [y0 + 0.6, y1 - 0.4]) { const [x, z] = F.world(0, t); S.push(std(boxGeo(F.L, 0.2, 0.2).rotateY(F.yaw - Math.PI / 2).translate(x, y, z), RED)); }
  }
  // red columns at both ends
  const solids = [];
  for (const s of [-F.L / 2 + 0.6, F.L / 2 - 0.6]) for (const t of [-F.W / 2 + 0.4, F.W / 2 - 0.4]) {
    const [x, z] = F.world(s, t); S.push(std(boxGeo(0.5, y0 - building.base, 0.5).translate(x, building.base + (y0 - building.base) / 2, z), RED)); solids.push(post('bridge-column', x, z, 0.25, building.base, y0 - building.base));
  }
  const glassMat = gridMaterial({ cell: [b / 2, h], glass: [0.94, 0.9], frameHex: '#2f3337', glassHex: '#6f8894', lit: 0.8 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  void h;
  return { object: group, solids };
}

// The covered footbridge from Applied Sciences to the first floor of the Aula, over the road, the cycle path and the path
// (OSM w910108086: 4 m up, 7 m high). The map ends it at the outline of the Aula's upper floor; the heavy wall of the first
// floor lies 2 m further back, so it runs on until it meets that; its floor lies level with the foyer. A concrete trough with a band of glass between brown posts and a flat roof.
export const aulaBridge = ctx => {
  const a = [14.95, -294.75], b = [4.2, -319.55], k = 1 + 2.35 / Math.hypot(b[0] - a[0], b[1] - a[1]);
  return footbridge(ctx, a, [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k], { W: 1.25, LO: 4.45, TOP: 7.12, side: '#aba294', roof: '#b9b1a3', post: ['#8f4a30', '#a4583a'] });
};
// The footbridge between Applied Sciences and the Van Leeuwenhoek Laboratory over Van der Waalsweg (OSM w404284711: from 4 to
// 7 m). The map also lets the laboratory itself reach over the road there; campus.js leaves that piece off.
export const labBridge = ctx => footbridge(ctx, [101.75, -190.5], [113.65, -195.8], { W: 1.5, LO: 4, TOP: 7, side: '#a4aaae', roof: '#8c9296', post: ['#5d6569', '#5d6569'] });

// a covered bridge from a to b: a trough with a band of glass between posts, and a flat roof. W half its width, LO and TOP its heights
function footbridge({ building, solidMat }, a, b, { W, LO, TOP, side, roof, post }) {
  const y0 = building.base, S = [], G = [], e = edgeOf(a, b), put = placer(S, e, y0), L = e.L, m = L / 2;
  building.mh = LO; building.minY = y0 + LO; delete building.passages; // people pass underneath
  put(m, 0, LO + 0.2, L, 0.4, W * 2, side); put(m, 0, TOP - 0.14, L, 0.28, W * 2 + 0.3, roof); put(m, 0, TOP + 0.02, L, 0.04, W * 2, '#6d6f70'); put(m, 0, LO + 0.43, L, 0.06, W * 2 - 0.4, '#5d5a55'); put(m, 0, TOP - 0.31, L, 0.06, 0.16, '#fff0cf', 0.9);
  for (const s of [-1, 1]) { put(m, s * (W - 0.1), LO + 0.65, L, 0.9, 0.2, side); put(m, s * (W + 0.02), LO + 1.13, L, 0.08, 0.12, post[0]); const [x, z] = e.at(m, s * (W - 0.1)), h = TOP - 0.28 - LO - 1.1; G.push(std(boxGeo(L, h, 0.02).rotateY(e.yaw).translate(x, y0 + LO + 1.1 + h / 2, z), '#a9c4c6')); for (let q = 0; q <= Math.round(L / 1.62); q++) put(L * q / Math.round(L / 1.62), s * (W - 0.06), (LO + 1.1 + TOP - 0.28) / 2, 0.22, h, 0.18, post[q % 3 ? 0 : 1]); }
  const g = new THREE.Group(); g.add(new THREE.Mesh(merge(S), solidMat), clearGlass(null, 0, 0, { list: G })); return { object: g };
}
