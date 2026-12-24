// tennis.js: a game of singles. Two players, a server, real lines and real scoring. Students play it among themselves;
// step onto a court and you take the place of one of them, and somebody else can take the other.
//
// Hitting: a press looks at where the ball will be in the next half second and starts the stroke so that racket and ball
// meet; how close you stood to the right spot (the yellow ring) decides how clean it is. The keys you hold aim it.
//
// With others (`link`, index.js): everybody plays their own strokes and tells the rest where the ball went; the first one on
// the court (link.host) plays the students, calls the balls and keeps the score. Who only watches follows along.
import { _t } from '../lang.js';
import { Ball, tennisBall, racket, Athlete, over, clamp, rand, marker } from './play.js';
import { ACTS } from '../rig.js';

const NET = 0.95, HL = 11.885, HW = 4.115, BOX = 6.4, CALL = ['0', '15', '30', '40'], PHASES = ['between', 'serve', 'rally', 'over'];

export function tennisGame({ scene, group, crowd, audio, f, looks, fine, player, input, hud, link }) {
  const ball = new Ball(scene, { r: 0.033, look: tennisBall(), bounce: 0.74, grip: 0.76, roll: 1.4, show: 1.7 }), ring = marker(scene);
  const A = looks.map((l, i) => { const a = new Athlete(group, crowd, l, { fine, name: ['Sam', 'Noor'][i] }); a.place(f, 0, i ? 12.4 : -12.4); a.char.hold('R', racket(i ? '#2f6fc0' : '#d8452f')); a.carry = true; return a; });
  const S = { phase: 'between', t: 1, server: 0, pts: [0, 0], games: [0, 0], fault: 0, last: 0, bounces: 0, me: -1, rally: 0, serveIn: false, plan: null, swing: null, msg: '', late: 0, told: 0 };
  const side = i => (i ? 1 : -1), here = () => f.world(ball.x, ball.z);
  const pos = i => { if (i === S.me) { const [x, z] = f.local(player.pos.x, player.pos.z); return { x, z }; } return link.at(i) || A[i]; };
  const right = i => -side(i);                      // which way +x lies for a player's racket hand (the frame is mirrored)
  const court = () => ((S.pts[0] + S.pts[1]) % 2 ? -1 : 1); // deuce side first
  const spot = i => ({ x: right(i) * court() * (i === S.server ? 1 : 3), z: side(i) * (i === S.server ? 12.1 : 12.6) });
  const human = i => i === S.me, npc = i => i !== S.me && !link.peer(i), mine = i => human(i) || (npc(i) && link.host); // mine: I play for this one
  const say = m => { S.msg = m; if (S.me >= 0) hud.say(m); };

  function begin(phase, t = 0) { S.phase = phase; S.t = t; S.swing = null; S.plan = null; S.late = 0; ring.off(); }
  function ready(t = 1.5) { // both walk to their places for the next point
    begin('between', t); ball.live = false; ball.on = true; S.bounces = 0; S.rally = 0;
    for (const i of [0, 1]) if (npc(i)) { const p = spot(i); A[i].goTo(p.x, p.z, 2.6); A[i].stance = 0.35; }
  }
  const state = why => { S.told = 2; link.tell('st', { p: PHASES.indexOf(S.phase), t: +S.t.toFixed(2), s: S.server, f: S.fault, q: [...S.pts, ...S.games], w: why, ...(S.phase === 'rally' ? { b: ball.state, l: S.last, n: S.bounces } : {}) }); };
  const REASON = ['', 'Double fault', 'Out', 'In the net', 'Not reached', 'Fault. Second serve'];
  function point(w, why) { // only the host calls it
    if (S.phase === 'over') return; const l = 1 - w, g = S.games[w];
    S.fault = 0; S.pts[w]++; if (S.pts[w] >= 4 && S.pts[w] - S.pts[l] >= 2) { S.games[w]++; S.pts = [0, 0]; S.server = 1 - S.server; }
    called(w, why, S.games[w] > g); state([w, Math.max(0, REASON.indexOf(why)), S.games[w] > g ? 1 : 0]);
  }
  function called(w, why, game) {
    if (game) { if (S.me >= 0) audio.call('ding'); audio.call('cheer', f.world(0, 0), 0.7); if (npc(w)) A[w].play('cheer'); say(_t('Game {name}!', { name: human(w) ? _t('you') : name(w) })); } else say(why === 'Not reached' || !why ? (human(w) ? 'Your point' : human(1 - w) ? 'Not reached' : 'Winner') : why);
    begin('over', 1.9);
  }
  const name = i => (human(i) ? _t('You') : link.name(i) || A[i].name);
  function score() {
    const [a, b] = S.pts, me = Math.max(0, S.me), o = 1 - me; let t; const p = S.pts[me], q = S.pts[o];
    if (a >= 3 && b >= 3) t = a === b ? 'Deuce' : _t('Advantage {name}', { name: human(a > b ? 0 : 1) ? _t('you') : name(a > b ? 0 : 1) }); else t = `${CALL[Math.min(3, p)]} – ${CALL[Math.min(3, q)]}`;
    return { a: name(me), b: name(o), score: t, sub: _t('Games {score}', { score: `${S.games[me]} – ${S.games[o]}` }) };
  }

  // the ball leaves the racket of player i
  function strike(i, v, serve = false, act = '') { ball.go(v); struck(i, serve); link.tell('hit', { b: ball.state, i, a: act, v: serve ? 1 : 0 }); }
  function struck(i, serve) { S.last = i; S.bounces = 0; S.serveIn = serve; S.rally++; S.phase = 'rally'; S.swing = null; S.late = 0; audio.call('racket', here()); if (npc(1 - i)) think(1 - i); else S.plan = null; aimRing(); }
  // an opponent works out where to meet it
  function think(i) {
    const a = A[i], p = ball.path(2.8); let best = null;
    for (const [t, x, y, z, n] of p) { if (n !== 1 || z * side(i) < 0.5 || t < 0.3) continue; for (const s of [1, -1]) { const px = x - right(i) * s * (s > 0 ? 0.85 : 0.75), pz = z + side(i) * 0.35, need = a.dist(px, pz) / 5.6 + 0.12, c = Math.abs(y - 0.95) * 1.2 + t * 0.25 + Math.max(0, need - t) * 14 + (s < 0 ? 0.12 : 0); if (!best || c < best.c) best = { c, t, x, y, z, px, pz, s, late: need > t + 0.05 }; } }
    // let a ball go that is clearly out
    const l = ball.lands(); if (Math.abs(l.x) > HW + 0.35 || Math.abs(l.z) > HL + 0.45) { S.plan = null; a.goTo(a.x, a.z, 2); return; }
    S.plan = best && { ...best, i }; if (best) a.goTo(best.px, best.pz, 5.8);
  }
  function npcShot(i) { // choose a target, sometimes miss it
    const o = pos(1 - i), easy = !npc(1 - i), err = Math.random() < (easy ? 0.09 : 0.08) + S.rally * 0.012, tx = clamp((Math.random() < 0.62 ? -Math.sign(o.x || rand(-1, 1)) : Math.sign(o.x || 1)) * rand(0.6, easy ? 2.7 : 3.3), -3.5, 3.5), b = { x: tx, y: 0.03, z: -side(i) * rand(easy ? 6.2 : 7.2, 10.2) };
    if (err) { if (Math.random() < 0.45) { const v = over(ball, b, 17, 0.2, 0.05); v.vy *= 0.75; return v; } if (Math.random() < 0.5) b.x = Math.sign(tx) * rand(4.4, 5.4); else b.z = -side(i) * rand(12.3, 13.4); }
    return over(ball, b, (easy ? 14.5 : 18) + rand(-1.5, 2), NET, rand(0.35, 1.0));
  }
  function serveBall(i, aim = null, hard = false) {
    const p = pos(i), from = { x: p.x + right(i) * 0.25, y: 2.72, z: p.z - side(i) * 0.35 }, cx = -right(i) * court(); ball.put(from.x, from.y, from.z);
    const b = { x: cx * clamp(aim === null ? rand(0.7, 3.4) : 2.05 + aim * cx * 1.6, 0.4, 3.9), y: 0.03, z: -side(i) * rand(4.4, 5.9) }, bad = Math.random() < (aim === null ? 0.12 : hard ? 0.26 : 0.05); if (bad) b.z = -side(i) * rand(6.9, 8);
    strike(i, over(from, b, (hard ? 27 : aim === null ? 20 : 19) - S.fault * 4, NET, 0.08), true, 'serve');
  }

  // where you should stand for the ball that is coming
  function aimRing() {
    if (S.me < 0 || S.last === S.me || !ball.live) { ring.off(); S.want = null; return; }
    let best = null; for (const [t, x, y, z, n] of ball.path(2.8)) if (n === 1 && z * side(S.me) > 0.5) { const c = Math.abs(y - 0.95) + t * 0.12; if (!best || c < best.c) best = { c, t, x, y, z }; }
    const l = ball.lands(); S.want = best && Math.abs(l.x) < HW + 0.4 && Math.abs(l.z) < HL + 0.5 ? { x: best.x, z: best.z + side(S.me) * 0.35, t: best.t } : null; if (!S.want) ring.off();
  }

  function press() { // you swing
    if (S.me < 0) return;
    if (S.phase === 'serve' && S.server === S.me) { if (!S.toss) { S.toss = true; link.tell('toss', { i: S.me }); player.act('serve', () => { S.toss = false; if (S.phase !== 'serve' || S.server !== S.me) return; const [ax] = input.aim(f); serveBall(S.me, ax, input.hard()); }); } return; }
    if (player.state.act) return;
    if (S.phase !== 'rally' || S.last === S.me || !ball.live) return player.act(Math.random() < 0.5 ? 'forehand' : 'backhand');
    const p = pos(S.me); let best = null;
    for (const [t, x, y, z, n] of ball.path(0.62)) { if (t < 0.05 || n > 1 || (n < 1 && S.serveIn) || y > 2.85 || y < 0.12) continue; const d = Math.hypot(x - p.x, z - p.z), c = d + Math.abs(y - 1) * 0.25 + t * 0.25; if (d < 2.15 && (!best || c < best.c)) best = { c, t, x, y, z, d }; }
    if (!best) return player.act((ball.x - p.x) * right(S.me) > 0 ? 'forehand' : 'backhand');
    const hand = (best.x - p.x) * right(S.me) > -0.1 ? 1 : -1, name = best.y > 2.05 ? 'smash' : hand > 0 ? 'forehand' : 'backhand', T = ACTS[name].time * ACTS[name].hit;
    const slide = [best.x - right(S.me) * hand * 0.8 - p.x, best.z + side(S.me) * 0.35 - p.z], l = Math.hypot(...slide), k = Math.min(1, 1.1 / (l || 1)); // the last step to the ball is made for you
    S.swing = { t: best.t, wait: Math.max(0, best.t - T), name, from: Math.max(0, 1 - best.t / T) * ACTS[name].hit, slide: [slide[0] * k / best.t, slide[1] * k / best.t], miss: Math.max(0, l - 0.45), high: best.y > 2.05 };
  }
  function myShot() {
    const [ax, az] = input.aim(f), m = S.swing.miss, hard = input.hard() || S.swing.high, fz = -side(S.me), depth = az * fz > 0.4 ? 10.3 : az * fz < -0.4 ? 3.6 : 8.6, w = 0.25 + m * 1.1 + (hard ? 0.35 : 0);
    const b = { x: ax * 3.1 + rand(-1, 1) * w, y: 0.03, z: fz * (depth + rand(-1, 1) * w * 1.1) };
    strike(S.me, over(ball, b, hard ? 23 : depth < 5 ? 10 : 16.5, NET, hard ? 0.12 : 0.4), false, S.lastAct);
    hud.pulse(input.hard() && m < 0.9 ? 'Hard hit' : m < 0.25 ? 'Clean hit' : m < 0.9 ? '' : 'Stretching');
  }

  function update(dt, t, shadow) {
    S.t -= dt; S.told -= dt; if (link.host && S.told < 0) state();
    if (S.phase === 'between' && S.t <= 0 && link.host) {
      const ok = [0, 1].every(i => !npc(i) || A[i].dist(spot(i).x, spot(i).z) < 0.5) || S.t < -5;
      if (ok) { begin('serve', npc(S.server) ? rand(0.5, 1.1) : 0); S.toss = false; state(); }
    }
    ball.on = S.phase !== 'between' || S.fault > 0 && S.t > 0.6;
    if (S.phase === 'serve') { // the ball in the server's hand, then in the air
      const i = S.server, p = pos(i), act = human(i) ? player.state.act : npc(i) ? A[i].act : link.act(i), u = act?.name === 'serve' ? act.u : 0, up = u > 0.24 ? Math.sin(clamp((u - 0.24) / 0.5, 0, 1) * Math.PI * 0.62) : 0;
      ball.live = false; ball.x = p.x - right(i) * (0.24 - 0.44 * clamp((u - 0.24) / 0.42, 0, 1)); ball.y = 1.05 + (u > 0 ? 0.8 * clamp(u / 0.24, 0, 1) : 0) + up * 1.25; ball.z = p.z - side(i) * 0.34;
      if (npc(i) && link.host && S.t <= 0 && !A[i].act) link.tell('toss', { i }); if (npc(i) && link.host && S.t <= 0 && !A[i].act) A[i].play('serve', 0, () => { if (S.phase === 'serve' && mine(i)) serveBall(i); });
      if (npc(1 - i)) A[1 - i].stance = 1;
    }
    if (S.phase === 'rally' || S.phase === 'over') {
      const z0 = ball.z, y0 = ball.y, hit = ball.step(dt);
      if (z0 * ball.z < 0 && Math.abs(ball.x) < 6.4 && Math.min(y0, ball.y) < NET && ball.live) { ball.z = Math.sign(z0) * 0.06; ball.vz *= -0.12; ball.vx *= 0.3; ball.vy *= 0.3; audio.call('net', here()); }
      if (Math.abs(ball.x) > 8.5 || Math.abs(ball.z) > 18.2) { ball.vx *= -0.2; ball.vz *= -0.2; ball.x = clamp(ball.x, -8.5, 8.5); ball.z = clamp(ball.z, -18.2, 18.2); }
      if (hit) { audio.call('bounce', here()); if (S.phase === 'rally') bounced(); }
      if (S.late > 0 && (S.late -= dt) <= 0 && S.phase === 'rally') point(S.last, 'Not reached');
    }
    if (S.phase === 'over' && S.t <= 0 && link.host) { ready(); state(); }
    // the students
    for (const i of [0, 1]) {
      const a = A[i]; a.out = !npc(i); if (a.out) { a.show(false); a.body.on = false; continue; }
      a.face = [ball.x * 0.5, S.phase === 'rally' ? Math.min(Math.abs(ball.z), 6) * -side(i) : -side(i) * 6];
      const pl = S.plan?.i === i ? S.plan : null;
      if (pl && S.phase === 'rally') { pl.t -= dt; const n = pl.s > 0 ? 'forehand' : 'backhand', T = ACTS[n].time * ACTS[n].hit; a.stance = 0.8; if (!pl.late && !pl.go && pl.t <= T) { pl.go = true; a.play(n, (1 - pl.t / T) * ACTS[n].hit, () => { if (link.host && S.phase === 'rally' && S.last !== i && Math.hypot(ball.x - a.x, ball.z - a.z) < 1.9) { S.plan = null; strike(i, npcShot(i), false, n); a.goTo(rand(-0.6, 0.6), side(i) * 12.3, 4.2); } }); } }
      a.update(dt, t, shadow);
    }
    // you
    if (S.me >= 0) {
      player.state.face = f.yaw(ball.x * 0.4 - pos(S.me).x, -side(S.me) * 7 - pos(S.me).z);
      if (S.swing) {
        const w = S.swing, d = f.dir(w.slide[0] * dt, w.slide[1] * dt); w.t -= dt; w.wait -= dt; player.pos.x += d[0]; player.pos.z += d[1];
        if (w.wait <= 0 && !w.on) { w.on = true; S.lastAct = w.name; player.act(w.name, () => { if (S.swing === w && S.phase === 'rally' && S.last !== S.me && Math.hypot(ball.x - pos(S.me).x, ball.z - pos(S.me).z) < 2.2) myShot(); S.swing = null; }, w.from); }
      }
      if (S.want && S.phase === 'rally' && S.last !== S.me) { S.want.t -= dt; ring.at(f, S.want.x, S.want.z, S.want.t); if (S.want.t < -0.2) { S.want = null; ring.off(); } }
      const p = pos(S.me), sp = spot(S.me); if (S.phase === 'serve' && S.server === S.me && !S.toss && Math.hypot(p.x - sp.x, p.z - sp.z) > 0.4) { const [x, z] = f.world(sp.x, sp.z); player.pos.x += (x - player.pos.x) * Math.min(1, dt * 5); player.pos.z += (z - player.pos.z) * Math.min(1, dt * 5); }
      hud.score(score());
    }
    ball.draw(f, dt);
  }
  // the ball touches the ground: the host calls it. Somebody far away may have hit it already: then the news is still on its way
  function bounced() {
    const to = 1 - S.last, over = ball.z * side(to) > 0; S.bounces++; if (!link.host) return;
    if (S.bounces === 1) {
      const cx = -right(S.last) * court(), inBox = over && Math.abs(ball.z) < BOX + 0.05 && ball.x * cx > -0.05 && Math.abs(ball.x) < HW + 0.05, good = S.serveIn ? inBox : over && Math.abs(ball.x) < HW + 0.05 && Math.abs(ball.z) < HL + 0.05;
      if (!good) { if (S.serveIn && !S.fault) { S.fault = 1; say('Fault. Second serve'); begin('between', 1.3); state([to, 5, 0]); } else point(to, S.serveIn ? 'Double fault' : over ? 'Out' : 'In the net'); }
    } else if (S.bounces === 2) { if (link.peer(to)) S.late = 0.45; else point(S.last, 'Not reached'); }
  }
  ready(); S.t = 0; A.forEach((a, i) => { const p = spot(i); a.place(f, p.x, p.z); });
  return {
    f, S, A, ball, update, press, kind: 'tennis', places: z => (z > 0 ? [1, 0] : [0, 1]),
    get hint() { return S.phase === 'serve' && S.server === S.me ? 'Serve' : 'Hit'; },
    inside: (x, z, m = 0) => Math.abs(x) < 8.3 + m && Math.abs(z) < 18 + m,
    join(i) { S.me = i; S.pts = [0, 0]; S.games = [0, 0]; S.server = link.host ? i : 1 - i; S.fault = 0; player.character.hold('R', racket('#e2dd2c')); player.state.carry = true; player.state.stance = 0.75; player.state.pace = 1.35; const p = spot(S.me), [x, w] = f.world(p.x, p.z); player.pos.x = x; player.pos.z = w; ready(0.6); player.look(f.yaw(0, -side(S.me)), -0.2); if (link.host) state(); },
    leave() { S.me = -1; player.character.hold('R', null); ring.off(); S.pts = [0, 0]; S.games = [0, 0]; for (const a of A) a.out = false; A.forEach((a, i) => { if (npc(i)) { const p = spot(i); a.place(f, p.x, p.z); } }); ready(); },
    // somebody takes a place, or leaves it: start again
    changed(i) { S.pts = [0, 0]; S.games = [0, 0]; S.fault = 0; if (S.me >= 0 && i !== S.me) say(_t(link.peer(i) ? '{name} is playing' : '{name} steps in', { name: name(i) })); if (link.host) { S.server = S.me >= 0 ? S.me : 0; ready(); state(); } },
    dress(i, p) { p.stance = 0.75; if (!p.tool) { p.tool = () => racket(i ? '#58b04a' : '#e2dd2c'); p.char?.hold('R', p.tool()); } },
    remote(d, i, host, age) { // what the others tell: i is the place of the one who says it
      if (d.k === 'hit' && link.ball(d.b) && (d.i === i || (host && d.i >= 0 && d.i < 2 && npc(d.i)))) { const j = d.i | 0; if (typeof d.a === 'string' && ACTS[d.a]) { if (npc(j)) { if (!A[j].act) A[j].play(d.a, ACTS[d.a].hit); A[j].goTo(0, side(j) * 12.3, 4.2); } else link.play(j, d.a, ACTS[d.a].hit); } const n = ball.set(d.b, age); struck(j, !!d.v); for (let k = 0; k < n; k++) bounced(); }
      else if (d.k === 'toss' && (d.i === i || host)) { if (!npc(d.i)) link.play(d.i, 'serve', 0); else A[d.i ? 1 : 0].play('serve'); }
      else if (d.k === 'st' && host && Array.isArray(d.q)) {
        const p = PHASES[d.p | 0]; [S.pts, S.games] = [[d.q[0] | 0, d.q[1] | 0], [d.q[2] | 0, d.q[3] | 0]]; S.server = d.s ? 1 : 0; S.fault = d.f ? 1 : 0;
        if (Array.isArray(d.w) && d.w[1] === 5) { say('Fault. Second serve'); begin('between', 1.3); } else if (Array.isArray(d.w)) called(d.w[0] ? 1 : 0, REASON[d.w[1] | 0], !!d.w[2]);
        else if (p !== S.phase && !(p === 'rally' && S.phase === 'over')) { if (p === 'between') ready(+d.t || 1); else if (p === 'serve') { begin('serve', 9); S.toss = false; } else if (p === 'over') begin('over', 1.9); else if (link.ball(d.b)) { ball.set(d.b, age); S.phase = p; S.last = d.l ? 1 : 0; S.bounces = d.n | 0; aimRing(); } }
      }
    },
    show(on) { for (const a of A) a.show(on); if (!on) { ball.hide(); ring.off(); } },
  };
}
