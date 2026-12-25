// The measures of Pulse, in one place: pulse.js (outside), pulsehall.js (inside) and look.js (the light indoors) use them.
// Sources, for looking only: the architects' plan of the first floor (Ector Hoogstad), set to scale with the mapped
// outline of 51.6 by 31.1 m; the floor heights in the engineers' article (Bouwen met Staal 268: 0, 5.2, 8.3, 12.58, roof
// 16.86); the university's room sheets (width, depth, tiers and doors of every hall); photos of each floor.
// u runs from the front on the square (0, north) to the back (51.6, south), v from the west front of the upper block (0)
// to its east front (31.1), heights are metres above the ground.
//
// The building is a plus sign: a low glass ground floor lies east-west between its neighbours, the upper block lies across
// it and juts out over the square in the north and over the service road in the south. It has a floor between two floors
// ("0+"), only in the south: up the first stair to 0+, round behind the big lecture hall, up the second stair to the first
// floor, and up the third to the second. All steps are 14.7 cm: 35 + 21 + 29.
//
// Sure (drawn, or measured by the university): floor heights, everything on the first floor and 0+, the size, the tiers and
// the doors of all eleven halls, the three stairs, the Square and its seats, columns and trusses. From photos: the voids and the bridge
// on the second floor, the ground floor's front, lounge and food places. A best guess: which hall lies where on the second
// floor (the only order found that fits sizes, doors and views), where the doors in the fronts of the ground floor are and how
// wide, how far back its halls start (N0, to 1 m), and what the closed blocks hold.
export const LEN = 51.6, WID = 31.1;                                  // the upper block
export const FRAME = { o: [-228.6, -277.4], u: [0.3953, 0.91855], v: [0.91855, -0.3953] }; // its north-west corner in the world, u to the south, v to the east
export const at = (u, v) => [FRAME.o[0] + FRAME.u[0] * u + FRAME.v[0] * v, FRAME.o[1] + FRAME.u[1] * u + FRAME.v[1] * v];
export const F0 = 0.08, FM = 5.2, F1 = 8.3, F2 = 12.58, ROOF = 16.86, TOP = 17.9; // the floors ("0", "0+", "1", "2"), the roof, the edge of the fronts round it
export const S0 = 7.3, SM = 4.5, S1 = 12.0, C2 = 16.3, HC = 11.0;       // undersides: of the block over the square, of 0+ over the road, of the second floor, of the roof; the ceiling of hall 3
export const WING = { v0: -16.2, v1: 44.65, u0: 10.95, u1: 42.0, notch: [30.5, -12.65], glass: 39.15, roof: 7.6, top: 7.9 }; // the ground floor; the corner cut out by Industrial Design; where a tower of 3mE stands against the north front; its roof and the edge round it
const RISE = (F2 - F1) / 29;                                           // one step of the stairs

// ---- the three stairs. Lines read off the plan; every one starts with a riser
export const STAIR0 = { v: [0.3, 3.27], plat: [22.5, 26.2, 0.3, 4.0], out: 0.34, foot: 26.2, tread: 0.3375, turn: 11, up: 31.53, top: 39.3, n: 35, rise: (FM - F0) / 35 }; // ground floor to 0+, going south: three steps up to a timber platform, 8 more, a landing, 24
export const STAIR1 = { v: [15.85, 18.2], top: 32.48, foot: 39.3, n: 21, rise: (F1 - FM) / 21 };           // 0+ to the first floor, going north
export const STAIR2 = { v: [15.85, 18.2], foot: 17.42, turn: 12.34, on: 11.09, top: 7.03, tread: 0.3387, n: 29, rise: RISE }; // first to second floor, going north, with a landing after 16 steps
const { floor, min, max, hypot } = Math, EPS = 1e-6, within = (x, [a, b]) => x >= a && x <= b;
export function platform(u, v) { const S = STAIR0, [a, b, c, d] = S.plat; if (u > b || v < c) return 0; const k = max(a - u, v - d); return k <= 0 ? 3 : k <= S.out ? 2 : k <= 2 * S.out ? 1 : 0; } // how many steps above the floor
export function stair0(u, v) {
  const S = STAIR0; if (u <= S.foot) { const k = platform(u, v); return k ? F0 + k * S.rise : null; }
  if (!within(v, S.v) || u > S.top) return null;
  const k = u < S.up ? min(S.turn, 4 + floor((u - S.foot) / S.tread + EPS)) : S.turn + min(24, 1 + floor((u - S.up) / ((S.top - S.up) / 23) + EPS)); return F0 + S.rise * k;
}
export const stair1 = (u, v) => { const S = STAIR1; if (!within(v, S.v) || u < S.top || u > S.foot) return null; return FM + S.rise * min(20, 1 + floor((S.foot - u) / ((S.foot - S.top) / 20) + EPS)); };
export const stair2 = (u, v) => { const S = STAIR2; if (!within(v, S.v) || u > S.foot || u < S.top) return null; return F1 + S.rise * (u > S.on ? min(16, 1 + floor((S.foot - u) / S.tread + EPS)) : min(29, 17 + floor((S.on - u) / S.tread + EPS))); };
// the slope along the noses of the steps, for the rails
export const slope0 = u => { const S = STAIR0; return F0 + S.rise * (3 + max(0, min(8, (u - S.foot) / S.tread + 1)) + max(0, min(24, (u - S.up) / ((S.top - S.up) / 23) + 1))); };
export const slope1 = u => { const S = STAIR1; return FM + S.rise * max(0, min(21, (S.foot - u) / ((S.foot - S.top) / 20) + 1)); };
export const slope2 = u => { const S = STAIR2; return F1 + S.rise * (max(0, min(16, (S.foot - u) / S.tread + 1)) + max(0, min(13, (S.on - u) / S.tread + 1))); };

// ---- the Square on the first floor: a timber floor, and seats going up to the second. Ten rows of 43 cm, with steps of half that in every other row
export const SEATS = { v: [5.23, 15.33], back: 20.4, line: [12.63, 13.38, 14.12, 14.87, 15.62, 16.38, 17.1, 17.89, 18.65, 19.42], h: (F2 - F1) / 10,
  aisle: [[0, 7.6, 10.37], [2, 7.13, 9.61], [4, 8.1, 11.6], [6, 7.13, 9.1], [6, 10.37, 12.35], [8, 6.62, 8.58], [8, 10.37, 12.0]] }; // [row, from, to]
export function seats(u, v) { const S = SEATS; if (!within(v, S.v) || u < S.line[0] || u > S.back) return null; let k = 0; while (k < 10 && u >= S.line[k]) k++; for (const [i, a, b] of S.aisle) if (k === i + 1 && v >= a && v <= b) return F1 + S.h * (i + 0.5 * (1 + min(2, floor((u - S.line[i]) / 0.25 + EPS)))); return F1 + S.h * k; }
export const CURTAIN = { u: 6.2, v: [3.87, 15.2], turn: 0.9, end: 20.1 }; // the rail of the grey curtain round it

// ---- the two halls with tiers. edge: where a tier ends, dir: which way it goes up, cut: the steps in the side aisles (4 treads) taken out of the higher tier
export const HALL3 = { u: [28.8, 44.4], v: [3.75, 15.33], edge: [39.28, 35.9, 32.48], dir: -1, aisle: 0.92, y: FM, h: (F1 - FM) / 3 };
export const HALL1 = { u: [22.4, 37.88], v: [31.55, 44.42], edge: [27.38, 30.7, 33.98], dir: 1, aisle: 0.92, y: F0, h: 0.9 };
export function tier(H, u, v) {
  let k = 0; for (const e of H.edge) if ((u - e) * H.dir > 0) k++;
  if (k && (v < H.v[0] + H.aisle || v > H.v[1] - H.aisle)) { const d = (u - H.edge[k - 1]) * H.dir; if (d < 0.96) return H.y + H.h * (k - 1 + (1 + floor(d / 0.24 + EPS)) / 5); }
  return H.y + H.h * k;
}
export const under3 = u => (u < 26.2 ? S0 : u > 35.6 ? SM : S0 + (SM - S0) * (u - 26.2) / 9.4); // the black sloping ceiling over the lounge: the underside of hall 3

// ---- rooms: [u from, to, v from, to], floor, ceiling, doors as [side of the room, from, to, floor there if it is another one] and the side they face
const V = [19.35, 31.0], N0 = 22.2;                                    // the rooms in the east; the front of the halls on the ground floor
export const ROOMS = {
  hall1: { r: [HALL1.u[0], HALL1.u[1], ...HALL1.v], y: F0, top: 5.5, face: 'n', doors: [['n', 31.8, 33.6], ['n', 42.3, 44.1]] },
  tech: { r: [22.4, 37.95, 21.3, 30.1], y: F0, top: 6.1, face: 's', doors: [['n', 21.5, 23.3], ['n', 28.1, 29.9]] },
  hall2: { r: [22.4, 41.8, -12.45, -0.45], y: F0, top: 5.6, face: 's', doors: [['n', -12.3, -10.5], ['n', -7.05, -5.25], ['n', -2.4, -0.6]] },
  hall4: { r: [39.65, 51.0, ...V], y: FM, top: 9.9, face: 'n', doors: [['w', 41.0, 42.2], ['w', 48.6, 49.8]] },
  hall3: { r: [HALL3.u[0], HALL3.u[1], ...HALL3.v], y: FM, top: HC, face: 's', doors: [['n', 3.8, 5.0, F1], ['n', 14.08, 15.28, F1], ['w', 42.0, 43.4]] },
  hall6: { r: [0.43, 16.75, ...V], y: F1, top: S1, face: 'n', doors: [['w', 0.98, 2.43], ['s', 29.35, 30.3]] },
  hall5: { r: [25.3, 39.5, ...V], y: F1, top: S1, face: 's', doors: [['w', 27.3, 28.77], ['n', 29.35, 30.3]] },
  hall9: { r: [0.43, 11.1, ...V], y: F2, top: C2, face: 'n', doors: [['w', 1.0, 2.4]] },
  hall11: { r: [11.25, 21.55, ...V], y: F2, top: C2, face: 's', doors: [['w', 18.9, 20.3]] },
  hall7: { r: [25.3, 35.5, ...V], y: F2, top: C2, face: 'n', doors: [['w', 25.9, 27.3]] },
  hall10: { r: [35.6, 51.0, ...V], y: F2, top: C2, face: 's', doors: [['w', 37.4, 38.8], ['w', 45.4, 46.8]] },
  hall8: { r: [28.95, 44.4, 3.45, 15.75], y: F2, top: C2, face: 'n', doors: [['w', 29.7, 31.1], ['e', 29.7, 31.1]] },
};

// ---- the ways in and out, and the way through from the square to the road behind: for students on their way
export const DOORS = { round: [21.5, 1.6], side: [23.8, 25.4], terrace: [[-9.0, -6.8], [-6.3, -4.1]], south: [8.6, 10.4], h: 2.5 }; // the first three in the north front, the last in the glass at the end of the lounge
export const WALKWAY = [[-25.2, 31.4], [-12, 28.4], [4.0, 24.6], [9.4, 24.6], [12.6, 24.6], [16.6, 19.6], [19.6, 12.4], [26, 9.5], [33, 9.5], [40.2, 9.5], [43.6, 9.5], [47.0, 9.5]];

// ---- walls: { way it runs, where, from, to, foot, head, thick, kind, gaps }. 'u': along u at this v; 'v': along v at this u. A gap: [from, to, head]
const PORTAL = [22.45, 22.95, STAIR0.foot], W = [], wall = (way, c, a, b, lo, hi, t = 0.2, kind = 'wall', gaps = []) => { if (b - a > 0.02) W.push({ way, c, a, b, lo, hi, t, kind, gaps }); };
const SILL = 8.2, DH = 2.45, doorsOf = (keys, side) => keys.flatMap(k => ROOMS[k].doors.filter(d => d[0] === side).map(([, a, b, y = ROOMS[k].y]) => [a, b, y + DH]));
{ const { v0, v1, u0, u1, notch: [un, vn] } = WING, D = DOORS, g = (a, b, y, h = DH) => [a, b, y + h];
  // the ground floor: glass in the north and at the end of the lounge, closed walls where the neighbours stand against it
  wall('v', u0, v0, WING.glass, F0, S0, 0.16, 'glass', [g(D.round[0] - D.round[1], D.round[0] + D.round[1], F0, D.h), g(...D.side, F0, D.h), ...D.terrace.map(d => g(...d, F0, D.h))]);
  wall('v', u0, WING.glass, v1, F0, S0, 0.3); wall('u', v0, u0, un, F0, S0); wall('v', un, v0, vn, F0, S0); wall('u', vn, un, u1, F0, S0); wall('u', v1, u0, u1, F0, S0);
  wall('v', u1, vn, 0, F0, S0); wall('v', u1, 0, 3.75, F0, SM); wall('v', u1, 3.75, 15.35, F0, SM, 0.16, 'glass', [g(...D.south, F0, D.h)]); wall('v', u1, 15.35, WID, F0, SM); wall('v', u1, WID, v1, F0, S0);
  wall('v', N0, v0, -12.45, F0, S0); wall('v', N0, -12.45, 0.1, F0, S0, 0.3, 'front', doorsOf(['hall2'], 'n')); wall('v', N0, 15.35, 21.3, F0, S0); wall('v', N0, 21.3, 30.1, F0, S0, 0.3, 'front', doorsOf(['tech'], 'n')); wall('v', N0, 30.1, 31.55, F0, S0); wall('v', N0, 31.55, v1, F0, S0, 0.3, 'front', doorsOf(['hall1'], 'n'));
  wall('u', -0.3, N0, u1, F0, S0, 0.3); wall('u', -12.55, N0, un, F0, S0); wall('u', 0.1, STAIR0.plat[0], 28.8, F0, S0, 0.4); wall('u', 0.1, 28.8, 39.3, F0, F1 + 0.05, 0.4); wall('u', 3.52, PORTAL[0], 39.3, F0, S0, 0.46, 'pulse', [[PORTAL[1], PORTAL[2], F0 + 3.45]]); wall('u', 3.52, 39.3, u1, F0, SM, 0.46, 'pulse'); wall('u', 15.45, N0, 39.3, F0, S0); wall('u', 15.45, 39.3, u1, F0, SM); // hall 2; the two sides of the first stair, the east one glows blue; the lounge
  wall('u', 21.2, N0, 38, F0, S0); wall('u', 30.82, N0, 38, F0, S0, 1.4); wall('v', 38.02, 21.3, WID, F0, S0); wall('v', 38.02, WID, v1, F0, S0);
  // the upper block: fronts
  const y1 = [F1, S1], y2 = [F2, C2], strip = 18.775, T = 1.15; // strip: the thick wall with the shafts, between the way along the stairs and the rooms in the east
  for (const [lo, hi] of [y1, y2]) { wall('v', 0.21, 0, 3.44, lo, hi, 0.42); wall('v', 0.21, 15.33, WID, lo, hi, 0.42); } wall('v', 0.21, 3.44, 15.33, F1, 14.1, 0.16, 'glass');
  wall('u', 0.06, 0, 28.8, F1, S1, 0.12, 'glass'); wall('u', 0.06, 28.8, 51, F1, S1, 0.12, 'glass'); wall('u', 0.1, 39.3, 51, SM, F1 + 0.05, 0.4); wall('u', 0.06, 0, 51, F2, C2, 0.12, 'glass'); wall('u', 31.05, 0, 39.5, F1, S1, 0.12, 'glass'); wall('u', 31.05, 39.5, 51, FM, S1, 0.12, 'glass'); wall('u', 31.05, 0, 51, F2, C2, 0.12, 'glass'); wall('v', 51.3, 0, WID, SM, C2, 0.6);
  // 0+
  wall('v', 45.0, 3.27, 15.85, FM - 0.7, S1, 1.2, 'stone'); wall('u', 3.51, 28.8, 45.6, FM - 0.7, SILL, 0.48, 'stone', doorsOf(['hall3'], 'w')); wall('u', 15.59, 28.8, 45.6, FM - 0.7, SILL, 0.52, 'stone'); wall('u', 3.51, 28.8, 44.5, SILL, S1, 0.12, 'glass'); wall('u', 15.59, 28.8, 44.5, SILL, S1, 0.12, 'glass'); wall('u', strip, 32.48, 51, FM, F1, T, 'wall', doorsOf(['hall4'], 'w')); wall('u', strip, 39.58, 51, F1, S1, T); wall('v', 39.58, 19.35, WID, FM, S1, 0.12);
  // the first floor
  wall('u', strip, 0.4, 39.6, F1, S1, T, 'wall', [...doorsOf(['hall6', 'hall5'], 'w'), [21.7, 22.85, F1 + DH]]); wall('v', 16.85, 19.35, WID, F1, S1, 0.2, 'wall', doorsOf(['hall6'], 's')); wall('v', 25.25, 19.35, WID, F1, S1, 0.1, 'wall', doorsOf(['hall5'], 'n'));
  wall('v', 28.9, 3.27, 15.85, F1, S1, 0.16, 'frost', doorsOf(['hall3'], 'n'));
  wall('v', 6.15, 15.85, 18.2, F1, S1, 0.16); wall('u', 15.59, 5.7, 20.4, F1, C2, 0.52, 'square'); // east side of the Square: black, and milky glass above
  // the second floor
  wall('u', strip, 0.4, 51, F2, C2, T, 'wall', [...doorsOf(['hall9', 'hall11', 'hall7', 'hall10'], 'w'), [21.7, 22.85, F2 + DH]]); wall('v', 11.18, 19.35, WID, F2, C2, 0.15); wall('v', 21.62, 19.35, WID, F2, C2, 0.15); wall('v', 25.25, 19.35, WID, F2, C2, 0.1); wall('v', 35.55, 19.35, WID, F2, C2, 0.1);
  wall('v', 28.88, 3.3, 15.85, F2, C2, 0.16, 'green'); wall('v', 44.45, 3.3, 15.85, F2, C2, 0.12, 'frost'); wall('u', 3.4, 28.84, 44.5, F2, C2, 0.12, 'frost', doorsOf(['hall8'], 'w')); wall('u', 15.82, 28.84, 44.5, F2, C2, 0.12, 'frost', doorsOf(['hall8'], 'e')); }
export const WALLS = W;

// ---- glass rails, 1.1 m high: [from, to, floor]
export const RAILS = [
  [[28.86, 0.12], [28.86, 3.27], F1],                                                                                   // over the first stair
  [[2.6, 3.6], [2.6, 15.35], F2], [[0.43, 3.6], [2.6, 3.6], F2], [[0.43, 15.35], [2.6, 15.35], F2],                   // the void behind the great window
  [[5.7, 3.6], [5.7, 15.35], F2], [[5.7, 3.6], [20.4, 3.6], F2], [[20.4, 3.6], [20.4, 5.23], F2],                   // over the Square
  [[17.42, 15.85], [17.42, 18.2], F2],                                                                                   // the third stair
  [[26.0, 3.6], [26.0, 15.35], F2], [[26.0, 3.6], [28.8, 3.6], F2], [[26.0, 15.35], [28.8, 15.35], F2],                 // the void along the green wall
  [[47.5, 3.4], [47.5, 18.2], F2], [[47.5, 3.4], [51.0, 3.4], F2],                                                       // over the study tables on 0+
];

// ---- the low walls that end every tier, up to 0.85 m above it, with a return along the side steps; and the timber boxes along the open west side of the seats: [from, to, foot, head]
export const BOARDS = [HALL3, HALL1].flatMap(H => H.edge.flatMap((e, i) => { const y = H.y + H.h * i, [a, b] = [H.v[0] + H.aisle, H.v[1] - H.aisle], q = e + 0.96 * H.dir; return [[[e, a], [e, b]], [[e, a], [q, a]], [[e, b], [q, b]]].map(([p, t]) => [p, t, y, y + H.h + 0.85]); }))
  .concat(SEATS.line.slice(1).map((u, i) => [[u, SEATS.v[0]], [SEATS.line[i + 2] ?? SEATS.back, SEATS.v[0]], F1, F1 + SEATS.h * (i + 2) + 0.9]));

// ---- what stands closed: [u from, to, v from, to, foot, head]
export const CLOSED = {
  lab: [N0, 30.5, -16.2, -12.45, F0, S0], stair: [39.3, 42, 0.3, 3.3, F0, SM], core: [N0, 32.4, 15.35, 21.2, F0, S0], plant: [38, 42, 21.2, 44.8, F0, SM], back: [32.4, 42, 15.35, 21.2, F0, SM], // ground floor: way to the Teaching Lab, room behind the desk, lift and toilets, plant and kitchen
  mass: [6.07, 11.09, 15.6, 18.3, F1, 10.5], toilets: [16.95, 21.7, 18.2, 29.3, F1, S1], lift1: [22.85, 25.2, 18.2, 23.1, F1, S1], flight1: [23.7, 25.2, 24.2, 29.3, F1, S1], lift2: [22.85, 25.2, 18.2, 23.1, F2, C2], flight2: [23.7, 25.2, 24.2, 29.3, F2, C2],
  seats: [SEATS.line[0], SEATS.back, 5.0, 15.33, F1 - 0.2, F1 + 0.1],
};

// ---- columns [u, v] of the four trusses, the round posts along the west front, and the slanting braces [u, height, u, height] in the planes of the trusses
export const TRUSS = [3.44, 15.35, 18.9, 30.3], COLUMNS = [3.04, 5.33, 11.43, 21.0, 25.8, 31.6, 36.6, 41.6, 47.5], POSTS = { v: 0.35, u: [3.1, 11.4, 21, 25.8, 36.6, 47.5] };
export const BRACES = [[3.2, F1, 11.2, 16.4], [25.9, 16.4, 36.4, FM], [36.8, FM, 47.4, 16.4]], BRACE0 = { v: [3.44, 30.3], line: [25.9, F0, 36.2, SM] };

// ---- floors: [u from, to, v from, to]; on the second floor the block without its voids
export const FLOOR_M = [[39.3, 45.6, 0.1, 3.75], [45.6, 51, 0.1, 18.2], [39.3, 45.6, 15.85, 18.2], [39.65, 51, 18.2, 31]];
export const FLOOR_1 = [[0.4, 28.8, 0.1, 15.85], [0.4, 32.48, 15.85, 18.2], [0.4, 39.5, 18.2, 31]];
export const VOIDS_2 = [[0.4, 2.6, 3.6, 15.35], [5.7, SEATS.back, 3.6, 15.35], [7.03, 17.42, 15.85, 18.2], [26.0, 28.8, 3.6, 15.35], [47.5, 51, 3.4, 18.2]];
export const inR = (r, u, v) => u >= r[0] && u <= r[1] && v >= r[2] && v <= r[3];
const any = (list, u, v) => { for (const r of list) if (inR(r, u, v)) return true; return false; };
export const inWing = (u, v) => { const w = WING; return u > w.u0 && u < w.u1 && v > w.v0 && v < w.v1 && !(u > w.notch[0] && v < w.notch[1]); }; // on the ground floor
export const inBlock = (u, v) => u > 0 && u < LEN && v > 0 && v < WID;
export const OUTLINE = [[10.95, -16.2], [10.95, 0], [0, 0], [0, WID], [10.95, WID], [10.95, 44.65], [42, 44.65], [42, WID], [LEN, WID], [LEN, 0], [42, 0], [42, -12.65], [30.5, -12.65], [30.5, -16.2]];

// ---- every floor at a spot, from low to high, as [height, underside]. The first is the ground: indoors the ground floor, under the jutting ends the square and the road
export function levels(u, v, out) {
  out.length = 0; const wing = inWing(u, v), block = inBlock(u, v); if (!wing && !block) return out;
  if (!wing) out.push([0, -1]); else if (inR(ROOMS.hall1.r, u, v)) out.push([tier(HALL1, u, v), -1]); else { const s = stair0(u, v); out.push([s === null ? F0 : s, -1]); }
  if (!block) { out.push([WING.top, S0]); return out; }
  if (inR(ROOMS.hall3.r, u, v)) out.push([tier(HALL3, u, v), under3(u)]);
  else if (u >= SEATS.line[0] && u <= SEATS.back && within(v, SEATS.v)) out.push([seats(u, v), S0]);
  else {
    const b = stair1(u, v), c = stair2(u, v);
    if (b !== null) out.push([b, b - 0.6]); else if (any(FLOOR_M, u, v)) out.push([FM, SM]); else if (any(FLOOR_1, u, v)) out.push([F1, S0]);
    if (c !== null) out.push([c, c - 0.35]);
  }
  if (!any(VOIDS_2, u, v)) out.push([F2, S1]);
  return out;
}
