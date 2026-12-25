// tools/bk_walk.js: every way through BK City on foot (smoke('bk')): in and out by all seven doors, along the street and
// round the orange hall, up both stairs, the grandstand and the decks, through the library, the restaurant and the shops;
// then wandering about (walk.js). Points are [a, b, height] in the building's own measures, heights above the ground, as in
// src/landmarks/bkplan.js; the building's own floor, from which walk.js counts, is the street (MAIN).
import * as K from '../src/landmarks/bkplan.js';
import { walker } from './walk.js';

export async function run(T, { wander = 1200 } = {}) {
  const { HALL, MAIN, PLUS, FIRST, MEZZ, DECK, TRIB, WAYS } = K, R = T.landmarks.byKey.bk.res, W = walker(T, R, HALL - MAIN), { bad } = W, H = HALL, M = MAIN, F = FIRST, L = TRIB.lv, down = p => (p[2] === undefined ? p : [p[0], p[1], p[2] - MAIN]);
  const walk = (name, from, pts) => W.walk(name, down(from), pts.map(down)), there = (name, from, pts) => { walk(name, from, pts); const back = [from, ...pts].reverse(); walk(`${name}, back`, back[0], back.slice(1)); }, o = [], low = (a, b) => K.levels(a, b, o)[0]?.[0];
  for (const p of T.people.pool) T.people.retire(p); // a student standing in a doorway is not a wall
  for (const w of WAYS) { const at = ([a, b]) => [a, b, a > 94 || b < 4 || b > 49 ? undefined : low(a, b)]; walk(`the students' way ${w.id}`, [...w.line[0], low(...w.line[0]) ?? 0], w.line.slice(1).map(at)); const l = [...w.line].reverse(); walk(`the students' way ${w.id}, back`, [...l[0], low(...l[0]) ?? 0], l.slice(1).map(at)); }
  // the street and its shops, the corridors round the orange hall
  there('bookshop', [16.1, 14.4, M], [[16.1, 11.6, M], [14.4, 10.4, M], [14.2, 7.6, M], [18, 5.6, M], [18, 7.9, M], [22.2, 7.6, M], [23.6, 8.6, M], [23.6, 11.4, M], [21.9, 11.7, M], [21.9, 14.4, M]]);
  there('round the orange hall', [46.6, 14.95, M], [[46.6, 10, M], [46.6, -2, M], [46.6, -13.9, M], [60, -13.4, M], [83.6, -13.4, M], [88.2, -11, M], [88.3, -3.8, M], [86.8, -0.6, M], [90.4, 3.4, M], [87.0, 7.6, M], [87.2, 12.6, M], [82, 13.95, M]]);
  there('from the corridor down into the orange hall', [68.95, -13.8, M], [[68.95, -11.9, M], [68.95, -9.6, H], [69.0, -6.4, H], [69.4, 6.2, H], [73.0, 6.2, H], [73.0, 14.8, H]]);
  there('coffee bar', [85.4, 13.2, M], [[85.4, 14.0, M], [85.4, 16.2, M + 0.8], [86.0, 19.4, M + 0.8], [89.4, 19.2, M + 0.8], [92.0, 18.4, M + 0.8]]);
  // both stairs, landing by landing
  const E = y => [[43.9, 18.3, y], [41.9, 18.3], [40.05, 18.3, y + 1.4875], [40.05, 20.85, y + 1.4875], [42, 20.85], [43.8, 20.85, y + 2.975]]; there('east stair', [46.2, 18.3, M], [...E(M), ...E(PLUS), [46, 20.8, F], [46, 15, F]]);
  there('west stair', [-27.7, 15.2, M], [[-27.7, 15.9, M], [-27.7, 18], [-27.7, 21, M + 1.983], [-30.3, 21], [-33.1, 21, M + 3.967], [-33.1, 18], [-33.1, 15.6, F], [-31, 14.8, F], [-26.3, 14.8, F], [-16, 14.0, F], [4.85, 14.4, F]]);
  there('the corridor with the chairs', [44, 14.9, F], [[38, 14.85, F], [35.4, 14.4, F], [25, 14.0, F], [13.4, 14.0, F], [4.85, 14.4, F]]);
  there('library', [4.85, 14.2, F], [[4.85, 11, F], [4.85, 6.2, F], [6.6, 5.0, F], [8.3, 4.7, F], [8.3, 1.95, F + 1.15], [9.6, 1.95, F + 1.15], [9.6, 5.6, MEZZ], [9.6, 7.6, MEZZ], [2, 7.8, MEZZ], [-1.9, 8.6, MEZZ], [-2.0, 11.2, MEZZ], [9, 11.2, MEZZ]]); walk('library, the corner by the windows', [4.85, 6.2, F], [[-1.0, 7.0, F], [-0.6, 5.0], [0.0, 3.0, F]]); walk('library, behind the desk', [4.85, 10, F], [[6.6, 9.8, F], [6.6, 11.7, F], [9.4, 11.7, F], [9.4, 10.6, F]]);
  // the grandstand: up the small steps on both sides, over the broad ones, into every room
  const s = q => TRIB.a - q, [t0, t1] = TRIB.b; there('grandstand, along the glass', [69.6, 4.4, H], [[s(1.9), 4.4], [s(4.5), 4.4, L[1]], [s(4.5), 1.8, L[1]], [s(6.9), 1.8], [s(9.3), 1.8, L[2]], [s(9.3), -0.95, L[2]], [s(11.8), -0.95], [s(14.5), -0.95, L[3]], [51.4, -4.6, L[3]]]); there('grandstand, along the wall', [69.6, -5.2, H], [[s(1.9), -5.2], [s(4.5), -5.2, L[1]], [s(6.9), -5.2], [s(9.3), -5.2, L[2]], [s(11.8), -5.2], [s(14.5), -5.2, L[3]]]);
  there('grandstand, over the seats', [69.6, -2.5, H], [[s(4.4), -2.5, L[1]], [s(9.2), -2.5, L[2]], [s(14.2), -2.5, L[3]]]); there('its lecture room', [60.6, 6.2, H], [[60.6, 4.2, H], [63.4, 4.2, H], [63.4, -0.5, H], [56.6, -0.5, H], [56.55, -2.6, H], [56.5, -5.0, H], [56.4, -6.2, H]]); there('its office', [52.3, 6.2, H], [[52.3, 4.2, H], [53.2, 0.4, H], [53.4, -3.4, H]]);
  there('the terraces and rooms above', [s(4.5), 3.7, L[1]], [[57.6, 3.7, L[1]], [52.6, 3.4, L[1]], [52.6, 1.6, L[1]], [55.6, 1.4, L[1]], [55.6, -4.8, L[1]]]); there('the meeting room', [s(9.3), 1.0, L[2]], [[52.3, 1.0, L[2]], [52.3, -1.4, L[2]], [51.6, -2.2, L[2]]]);
  // the model hall: round steps, both ramps, both decks by all four stairs, between the tables
  there('model hall, the round steps', [10.85, 16.4, M], [[10.85, 19.6, M], [7.6, 21.8, M], [7.4, 25.6], [7.3, 29, H], [3.6, 30, H], [3.4, 26], [1.4, 21.4, M], [-1.05, 19.4, M], [-1.05, 16.4, M]]);
  for (const k of [1, -1]) there(`model hall, ramp ${k > 0 ? 'east' : 'west'}`, [5.1 + k * 3.2, 22.4, M], [[5.1 + k * 4.6, 22.65], [5.1 + k * 10, 21.2], [5.1 + k * 16.6, 19.5, H], [5.1 + k * 17.4, 18.6, H]]);
  for (const [n, k, b] of [['east', 1, 21.7], ['east, back', 1, 44.85], ['west', -1, 21.7], ['west, back', -1, 44.85]]) { const foot = k > 0 ? 18.9 : -8.7, top = k > 0 ? 26.6 : -16.4; there(`deck ${n}`, [foot, b, H], [[(foot + top) / 2, b], [top, b, DECK], [top + k * 1.3, b, DECK], [top + k * 1.3, 33, DECK]]); }
  there('model hall, the back', [-15, 47.6, H], [[-5.8, 47.6, H], [7.3, 47.4, H], [16.6, 47.6, H], [25.2, 47.4, H], [25.2, 51.6, 0]]); there('model hall, between the tables', [7.3, 30, H], [[8.4, 28.2, H], [10.6, 25.4, H], [14.85, 25.2, H], [14.85, 30, H], [14.85, 40.6, H], [14.85, 45.2, H]]); there('the desk in the model hall', [0.4, 30, H], [[0.2, 26.8, H], [-3.4, 26.8, H]]);
  // the restaurant
  there('restaurant', [8, 47.4, H], [[7.9, 50.6, H], [5.0, 53.6, H], [4.0, 56.8, H], [4.0, 60.2, H], [8.6, 60.4, H], [8.6, 64.0, H], [3.9, 64.1, H], [3.8, 66.2, H], [2.9, 68.6, H], [3.0, 73.6, H]]); there('restaurant, round the back', [9.9, 57.6, H], [[9.9, 60.4, H], [12.1, 63.4, H], [12.1, 73.6, H], [12.4, 75.6, H], [-2.6, 75.6, H], [-2.6, 64.4, H]]); there('green room', [5.0, 53.8, H], [[-2.0, 56.2, H], [-6.6, 56.2, H], [-10.6, 56.2, H]]);
  // the doors that are not on a students' way
  for (const [n, a, b, p, q] of K.DOORS) if (n.startsWith('orange') || n.startsWith('model')) there(`door: ${n}`, [a, b, 0], [[(a + p) / 2, (b + q) / 2], [p, q, H]]); walk('west door and ramp', [-40.25, 15.4, M], [[-40.25, 12.4, M], [-41, 6.3, M], [-48, 6.3, M], [-56, 6.3], [-65.5, 6.3, 0]]); walk('west door and ramp, back', [-65.5, 6.3, 0.05], [[-56, 6.3], [-48, 6.3, M], [-41, 6.3, M], [-40.25, 12.4, M], [-40.25, 15.4, M]]);

  const outside = K.DOORS.map(d => [d[1], d[2]]), isDoor = (a, b, y) => y + MAIN < 1.6 && (outside.some(([p, q]) => Math.hypot(p - a, q - b) < 6) || (a > -4 && a < 14 && b < 1.2) || (a < -38 && b < 14));
  await W.wander([[4.8, 10, M], [20, 14.8, M], [18, 7.9, M], [-14, 14.8, M], [-31, 14.8, M], [-40.5, 20, M], [46.6, 0, M], [70, -14, M], [88, 5, M], [90, 19, M + 0.8], [84, -9, M], [70, 0, H], [60.6, -0.5, H], [53, 0, H], [60, 3.7, L[1]], [55.6, -2.5, L[1]], [55, 1, L[2]], [54, -1.2, L[2]], [52, -3, L[3]], [5, 20, M], [4, 30, H], [7.3, 36, H], [24, 30, DECK], [-14, 30, DECK], [20, 47.4, H], [0, 53, H], [9, 60.5, H], [3.2, 71, H], [13, 75.5, H], [43.8, 19.6, PLUS], [44, 15, F], [25, 14, F], [5, 6, F], [2, 7.8, MEZZ], [-15, 14, F], [-30, 14.8, F], [12.6, 18.0, M]].map(down), isDoor, wander);
  // what stands higher than the ground beside the building: nobody is put down there by the map, or lands on a roof
  let high = 0, spot = null; const P = T.player; for (const [a0, a1, b0, b1] of [[-67, -38.5, 4, 14], [95, 99, 11, 17], [-5, 15, -4, 4.5]]) for (let a = a0; a < a1; a += 0.3) for (let b = b0; b < b1; b += 0.3) { const [x, z] = R.at(a, b); if (!T.isFree(x, z)) continue; P.travel(x, z); const y = P.pos.y - R.floor + MAIN; if (y > (low(a, b) ?? 0) + 0.2) { high++; spot = [a, b, y]; } } if (high) bad.push(`outside its doors the map puts you too high at ${high} spots, such as ${spot.map(q => +q.toFixed(1))}`);
  return bad;
}
