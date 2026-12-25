// The measures of BK City, in one place: bkcity.js (outside) and bkhall.js (inside) use them.
// Read off drawings that the architects show on their own pages, set to scale with the mapped outline; nothing is copied:
//   - the ground floor and the long section through the entrance and the model hall (Braaksma & Roos);
//   - the orange hall with all its walls, and the section of the grandstand with its sizes in mm (MVRDV);
//   - the floor scheme of the faculty, for the names, the stairs and the first floor.
// a runs along the front (east is +), b from the street into the building, as in bkcity.js. Heights are metres above the
// ground, which is flat here. GUESS marks what no drawing shows.
export const FRAME = { o: [-250, -725], u: [0.6402, -0.7682], v: [0.7682, 0.6402] };

// ---- the floors
export const HALL = 0.06, MAIN = 0.9, PLUS = 3.875, FIRST = 6.85, MEZZ = 10.2; // the glass halls, the street, the landing between, the first floor, the gallery in the library
export const C0 = 6.3, C1 = 13.4, CM = 9.85;            // the ceilings under the first floor, above it, and under that gallery
export const DECK = 3.92, DECK_LOW = 3.35;             // the work decks in the model hall, and the underside of their beams
export const HOUSE = { low: 4.7, high: 7 };            // the old boiler house: its low parts and the big room
export const ROOF = { frame: 10.9, deck: 12.75, top: 13.6 }; // the glass halls: the underside of the steel frame, of the roof on it, the top edge of the glass
// the outside, from the same section: two metres taller than bkcity.js had it. Windows below and above, frieze, cornice, the strip of windows, the edge of the roof
export const FRONT = { G0: 2.2, G1: 6.25, U0: 8.2, U1: 12.3, FRIEZE: 13.45, CORNICE: 14.1, STRIP: 15.6, EAVE: 15.77, RISE: 5.95, PYRAMID: 9.2, BAY: 15.7, CUPOLA: 26.5 };

export const inPoly = (r, u, v) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [p, q] = r[j]; if ((b > v) !== (q > v) && u < (p - a) * (v - b) / (q - b) + a) c = !c; } return c; };
const inBox = ([a0, a1, b0, b1], a, b) => a >= a0 && a <= a1 && b >= b0 && b <= b1;

// ---- what is indoors: [a0, a1, b0, b1], inside the walls. Walls and doors: WALLS below
export const ROOMS = {
  entrance: [-2.82, 12.52, 4.5, 17.65], streetE: [12.88, 36.55, 13.15, 16.45], streetW: [-26.0, -3.18, 13.15, 16.45], books: [12.88, 24.55, 4.5, 12.95],
  lobbyE: [36.85, 48.05, 13.35, 22.15], sideE: [45.15, 48.05, -15.45, 12.85], front: [45.15, 94.3, -15.45, -12.5], expo: [82.5, 94.1, -12.5, 22.0],
  lobbyW: [-34.3, -26.65, 13.55, 22.05], sideW: [-38.0, -34.6, 13.55, 22.05], berlage: [-42.1, -38.9, 13.95, 27.6],
};
export const SOUTH = [-19.4, 29.7, 17.1, 49.6], EAST = [48.7, 81.8, -11.6, 16.75]; // the model hall and the orange hall
export const NECK = [-2, 12.7, 49.1, 53.4], KETEL = [-11.7, 22.4, 53.4, 78.6];     // the restaurant in the old boiler house, and its front part that reaches into the model hall
export const BAY = [-3.2, 12.9, 0.8, 18.3];

// ---- stairs: a box, the way up along 'a' or 'b' from one end to the other, the height it starts at, how many steps, how
// high they go, and whether you can get under it
const st = (box, axis, from, to, y, y1, n, open = false) => ({ box, axis, from, to, y, y1, n, open });
const R9 = (FIRST - MAIN) / 4, R12 = (FIRST - MAIN) / 3;
const E = { a: [40.9, 43.0], b0: [17.45, 19.1], b1: [20.0, 21.7], far: [39.2, 40.9], near: [43.0, 44.65] };            // the free-standing stair in the east: four flights of nine steps to a storey
const W = { l: [-28.7, -26.65], r: [-34.3, -32.0], b: [16.4, 20.0], back: [20.0, 22.05] };                            // the stone one in the west: three flights of twelve along the walls
export const STAIRS = {
  door: st([-2.7, 12.4, -1.0, 0.8], 'b', -1.0, 0.8, 0, 0.75, 5),
  e1: st([...E.a, ...E.b0], 'a', 43.0, 40.9, MAIN, MAIN + R9, 9), e2: st([...E.a, ...E.b1], 'a', 40.9, 43.0, MAIN + R9, PLUS, 9),
  e3: st([...E.a, ...E.b0], 'a', 43.0, 40.9, PLUS, PLUS + R9, 9, true), e4: st([...E.a, ...E.b1], 'a', 40.9, 43.0, PLUS + R9, FIRST, 9, true),
  w1: st([...W.l, ...W.b], 'b', 16.4, 20.0, MAIN, MAIN + R12, 12), w2: st([-32.0, -28.7, ...W.back], 'a', -28.7, -32.0, MAIN + R12, MAIN + 2 * R12, 12, true), w3: st([...W.r, ...W.b], 'b', 20.0, 16.4, MAIN + 2 * R12, FIRST, 12, true),
  deckE1: st([19.6, 25.6, 21.05, 22.35], 'a', 19.6, 25.6, HALL, DECK, 21, true), deckE2: st([19.6, 25.6, 44.2, 45.5], 'a', 19.6, 25.6, HALL, DECK, 21, true),
  deckW1: st([-15.4, -9.4, 21.05, 22.35], 'a', -9.4, -15.4, HALL, DECK, 21, true), deckW2: st([-15.4, -9.4, 44.2, 45.5], 'a', -9.4, -15.4, HALL, DECK, 21, true),
  corridor: st([68.3, 69.6, -11.6, -10.2], 'b', -10.2, -11.6, HALL, MAIN, 5),   // from the orange hall up to the front corridor
  coffee: st([84.2, 86.6, 14.35, 15.6], 'b', 14.35, 15.6, MAIN, MAIN + 0.8, 5),       // onto the raised floor of the coffee bar
  lib1: st([7.7, 8.9, 2.6, 3.9], 'b', 3.9, 2.6, FIRST, FIRST + 1.15, 7), lib2: st([9.0, 10.2, 2.6, 5.0], 'b', 2.6, 5.0, FIRST + 1.15, MEZZ, 13, true), // GUESS: how far along the library it stands
};
export const stairAt = (s, a, b) => { if (!inBox(s.box, a, b)) return null; const t = ((s.axis === 'a' ? a : b) - s.from) / (s.to - s.from); return s.y + (s.y1 - s.y) * Math.min(s.n, Math.floor(t * s.n + 1e-6) + 1) / s.n; };
export const slopeAt = (s, a, b) => s.y + (s.y1 - s.y) * Math.max(0, Math.min(1, ((s.axis === 'a' ? a : b) - s.from) / (s.to - s.from)));
// landings and other flat pieces above the floor: [a0, a1, b0, b1, height, underside]
export const LANDINGS = [
  [...E.far, 17.45, 21.7, MAIN + R9, 0], [...E.near, 17.45, 21.7, PLUS, PLUS - 0.35], [...E.far, 17.45, 21.7, PLUS + R9, PLUS + R9 - 0.35],
  [...W.l, ...W.back, MAIN + R12, 0], [...W.r, ...W.back, MAIN + 2 * R12, MAIN + 2 * R12 - 0.35],
  [7.7, 10.2, 1.3, 2.6, FIRST + 1.15, 0], [9.0, 10.2, 5.0, 6.6, MEZZ, CM],
];
export const HOLES = [[39.2, 43.0, 17.45, 21.7], [-34.3, -26.65, 16.4, 22.05]]; // in the first floor, over the stairs
export const COFFEE = [82.5, 94.1, 15.6, 22.0, MAIN + 0.8];   // the raised wooden floor by the windows
export const LIBRARY = [-2.82, 12.52, 1.3, 12.6], GALLERY = [-2.82, 12.52, 6.6, 12.6];
export const skylights = ([a0, a1, b0, b1]) => { const out = []; for (let a = a0 + 3; a < a1 - 3; a += 5.4) for (let b = b0 + 4.2; b < b1 - 2; b += 5.4) out.push([a, b]); return out; }; // the middles of the rooflights of a hall, 2.7 by 1.8 m
export const WORKSHOPS = [[19.8, 29.4, 22.5, 44.1], [-19.1, -9.6, 22.5, 44.1]]; // glass rooms with machines under the decks: closed
export const DECKS = [[16.0, 29.4, 19.8, 46.6], [-19.1, -5.7, 19.8, 46.6]];
export const WELLS = [[19.6, 25.6, 21.05, 22.35], [19.6, 25.6, 44.2, 45.5], [-15.4, -9.4, 21.05, 22.35], [-15.4, -9.4, 44.2, 45.5]]; // where the stairs come up through them

// ---- the round steps in the model hall, with a ramp on both sides along a low dark wall
export const STAGE = { c: [5.1, 23.4], r: 3.35, tread: 0.35, n: 5, half: 4.0, end: 10.4, line: a => 22.1 - Math.max(0, Math.abs(a - 5.1) - 4.0) * 0.265, wide: 1.4, foot: 16.1 }; // half: where the ramps begin beside the middle; end: how far the upper floor goes on behind the wall; foot: where they reach the floor
export const stageAt = (a, b) => {
  const S = STAGE, x = Math.abs(a - S.c[0]), l = S.line(a); // the same on both sides
  if ((b <= l && x <= S.end) || (x <= S.half && b <= l + S.wide)) return MAIN;
  if (x > S.half && x <= S.foot && b > l && b <= l + S.wide) return MAIN + (HALL - MAIN) * (x - S.half) / (S.foot - S.half);
  const r = b > S.c[1] ? Math.hypot(x, b - S.c[1]) : x; if (b < l) return HALL;
  return r <= S.r ? MAIN : r < S.r + S.tread * (S.n - 1) ? MAIN - (MAIN - HALL) / S.n * Math.ceil((r - S.r) / S.tread) : HALL;
};

// ---- the grandstand in the orange hall: three blocks on top of each other, each with a flight in front. s runs from its foot back to its tall end
export const TRIB = { a: 68.2, len: 17.7, b: [-5.8, 5.05], side: 1.2, lv: [HALL, HALL + 3.33, HALL + 6.29, HALL + 9.25],
  up: [{ s: 0, e: 3.78, b: 5.05, n: 8 }, { s: 5.28, e: 8.58, b: 2.4, n: 7 }, { s: 10.08, e: 13.38, b: -0.33, n: 7 }], // n: high steps to sit on; beside them, twice as many low ones to walk on
  room: 64.7 }; // room: up to here the ground floor inside it is hollow
export const tribuneAt = (a, b, out) => { // every floor there, from low to high
  const T = TRIB, s = T.a - a; if (s < 0 || s > T.len || b < T.b[0] || b > T.b[1]) return false; const solid = a > T.room; if (!solid) out.push([HALL, 0]);
  T.up.forEach((f, k) => { if (s < f.s || b > f.b) return; const lo = T.lv[k], hi = T.lv[k + 1], walk = b > f.b - T.side || b < T.b[0] + T.side, n = walk ? 2 * f.n : f.n, y = s >= f.e ? hi : lo + (hi - lo) * Math.min(n, Math.floor((s - f.s) / (f.e - f.s) * n + 1e-6) + 1) / n; out.push([y, k === 0 && solid ? 0 : s >= f.e ? hi - 0.26 : Math.max(lo, y - 0.75)]); });
  return true;
};

// ---- walls. w(along 'a' or 'b', where its middle runs, from, to, thickness, low, high, [the side toward the smaller number, the
// other side], openings). A side: what you see of it from indoors, or null where bkcity.js draws the outside (brick, stone).
// An opening: [from, to, low, high, kind, lights]. Kinds: door (open, you walk through), glass (you look through; lights: so
// many panes with posts between), blind (a window that is only seen from outside), shut (a closed door)
export const PANE = 1.02, POST = 0.37, ONE = 1.3, span = k => (k > 1 ? k * PANE + (k - 1) * POST : ONE); // the windows: one light among more, the post between them, a single one
const w = (axis, at, from, to, t, lo, hi, look, holes = []) => ({ axis, at, from, to, t, lo, hi, look, holes });
const F = FRONT, win = (m, k = 2, kind = 'glass') => [m - span(k) / 2, m + span(k) / 2, F.G0, F.G1, kind, k], win1 = (m, k = 2, kind = 'glass') => [m - span(k) / 2, m + span(k) / 2, F.U0, F.U1, kind, k];
const door = (p, q, h = 2.4, y = MAIN) => [p, q, y, y + h, 'door', 0], shut = (p, q, h = 2.4, y = MAIN) => [p, q, y, y + h, 'shut', 0], look = (p, q, lo = MAIN + 0.9, hi = MAIN + 2.5, k = 1) => [p, q, lo, hi, 'glass', k];
const STREET_E = [27.95, 21.95, 16.05], STREET_W = [-5.6, -11.55, -17.45], HALL_E = [11.0, 4.9, -1.9, -8.7], HALL_F = [78.95, 72.3, 65.4, 58.8, 52.05], SMALL = [11.0, 8.2, 5.2, 2.2, -0.8, -3.8, -6.7, -9.6]; // the middles of the windows between the corridors and the halls, and of the small ones round the exhibition
const P = 'plaster', PLY = 'ply', ST = 'steel', HI = F.U1 + 0.1;
export const WALLS = [
  // the entrance bay: the front with the oak doors, the glass screen, the way into the street on both sides, the doors to the model hall
  w('a', 4.25, -3.2, 12.9, 0.5, 0, C0, [null, P], [door(3.85, 5.85, 2.65), look(-1.2, 1.5, 2.0, 3.95, 3), look(8.2, 10.9, 2.0, 3.95, 3)]),
  w('a', 8.0, -2.82, 12.52, 0.12, MAIN, C0, [ST, ST], [look(-2.7, 0.2, MAIN + 0.1, 5.6, 2), look(0.3, 3.6, MAIN + 0.1, 5.6, 3), door(3.75, 5.95, 2.45), look(3.75, 5.95, MAIN + 2.6, 5.6, 2), look(6.1, 9.4, MAIN + 0.1, 5.6, 3), look(9.5, 12.4, MAIN + 0.1, 5.6, 2)]),
  w('b', 12.71, 4.5, 17.1, 0.38, 0, C0, [P, P], [door(13.75, 15.85, 3.0)]), w('b', -3.01, 4.5, 17.1, 0.38, 0, C0, [P, P], [door(13.75, 15.85, 3.0)]), w('b', 12.71, 17.1, 18.3, 0.38, 0, C0, [P, null]), w('b', -3.01, 17.1, 18.3, 0.38, 0, C0, [null, P]),
  w('a', 17.98, -3.2, 12.9, 0.65, 0, FIRST, [P, null], [door(-2.1, 0, 2.6), look(2.0, 7.6, 1.75, 5.9, 5), door(9.8, 11.9, 2.6)]),
  // the street: windows to the model hall on one side, the shops behind plywood on the other
  w('a', 16.78, 12.9, 36.0, 0.64, 0, FIRST, [P, null], [33.6, ...STREET_E].map(m => win(m))), w('a', 16.78, -26.0, -3.2, 0.64, 0, FIRST, [P, null], [...STREET_W, -23.35].map(m => win(m))),
  w('a', 13.05, 12.88, 36.55, 0.2, MAIN, C0, [P, PLY], [door(15.5, 16.7, 2.4), look(17.7, 18.6, 1.6, 3.3), look(19.4, 20.5), door(21.3, 22.5, 2.4), look(23.2, 24.1), look(25.8, 28.0), shut(28.8, 29.8), look(31.8, 33.0), shut(34.0, 35.0)]),
  w('a', 13.05, -26.0, -3.18, 0.2, MAIN, C0, [P, PLY], [shut(-6.0, -4.9), look(-8.1, -7.1), look(-12.7, -9.5, MAIN + 1.0, 3.6), shut(-16.0, -15.0), look(-19.6, -17.0), shut(-22.6, -21.6), look(-25.4, -23.4)]),
  w('b', 24.7, 4.5, 12.95, 0.3, MAIN, C0, [P, P]), w('a', 4.25, 12.9, 36.0, 0.5, 0, C0, [null, P], [win(16.2, 3), win(22.1, 3), win(28.0, 3, 'blind'), win(33.6, 3, 'blind')]), w('a', 4.25, -26.0, -3.2, 0.5, 0, C0, [null, null], [-6.2, -11.9, -17.6, -23.3].map(m => win(m, 3, 'blind'))),
  // the lobby in the east with the free-standing stair, the lift; the corridors round the orange hall
  w('b', 36.7, 4.5, 17.1, 0.3, 0, C0, [P, P], [door(14.05, 15.65, 3.4)]), w('b', 36.33, 17.1, 22.4, 0.66, 0, C1, [null, P], [win(19.6, 3), win1(19.6, 3)]),
  w('a', 13.1, 36.85, 48.05, 0.5, 0, C0, [P, P], [door(45.7, 47.5), shut(37.4, 39.3)]), w('a', 22.4, 36.66, 48.05, 0.5, 0, C0, [P, null], [shut(45.6, 47.3)]),
  w('b', 48.375, -11.6, 22.4, 0.65, 0, FIRST, [P, null], [door(14.3, 15.6), win(18.6), ...HALL_E.map(m => win(m))]),
  w('b', 45.0, -15.75, 12.85, 0.3, MAIN, C0, [null, P], [shut(-8.7, -7.6), shut(-3.8, -2.7), shut(-0.1, 0.9), shut(5.4, 6.5), shut(9.4, 10.6)]),
  w('a', -12.05, 48.05, 82.5, 0.9, 0, FIRST, [P, null], [door(68.3, 69.6), shut(75.1, 76.2), ...HALL_F.map(m => win(m))]), w('a', -15.6, 45.15, 94.3, 0.3, MAIN, C0, [null, P], [47.6, 56, 62, 69, 74, 81, 86, 92].map(m => shut(m - 0.5, m + 0.5))),
  w('b', 94.45, -15.45, -12.5, 0.3, MAIN, C0, [P, null], [shut(-14.9, -13.1)]),
  // the coffee bar and the exhibition
  w('b', 82.15, -11.6, 22.5, 0.7, 0, FIRST, [null, P], [door(13.0, 14.9, 2.6), win(19.4, 3), ...SMALL.map(m => win(m, 1))]),
  w('b', 94.6, -12.5, 22.5, 1.0, 0, C0, [P, null], [door(13.1, 14.9, 2.6), win(19.4, 3), ...SMALL.map(m => win(m, 1))]), w('a', 22.25, 81.8, 95.1, 0.5, 0, C0, [P, null], [win(85.3, 3), win(91.5, 3)]), w('a', -12.05, 94.1, 95.1, 0.9, 0, C0, [P, P]),
  // the lobby in the west with the stone stair, the corridor beside it, the foyer of the conference rooms and its door outside
  w('b', -26.33, 4.5, 12.95, 0.66, 0, C0, [P, null]), w('b', -26.33, 12.95, 17.1, 0.66, 0, C0, [P, P], [door(13.75, 15.85, 3.0)]), w('b', -26.33, 17.1, 22.4, 0.66, 0, C0, [P, null], [win(19.5, 3)]), w('b', -34.45, 13.4, 22.2, 0.3, MAIN, C0, [P, P], [door(13.6, 15.9, 3.0)]), w('b', -38.45, 13.0, 28.4, 0.9, 0, C0, [P, P], [door(13.95, 15.6, 2.6)]),
  w('a', 13.4, -38.0, -26.65, 0.3, MAIN, C0, [null, P], [shut(-29.4, -28.0), shut(-33.6, -32.6), shut(-37.1, -35.4)]), w('a', 22.25, -38.0, -26.65, 0.4, MAIN, C0, [P, null], [shut(-37.1, -35.4)]),
  w('a', 13.72, -42.5, -38.9, 0.44, 0, C0, [null, P], [door(-41.3, -39.2, 2.6)]), w('b', -42.3, 13.95, 27.6, 0.4, MAIN, C0, [null, P], [shut(14.0, 15.9), look(18.5, 24.5, MAIN + 0.9, MAIN + 2.6, 4)]), w('a', 28.1, -42.5, -38.9, 1.0, 0, C0, [P, null], [win(-40.5)]),
  // the first floor: the corridor over the street with the chairs, the two lobbies, the library
  w('a', 16.78, 12.9, 36.0, 0.64, FIRST, C1, [P, null], [33.6, ...STREET_E].map(m => win1(m))), w('a', 16.78, -26.0, -3.2, 0.64, FIRST, C1, [P, null], [...STREET_W, -23.35].map(m => win1(m))), w('a', 17.98, -3.2, 12.9, 0.65, FIRST, C1, [P, null], [2.95, 4.8, 6.65].map(m => [m - 0.72, m + 0.72, FIRST + 0.75, HI, 'glass', 1])),
  w('a', 12.8, 12.88, 36.55, 0.2, FIRST, C1, [null, P]), w('a', 12.8, -26.0, -3.18, 0.2, FIRST, C1, [null, P], [shut(-14.5, -13.5, 2.4, FIRST)]), w('a', 12.8, -2.82, 12.52, 0.4, FIRST, C1, [P, P], [door(3.7, 6.0, 2.5, FIRST), look(-2.0, 1.0, FIRST + 0.9, 9.6, 2), look(8.6, 11.6, FIRST + 0.9, 9.6, 2)]),
  w('b', 12.71, 0.8, 12.9, 0.38, FIRST, C1, [P, null], [shut(9.0, 10.2, 2.4, FIRST)]), w('b', -3.01, 0.8, 12.9, 0.38, FIRST, C1, [null, P], [shut(4.6, 6.0, 2.4, FIRST)]), w('a', 1.05, -3.2, 12.9, 0.5, FIRST, C1, [null, P], [0.15, 4.85, 9.55].map(m => [m - 1.5, m + 1.5, 8.1, 13.3, 'glass', 0])),
  w('b', 12.71, 17.1, 18.3, 0.38, FIRST, C1, [P, null]), w('b', -3.01, 17.1, 18.3, 0.38, FIRST, C1, [null, P]), // the corner of the bay that stands out into the model hall
  w('b', 36.7, 4.5, 17.1, 0.3, FIRST, C1, [P, P], [door(14.05, 15.65, 2.6, FIRST)]), w('b', -26.33, 4.5, 12.7, 0.66, FIRST, C1, [P, null]), w('b', -26.33, 12.7, 17.1, 0.66, FIRST, C1, [P, P], [door(13.75, 15.85, 2.6, FIRST)]), w('b', -26.33, 17.1, 22.4, 0.66, FIRST, C1, [P, null], [win1(19.5, 3)]),
  w('a', 13.1, 36.85, 48.05, 0.5, FIRST, C1, [null, P], [shut(45.7, 47.5, 2.4, FIRST), shut(37.4, 39.3, 2.4, FIRST)]), w('a', 22.4, 36.66, 48.05, 0.5, FIRST, C1, [P, null], [shut(45.6, 47.3, 2.4, FIRST)]), w('b', 48.375, 12.85, 22.4, 0.65, FIRST, C1, [P, null], [win1(18.6)]),
  w('b', -34.45, 13.4, 22.2, 0.3, FIRST, C1, [null, P], [shut(13.9, 15.7, 2.4, FIRST)]), w('a', 13.4, -34.3, -26.65, 0.3, FIRST, C1, [null, P], [shut(-31.2, -30.2, 2.4, FIRST)]), w('a', 22.25, -34.3, -26.65, 0.4, FIRST, C1, [P, null]),
  // the glass of the halls; two pairs of doors in the orange one, one in the model hall on each side of the restaurant
  w('a', 16.75, 48.7, 81.8, 0.14, 0, ROOF.top, 'curtain', [door(58.6, 61.2, 2.5, HALL), door(69.2, 71.8, 2.5, HALL)]),
  w('b', 29.7, 17.1, 49.6, 0.14, 0, ROOF.top, 'curtain'), w('b', -19.4, 17.1, 49.6, 0.14, 0, ROOF.top, 'curtain'), w('a', 49.6, 12.7, 29.7, 0.14, 0, ROOF.top, 'curtain', [door(24.1, 26.3, 2.5, HALL)]), w('a', 49.6, -19.4, -2, 0.14, 0, ROOF.top, 'curtain', [door(-16.1, -13.9, 2.5, HALL)]), w('a', 49.6, -2, 12.7, 0.14, HOUSE.low - 0.1, ROOF.top, 'curtain'),
  // the restaurant: three openings from the model hall into its green front room, from there into the big room
  w('a', 49.3, -2, 12.7, 0.4, 0, HOUSE.low - 0.3, [null, P], [door(5.3, 6.8, 2.6, HALL), door(7.15, 8.65, 2.6, HALL), door(9.0, 10.5, 2.6, HALL)]), w('b', 12.55, 49.1, 58.9, 0.3, 0, HOUSE.low - 0.3, [P, null]), w('b', -1.85, 49.1, 53.4, 0.3, 0, HOUSE.low - 0.3, [null, P]), w('a', 53.25, -11.9, -2, 0.3, 0, HOUSE.low - 0.3, [null, P], [shut(-10.8, -9.9, 2.4, HALL)]),
  w('a', 59.0, -11.6, 12.7, 0.3, 0, HOUSE.low - 0.3, [P, P], [door(8.9, 10.8, 2.8, HALL), door(3.0, 4.9, 2.8, HALL), look(-3.8, -2.5, HALL + 0.9, HALL + 2.6)]), w('b', -11.75, 53.1, 59.0, 0.3, 0, HOUSE.low - 0.3, [null, P], [look(54.6, 57.6, HALL + 1.1, HALL + 3.2, 2)]),
  w('b', 14.95, 58.9, 78.8, 0.3, 0, HOUSE.high - 0.4, [P, null], [shut(60.9, 62.0, 2.4, HALL), shut(63.2, 64.2, 2.4, HALL)]), w('b', -4.45, 58.9, 78.8, 0.3, 0, HOUSE.high - 0.4, [null, P], [look(61.6, 63.4, HALL + 1.0, HALL + 2.6), shut(67.0, 68.0, 2.4, HALL)]), w('a', 78.8, -4.6, 15.1, 0.6, 0, HOUSE.high - 0.4, [P, null], [1.0, 5.25, 9.5].map(m => look(m - 1.5, m + 1.5, HALL + 1.4, HALL + 3.6, 3))), w('a', 59.0, 12.7, 15.1, 0.3, 0, HOUSE.high - 0.4, [null, P]), w('a', 59.0, -4.6, 12.7, 0.3, HOUSE.low - 0.3, HOUSE.high - 0.4, [null, P]), // over the low roof of the green room
];
// ---- railings and low walls: [a, b, a, b, low, high]
const box = ([a0, a1, b0, b1], y, h, skip = '') => [['f', a0, b0, a1, b0], ['r', a1, b0, a1, b1], ['b', a0, b1, a1, b1], ['l', a0, b0, a0, b1]].filter(q => !skip.includes(q[0])).map(q => [...q.slice(1), y, y + h]);
const T1 = TRIB.lv[1], T2 = TRIB.lv[2], T3 = TRIB.lv[3], TB = TRIB.a - TRIB.len, [tb0, tb1] = TRIB.b, stage = s => { const S = STAGE, p = x => [S.c[0] + s * x, S.line(S.c[0] + x)], [a, b] = p(S.half + 0.3), [c, d] = p(S.end), [e, f] = p(S.foot); return [[a, b, c, d, MAIN, MAIN + 1.0], [c, 17.1, c, d, MAIN, MAIN + 1.0], [c, d, e, f, HALL, MAIN + 0.9], [a, b + S.wide, e, f + S.wide, HALL, MAIN + 0.9]]; };
export const RAILS = [
  // round the opening in the first floor over both stairs, and along their flights
  ...box(HOLES[0], FIRST, 1.05, 'r'), [43.0, 19.1, 43.0, 20.0, FIRST, FIRST + 1.05], [43.0, 17.45, 43.0, 19.1, FIRST, FIRST + 1.05], [-32.0, 16.4, -28.7, 16.4, FIRST, FIRST + 1.05], [-28.7, 16.4, -26.65, 16.4, FIRST, FIRST + 1.05],
  [44.65, 17.45, 44.65, 21.7, PLUS, PLUS + 1.05], [43.0, 17.45, 44.65, 17.45, PLUS, PLUS + 1.05], [43.0, 21.7, 44.65, 21.7, PLUS, PLUS + 1.05], ...[0, PLUS - MAIN].flatMap(y => [[39.2, 17.45, 43.0, 17.45, MAIN + y, PLUS + y], [39.2, 21.7, 43.0, 21.7, MAIN + R9 + y, PLUS + 1.05 + y], [39.2, 17.45, 39.2, 21.7, MAIN + R9 + y, MAIN + R9 + 1.05 + y], [40.9, 19.1, 43.0, 19.1, MAIN + y, PLUS + y], [40.9, 20.0, 43.0, 20.0, MAIN + R9 + y, PLUS + 1.05 + y], [40.9, 19.1, 40.9, 20.0, MAIN + y, MAIN + R9 + 1.05 + y], [43.0, 19.1, 43.0, 20.0, PLUS * (y ? 1 : 0) + (y ? 0 : MAIN), y ? PLUS + 1.05 : PLUS]]),
  [-28.7, 16.4, -28.7, 20.0, MAIN, MAIN + R12 + 1.0], [-32.0, 20.0, -28.7, 20.0, MAIN + R12, MAIN + 2 * R12 + 1.0], [-32.0, 16.4, -32.0, 20.0, MAIN + 2 * R12, FIRST + 1.0],
  // the library: the gallery, its bridge and the stair
  [-2.82, 6.6, 9.0, 6.6, MEZZ, MEZZ + 1.05], [10.2, 6.6, 12.52, 6.6, MEZZ, MEZZ + 1.05], [9.0, 5.0, 9.0, 6.6, MEZZ, MEZZ + 1.05], [10.2, 5.0, 10.2, 6.6, MEZZ, MEZZ + 1.05], [7.7, 1.3, 7.7, 3.9, FIRST, FIRST + 2.2], [8.95, 2.6, 8.95, 5.0, FIRST, MEZZ + 1.0], [10.2, 1.3, 10.2, 5.0, FIRST, MEZZ + 1.0], [9.0, 5.0, 10.2, 5.0, FIRST, CM],
  // the stoop at the east door
  [95.1, 12.45, 97.38, 12.45, 0, MAIN + 1], [95.1, 15.55, 97.38, 15.55, 0, MAIN + 1],
  // the coffee bar's raised floor
  [82.5, 15.6, 84.2, 15.6, MAIN + 0.8, MAIN + 1.8], [86.6, 15.6, 94.1, 15.6, MAIN + 0.8, MAIN + 1.8],
  // the ramps in the orange hall
  [73.2, 13.0, 81.8, 13.0, HALL, MAIN + 1.0], [48.75, 13.0, 57.8, 13.0, HALL, MAIN + 1.0], [68.3, -11.6, 68.3, -10.2, HALL, MAIN + 0.9], [69.6, -11.6, 69.6, -10.2, HALL, MAIN + 0.9],
  // the grandstand: along its sides and round its terraces
  [68.2, tb0, 64.42, tb0, HALL, T1 + 1], [68.2, tb1, 64.42, tb1, HALL, T1 + 1], [TB, tb1, 64.42, tb1, T1, T1 + 1], [TB, 2.4, TB, tb1, T1, T1 + 1], [62.92, tb0, 64.42, tb0, T1, T1 + 1],
  [62.92, tb0, 59.62, tb0, T1, T2 + 1], [62.92, 2.4, 59.62, 2.4, T1, T2 + 1], [TB, 2.4, 59.62, 2.4, T2, T2 + 1], [TB, -0.33, TB, 2.4, T2, T2 + 1], [58.12, tb0, 59.62, tb0, T2, T2 + 1],
  [58.12, tb0, 54.82, tb0, T2, T3 + 1], [58.12, -0.33, 54.82, -0.33, T2, T3 + 1], ...box([TB, 54.82, tb0, -0.33], T3, 1, 'r'),
  // the ramp and the landing outside the west door
  [-64.0, 5.2, -48.5, 5.2, 0, MAIN + 1], [-48.5, 5.2, -39.0, 5.2, 0, MAIN + 1], [-64.0, 7.4, -48.5, 7.4, 0, MAIN + 1], [-48.5, 7.4, -43.6, 7.4, 0, MAIN + 1], [-43.6, 7.4, -43.6, 13.5, 0, MAIN + 1],
  // the round steps and the ramps beside them; the decks and the stairs up to them
  ...stage(1), ...stage(-1),
  ...DECKS.flatMap(d => box(d, DECK, 1.05)), ...WELLS.flatMap(([a0, a1, b0, b1]) => { const up = a0 > 0 ? a0 : a1; return [[a0, b0, a1, b0, HALL, DECK + 1.05], [a0, b1, a1, b1, HALL, DECK + 1.05], [up, b0, up, b1, DECK, DECK + 1.05]]; }),
];
// the walls of the grandstand and of its rooms, with their openings (the sizes of the openings from the drawings, their height from photos)
const IN = ['white', 'orange'], OUT = ['orange', 'white'], WH = ['white', 'white'];
export const SHELL = [
  w('a', tb1 - 0.08, TB + 0.08, 64.42, 0.16, HALL, T1, IN, [door(51.2, 53.45, 2.3, HALL), door(59.5, 61.75, 2.3, HALL)]), w('a', tb0 + 0.08, TB + 0.08, 64.42, 0.16, HALL, T1, OUT, [look(51.1, 53.5, HALL + 0.1, HALL + 2.4), door(54.7, 57.0, 2.3, HALL)]),
  w('b', TB + 0.08, tb0, tb1, 0.16, HALL, T1, OUT, [look(-0.3, 2.0, HALL + 0.1, HALL + 2.4)]), w('b', 54.2, tb0 + 0.04, tb1 - 0.04, 0.16, HALL, T1 - 0.26, WH), w('b', 64.68, tb0 + 0.04, tb1 - 0.04, 0.16, HALL, T1 - 0.4, WH),
  w('a', 2.32, TB + 0.08, 59.62, 0.16, T1, T2, IN, [door(51.1, 53.5, 2.3, T1), look(54.7, 57.0, T1 + 0.1, T1 + 2.4)]), w('a', tb0 + 0.08, TB + 0.08, 59.62, 0.16, T1, T2, OUT, [look(51.1, 53.5, T1 + 0.1, T1 + 2.4), look(54.7, 57.0, T1 + 0.1, T1 + 2.4)]), w('b', TB + 0.08, tb0, 2.4, 0.16, T1, T2, OUT, [look(-3.6, -1.3, T1 + 0.1, T1 + 2.4)]), w('b', 60.8, tb0 + 0.04, 2.36, 0.16, T1, T1 + 1.6, WH),
  w('a', -0.4, TB + 0.08, 54.82, 0.16, T2, T3, IN, [door(51.1, 53.5, 2.3, T2)]), w('a', tb0 + 0.08, TB + 0.08, 54.82, 0.16, T2, T3, OUT, [look(51.1, 53.5, T2 + 0.1, T2 + 2.4)]), w('b', TB + 0.08, tb0, -0.33, 0.16, T2, T3, OUT, [look(-4.2, -1.9, T2 + 0.1, T2 + 2.4)]), w('b', 56.0, tb0 + 0.04, -0.37, 0.16, T2, T2 + 1.6, WH),
];
export const COLUMNS = { south: [18.6, 5.1, -8.4].flatMap(a => [22.5, 33.3, 44.1].map(b => [a, b])), east: [77.3, 65.3, 53.2].flatMap(a => [5.98, -7.35].map(b => [a, b])), lobby: [[45.3, 16.55]], coffee: [[90.2, -12.1], [86.3, -12.1]] }; // the trees of steel in the halls (fork at 8.9 m), the round one of terrazzo by the stair (GUESS: its spot), two square ones

// ---- parts of the building that stay closed, from the floor to the roof or from one height to another: [a0, a1, b0, b1, low, high]
export const CLOSED = [
  [-38.9, -26, 22.45, 74], [-38.9, -26, -28.8, 12.85], [-91.8, -38.9, -24.1, -10.9], [-91.8, -78.7, -25.3, -5.5], [-57, -38.9, -12, -6.6], [-93.6, -81.4, 36.9, 69.9], [-81.4, -38.9, 51.2, 63.4], [-81.4, -66.9, 45.5, 51.2], [-56.4, -42.4, 13.5, 28.6], [-66.3, -56.4, 13.8, 28.3], [-57, -53.5, 7.8, 13.5],
  [-26, -3.2, 4, 12.7], [24.85, 36, 4, 12.7], [12.9, 24.85, 4, 12.7, C0, FRONT.EAVE], [36, 45, -28.8, 12.85], [45, 48.7, -28.8, -15.75], [36, 48.7, 22.65, 61], [48.7, 76.7, 27.5, 42.9], [63.7, 67.3, 22.3, 27.5],
  [48.7, 128.1, -24.2, -15.75], [94.6, 128.1, -15.75, -11.6], [128.1, 141.5, -25.4, -9], [101, 106.4, -11.6, -5.8], [81.8, 95.1, -11.6, 22.5, C0, FRONT.EAVE], [45, 95.1, -15.75, -11.6, C0, FRONT.EAVE],
  [15.05, 22.6, 53.1, 79.1, 0, HOUSE.low], [12.65, 15.05, 53.1, 59, 0, HOUSE.low], [-11.9, -4.55, 59, 79.1, 0, HOUSE.low],
].map(q => [...q, 0, FRONT.EAVE].slice(0, 6));
// the porch: the stone piers of the three arches and the low walls beside the steps
export const PORCH = [[-3.2, -1.3, 0.8, 4, 0, 4.6], [1.6, 3.4, 0.8, 2.1, 0, 4.6], [6.3, 8.1, 0.8, 2.1, 0, 4.6], [11, 12.9, 0.8, 4, 0, 4.6], [-3.35, -2.7, -1.2, 0.8, 0, 1.3], [12.4, 13.05, -1.2, 0.8, 0, 1.3]];

// ---- outside: the way up to the west door, a ramp and a landing at floor height
export const RAMP_W = { ramp: [-64.0, -48.5, 5.2, 7.4], top: [-48.5, -39.0, 5.2, 7.4], way: [-43.6, -39.0, 7.4, 13.72], path: [[-67.6, 6.4], [-41.8, 6.4], [-40.25, 14.8]] }; // path: the mapped footpath that comes up over it
// where you can go in and out: [name, a, b outside, a, b inside]
export const DOORS = [['main', 4.85, -2, 4.85, 6], ['east', 97, 14.0, 92.6, 14.0], ['west', -66, 6.3, -40.3, 15], ['orange hall', 59.9, 19, 59.9, 14.6], ['orange hall 2', 70.5, 19, 70.5, 14.6], ['model hall, east', 25.2, 52, 25.2, 48], ['model hall, west', -15, 52, -15, 48]];
export const STEP_E = [95.1, 97.4, 12.4, 15.6]; // GUESS: a stoop with steps in front of the east door
// the students' ways through the building, in from one mapped path and out to another: at least 2.5 m between the points, a
// straight run up to every door. narrow: the stretches that go through a doorway; hw: half the free width elsewhere
export const WAYS = [
  { id: 'bk-street', hw: 1.0, line: [[4.86, -1.6], [4.86, 1.2], [4.85, 6.2], [4.85, 10.4], [5.3, 13.4], [7.3, 15.9], [10.2, 15.0], [15.4, 14.8], [25, 14.8], [34.3, 14.85], [39.4, 14.95], [46.0, 14.95], [51, 14.95], [58, 14.9], [66, 14.9], [79.6, 13.95], [84.8, 13.7], [88, 12.8], [92.2, 14.0], [97.6, 14.0], [99.4, 16.4], [99.4, 25.7]], narrow: new Set([1, 2, 6, 9, 11, 15, 18]) },
  { id: 'bk-west', hw: 0.9, line: [[5.3, 13.4], [3.0, 15.8], [-0.6, 14.9], [-5.4, 14.8], [-14, 14.8], [-23.9, 14.8], [-29, 14.75], [-32, 14.7], [-36.4, 14.75], [-40.25, 14.8], [-41.4, 8.6]], narrow: new Set([2, 5, 7, 8, 9]) },
  { id: 'bk-model', hw: 1.0, line: [[7.3, 15.9], [10.85, 15.9], [10.85, 19.6], [8.0, 21.2], [7.3, 28.6], [7.3, 36], [7.3, 45.2], [3.4, 47.6], [-8, 47.7], [-15, 47.0], [-15, 52.4], [-17.8, 58.2]], narrow: new Set([1, 9]) },
];

// ---- the outline under the tall roofs, for the ground and the first floor
export const RING = [[-26, -28.8], [-26, 4], [-3.2, 4], [-3.2, 0.8], [12.9, 0.8], [12.9, 4], [36, 4], [36, -28.8], [48.7, -28.8], [48.7, -24.2], [128.1, -24.2], [128.1, -11.6], [95.1, -11.6], [95.1, 22.5], [81.8, 22.5], [81.8, -11.6], [48.7, -11.6], [48.7, 61], [36, 61], [36, 17.1], [12.9, 17.1], [12.9, 18.3], [-3.2, 18.3], [-3.2, 17.1], [-26, 17.1], [-26, 74], [-38.9, 74], [-38.9, 28.6], [-42.6, 28.6], [-42.6, 13.5], [-38.9, 13.5], [-38.9, -24.1], [-38.9, -28.8]];
const LAND = LANDINGS, S = STAIRS, UPSTAIRS = [S.e1, S.e2, S.e3, S.e4, S.w1, S.w2, S.w3, S.lib1, S.lib2], AT_DECK = [S.deckE1, S.deckE2, S.deckW1, S.deckW2];

// ---- every floor at a spot, from low to high, as [height, underside]; nothing at all outdoors
export function levels(a, b, out) {
  out.length = 0;
  if (inBox(EAST, a, b)) {
    if (tribuneAt(a, b, out)) return out; const c = stairAt(S.corridor, a, b); if (c !== null) { out.push([c, 0]); return out; }
    out.push([b < 13 ? HALL : a > 73.2 ? HALL + (MAIN - HALL) * (a - 73.2) / 8.6 : a < 57.8 ? HALL + (MAIN - HALL) * Math.min(1, (57.8 - a) / 8.7) : HALL, 0]); return out;
  }
  if (inBox(SOUTH, a, b) && !(b < 18.3 && a > -3.2 && a < 12.9) && !(b > 49.1 && a > -2 && a < 12.7)) {
    out.push([stageAt(a, b), 0]); let well = false; for (const s of AT_DECK) { const y = stairAt(s, a, b); if (y !== null) { well = true; out.push([y, Math.max(0, y - 0.4)]); } }
    if (!well) for (const d of DECKS) if (inBox(d, a, b)) out.push([DECK, DECK_LOW]); return out;
  }
  if (inBox(NECK, a, b) || inBox(KETEL, a, b)) { out.push([HALL, 0]); return out; }
  if (b < 4 && b >= -1.0 && a >= -2.7 && a <= 12.4) { const y = stairAt(S.door, a, b); out.push([y === null || b >= 0.8 ? MAIN : y, 0]); if (b >= 0.8) out.push([FIRST, 4.6]); if (b < 1.3 || b > 4) return out; }
  else if (!inPoly(RING, a, b)) { const R = RAMP_W; if (inBox(R.ramp, a, b)) out.push([MAIN * (a - R.ramp[0]) / (R.ramp[1] - R.ramp[0]), 0]); else if (inBox(R.top, a, b) || inBox(R.way, a, b)) out.push([MAIN, 0]); else if (inBox(STEP_E, a, b)) out.push([a < 96.1 ? MAIN : MAIN - 0.18 * Math.min(4, Math.ceil((a - 96.1) / 0.32)), 0]); return out; }
  else { const c = stairAt(S.coffee, a, b); out.push([c !== null ? c : inBox(COFFEE, a, b) ? COFFEE[4] : MAIN, 0]); if (!HOLES.some(h => inBox(h, a, b))) out.push([FIRST, C0]); }
  if (b < 23 && (a > 39 && a < 45 || a > -35 && a < -26 || a > 7 && a < 11)) { // on the stairs and their landings
    for (const s of UPSTAIRS) { const y = stairAt(s, a, b); if (y !== null) out.push([y, s.open ? y - 0.4 : 0]); } for (const l of LAND) if (inBox(l, a, b)) out.push([l[4], l[5]]);
  }
  if (inBox(GALLERY, a, b)) out.push([MEZZ, CM]);
  return out.sort((p, q) => p[0] - q[0]);
}
