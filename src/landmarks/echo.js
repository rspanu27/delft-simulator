// Echo (UNStudio, 2022), Van Mourik Broekmanweg 5: the energy-positive inter-faculty teaching building.
// From photos (Wikimedia Commons "Echo building (Delft University of Technology)"): three storeys of green-tinted
// glass with slim vertical mullions; thin dark floor slabs that run past the glass; a deep, dark, cantilevered roof
// slab; a curtain of slender vertical rods hanging from the roof edge; warm timber fins inside.
// Footprint: OSM w886526035.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, offset, gridMaterial } from './kit.js';

const DARK = '#363a3e', GLASS = '#5a776f';

export default function echo({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [];
  // ground floor set back under the first floor; upper floors flush
  G.push(walls(offset(ring, -1.6), y0, y0 + 5.0, '#6b5a45', { gridY: y0 }));
  S.push(...band(offset(ring, -1.6), y0 - 0.05, y0 + 0.25, 0.02, '#9a9488', false));
  G.push(walls(ring, y0 + 5.0, y0 + 13.0, '#6b5a45', { gridY: y0 + 5.0 }));
  S.push(cap([offset(ring, -1.6)], y0 + 4.9, '#8d7a62', true)); // timber soffit seen under the overhang
  // dark slab edges running past the glass
  for (const y of [5.0, 9.0]) S.push(...band(ring, y0 + y - 0.25, y0 + y + 0.25, 0.7, DARK));
  // the cantilevered roof slab
  const roofR = offset(ring, 2.8);
  S.push(walls(roofR, y0 + 13.0, y0 + 13.9, DARK, { grid: false }), cap([roofR], y0 + 13.9, '#4a4e52'), cap([roofR], y0 + 13.0, '#55585b', true));
  // solar panels on the roof
  const pv = offset(ring, -3);
  S.push(cap([pv], y0 + 14.05, '#26344a'));
  // slender rods hanging from the roof edge
  const rodR = offset(ring, 2.3);
  for (let i = 0; i < rodR.length; i++) {
    const a = rodR[i], b = rodR[(i + 1) % rodR.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 1.1; t < L; t += 2.2) {
      const x = a[0] + (b[0] - a[0]) * t / L, z = a[1] + (b[1] - a[1]) * t / L;
      S.push(std(new THREE.CylinderGeometry(0.045, 0.045, 13, 4).translate(x, y0 + 6.5, z), '#5a5e62'));
    }
  }
  const glassMat = gridMaterial({ cell: [1.6, 4.0], glass: [0.94, 0.92], frameHex: '#4a4f52', glassHex: GLASS, lit: 0.55 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  return { object: group, solids: [{ id: 'echo-roof', rings: [roofR], base: y0 + 12.5, top: y0 + 14, h: 1.5 }] };
}
