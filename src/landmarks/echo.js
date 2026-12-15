// Echo (UNStudio, 2022), Van Mourik Broekmanweg 5: the energy-positive inter-faculty teaching building.
// From photos (Wikimedia Commons "Echo building (Delft University of Technology)"): three storeys of green-tinted
// glass in tall panes with slim mullions; the floors step outward as they rise (ground floor set back, each slab
// wider than the one below), thin dark slab edges; a thin dark roof slab cantilevered furthest; fine cables hanging
// from the roof edge down to the first-floor slab.
// Footprint: OSM w886526035.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, offset, gridMaterial } from './kit.js';

const DARK = '#363a3e', GLASS = '#6a8b81';

export default function echo({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [];
  // floors: [inset or outset of the glass, bottom, top]; each upper floor reaches further out
  const F1 = 5.0, F2 = 9.6, TOP = 14.2;
  const floors = [[-1.6, 0, F1], [0, F1, F2], [1.1, F2, TOP]];
  for (const [o, b, t] of floors) G.push(walls(offset(ring, o), y0 + b, y0 + t, '#6b5a45', { gridY: y0 + b }));
  S.push(...band(offset(ring, -1.6), y0 - 0.05, y0 + 0.25, 0.02, '#9a9488', false));
  S.push(cap([offset(ring, -1.6)], y0 + F1 - 0.1, '#8d7a62', true)); // timber soffit seen under the first floor
  // dark slab edges, each a little proud of the floor above it
  S.push(...band(offset(ring, 0), y0 + F1 - 0.3, y0 + F1 + 0.2, 0.6, DARK));
  S.push(...band(offset(ring, 1.1), y0 + F2 - 0.3, y0 + F2 + 0.2, 0.6, DARK));
  S.push(cap([offset(ring, 0.6)], y0 + F2 - 0.3, '#3f4347', true));   // underside of the second-floor overhang
  // the thin cantilevered roof slab
  const roofR = offset(ring, 3.0);
  S.push(walls(roofR, y0 + TOP, y0 + TOP + 0.6, DARK, { grid: false }), cap([roofR], y0 + TOP + 0.6, '#4a4e52'), cap([roofR], y0 + TOP, '#55585b', true));
  S.push(...band(roofR, y0 + TOP + 0.5, y0 + TOP + 0.62, 0.03, '#8f9397'));   // light fascia line
  // solar panels on the roof
  S.push(cap([offset(ring, -3)], y0 + TOP + 0.75, '#26344a'));
  // fine cables from the roof edge down to the first-floor slab
  const rodR = offset(ring, 2.6), rodH = TOP - F1 - 0.3;
  for (let i = 0; i < rodR.length; i++) {
    const a = rodR[i], b = rodR[(i + 1) % rodR.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    for (let t = 0.75; t < L; t += 1.5) {
      const x = a[0] + (b[0] - a[0]) * t / L, z = a[1] + (b[1] - a[1]) * t / L;
      S.push(std(new THREE.CylinderGeometry(0.025, 0.025, rodH, 3).translate(x, y0 + F1 + 0.2 + rodH / 2, z), '#6a6e72'));
    }
  }
  const glassMat = gridMaterial({ cell: [1.5, 4.6], glass: [0.96, 0.95], frameHex: '#3e4346', glassHex: GLASS, lit: 0.55 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  return { object: group, solids: [{ id: 'echo-roof', rings: [roofR], base: y0 + TOP - 0.5, top: y0 + TOP + 0.7, h: 1.2 }] };
}
