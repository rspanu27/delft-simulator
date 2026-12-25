// The measures of Echo, in one place: echo.js (outside), echohall.js (inside) and look.js (the light indoors) use them.
// Read off the architects' drawings (UNStudio's cut-away views of the three floors and the long section, as published on
// ArchDaily), set to scale with the mapped outline: 79.6 by 35.9 m. Nothing is copied from them.
// u runs from the north end (0) to the south (79.6), v from the west front (0) to the east (35.9), heights are metres
// above the ground.
export const LEN = 79.6, WID = 35.9;
export const F0 = 0.12, F1 = 4.55, F2 = 11.15;           // the three floors
export const S1 = 3.5, S2 = 10.35, C2 = 14.35, TOP = 15.75; // the ceilings under the first and second floor, the ceiling of the top floor, the roof
export const LINK = [[79.6, 1.1], [91.5, 2.85], [91.6, 21.4], [79.6, 21.3]]; // the low hall that joins it to the next building
export const DOORS = { w: 36.3, e: 37.0, r: 1.62, side: [32.7, 34.2], sideE: [33.95, 35.2], h: 2.5 }; // the revolving doors in the west and east front, and the doors beside them

const TAU = Math.PI * 2, rad = d => d * Math.PI / 180;
export const inPoly = (r, u, v) => { let c = false; for (let i = 0, j = r.length - 1; i < r.length; j = i++) { const [a, b] = r[i], [p, q] = r[j]; if ((b > v) !== (q > v) && u < (p - a) * (v - b) / (q - b) + a) c = !c; } return c; };

// ---- the lecture halls: everything in them turns round one point outside the west front
export const C = [46, -3], RING = [12.4, 15.8], ROW = 21.2, ROWS = 14, DEEP = 0.9, BACK = 35.3, UNDER = 32.9; // the timber wall round the stages, the first row, the back wall, the wall under the highest rows
export const pol = (r, a) => [C[0] + r * Math.cos(a), C[1] + r * Math.sin(a)];
export const polar = (u, v) => [Math.hypot(u - C[0], v - C[1]), Math.atan2(v - C[1], u - C[0])];
export const wall1 = v => 44.3 - 0.3 * (v - 8);          // the long blue wall beside the main stair: u at v
export const wall3 = u => 1.9 + (u - 59.5) * 0.145;      // the wall of the south hall along the west front: v at u
export const P12 = rad(77), P23 = rad(53.2), MID3 = rad(33); // the walls between the halls; the middle aisle of the south one
const RISE = (F1 - F0) / ROWS;
export const tier = r => (r <= ROW ? F0 : Math.min(F1, F0 + RISE * Math.ceil((r - ROW) / DEEP - 1e-6)));
export const wallAngle = (r, off = 0) => { let lo = rad(60), hi = rad(125); for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, [u, v] = pol(r, m); if (u > wall1(v) + off) lo = m; else hi = m; } return lo; };             // where the row meets the blue wall
export const westAngle = (r, off = 0) => { let lo = rad(-5), hi = rad(50); for (let i = 0; i < 24; i++) { const m = (lo + hi) / 2, [u, v] = pol(r, m); if (v > wall3(u) + off && u < LEN - 0.35) hi = m; else lo = m; } return hi; }; // and the west front, or the south one
export const inHall = (u, v, r, a) => r > RING[1] - 0.05 && r < BACK && u > wall1(v) && v > wall3(u) - (a > 1 ? 99 : 0) && u < LEN;

// ---- the main stair: 28 steps along the blue wall with a landing halfway. s runs up it, t away from the wall
const D = [-0.2873, 0.9578], SO = [44.12, 8.6];
export const STAIR = { w: 4.5, len: 10.4, half: 4.55, run: 0.325, rise: (F1 - F0) / 28 };
export const stairPt = (s, t) => [SO[0] + D[0] * s - D[1] * t, SO[1] + D[1] * s + D[0] * t];
export const stairST = (u, v) => [(u - SO[0]) * D[0] + (v - SO[1]) * D[1], -(u - SO[0]) * D[1] + (v - SO[1]) * D[0]];
export const stairY = s => { const S = STAIR; if (s < 0 || s > S.len) return null; const k = s < S.half ? Math.floor(s / S.run) + 1 : s < S.len - S.half ? 14 : 14 + Math.floor((s - S.len + S.half) / S.run) + 1; return F0 + S.rise * Math.min(28, k); };
export const stairSlope = s => { const S = STAIR, k = Math.max(0, Math.min(S.half, s)) + Math.max(0, Math.min(S.half, s - S.len + S.half)); return F0 + S.rise * k / S.run; };

// ---- the round stair to the top floor: an oval, one turn and a bit more. Angles in radians; q: its middle; the oval is drawn as a circle stretched along u
export const TURN = { q: [34.0, 14.9], ex: 1.25, r0: 1.3, r1: 3.1, a0: rad(75), step: rad(10.5), n: 40, rise: (F2 - F1) / 40, hole: 3.3 };
TURN.a1 = TURN.a0 + TURN.step * TURN.n;
export const turnPt = (r, a) => [TURN.q[0] + TURN.ex * r * Math.cos(a), TURN.q[1] + r * Math.sin(a)];
export const turnRA = (u, v) => { const x = (u - TURN.q[0]) / TURN.ex, y = v - TURN.q[1]; return [Math.hypot(x, y), (Math.atan2(y, x) + TAU) % TAU]; };
export const turnSlope = a => F1 + TURN.rise * (1 + (a - TURN.a0) / TURN.step);
const OFF = [rad(135), rad(176)], ON = [rad(45), rad(75)]; // where you step off at the top, and on at the bottom
export const inHole = (r, a) => r < TURN.hole && !(r > TURN.r0 - 0.1 && a >= OFF[0] - 1e-6 && a < OFF[1]);
export const LANDS = { OFF, ON };

// ---- the first floor: its open edge, from the west front round the round stair to the top of the main stair, and its outline
const arc = (n, a, b, f) => Array.from({ length: n + 1 }, (_, i) => f(a + (b - a) * i / n));
export const VOID = [[40.9, 0.1], [40.7, 1.3], [39.9, 2.7], [38.4, 4.0], [36.4, 5.2], [34.3, 6.4], [32.5, 8.0], [31.1, 10.0], [30.3, 12.3], ...arc(7, Math.PI, ON[1], a => turnPt(3.22, a))];
export const STEPON = [turnPt(TURN.r0 - 0.02, ON[1]), turnPt(TURN.r0 - 0.02, ON[0]), stairPt(STAIR.len, STAIR.w)];
export const FLOOR1 = [[0.1, 0.1], ...VOID, ...STEPON, stairPt(STAIR.len, 0), [wall1(31.2), 31.2], ...arc(20, rad(103.6), rad(18.6), a => pol(BACK, a)), [LEN - 0.1, WID - 0.1], [0.1, WID - 0.1]];

// ---- the debate room
export const DEB = { c: [19.9, 18.3], r: 7.3, k1: [30.2, 17.0], k2: [22.6, 9.0], e: [18.9, 18.7], door: [[22.6, 9.0], [24.05, 10.5]] };
const deb = (r, d) => [DEB.c[0] + r * Math.cos(rad(d)), DEB.c[1] + r * Math.sin(rad(d))];
export const DEBATE = [...arc(26, 38.1, 245.2, d => deb(DEB.r, d)), DEB.k2, DEB.k1];
export const debTier = (u, v) => { const r = Math.hypot(u - DEB.e[0], v - DEB.e[1]); return F0 + 0.13 * (r < 2.7 ? 0 : r < 3.9 ? 1 : r < 5.2 ? 2 : 3); };

// ---- what stands closed on each floor: [outline, from, to]. Collision and drawing both use it
export const REST = [[0.1, 0.1], [28.6, 0.1], [27.2, 5.4], [25.8, 8.9], [18, 20], [18, WID - 0.1], [0.1, WID - 0.1]]; // the restaurant: its floor and its dark ceiling
export const KITCHEN = [[5.0, 16.4], [4.8, 18.8], [5.6, 22.3], [7.0, 25.5], [9.0, 28.4], [11.6, 31.0], [14.8, 32.7], [18.0, 33.2], [18.0, WID - 0.1], [33.8, WID - 0.1], [33.8, 17.8], [31.8, 16.1], [30.9, 16.95], ...arc(26, 38.1, 245.2, d => deb(DEB.r + 0.2, d)), [22.45, 8.75], [23.8, 5.2], [19.2, 4.2], [16.3, 7.4], ...arc(8, 236, 188, d => deb(9.1, d))];
export const DESKBOX = [[24.05, 10.5], [30.35, 17.15], [31.8, 16.1], [31.9, 15.4], [25.75, 8.9]]; // between the hall and the debate room: the back office
const rect = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]];
export const CORE = rect(73.4, LEN - 0.1, 21.5, 29.1);
export const STRIP = [[19.3, 4.2], [23.9, 4.2], [23.9, 23.0], [31.5, 23.0], [31.5, 33.1], [19.3, 33.1]];
export const TOPS = { core: rect(26.7, 40.4, 22.0, WID - 0.1), offices: rect(39.9, 52.7, 7.8, 14.6), east1: rect(40.4, 52.9, 29.3, WID - 0.1), east2: rect(60.4, LEN - 0.1, 29.6, WID - 0.1), toilets: rect(65.7, 72.4, 21.6, 28.5), west: rect(52.9, LEN - 0.1, 0.1, 7.0) };
export const PLATFORM = [[45.7, 9.0], ...arc(10, rad(91), rad(23.5), a => pol(RING[0], a)), [57.4, 0.1], [47.5, 0.1]]; // the raised timber floor in the tall front hall
export const DECK = 0.32;

// ---- every floor at a spot, from low to high, as [height, underside]
export function levels(u, v, out) {
  out.length = 0; const [r, a] = polar(u, v), main = u <= LEN;
  if (main && inHall(u, v, r, a)) { const y = tier(r); if (r > UNDER) out.push([F0, 0]); out.push([y, r > UNDER ? S1 : 0]); if (y < F2) out.push([F2, S2]); return out; }
  out.push([main && inPoly(DEBATE, u, v) ? debTier(u, v) : main && r < RING[0] && inPoly(PLATFORM, u, v) ? F0 + DECK : F0, 0]);
  if (!main) { if (u > 88.6) out[0][0] = F0 + 0.4 * Math.min(3, Math.ceil((u - 88.6) / 0.75)); return out; }
  const [s, t] = stairST(u, v); if (t >= 0 && t <= STAIR.w) { const y = stairY(s); if (y !== null) out.push([y, y - 0.4]); }
  if (inPoly(FLOOR1, u, v)) out.push([F1 + (u < 10.4 && u > 0 ? (u < 4.4 ? 0.48 : u < 7.4 ? 0.32 : 0.16) : 0), S1]);
  const [q, b] = turnRA(u, v); if (q >= TURN.r0 && q <= TURN.r1) for (const c of [b, b + TAU]) if (c >= TURN.a0 && c < TURN.a1) { const y = F1 + TURN.rise * (Math.floor((c - TURN.a0) / TURN.step) + 1); out.push([y, y - 0.35]); }
  if (!inHole(q, b)) out.push([F2, S2]);
  return out;
}
