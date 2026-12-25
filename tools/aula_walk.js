// tools/aula_walk.js: every way through the Aula on foot (smoke('aulahall')): in and out by all doors, up and down all
// stairs, inside and outside, every aisle of the four lecture halls and of the auditorium, the restaurant, the Senate hall,
// the committee rooms, the gallery and the terrace; then wandering about (walk.js).
// Points are [s, t, height of the floor] in the building's own measures (src/landmarks/aulaplan.js, which also has ROUTES).
import * as Q from '../src/landmarks/aulaplan.js';
import { walker } from './walk.js';

export async function run(T, { wander = 900 } = {}) {
  const R = T.landmarks.byKey.aula.res, { walk, wander: roam, bad } = walker(T, R, 0), { LOW, H0, M1, F1, PIT, M2, MID, F2, G2 } = Q, both = f => { f(-1); f(1); };
  const once = /front|ramp/; for (const { name, p } of Q.ROUTES) for (const k of once.test(name) ? [1] : [1, -1]) { const q = p.map(([s, t, y]) => [s, t * k, y ?? undefined]); walk(k < 0 ? `${name}, mirrored` : name, q[0], q.slice(1)); }
  walk('out at the front by a side door', [66, 5.2, LOW], [[70, 5.2, LOW], [73.4, 5.2, LOW], [77, 5.2]]); walk('in at the back and out at the front', [6, 0, 0.1], [[12, 0, LOW], [16.5, 0, LOW], [26.4, 0.3, LOW], [30, 3.7, LOW], [37, 3.9, H0], [44, 4.1, H0], [60, 1.6, H0], [66, 1.2, LOW], [73, 0, LOW], [79, 0]]);
  walk('round the hall', [56, 0, H0], [[56, 9, H0], [55.4, 15.4, H0], [51.2, 15.6, H0], [51, 8, H0], [44.6, 5, H0], [44.6, -4.8, H0], [48.6, -8, H0], [48.6, -17, H0], [48.6, -6.6, H0], [45.6, -6.6, H0], [45.5, -12, H0], [45.2, -17, H0], [45.5, -12, H0], [45.6, -6.6, H0], [56, -2, H0]]);
  walk('the restaurant', [30, 3.7, LOW], [[30, 4.6, LOW], [23.3, 4.6, LOW], [23.3, 13.6, LOW], [37, 13.6, LOW], [12, 13.9, LOW], [23.3, 13.6, LOW], [23.3, 4.6, LOW], [23, -4.2, LOW], [22.6, -11, LOW], [22.6, -13.6, LOW], [30, -13.8, LOW], [22.6, -13.6, LOW], [14.2, -14.5, LOW], [14.2, -24, LOW]]);
  both(k => {
    const v = (t, y, s) => [s, t * k, y];
    walk('the small hall, up and down both aisles', v(18.7, F1, 27.4), [v(20.1, undefined, 29.6), v(21.9, undefined, 32.6), v(21.2, MID, 37.4), v(18, MID, 38.7), v(13.65, MID, 39.0), v(9.3, MID, 38.7), v(6.1, MID, 37.4), v(5.4, undefined, 32.6), v(7.2, undefined, 29.6), v(8.6, F1, 27.4), v(9.2, F1, 26.8), v(13.65, F1, 26.7), v(18.1, F1, 26.8)]);
    walk('the big hall, up and down both aisles', v(18.2, F1, 19.4), [v(20.85, undefined, 16.0), v(23.35, undefined, 11.6), v(24.2, undefined, 8.8), v(20.1, F2, 5.8), v(13.65, F2, 5.55), v(7.2, F2, 5.8), v(3.1, undefined, 8.8), v(3.95, undefined, 11.6), v(6.45, undefined, 16.0), v(8.9, F1, 19.4), v(9.6, F1, 20.3), v(13.65, F1, 20.3), v(17.7, F1, 20.3)]);
    const e = i => Q.bowlEdge(i), mid = (i, f) => { const { B, C } = e(i), g = e(i + 1), p = [(B[0] + (C[0] - B[0]) * f), (B[1] + (C[1] - B[1]) * f)], q = [(g.B[0] + (g.C[0] - g.B[0]) * f), (g.B[1] + (g.C[1] - g.B[1]) * f)]; return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 * k]; }, cor = i => { const { A, B } = e(i), g = e(i + 1); return [(A[0] + B[0] + g.A[0] + g.B[0]) / 4, (A[1] + B[1] + g.A[1] + g.B[1]) / 4 * k]; }, up = [...Array(12).keys()];
    const corner = up.map(cor), side = up.map(i => mid(i, 0.5));
    walk('auditorium, the stairs in the corner', [90.4, 0, PIT], [...corner, [103.6, 13.4 * k, G2], ...[...corner].reverse(), [90.4, 0, PIT]]); walk('auditorium, the stairs in the side', [80.0, 6.9 * k, PIT], [[86, 6.0 * k, PIT], ...side, ...[...side].reverse(), [86, 6.0 * k, PIT]]);
    walk('auditorium, the middle stairs and the walk round the top', [90.4, 0, PIT], [...up.map(i => [Q.BOWL.s + Q.BOWL.tread * (i + 0.5), 0]), [103.8, 0, G2], [103.8, 9 * k, G2], [104, 13.2 * k, G2], [97, 16.4 * k, G2], [86, 19.6 * k, G2], [73, 20.4 * k, G2], [67, 20.4 * k, G2]]);
    walk('the chairs on the flat floor', [79.6, 0, PIT], [[79.6, 6.6 * k, PIT], [79.6, 0, PIT], [91.4, 0, PIT]]);
    walk('the Senate hall, from door to door', [56, 9.2 * k, F2], [[54.4, 9.2 * k, F2], [52.6, 9.2 * k, F2], [50.4, 9.2 * k, F2], [49.4, 0, F2], [56.6, 0, F2], [49.4, 0, F2], [50.4, 9.2 * k, F2], [54.4, 9.2 * k, F2], [59, 9.2 * k, F2]]);
    walk('the Frans van Hasselt hall', [23.6, 13 * k, F2], [[23.4, 9, F2], [23.2, 4.4, F2], [20.4, 3.4, F2], [16.6, 2.4, F2], [12.4, 0, F2], [9, 1.1, F2]].map(([s, t, y]) => [s, t * k, y])); walk('the passage toward the Library', [2.1, 4.6 * k, F2], [[2.1, 13.8 * k, F2], [2.6, 20.4 * k, F2], [6.6, 26 * k, F2], [6.6, 28 * k, F2]]);
    walk('up the outside stairs and down again', [58.2, 23.5 * k, 0], [[67.4, 23.5 * k, M1], [67.4, 28 * k, M1], [59.5, 28 * k, F1], [59.5, 23.5 * k, F1], [67.4, 23.5 * k, M2], [67.4, 28 * k, M2], [59.5, 28 * k, F2], [59.5, 23.8 * k, F2], [65, 23.8 * k, G2], [59.5, 23.8 * k, F2], [59.5, 28 * k, F2], [67.4, 28 * k, M2], [67.4, 23.5 * k, M2], [59.5, 23.5 * k, F1], [59.5, 28 * k, F1], [67.4, 28 * k, M1], [67.4, 23.5 * k, M1], [57.6, 23.5 * k]]);
    walk('from the second floor to the outside stairs', [59, 20.3 * k, F2], [[59, 23.6 * k, F2], [59, 20.3 * k, F2]]); walk('under the wing', [50, 33 * k, 0], [[50, 22 * k], [60, 20 * k], [68, 20 * k], [73, 23 * k], [73, 33 * k]]);
  });

  const out = (s, t, y) => { const v = Math.abs(t); return (y < 1 && ((s > 74 && v < 6.6) || (s < 10.8 && v < 1.4))) || (Math.abs(s - 57.9) < 0.7 && v > 21.9 && v < 24.8 && y > 4.5 && y < 7) || (Math.abs(v - 22.05) < 0.7 && ((s > 57.7 && s < 60.1) || (s > 67.4 && s < 70)) && y > 9); };
  const row = (s, t) => [s, t, s > 70 ? Q.audY(s, t) : Q.tierH(Q.hallAt(s, Math.abs(t)), s, Math.abs(t))]; // in the rows
  const starts = [[73.4, 1, LOW], [66, -3, LOW], [55, 9, H0], [46, -4, H0], [67.4, -14, M1], [67.4, 14, M1], [34, 5, LOW], [26, 9.6, LOW], [15, -13, LOW], [14, -21, LOW], [50, 0, F1], [50, -16, F1], [56, 22.6, F1], [40.6, -25, F1], [28, 22.6, F1], [23.5, 14, F1], [27, 5, F1], [15, 1.8, F1], [28, -13.6, F1], row(33, -21.4), [19, 13.6, F1], row(6.0, -13), [66.6, 0, M2], [73, 0, M2], [79.6, 0, PIT], [90.6, 3, PIT], row(94.4, -4.6), row(90, 13.8), [103.8, 4, G2], [92, 18.6, G2], [73, -20.4, G2], [67, 12, G2], [59, 10, F2], [48, 9.2, F2], [56.7, 0, F2], [50, -24, F2], [46, 24, F2], [40.6, 24, F2], [23, 0, F2], [23.5, -20, MID], [17.4, 28, MID], [28, -24, MID], [38.4, 13.6, MID], [2.1, -10, F2], [6, 28, F2]];
  await roam(starts, out, wander); return bad;
}
