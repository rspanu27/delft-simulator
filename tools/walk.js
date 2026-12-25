// tools/walk.js: testing a building you can walk into, on foot. Used by echo_walk.js and its like through smoke.js.
// Points are [u, v, height] in the building's own measures; R is what the landmark returns (at, uv, floor, indoors).

// walk(name, from, points): walk along the points, and say where you got stuck or stood at the wrong height (a point without
// a height is only passed). wander(starts, isDoor): from every start walk about at random, with jumps: nobody may leave but
// through a door, sink through a floor (lowest: the lowest floor there is), or stay in one spot for good.
export function walker(T, R, lowest) {
  const P = T.player, st = P.state, bad = [], key = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c })), step = () => { T.setState('play'); P.update(1 / 30); }, here = () => R.uv(P.pos.x, P.pos.z).map(q => +q.toFixed(1));
  for (const p of T.people.pool) T.people.retire(p); // a student standing in a doorway is not a wall
  const put = ([u, v, y]) => { if (P.mode === 'bike') P.dismount(); const [x, z] = R.at(u, v); P.go(x, z); P.pos.y = R.floor + y; st.vy = 0; step(); };
  function walk(name, from, pts) {
    put(from); key('keydown', 'KeyW');
    for (const [u, v, y] of pts) {
      const [x, z] = R.at(u, v); let d = 9; for (let n = 0; n < 700 && d > 0.35; n++) { st.camYaw = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); step(); d = Math.hypot(P.pos.x - x, P.pos.z - z); }
      const h = P.pos.y - R.floor; if (d > 0.36 || (y !== undefined && Math.abs(h - y) > 0.12)) { bad.push(`${name}: on the way to ${u.toFixed(1)}, ${v.toFixed(1)} at ${here()}, height ${h.toFixed(2)}`); if (d > 0.36) break; }
    }
    key('keyup', 'KeyW');
  }
  async function wander(starts, isDoor, steps = 1200) {
    key('keydown', 'KeyW'); let k = 17, deep = 1e9; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
    for (const s of starts) {
      put(s); let still = 0, x = P.pos.x, z = P.pos.z;
      for (let n = 0; n < steps; n++) {
        if (n % 40 === 0) st.camYaw = rnd() * 6.283; if (rnd() < 0.012) P.jump(); step(); const [u, v] = R.uv(P.pos.x, P.pos.z), y = P.pos.y - R.floor;
        if (!R.indoors(P.pos.x, P.pos.y, P.pos.z)) { if (!isDoor(u, v, y)) bad.push(`left the building through ${here()}, height ${y.toFixed(1)}, from ${s.map(q => +q.toFixed(1))}`); break; }
        deep = Math.min(deep, y); if (n % 400 === 399) { if (Math.hypot(P.pos.x - x, P.pos.z - z) < 0.25) still++; x = P.pos.x; z = P.pos.z; }
      }
      if (still > 1) bad.push(`trapped near ${here()}, height ${(P.pos.y - R.floor).toFixed(1)}`); await new Promise(r => setTimeout(r));
    }
    key('keyup', 'KeyW'); if (deep < lowest - 0.15) bad.push(`sank to ${deep.toFixed(2)} m`);
  }
  return { walk, wander, put, bad };
}

// What holds for every such building. run(T): its own routes, gives a list of what went wrong. lines: the students' ways
// through it, as in HALLWAYS; box: [u0, u1, v0, v1] a little larger than the building; shut: spots inside, off the ways
export async function inside(T, R, { run, lines = [], box, shut = [] }) {
  const P = T.player, bad = await run(T);
  for (const l of lines) { let n = 0; for (let i = 1; i < l.length; i++) for (let k = 0; k <= 10; k++) if (!T.isFree(l[i - 1][0] + (l[i][0] - l[i - 1][0]) * k / 10, l[i - 1][1] + (l[i][1] - l[i - 1][1]) * k / 10)) n++; if (n) bad.push(`the students' way through the building is blocked at ${n} spots`); for (let i = 1; i < l.length; i++) if (Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]) < 2.5) bad.push(`point ${i} of the students' way is too close to the one before it`); }
  if (T.trials.some(t => t.points.some(([x, z]) => R.indoors(x, R.floor + 1, z)))) bad.push('a time trial leads through the building');
  if (shut.some(q => T.isFree(...R.at(...q)))) bad.push('things may be put down inside the building');
  let high = 0, spot = null; for (let u = box[0]; u < box[1]; u += 0.25) for (let v = box[2]; v < box[3]; v += 0.25) { const [x, z] = R.at(u, v); if (!T.isFree(x, z)) continue; P.travel(x, z); if (P.pos.y > Math.max(T.heightAt(x, z), R.floor + (R.indoors(x, R.floor + 0.5, z) ? 0.3 : 0)) + 0.15) { high++; spot = [u, v]; } }
  if (high) bad.push(`the map puts you on top of something at ${high} spots, such as ${spot}`); T.step(5); return bad;
}
