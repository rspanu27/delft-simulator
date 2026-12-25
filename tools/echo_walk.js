// tools/echo_walk.js: every way through Echo on foot (smoke('echo')): in and out by all doors, up and down both stairs,
// every aisle of the lecture halls, all rooms on three floors; then wandering about with jumps, to find holes and traps.
// Points are [u, v, height of the floor] in the building's own measures (src/landmarks/echoplan.js).
import * as E from '../src/landmarks/echoplan.js';

export async function run(T, { wander = 1200 } = {}) {
  const P = T.player, st = P.state, R = T.landmarks.byKey.echo.res, bad = [], { F0, F1, F2, pol, turnPt, stairPt } = E, rad = d => d * Math.PI / 180, H = (r, d) => pol(r, rad(d)), S = (r, d) => turnPt(r, rad(d)), DK = F0 + E.DECK;
  const key = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c })), step = () => { T.setState('play'); P.update(1 / 30); };
  const put = ([u, v, y]) => { if (P.mode === 'bike') P.dismount(); const [x, z] = R.at(u, v); P.go(x, z); P.pos.y = R.floor + y; st.vy = 0; step(); };
  const walk = (name, from, pts) => {
    put(from); key('keydown', 'KeyW');
    for (const [u, v, y] of pts) { const [x, z] = R.at(u, v); let d = 9; for (let n = 0; n < 700 && d > 0.35; n++) { st.camYaw = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); step(); d = Math.hypot(P.pos.x - x, P.pos.z - z); } const h = P.pos.y - R.floor; if (d > 0.36 || (y !== undefined && Math.abs(h - y) > 0.12)) { bad.push(`${name}: on the way to ${u.toFixed(1)}, ${v.toFixed(1)} at ${R.uv(P.pos.x, P.pos.z).map(q => q.toFixed(1))}, height ${h.toFixed(2)}`); if (d > 0.36) break; } }
    key('keyup', 'KeyW');
  };
  const up = [80, 100, 120, 140, 160, 180, 200, 220, 240, 260, 280, 300, 320, 340, 360, 380, 400, 420, 440, 460, 480, 494].map(d => S(2.2, d));
  walk('west side door', [33.45, -2, 0.1], [[33.45, 2.4, F0], [35.5, 8, F0], [35.8, 20, F0], [35.9, 30, F0], [34.6, 33.4, F0], [34.6, 37.5]]);
  walk('revolving door, west', [36.3, -3, 0.1], [[35.6, -0.2], [35.5, 1.2], [36, 4, F0], [37, 1.2], [37, -0.6], [36.3, -3]]);
  walk('revolving door, east', [37, 33, F0], [[37.9, 34.8], [38, 36.6], [37, 39], [36.1, 36.6], [36.1, 34.8], [37, 33, F0]]);
  walk('main stair', [40, 5, F0], [[...stairPt(-0.5, 2.2), F0], stairPt(5, 2.2), [...stairPt(10.8, 2.2), F1], [38.6, 20, F1], [34, 24, F1], [27, 20, F1], [25.6, 3.4, F1], [34, 24, F1], [38.6, 20, F1], [...stairPt(10.8, 2.2), F1], stairPt(5, 2.2), [...stairPt(-0.5, 2.2), F0]]);
  walk('round stair', [38, 20, F1], [[37.6, 18.6, F1], [36.6, 17.8, F1], [...S(2.2, 62), F1], ...up, [...S(2.2, 510), F2], [...S(2.2, 520), F2], [29, 19, F2], [...S(2.2, 515), F2], ...[...up].reverse(), [...S(2.2, 62), F1], [36.6, 17.8, F1], [38, 20, F1]]);
  walk('room B1', [26, 3.4, F1], [[21, 3.0, F1], [17.2, 3.0, F1], [16.0, 10.4, F1], [16.0, 17, F1]]);
  walk('room B2', [34, 24.5, F1], [[33.2, 30, F1], [33, 34.6, F1], [21, 34.6, F1], [17, 34.4, F1], [16.0, 25, F1], [16, 10, F1], [1.0, 10.4, F1 + 0.48]]);
  walk('first floor, behind the halls', [38.6, 22, F1], [[36.6, 32.6, F1], [40, 34.2, F1], ...[80, 70, 62, 55, 48].map(d => [...H(37.2, d), F1]), ...[43, 41, 37, 31, 26].map(d => [...H(36.1, d), F1])]);
  walk('first floor, study corner', [...H(36.8, 61), F1], [[...H(40.3, 61), F1], [65.2, 31.6, F1], [63.4, 32.6, F1], [62.45, 33.2, F1], [62.45, 34.8, F1]]);
  // down every aisle to the stage, and up again
  const aisle = { 'A1, left': r => E.wallAngle(r, 1.0), 'A1, right': r => E.P12 + 0.83 / r, 'A2, left': r => E.P12 - 0.83 / r, 'A2, right': r => E.P23 + 0.83 / r, 'A3, left': r => E.P23 - 0.83 / r, 'A3, middle': () => E.MID3 };
  for (const [name, a] of Object.entries(aisle)) { const p = r => pol(r, a(r)), stage = [...H(19.3, name[1] === '1' ? 90 : name[1] === '2' ? 66 : 33), F0], rows = [32, 29, 26, 23].map(p); walk(`hall ${name}`, [...p(36.6), F1], [[...p(34.4), F1], ...rows, stage, ...rows.reverse(), [...p(34.4), F1], [...p(36.4), F1]]); }
  walk('ground floor, behind the halls', [35.9, 30, F0], [[37.6, 33.2, F0], ...[96, 88, 78, 68, 58, 48, 40, 30, 24].map(d => [...H(34.2, d), F0]), [78.6, 6, F0], [80, 11, F0], [87.8, 18, F0], [89, 18, F0 + 0.4], [90.5, 18, F0 + 1.2]]);
  walk('ground floor, study places', [37.6, 33.2, F0], [[41, 33.7, F0], [45.3, 33.2]]);
  walk('along the west front to hall A3', [36, 4, F0], [[45, 3.6, F0], [50, 3.6, DK], [56, 1.6, DK], [58.4, 1.0, F0], [65.5, 1.4, F0], [65.5, 4.6, F0], [63, 7, F0], [65.5, 4.6, F0], [65.5, 1.4, F0], [74, 1.8, F0], [80.4, 3.6, F0]]);
  walk('the way into hall A2', [50, 3.6, DK], [[...H(11.6, 59.5), DK], [...H(16.8, 59.5), F0], [...H(19.5, 66), F0], [...H(16.8, 59.5), F0], [...H(11.6, 59.5), DK]]);
  walk('the way into hall A1', [36, 14, F0], [[40.2, 16.2, F0], [42.0, 16.8, F0], [44, 16.4, F0], [...H(19.4, 88), F0], [44, 16.4, F0], [42.0, 16.8, F0], [40.2, 16.2, F0]]);
  walk('debate room', [33.4, 8, F0], [[33.4, 5.6, F0], [28, 6.8, F0], [25.3, 7.3, F0], [23.6, 9.5], [21.3, 11.4, F0 + 0.39], [19.3, 14.5], [18.9, 18.7, F0], [19.3, 14.5], [21.3, 11.4, F0 + 0.39], [23.6, 9.5], [25.3, 7.3, F0]]);
  walk('restaurant', [30, 3, F0], [[24, 2.9, F0], [11, 3.2, F0], [7.4, 6.2, F0], [4.6, 9.0, F0], [3.4, 14, F0], [3.2, 20, F0], [3.4, 25, F0], [6.4, 29.6, F0], [11.4, 33.9, F0], [16.6, 34.5, F0]]);
  walk('the counter', [25.8, 7.6, F0], [[24.8, 4.9, F0], [23.6, 2.8, F0], [14, 2.8, F0], [12.6, 6.2, F0], [9.0, 11, F0], [7.4, 15.0, F0]]);
  walk('classrooms', [29, 19, F2], [[20, 17.4, F2], ...[15.4, 12.4].flatMap(u => [[u, 18.4, F2], [u, 24, F2], [u, 18.4, F2], [u, 12.8, F2], [u, 17.4, F2]]), [2, 17.4, F2]]);
  walk('top floor, west', [29, 19, F2], [[28.4, 16, F2], [28.4, 9, F2], [28.6, 5.4, F2], [50.5, 5.4, F2], [50.5, 2, F2]]);
  walk('top floor, south', [29, 19.6, F2], [[39, 20.2, F2], [42.4, 20.0, F2], [45.2, 20.4, F2], [48, 20.2, F2], [52, 25, F2], [58, 28, F2], [64, 27, F2], [74, 18, F2], [78.6, 16, F2], [74, 9, F2], [56, 8.6, F2], [54, 14.8, F2], [48.4, 17, F2], [48.4, 25, F2], [43, 25.6, F2]]);

  // wander about with jumps, from many places: never out through a wall, never through a floor, never stuck for good
  key('keydown', 'KeyW'); let k = 17, out = 0, deep = 9, traps = 0; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
  for (const s of [[35, 6, F0], [35, 26, F0], [15, 2.8, F0], [3.4, 22, F0], [9, 13, F0], [18.9, 18.7, F0], [44, 16.4, F0], [...H(19, 66), F0], [...H(19, 35), F0], [...H(34.2, 60), F0], [52, 3, DK], [84, 11, F0], [27, 16, F1], [16, 10, F1 + 0], [2, 28, F1 + 0.48], [40, 34.2, F1], [...H(34.4, 66), F1], [62.4, 33.6, F1], [...S(2.2, 300), 8.2], [29, 19, F2], [12.4, 25, F2], [15.4, 12.6, F2], [32, 9.2, F2], [43, 20, F2], [58, 24, F2], [...stairPt(5, 2.2), 2.4]]) {
    put(s); let still = 0, x = P.pos.x, z = P.pos.z; for (let n = 0; n < wander; n++) { if (n % 40 === 0) st.camYaw = rnd() * 6.283; if (rnd() < 0.012) P.jump(); step(); const [u, v] = R.uv(P.pos.x, P.pos.z); deep = Math.min(deep, P.pos.y - R.floor);
      if (!R.indoors(P.pos.x, P.pos.y, P.pos.z)) { const door = [[E.DOORS.side, -1], [[E.DOORS.w - 2, E.DOORS.w + 2], -1], [E.DOORS.sideE, 1], [[E.DOORS.e - 2, E.DOORS.e + 2], 1]].some(([[a, b], q]) => u > a - 0.3 && u < b + 0.3 && (q < 0 ? v < 0.6 : v > E.WID - 0.6)); if (!door) { out++; bad.push(`left the building through ${u.toFixed(1)}, ${v.toFixed(1)}, height ${(P.pos.y - R.floor).toFixed(1)}, from ${s.map(q => q.toFixed(1))}`); } break; }
      if (n % 400 === 399) { if (Math.hypot(P.pos.x - x, P.pos.z - z) < 0.25) still++; x = P.pos.x; z = P.pos.z; } }
    if (still > 1) { traps++; bad.push(`trapped near ${R.uv(P.pos.x, P.pos.z).map(q => q.toFixed(1))}, height ${(P.pos.y - R.floor).toFixed(1)}`); } await new Promise(r => setTimeout(r)); }
  key('keyup', 'KeyW'); if (deep < F0 - 0.15) bad.push(`sank to ${deep.toFixed(2)} m`);
  return { bad, out, traps, deep };
}
