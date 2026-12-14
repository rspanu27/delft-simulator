// EEMCS (EWI, Mekelweg 4): the 90 m slab, the tallest building in Delft.
// From photos (Wikimedia Commons "EWI Gebouw, TU Delft"): a long glass slab with a dense grey-blue grid and a few
// tinted panels; both narrow end walls red-orange full height; the top floors a dark band carrying "TU Delft" in white
// with a cyan U; a red crown frame with posts at the corners; a light, horizontally banded low-rise around the foot.
// Footprints from OSM building parts: tower w454877744 (90 m, 23 levels), low-rise w390919413, west wing w390919414
// (8 m), high-voltage lab w390919415.
import * as THREE from 'three';
import { walls, wall, cap, band, frame, ccw, offset, merge, gridMaterial, withUV, std, prism } from './kit.js';
import { wordmark } from '../sign.js';

const TOWER = [[-52.9, -1.4], [-44.2, -5.1], [-19.4, 52.4], [-25.7, 55.1], [-22.8, 61.7], [-18.6, 71.7], [-27.6, 75.5], [-29.3, 71.6], [-37.9, 50.8], [-40.7, 46.0], [-54.9, 12.8], [-48.1, 9.8], [-48.4, 9.1]];
const LOW = [[80.9, 241.9], [64.9, 204.8], [56.9, 186.4], [15.7, 204.0], [17.1, 207.4], [13.2, 209.1], [10.6, 203.7], [5.0, 206.0], [5.9, 208.2], [-1.1, 211.3], [-2.1, 209.1], [-17.1, 215.5], [-22.5, 203.2], [5.3, 191.3], [-37.1, 94.0], [8.6, 74.5], [-1.0, 52.4], [-22.8, 61.7], [-25.6, 55.3], [-17.7, 54.5], [-2.8, 48.1], [-11.4, 28.3], [-2.1, 24.2], [93.4, 245.4], [84.1, 249.3]];
const WEST = [[-54.9, 12.8], [-40.7, 46.0], [-84.6, 64.8], [-98.8, 31.6]];
const HV = [[64.9, 204.8], [80.9, 241.9], [57.2, 252.5], [34.2, 262.5], [24.2, 238.1], [17.5, 224.0], [63.8, 204.1]];

const RED = '#c8452f', DARK = '#2a3036', LOWWALL = '#dddbd4', ROOF = '#8a8d90';

export default function eemcs({ building, solidMat }) {
  const y0 = building.base, S = [], G1 = [], G2 = [];
  const towerMat = gridMaterial({ cell: [1.8, 3.65], glass: [0.9, 0.82], frameHex: '#c9ced3', glassHex: '#3d5263', variety: 0.1, varietyHex: '#6a5a86', lit: 0.4, pi: true }); // at night the lit windows spell a pi
  const lowMat = gridMaterial({ cell: [1.7, 3.6], glass: [0.88, 0.5], frameHex: '#e6e4de', glassHex: '#3b4852', lit: 0.3 });

  // ---- the slab: a clean 17 m deep rectangle on the axis of the OSM outline
  const F = frame(TOWER), half = F.L / 2, W = 8.5, top = y0 + 84, band0 = top, band1 = y0 + 89.5;
  const R = ccw([F.world(-half, -W), F.world(half, -W), F.world(half, W), F.world(-half, W)]);
  for (let i = 0; i < 4; i++) {
    const a = R[i], b = R[(i + 1) % 4], long = Math.hypot(b[0] - a[0], b[1] - a[1]) > 30;
    if (long) {
      G1.push(wall(a, b, y0, top, LOWWALL, { gridY: y0 + 0.4 }));
      S.push(wall(a, b, band0, band1, DARK, { grid: false }));
      // "TU Delft" on the dark band, white with the cyan U, centred on the face
      const n = [(b[1] - a[1]), -(b[0] - a[0])], L = Math.hypot(...n); n[0] /= L; n[1] /= L;
      const wm = wordmark({ ink: '#f3f3f1', accent: '#00A6D6', depth: 0.2, y0: 0, withFlame: false });
      const s = 2.3, g = merge(wm.parts.map(withUV)).translate(-wm.total / 2, 0, 0).scale(s, s, s);
      const mx = (a[0] + b[0]) / 2 + n[0] * 0.25, mz = (a[1] + b[1]) / 2 + n[1] * 0.25;
      g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(n[1], 0, -n[0]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(n[0], 0, n[1])).setPosition(mx, band0 + 0.35, mz));
      S.push(g);
    } else {
      S.push(wall(a, b, y0, band1, RED, { grid: false }));
    }
  }
  S.push(cap([R], band1, '#5d6268'));
  // crown: a red frame proud of the facade, a dark plant room inside it, red posts at the corners
  S.push(...band(R, band1, band1 + 2.6, 1.0, RED));
  S.push(walls(offset(R, 0.4), band1 + 0.01, band1 + 2.6, RED, { grid: false }));
  S.push(...prism(offset(R, -3.5), band1, band1 + 4.2, DARK, '#4d5258', { grid: false }));
  for (const [s, t] of [[-half, -W], [half, -W], [half, W], [-half, W]]) {
    const [x, z] = F.world(s * 1.012, t * 1.07);
    S.push(std(new THREE.BoxGeometry(1.3, 13, 1.3).translate(x, top + 4.5, z), RED));
  }
  // lobby: the slab stands on a darker glazed ground floor
  S.push(...band(R, y0, y0 + 0.5, 0.05, '#7d7a74'));

  // ---- the low-rise around the foot: light, banded, a parapet
  const low = (ring, h, grid = true, hex = LOWWALL) => {
    (grid ? G2 : S).push(walls(ring, y0, y0 + h, hex, { grid, gridY: y0 + 0.6 }));
    S.push(cap([ring], y0 + h, ROOF));
    S.push(...band(ring, y0 + h - 0.1, y0 + h + 0.7, 0.12, '#eceae4'));
  };
  low(LOW, 15.5);
  low(WEST, 8);
  low(HV, 18, false, '#9aa1a8');

  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G1), towerMat), new THREE.Mesh(merge(G2), lowMat));
  return { object: group };
}
