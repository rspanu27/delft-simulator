// football.js: a small-sided match (keeper and two or three outfield players a side) and a loose ball to kick about with.
//
// The match: whoever is on the ball dribbles, passes when pressed and shoots near goal; the nearest opponent presses,
// the rest find space or cover; keepers follow the ball, dive and throw it out. Goals, throw-ins, kick-offs. Join and
// you replace one outfield player: walk into the ball to dribble, press to pass or shoot where you steer.
//
// With others (`link`, index.js): the first one on the field (link.host) plays the match for everybody: a few times a second it
// tells where the students and the ball are. Your own feet are yours: you say when you have the ball and where you kick it.
import { Ball, football, Athlete, clamp, rand, G } from './play.js';
import { clock } from '../world.js';

const roll = 2.3, ground = (d, end = 4.5) => Math.min(19, Math.sqrt(end * end + 2 * roll * d));

const PHASES = ['kickoff', 'play', 'restart', 'goal'];
export function footballGame({ scene, group, crowd, audio, f, looks, fine, player, input, hud, link }) {
  const N = looks.length, HW = f.hw, HL = f.hl, GW = f.goal / 2, GH = f.gh, ball = new Ball(scene, { r: 0.11, look: football(), bounce: 0.55, grip: 0.78, roll, show: 1.15 });
  const team = i => i % 2, role = i => i >> 1, att = i => (team(i) ? -1 : 1), out = N / 2 - 1; // team 0 plays toward +z
  const A = looks.map((l, i) => new Athlete(group, crowd, l, { fine })), cool = new Float32Array(N), all = [...A.keys()];
  const S = { phase: 'kickoff', t: 1, owner: -1, last: 0, score: [0, 0], me: -1, think: 0, taker: -1, hold: -1, rolled: -1, ask: 0, asker: -1, told: 0, claim: 0 };
  const npc = i => i !== S.me && !link.peer(i);
  const spot = () => f.world(ball.x, ball.z);
  const pos = i => { if (i !== S.me) return link.at(i) || A[i]; const [x, z] = f.local(player.pos.x, player.pos.z), v = player.body, c = [v.vx * f.X[0] + v.vz * f.X[1], v.vx * f.Z[0] + v.vz * f.Z[1]]; return { x, z, vx: c[0], vz: c[1] }; };
  const gap = (i, x = ball.x, z = ball.z) => { const p = pos(i); return Math.hypot(p.x - x, p.z - z); };
  const facing = i => { const y = i === S.me ? player.yaw : link.at(i)?.yaw ?? A[i].yaw, wx = -Math.sin(y), wz = -Math.cos(y); return [wx * f.X[0] + wz * f.X[1], wx * f.Z[0] + wz * f.Z[1]]; };
  const mates = i => all.filter(j => j !== i && team(j) === team(i)), foes = i => all.filter(j => team(j) !== team(i));
  const slot = i => { const r = role(i); return r === 0 ? [0, -HL + 1] : out === 3 ? [[0, -9], [-9, -4], [9, -4]][r - 1] : [[-6, -7], [6, -5]][r - 1]; };
  const line = i => { const [x, z] = slot(i); return { x: x * att(i), z: z * att(i) }; };

  function kickoff(t) { S.phase = 'kickoff'; S.t = 1.2; S.owner = S.hold = -1; ball.put(0, ball.r, 0).live = false; S.taker = all.filter(i => team(i) === t && role(i) > 0 && npc(i)).sort((a, b) => gap(a, 0, 0) - gap(b, 0, 0))[0] ?? -1; }
  function launch(i, v) { ball.go(v); if (ball.y <= ball.r) ball.y = ball.r + 0.001; S.owner = S.hold = -1; S.last = i; S.rolled = -1; S.claim = 0; cool[i] = 0.55; audio.call('kick', spot()); link.tell('kick', { i, b: ball.state }); }
  const to = (x, z, speed, vy = 0) => { const dx = x - ball.x, dz = z - ball.z, d = Math.hypot(dx, dz) || 1; return { vx: dx / d * speed, vz: dz / d * speed, vy }; };
  function kick(i, v) { if (A[i].act) return; A[i].play('kick', 0.1, () => { if (gap(i) < 1.35 && (S.owner === i || S.owner < 0)) launch(i, v()); }); }
  function passTo(i, j) { const p = pos(j), d = gap(j), T = d / 11, x = clamp(p.x + p.vx * T * 0.8, -HW + 1, HW - 1), z = clamp(p.z + p.vz * T * 0.8, -HL + 1, HL - 1), e = d * 0.035; return to(x + rand(-e, e), z + rand(-e, e), ground(d), d > 17 ? 3 : 0); }
  function shoot(i, hard = 1) { const g = att(i) * HL, d = Math.hypot(ball.x, g - ball.z), e = d * 0.045 * (npc(i) ? 1 : 0.6), x = clamp((Math.random() < 0.5 ? -1 : 1) * (GW - 0.45), -GW, GW) + rand(-e, e); return to(x, g, 17 * hard + rand(0, 3), clamp(G * d / 40 + rand(-0.6, 1.4), 0, 5)); }
  function best(i) { // the mate in the best place for a pass
    const me = pos(i); let b = null; for (const j of mates(i)) { if (role(j) === 0) continue; const p = pos(j), d = Math.hypot(p.x - me.x, p.z - me.z); if (d < 4 || d > 26) continue; let free = 9, lane = 9; for (const o of foes(i)) { const q = pos(o); free = Math.min(free, Math.hypot(q.x - p.x, q.z - p.z)); const t = clamp(((q.x - me.x) * (p.x - me.x) + (q.z - me.z) * (p.z - me.z)) / (d * d), 0, 1); lane = Math.min(lane, Math.hypot(me.x + (p.x - me.x) * t - q.x, me.z + (p.z - me.z) * t - q.z)); } const c = (p.z - me.z) * att(i) * 0.12 + Math.min(free, 5) * 0.5 + Math.min(lane, 2.5) * 1.1 + (npc(j) ? 0 : 0.8) + rand(0, 0.8); if (lane > 0.8 && (!b || c > b.c)) b = { c, j }; }
    return b?.j ?? -1;
  }

  function goal(t) {
    S.score[t]++; scored(t); snap();
  }
  function scored(t) {
    S.phase = 'goal'; S.t = 3; S.owner = -1; for (const i of all) if (npc(i) && team(i) === t && Math.random() < 0.8) A[i].play('cheer'); audio.call('whistle', spot()); audio.call('cheer', spot());
    if (S.me >= 0) hud.say(team(S.me) === t ? (S.last === S.me ? 'You score!' : 'Goal for your team!') : 'Goal against'); S.next = 1 - t;
  }
  function restart(x, z, t) { S.phase = 'restart'; S.t = 0.6; S.owner = S.hold = -1; ball.put(x, ball.r, z).live = false; S.taker = all.filter(i => team(i) === t && npc(i) && (Math.abs(z) < HL - 3 ? role(i) > 0 : true)).sort((a, b) => gap(a) - gap(b))[0] ?? -1; } // -1: they are all players, whoever gets there first takes it
  // what the host tells the others, a few times a second
  const snap = () => { S.told = 0.24; link.tell('f', { p: PHASES.indexOf(S.phase), o: S.owner, h: S.hold, l: S.last, q: S.score, b: ball.state, m: A.flatMap(a => [+a.x.toFixed(2), +a.z.toFixed(2)]), c: A.map(a => (a.act?.name === 'kick' ? 1 : a.act?.name === 'save' ? 2 : 0)).join('') }); };

  function bounds(z0) {
    const g = Math.sign(ball.z), over = Math.abs(ball.z) > HL;
    if (over && Math.abs(z0) <= HL) { // crossing the goal line
      const post = Math.abs(Math.abs(ball.x) - GW) < 0.15 && ball.y < GH + 0.1, bar = Math.abs(ball.y - GH) < 0.13 && Math.abs(ball.x) < GW;
      if (post || bar) { ball.z = g * (HL - 0.02); ball.vz *= -0.55; ball.vx += rand(-2, 2); audio.call('bounce', spot()); return; }
      if (Math.abs(ball.x) < GW && ball.y < GH) { if (link.host) goal(g > 0 ? 0 : 1); return; }
    }
    if (over && Math.abs(ball.x) < GW + 0.3 && ball.y < GH + 0.1) { if (Math.abs(ball.z) > HL + 1.15) { ball.z = g * (HL + 1.15); ball.vz *= -0.1; ball.vx *= 0.3; } return; } // in the net
    if (S.phase !== 'play' || !link.host) { if (Math.abs(ball.x) > HW + 4) ball.vx *= 0.8; return; }
    const t = 1 - team(S.last);
    if (Math.abs(ball.x) > HW + 0.3) restart(Math.sign(ball.x) * (HW - 0.1), clamp(ball.z, -HL + 2, HL - 2), t);
    else if (Math.abs(ball.z) > HL + 0.3) { const own = g > 0 ? 1 : 0; restart(...(t === own ? [rand(-3, 3), g * (HL - 5)] : [Math.sign(ball.x) * (HW - 0.4), g * (HL - 0.6)]), t); } // goal kick or corner
  }

  function lead(o, p) { // the ball at the feet of player o
    const [fx, fz] = facing(o), bx = p.x + fx * 0.52, bz = p.z + fz * 0.52; ball.vx = p.vx + (bx - ball.x) * 7; ball.vz = p.vz + (bz - ball.z) * 7; ball.live = true; ball.y = ball.r; ball.vy = 0;
  }
  function own(i) { S.owner = i; S.last = i; S.think = rand(0.25, 0.5); if (i === S.me) { S.claim = 0.6; link.tell('own', { i }); } }
  function follow(dt) { // not the host: only your own feet, and the ball at the feet of who has it
    S.claim = Math.max(0, S.claim - dt); if (S.hold >= 0) return; const o = S.owner, i = S.me;
    if (o >= 0) { const p = pos(o); if (o === i && gap(o) > 1.7) { S.owner = -1; return; } return lead(o, p); }
    if (i >= 0 && cool[i] <= 0 && ball.y <= 0.7 && gap(i) < 0.78 && Math.hypot(ball.vx, ball.vz) < 15) own(i);
  }
  function contact(dt) { // who has the ball
    if (S.hold >= 0) return;
    if (S.owner >= 0) {
      const o = S.owner, p = pos(o); if (gap(o) > (link.peer(o) ? 3 : 1.7)) { S.owner = -1; return; }
      for (const j of foes(o)) if (npc(j) && (cool[j] <= 0 && gap(j) < 0.85 && Math.random() < dt * (npc(o) ? 1.0 : 0.7))) { S.owner = -1; cool[o] = 0.9; S.last = j; const v = facing(j); ball.vx = v[0] * 3 + rand(-2, 2); ball.vz = v[1] * 3 + rand(-2, 2); ball.live = true; snap(); return; }
      return lead(o, p);
    }
    if (ball.y > 1.9) return; const v0 = Math.hypot(ball.vx, ball.vz); let b = null; for (const i of all) { if (cool[i] > 0 || link.peer(i)) continue; const d = gap(i); if (d < (role(i) === 0 ? (v0 > 13 ? 0.5 : 0.95) : 0.78) && (!b || d < b.d)) b = { i, d }; } if (!b) return;
    const i = b.i, v = Math.hypot(ball.vx, ball.vz);
    if (role(i) === 0 && npc(i)) { // the keeper: held, or only parried
      cool[i] = 0.5; if (v > 9 && Math.random() < 0.5 && S.rolled !== i) { S.rolled = i; ball.vz *= -0.3; ball.vx += rand(-5, 5); ball.vy = rand(1, 3); S.last = i; return; }
      S.hold = i; S.last = i; S.t = 1.1; ball.live = false; return;
    }
    if (ball.y > 0.7) { cool[i] = 0.3; ball.vx *= 0.35; ball.vz *= 0.35; ball.vy = Math.min(ball.vy, 0.5); S.last = i; return; }               // off the chest
    if (v > 15 && Math.random() < 0.5) { cool[i] = 0.3; ball.vx = ball.vx * 0.4 + rand(-3, 3); ball.vz *= -0.25; S.last = i; return; }               // too hard to control
    own(i);
  }

  function brain(dt) {
    S.think -= dt; const o = S.owner >= 0 ? S.owner : S.hold, press = [0, 1].map(t => { const l = all.filter(i => team(i) === t && npc(i) && (role(i) > 0 || Math.abs(ball.z + att(i) * HL) < 5)); const T = 0.35; return l.sort((a, b) => gap(a, ball.x + ball.vx * T, ball.z + ball.vz * T) - gap(b, ball.x + ball.vx * T, ball.z + ball.vz * T))[0]; });
    for (const i of all) {
      if (!npc(i)) continue; const a = A[i], at = att(i), r = role(i); a.stance = 0.3; a.face = null;
      if (S.phase === 'kickoff' || S.phase === 'goal') { if (S.phase === 'goal') { if (!a.act) a.goTo(a.x, a.z, 1); continue; } const h = i === S.taker ? { x: 0, z: -at * 0.6 } : line(i); a.goTo(h.x, h.z, 3.4); a.face = [0, 0]; continue; }
      if (S.phase === 'restart') { if (i === S.taker) { const l = Math.hypot(ball.x, ball.z) || 1; a.goTo(ball.x + ball.x / l * 0.6, ball.z + ball.z / l * 0.6, 4); a.face = [ball.x * 0.5, ball.z * 0.5]; continue; } }
      if (r === 0) { // keeper
        const own = -at * HL, comes = S.owner < 0 && S.hold < 0 && ball.vz * -at > 6, T = comes ? (own - ball.z) / ball.vz : 9, x = comes ? ball.x + ball.vx * T : ball.x * 0.3;
        if (S.hold === i) { a.goTo(a.x, a.z, 1); a.face = [0, 0]; continue; } if (press[team(i)] === i && !comes && S.owner < 0) { a.goTo(ball.x, ball.z, 5); continue; }
        a.goTo(clamp(x, -GW + 0.2, GW - 0.2), own + at * 0.8, comes ? 3.3 : 2.4); a.face = [ball.x, ball.z]; a.stance = 0.9; if (comes && T < 0.4 && Math.abs(x) < GW + 0.6 && !a.act) a.play('save'); continue;
      }
      if (i === S.owner) { // on the ball
        const g = at * HL, dg = Math.hypot(a.x, g - a.z); let np = 9, ox = 0; for (const j of foes(i)) { const p = pos(j), d = Math.hypot(p.x - a.x, p.z - a.z); if ((p.z - a.z) * at > -0.6 && d < np) { np = d; ox = p.x; } }
        a.goTo(clamp(a.x + (np < 4 ? Math.sign(a.x - ox || 1) * 3.2 : -a.x * 0.1), -HW + 1.5, HW - 1.5), a.z + at * (np < 1.6 ? 2.2 : 5), 5);
        if (S.think <= 0 && !a.act) { S.think = rand(0.2, 0.4); if (dg < 21 && Math.random() < (dg < 13 ? 0.9 : 0.6)) kick(i, () => shoot(i)); else { const j = S.ask > 0 && S.asker >= 0 && team(S.asker) === team(i) ? S.asker : best(i); if (j >= 0 && (S.ask > 0 || np < 2 || Math.random() < 0.12)) { S.ask = 0; kick(i, () => passTo(i, j)); } } } continue;
      }
      if (S.owner < 0 && S.hold < 0 && S.phase === 'play' && press[team(i)] === i) { const T = Math.min(0.8, gap(i) / 6); a.goTo(ball.x + ball.vx * T, ball.z + ball.vz * T, 5.6); continue; }
      const have = o >= 0 && team(o) === team(i); if (!have && S.owner >= 0 && press[team(i)] === i) { a.goTo(ball.x - Math.sign(ball.x) * 0.2, ball.z - at * 0.35, 4.9); continue; }
      const [sx] = slot(i), wide = sx * at, w = Math.sin(S.clock * 0.5 + i * 2) * 2; // find space, or cover the way to goal
      const z = have ? ball.z + at * (r === 1 && out > 2 ? -5 : 8 + w) : clamp(ball.z, -HL, HL) * 0.65 - at * (HL * 0.32 - (r === 1 ? 0 : 4)); a.goTo(clamp(have ? wide + w : wide * 0.6 + ball.x * 0.35, -HW + 1, HW - 1), clamp(z, -HL + 5, HL - 5), 4.2); a.face = [ball.x, ball.z];
    }
    if (S.hold >= 0) { const i = S.hold, a = A[i], [fx, fz] = facing(i); ball.put(a.x + fx * 0.32, 1.15, a.z + fz * 0.32); S.t -= dt; if (S.t < 0) { const j = mates(i).filter(k => role(k) > 0).sort((p, q) => Math.min(...foes(i).map(o => gap(o, pos(q).x, pos(q).z))) - Math.min(...foes(i).map(o => gap(o, pos(p).x, pos(p).z))))[0], p = pos(j), d = Math.max(4, gap(j)); const T = d / 12; launch(i, { vx: (p.x - ball.x) / T, vz: (p.z - ball.z) / T, vy: G * T / 2 - 1 / T }); cool[i] = 1; } }
  }

  function press() { // you: pass, shoot, tackle, or call for the ball
    if (S.me < 0) return; const i = S.me, d = gap(i);
    if (d < 1.6 && S.hold < 0 && !player.state.act) {
      player.act('kick', () => {
        if (gap(i) > 1.9) return; const [ax, az] = input.aim(f), l = Math.hypot(ax, az), [fx, fz] = l > 0.2 ? [ax / l, az / l] : facing(i), g = att(i) * HL, dg = Math.hypot(ball.x, g - ball.z), toGoal = (fx * -ball.x + fz * (g - ball.z)) / (dg || 1); if (S.phase === 'kickoff' || S.phase === 'restart') S.phase = 'play';
        if (dg < 24 && toGoal > 0.86 && (input.hard() || dg < 13)) return launch(i, shoot(i, input.hard() ? 1.3 : 1.05));
        let b = null; if (!input.hard()) for (const j of mates(i)) { const p = pos(j), e = Math.hypot(p.x - ball.x, p.z - ball.z), c = ((p.x - ball.x) * fx + (p.z - ball.z) * fz) / (e || 1); if (e > 2.5 && e < 30 && c > 0.8 && (!b || c - e * 0.008 > b.c)) b = { c: c - e * 0.008, j }; }
        launch(i, b ? passTo(i, b.j) : { vx: fx * (input.hard() ? 20 : 12), vz: fz * (input.hard() ? 20 : 12), vy: input.hard() ? 4 : 1.5 });
      }, 0.05); // long enough before the ball goes to tell a tap from a press
    } else if (S.owner >= 0 && team(S.owner) === team(i)) { S.ask = 1.2; S.asker = i; link.tell('ask', { i }); }
    else if (S.owner >= 0 && d < 2.1 && !player.state.act) player.act('kick', () => { if (!link.host) link.tell('tackle', { i }); else tackle(i); }, 0.15);
  }

  function tackle(i) { if (S.owner >= 0 && team(S.owner) !== team(i) && gap(i) < 2.1 + (link.peer(i) ? 0.8 : 0) && Math.random() < 0.7) { cool[S.owner] = 1; S.owner = i; S.last = i; snap(); } }
  function mirror(dt, t, shadow) { // somebody else runs the match: the students go where they are told
    follow(dt); const z0 = ball.z, y0 = ball.vy; if (S.hold < 0 && ball.step(dt) && y0 < -2) audio.call('bounce', spot()); bounds(z0);
    for (const i of all) { const a = A[i]; a.out = !npc(i); if (a.out) a.show(false); else { a.stance = role(i) ? 0.3 : 0.9; a.face = S.phase === 'play' && i !== S.owner ? [ball.x, ball.z] : null; if (S.hold === i) { const [fx, fz] = facing(i); ball.x = a.x + fx * 0.32; ball.y = 1.15; ball.z = a.z + fz * 0.32; ball.live = false; } a.update(dt, t, shadow); } }
  }
  function update(dt, t, shadow) {
    S.clock = t; S.ask = Math.max(0, S.ask - dt); for (const i of all) cool[i] = Math.max(0, cool[i] - dt);
    if (link.host) run(dt, t, shadow); else mirror(dt, t, shadow);
    if (S.me >= 0) { const m = team(S.me); hud.score({ a: m ? 'Orange (you)' : 'Blue (you)', b: m ? 'Blue' : 'Orange', score: `${S.score[m]} – ${S.score[1 - m]}`, sub: '' }); }
    ball.draw(f, dt);
  }
  function run(dt, t, shadow) {
    S.told -= dt; if (S.told < 0) snap(); if ((S.phase === 'kickoff' || S.phase === 'restart') && S.taker >= 0 && !npc(S.taker)) S.taker = all.find(i => npc(i) && team(i) === team(S.taker)) ?? -1;
    if ((S.phase === 'kickoff' || S.phase === 'restart') && S.taker < 0) S.phase = 'play';
    if (S.phase === 'kickoff' || S.phase === 'restart') { S.t -= dt; const k = S.taker; if (S.t < 0 && !A[k].act && (gap(k) < 0.95 || S.t < -7)) { const j = best(k), m = j >= 0 ? j : mates(k).find(q => role(q) > 0); A[k].play('kick', 0.1, () => { if (S.phase === 'kickoff' || S.phase === 'restart') { S.phase = 'play'; launch(k, passTo(k, m)); } }); } }
    if (S.phase === 'goal') { S.t -= dt; if (S.t < 0) kickoff(S.next); }
    brain(dt); if (S.phase === 'play') contact(dt);
    const z0 = ball.z, y0 = ball.vy; if (ball.step(dt) && y0 < -2) audio.call('bounce', spot()); bounds(z0);
    for (const i of all) { const a = A[i]; a.out = !npc(i); if (a.out) a.show(false); else a.update(dt, t, shadow); }
  }
  A.forEach((a, i) => { const h = line(i); a.place(f, h.x, h.z); }); kickoff(0);
  return {
    f, S, A, ball, update, press, kind: 'football', places: z => (z > 0 ? [3, 5, 7, 2, 4, 6] : [2, 4, 6, 3, 5, 7]).filter(i => i < N), get kit() { return S.me >= 0 ? looks[S.me] : null; },
    get hint() { return S.me >= 0 && gap(S.me) < 1.8 ? 'Kick' : S.owner >= 0 && team(S.owner) === team(S.me) ? 'Call' : 'Tackle'; },
    inside: (x, z, m = 0) => Math.abs(x) < HW + 5 + m && Math.abs(z) < HL + 5 + m,
    join(i) { S.me = i; if (link.host) S.score = [0, 0]; Object.assign(player.state, { pace: 1.12 }); const h = line(S.me), [x, w] = f.world(h.x, h.z); player.pos.x = x; player.pos.z = w; player.look(f.yaw(0, att(S.me)), -0.12); if (link.host) { kickoff(team(S.me)); snap(); } },
    leave() { const i = S.me; S.me = -1; if (!link.busy) S.score = [0, 0]; if (i >= 0) { const [x, z] = f.local(player.pos.x, player.pos.z); this.changed(i, x, z); } },
    changed(i, x = 0, z = 0) { if (i >= N) return; if (npc(i) && A[i].out) { A[i].out = false; A[i].place(f, clamp(x, -HW, HW) * 0.8, clamp(z, -HL + 3, HL - 3)); } if (S.owner === i) S.owner = -1; if (link.host && link.busy) snap(); },
    dress(i, p) { p.stance = 0.3; },
    remote(d, i, host, age) {
      if (d.k === 'kick' && link.ball(d.b) && (d.i === i || (host && d.i >= 0 && d.i < N && npc(d.i)))) { ball.set(d.b, age); S.owner = S.hold = -1; S.last = d.i; S.claim = 0; cool[d.i] = 0.55; if (S.phase !== 'goal') S.phase = 'play'; audio.call('kick', spot()); if (npc(d.i)) { if (!A[d.i].act) A[d.i].play('kick', 0.35); } else link.play(d.i, 'kick', 0.35); }
      else if (d.k === 'own' && d.i === i) { if (link.host) { if (S.owner < 0 && S.hold < 0 && S.phase === 'play' && gap(i) < 3.5) { S.owner = S.last = i; } snap(); } else if (S.owner < 0) S.owner = i; }
      else if (d.k === 'tackle' && d.i === i) { link.play(i, 'kick', 0.15); if (link.host) tackle(i); }
      else if (d.k === 'ask' && d.i === i) { S.ask = 1.2; S.asker = i; }
      else if (d.k === 'f' && host && Array.isArray(d.m) && d.m.length === N * 2 && d.m.every(Number.isFinite) && link.ball(d.b) && Array.isArray(d.q)) {
        const p = PHASES[d.p | 0] || 'play', me = S.me, mineNow = me >= 0 && S.owner === me && S.claim > 0, by = (d.q[0] | 0) > S.score[0] ? 0 : 1; S.score = [d.q[0] | 0, d.q[1] | 0]; S.last = d.l | 0;
        if (p === 'goal' && S.phase !== 'goal') scored(by); S.phase = p;
        if (!mineNow) { S.owner = clamp(d.o | 0, -1, N - 1); S.hold = clamp(d.h | 0, -1, N - 1); if (S.owner < 0) ball.set(d.b, age, p === 'play' || p === 'goal'); }
        for (const j of all) if (npc(j)) { const a = A[j], x = d.m[j * 2], z = d.m[j * 2 + 1], g = Math.hypot(a.x - x, a.z - z); a.at ||= [x, z]; const vx = clamp((x - a.at[0]) / 0.24, -6, 6), vz = clamp((z - a.at[1]) / 0.24, -6, 6); a.at = [x, z]; if (g > 6) a.place(f, x, z); else a.goTo(x + vx * 0.35, z + vz * 0.35, Math.max(2, Math.min(8, g / 0.3))); if (d.c?.[j] === '1' && !a.act) a.play('kick', 0.2); if (d.c?.[j] === '2' && !a.act) a.play('save'); }
      }
    },
    show(on) { for (const a of A) a.show(on); if (!on) ball.hide(); },
  };
}

// a ball lying about: walk into it, or kick it. Bounces off people, posts and fences; comes back when it is lost.
export function looseBall({ scene, crowd, audio, f, start, player, onGoal, net, id }) {
  const ball = new Ball(scene, { r: 0.11, look: football(), bounce: 0.58, grip: 0.8, roll, show: 1.15 }); ball.put(start[0], 0.11, start[1]); let lost = 0, cool = 0, scored = false;
  const here = () => { const [x, z] = f.local(player.pos.x, player.pos.z); return [ball.x - x, ball.z - z]; };
  function send(v, tell = true) { ball.go(v); ball.y = Math.max(ball.y, ball.r + 0.001); cool = 0.35; scored = false; audio.call('kick', f.world(ball.x, ball.z)); if (tell) say(); }
  let tellAt = 0; const say = () => net?.online && net.send({ t: 'ball', b: [...ball.state, +(clock.t % 1000).toFixed(3)] });
  return {
    ball, id, dist: () => Math.hypot(...here()),
    kick(hard) { player.act('kick', () => { if (Math.hypot(...here()) > 2) return; const y = player.yaw, wx = -Math.sin(y), wz = -Math.cos(y), s = hard ? 22 : 13; send({ vx: (wx * f.X[0] + wz * f.X[1]) * s, vz: (wx * f.Z[0] + wz * f.Z[1]) * s, vy: hard ? 5.5 : 2.6 }); }, 0.15); },
    remote(b, age) { ball.set(b, age); cool = 0.3; scored = false; lost = 0; if (Math.hypot(b[3], b[5]) > 9) audio.call('kick', f.world(ball.x, ball.z)); },
    update(dt) {
      cool -= dt; tellAt -= dt; const z0 = ball.z, y0 = ball.vy; if (ball.step(dt) && y0 < -2) audio.call('bounce', f.world(ball.x, ball.z));
      const [wx, wz] = f.world(ball.x, ball.z), c = crowd.hit(wx, wz, ball.r, ball.y);
      if (c && ball.live) { const dx = c.bx - c.ax, dz = c.bz - c.az, L2 = dx * dx + dz * dz || 1, t = clamp(((wx - c.ax) * dx + (wz - c.az) * dz) / L2, 0, 1); let nx = wx - c.ax - dx * t, nz = wz - c.az - dz * t; const d = Math.hypot(nx, nz) || 1e-3; nx /= d; nz /= d; const lx = nx * f.X[0] + nz * f.X[1], lz = nx * f.Z[0] + nz * f.Z[1], k = ball.vx * lx + ball.vz * lz, p = c.r + ball.r - d; ball.x += lx * p; ball.z += lz * p; if (k < 0) { ball.vx -= 1.45 * k * lx; ball.vz -= 1.45 * k * lz; } }
      if (cool <= 0) for (const b of crowd.bodies) { if (!b.on || ball.y > 1.6 || b.kind === 'peer') continue; // another player tells us where it went
        const dx = wx - b.x, dz = wz - b.z, m = b.r + ball.r, d = Math.hypot(dx, dz); if (d > m || d < 1e-3) continue; const nx = dx / d, nz = dz / d, lx = nx * f.X[0] + nz * f.X[1], lz = nx * f.Z[0] + nz * f.Z[1], v = Math.max(0, b.vx * nx + b.vz * nz) * 1.3 + 0.4, k = ball.vx * lx + ball.vz * lz; ball.x += lx * (m - d); ball.z += lz * (m - d); if (k < v) { ball.vx += (v - k) * lx; ball.vz += (v - k) * lz; ball.live = true; if (b.kind === 'player' && tellAt <= 0) { tellAt = 0.22; say(); } } }
      const g = f.hl; if (!scored && Math.abs(z0) <= g && Math.abs(ball.z) > g && Math.abs(ball.x) < f.goal / 2 && ball.y < f.gh) { scored = true; onGoal?.(); }
      if (Math.abs(ball.z) > g + 1.7 && Math.abs(ball.x) < f.goal / 2 + 0.2 && ball.y < f.gh) { ball.z = Math.sign(ball.z) * (g + 1.7); ball.vz *= -0.1; ball.vx *= 0.3; }
      const off = Math.abs(ball.x) > f.hw + 3 || Math.abs(ball.z) > f.hl + 3 || scored; lost = off ? lost + dt : 0; if (lost > 4) { ball.put(start[0], ball.r, start[1]).live = false; scored = false; lost = 0; }
      ball.draw(f, dt);
    },
    hide() { ball.hide(); },
  };
}
