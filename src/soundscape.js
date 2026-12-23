// soundscape.js: what you hear while you walk around. It looks at the game a few times a second and decides which
// sounds of audio.js play, and where. There is no constant noise: a calm day is quiet, with a bird now and then.
//   nature    birds by day, crickets on clear nights, a gust when the weather is up, water beside a canal, rain
//   places    voices and cutlery at the terraces, the hall of X, the hush of the Library, people standing together
//   you       a footstep each time a foot comes down (rig.js: at phase 0 and 0.5), by what you walk on; the bike
//   traffic   the nearest tram and bus, their doors, tyres of passing cars
import { inside, passageAt } from './geom.js';
import { local as toX, HALL } from './landmarks/x.js';

// where people sit and talk: x, z, how far it carries, from hour, to hour, cutlery
const TERRACES = [[166, -119, 26, 10, 23.5, 1], [240, 976, 28, 10, 22, 1], [-3, -314, 14, 8, 17, 0.6]];
const BIRDS = [['blackbird', 4], ['greattit', 2], ['chaffinch', 2], ['pigeon', 2]];
const rnd = (a, b) => a + Math.random() * (b - a), clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export function createSoundscape({ audio, player, env, ground, heightAt, buildings, trees, tram, traffic, people, sports, camera, library }) {
  const near = { birds: 4, crickets: 3, gust: 8, lap: 2, clink: 3, hall: 3 }, spots = []; // seconds until the next one of each
  let wind = 0.2, think = 0, roof = 0, inHall = false, inLib = false, floor = 'pave', brakeT = 0, phase = 0, wasAir = false, wasBike = false, bikeV = 0, voices = null, asked = false, terrace = 0, chat = null, water = null, lastDoors = new Map(), busV = 0;
  const due = (k, dt, a, b) => { near[k] -= dt; if (near[k] > 0) return false; near[k] = rnd(a, b); return true; };

  function look() { // where am I standing, and what is around me
    const { x, y, z } = player.pos, [w, v] = toX(x, z); inHall = w > HALL.w0 && w < HALL.w1 && v > HALL.v0 - 0.5 && v < HALL.v1 + 3.5;
    inLib = !!library?.indoors(x, y, z); roof = inHall || inLib ? 0.42 : 0; if (!roof) for (const b of buildings.grid.at(x, z)) { if (b.mh && b.mh < 20 && b.minY > y + 1.5 && inside(b.rings, x, z)) roof = Math.max(roof, 0.3); else if (b.passages && !b.mh && passageAt(b, x, z) && inside(b.rings, x, z)) roof = 0.34; }
    const up = y - heightAt(x, z); floor = inHall || inLib ? 'hall' : ground.water(x, z) ? 'wood' : up > 0.6 ? 'pave' : ground.grass(x, z) ? 'lawn' : 'pave';
    terrace = 0; const h = env.state.hour; for (const [tx, tz, r, a, b, c] of TERRACES) if (h >= a && h < b) { const d = Math.hypot(tx - x, tz - z); if (d < r * 2) terrace = { at: [tx, tz], d, r, c }; }
    chat = null; let best = 14; for (const p of people.pool) if (p.active && p.kind === 'chat') { const d = Math.hypot(p.body.x - x, p.body.z - z); if (d < best) { best = d; chat = [p.body.x, p.body.z]; } }
    water = null; let wd = 13; for (let k = 0; k < 14; k++) { const a = Math.random() * 6.283, d = rnd(1.5, 13), wx = x + Math.cos(a) * d, wz = z + Math.sin(a) * d; if (d < wd && ground.water(wx, wz)) { wd = d; water = [wx, wz]; } }
  }
  const treeNear = r => { const n = trees.points.length; if (!n) return null; for (let k = 0; k < 400; k++) { const p = trees.points[Math.floor(Math.random() * n)]; if (Math.hypot(p[0] - player.pos.x, p[1] - player.pos.z) < r) return p; } return null; };

  function nature(dt) {
    const w = env.state.w, h = env.state.hour, day = h > 6 && h < 20.5, want = clamp(w.over * 0.45 + w.rain * 0.3 + 0.1, 0, 0.85); wind += (want - wind) * Math.min(1, dt * 0.05);
    // rain: only while it falls; under a roof it drums further off
    const rain = audio.loop('rain', 'nature', 'rain', { f: 9000 }); rain?.set(w.rain > 0.02 ? w.rain * (inHall || inLib ? 0.05 : roof ? 0.1 : 0.2) : 0, { freq: inHall || inLib ? 700 : roof ? 2200 : 9000 });
    if (due('birds', dt, day ? 5 : 14, day ? 15 : 40) && day && !inHall && !inLib && Math.random() > w.rain * 0.8) {
      let r = Math.random() * BIRDS.reduce((a, b) => a + b[1], 0), k = 0; while ((r -= BIRDS[k][1]) > 0) k++; const a = Math.random() * 6.283, d = rnd(16, 45); audio.call(BIRDS[k][0], [player.pos.x + Math.cos(a) * d, player.pos.z + Math.sin(a) * d], h < 9 ? 1 : 0.75);
    }
    if (!day && w.rain < 0.1 && (h > 21 || h < 4.5) && !inHall && !inLib) { // two crickets somewhere in the grass, taking turns
      if (!spots.length || Math.hypot(spots[0][0] - player.pos.x, spots[0][1] - player.pos.z) > 40) { spots.length = 0; for (let k = 0; k < 30 && spots.length < 2; k++) { const a = Math.random() * 6.283, d = rnd(8, 22), x = player.pos.x + Math.cos(a) * d, z = player.pos.z + Math.sin(a) * d; if (ground.grass(x, z)) spots.push([x, z]); } }
      if (spots.length && due('crickets', dt, 0.7, 1.5)) { audio.call('cricket', spots[Math.floor(Math.random() * spots.length)]); if (Math.random() < 0.08) near.crickets = rnd(6, 16); }
    }
    if (due('gust', dt, wind > 0.4 ? 7 : 22, wind > 0.4 ? 16 : 50) && !inHall && !inLib) { const t = treeNear(24), a = Math.random() * 6.283; if (wind > 0.25) audio.call('gust', [player.pos.x + Math.cos(a) * 12, player.pos.z + Math.sin(a) * 12], clamp(wind * 1.6, 0.4, 1.2)); if (t) audio.call('leaves', [t[0], t[1]], 0.5 + wind); }
    if (due('lap', dt, 1.4, 4) && water && !inHall && !inLib) audio.call('lap', water);
  }

  function places(dt) {
    if (!asked && audio.ready) { asked = true; audio.babble().then(b => { voices = b; }).catch(() => {}); } if (!voices) return;
    const t = audio.loop('terrace', 'nature', voices, { f: 1500 }), g = terrace ? audio.hear(terrace.at, 7, terrace.r * 2) : null; t?.set(g ? 0.3 * g.g : inHall ? 0.035 : inLib ? 0.012 : 0, { freq: g ? Math.min(1900, g.cut) : 700, pan: g ? g.pan : 0, rate: 1 });
    const c = audio.loop('chat', 'nature', voices, { f: 1700 }), cg = chat ? audio.hear(chat, 3, 16) : null; c?.set(cg ? 0.22 * cg.g : 0, { pan: cg ? cg.pan : 0, rate: 1.06 });
    if (due('clink', dt, 1.5, 6) && terrace && terrace.d < terrace.r * 1.3 && Math.random() < terrace.c) audio.call('clink', [terrace.at[0] + rnd(-5, 5), terrace.at[1] + rnd(-3, 3)]);
    if (due('hall', dt, 1.2, 5) && inHall) audio.call(Math.random() < 0.8 ? 'bounce' : 'squeak', [player.pos.x + rnd(-25, 25), player.pos.z + rnd(-25, 25)], 0.45); // a game going on behind the doors
  }

  function you(dt, on) {
    const st = player.state, walk = on && st.mode === 'walk', bike = on && st.mode === 'bike', wet = env.state.w.rain > 0.4 && !roof;
    if (walk && st.ground && st.v > 0.4) { const p = st.phase, step = (phase < 0.5 && p >= 0.5) || p < phase; if (step && Math.abs(p - phase) > 1e-6) { const k = (floor === 'lawn' ? 0.72 : 0.34) * clamp(0.7 + st.v * 0.09, 0.8, 1.3) * rnd(0.8, 1.1); audio.call(floor, null, k); if (wet && floor === 'pave') audio.call('wet', null, 0.7); if (sports.playing && st.v > 2.5 && Math.random() < 0.06) audio.call('squeak', null, 0.8); } }
    phase = st.phase;
    if (walk) { if (!st.ground && !wasAir && st.vy > 2) audio.call('jump'); if (st.ground && wasAir && st.land > 0.12) audio.call('land', null, clamp(st.land, 0.3, 1)); wasAir = !st.ground; } else wasAir = false;
    // the bike: it ticks when you stop pedalling, the chain and tyres are only just there
    const v = bike ? Math.abs(st.bikeV) : 0, pedals = Math.hypot(...(st.wish || [0, 0])) > 0.05, coast = bike && !pedals && v > 0.7;
    audio.loop('ticks', 'you', 'ticks', { type: 'highpass', f: 900 })?.set(coast ? clamp(0.02 + v * 0.008, 0, 0.06) : 0, { rate: clamp(v / 3.6, 0.25, 2) });
    audio.loop('tyres', 'you', 'hush', { type: 'bandpass', f: 500, q: 0.6 })?.set(v > 0.5 ? clamp(v / 7, 0, 1) * (floor === 'lawn' ? 0.04 : 0.024) : 0, { freq: floor === 'lawn' ? 380 : 420 + v * 45 });
    if (bike && !wasBike) audio.call('stand'); if (bike && (bikeV - v) / dt > 7 && v > 1.2 && pedals && brakeT <= 0) { audio.call('brake', null, clamp(v / 5, 0.4, 1)); brakeT = 1.2; } brakeT -= dt; wasBike = bike; bikeV = v;
  }

  function wheels(dt) {
    const px = player.pos.x, pz = player.pos.z, riding = player.mode === 'ride'; let T = null, at = null, td = 95;
    for (const t of tram.trams) for (const m of t.meshes) if (m.visible) { const d = Math.hypot(m.position.x - px, m.position.z - pz); if (d < td) { td = d; T = t; at = [m.position.x, m.position.z]; } }
    const M = audio.motor('tram', 'traffic'); if (M) { const g = T ? (riding ? { g: 0.22, pan: 0, cut: 800 } : audio.hear(at, 9, 95)) : null; M.set(g ? g.g * (0.012 + Math.min(T.v, 9) * 0.009) : 0, T ? { f: 46 + T.v * 8.5, wheels: Math.min(T.v / 9, 1) * 0.8, cut: riding ? 800 : g.cut * 0.3 + 400, pan: g.pan } : {}); }
    if (T) { const open = T.dwell > 1.4 && !!T.halt, was = lastDoors.get(T); if (was !== undefined && was !== open && td < 40) { if (!open) audio.call('chime', riding ? null : at, riding ? 0.6 : 1); audio.call('doors', riding ? null : at, riding ? 0.7 : 1); } lastDoors.set(T, open); }
    let B = null, bd = 70, C = null, cd = 60; for (const V of traffic.vehicles) { if (!V.on && !V.bus) continue; const d = Math.hypot(V.x - px, V.z - pz); if (V.bus) { if (d < bd) { bd = d; B = V; } } else if (V.v > 1 && d < cd) { cd = d; C = V; } }
    const E = audio.motor('bus', 'traffic'); if (E) { const g = B ? audio.hear([B.x, B.z], 7, 70) : null; E.set(g ? g.g * (0.012 + Math.min(B.v, 10) * 0.007) : 0, B ? { f: 72 + B.v * 11, wheels: Math.min(B.v / 9, 1) * 1.1, cut: g.cut * 0.25 + 350, pan: g.pan } : {}); if (B) { if (B.v < 0.3 && busV >= 0.3) audio.call('air', [B.x, B.z]); busV = B.v; } }
    const car = audio.loop('cars', 'traffic', 'hush', { type: 'bandpass', f: 520, q: 0.5 }), cg = C ? audio.hear([C.x, C.z], 6, 60) : null; car?.set(cg ? cg.g * clamp(C.v / 12, 0, 1) * 0.22 : 0, { pan: cg ? cg.pan : 0 });
  }

  const e = camera.matrixWorld.elements; let cover = 0;
  return {
    get state() { return { wind, roof, inHall, inLib, floor, terrace, water, chat }; },
    // playing: false on the title screen and while a panel is open; there you only hear the birds, softly
    update(dt, playing) {
      if (!audio.ready) return; dt = Math.min(dt, 0.1); const s = Math.hypot(e[0], e[2]) || 1; audio.listen(player.pos.x, player.pos.z, e[0] / s, e[2] / s); audio.quiet(playing ? 1 : 0.55);
      you(dt, playing);
      think -= dt; if (think > 0) return; const step = 0.12 - think; think = 0.12; look(); if (roof !== cover) { cover = roof; audio.cover(roof); }
      nature(step); places(step); wheels(step);
    },
  };
}
