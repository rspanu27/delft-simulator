// games.js: plays the sports by themselves, fast, and reports what happened (a check that rallies end, points are
// scored and nobody gets stuck). In the page: const G = await import('/tools/games.js'); G.sim(120)
export function sim(seconds = 120) {
  const S = window.toolkit.sports, out = {};
  for (const p of S.plans) {
    if (!p.game) continue; const g = p.game, s = g.S, ph = {}, r = { points: 0, longest: 0, run: 0, goals: 0, shots: 0, nan: 0, rally: [] }; let last = JSON.stringify(s.pts || s.score), quiet = 0, tr = 0, lastHit = -1;
    for (let k = 0; k < seconds * 60; k++) {
      g.update(1 / 60, 5000 + k / 60, false); ph[s.phase] = (ph[s.phase] || 0) + 1 / 60; const now = JSON.stringify(s.pts || s.score);
      if (s.phase === 'rally' && s.last !== lastHit) { lastHit = s.last; tr++; } if (s.phase !== 'rally') lastHit = -1;
      if (now !== last) { r.points++; last = now; quiet = 0; if (tr) r.rally.push(tr); tr = 0; } else quiet++;
      r.longest = Math.max(r.longest, quiet / 60); if (!isFinite(g.ball.x + g.ball.y + g.ball.z)) r.nan++;
      r.run = Math.max(r.run, ...g.A.filter(a => !a.out).map(a => a.v));
    }
    r.run = +r.run.toFixed(1); r.longest = Math.round(r.longest); r.score = s.score; for (const k in ph) ph[k] = Math.round(ph[k]); out[p.f.id] = { ...r, ph };
  }
  return out;
}

// play one of the games as the player, through the real controls (stick and action key): bot('tennis' | 'volleyball' |
// 'football', seconds). Walks to where the game says, presses when the ball is there, aims at random.
// hold: keep the key down until after the hit (a hard shot); sprint: with Shift down all the time. `speed`: how fast my hits leave.
export function bot(kind, seconds = 40, i = 0, stay = false, { hold = false, sprint = false } = {}) {
  const T = window.toolkit, S = T.sports, P = T.player, plan = S.plans.filter(p => p.game?.kind === kind)[i], f = plan.f, r = { hits: 0, mine: 0, theirs: 0, says: [], maxOff: 0, speed: 0 }, key = (c, on) => dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code: c })); let up = 0;
  const near = f.world(0, kind === 'football' ? -6 : kind === 'tennis' ? -13 : -6); P.go(near[0], near[1]); T.step(2);
  dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })); r.joined = S.playing; if (!r.joined) return r;
  const g = plan.game, s = g.S, say = document.getElementById('sport-say'); let lastSay = '', lastPts = JSON.stringify(s.pts || s.score);
  const space = () => { key('Space', true); up = hold ? 0.65 : 0.09; }; if (sprint) key('ShiftLeft', true);
  const steer = (x, z) => { const [wx, wz] = f.dir(x, z), y = P.state.camYaw, l = Math.hypot(wx, wz), k = l > 1 ? 1 / l : 1; P.input.mx = (wx * Math.cos(y) - wz * Math.sin(y)) * k; P.input.mz = (wx * Math.sin(y) + wz * Math.cos(y)) * k; };
  let last = s.last, wait = 0, ax = 0;
  for (let k = 0; k < seconds * 30 && S.playing; k++) {
    const [x, z] = f.local(P.pos.x, P.pos.z); let tx = null, press = false; wait -= 1 / 30;
    if (kind === 'football') { const at = s.me % 2 ? -1 : 1, d = Math.hypot(g.ball.x - x, g.ball.z - z); if (s.owner === s.me) { tx = [0 - x * 0.2, at * 6]; press = f.hl - g.ball.z * at < 11; } else { tx = [g.ball.x - x, g.ball.z - z]; press = d < 1 && s.owner < 0 && false; } }
    else { const w = kind === 'tennis' ? s.want : s.plan?.i === s.me ? { x: s.plan.px, z: s.plan.pz, t: s.plan.t } : null; if (w && s.last !== s.me && s.phase === 'rally') { const d = Math.hypot(w.x - x, w.z - z); if (d > 0.35) tx = [w.x - x, w.z - z]; press = w.t < 0.42 && w.t > 0; } else if (s.phase === 'serve' && (kind === 'tennis' ? s.server === s.me : g.hint === 'Serve')) press = true; if (P.state.act || s.swing) tx = [ax, 0]; }
    if (tx) steer(...tx); else steer(0, 0); if (press && wait < 0) { space(); wait = 0.7; ax = Math.random() * 2 - 1; }
    if (up > 0 && (up -= 1 / 30) <= 0) key('Space', false); T.step(1); if (s.last !== last) { if (s.last === s.me) { r.hits++; r.speed += Math.hypot(g.ball.vx, g.ball.vy, g.ball.vz); } last = s.last; }
    const pts = JSON.stringify(s.pts || s.score); if (pts !== lastPts) { lastPts = pts; r.last = pts; } if (say.textContent !== lastSay) { lastSay = say.textContent; r.says.push(lastSay); }
  }
  steer(0, 0); P.input.mx = P.input.mz = 0; key('Space', false); key('ShiftLeft', false); r.speed = +(r.speed / (r.hits || 1)).toFixed(1); r.still = S.playing; r.board = document.getElementById('sport').innerText.replace(/\s+/g, ' '); if (stay) return r; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyE' })); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyE' })); r.after = [S.playing, P.mode, P.state.onAct, P.state.face]; r.errors = window.__errors; return r;
}
