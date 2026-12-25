// The measures of the Aula, in one place: aula.js (outside) and aulahall.js (inside) use them. No three.js in here.
// Read off drawings, looked at for reference, nothing copied: the floor plans of 2011 and the elevations in the
// "Conservation Management Plan TU Delft Aula" (De Jonge, Kerkhoven, Clarke, 2024), the building drawings of 1961 in it
// (the plan of the second floor, and the cross-section with the heights written on it), and the long section and the
// published plans in B. Schipper's report on the Aula (2022). Set to scale with the mapped outline: 110.2 by 60.6 m.
//
// s runs from the Library side (0) to Mekelweg (110.2), t across it: north is minus, south is plus. y is metres above the
// square; the drawings count from 0.60 m above it. The building is the same on both sides of t = 0, so nearly everything is
// written with v = |t|; what is not the same says so.
//
// It is a split-level building. The part toward Mekelweg lies half a storey off the part toward the Library, and two double
// stairs in the hall join them:   0.42 hall | 2.65 landing | 4.89 foyer | 7.13 stage level | 9.37 second floor | 10.33 gallery
export const FRAME = { o: [13.25, -356.4], u: [-0.91746, 0.39784], v: [0.39784, 0.91746] };
export const at = (s, t) => [FRAME.o[0] + FRAME.u[0] * s + FRAME.v[0] * t, FRAME.o[1] + FRAME.u[1] * s + FRAME.v[1] * t];
export const st = (x, z) => { const a = x - FRAME.o[0], b = z - FRAME.o[1]; return [a * FRAME.u[0] + b * FRAME.u[1], a * FRAME.v[0] + b * FRAME.v[1]]; };

// ---- the floors. Written on the section of 1961: hall, both landings, first and second floor, gallery, ceiling. PIT and MID
// follow from the number of steps in the plans (six under the stage; 18 of the 26 between the first and the second floor)
export const LOW = 0.1, H0 = 0.42, M1 = 2.65, F1 = 4.89, PIT = 6.1, M2 = 7.13, MID = 7.99, F2 = 9.37, G2 = 10.33;
export const C0 = 3.3, C1 = 4.11, C2 = 8.59, CEIL = 13.03, FOLD = 15.6; // the ceilings: of the restaurant, of the hall, of the foyer, and under the folded roof: the valleys and the ridges
export const SLAB = 0.3;                                 // how thick the landings are, and the stairs

const rect = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
export const inPoly = (r, s, t) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [p, q] = r[j]; if ((b > t) !== (q > t) && s < (p - a) * (t - b) / (q - b) + a) c = !c; } return c; };
export const both = half => [...half, ...half.filter(p => p[1] > 1e-6).reverse().map(([s, v]) => [s, -v])]; // a ring over the middle line, from its half with v >= 0

// ---- what goes up from the ground
export const SHAFT_W = rect(70, 75.9, 7.1, 18.9);        // the two towers beside the entrance; the south one holds the old lift
export const SHAFT_E = rect(40.0, 42.1, 6.4, 19.3);      // the two flat shafts between the hall and the lecture halls, orange tiles outside
export const COLS = [[57.8, 7.35], [57.8, 18.35], [57.8, 25.7], [42.8, 7.35], [42.8, 18.35], [42.8, 25.7]], COL = 1.03; // square columns, from the ground up
export const TIES = [[61.1, 7.35], [61.1, 18.35]], TIE = 0.29; // round fluted columns that hold the roof of the auditorium down
export const COLS_E = [36.8, 33.8, 24.75, 21.75], ROWS_E = [2.0, 9.15, 18.3, 25.7], COL_E = 0.6; // the small columns of the restaurant. In the front two rows (s 36.8, 33.8) only at v 2.0 and 25.7
export const PROPS = { v: [2.0, 9.15, 18.3], foot: [9.75, 12.9], top: [5.2, 13.3], w: 0.6 };   // the leaning concrete fins that carry the overhang on the Library side
export const LIFT = { car: [62.3, 65.1, -5.0, -2.35], bridge: [58.25, 62.3, -4.4, -2.8], bridgeW: [65.1, 65.5, -4.2, -3.1] }; // the glass lift of 2000 in the open middle, with bridges at F1, F2 and G2. Off the middle line: north
export const LIFT_E = rect(33.5, 37.0, -2.1, 2.1);       // the old lift behind the hall

// ---- the hall
export const HALL = { s0: 40.2, s1: 70, w: 18.35, edge: 64.35 }; // its long glass sides at v = w; west of `edge` the floor lies 0.32 m lower, level with the square
export const ENTRY = { outer: 74.75, inner: 72.0, w: 7.05 };     // two glass fronts, one behind the other, between the towers
export const PODIUM = rect(HALL.edge, 66.45, -5.65, -2.6), PODIUM_STEP = rect(HALL.edge, 67.1, -5.65, -2.0); // the raised floor at the lift, and the step round it
export const RAMP = { s0: 69.0, s1: HALL.edge, t0: -7.04, t1: -5.65 };
export const STORE = [[[67.8, 7.6], [70, 7.6], [70, 18.05], [65.3, 18.05], [65.3, 16.5], [67.8, 12.6]], [[67.9, 9.5], [70, 9.5], [70, 18.05], [65.3, 18.05], [65.3, 16.4], [67.9, 12.5]]]; // under the landings, closed: north, south
export const CELLAR = rect(61.15, 65.3, 13.2, 18.05);    // where the stairs go down to the cellar with the toilets; closed here: nothing can lie lower than the ground
export const DESK = rect(46.3, 50, 11.4, 14.3), CLOAK = [rect(48.3, 49.2, 7.7, 10.7), rect(48.3, 49.2, 11.4, 14.4), rect(48.3, 49.2, 15.1, 18)]; // the reception (south), and the cloakroom (north) as it was in 2011
export const REAR = { s: 40.25, w: 6.4, stone: [40.0, 43.3, 1.8] };  // the glass doors to the restaurant, on both sides of the wall with the memorial
export const DOOR_SIDE = [46.4, 48.3];                   // emergency doors in both long sides

// ---- behind it the restaurant, under the lecture halls (1991, where the bicycles stood)
export const REST = { s0: 10.1, s1: 39.8, w: 25.7, room: 18.2 };  // its walls; between v = room and w kitchens (south) and a bar and small rooms (north)
export const REST_N = 18.75;                             // north side: east of this the room is open up to the outer wall, west of it it is closed
export const STAGE_R = { s1: 40.2, s0: 38.1, front: 36.39, half: 5.3, wide: 5.9 }; // the landing behind the hall: down to the restaurant by three steps on each side of the old lift, and by two ramps
export const STEPS_R = { s0: 36.39, s1: 35.34, v0: 2.1, v1: 5.3 }, RAMP_R = { s0: 38.1, s1: 39.8, v0: 6.1, v1: 15.6 };
export const PORCH_E = rect(10.1, 14.5, -1.0, 1.0);      // the back door, a porch with doors at both ends
export const COUNTERS = [[[32.2, -14.3], [32.2, -9.0], [17.6, -9.0], [17.6, -9.5], [31.7, -9.5], [31.7, -14.3]], [[27.3, -16.4], [17.0, -16.4], [17.0, -24.0], [16.2, -24.0], [16.2, -14.8], [20.2, -14.8], [20.2, -15.6], [27.3, -15.6]]]; // a low wall with plants, and the bar

// ---- straight stairs. s0 is the foot, s1 the top, v0..v1 how wide, y0..y1, n risers, rails: at which v a railing runs along (a wall
// stands on the other sides). Each one stands on both sides of the building
const F = (name, s0, s1, v0, v1, y0, y1, n, rails = [], out = false) => ({ name, s0, s1, v0, v1, y0, y1, n, rails, out });
export const STAIRS = [
  F('hall to landing', 60.76, 64.94, 7.64, 12.5, H0, M1, 15, [7.45]), F('landing to foyer', 65.28, 61.07, 13.2, 18.05, M1, F1, 15),
  F('foyer to stage level', 61.37, 64.98, 7.9, 12.5, F1, M2, 13, [7.9]), F('stage level to second', 65.01, 61.4, 13.2, 18.05, M2, F2, 13),
  F('second to gallery', 61.12, 62.93, 7.95, 12.55, F2, G2, 6, [7.9]), F('second to gallery, side', 61.12, 62.93, 18.75, 21.95, F2, G2, 6),
  F('foyer to middle floor', 30.25, 25.14, 26.05, 29.6, F1, MID, 18), F('middle to second, west', 34.11, 36.21, 26.05, 29.7, MID, F2, 8), F('middle to second, east', 15.3, 13.2, 26.05, 29.7, MID, F2, 8),
  // outside, at the west end of the wings, from the square up to the terrace
  F('square to tray', 59.95, 64.75, 21.5, 25.5, 0, M1, 17, [21.5, 25.5], true), F('tray to first', 65.21, 61.06, 26.1, 29.95, M1, F1, 14, [26.1, 30.0], true),
  F('first to tray', 61.25, 65.08, 21.5, 25.5, F1, M2, 13, [21.5, 25.5], true), F('tray to second', 65.0, 60.95, 26.1, 29.95, M2, F2, 13, [26.1, 30.0], true), F('second to terrace', 61.12, 62.93, 22.2, 25.4, F2, G2, 6, [25.4], true),
];
export const STEP_MID = { v0: 16.51, v1: 14.13, s0: 21.5, s1: 25.6, y0: MID, y1: F2, n: 8 }; // the one that runs across: from the middle floor to the Frans van Hasselt hall
export const PIER = rect(60.8, 65.3, 12.5, 13.2);        // the concrete slab between the two flights
export const climb = (f, x, x0, x1) => { const k = (x - x0) / (x1 - x0); return k < 0 || k > 1 ? null : f.y0 + (f.y1 - f.y0) / f.n * Math.min(f.n, Math.floor(k * (f.n - 1) + 1e-6) + 1); }; // the riser at the foot already counts; the top is level with the floor
export const slope = (f, x, x0, x1) => f.y0 + (f.y1 - f.y0) * Math.max(0, Math.min(1, (x - x0) / (x1 - x0)));

// ---- the first floor, its foyer and the rooms toward the Library, 4.89
export const VIDE = { s0: 58.25, s1: 65.4, v: 7.9 };     // the open middle: from the hall up to the roof. On the second floor from s 60.9
export const FOYER = both([[42.9, 0], [42.9, 7.05], [42.05, 7.05], [42.05, 20.65], [57.9, 20.65], [57.9, 18.6], [61.07, 18.05], [61.07, 13.2], [61.37, 12.5], [61.37, 7.9], [58.25, 7.9], [58.25, 0]]);
export const WING1 = [[57.9, 20.65], [57.9, 25.9], [42.9, 25.9], [42.9, 29.7], [30.25, 29.7], [30.25, 26.0], [31.1, 26.0], [31.1, 25.45], [19.3, 25.45], [19.3, 20.0], [21.4, 18.8], [22.2, 18.5], [24.7, 18.5], [25.67, 18.75], [32.8, 23.3], [39.1, 23.45], [40.1, 21.9], [40.1, 20.65]]; // the corridor in the wing, past the kitchen, to the lecture halls and the stairs
export const WALL1 = [[33.4, 37.7], [12.9, 31.1]];        // the heavy wall under the edge of the lecture halls, v 25.45 to 26.0: open between these two
export const PREP = both([[29.9, 0], [29.9, 6.1], [25.67, 8.55], [24.65, 8.7], [24.65, 18.5], [22.35, 18.5], [22.35, 8.55], [21.4, 8.5], [12.7, 3.55], [12.7, 0]]); // the room behind the four stages, with the two passages between the cupboards with instruments
export const PREP_COL = [21.75, 1.85];
export const OFFICES1 = rect(42.9, 57.85, 26.0, 29.7);   // small rooms of 2001, closed

// ---- the second floor, 9.37
export const FLOOR2 = both([[57.8, 0], [57.8, 7.4], [53.6, 7.4], [53.6, 10.95], [54.9, 10.95], [54.9, 18.45], [40.1, 18.45], [40.1, 22.05], [37.2, 26.05], [36.21, 26.05], [36.21, 29.7], [42.8, 29.7], [42.8, 22.05], [61.12, 22.05], [61.12, 18.6], [61.4, 17.9], [61.4, 13.1], [61.12, 12.6], [61.12, 7.95], [60.9, 7.9], [60.9, 0]]);
export const SENATE = both([[43.8, 0], [43.8, 7.2], [44.95, 7.2], [44.95, 11.0], [53.6, 11.0], [53.6, 7.4], [57.8, 7.4], [57.8, 0]]); // the Senate hall: a T; its ways in lie at both ends of the bar, s 51.7 to 53.5
export const COMMITTEE = [rect(42.85, 57.85, -29.75, -22.05), rect(42.85, 48.7, 22.05, 29.75), rect(48.7, 57.85, 22.05, 29.75)]; // committee rooms: one on the north side, two on the south side
export const BACK2 = both([[40.15, 0], [43.8, 0], [43.8, 7.2], [44.95, 7.2], [44.95, 11.0], [54.95, 11.0], [54.95, 18.5], [40.15, 18.5]]); // closed: toilets, and the room with the gowns behind the Senate hall
export const HASSELT = both([[29.6, 0], [29.6, 6.25], [25.6, 8.6], [25.6, 14.13], [21.5, 14.13], [21.4, 8.5], [10.35, 2.2], [8.2, 2.2], [7.85, 0]]);
export const EAST2 = [[7.85, 0], [8.2, 2.2], [4.95, 6.35], [4.9, 8.0], [3.3, 8.0], [3.3, 19.1], [4.9, 19.1], [4.9, 21.1], [8.0, 25.45], [9.0, 26.05], [13.2, 26.05], [13.2, 29.7], [4.6, 29.7], [4.6, 25.5], [4.1, 25.3], [1.1, 22.4], [1.1, 2.2], [3.35, 0.6], [3.35, 0]]; // behind the big halls; a glass wall at t = 0 divides it
export const CORE_E = rect(3.3, 4.9, 8.0, 19.1);         // projection rooms, and the closed stairs to the attic over the halls
export const FLOORM = [[34.05, 23.3], [32.8, 23.25], [25.6, 18.75], [25.6, 16.51], [21.45, 16.51], [21.45, 18.8], [15.75, 22.05], [15.75, 25.45], [16.05, 26.05], [15.3, 26.05], [15.3, 29.7], [25.14, 29.7], [25.14, 25.4], [31.05, 25.4], [31.05, 29.7], [34.11, 29.7], [34.11, 26.05], [33.45, 26.05], [33.45, 25.45], [34.05, 25.45]]; // the middle floor, 7.99, round the head of the stairs
export const LOBBY_M = [[34.05, 23.6], [35.15, 23.5], [36.55, 24.7], [36.05, 25.45], [34.05, 25.45]]; // from there into the small halls, at their highest row

// ---- the four lecture halls, two and two back to back: small ones (234 seats) to the west, big ones (330) to the east. Rows are parts of circles
export const HALLS = [
  { key: 'W', c: [16.5, 13.65], dir: 1, r0: 12.88, dr: 0.951, rows: 10, lo: F1, hi: MID, ring: [[39.87, 20.1], [36.6, 24.7], [35.1, 23.25], [32.85, 23.2], [25.67, 18.75], [25.67, 8.55], [32.6, 4.5], [35.6, 4.45], [37.1, 3.0], [39.87, 6.75]] },
  { key: 'E', c: [32.0, 13.65], dir: -1, r0: 14.28, dr: 0.952, rows: 13, lo: F1, hi: F2, ring: [[21.4, 18.8], [10.35, 25.1], [8.25, 25.1], [4.97, 20.95], [4.97, 6.35], [8.25, 2.2], [10.35, 2.2], [21.4, 8.5]] },
];
export const UNDER_W = 33.85;                            // west of this the first floor runs on under the high rows of the small halls: the kitchens, and the corridor to the stairs
export const HALL_DOORS = { stageW: [[27.9, 20.1], [26.45, 19.25]], stageE: [[20.8, 19.15], [19.3, 20.0]], backW: [[36.55, 24.7], [35.15, 23.5]], backE: [[4.97, 19.3], [4.97, 20.9]] }; // the stage doors and those behind the highest row also stand mirrored in the axis of the hall, v = 13.65 (not backW)
export const tierH = (h, s, v) => { const n = Math.floor((Math.hypot(s - h.c[0], v - h.c[1]) - h.r0 + 0.42) / h.dr); return h.lo + (h.hi - h.lo) / h.rows * Math.max(0, Math.min(h.rows, n)); };
export const hallAt = (s, v) => HALLS.find(h => inPoly(h.ring, s, v));

// ---- the auditorium: a bowl of 1300 seats. A flat floor, twelve rows round three sides of it, and a broad walk behind the highest row
export const STAGE = { s0: 70.4, s1: 78.4, w: 5.05, side: 74.51, wide: 7.05 }, SIDE_STEPS = { s0: 75.51, s1: 74.51, v0: 5.05, v1: 7.05, y0: PIT, y1: M2, n: 6 }; // the stage of 2009; at both ends six steps up from the floor
export const BOWL = { rows: 12, tread: 0.885, risers: 13, s: 92.35, v: 7.9, bend: 81.7, back: 75.9 };
const N2 = [0.259, 0.966];                               // the way the long sides of the bowl face
export const bowlEdge = k => { const d = BOWL.tread * k, A = [BOWL.s + d, 3.9 + 0.58 * k], b = 91 + 0.82 * k, B = [b, BOWL.v + (d - N2[0] * (b - BOWL.bend)) / N2[1]]; return { A, B, C: [BOWL.bend + d * (1 - N2[1]) / N2[0], BOWL.v + d], D: [BOWL.back, BOWL.v + d] }; }; // the front of row k (12: of the walk behind them): straight across to A, over the corner aisle to B, along to C, and back to D at the tower
export const bowlRow = (s, v) => { // how many steps up from the flat floor
  const d = Math.max(s - BOWL.s, v - BOWL.v, N2[0] * (s - BOWL.bend) + N2[1] * (v - BOWL.v)); let n = d < 0 ? 0 : Math.min(BOWL.risers, Math.floor(d / BOWL.tread + 1e-6) + 1);
  while (n < BOWL.risers) { const { A, B } = bowlEdge(n); if ((B[0] - A[0]) * (v - A[1]) - (B[1] - A[1]) * (s - A[0]) < 0) n++; else break; } // the cut-off corners
  return n;
};
export const bowlY = n => PIT + (G2 - PIT) / BOWL.risers * n;
export const BAYS = Array.from({ length: 7 }, (_, i) => ({ s0: 84.9 + 3.02 * i, s1: 84.9 + 3.02 * (i + 1), v: 20.9 - 0.86 * i })); // the outer wall steps in: seven bays with a window each
export const AUD = [[70.05, 18.9], [70.05, 22.0], [84.9, 22.0], ...BAYS.flatMap(b => [[b.s0, b.v], [b.s1, b.v]]), [106.04, 11.0], [104.95, 11.0], [104.95, 0]]; // its walls, half: from the double doors on the gallery round to the control room (s 104.95 to 107.7, v up to 11)
export const AUD_DOORS = { gallery: [70.6, 18.9, 21.9], lobby: 75.0, terraceW: [106.04, 11.2, 14.1], terraceS: [85.05, 86.8, 20.9], stage: [70.2, 5.1, 7.05] };
const AUD_RING = both(AUD), STAGE_RING = both([[STAGE.s0, 0], [STAGE.s0, STAGE.wide], [BOWL.back, STAGE.wide], [BOWL.back, 0]]);
export const inAud = (s, t) => { const v = Math.abs(t); return (s >= BOWL.back && inPoly(AUD_RING, s, t)) || (s < BOWL.back && (inPoly(STAGE_RING, s, t) || (s > 70.05 && v > 18.9 && v < 21.9))); };
export function audY(s, t) {
  const v = Math.abs(t), T = STAGE; if (v > 18.9 && s < 82) return G2; if (s <= T.s1 && v <= T.w) return M2;
  if (s < BOWL.back && v < T.wide) { if (s <= T.side) return M2; const y = v > T.w ? climb(SIDE_STEPS, s, SIDE_STEPS.s0, SIDE_STEPS.s1) : null; return y ?? PIT; }
  return bowlY(bowlRow(s, v));
}

// ---- the galleries on the Mekelweg side: at the stage (7.13) and round the top of the auditorium (10.33)
export const LAND1 = rect(64.94, 70, 7.04, 18.35), STRIP = both([[65.4, 0], [65.4, 7.9], [64.98, 7.9], [64.98, 12.5], [65.01, 13.1], [65.01, 18.35], [70.05, 18.35], [70.05, 0]]);
export const GALLERY = both([[65.4, 0], [65.4, 7.95], [62.93, 7.95], [62.93, 12.6], [65.5, 12.6], [65.5, 18.7], [62.93, 18.7], [62.93, 22.0], [70.05, 22.0], [70.05, 0]]);
// outside: the terrace round the auditorium, its floor from the glass to the parapet; the landings of the outside stairs
export const TERRACE = [[62.93, 22.15], [84.7, 22.15], [84.7, 21.2], ...BAYS.flatMap(b => [[b.s0, b.v + 0.35], [b.s1, b.v + 0.35]]), [106.35, 11.3], [107.95, 11.3], [107.95, 0], [109.85, 0], [109.85, 18.2], [84.4, 25.5], [62.93, 25.5]];
export const TRAYS = { s0: 64.75, s1: 70, v0: 21.4, v1: 30.0, first: rect(57.95, 61.3, 21.4, 30.0), second: [[57.95, 22.15], [61.12, 22.15], [61.12, 25.5], [60.95, 26.1], [60.95, 30.0], [57.95, 30.0]] };

// a height along s from a list of [s, y], in between straight lines
export const climbOf = l => s => { if (s >= l[0][0]) return l[0][1]; for (let i = 1; i < l.length; i++) if (s >= l[i][0]) return l[i][1] + (l[i - 1][1] - l[i][1]) * (s - l[i][0]) / (l[i - 1][0] - l[i][0]); return l.at(-1)[1]; };
// ---- the outside, where the game differed from the elevations (heights above the square)
export const WING = { v0: 26.0, v1: 30.3, s0: 4.3, s1: 57.9, base: [4.02, 4.98], line: [[57.9, 0], [31.2, 0], [24, 3.25], [15.9, 3.25], [13.5, 4.5], [4.3, 4.5]], first: [4.98, 8.53], band: [8.53, 9.49], dip: [[36.8, 0], [34.1, -1.3], [31, -1.3]], second: [9.49, 12.17], top: [12.17, 13.03], posts: 1.55 }; // base: the lowest concrete band; line: how far it climbs along the wing (it follows the stairs behind it); band and dip: the one between the storeys, which ends at s 31
export const ROOF = { valley: CEIL, ridge: 16.1, tall: 19.2, line: [[0.6, 19.2], [19.2, 19.2], [23.7, 16.1], [65.4, 16.1], [69.9, 19.2], [84.8, 19.2], [106.3, 14.0]], folds: 6, step: 7.4 }; // the folded roof along the building; six folds on each side of nothing: ridges at v 3.7, 11.1, 18.5
export const EAST = { slope: [[0, 8.7], [5.8, 3.3]], face: 10.1, foot: 9.4 };  // the leaning underside on the Library side, the glass of the restaurant behind it, where the end walls meet the ground
export const LEGS = { s: [92.9, 96.0], v: 7.2 };         // where the two legs under the auditorium stand on the drawings

// ---- every floor at a spot, from low to high, as [height, underside]. Under the wings and the auditorium there is no floor here: that is the open square
export function levels(s, t, out, outside = true) {
  out.length = 0; const v = Math.abs(t); if (s < 0 || s > 110.2 || v > 30.3) return out;
  const add = (h, u) => { if (h !== null) out.push([h, u]); };
  // the ground: hall and restaurant
  if (s > 42.1 && s < HALL.s1 && v < HALL.w) add(ground(s, t), 0); else if (s >= HALL.s1 && s < ENTRY.outer && v < ENTRY.w) add(LOW, 0); else if (s >= 40 && s <= 42.1 && v < REAR.w) add(H0, 0); else if (s > REST.s0 && s < 40 && v < REST.w) add(landingR(s, v), 0);
  if (inPoly(LAND1, s, v)) add(M1, M1 - SLAB);
  // the stairs
  for (const f of STAIRS) { if (f.out && !outside) continue; if (v < f.v0 || v > f.v1 || s < Math.min(f.s0, f.s1) || s > Math.max(f.s0, f.s1)) continue; const y = climb(f, s, f.s0, f.s1); add(y, y - SLAB - 0.15); }
  if (s > STEP_MID.s0 && s < STEP_MID.s1 && v < STEP_MID.v0 && v > STEP_MID.v1) { const y = climb(STEP_MID, v, STEP_MID.v0, STEP_MID.v1); add(y, C2 - 1); }
  // the four halls and the auditorium
  const h = s < 40 && v > 2 && v < 25.5 ? hallAt(s, v) : null; if (h) { const y = tierH(h, s, v); add(y, h.dir > 0 && s > UNDER_W ? 7 : C0); }
  if (s > 70.05 && inAud(s, t)) { const y = audY(s, t); add(y, y - 0.6); return sorted(out); }
  // the floors
  if (inPoly(FOYER, s, t) || inPoly(WING1, s, v)) add(F1, s < 40.1 || v > 20.65 ? 4.0 : C1); else if (inPoly(PREP, s, t)) add(F1, C0);
  if (inPoly(STRIP, s, t)) add(M2, M2 - SLAB);
  if (inPoly(FLOORM, s, v) || inPoly(LOBBY_M, s, v)) add(MID, 7.2);
  for (const [, a, b, y] of SILLS) if (nearSeg(s, v, a, b) < 0.65 && !out.some(q => Math.abs(q[0] - y) < 0.5)) add(y, y < 0.5 ? 0 : y - SLAB);
  if (inPoly(FLOOR2, s, t) || inPoly(SENATE, s, t) || inPoly(HASSELT, s, t) || inPoly(EAST2, s, v) || COMMITTEE.some(r => inPoly(r, s, t))) add(F2, C2);
  if (inPoly(GALLERY, s, t)) add(G2, G2 - SLAB - 0.2);
  for (const [r, ys] of [[LIFT.bridge, [F1, F2]], [LIFT.bridgeW, [M2, G2]]]) if (s > r[0] && s < r[1] && t > r[2] && t < r[3]) for (const y of ys) if (!out.some(q => Math.abs(q[0] - y) < 0.01)) add(y, y - SLAB);
  if (outside) { if (inPoly(TERRACE, s, v)) add(G2, 9.7); const T = TRAYS; if (s > T.s0 && s < T.s1 && v > T.v0 && v < T.v1) { add(M1, 2.2); if (s > 65) add(M2, 6.3); } if (inPoly(T.first, s, v)) add(F1, 4.0); if (inPoly(T.second, s, v)) add(F2, C2); }
  return sorted(out);
}
const nearSeg = (s, v, a, b) => { const x = b[0] - a[0], y = b[1] - a[1], k = Math.max(0, Math.min(1, ((s - a[0]) * x + (v - a[1]) * y) / (x * x + y * y))); return Math.hypot(s - a[0] - x * k, v - a[1] - y * k); };
const sorted = l => l.sort((a, b) => a[0] - b[0]);
function ground(s, t) { // the floor of the hall: a low part inside the doors, a ramp and a step up to the rest
  if (s < HALL.edge || Math.abs(t) > ENTRY.w) return H0;
  if (t < RAMP.t1 && t > RAMP.t0) return s > RAMP.s0 ? LOW : LOW + (H0 - LOW) * (RAMP.s0 - s) / (RAMP.s0 - RAMP.s1);
  return inPoly(PODIUM, s, t) ? H0 : inPoly(PODIUM_STEP, s, t) || s < HALL.edge + 0.35 ? (LOW + H0) / 2 : LOW;
}
function landingR(s, v) { // behind the hall: the landing, three steps down in the middle, a ramp along the wall
  const R = STAGE_R, P = RAMP_R; if (s > R.s0 && v >= P.v0) return v > P.v1 || s > P.s1 ? LOW : H0 - (H0 - LOW) * (v - P.v0) / (P.v1 - P.v0);
  if (s > R.s0 ? v < P.v0 : s > R.front && v < R.wide) return H0; if (s > STEPS_R.s1 && s <= STEPS_R.s0 && v > STEPS_R.v0 && v < STEPS_R.v1) return H0 - (H0 - LOW) * Math.min(3, Math.floor((STEPS_R.s0 - s) / 0.35) + 1) / 3; return LOW;
}

// ---- walls and doors. Each wall: [from, to, lowest, highest, only, look, thick] with points [s, v], on both sides of the building; `only`: -1 north,
// 1 south. look: what its left and its right side are made of, seen from `from` to `to` in the half with v >= 0: c concrete, w dark
// wood, b light bamboo boards, h white, d dark, o orange mosaic, - nothing (nobody sees it); g: a glass wall with a frame; n: drawn on its own
const line = (look, pts, lo, hi, only = 0, t = 0.2) => pts.slice(1).map((p, i) => [pts[i], p, lo, hi, only, look, t]), ring = (look, r, ...a) => line(look, [...r, r[0]], ...a);
// A door is [name, from, to, floor, open, only]
export const DOORS = [
  ['main entrance', [74.75, 0], [74.75, 1.7], LOW, true], ['main entrance, side', [74.75, 4.2], [74.75, 6.2], LOW, true], ['main entrance, second front', [72.0, 0], [72.0, 1.7], LOW, true], ['main entrance, second front, side', [72.0, 4.2], [72.0, 6.2], LOW, true], ['side door of the hall', [46.4, 18.35], [48.3, 18.35], H0, false],
  ['hall to restaurant', [40.25, 2.1], [40.25, 6.2], H0, true], ['back door', [10.1, 0], [10.1, 1.0], LOW, true], ['back door, inner', [14.5, 0], [14.5, 1.0], LOW, true],
  ['landing to the tower', [70, 9.7], [70, 11.7], M1, false], ['cellar', [61.15, 14.4], [61.15, 16.0], H0, false], ['store', [67.8, 9.6], [67.8, 10.5], H0, false],
  ['foyer to the wing', [54.4, 20.65], [56.6, 20.65], F1, true], ['foyer to the wing, east', [44.0, 20.65], [46.2, 20.65], F1, true], ['kitchen', [36.9, 23.45], [37.9, 23.45], F1, false], ['wing to the outside stairs', [57.9, 22.3], [57.9, 24.4], F1, true],
  ['passage behind the stages', [22.6, 18.5], [24.4, 18.5], F1, true], ['small hall, stage', ...HALL_DOORS.stageW, F1, true], ['small hall, stage, inside', [27.9, 7.2], [26.45, 8.05], F1, true], ['big hall, stage', ...HALL_DOORS.stageE, F1, true], ['big hall, stage, inside', [20.8, 8.15], [19.3, 7.3], F1, true],
  ['stage door', [70.2, 5.2], [70.2, 6.95], M2, true], ['tower', [70, 9.7], [70, 11.7], M2, false], ['tower, gallery', [70, 9.7], [70, 11.7], G2, false],
  ['small hall, back', ...HALL_DOORS.backW, MID, true], ['small hall, lobby', [34.05, 23.75], [34.05, 25.3], MID, true], ['Frans van Hasselt hall, side', [22.5, 14.13], [24.6, 14.13], F2, true], ['Frans van Hasselt hall, east', [7.8, 0.3], [7.8, 1.9], F2, true],
  ['big hall, back', [4.97, 19.3], [4.97, 20.9], F2, true], ['big hall, back, inner', [4.97, 6.4], [4.97, 8.0], F2, true], ['east landing', [9.8, 26.9], [9.8, 28.9], F2, true],
  ['Senate hall', [53.5, 8.2], [53.5, 10.2], F2, true], ['Senate hall, inner', [51.7, 8.2], [51.7, 10.2], F2, true], ['committee room', [55.1, 22.05], [56.7, 22.05], F2, true], ['committee room, second door', [44.3, 22.05], [45.9, 22.05], F2, true], ['toilets', [54.95, 12.4], [54.95, 13.4], F2, false], ['wing, second floor', [40.8, 22.05], [42.4, 22.05], F2, true],
  ['auditorium', [70.6, 19.4], [70.6, 21.5], G2, true], ['auditorium, inner', [75.0, 19.4], [75.0, 21.5], G2, true], ['terrace', [67.7, 22.05], [69.7, 22.05], G2, true], ['second floor to the outside', [58.0, 22.05], [59.8, 22.05], F2, true], ['terrace, far end', [106.04, 11.4], [106.04, 14.1], G2, false],
];
const SILLS = DOORS.filter(d => d[4]); // the floor runs on under an open door
export const AUD_OUT = [[84.9, 22.05], ...BAYS.flatMap(b => [[b.s0, b.v], [b.s1, b.v]]), [106.04, 11.1]]; // the outer wall of the auditorium, from the corner by the gallery round to the front
const E = HALLS[1].ring;
export const WALLS = [
  // the ground
  ...line('n', [[70, 18.35], [42.1, 18.35]], 0, C1, 0, 0.3), ...ring('h|h', STORE[0], H0, M1 - SLAB, -1, 0.1), ...ring('h|h', STORE[1], H0, M1 - SLAB, 1, 0.1), ...line('n', [[74.75, 0], [74.75, 7.1]], LOW, 4.7), ...line('g', [[72, 0], [72, 7.1]], LOW, 4.7),
  ...line('c|c', [[40.25, 0], [40.25, 1.8]], H0, C1, 0, 0.5), ...line('g', [[40.25, 1.8], [40.25, 6.4]], H0, C1), ...line('n', [[10.1, 0], [10.1, 18.2]], LOW, C0), ...line('n', [[10.1, 18.2], [10.1, 25.7], [18.75, 25.7]], LOW, C0, -1), ...line('g', [[14.5, 0], [14.5, 1.0]], LOW, 2.6), ...line('n', [[14.5, 1.0], [10.1, 1.0]], LOW, 2.6), ...line('c|c', [[38.05, 5.9], [38.05, 15.6]], LOW, 1.4, 0, 0.15),
  // the first floor
  ...line('h|h', [[57.9, 20.65], [40.2, 20.65]], F1, C2, 0, 0.15), ...line('n', [[57.9, 18.35], [57.9, 26.0]], F1, C2), ...line('n', [[57.9, 18.35], [70, 18.35]], M1, F2), ...line('n', [[57.9, 29.75], [4.6, 29.75]], F1, CEIL),
  ...WALL1.flatMap(([a, b]) => line('c|c', [[a, 25.7], [b, 25.7]], F1, MID - 0.1, 0, 0.5)), ...line('h|-', [[19.3, 25.45], [19.3, 20.0]], F1, 7.2), ...line('-|h', [[24.65, 18.5], [24.65, 8.7], [25.67, 8.5]], F1, 7.2), ...line('h|-', [[22.35, 18.5], [22.35, 8.55], [21.4, 8.45]], F1, 7.2), ...line('-|h', [[29.9, 6.1], [29.9, 0]], F1, 7.2), ...line('h|-', [[12.7, 3.55], [12.7, 0]], F1, 7.2), ...line('g', [[22.35, 18.5], [24.65, 18.5]], F1, 7.2), ...line('c|-', [[21.4, 18.8], [22.4, 18.5]], F1, 7.2), ...line('c|-', [[24.6, 18.5], [25.67, 18.75]], F1, 7.2),
  // the stage level and the gallery
  ...line('c|d', [[70.15, 0], [70.15, 7.1]], 4.7, CEIL, 0, 0.3), ...line('w|w', [[70.6, 18.9], [70.6, 22.05]], G2, CEIL), ...line('w|b', [[75.0, 18.9], [75.0, 22.05]], G2, CEIL), ...line('n', [[57.9, 22.05], [62.93, 22.05]], F2, CEIL), ...line('n', [[62.93, 22.05], [70.6, 22.05]], G2, CEIL), ...line('-|w', [[70.6, 22.05], [75, 22.05]], G2, CEIL), ...line('-|b', [[75, 22.05], ...AUD_OUT], G2, CEIL),
  ...line('-|b', [[106.04, 11.1], [104.95, 11.1]], G2, CEIL), ...line('-|d', [[104.95, 11.1], [104.95, 0]], G2, CEIL),
  // the second floor
  ...line('b|w', [[57.75, 0], [57.75, 7.35], [51.6, 7.35]], F2, CEIL, 0, 0.25), ...line('g', [[53.5, 7.45], [53.5, 11.0]], F2, CEIL), ...line('b|w', [[51.7, 7.45], [51.7, 11.0]], F2, CEIL), ...line('h|w', [[42.85, 22.05], [57.9, 22.05]], F2, CEIL), ...line('h|h', [[42.85, 22.05], [42.85, 29.75]], F2, CEIL), ...line('h|-', [[57.85, 22.05], [57.85, 29.75]], F2, CEIL), ...line('h|h', [[48.7, 22.05], [48.7, 29.75]], F2, CEIL, 1),
  ...line('g', [[40.15, 22.05], [42.8, 22.05]], F2, CEIL), ...line('-|c', [[40.15, 18.3], [40.15, 22.05], [37.2, 26.0], [36.21, 26.0]], F2, CEIL),
  ...line('g', [[34.05, 23.2], [34.05, 25.5]], MID, 12), ...line('c|h', [[33.45, 25.7], [37.2, 25.7]], MID, CEIL, 0, 0.5), ...line('c|c', [[31.1, 25.7], [24.8, 25.7]], MID - 0.1, MID + 1.05, 0, 0.5), ...line('h|-', [[36.6, 24.7], [36.0, 25.6]], MID, 12), ...line('c|c', [[31.05, 25.7], [31.05, 29.7]], MID - 0.3, MID + 1.05, 0, 0.12),
  ...line('-|w', [[29.6, 6.25], [29.6, 0]], F2, CEIL), ...line('-|h', [[15.75, 22.05], [15.75, 25.45]], MID, CEIL), ...line('c|c', [[8.0, 25.7], [16.1, 25.7]], MID, CEIL, 0, 0.5), ...line('g', [[21.4, 14.13], [25.67, 14.13]], F2, CEIL),
  ...line('g', [[7.8, 0], [7.8, 2.2]], F2, CEIL), ...line('g', [[3.35, 0], [7.8, 0]], F2, CEIL), ...line('-|h', [[3.35, 0], [3.35, 0.6], [1.1, 2.2], [1.1, 22.4], [4.1, 25.3], [4.6, 25.5], [4.6, 29.75]], F2, CEIL), ...line('g', [[9.8, 26.0], [9.8, 29.75]], F2, CEIL),
  // the four halls: on the left you are in the hall
  ...line('w|c', [E[0], E[1], E[2]], F1, CEIL, 0, 0.36), ...line('w|h', [E[2], E[3], E[4], E[5]], F2 - 0.6, CEIL, 0, 0.36), ...line('w|w', [E[5], E[6]], F1, CEIL, 0, 0.36), ...line('w|h', [E[6], E[7]], F1, 7.3, 0, 0.36), ...line('w|w', [E[6], E[7]], 7.3, CEIL, 0, 0.36), ...line('h|w', [E[7], E[0]], F1, CEIL, 0, 0.36),
  ...line('w|c', [[33.85, 23.2], [32.85, 23.2], [25.67, 18.75]], F1, CEIL, 0, 0.36), ...line('h|w', [[25.67, 18.75], [25.67, 8.55]], F1, CEIL, 0, 0.36), ...line('w|h', [[25.67, 8.55], [32.6, 4.5]], F1, 7.3, 0, 0.36), ...line('w|w', [[25.67, 8.55], [32.6, 4.5]], 7.3, CEIL, 0, 0.36), ...line('w|-', [[32.6, 4.5], [35.6, 4.45], [37.1, 3.0], [39.87, 6.75], [39.87, 20.1]], 6.8, CEIL, 0, 0.36), ...line('w|c', [[39.87, 20.1], [36.6, 24.7]], 6.8, CEIL, 0, 0.36), ...line('w|h', [[36.6, 24.7], [35.1, 23.25], [33.85, 23.2]], 6.8, CEIL, 0, 0.36), ...line('n', [[33.85, 23.2], [33.85, 4.5]], F1, 6.8),
];
// whole closed blocks: [name, outline with v >= 0, lowest, highest, only]
export const BLOCKS = [
  ['tower', SHAFT_W, 0, CEIL], ['shaft', SHAFT_E, 0, C1], ['cellar', CELLAR, H0, M1], ['pier', PIER, H0, G2 + 1.05], ['foyer wall', [[40.2, 0], [42.95, 0], [42.95, 7.0], [42.1, 7.0], [42.1, 20.65], [40.2, 20.65]], F1, C2], ['kitchens', [[40.2, 0], [40.2, 21.9], [39.1, 23.45], [33.85, 23.45], [33.85, 4.5], [32.6, 4.5], [29.95, 6.05], [29.95, 0]], F1, 6.8],
  ['offices', OFFICES1, F1, C2], ['restaurant kitchens', rect(REST.s0, REST.s1, REST.room, REST.w), 0, C0, 1], ['restaurant rooms', rect(REST_N, REST.s1, REST.room, REST.w), 0, C0, -1], ['old lift', rect(33.5, 37.0, 0, 2.1), 0, C0], ['toilets', BACK2.filter(p => p[1] >= 0), F2, CEIL], ['projection', CORE_E, F2, CEIL],
  ['lift', rect(LIFT.car[0], LIFT.car[1], -LIFT.car[3], -LIFT.car[2]), H0, CEIL, -1], ['control room', rect(104.95, 107.7, 0, 11.1), G2, CEIL], ['east closet', [[19.3, 20.0], [19.3, 25.45], [13.0, 25.45], [13.0, 23.6]], F1, 7.2],
];
// all walls of one side (k -1 north, 1 south) with the open doors cut out of them, as [from, to, lowest, highest, look, thick]: for drawing and for what stops you.
// A door also goes through a second wall that runs along it close by; shut doors cut nothing
export const DOOR_H = 2.25;
export function cutWalls(k) {
  let list = WALLS.filter(w => !w[4] || w[4] === k).map(([p, q, lo, hi, , ...look]) => [p, q, lo, hi, ...look]);
  for (const [, a, b, y, open, only] of DOORS) { if (!open || (only && only !== k)) continue; const out = [];
    for (const w of list) { const [p, q, lo, hi, ...look] = w, L = Math.hypot(q[0] - p[0], q[1] - p[1]), x = (q[0] - p[0]) / L, z = (q[1] - p[1]) / L, along = c => (c[0] - p[0]) * x + (c[1] - p[1]) * z, off = c => Math.abs((c[0] - p[0]) * z - (c[1] - p[1]) * x);
      const u0 = Math.max(0, Math.min(along(a), along(b))), u1 = Math.min(L, Math.max(along(a), along(b))), pt = u => [p[0] + x * u, p[1] + z * u]; if (off(a) > 0.75 || off(b) > 0.75 || u1 - u0 < 0.05 || lo > y + DOOR_H - 0.1 || hi < y + 0.1) { out.push(w); continue; }
      if (u0 > 0.02) out.push([p, pt(u0), lo, hi, ...look]); if (L - u1 > 0.02) out.push([pt(u1), q, lo, hi, ...look]); if (hi > y + DOOR_H) out.push([pt(u0), pt(u1), y + DOOR_H, hi, ...look]); if (lo < y - 0.05) out.push([pt(u0), pt(u1), lo, y - 0.03, ...look]); }
    list = out; }
  return list;
}
// the edges with a railing: [points, floor, top]. The stairs have their own (rails in STAIRS)
const R = (y, ...p) => [p, y, y + 1.05];
export const RAILS = [
  R(M1, [60.7, 7.3], [70, 7.3]), R(F1, [61.37, 7.9], [58.25, 7.9], [58.25, 0]), R(M2, [70, 18.1], [65, 18.1]), R(M2, [64.98, 7.9], [65.5, 7.9], [65.5, 0]), R(F2, [61.12, 7.9], [60.9, 7.9], [60.9, 0]), R(G2, [62.93, 7.9], [65.4, 7.9], [65.4, 0]),
  [[[61.4, 12.6], [65.45, 12.6], [65.45, 18.65], [61.4, 18.65]], F2, G2 + 1.05], // round the stairwell on the second floor and the gallery
  R(H0, [HALL.edge, 7.04], [65.9, 7.04]), R(M2, [STAGE.s1, STAGE.w], [STAGE.side, STAGE.w]),
  R(M1, [65, 21.4], [70, 21.4], [70, 30.0], [65, 30.0]), R(F1, [61.2, 21.45], [57.95, 21.45]), R(F1, [57.95, 30.0], [61.1, 30.0]), R(M2, [65, 21.4], [70, 21.4], [70, 30.0], [65, 30.0]), R(F2, [57.95, 30.0], [61.0, 30.0]), R(F2, [61.12, 25.45], [60.95, 26.05]), // the trays outside
  R(G2, [62.93, 25.45], [84.4, 25.45], [109.8, 18.15], [109.8, 0]),
];

// ---- the ways to walk, for the tests: the spots one after another as [s, t, height]. Doors named above stand open there
const W = (name, ...p) => ({ name, p });
export const ROUTES = [
  W('in at the front and out at the back', [84, 0, 0], [73, 0.5, LOW], [68, 1, LOW], [60, 0, H0], [44, 4, H0], [41, 4, H0], [38.8, 4, H0], [37, 4, H0], [34.5, 3.8, LOW], [30, 4, LOW], [16, 0, LOW], [12, 0, LOW], [8, 0, 0]),
  W('up the main stairs to the foyer', [58, -10, H0], [67, -10, M1], [67, -15.5, M1], [59, -15.5, F1], [50, 0, F1]), W('and on to the gallery', [59, -10, F1], [67, -10, M2], [67, -15.5, M2], [59, -15.5, F2], [59, -10, F2], [66, -10, G2], [67.5, 0, G2]),
  W('the south stairs', [58, 10, H0], [67, 10, M1], [67, 15.5, M1], [59, 15.5, F1], [59, 10, F1], [67, 10, M2], [67, 15.5, M2], [59, 15.5, F2], [59, 10, F2], [66, 10, G2]),
  W('onto the stage and up through the bowl', [67, 0, M2], [68, -6, M2], [72, -6, M2], [73, -6, M2], [76.8, -6.4, PIT], [79.6, -6.4, PIT], [79.6, 0, PIT], [85, 0, PIT], [91.6, 0, PIT], [91.5, -4.3, PIT], [94, -6.2, null], [102, -11.6, null], [103.9, -13, G2]), W('into the auditorium by the gallery', [67, -20.4, G2], [73, -20.4, G2], [80, -20.4, G2], [90, -19, G2], [97.5, -16.2, G2], [103.6, -12, G2], [103.9, 0, G2], [103.6, 12, G2], [97.5, 16.2, G2], [90, 19, G2], [73, 20.4, G2], [67, 20.4, G2]),
  W('along the wing to the lecture halls', [55.5, -19, F1], [55.5, -23, F1], [41, -24, F1], [37.8, -24.5, F1], [32, -24.6, F1], [27, -21, F1], [27.4, -16, F1]), W('up the wing stairs to the small hall', [32.2, -24.6, F1], [32.2, -28, F1], [31, -28, F1], [24, -28, MID], [23, -24, MID], [30, -24.4, MID], [33.5, -24.5, MID], [35, -24.5, MID], [37, -22.5, MID], [38.9, -16, MID], [37.4, -21.9, null], [33, -22.3, null], [28.2, -19.2, null], [27, -14, F1]),
  W('round by the second floor', [59, -20.3, F2], [44, -20.3, F2], [41.7, -21, F2], [41.7, -23.5, F2], [38, -28, F2], [32.5, -28, MID], [32.5, -25.5, MID], [23.6, -20, MID], [23.6, -12, F2], [23, 0, F2], [12, 1.2, F2], [9, 1, F2], [6.5, 1, F2], [3.9, 3, F2], [2.75, 10, F2], [2.75, 20.2, F2], [4.2, 20.2, F2], [6.0, 20.1, null], [6.9, 21.6, null], [8.8, 24.2, null], [11.6, 23.35, null], [16, 20.85, null], [19.4, 18.2, F1]),
  W('and back by the east stairs', [2, 20, F2], [4.5, 22.6, F2], [6.6, 26, F2], [6.6, 28, F2], [12, 28, F2], [17, 28, MID], [23.6, 24, MID], [23.6, 12, F2], [23.6, 0, F2]), W('behind the stages', [23.5, -22, F1], [23.5, -16, F1], [23.5, 0, F1], [23.5, 16, F1], [23.5, 22, F1]), W('from there onto a stage', [23.5, 0, F1], [27.0, 6.6, F1], [27.8, 9, F1]), W('the Senate hall', [59, 9.2, F2], [54.4, 9.2, F2], [52.6, 9.2, F2], [50, 9, F2], [50, 0, F2]),
  W('up the outside stairs and in again', [58, -23.5, 0], [67.5, -23.5, M1], [67.5, -28, M1], [59.5, -28, F1], [59.5, -23.5, F1], [67.5, -23.5, M2], [67.5, -28, M2], [59.5, -28, F2], [59.5, -23.8, F2], [65, -23.8, G2], [68.7, -23.8, G2], [68.7, -20, G2]), W('from the outside stairs into the wing', [59.5, 23.4, F1], [56, 23.4, F1]),
  W('a committee room', [56, -20, F2], [56, -24, F2]), W('the terrace', [68.7, -20, G2], [68.7, -24, G2], [84.5, -23.6, G2], [107.2, -17.4, G2], [108.8, -14, G2], [108.8, 14, G2], [107.2, 17.4, G2], [84.5, 23.6, G2], [68.7, 24, G2], [68.7, 20, G2]), W('the ramp in the hall', [70, -6.4, LOW], [66, -6.4, null], [62, -6.4, H0]), W('the ramp to the restaurant', [39, -4, H0], [39, -10, null], [39, -16.7, LOW], [36, -16.7, LOW], [34, -8, LOW]),
];
