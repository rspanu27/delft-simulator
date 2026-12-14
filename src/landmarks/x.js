// X TU Delft (sports and culture, Mekelweg 8-10; renovation by Kraaijvanger).
// From photos (search results; no Commons category exists): a big low hall complex; a white rendered plinth with a
// black band of large windows above it; giant lime-yellow "X" marks on the facades.
// Footprints: OSM w779656995 (X - Unit Sports) and w44385979 (X - Unit Culture), built by the same function.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, gridMaterial } from './kit.js';

const WHITE = '#ecebe7', BLACK = '#1f2124', LIME = '#d4df3a';

export function makeX(H) {
  return function x({ building, solidMat }) {
    const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [];
    S.push(walls(ring, y0, y0 + 4.6, WHITE, { grid: false }));
    G.push(walls(ring, y0 + 4.6, y0 + H, BLACK, { gridY: y0 + 4.6 }));
    S.push(cap([ring], y0 + H, '#7f8286'));
    S.push(...band(ring, y0 + H, y0 + H + 0.8, 0.15, BLACK));
    S.push(...band(ring, y0 + 4.4, y0 + 4.7, 0.12, '#d9d7d1'));
    // the X marks: on the longest west- and north-facing walls
    const edges = [];
    for (let i = 0; i < ring.length; i++) {
      const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
      if (L > 14 && (nx < -0.4 || nz < -0.4)) edges.push({ a, b, L, nx, nz });
    }
    edges.sort((p, q) => q.L - p.L);
    for (const e of edges.slice(0, 3)) {
      const mx = (e.a[0] + e.b[0]) / 2 + e.nx * 0.25, mz = (e.a[1] + e.b[1]) / 2 + e.nz * 0.25, yaw = Math.atan2(e.nx, e.nz);
      const size = Math.min(6.5, H - 5.5);
      for (const s of [-1, 1]) {
        const g = new THREE.BoxGeometry(size * 0.2, size * 1.25, 0.25).rotateZ(s * 0.72).rotateY(yaw).translate(mx, y0 + 4.6 + (H - 4.6) / 2, mz);
        S.push(std(g, LIME));
      }
    }
    const glassMat = gridMaterial({ cell: [3.6, H - 4.6], glass: [0.9, 0.78], frameHex: '#1b1c1e', glassHex: '#384650', lit: 0.5 });
    const group = new THREE.Group();
    group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
    return { object: group };
  };
}
export default makeX(12.5);
