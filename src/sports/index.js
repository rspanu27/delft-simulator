// sports/index.js: everything that is being played on the grounds of X. Students fill the courts day and night (the lights are
// on); walk up and join and you take one of their places, leave and they take it back. A game is built when you first come
// near, runs while you are around and sleeps when you are not.
//
// With others: the server keeps who has which place on which court (court(), courts()). The first player on a court is its
// host: the game runs on that computer, and the others follow what it tells (`link`, one for each court). When the host leaves,
// the next player takes over where the game stands. Each game says in its own file what it tells the others.
import { _t, current } from '../lang.js';
import * as THREE from 'three';
import { TENNIS, BEACH, FOOTBALL, BIGFIELD } from './courts.js';
import { tennisGame } from './tennis.js';
import { volleyGame } from './volleyball.js';
import { footballGame, looseBall } from './football.js';
import { createCharacter, randomLook } from '../character.js';
import { clock } from '../world.js';
import { ACTS } from '../rig.js';

const KIT = { a: { top: 0, bottom: 1, shoes: 16 }, b: { top: 5, bottom: 17, shoes: 17 }, w: { top: 16, bottom: 1, shoes: 16 }, r: { top: 4, bottom: 16, shoes: 16 }, y: { top: 11, bottom: 3, shoes: 16 }, g: { top: 6, bottom: 17, shoes: 11 } };
const TITLE = { tennis: 'Tennis', volleyball: 'Beach volleyball', football: 'Football' }, NAME = { tennis: 'tennis', volleyball: 'beach volleyball', football: 'football' };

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
  // ---- a court shared with others: who has which place, who runs the game, and passing on what happens
  const taken = new Map(), NONE = [0, 0, 0, 0, 0, 0, 0, 0], MSG = 1000; // court -> { s: a player for each place, h: the host }
  const watched = () => { for (const p of net.peers.values()) if (p.d < 260) return true; return false; };
  function linkOf(f) {
    const at = i => { const id = L.peer(i), p = id && net.peers.get(id); if (!id) return null; if (!p?.buf.length) return L.last[i] || { x: 0, z: 0, vx: 0, vz: 0, yaw: 0 }; const [x, z] = f.local(p.x, p.z), w = [-Math.sin(p.yaw) * p.v, -Math.cos(p.yaw) * p.v], v = p.go || w; return (L.last[i] = { x, z, vx: v[0] * f.X[0] + v[1] * f.X[1], vz: v[0] * f.Z[0] + v[1] * f.Z[1], yaw: p.yaw }); };
    const L = {
      last: [], at, get s() { return taken.get(f.id)?.s || NONE; },
      peer: i => { const id = L.s[i]; return id && id !== net.id ? id : 0; },        // another player has this place
      get busy() { return L.s.some(Boolean); }, get host() { const c = taken.get(f.id); return !c?.h || c.h === net.id; }, // nobody there: everybody sees their own students play
      name: i => net.roster.get(L.peer(i))?.name || '', act: i => net.peers.get(L.peer(i))?.act || null,
      play(i, name, from) { const p = net.peers.get(L.peer(i)); if (p) p.act = { name, u: from, time: ACTS[name].time }; },
      ball: b => Array.isArray(b) && b.length === 6 && b.every(v => Number.isFinite(v) && Math.abs(v) < 90),
      tell(k, d) { if (me?.f !== f || !net.online || !(L.s.some(id => id && id !== net.id) || watched())) return; net.send({ t: 'sp', d: { ...d, k, at: +(clock.t % MSG).toFixed(3) } }); },
    };
    return L;
  }
  const plans = [
    { f: TENNIS[0], make: tennisGame, looks: [KIT.r, KIT.w] }, { f: BEACH[0], make: volleyGame, looks: [KIT.a, KIT.a, KIT.y, KIT.y] },
    { f: FOOTBALL, make: footballGame, looks: [KIT.y, KIT.g, KIT.a, KIT.b, KIT.a, KIT.b, KIT.a, KIT.b] },
    { f: TENNIS[1], make: tennisGame, looks: [KIT.a, KIT.y], spare: mobile }, { f: BEACH[2], make: volleyGame, looks: [KIT.g, KIT.g, KIT.r, KIT.r], spare: mobile }, // spare: only when a player is on it
  ].map(p => ({ ...p, game: null, awake: false, link: linkOf(p.f) }));
  const ball = looseBall({ scene, crowd, audio, f: BIGFIELD, start: [4, 34], player, net, id: 'loose', onGoal: () => { toast(_t('<b>Goal!</b>')); audio.call('ding'); audio.call('cheer', null, 0.6); } });
  // the host behind the desk in X
  const h = host && { char: createCharacter({ ...randomLook(), top: 3, topStyle: 0, extra: 0 }, { fine: !mobile }), rig: new THREE.Group() }; let hostAt = 0;
  if (h) { h.rig.add(h.char.root); h.rig.position.set(host[0][0], 0.03, host[0][1]); h.rig.rotation.y = host[1]; group.add(h.rig); crowd.body({ x: host[0][0], z: host[0][1], r: 0.28 }); }

  let me = null, away = 0, asked = null; // the game you are in
  // ---- how to play: a strip with the controls that stays as long as you play, and a card that explains the game. The card
  // comes by itself the first times you play a sport, stays until you have played the ball a few times, and comes back
  // with H, or on a phone with a tap on the strip
  const strip = document.getElementById('sport-keys'), card = document.getElementById('sport-how'), KEY = 'campusDelft.sports.v1', HOLD = new Set(['Call', 'Tackle']); let drawn = '', hits = 0, times = {};
  try { times = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { /* private mode */ }
  const RULES = {
    tennis: ['The yellow ring shows where the ball lands. Go and stand on it.', 'Press {hit} as the ball arrives. The way you steer is where it goes.', 'Hold {hit} until you hit for a harder shot.'],
    volleyball: ['The yellow ring shows where the ball comes down. Go and stand on it.', 'Press {hit} as the ball comes down: pass, set, then attack.', 'Hold {hit} to send the ball straight over the net.'],
    football: ['Run into the ball to take it along. Steer to aim.', 'Press {hit} to pass or shoot. Hold it to shoot hard.', 'Without the ball, {hit} calls for a pass or makes a tackle.'],
  };
  const explaining = () => !card.classList.contains('hidden');
  function explain(on = !explaining()) { on = !!(on && me); hits = 0; drawn = ''; card.classList.toggle('hidden', !on); document.body.classList.toggle('explaining', on); if (on) draw(); }
  function draw() { // again when the button gets another meaning, or the language changes
    if (!me) return; const k = me.game.kind, word = _t(me.game.hint), now = [k, word, current(), explaining()].join('|'); if (now === drawn) return; drawn = now;
    const hit = mobile ? `<b>${word}</b>` : '<span class="key">Space</span>'.replace('Space', _t('Space')), part = (a, b) => `<span class="p">${a} ${b}</span>`, more = HOLD.has(me.game.hint) ? '' : `, ${_t('hold it for more power')}`;
    strip.innerHTML = mobile ? part(`<b>${_t('Stick')}</b>`, _t('move and aim')) + part(hit, _t('tap it') + more) + part('<b>?</b>', _t('how to play'))
      : part('<span class="key">WASD</span>', _t('move and aim')) + part(`${hit} ${_t('or click')}:`, `<b>${word}</b>${more}`) + part('<span class="key">E</span>', _t('stop')) + part('<span class="key">H</span>', _t('how to play'));
    if (explaining()) card.innerHTML = `<button class="close" aria-label="${_t('Close')}">&times;</button><h4>${_t(TITLE[k])}</h4><ol>${RULES[k].map(r => `<li>${_t(r, { hit: mobile ? `<b>${_t('the blue button')}</b>` : hit })}</li>`).join('')}</ol>`;
  }
  const press = () => { if (!me) return; me.game.press(); if (explaining() && ++hits >= 4) explain(false); };
  strip.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); explain(); }); card.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); explain(false); });
  const near = (f, x, z) => Math.hypot(f.c[0] - x, f.c[1] - z);
  // take a place: on your own side if there is one. With others the server says who was first
  function join(p) {
    if (me) leave(); const [, z] = p.f.local(player.pos.x, player.pos.z), i = p.game.places(z || 1).find(i => !p.link.s[i]); if (i === undefined) return toast(_t('Every place is taken. Wait until somebody stops, or try another court.'));
    if (net.online) { asked = { p, i, t: 3 }; net.send({ t: 'court', c: p.f.id, i }); } else enter(p, i);
  }
  function enter(p, i) {
    asked = null; me = p; away = 0; const st = player.state; Object.assign(st, { vx: 0, vz: 0, bikeV: 0, zoom: p.game.kind === 'football' ? 8 : 6.5 }); st.onAct = press;
    p.game.join(i); if (p.game.kit) wear(p.game.kit); shown = ''; el.classList.remove('hidden'); document.body.classList.add('playing'); hint = '';
    times[p.game.kind] = (times[p.game.kind] || 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(times)); } catch { /* private mode */ }
    strip.classList.remove('hidden'); drawn = ''; draw(); explain(times[p.game.kind] < 3);
  }
  function leave() {
    if (!me) return; const p = me; if (net.online) net.send({ t: 'court', i: -1 }); const c = taken.get(p.f.id); if (c) { c.s = c.s.map(id => (id === net.id ? 0 : id)); if (c.h === net.id) c.h = c.s.find(Boolean) || 0; } p.game.leave(); me = null; explain(false); strip.classList.add('hidden'); wear(null); Object.assign(player.state, { onAct: null, face: null, stance: 0, pace: 1, carry: false, act: null }); el.classList.add('hidden'); note.classList.remove('on'); document.body.classList.remove('playing');
  }
  // ---- news from the server
  function court(m) {
    const p = plans.find(q => q.f.id === m.c), old = taken.get(m.c)?.s || NONE; taken.set(m.c, { s: m.s, h: m.h }); if (!m.s.some(Boolean)) taken.delete(m.c); if (!p) return;
    if (asked?.p === p) { if (m.s[asked.i] === net.id) return enter(p, asked.i); if (m.no) { asked = null; toast(_t('Somebody just took that place.')); } }
    if (p.game) m.s.forEach((id, i) => { if (id !== old[i] && id !== net.id && old[i] !== net.id) p.game.changed(i); });
  }
  function courts(list) { asked = null; for (const p of plans) if (taken.has(p.f.id)) court({ c: p.f.id, s: NONE, h: 0 }); taken.clear(); if (me) leave(); for (const [c, s, h] of list) court({ c, s, h }); }
  const ageOf = a => { const d = ((clock.t - a) % MSG + MSG * 1.5) % MSG - MSG / 2; return Number.isFinite(d) ? Math.max(0, Math.min(1, d)) : 0; };
  function remote(m) { const p = plans.find(q => q.f.id === m.c), c = taken.get(m.c), d = m.d, i = c ? c.s.indexOf(m.id) : -1; if (p?.game && p.awake && i >= 0 && d && typeof d === 'object' && (d.i === undefined || NONE[d.i] === 0)) p.game.remote(d, i, c.h === m.id, ageOf(d.at)); }
  function loose(m) { const b = m.b.slice(0, 6); if (b.every(v => Math.abs(v) < 90)) ball.remote(b, ageOf(m.b[6])); }
  let peersAt = 0;
  function update(dt, focus, hour, playing) {
    const t = performance.now() / 1000, R = mobile ? 90 : 140; dt = Math.min(dt, 0.05); let built = false;
    if (me) { const [x, z] = me.f.local(player.pos.x, player.pos.z); // chase the ball as far as you like while it is in play; walk off, and after a few seconds they go on without you
      if (me.game.inside(x, z) || me.game.S.phase === 'rally') away = 0; else { if (away < 0.8 && away + dt >= 0.8) hud.say('Back to the field!'); away += dt; }
      if (away > 8 || !me.game.inside(x, z, 9) || player.mode !== 'walk') { const k = me.game.kind; leave(); if (playing) toast(_t(`You left the ${NAME[k]}.`)); } }
    if (asked && (asked.t -= dt) < 0) asked = null;
    if ((peersAt -= dt) <= 0) { peersAt = 0.4; const busy = new Set(); // what players carry and how they stand while they play
      for (const p of plans) p.link.s.forEach((id, i) => { const q = p.link.peer(i) && net.peers.get(id); if (q && p.game) { busy.add(q); p.game.dress(i, q); } });
      for (const q of net.peers.values()) if (!busy.has(q) && (q.tool || q.stance)) { q.stance = 0; if (q.tool) { q.tool = null; q.char?.hold('R', null); } } }
    for (const p of plans) {
      const d = near(p.f, focus.x, focus.z), awake = (d < R + (p.awake ? 15 : 0) && (!p.spare || p.link.busy || d < 14)) || p === me;
      if (awake && !p.game) { if (built) continue; built = true; p.game = p.make({ ...base, ...p }); }          // one a frame: no long stutter
      if (awake !== p.awake && p.game) { p.awake = awake; p.game.show(awake); }
      if (p.awake) { // smooth at any frame rate: the ball moves in short steps
        const n = dt > 0.022 ? 2 : 1; for (let i = 0; i < n; i++) p.game.update(dt / n, t, d < 50);
      }
    }
    if (near(BIGFIELD, focus.x, focus.z) < R) ball.update(dt); else ball.hide();
    if (h) { const d = Math.hypot(h.rig.position.x - focus.x, h.rig.position.z - focus.z); h.rig.visible = d < 60; hostAt += ((d < 5 ? 1 : 0) - hostAt) * Math.min(1, dt * 3); if (h.rig.visible) { const a = Math.atan2(-(player.pos.x - h.rig.position.x), -(player.pos.z - h.rig.position.z)) - h.rig.rotation.y; h.char.pose({ mode: 'walk', speed: 0, t, look: hostAt * Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(a), Math.cos(a)))), talk: d < 3 ? 1 : 0 }, dt); } }
    sayT -= dt; if (sayT <= 0) note.classList.remove('on');
    if (me && me.game.hint !== hint) { hint = me.game.hint; api.onHint?.(hint); } if (me) draw();
  }
  // what you can do here (main.js asks): play, stop playing, kick the loose ball
  function interaction() {
    if (me) return { label: _t(`Stop playing ${NAME[me.game.kind]}`), act: leave };
    if (player.mode !== 'walk') return null; const { x, z } = player.pos;
    if (Math.abs(player.pos.y) < 1 && ball.dist() < 1.7 && ball.ball.mesh.visible) return { label: _t('Kick the ball'), act: () => ball.kick(player.state.sprint) };
    let b = null; for (const p of plans) { const [lx, lz] = p.f.local(x, z), hw = { football: 24, tennis: 8.4 }[p.make === footballGame ? 'football' : p.make === tennisGame ? 'tennis' : ''] || 6.2, hl = p.make === footballGame ? 35 : p.make === tennisGame ? 18.6 : 11.8; if (Math.abs(lx) < hw && Math.abs(lz) < hl && p.game && p.game.places(1).some(i => !p.link.s[i])) { const d = Math.hypot(lx, lz); if (!b || d < b.d) b = { d, p }; } }
    return b && { label: _t(b.p.game.kind === 'football' ? 'Join the football match' : `Play ${NAME[b.p.game.kind]}`), act: () => join(b.p) };
  }
  const api = { group, update, interaction, leave, remote, loose, court, courts, press, explain, join, plans, ball, onHint: null, get playing() { return me?.game.kind || null; }, get game() { return me?.game || null; } };
  return api;
}
