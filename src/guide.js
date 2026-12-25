// guide.js: the tour that shows everything you can do, one small task at a time. A card in the corner says what to do;
// it goes on by itself once you have done it. Every task can be skipped, and the ones that need a place offer to take
// you there. Progress is kept, so you can stop and go on later.
import * as THREE from 'three';
import { _t } from './lang.js';

const KEY = 'campusDelft.guide.v1';
const read = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }, write = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };

export function createGuide({ mobile, player, env, settings, sports, challenges, places, travel, openPanel, isOpen, groundAt, scene, audio }) {
  const el = document.getElementById('guide'), st = player.state, P = player.pos;
  let prog = { i: 0, ...read() }, on = false, offer = false, step = null, m = null, won = 0, clicks = {};
  const M = (a, b) => (mobile ? b : a), saw = k => (clicks[k] || 0) > (m.clicks[k] || 0);

  // each task: a title, what to do, done(m) with m = what was true when it began, and maybe a place and a button
  const STEPS = [
    { t: 'Look around', d: M('Click the picture, then move the mouse. The wheel brings the camera closer or further away.', 'Drag anywhere on the screen to look around.'), done: () => (m.turn = (m.turn || 0) + Math.abs(st.camYaw - (m.last ?? st.camYaw)), m.last = st.camYaw, m.turn > 1.2) },
    { t: 'Walk', d: M('Walk with {WASD} or the arrow keys. You go where the camera looks.', 'Push the stick at the bottom left. You go where the camera looks.'), done: () => m.dist > 10 },
    { t: 'Run', d: M('Hold {Shift} while you walk.', 'Push the stick past its edge, or tap {Shift}.'), done: () => (m.run = (m.run || 0) + (player.speed > 5 && player.mode === 'walk' ? m.dt : 0)) > 1.2 },
    { t: 'Jump and wave', d: M('Jump with {Space} and wave with {G}. The number keys do other things, like a dance. Other people can see you.', 'Jump with {Space}. Then tap {G} and choose one. Other people can see you.'), done: () => { if (st.vy > 2) m.jumped = true; if (st.waveT > 1.5 || st.emote) m.waved = true; return m.jumped && m.waved; } },
    { t: 'Sit down', d: 'Find some grass and sit with {C}. Once more and you lie back. {Space} gets you up again. Benches work too, with {E}.', done: () => { if (['sitGround', 'lie', 'sit'].includes(player.mode)) m.sat = true; return m.sat && player.mode === 'walk'; } },
    { t: 'Get a bike', d: M('Press {B} outdoors and a shared bike appears. You can also take a parked one with {E}. Ride a little way.', 'With nothing else nearby, {E} gives you a shared bike. You can also take a parked one. Ride a little way.'), done: () => (m.ride = (m.ride || 0) + (player.mode === 'bike' ? m.moved : 0)) > 40 },
    { t: 'Off the bike', d: M('{B} rings the bell. Get off with {E}.', 'Get off with {E}.'), done: () => player.mode === 'walk', skipIf: () => player.mode !== 'bike' },
    { t: 'Read about a building', d: 'Stand near a building and press {E} to read what it is. New places also go into your journal.', at: () => places.aula, done: () => isOpen('panel-info') },
    { t: 'Travel with the map', d: M('Open the map with {M} and click anywhere to go there at once.', 'Tap {M} or the small map, then tap anywhere to go there at once.'), done: () => saw('travel') },
    { t: 'The TU Delft letters', d: 'Climb onto a letter with {E}. Everybody who graduates here has this photo.', at: () => places.letters, done: () => player.mode === 'sign' },
    { t: 'Take the photo', d: 'Take a photo with {F}; you can save it. Climb down with {E}.', done: () => { if (saw('photo')) m.shot = true; return m.shot && player.mode === 'walk'; } },
    { t: 'Up on the Library', d: 'The roof of the Library is a lawn. Walk up from its low corner, all the way to the top.', at: () => places.roof, done: () => P.y > 3.5 },
    { t: 'Golden ducks', d: 'Ten golden ducks are hidden on campus. Walk into this one to collect it.', at: () => { const d = challenges.ducks.filter(q => !q.got).sort((a, b) => Math.hypot(a.x - P.x, a.z - P.z) - Math.hypot(b.x - P.x, b.z - P.z))[0]; return d && { x: d.x, z: d.z, near: 6, top: d.y + 0.8 }; }, done: () => challenges.ducks.filter(q => q.got).length > m.ducks, skipIf: () => challenges.ducks.every(q => q.got) },
    { t: 'Race against the clock', d: M('Get on a bike and ride through the cyan ring. Yellow gates show the way. {R} stops the race.', 'Get on a bike and ride through the cyan ring. Yellow gates show the way. Getting off stops the race.'), at: () => places.trial, done: () => challenges.running },
    { t: 'Play a game', d: M('Behind X you can play tennis, beach volleyball and football. Walk onto a court and join with {E}. {Space} or a click plays the ball; hold it to play it harder.', 'Behind X you can play tennis, beach volleyball and football. Walk onto a court and join with {E}. {Space} plays the ball; hold it to play it harder.'), at: () => places.court, done: () => (m.game = (m.game || 0) + (sports.playing ? m.dt : 0)) > 12 },
    { t: 'Cross the street', d: 'Buses and bikes use the streets here, so look both ways. Walk across at the zebra crossing.', at: () => places.zebra, done: () => places.zebra && Math.hypot(P.x - places.zebra.mid[0], P.z - places.zebra.mid[1]) < 1.6 },
    { t: 'Take the tram', d: 'Line 19 comes to this stop every few minutes. When the doors open, get on with {E}.', at: () => places.tram, done: () => player.mode === 'ride' },
    { t: 'Enjoy the view', d: M('Look out of the window. {C} shows the tram from outside. Get off at any stop with {E}.', 'Look out of the window. {C} shows the tram from outside. At a stop, get off with {E}.'), done: () => player.mode === 'walk', skipIf: () => player.mode !== 'ride' },
    { t: 'Sun, rain and night', d: 'Everybody on campus shares the same time and weather. In the settings you can choose your own instead, and also the graphics, the sound and the language. Try your own time or weather.', panel: ['panel-settings', 'Open the settings'], done: () => settings.own !== m.own || (settings.own && Math.abs(env.state.hour - m.hour) > 0.4 + m.t * 0.02) || settings.weather !== m.weather },
    { t: 'Your journal', d: 'Places you find, races and golden ducks are kept in your journal. Open it with {J}.', panel: ['panel-journal', 'Open the journal'], done: () => isOpen('panel-journal') },
    { t: 'Your student', d: 'Change how you look: clothes, hair and your name. Close the window when you are happy.', panel: ['panel-custom', 'Change your student'], done: () => { if (isOpen('panel-custom')) m.open = true; return m.open && !isOpen('panel-custom'); } },
  ];

  // a soft beam of light over the place to go to
  const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 26, 24, 1, true).translate(0, 13, 0), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: 'varying float h; void main() { h = position.y / 26.0; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying float h; void main() { gl_FragColor = vec4(0.0, 0.65, 0.84, 0.42 * pow(1.0 - h, 1.6)); }' }));
  beam.layers.set(1); beam.visible = false; beam.renderOrder = 4; scene.add(beam);

  const btn = (act, label, key, ghost) => `<button data-g="${act}" class="gb${ghost ? ' ghost' : ''}">${mobile ? '' : `<span class="key">${key}</span>`}${_t(label)}</button>`;
  function draw() {
    document.body.classList.toggle('guiding', on); document.body.classList.toggle('offering', offer); el.classList.toggle('hidden', !(on || offer)); if (!on && !offer) return;
    if (offer) el.innerHTML = `<h4>${_t('Welcome to campus.')}</h4><p>${_t(mobile ? 'Stick to walk, drag to look, {E} to interact. The {Esc} menu has your journal and help.' : 'Click to look around. {WASD} to walk, {E} to interact, {H} for help.')}</p><p>${_t('A short tour shows you the rest. You can stop at any time.')}</p><div class="gr">${btn('go', 'Start the tour', 'T')}${btn('no', 'No, thank you', 'N', 1)}</div>`;
    else if (!step) el.innerHTML = `<h4>${_t('That was the tour')}</h4><p>${_t('You have seen it all. The rest of campus is yours: wander, and mind the geese.')}</p><div class="gr">${btn('end', 'Close', 'X')}</div>`;
    else { const a = m.at; el.classList.toggle('won', won > 0); el.innerHTML = `<div class="gp"><i style="width:${Math.round(prog.i / STEPS.length * 100)}%"></i></div><small>${prog.i + 1} / ${STEPS.length}${a ? '<span class="gd"></span>' : ''}</small><h4>${won > 0 ? '&#10003; ' : ''}${_t(step.t)}</h4><p>${_t(step.d)}</p><div class="gr">${a ? btn('take', 'Take me there', 'T') : step.panel ? btn('take', step.panel[1], 'T') : ''}${btn('skip', 'Skip', 'N', 1)}${btn('end', 'Stop the tour', 'X', 1)}</div>`; }
  }
  function begin(i) {
    for (; i < STEPS.length && STEPS[i].skipIf?.(); i++); prog.i = i; prog.asked = true; prog.done ||= i >= STEPS.length; write(prog); step = STEPS[i] || null; won = 0;
    m = { t: 0, dt: 0, dist: 0, moved: 0, x: P.x, z: P.z, clicks: { ...clicks }, ducks: challenges.ducks.filter(q => q.got).length, hour: env.state.hour, own: settings.own, weather: settings.weather, at: step?.at?.() || null };
    beam.visible = !!m.at; if (m.at) beam.position.set(m.at.x, groundAt(m.at.x, m.at.z), m.at.z); draw();
  }
  function act(a) {
    if (a === 'go') { offer = false; on = true; begin(0); }
    else if (a === 'no') { offer = false; prog.asked = true; write(prog); draw(); }
    else if (a === 'end') { on = false; beam.visible = false; if (!step) prog.i = 0; write(prog); draw(); }
    else if (a === 'skip') begin(prog.i + 1);
    else if (a === 'take' && step) { if (m.at) { const g = m.at; travel(g.x + (g.near ? g.near * 0.6 : 0), g.z + (g.near ? g.near * 0.6 : 0), null, g.top); if (g.look !== undefined) player.look(g.look); } else if (step.panel) openPanel(step.panel[0]); }
  }
  el.addEventListener('pointerdown', e => e.stopPropagation());
  el.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (b) { e.stopPropagation(); act(b.dataset.g); } });
  let shown = '';
  function update(dt) {
    if (!on || !step) return; m.dt = dt; m.t += dt; m.moved = Math.hypot(P.x - m.x, P.z - m.z); if (m.moved > 3) m.moved = 0; m.dist += m.moved; m.x = P.x; m.z = P.z;
    if (won > 0) { won -= dt; if (won <= 0) begin(prog.i + 1); return; }
    if (step.done()) { won = 1.3; audio?.call('ding'); beam.visible = false; draw(); return; }
    if (m.at) { const d = Math.round(Math.hypot(P.x - m.at.x, P.z - m.at.z)), s = d > 6 ? ` &middot; ${d} m` : ''; if (s !== shown) { shown = s; const q = el.querySelector('.gd'); if (q) q.innerHTML = s; } }
  }
  return {
    update, act, redraw: draw, note(k) { clicks[k] = (clicks[k] || 0) + 1; }, STEPS,
    // keys: T take me there (or start), N skip (or no), X stop. True when the key was for the tour
    key(code) { if (!on && !offer) return false; const a = offer ? { KeyT: 'go', KeyN: 'no' }[code] : { KeyT: step && (m.at || step.panel) ? 'take' : null, KeyN: step ? 'skip' : null, KeyX: 'end' }[code]; if (!a) return false; act(a); return true; },
    start() { offer = false; on = true; begin(prog.i >= STEPS.length ? 0 : prog.i); }, invite() { if (prog.asked || on) return false; offer = true; draw(); return true; }, get offering() { return offer; }, // the first time: a welcome with the tour in it
    markers: () => (on && step && m.at && won <= 0 ? [{ kind: 'target', x: m.at.x, z: m.at.z }] : []), get on() { return on; }, get step() { return on ? prog.i : -1; }, get begun() { return prog.i > 0 && !prog.done; },
  };
}
