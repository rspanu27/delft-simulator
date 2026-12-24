// tools/swim.js: nobody walks on water. From places on the bank all over campus the player runs and jumps at the water,
// on foot; every time they must end up on something solid. `run(k, n)` does share k of n; run(0, 1, 999) does them all.
export function run(k = 0, n = 1, max = 200) {
  const T = window.toolkit, P = T.player, step = m => { for (let i = 0; i < m; i++) P.update(1 / 30); }, W = T.cover.wet, spots = [], bad = [], key = (c, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c }));
  for (let x = -420; x < 560; x += 9) for (let z = -720; z < 1100; z += 9) {
    if (!T.edge.inside(x, z) || W(x, z) || !T.isFree(x, z)) continue;
    for (let a = 0; a < 8; a++) { const dx = Math.sin(a * Math.PI / 4), dz = Math.cos(a * Math.PI / 4); if (W(x + dx * 4, z + dz * 4) && W(x + dx * 7, z + dz * 7) && !W(x + dx * 1.5, z + dz * 1.5)) { spots.push([x, z, dx, dz]); break; } }
  }
  const every = Math.max(1, Math.floor(spots.length / (max * n))), mine = spots.filter((s, i) => i % every === 0).filter((s, i) => i % n === k).slice(0, max);
  T.freeCam = null; T.setState('play'); let air = 0;
  for (const [x, z, dx, dz] of mine) {
    P.travel(x, z); step(3); P.state.camYaw = Math.atan2(-dx, -dz); key('ShiftLeft', true); key('KeyW', true); step(14);
    for (let j = 0; j < 4; j++) { key('Space', true); step(3); if (P.pos.y > 0.3) air++; key('Space', false); step(30); if (W(P.pos.x, P.pos.z) && P.pos.y < 0.6) { bad.push([x, z, +P.pos.x.toFixed(1), +P.pos.z.toFixed(1)]); break; } }
    key('KeyW', false); key('ShiftLeft', false); step(4);
  }
  return { banks: spots.length, tried: mine.length, jumps: air, onWater: bad.length, bad: bad.slice(0, 6) };
}
