// Aula (Van den Broek en Bakema, 1966), Mekelweg 5.
// From photos (Wikimedia Commons "Aula, TU Delft", 24 photos viewed): the auditorium is a rectangular concrete box
// lifted on a glazed ground floor; its board-marked underside slopes down on every side like an upturned table; a
// thin fascia with a red-brown balcony band and railing runs round the rim; a dark slate roof rises from the front
// fascia; along both long sides stands a row of tall folded concrete fins; inclined struts carry the side overhangs
// and one V-shaped pier the front; lower concrete wings with ribbon windows and balconies run east to the Library.
// Footprint: OSM w44383989 (fixed below). The player can walk under the overhang.
import * as THREE from 'three';
import { tris, NOGRID, std, walls, cap, band, merge, ccw, frame, gridMaterial, passageParts } from './kit.js';

const CONC = '#b9b3a7', CONC_D = '#a59f93', RUST = '#99583a', SLATE = '#464c54';
const R = [[-1.1, -378.6], [2.9, -380.3], [23.6, -332.5], [19.7, -330.8], [21.4, -326.9], [-38.8, -301.1], [-40.5, -305.0],
  [-53.7, -299.4], [-80.7, -296.0], [-95.4, -329.9], [-74.9, -346.8], [-61.2, -352.7], [-62.9, -356.7], [-2.8, -382.5]];

// a quad from four [x, y, z] corners (d may equal c for a triangle), its normal turned to face `hint`
function quad(a, b, c, d, hex, hint) {
  const e1 = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), e2 = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]);
  const n = e1.cross(e2).normalize(); if (hint && n.dot(hint) < 0) n.negate();
  const P = [], N = [], U = [];
  for (const v of [a, b, c, a, c, d]) { P.push(...v); N.push(n.x, n.y, n.z); U.push(NOGRID, NOGRID); }
  return tris(P, N, U, hex);
}

// the face toward Mekelweg: the footprint edge facing most to the west (long edges weigh more). The TU Delft letters
// and the sprint time trial stand in front of it, where they always stood.
function westFace() {
  const A = ccw([R[6], R[7], R[8], R[9], R[10], R[11]]);
  let best = null;
  for (let i = 0; i < A.length; i++) {
    const a = A[i], b = A[(i + 1) % A.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
    if (!best || nx * Math.min(L, 30) < best.k) best = { k: nx * Math.min(L, 30), x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, nx, nz };
  }
  return { x: best.x, z: best.z, nx: best.nx, nz: best.nz };
}

export default function aula({ building, solidMat }) {
  const y0 = building.base, P = i => R[i];
  const AUD0 = [P(6), P(7), P(8), P(9), P(10), P(11)];
  const EAST = ccw([P(11), P(6), P(5), P(4), P(3), P(2), P(1), P(0), P(13), P(12)]);
  const F = frame(AUD0), hl = F.L / 2, hw = F.W / 2;
  const fs = F.world(-hl, 0)[0] < F.world(hl, 0)[0] ? -1 : 1; // the end facing Mekelweg (west) is the front
  const S = [], G = [];
  const pt = (s, t, y) => { const [x, z] = F.world(s, t); return [x, y0 + y, z]; };
  const dirOf = (s, t) => { const [x, z] = F.world(s, t), [cx, cz] = F.world(0, 0); return new THREE.Vector3(x - cx, 0, z - cz); };
  const up = new THREE.Vector3(0, 1, 0), down = new THREE.Vector3(0, -1, 0);

  // ---- the box: rim at 13 m, underside sloping down to a glazed ground floor inset 8 m, except on the side where
  // the box meets the east wing (the footprint edge P6-P11 it shares with the wing): that side comes straight down
  const RIM = 13, FOOT = 4.6;
  const sF = fs * hl, sB = -fs * hl;
  const ring = [[sF, -hw], [sF, hw], [sB, hw], [sB, -hw]];           // edges: 0 front, 1 side +t, 2 back, 3 side -t
  const shared = [(P(6)[0] + P(11)[0]) / 2, (P(6)[1] + P(11)[1]) / 2];
  const mids = ring.map((c, i) => { const d = ring[(i + 1) % 4], [x, z] = F.world((c[0] + d[0]) / 2, (c[1] + d[1]) / 2); return Math.hypot(x - shared[0], z - shared[1]); });
  const att = mids.indexOf(Math.min(...mids)), IN = [8, 8, 8, 8]; IN[att] = 0;
  const cF = sF - fs * IN[0], cB = sB + fs * IN[2];
  const core = [[cF, -hw + IN[3]], [cF, hw - IN[1]], [cB, hw - IN[1]], [cB, -hw + IN[3]]];
  const rimR = ccw(ring.map(([s, t]) => F.world(s, t))), coreR = ccw(core.map(([s, t]) => F.world(s, t)));
  // the ground floor is not one block: the service road mapped through it (OSM 345198954, a building passage) runs
  // the length of the box between two enclosed parts, open at both ends (Street View from Mekelweg). Find its band
  // in the box's frame from the passages that cross the auditorium, and leave it open under the box.
  const t0 = Math.min(core[0][1], core[3][1]), t1 = Math.max(core[1][1], core[2][1]);
  const long = (building.passages || []).filter(p => Math.max(p.ax, p.bx) < -38).map(p => ({ p, L: Math.hypot(p.bx - p.ax, p.bz - p.az) })).sort((a, b) => b.L - a.L)[0];
  let blocks = [[t0, t1]];
  if (long && long.L > 20) {
    const ta = F.local(long.p.ax, long.p.az)[1], tb = F.local(long.p.bx, long.p.bz)[1], half = 4;
    const lo = Math.min(ta, tb) - half, hi = Math.max(ta, tb) + half;
    blocks = [[t0, Math.min(lo, t1)], [Math.max(hi, t0), t1]].filter(([a, b]) => b - a > 2);
  }
  const blockR = blocks.map(([a, b]) => ccw([[cF, a], [cF, b], [cB, b], [cB, a]].map(([s, t]) => F.world(s, t))));
  for (const r of blockR) G.push(walls(r, y0, y0 + FOOT + 0.05, '#55595d', { gridY: y0 }));
  for (let i = 0; i < 4; i++) { // soffit faces: from each core edge up to the matching rim edge; the shared side is a wall
    const j = (i + 1) % 4, A = pt(...core[i], FOOT), B = pt(...core[j], FOOT), C = pt(...ring[j], RIM), D = pt(...ring[i], RIM);
    if (i !== att) { S.push(quad(A, B, C, D, CONC_D, down)); continue; }
    const out = dirOf((ring[i][0] + ring[j][0]) / 2, (ring[i][1] + ring[j][1]) / 2);
    for (const h of [out, out.clone().negate()]) S.push(quad(A, B, C, D, CONC, h)); // seen from under the overhang too
  }
  S.push(cap([coreR], y0 + FOOT, CONC_D, true));
  // rim: fascia, red-brown balcony band, railing
  S.push(walls(rimR, y0 + RIM, y0 + RIM + 1.5, CONC, { grid: false }));
  S.push(...band(rimR, y0 + RIM + 1.5, y0 + RIM + 2.6, 0.3, RUST));
  S.push(...band(rimR, y0 + RIM + 3.5, y0 + RIM + 3.62, 0.4, '#7a4630', false));
  for (let i = 0; i < 4; i++) {
    const a = rimR[i], b = rimR[(i + 1) % 4], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L;
    for (let t = 0.8; t < L; t += 1.6) S.push(std(new THREE.BoxGeometry(0.06, 0.9, 0.06).translate(a[0] + (b[0] - a[0]) * t / L + nx * 0.4, y0 + RIM + 3.1, a[1] + (b[1] - a[1]) * t / L + nz * 0.4), '#7a4630'));
  }
  // roof: slate, rising from the front fascia to a ridge a third of the way back, then flat
  const TOP = RIM + 2.6, RIDGE = 24, sR = sF - fs * F.L * 0.32;
  S.push(quad(pt(sF, -hw + 0.3, TOP), pt(sF, hw - 0.3, TOP), pt(sR, hw - 0.3, RIDGE), pt(sR, -hw + 0.3, RIDGE), SLATE, up));
  S.push(quad(pt(sR, -hw + 0.3, RIDGE), pt(sR, hw - 0.3, RIDGE), pt(sB, hw - 0.3, RIDGE), pt(sB, -hw + 0.3, RIDGE), '#50565e', up));
  for (const t of [-hw + 0.3, hw - 0.3]) { // side walls under the roof slope and behind the fins
    const out = dirOf(0, t);
    S.push(quad(pt(sF, t, TOP), pt(sR, t, TOP), pt(sR, t, RIDGE), pt(sR, t, RIDGE), CONC, out));
    S.push(quad(pt(sR, t, TOP), pt(sB, t, TOP), pt(sB, t, RIDGE), pt(sR, t, RIDGE), CONC, out));
  }
  S.push(quad(pt(sB, -hw, RIM), pt(sB, hw, RIM), pt(sB, hw, RIDGE), pt(sB, -hw, RIDGE), CONC, dirOf(sB, 0)));
  // the fins: tall folded concrete prisms along both long sides, from the rim to above the roof
  const finFrom = sF - fs * F.L * 0.18, finTo = sB + fs * 1.5, n = Math.max(4, Math.round(Math.abs(finTo - finFrom) / 3.8));
  for (const t of [-hw, hw]) for (let k = 0; k < n; k++) {
    const s = finFrom + (finTo - finFrom) * (k + 0.5) / n, sh = new THREE.Shape([new THREE.Vector2(-1.6, 0), new THREE.Vector2(1.6, 0), new THREE.Vector2(0, 2.1)]);
    const g = new THREE.ExtrudeGeometry(sh, { depth: RIDGE + 2.5 - RIM, bevelEnabled: false }).rotateX(-Math.PI / 2); // apex toward -z, height up
    const [x, z] = F.world(s, t), side = t > 0 ? 1 : -1, ox = F.vx * side, oz = F.vz * side;
    g.rotateY(Math.atan2(-ox, -oz)).translate(x, y0 + RIM, z); // apex outward
    S.push(std(g, k % 2 ? CONC : '#c3bdb1'));
  }
  // the front V pier and inclined struts under the side overhangs
  const soffitY = inset => FOOT + (RIM - FOOT) * (1 - inset / 8);
  {
    const [mx, mz] = F.world(sF - fs * 3.5, 0), yaw = Math.atan2(F.vx, F.vz), top = soffitY(3.5), len = top / Math.cos(0.4) + 0.4;
    for (const s of [-1, 1]) S.push(std(new THREE.BoxGeometry(1.2, len, 1.0).translate(0, len / 2, 0).rotateZ(-s * 0.4).rotateY(yaw - Math.PI / 2).translate(mx, y0, mz), CONC));
    S.push(std(new THREE.BoxGeometry(1.4, 1.6, 1.2).rotateY(yaw).translate(mx, y0 + 0.8, mz), CONC));
  }
  for (const t of [-hw, hw]) for (let k = 0; ; k++) {
    if ((t > 0 && att === 1) || (t < 0 && att === 3)) break;            // no struts on the side against the wing
    const s = cF - fs * (4 + k * 9); if (fs * (s - cB) < 3) break;
    const side = t > 0 ? 1 : -1, a = new THREE.Vector3(...pt(s, t - side * 7.4, 0)), b = new THREE.Vector3(...pt(s, t - side * 2.2, soffitY(2.2)));
    const g = new THREE.BoxGeometry(0.8, a.distanceTo(b), 0.8);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize()));
    S.push(std(g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2), CONC_D));
  }

  // ---- the east wing: concrete with ribbon windows and brown balcony bands, passages kept open
  const eastPass = (building.passages || []).filter(p => !(Math.min(p.ax, p.bx) < -38 && Math.max(p.ax, p.bx) < -38));
  G.push(walls(EAST, y0, y0 + 11, '#c2bcb0', { gridY: y0 + 0.4, passages: { list: eastPass, base: y0 } }));
  S.push(...passageParts([EAST], eastPass, y0 - 0.3, y0, '#9d978b'));
  S.push(cap([EAST], y0 + 11, '#8f8c86'));
  S.push(...band(EAST, y0 + 11, y0 + 12.2, 0.25, CONC));
  S.push(...band(EAST, y0 + 4.4, y0 + 5.0, 0.6, CONC_D));
  S.push(...band(EAST, y0 + 5.0, y0 + 5.9, 0.62, '#7a4a33', false));

  const glassMat = gridMaterial({ cell: [2.0, 3.6], glass: [0.94, 0.5], frameHex: '#aaa59b', glassHex: '#3a434a', lit: 0.35 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  const [ux, uz] = F.world(sF - fs * 5, att === 1 ? -(hw - 4) : hw - 4);
  return {
    object: group,
    rings: [EAST],
    spots: { front: westFace(), under: [ux, uz] },
    solids: [
      ...blockR.map((r, i) => ({ id: `aula-core-${i}`, rings: [r], base: y0, top: y0 + 27, h: 27 })),
      { id: 'aula-box', rings: [rimR], base: y0 + RIM - 1, top: y0 + 27, h: 14 },
    ],
  };
}
