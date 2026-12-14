// Aula (Van den Broek en Bakema, 1966), Mekelweg 5.
// From photos (Wikimedia Commons "Aula, TU Delft"): the auditorium is a huge cantilevered concrete box that widens
// upward like an upturned table, its underside board-marked concrete, held up at the front by one V-shaped pier;
// its rim carries a red-brown band with a balcony railing; a dark slate roof rises behind it; at the back stands a
// comb of tall folded concrete fins; lower concrete wings with ribbon windows run east toward the Library.
// Footprint: OSM w44383989. The player can walk under the overhang (collision uses the recessed ground floor).
import * as THREE from 'three';
import { tris, NOGRID, std, walls, cap, band, merge, ccw, offset, gridMaterial, capRing, passageParts } from './kit.js';

const CONC = '#b9b3a7', CONC_D = '#a39d91', RUST = '#99583a', SLATE = '#464c54';

export default function aula({ building, solidMat }) {
  const y0 = building.base;
  // the OSM outline, fixed here so a re-bake cannot shift the vertex numbers used below
  const R = [[-1.1, -378.6], [2.9, -380.3], [23.6, -332.5], [19.7, -330.8], [21.4, -326.9], [-38.8, -301.1], [-40.5, -305.0],
    [-53.7, -299.4], [-80.7, -296.0], [-95.4, -329.9], [-74.9, -346.8], [-61.2, -352.7], [-62.9, -356.7], [-2.8, -382.5]];
  const P = i => R[i];
  // the auditorium (west) and the wing (east) split along the line between vertices 11 and 6
  const AUD = ccw([P(6), P(7), P(8), P(9), P(10), P(11)]);
  const EAST = ccw([P(11), P(6), P(5), P(4), P(3), P(2), P(1), P(0), P(13), P(12)]);
  const S = [], G = [];

  // ---- the cantilevered auditorium
  const RIM = y0 + 13.5, FOOT = y0 + 3.6;
  const under = offset(AUD, -9), core = offset(AUD, -11);
  // ground floor: recessed glass
  G.push(walls(core, y0, FOOT + 0.1, '#5c6064', { gridY: y0 }));
  S.push(cap([core], FOOT, CONC_D, true));
  // underside: sloped soffit faces from the inset foot up to the rim
  const soffit = (inner, outer, yi, yo, hex) => {
    const Pp = [], N = [], UV = [];
    for (let i = 0; i < inner.length; i++) {
      const j = (i + 1) % inner.length;
      const q = [[inner[i][0], yi, inner[i][1]], [inner[j][0], yi, inner[j][1]], [outer[j][0], yo, outer[j][1]], [outer[i][0], yo, outer[i][1]]];
      const e1 = new THREE.Vector3().subVectors(new THREE.Vector3(...q[1]), new THREE.Vector3(...q[0]));
      const e2 = new THREE.Vector3().subVectors(new THREE.Vector3(...q[3]), new THREE.Vector3(...q[0]));
      const n = e1.clone().cross(e2).normalize(); if (n.y > 0) n.negate();
      for (const k of [0, 1, 2, 0, 2, 3]) { Pp.push(...q[k]); N.push(n.x, n.y, n.z); UV.push(NOGRID, NOGRID); }
    }
    return tris(Pp, N, UV, hex);
  };
  S.push(soffit(under, AUD, FOOT, RIM, CONC_D));
  S.push(capRing(core, under, FOOT, CONC_D));
  // rim: concrete fascia, the red-brown band, a slim railing line
  S.push(walls(AUD, RIM, RIM + 2.2, CONC, { grid: false }));
  S.push(...band(AUD, RIM + 2.2, RIM + 3.4, 0.35, RUST));
  S.push(...band(AUD, RIM + 3.9, RIM + 4.05, 0.45, '#7a4630'));
  // railing posts
  for (let i = 0; i < AUD.length; i++) {
    const a = AUD[i], b = AUD[(i + 1) % AUD.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
    for (let t = 1; t < L; t += 1.6) {
      const x = a[0] + (b[0] - a[0]) * t / L + nx * 0.45, z = a[1] + (b[1] - a[1]) * t / L + nz * 0.45;
      S.push(std(new THREE.BoxGeometry(0.06, 0.6, 0.06).translate(x, RIM + 3.7, z), '#7a4630'));
    }
  }
  // the slate roof rising toward the middle
  const ROOF0 = RIM + 3.4, ROOF1 = y0 + 23, inner = offset(AUD, -10);
  const roofQ = (inA, outA, yi, yo) => {
    const Pp = [], N = [], UV = [];
    for (let i = 0; i < inA.length; i++) {
      const j = (i + 1) % inA.length;
      const q = [[outA[i][0], yo, outA[i][1]], [outA[j][0], yo, outA[j][1]], [inA[j][0], yi, inA[j][1]], [inA[i][0], yi, inA[i][1]]];
      const e1 = new THREE.Vector3(q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]);
      const e2 = new THREE.Vector3(q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]);
      const n = e1.cross(e2).normalize(); if (n.y < 0) n.negate();
      for (const k of [0, 1, 2, 0, 2, 3]) { Pp.push(...q[k]); N.push(n.x, n.y, n.z); UV.push(NOGRID, NOGRID); }
    }
    return tris(Pp, N, UV, SLATE);
  };
  S.push(roofQ(inner, AUD, ROOF1, ROOF0));
  S.push(cap([inner], ROOF1, '#50565e'));

  // ---- the V pier under the middle of the front face (the edge facing most to the west)
  let fi = 0, fx = Infinity, front = null;
  for (let i = 0; i < AUD.length; i++) {
    const a = AUD[i], b = AUD[(i + 1) % AUD.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L;
    if (nx * Math.min(L, 30) < fx) { fx = nx * Math.min(L, 30); fi = i; }
  }
  {
    const a = AUD[fi], b = AUD[(fi + 1) % AUD.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L, nx = tz, nz = -tx;
    const mx = (a[0] + b[0]) / 2 - nx * 3.5, mz = (a[1] + b[1]) / 2 - nz * 3.5, yaw = Math.atan2(tx, tz);
    for (const s of [-1, 1]) {
      const g = new THREE.BoxGeometry(1.1, 10.4, 0.9).translate(0, 5.2, 0).rotateZ(-s * 0.42).rotateY(yaw - Math.PI / 2).translate(mx, y0, mz);
      S.push(std(g, CONC));
    }
    S.push(std(new THREE.BoxGeometry(1.3, 1.6, 1.1).rotateY(yaw).translate(mx, y0 + 0.8, mz), CONC));
    front = { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, nx, nz, pierX: mx, pierZ: mz };
  }

  // ---- the comb of fins along the back of the auditorium, and the stage tower behind them
  {
    const a = P(11), b = P(6), L = Math.hypot(b[0] - a[0], b[1] - a[1]), tx = (b[0] - a[0]) / L, tz = (b[1] - a[1]) / L;
    const ex = tz, ez = -tx; // pointing east, into the wing
    const sgn = (ex * 1 > 0) ? 1 : -1;
    const tower = ccw([[a[0], a[1]], [b[0], b[1]], [b[0] + ex * 14 * sgn, b[1] + ez * 14 * sgn], [a[0] + ex * 14 * sgn, a[1] + ez * 14 * sgn]]);
    S.push(walls(tower, y0, y0 + 24, CONC, { grid: false }), cap([tower], y0 + 24, '#8f8a80'));
    const n = Math.floor(L / 3.7);
    for (let k = 0; k < n; k++) {
      const t0 = (k + 0.5) / n * L, cx = a[0] + tx * t0 + ex * sgn * 15.2, cz = a[1] + tz * t0 + ez * sgn * 15.2;
      const sh = new THREE.Shape([new THREE.Vector2(-1.75, 0), new THREE.Vector2(1.75, 0), new THREE.Vector2(0, 3.2)]);
      const g = new THREE.ExtrudeGeometry(sh, { depth: 15, bevelEnabled: false }).rotateX(-Math.PI / 2);
      g.rotateY(Math.atan2(-ex * sgn, -ez * sgn));
      S.push(std(g.translate(cx, y0 + 12, cz), k % 2 ? CONC : '#c3bdb1'));
    }
  }

  // ---- the east wing: concrete with ribbon windows, a cantilevered first floor along its north side
  const eastPass = (building.passages || []).filter(p => !(Math.min(p.ax, p.bx) < -38 && Math.max(p.ax, p.bx) < -38)); // the ones under the auditorium are open anyway
  G.push(walls(EAST, y0, y0 + 11, '#c2bcb0', { gridY: y0 + 0.4, passages: { list: eastPass, base: y0 } }));
  S.push(...passageParts([EAST], eastPass, y0 - 0.3, y0, '#9d978b'));
  S.push(cap([EAST], y0 + 11, '#8f8c86'));
  S.push(...band(EAST, y0 + 11, y0 + 12.2, 0.25, CONC));
  S.push(...band(EAST, y0 + 4.4, y0 + 5.0, 0.3, CONC_D));

  const glassMat = gridMaterial({ cell: [2.0, 3.6], glass: [0.94, 0.5], frameHex: '#aaa59b', glassHex: '#3a434a', lit: 0.35 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  return {
    object: group,
    rings: [EAST],
    spots: { front, under: front && [front.pierX - front.nx * 4, front.pierZ - front.nz * 4] },
    solids: [
      { id: 'aula-core', rings: [core], base: y0, top: y0 + 26, h: 26 },
      { id: 'aula-box', rings: [AUD], base: y0 + 12, top: y0 + 26, h: 14 },
    ],
  };
}
