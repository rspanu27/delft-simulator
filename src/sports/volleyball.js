// volleyball.js: beach volleyball, two against two. Receive, set, attack, like the real thing: at most three touches a
// side, nobody twice in a row. Students rally by themselves; join and you take one of the four places.
//
// Every touch sends the ball on a computed arc and then `assign` works out who plays it next, where and when, so the
// player is there with the right stroke as it arrives. For you that place is the yellow ring.
//
// With others (`link`, index.js): whoever touches the ball tells the rest where it went and whose it is next; the first one
// on the court (link.host) plays the students, calls the points and keeps the score.
import { _t } from '../lang.js';
import { Ball, volleyball, Athlete, arc, over, clamp, rand, marker, G } from './play.js';
import { ACTS } from '../rig.js';

const NET = 2.43, HW = 4, HL = 8, REACH = { bump: 0.8, set: 2.05, spike: 2.68 }, WIN = 11, KINDS = ['bump', 'set', 'spike'], PHASES = ['between', 'serve', 'rally', 'over'];

export function volleyGame({ scene, group, crowd, audio, f, looks, fine, player, input, hud, link }) {
  const ball = new Ball(scene, { r: 0.105, look: volleyball(), bounce: 0.3, grip: 0.4, roll: 7, show: 1.12 }), ring = marker(scene);
  const team = i => (i < 2 ? 0 : 1), sd = i => (team(i) ? 1 : -1), mate = i => i ^ 1, right = i => -sd(i);
  const A = looks.map((l, i) => { const a = new Athlete(group, crowd, l, { fine }); a.place(f, i % 2 ? 1.9 : -1.9, sd(i) * 5); return a; });
  const S = { phase: 'between', t: 0.5, serving: 0, turn: [0, 0], pts: [0, 0], last: -1, side: -1, touches: 0, me: -1, plan: null, swing: null, toss: false, late: 0, told: 0 };
  const here = () => f.world(ball.x, ball.z);
  const npc = i => i !== S.me && !link.peer(i);
  const pos = i => { if (i !== S.me) return link.at(i) || A[i]; const [x, z] = f.local(player.pos.x, player.pos.z); return { x, z }; };
  const server = () => S.serving * 2 + S.turn[S.serving];
  const home = i => (S.phase !== 'rally' && i === server() ? { x: 1.2 * right(i), z: sd(i) * 8.7 } : { x: i % 2 ? 1.9 : -1.9, z: sd(i) * (S.phase !== 'rally' && i === mate(server()) ? 3 : 5) });
  const begin = (p, t = 0) => { S.phase = p; S.t = t; S.plan = S.swing = null; S.late = 0; ring.off(); };
  const state = w => { S.told = 2; link.tell('st', { p: PHASES.indexOf(S.phase), t: +S.t.toFixed(2), s: S.serving, u: S.turn, q: S.pts, w, ...(S.phase === 'rally' ? touch() : {}) }); };
  const touch = () => ({ b: ball.state, l: S.last, d: S.side, n: S.touches, h: S.hard ? 1 : 0, g: S.plan ? [S.plan.i, KINDS.indexOf(S.plan.kind), S.plan.n, ...[S.plan.t, S.plan.x, S.plan.y, S.plan.z, S.plan.px, S.plan.pz].map(v => +v.toFixed(2)), S.plan.late ? 1 : 0] : 0 });
  const mine = () => S.me >= 0 && team(S.me);

  function landed() { // the ball touches the ground: the host says whose point it is
    const inside = Math.abs(ball.x) < HW + 0.12 && Math.abs(ball.z) < HL + 0.12, on = ball.z > 0 ? 1 : 0, by = team(S.last), w = inside ? 1 - on : 1 - by; S.late = 0;
    S.pts[w]++; if (w !== S.serving) { S.serving = w; S.turn[w] ^= 1; } const set = S.pts[w] >= WIN && S.pts[w] - S.pts[1 - w] >= 2; if (set) S.pts = [0, 0];
    called(w, inside, by, set); state([w, inside ? 1 : 0, by, set ? 1 : 0]);
  }
  function called(w, inside, by, set) {
    if (set) { if (S.me >= 0) audio.call('ding'); audio.call('cheer', f.world(0, 0)); }
    if (S.me >= 0) hud.say(set ? (mine() === w ? 'You win the set!' : 'They win the set') : !inside ? (by === mine() ? 'Out' : 'Out! Your point') : w === mine() ? 'Your point' : 'Their point'); for (let i = w * 2; i < w * 2 + 2; i++) if (npc(i) && Math.random() < 0.6) A[i].play('cheer');
    begin('over', 1.8);
  }
  // the ball leaves the hands of player i
  function send(i, v, kind = '') {
    ball.go(v); if (team(i) !== S.side) { S.side = team(i); S.touches = 0; } S.touches++; S.last = i; S.swing = null; S.late = 0; S.phase = 'rally'; audio.call('volley', here()); assign(); link.tell('hit', { i, a: kind, ...touch() });
  }
  // when does the ball come down through height h?
  const falls = h => { const k = ball.vy ** 2 + 2 * G * (ball.y - h); if (k < 0) return null; const t = (ball.vy + Math.sqrt(k)) / G; return t > 0.12 ? { t, x: ball.x + ball.vx * t, y: h, z: ball.z + ball.vz * t } : null; };
  function assign() {
    S.plan = null; ring.off(); const l = falls(ball.r); if (!l) return;
    const to = l.z > 0 ? 1 : 0, fresh = to !== S.side, n = fresh ? 0 : S.touches; if (n >= 3) return;
    if (fresh && (Math.abs(l.x) > HW + 0.4 || Math.abs(l.z) > HL + 0.45)) return;                                    // leave it, it is going out
    let kind = n === 0 ? 'bump' : n === 1 ? 'set' : 'spike', c = falls(REACH[kind]); if (kind === 'spike' && (!c || Math.abs(c.z) > 3.4)) { kind = 'bump'; c = falls(REACH.bump); } if (!c || c.t < 0.3) { kind = 'bump'; c = falls(REACH.bump) || falls(0.45); } if (!c) return;
    let i = fresh ? [to * 2, to * 2 + 1].sort((a, b) => Math.hypot(pos(a).x - c.x, pos(a).z - c.z) - Math.hypot(pos(b).x - c.x, pos(b).z - c.z))[0] : mate(S.last);
    const back = { bump: 0.42, set: 0.12, spike: 0.42 }[kind], px = c.x - (kind === 'spike' ? right(i) * 0.15 : 0), pz = sd(i) * Math.max(0.55, sd(i) * c.z + back), need = Math.hypot(pos(i).x - px, pos(i).z - pz) / 5.3 + 0.08;
    S.plan = { i, kind, n, ...c, px, pz, late: need > c.t + 0.12, go: false }; spread();
  }
  function spread() { // everybody to where the plan wants them
    const { i, kind, px, pz, x: cx } = S.plan, to = team(i), c = { x: cx }; if (npc(i)) A[i].goTo(px, pz, 5.6);
    // the other one gets ready: covers, or walks up for the attack
    const m = mate(i); if (npc(m)) { if (kind === 'bump') A[m].goTo(clamp(-c.x * 0.4, -2, 2), sd(m) * 2.2, 3.6); else A[m].goTo(pos(m).x, sd(m) * (kind === 'set' ? 3.1 : 4), 3.2); }
    for (const o of [2 - to * 2, 3 - to * 2]) if (npc(o)) A[o].goTo(home(o).x, home(o).z, 3.6);
  }
  // where a touch sends it; aim: your keys, in the field's frame, or null
  function play(i, kind, n, aim, slack = 0) {
    const s = sd(i), e = (0.35 + slack) * (i === S.me ? 0.8 : 1), m = pos(mate(i)), shank = npc(i) && Math.random() < (n === 0 ? (S.hard ? 0.34 : 0.09) : n === 2 ? 0.11 : 0.03); if (n !== 2) S.hard = false;
    if (n === 2 || aim?.now) { // over the net
      const t = { x: aim ? clamp(aim[0] * 3.1 + rand(-1, 1) * e, -3.9, 3.9) : rand(-3.2, 3.2), y: 0.1, z: -s * (aim ? clamp(5.4 + aim[1] * -s * 1.9 + rand(-1, 1) * e, 2.4, 7.7) : rand(3.6, 7.4)) };
      if (shank) t.z = -s * rand(8.6, 10);
      S.hard = kind === 'spike'; return send(i, kind === 'spike' ? over(ball, t, i === S.me ? 15 : rand(11, 15), NET, 0.13) : arc(ball, t, rand(4, 4.8)), kind);
    }
    if (n === 0) { const t = { x: clamp(m.x * 0.5 + rand(-1, 1) * e, -2.4, 2.4), y: REACH.set, z: s * clamp(1.7 + rand(-1, 1) * e, 0.9, 3) }; if (shank) { t.x += (Math.random() < 0.5 ? -1 : 1) * rand(3, 6); t.z += s * rand(1, 6); } return send(i, arc(ball, t, rand(4.3, 5)), kind); }
    const t = { x: clamp(m.x + rand(-1, 1) * e, -3, 3), y: REACH.spike, z: s * clamp(1.05 + rand(-0.3, 0.6) * e, 0.75, 1.8) }; send(i, arc(ball, t, rand(4.7, 5.3)), kind);
  }
  function serve(i, aim = null) {
    const p = pos(i), s = sd(i); ball.put(p.x + right(i) * 0.15, 2.45, p.z - s * 0.4); const out = npc(i) && Math.random() < 0.06, t = { x: aim ? aim[0] * 3 + rand(-0.5, 0.5) : rand(-3, 3), y: 0.1, z: -s * (out ? 9 : aim ? 5.6 + aim[1] * -s * 1.6 : rand(4, 7)) };
    S.side = -1; send(i, over(ball, t, 10.5, NET, rand(0.4, 0.9)), 'serve');
  }

  function press() {
    if (S.me < 0) return;
    if (S.phase === 'serve' && server() === S.me) { if (!S.toss) { S.toss = true; link.tell('toss', { i: S.me }); player.act('serve', () => { S.toss = false; if (S.phase === 'serve' && server() === S.me) serve(S.me, input.aim(f)); }); } return; }
    if (player.state.act || S.swing) return; if (S.phase !== 'rally' || S.last === S.me || !ball.live) return player.act('bump');
    const p = pos(S.me), own = S.side === team(S.me), n = own ? S.touches : 0; if (n > 2) return player.act('bump');
    const now = n === 2, want = now ? 2.55 : n === 1 ? 2.05 : 0.9; let best = null;
    for (const [t, x, y, z, b] of ball.path(0.55)) { if (t < 0.05 || b || y > 2.95 || y < 0.25 || z * sd(S.me) < -0.1) continue; const d = Math.hypot(x - p.x, z - p.z), c = d + Math.abs(y - want) * 0.55 + t * 0.15; if (d < 1.9 && (!best || c < best.c)) best = { c, t, x, y, z, d }; }
    if (!best) return player.act(n === 1 ? 'set' : 'bump');
    const kind = best.y > 2.25 && now ? 'spike' : best.y > 1.55 ? 'set' : 'bump', T = ACTS[kind].time * ACTS[kind].hit, dx = best.x - p.x, dz = best.z + sd(S.me) * (kind === 'set' ? 0.12 : 0.4) - p.z, l = Math.hypot(dx, dz) || 1, k = Math.min(1, 1 / l);
    S.swing = { kind, n, now, t: best.t, wait: Math.max(0, best.t - T), from: Math.max(0, 1 - best.t / T) * ACTS[kind].hit, slide: [dx * k / best.t, dz * k / best.t], miss: Math.max(0, l - 0.5) }; ring.off();
  }

  function update(dt, t, shadow) {
    S.t -= dt; S.told -= dt; if (link.host && S.told < 0) state(); ball.on = S.phase !== 'between';
    if (S.phase === 'between' && link.host && S.t <= 0 && (S.t < -5 || A.every((a, i) => !npc(i) || a.dist(home(i).x, home(i).z) < 0.5))) { begin('serve', npc(server()) ? rand(0.4, 0.9) : 0); S.toss = false; state(); }
    if (S.phase === 'serve') {
      const i = server(), p = pos(i), a = i === S.me ? player.state.act : npc(i) ? A[i].act : link.act(i), u = a?.name === 'serve' ? a.u : 0, k = clamp((u - 0.24) / 0.42, 0, 1);
      ball.live = false; ball.on = true; ball.x = p.x - right(i) * 0.22 * (1 - k); ball.y = 1.12 + 0.85 * clamp(u / 0.24, 0, 1) + 1.25 * (u > 0.24 ? Math.sin(k * 2.2) * 0.85 : 0); ball.z = p.z - sd(i) * 0.38;
      if (npc(i) && link.host && S.t <= 0 && !A[i].act) link.tell('toss', { i }); if (npc(i) && link.host && S.t <= 0 && !A[i].act) A[i].play('serve', 0, () => { if (S.phase === 'serve') serve(i); });
    }
    if (S.phase === 'rally' || S.phase === 'over') {
      const z0 = ball.z, hit = ball.step(dt);
      if (z0 * ball.z < 0 && ball.y < NET + 0.02 && Math.abs(ball.x) < 4.5) { ball.z = Math.sign(z0) * 0.12; ball.vz *= -0.12; ball.vx *= 0.4; ball.vy = Math.min(ball.vy, 0) * 0.5; audio.call('net', here()); if (S.phase === 'rally') assign(); }
      if (Math.abs(ball.x) > 9) { ball.x = Math.sign(ball.x) * 9; ball.vx *= -0.2; } if (Math.abs(ball.z) > 13) { ball.z = Math.sign(ball.z) * 13; ball.vz *= -0.2; }
      if (hit) audio.call('bounce', here());
      if (hit && S.phase === 'rally' && link.host && !S.late) { if (S.plan && link.peer(S.plan.i)) { S.late = 0.4; S.at = [ball.x, ball.z]; } else landed(); } // they may have had it: then the news is still on its way
      if (S.late > 0 && (S.late -= dt) <= 0 && S.phase === 'rally') { [ball.x, ball.z] = S.at; landed(); }
    }
    if (S.phase === 'over' && link.host && S.t <= 0) { begin('between', 0.9); ball.live = false; S.last = S.side = -1; S.touches = 0; state(); }
    const P = S.plan; if (P && S.phase === 'rally') { P.t -= dt; if (P.i === S.me) { if (!S.swing && P.t > -0.15) ring.at(f, P.px, P.pz, P.t); else ring.off(); }
      else if (npc(P.i)) { const ac = ACTS[P.kind], T = ac.time * ac.hit; if (!P.go && P.t <= T) { P.go = true; A[P.i].play(P.kind, (1 - P.t / T) * ac.hit, () => { if (link.host && S.plan === P && Math.hypot(ball.x - A[P.i].x, ball.z - A[P.i].z) < 1.25) play(P.i, P.kind, P.n, null); }); } } }
    for (let i = 0; i < 4; i++) {
      const a = A[i]; a.out = !npc(i); if (a.out) { a.show(false); continue; }
      if (S.phase === 'between' || S.phase === 'serve') { const h = home(i); a.goTo(h.x, h.z, 2.4); }
      a.stance = S.phase === 'rally' ? 0.85 : 0.45; a.face = S.phase === 'rally' ? [ball.x, Math.abs(ball.z - a.z) < 0.4 ? -sd(i) * 3 : ball.z] : [0, -sd(i) * 6]; if (P?.i === i && P.kind !== 'bump') a.face = [clamp(a.x * 0.5, -2, 2), -sd(i) * 4];
      a.update(dt, t, shadow);
    }
    if (S.me >= 0) {
      const p = pos(S.me); player.state.face = f.yaw(clamp(ball.x * 0.5, -2, 2) - p.x, -sd(S.me) * 5 - p.z);
      const w = S.swing; if (w) { const d = f.dir(w.slide[0] * dt, w.slide[1] * dt); w.t -= dt; w.wait -= dt; player.pos.x += d[0]; player.pos.z += d[1];
        if (w.wait <= 0 && !w.on) { w.on = true; player.act(w.kind, () => { const q = pos(S.me); if (S.swing === w && S.phase === 'rally' && S.last !== S.me && Math.hypot(ball.x - q.x, ball.z - q.z) < 1.6) { const a = input.aim(f); if (w.now || input.hard()) a.now = true; play(S.me, w.kind, w.n, a, w.miss); } S.swing = null; }, w.from); } }
      const h = home(S.me); if (S.phase === 'serve' && server() === S.me && !S.toss && Math.hypot(p.x - h.x, p.z - h.z) > 0.6) { const [x, z] = f.world(h.x, h.z), k = Math.min(1, dt * 5); player.pos.x += (x - player.pos.x) * k; player.pos.z += (z - player.pos.z) * k; }
      const me = mine(); hud.score({ a: 'Your team', b: 'Visitors', score: `${S.pts[me]} – ${S.pts[1 - me]}`, sub: _t('First to {n}', { n: WIN }) });
    }
    ball.draw(f, dt);
  }
  return {
    f, S, A, ball, update, press, kind: 'volleyball', places: z => (z > 0 ? [2, 3, 0, 1] : [0, 1, 2, 3]),
    get hint() { return S.phase === 'serve' && server() === S.me ? 'Serve' : S.side === mine() ? (S.touches === 1 ? 'Set' : 'Attack') : 'Pass'; },
    inside: (x, z, m = 0) => Math.abs(x) < 6.4 + m && Math.abs(z) < 11.8 + m,
    join(i) { S.me = i; const st = player.state; st.stance = 0.7; st.pace = 1.45; if (link.host) { S.pts = [0, 0]; S.serving = mine(); S.turn = [i & 1, i & 1]; begin('between', 0.7); ball.live = false; S.last = S.side = -1; state(); } const h = home(S.me), [x, w] = f.world(h.x, h.z); player.pos.x = x; player.pos.z = w; player.look(f.yaw(0, -sd(S.me)), -0.06); },
    leave() { const i = S.me; S.me = -1; S.swing = null; ring.off(); if (i >= 0) this.changed(i); if (!link.busy) { S.pts = [0, 0]; begin('between', 1); ball.live = false; S.last = S.side = -1; } },
    changed(i) { if (npc(i) && A[i].out) { A[i].out = false; A[i].place(f, home(i).x, sd(i) * 9.5); if (S.plan?.i === i) spread(); } if (link.host && link.busy) state(); }, // a student steps in for who has left; the others play on
    dress(i, p) { p.stance = 0.7; },
    remote(d, i, host, age) {
      const mirror = () => { S.last = d.l | 0; S.side = d.d | 0; S.touches = d.n | 0; S.hard = !!d.h; S.phase = 'rally'; S.swing = null; S.late = 0; S.plan = null; ring.off(); const g = d.g; if (Array.isArray(g) && g.length === 10 && g.every(Number.isFinite) && g[0] >= 0 && g[0] < 4) { S.plan = { i: g[0] | 0, kind: KINDS[g[1]] || 'bump', n: g[2] | 0, t: g[3] - age, x: g[4], y: g[5], z: g[6], px: g[7], pz: g[8], late: !!g[9], go: false }; spread(); } };
      if (d.k === 'hit' && link.ball(d.b) && (d.i === i || (host && d.i >= 0 && d.i < 4 && npc(d.i)))) { const n = ball.set(d.b, age); mirror(); audio.call('volley', here()); if (ACTS[d.a]) { if (npc(d.i)) { if (!A[d.i].act) A[d.i].play(d.a, ACTS[d.a].hit); } else link.play(d.i, d.a, ACTS[d.a].hit); } if (n && link.host) landed(); }
      else if (d.k === 'toss' && (d.i === i || host) && d.i >= 0 && d.i < 4) { if (npc(d.i)) A[d.i].play('serve'); else link.play(d.i, 'serve', 0); }
      else if (d.k === 'st' && host && Array.isArray(d.q) && Array.isArray(d.u)) {
        const p = PHASES[d.p | 0]; S.serving = d.s ? 1 : 0; S.turn = [d.u[0] & 1, d.u[1] & 1]; S.pts = [d.q[0] | 0, d.q[1] | 0]; if (Array.isArray(d.w)) return called(d.w[0] ? 1 : 0, !!d.w[1], d.w[2] ? 1 : 0, !!d.w[3]);
        if (p === S.phase || (p === 'rally' && S.phase === 'over')) return; if (p === 'between') { begin('between', 0.9); ball.live = false; S.last = S.side = -1; S.touches = 0; } else if (p === 'serve') { begin('serve', 9); S.toss = false; } else if (p === 'over') begin('over', 1.8); else if (link.ball(d.b)) { ball.set(d.b, age); mirror(); }
      }
    },
    show(on) { for (const a of A) a.show(on); if (!on) { ball.hide(); ring.off(); } },
  };
}
