// Echo (UNStudio, 2022), Van Mourik Broekmanweg 5: the energy-positive inter-faculty teaching building.
// From photos and drawings (the architects' own, on ArchDaily, and Wikimedia Commons "Echo building (Delft University of
// Technology)"): three storeys of clear glass between thin, nearly black floor edges that reach far out; the first one
// curls back to the front at the main entrance, the second one swells out from there, so the south half of the west front
// is one tall pane. A blade of a roof with a light edge, solar panels and a saw-tooth strip in the middle; fine steel
// cables from the roof to the floor edges with climbers growing up them. A low hall joins it to the next building.
// The measures are in echoplan.js, the inside in echohall.js. Footprint: OSM w886526035.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, offset, gridMaterial, clearGlass, boxGeo } from './kit.js';
import { Bag } from './bag.js';
import { LEN, WID, F0, F1, F2, S1, S2, TOP, LINK, DOORS } from './echoplan.js';
import { buildInside } from './echohall.js';

const DARK = '#212427', UNDER = '#453c31', EDGE = 2.55;
// the building's own directions in the world: from the north-west corner, u south, v east
export const FRAME = { o: [219.4, -71.4], u: [0.3968, 0.91791], v: [0.91791, -0.3968] };
export const at = (u, v) => [FRAME.o[0] + FRAME.u[0] * u + FRAME.v[0] * v, FRAME.o[1] + FRAME.u[1] * u + FRAME.v[1] * v];
export const WALKWAY = [[36.2, -6.4], [33.45, -3.6], [33.45, 2.4], [35.3, 8], [35.8, 14], [35.9, 23], [35.9, 30], [34.6, 33.4], [34.6, 38.4], [37.2, 40.4]]; // the way through the hall, in and out by the doors beside the revolving ones

export default function echo({ building, solidMat, coarse = false }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], X = new Bag(), G = new Bag(), group = new THREE.Group(), box = ccw([at(0, 0), at(LEN, 0), at(LEN, WID), at(0, WID)]);
  let seed = 11; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  S.push(cap([offset(ring, 2.3)], y0 + 0.035, '#8f8d88'), ...band(ring, y0 - 0.05, y0 + F0, 0.06, '#77756f'));

  // ---- the edges of the floors and the roof: a slab that tapers to a thin dark lip. Each step is [on the front, on the lip]
  const slab = (steps, yi, yo, y1, h, closed = false, hex = DARK) => { const n = steps.length; for (let i = 0; i < n - (closed ? 0 : 1); i++) { const [a, p] = steps[i], [b, q] = steps[(i + 1) % n], at3 = (c, y) => [c[0], y, c[1]];
    X.quad(at3(a, yi), at3(p, yo), at3(q, yo), at3(b, yi), [0, -1, 0], UNDER); X.quad(at3(a, y1), at3(p, yo + h), at3(q, yo + h), at3(b, y1), [0, 1, 0], '#4a4e51'); if (Math.hypot(q[0] - p[0], q[1] - p[1]) > 0.02) { X.face(p, q, yo, yo + h, hex); X.face(p, q, yo, yo + h, hex, 0, 0, true); X.face(p, q, yo + h - 0.07, yo + h + 0.005, '#7f8488', 0, 0, true); } } };
  const e = EDGE; slab([[[41.2, 0], [41.2, -0.02]], [[40.4, 0], [40.7, -0.9]], [[39, 0], [39.6, -1.7]], [[37.2, 0], [37.8, -2.3]], [[35.4, 0], [35.4, -e]], [[0, 0], [-e, -e]], [[0, WID], [-e, WID + e]], [[LEN, WID], [LEN + e, WID + e]], [[LEN, 21.35], [LEN + e, 21.35]]], S1 + 0.02, F1 - 0.38, F1 - 0.02, 0.3);
  slab([[[LEN, 0], [LEN + e, -e]], [[57, 0], [57, -e]], [[53, 0], [53, -2.4]], [[49, 0], [49, -1.9]], [[45, 0], [45, -1.3]], [[41, 0], [41, -0.95]], [[36, 0], [36, -0.85]], [[0, 0], [-0.85, -0.85]], [[0, WID], [-0.85, WID + 0.85]], [[LEN, WID], [LEN + e, WID + 0.85]]], S2 + 0.02, F2 - 0.36, F2 - 0.02, 0.28, true);
  slab([[[LEN, 0], [LEN + e, -e]], [[0, 0], [-e, -e]], [[0, WID], [-e, WID + e]], [[LEN, WID], [LEN + e, WID + e]]], 15.2, 15.38, TOP - 0.04, 0.32, true);

  // ---- the roof: solar panels in rows, the saw-tooth strip in the middle with its glass to the north
  S.push(cap([box], y0 + TOP - 0.04, '#55595c')); const T0 = 13.4, SAW = (70 - T0) / 9, V0 = 14.75, V1 = 21.85;
  for (let i = 0; i < 9; i++) { const a = T0 + SAW * i, b = a + SAW - 0.1; X.face([a, V0], [a, V1], TOP - 0.1, 16.5, '#8fa5b0', 0, 0.25); X.quad([a, 16.5, V0], [b, TOP, V0], [b, TOP, V1], [a, 16.5, V1], [0.1, 1, 0], '#4d5154'); for (const [v, s] of [[V0, -1], [V1, 1]]) X.tri([a, TOP - 0.1, v], [b, TOP - 0.1, v], [a, 16.5, v], [0, 0, s], '#c9cbca'); X.quad([a + 0.4, 16.5 - 0.02, V0 + 0.4], [b - 0.5, TOP + 0.13, V0 + 0.4], [b - 0.5, TOP + 0.13, V1 - 0.4], [a + 0.4, 16.5 - 0.02, V1 - 0.4], [0.1, 1, 0], '#22345a'); }
  for (let u = 1.6; u < LEN - 2; u += 1.75) for (const [v0, v1] of [[1.4, 13.9], [22.7, 34.4], ...(u < T0 - 1 ? [[14.6, 22]] : [])]) X.quad([u, TOP + 0.12, v0], [u + 1.5, TOP + 0.3, v0], [u + 1.5, TOP + 0.3, v1], [u, TOP + 0.12, v1], [-0.1, 1, 0], u % 3.5 < 1.75 ? '#1f3052' : '#24375c');

  // ---- the glass: storey-high panes between slim posts. In the south half of the west front one pane from the ground to the second floor
  const P = 2.568, posts = (a, b, lo, hi, n, rails = [], skip = null) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ang = Math.atan2(b[1] - a[1], b[0] - a[0]), p = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; for (let k = 0; k <= n; k++) { const [u, v] = p(k / n); if (skip?.(u)) continue; X.box(u, (lo + hi) / 2, v, 0.07, hi - lo, 0.16, DARK, 0, 0, ang); } for (const y of [lo + 0.05, ...rails, hi - 0.05]) { const [u, v] = p(0.5); if (!skip || y > F0 + DOORS.h) X.box(u, y, v, L, 0.09, 0.14, DARK, 0, 0, ang); } };
  const glass = (a, b, lo, hi) => G.face(a, b, lo, hi, '#a9c4c6'), sides = [[[0, 0], [0, WID], 14], [[LEN, 0], [LEN, WID], 14]], OPEN = 41.09;
  for (const [v, side, c, r] of [[0, DOORS.side, DOORS.w, DOORS.r], [WID, DOORS.sideE, DOORS.e, DOORS.r]]) { // the long fronts on the ground floor, with the doors left open
    const end = v ? LEN : OPEN, gaps = [side, [c - r, c + r]], inGap = u => gaps.some(([a, b]) => u > a - 0.2 && u < b + 0.2); let u = 0; for (const [a, b] of [...gaps, [end, 0]]) { glass([u, v], [a, v], F0, S1); if (b) glass([a, v], [b, v], F0 + DOORS.h, S1); u = b; }
    posts([0, v], [end, v], F0, S1, Math.round(end / P), [F0 + DOORS.h + 0.05], inGap); u = 0; for (const [a, b] of [...gaps, [end, 0]]) { if (a - u > 0.3) X.box((u + a) / 2, F0 + 0.05, v, a - u, 0.1, 0.14, DARK); u = b; }
  }
  glass([OPEN, 0], [LEN, 0], F0, S2); posts([OPEN, 0], [LEN, 0], F0, S2, 15, [3.6, 7.0]); glass([0, 0], [OPEN, 0], F1, S2); posts([0, 0], [OPEN, 0], F1, S2, 16, [F1 + 1.05]); glass([0, WID], [LEN, WID], F1, S2); posts([0, WID], [LEN, WID], F1, S2, 31, [F1 + 1.05]);
  for (const [a, b, n] of sides) { if (!a[0]) { glass(a, b, F0, S1); posts(a, b, F0, S1, n); } glass(a, b, F1, S2); posts(a, b, F1, S2, n, [F1 + 1.05]); } glass([LEN, 21.35], [LEN, WID], F0, S1); posts([LEN, 21.35], [LEN, WID], F0, S1, 6); glass([LEN, 0], [LEN, 1.1], F0, S1); X.wall([LEN, 0], [LEN, 21.35], S1, F1, 0.1, DARK);
  for (const [a, b, n] of [[[0, 0], [LEN, 0], 31], [[0, WID], [LEN, WID], 31], ...sides]) { glass(a, b, F2, 15.2); posts(a, b, F2, 15.2, n, [F2 + 1.05]); }
  // the low hall in the south
  for (const [a, b, n] of [[LINK[0], LINK[1], 5], [LINK[3], LINK[2], 5]]) { glass(a, b, F0, S1); posts(a, b, F0, S1, n); X.wall(a, b, S1, F1 + 0.12, 0.3, DARK); } X.flat(LINK, F1 + 0.02, true, '#7d6d59');

  // ---- cables from the roof to the edges below, climbers on some of them
  const lineOf = [[[36, -2.4], [-2.4, -2.4], F1], [[-2.4, -2.4], [-2.4, WID + 2.4], F1], [[-2.4, WID + 2.4], [LEN + 2.4, WID + 2.4], F1], [[LEN + 2.4, WID + 2.4], [LEN + 2.4, 22], F1], [[LEN + 2.4, -2.4], [56, -2.4], F2], [[LEN + 2.4, 21], [LEN + 2.4, -2.4], F2]];
  for (const [a, b, f] of lineOf) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L); for (let j = 0; j < n; j++) { const t = (j + 0.5) / n, u = a[0] + (b[0] - a[0]) * t, v = a[1] + (b[1] - a[1]) * t, y1 = f - 0.1; X.box(u, (y1 + 15.45) / 2, v, 0.03, 15.45 - y1, 0.03, '#7d8286');
    if (rnd() < 0.34) for (let h = 0.15, top = 0.7 + rnd() * rnd() * 5; h < top; h += 0.24) { const r = 0.09 + rnd() * 0.12, [x, z] = at(u + (rnd() - 0.5) * 0.2, v + (rnd() - 0.5) * 0.2); S.push(std(new THREE.OctahedronGeometry(r).rotateY(rnd() * 3).translate(x, y0 + y1 + h, z), ['#5f8a3f', '#4d7a35', '#7a9c4c'][Math.floor(rnd() * 3)])); } } }

  // ---- far away the inside is not drawn: ordinary panes with lit rooms behind them stand in for the glass
  const farMat = gridMaterial({ cell: [P, 6.6], glass: [0.965, 0.95], frameHex: '#2b2f32', glassHex: '#7d9aa1', lit: 0.75, room: [3.0, 4.4] }), low = ccw(LINK.map(p => at(...p)));
  const far = new THREE.Mesh(merge([walls(box, y0 + F0, y0 + S1, '#6b5b46', { gridY: y0 + F0 }), walls(box, y0 + F1, y0 + S2, '#4c4f50', { gridY: y0 + F1 }), walls(box, y0 + F2, y0 + 15.2, '#4c4f50', { gridY: y0 + F2 }), walls(low, y0 + F0, y0 + S1, '#4c4f50', { gridY: y0 + F0 })]), farMat); far.visible = false;

  const hall = buildInside({ frame: FRAME, y0, coarse }), near = new THREE.Group(); near.add(hall.group, clearGlass(null, 0, 0, { list: [G.geometry(FRAME, y0)] }));
  // the wings of the revolving doors: they turn along with you
  const wings = [[DOORS.w, 0], [DOORS.e, WID]].map(([u, v]) => { const g = new THREE.Group(), F = [], L = []; for (let k = 0; k < 3; k++) { const a = k * Math.PI * 2 / 3, bar = (x, y, w, h) => F.push(std(boxGeo(w, h, 0.05).translate(x, y, 0).rotateY(a), DARK)), r = DOORS.r - 0.08; bar(r - 0.04, DOORS.h / 2, 0.07, DOORS.h - 0.06); bar(r / 2, 0.08, r, 0.12); bar(r / 2, DOORS.h - 0.08, r, 0.1); bar(r / 2, 1.05, r, 0.04); L.push(std(boxGeo(r, DOORS.h - 0.1, 0.012).translate(r / 2, DOORS.h / 2, 0).rotateY(a), '#a9c4c6')); } F.push(std(new THREE.CylinderGeometry(0.07, 0.07, DOORS.h, 10).translate(0, DOORS.h / 2, 0), DARK)); const [x, z] = at(u, v); g.position.set(x, y0 + F0, z); const m = new THREE.Mesh(merge(F), solidMat); m.layers.set(1); g.add(m, clearGlass(null, 0, 0, { list: L })); near.add(g); return g; });
  group.add(new THREE.Mesh(merge([...S, X.geometry(FRAME, y0, true)]), solidMat), far, near);

  const mid = at(LEN / 2, WID / 2), THIRD = Math.PI * 2 / 3;
  const update = (cam, me = null, dt = 0) => {
    const on = Math.hypot(cam.x - mid[0], cam.z - mid[1]) < 175; if (on !== near.visible) { near.visible = on; far.visible = !on; }
    if (on && me) for (const g of wings) { const dx = me.x - g.position.x, dz = me.z - g.position.z, d = Math.hypot(dx, dz); if (d > 9 || me.y > y0 + 3) continue; if (d < DOORS.r + 0.5 && d > 0.05) { const want = Math.atan2(-dz, dx) + THIRD / 2, off = ((want - g.rotation.y) % THIRD + THIRD * 1.5) % THIRD - THIRD / 2; g.rotation.y += off * Math.min(1, dt * 14); } else g.rotation.y += dt * 0.35; }
  };
  const surface = (x, z, y) => hall.place(x, z, y); surface.low = hall.low; surface.solidAt = hall.solidAt;
  // for everything that asks whether a spot is free (trees, bikes, students on their way): a building, but for the way through the hall
  const DOORWAY = new Set([0, 1, 2, 6, 7, 8]), passages = WALKWAY.slice(1).map((p, i) => { const [ax, az] = at(...WALKWAY[i]), [bx, bz] = at(...p); return { ax, az, bx, bz, hw: DOORWAY.has(i) ? 0.55 : 1.5, clear: 3 }; }); // no wider than what is open: the map puts you down on any free spot
  const round = (u, v) => ccw(Array.from({ length: 12 }, (_, k) => at(u + Math.cos(k * Math.PI / 6) * 2.1, v + Math.sin(k * Math.PI / 6) * 2.1))), keep = [offset(ring, 0.6), round(DOORS.w, 0), round(DOORS.e, WID)].map((r, i) => ({ id: `echo-keep-${i}`, rings: [r], base: y0 - 2, top: y0 - 1, h: 1, passages })); // the building and its two revolving doors
  return { object: group, surface, update, seats: hall.seats, people: hall.people, at, uv: hall.uv, floor: y0, indoors: (x, y, z) => { const [u, v] = hall.uv(x, z); return hall.within(u, v) && y < y0 + (u > LEN ? S1 : TOP); },
    solids: [...keep, ...hall.solids, { id: 'echo-roof', rings: [ccw([at(-EDGE, -EDGE), at(LEN + EDGE, -EDGE), at(LEN + EDGE, WID + EDGE), at(-EDGE, WID + EDGE)])], base: y0 + 15.3, minY: y0 + 15.3, mh: 99, top: y0 + TOP + 0.7, h: 1.2 }] };
}
