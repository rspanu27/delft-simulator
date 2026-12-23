// sports/index.js: everything that is being played on the grounds of X. Students fill the courts from early morning until
// late (the lights are on); walk up and join and you take one of their places, leave and they take it back. A game is
// built when you first come near, runs while you are around and sleeps when you are not.
import { _t, current } from '../lang.js';
import * as THREE from 'three';
import { TENNIS, BEACH, FOOTBALL, BIGFIELD } from './courts.js';
import { tennisGame } from './tennis.js';
import { volleyGame } from './volleyball.js';
import { footballGame, looseBall } from './football.js';
import { createCharacter, randomLook } from '../character.js';

const KIT = { a: { top: 0, bottom: 1, shoes: 16 }, b: { top: 5, bottom: 17, shoes: 17 }, w: { top: 16, bottom: 1, shoes: 16 }, r: { top: 4, bottom: 16, shoes: 16 }, y: { top: 11, bottom: 3, shoes: 16 }, g: { top: 6, bottom: 17, shoes: 11 } };
const NAME = { tennis: 'tennis', volleyball: 'beach volleyball', football: 'football' };

export function createSports({ scene, crowd, audio, player, net, toast, mobile, host, wear = () => {} }) {
  const group = new THREE.Group(); scene.add(group);
  const el = document.getElementById('sport'), big = el.querySelector('.s'), note = document.getElementById('sport-say'); let sayT = 0, shown = '', hint = '';
  const hud = {
    say(m) { note.textContent = _t(m); note.classList.add('on'); sayT = 1.7; }, pulse(m) { if (m) hud.say(m); },
    score(s) { const k = [s.a, s.score, s.b, s.sub, current()].join('|'); if (k === shown) return; shown = k; el.querySelector('.a').textContent = _t(s.a); big.textContent = _t(s.score); el.querySelector('.b').textContent = _t(s.b); el.querySelector('.sub').textContent = _t(s.sub); },
  };
  const input = {
    aim(f) { const [x, z] = player.state.wish || [0, 0]; return [x * f.X[0] + z * f.X[1], x * f.Z[0] + z * f.Z[1]]; }, // the way you steer, in the field's frame
    hard: () => player.state.down && player.state.held > 0.17, // the button is still down when you hit: a tap is shorter
  };
  const base = { scene, group, crowd, audio, player, input, hud, net, fine: !mobile };
  const plans = [
    { f: TENNIS[0], make: tennisGame, looks: [KIT.r, KIT.w] }, { f: BEACH[0], make: volleyGame, looks: [KIT.a, KIT.a, KIT.y, KIT.y] },
    { f: FOOTBALL, make: footballGame, looks: (mobile ? [KIT.y, KIT.g, KIT.a, KIT.b, KIT.a, KIT.b] : [KIT.y, KIT.g, KIT.a, KIT.b, KIT.a, KIT.b, KIT.a, KIT.b]) },
    ...(mobile ? [] : [{ f: TENNIS[1], make: tennisGame, looks: [KIT.a, KIT.y] }, { f: BEACH[2], make: volleyGame, looks: [KIT.g, KIT.g, KIT.r, KIT.r] }]),
  ].map(p => ({ ...p, game: null, awake: false }));
  const ball = looseBall({ scene, crowd, audio, f: BIGFIELD, start: [4, 34], player, net, id: 'loose', onGoal: () => { toast(_t('<b>Goal!</b>')); audio.call('ding'); audio.call('cheer', null, 0.6); } });
  // the host behind the desk in X
  const h = host && { char: createCharacter({ ...randomLook(), top: 3, topStyle: 0, extra: 0 }, { fine: !mobile }), rig: new THREE.Group() }; let hostAt = 0;
  if (h) { h.rig.add(h.char.root); h.rig.position.set(host[0][0], 0.03, host[0][1]); h.rig.rotation.y = host[1]; group.add(h.rig); crowd.body({ x: host[0][0], z: host[0][1], r: 0.28 }); }

  let me = null, away = 0; const told = new Set(); // the game you are in; games explained already
  const near = (f, x, z) => Math.hypot(f.c[0] - x, f.c[1] - z);
  function join(p) {
    if (me) leave(); me = p; away = 0; const [, z] = p.f.local(player.pos.x, player.pos.z), st = player.state; Object.assign(st, { vx: 0, vz: 0, bikeV: 0, zoom: p.game.kind === 'football' ? 8 : 6.5 }); st.onAct = () => p.game.press();
    p.game.join(z || 1); if (p.game.kit) wear(p.game.kit); shown = ''; el.classList.remove('hidden'); document.body.classList.add('playing'); hint = '';
    const how = { tennis: ['Stand on the yellow ring and hit as the ball arrives. The way you steer is where it goes.', 'Keep it down until you hit for a harder shot.'], volleyball: ['Stand on the yellow ring and hit as the ball comes down. Pass, set, then attack.', 'Keep it down to send it straight over the net.'], football: ['Run into the ball to dribble. Steer to aim, then kick. Without the ball, call for it or tackle.', 'Keep it down to shoot hard.'] }[p.game.kind];
    el.querySelector('.stop').innerHTML = _t('{E} to stop');
    if (!told.has(p.game.kind)) { told.add(p.game.kind); toast(`${_t(how[0])}<br>${_t(mobile ? '{Space} plays the ball.' : '{Space} or click plays the ball.')} ${_t(how[1])}`); }
  }
  function leave() {
    if (!me) return; const p = me; me = null; p.game.leave(); wear(null); Object.assign(player.state, { onAct: null, face: null, stance: 0, pace: 1, carry: false, act: null }); el.classList.add('hidden'); note.classList.remove('on'); document.body.classList.remove('playing');
  }
  let peersAt = 0;
  function update(dt, focus, hour, playing) {
    const t = performance.now() / 1000, open = hour >= 8 && hour < 23, R = mobile ? 90 : 140; dt = Math.min(dt, 0.05); let built = false;
    if (me) { const [x, z] = me.f.local(player.pos.x, player.pos.z); // chase the ball as far as you like while it is in play; walk off, and after a few seconds they go on without you
      if (me.game.inside(x, z) || me.game.S.phase === 'rally') away = 0; else { if (away < 0.8 && away + dt >= 0.8) hud.say('Back to the field!'); away += dt; }
      if (away > 4 || !me.game.inside(x, z, 9) || player.mode !== 'walk') { const k = me.game.kind; leave(); if (playing) toast(_t(`You left the ${NAME[k]}.`)); } }
    peersAt -= dt; const ps = peersAt <= 0 ? (peersAt = 0.5, [...net.peers.values()].filter(p => p.body?.on)) : null; if (ps && me) me.game.peers?.(ps);
    for (const p of plans) {
      const d = near(p.f, focus.x, focus.z), awake = (d < R + (p.awake ? 15 : 0) && open) || p === me;
      if (awake && !p.game) { if (built) continue; built = true; p.game = p.make({ ...base, ...p }); }          // one a frame: no long stutter
      if (awake !== p.awake && p.game) { p.awake = awake; p.game.show(awake); }
      if (p.awake) { // smooth at any frame rate: the ball moves in short steps
        const n = dt > 0.022 ? 2 : 1; for (let i = 0; i < n; i++) p.game.update(dt / n, t, d < 50);
      }
    }
    if (near(BIGFIELD, focus.x, focus.z) < R) ball.update(dt); else ball.hide();
    if (h) { const d = Math.hypot(h.rig.position.x - focus.x, h.rig.position.z - focus.z); h.rig.visible = d < 60; hostAt += ((d < 5 ? 1 : 0) - hostAt) * Math.min(1, dt * 3); if (h.rig.visible) { const a = Math.atan2(-(player.pos.x - h.rig.position.x), -(player.pos.z - h.rig.position.z)) - h.rig.rotation.y; h.char.pose({ mode: 'walk', speed: 0, t, look: hostAt * Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(a), Math.cos(a)))), talk: d < 3 ? 1 : 0 }, dt); } }
    sayT -= dt; if (sayT <= 0) note.classList.remove('on');
    if (me && me.game.hint !== hint) { hint = me.game.hint; api.onHint?.(hint); }
  }
  // what you can do here (main.js asks): play, stop playing, kick the loose ball
  function interaction() {
    if (me) return { label: _t(`Stop playing ${NAME[me.game.kind]}`), act: leave };
    if (player.mode !== 'walk') return null; const { x, z } = player.pos;
    if (Math.abs(player.pos.y) < 1 && ball.dist() < 1.7 && ball.ball.mesh.visible) return { label: _t('Kick the ball'), act: () => ball.kick(player.state.sprint) };
    let b = null; for (const p of plans) { const [lx, lz] = p.f.local(x, z), hw = { football: 24, tennis: 8.4 }[p.make === footballGame ? 'football' : p.make === tennisGame ? 'tennis' : ''] || 6.2, hl = p.make === footballGame ? 35 : p.make === tennisGame ? 18.6 : 11.8; if (Math.abs(lx) < hw && Math.abs(lz) < hl && p.game) { const d = Math.hypot(lx, lz); if (!b || d < b.d) b = { d, p }; } }
    return b && { label: _t(b.p.game.kind === 'football' ? 'Join the football match' : `Play ${NAME[b.p.game.kind]}`), act: () => join(b.p) };
  }
  function remote(m) { const d = m.d; if (!d || typeof d !== 'object') return; if (d.k === 'kick' && Array.isArray(d.b)) ball.remote(d.b); else if (me?.game.S.rival?.id === m.id) me.game.remote?.(d); }
  const api = { group, update, interaction, leave, remote, press: () => me?.game.press(), join, plans, ball, onHint: null, get playing() { return me?.game.kind || null; }, get game() { return me?.game || null; } };
  return api;
}
