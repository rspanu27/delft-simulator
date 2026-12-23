// tools/crossings.js: over every bridge and ditch. The player walks and rides along each path that crosses water, from
// 6 m before to 6 m after it, and must get there; halfway they push sideways and jump, and must not end up on the water.
//   const C = await import('/tools/crossings.js'); C.run(0, 4)     // share 0 of 4; an empty `bad` is good
export function list() { // [points of the walk, middle, width, id]
  const T = window.toolkit, out = [], pts = p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; };
  for (const p of T.data.paths) {
    if (p.k === 'hall' || p.k === 'walk' || p.id === 177551049) continue; // the last ends at the wall of a tower in the pond
    const a = pts(p.p), len = [0]; for (let i = 1; i < a.length; i++) len.push(len[i - 1] + Math.hypot(a[i][0] - a[i - 1][0], a[i][1] - a[i - 1][1]));
    const L = len.at(-1), at = t => { t = Math.max(0, Math.min(L, t)); let i = 1; while (i < a.length - 1 && len[i] < t) i++; const k = (t - len[i - 1]) / (len[i] - len[i - 1] || 1); return [a[i - 1][0] + (a[i][0] - a[i - 1][0]) * k, a[i - 1][1] + (a[i][1] - a[i - 1][1]) * k]; };
    let s = null; const add = e => { const m = at((s + e) / 2), t0 = Math.max(0, s - 6), t1 = Math.min(L, e + 6), way = []; for (let t = t0; t < t1; t += 2.5) way.push(at(t)); way.push(at(t1)); if (e - s > 0.7 && way.every(q => T.edge.inside(...q)) && T.isFree(...way[0]) && T.isFree(...way.at(-1))) out.push([way, m, p.w, p.id, Math.round(e - s)]); s = null; };
    for (let t = 0; t <= L; t += 0.5) { const w = T.cover.water(...at(t)); if (w && s === null) s = t; else if (!w && s !== null) add(t); } if (s !== null) add(L);
  }
  return out;
}
export function run(k = 0, n = 1) {
  const T = window.toolkit, P = T.player, st = P.state, all = list().filter((_, i) => i % n === k), bad = [], key = (c, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c })), D = 1 / 30;
  T.freeCam = null; T.setState('play'); const boxes = T.crowd.boxes, on = T.crowd.bodies.map(b => b.on); T.crowd.setBoxes([]); T.crowd.bodies.forEach(b => { b.on = false; }); // an empty campus: only what is built can stop you
  for (const [way, mid, w, id, span] of all) for (const bike of [false, true]) {
    P.travel(...way[0]); if (bike) P.mount(); key('KeyW', true); let lost = null;
    for (const [x, z] of way) { let d = 9, i = 0; for (; i < 260; i++) { d = Math.hypot(x - P.pos.x, z - P.pos.z); if (d < (bike ? 1.3 : 0.5)) break; st.camYaw = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); P.update(D); } if (i === 260) { lost = [+P.pos.x.toFixed(1), +P.pos.z.toFixed(1)]; break; } }
    key('KeyW', false); if (bike) P.dismount(); if (lost) { bad.push([id, bike ? 'bike' : 'walk', span, 'stopped at', ...lost]); continue; }
    if (!bike) for (const s of [1, -1]) { // sideways from the middle, with a jump
      P.travel(...mid); const j = way.length >> 1, yaw = Math.atan2(-(way[j][0] - way[j - 1][0]), -(way[j][1] - way[j - 1][1])) + s * Math.PI / 2; key('KeyW', true); key('ShiftLeft', true); st.camYaw = yaw;
      for (let i = 0; i < 90; i++) { if (i === 30 || i === 60) P.jump(); P.update(D); } key('KeyW', false); key('ShiftLeft', false); for (let i = 0; i < 20; i++) P.update(D);
      if (T.cover.wet(P.pos.x, P.pos.z) && P.pos.y < 0.6) bad.push([id, 'on the water', s, +P.pos.x.toFixed(1), +P.pos.z.toFixed(1)]); }
  }
  T.crowd.setBoxes(boxes); T.crowd.bodies.forEach((b, i) => { b.on = on[i]; }); return { crossings: all.length, bad };
}
