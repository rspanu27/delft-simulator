// tools/smoke.js: a regression check to run in the browser console of a loaded page (after ?play). Each part takes
// a few seconds (a frame is simulated and drawn every step), so run them one by one:
//   const S = await import('/tools/smoke.js'); await S.smoke('counts'); await S.smoke('steps'); ...
// Parts: counts, steps, library, echo, pulse, bk, aulahall, bikes, crossings, roof, aula, edge, clear, walls, bench, clothes, map, emotes, sports. Each returns { ok, fails, info }.
export const PARTS = ['counts', 'steps', 'library', 'echo', 'pulse', 'bk', 'aulahall', 'bikes', 'crossings', 'roof', 'aula', 'edge', 'clear', 'walls', 'bench', 'clothes', 'map', 'emotes', 'sports'];

// the buildings you can walk into. key: the landmark; walk: its routes; box and shut: see inside() in walk.js
const INSIDE = {
  echo: { key: 'echo', walk: './echo_walk.js', box: [-4, 94, -4, 40], shut: [[60, 20], [10, 20]] },
  aulahall: { key: 'aula', walk: './aula_walk.js', box: [-4, 114, -34, 34], shut: [[50, 10], [30, 12], [20, -8], [73, 5]] },
  pulse: { key: 'pulse', walk: './pulse_walk.js', box: [-4, 56, -20, 48], shut: [[30, 13], [30, -6], [16, 34], [43.4, 20]] },
  bk: { key: 'bk', walk: './bk_walk.js', box: [-38.8, 95, 4.6, 82], shut: [[60, 0], [20, 8], [15, 40], [4, 70], [88, 0]] }, // its porch and ramps lie outside the box: bk_walk.js looks at those
};

export async function smoke(part) {
  const T = window.toolkit, fails = [], info = {};
  const check = (ok, msg) => { if (!ok) fails.push(msg); };
  const P = T.player, st = P.state;
  const hold = (yaw, n, key = 'KeyW') => {
    st.yaw = yaw; st.camYaw = yaw;
    dispatchEvent(new KeyboardEvent('keydown', { code: key }));
    const ys = [];
    for (let i = 0; i < n; i++) { T.setState('play'); T.step(4); ys.push(P.pos.y); }
    dispatchEvent(new KeyboardEvent('keyup', { code: key }));
    return ys;
  };
  const place = (x, z, y) => { P.go(x, z); if (y !== undefined) { P.pos.y = y; st.vy = 0; } T.setState('play'); T.step(10); };
  T.play?.(); T.setState('play');
  const lib = T.landmarks.byKey.library?.res.spots.steps;

  if (part === 'clothes') { // whatever you wear: no hole between sleeves and arms, trousers and shoes, and no trousers through the hem of the shirt
    const THREE = await import('three'), { createCharacter, defaultLook, TOP_STYLES, BOTTOM_STYLES } = await import('../src/character.js'), { bindArms, REST } = await import('../src/rig.js');
    const ray = new THREE.Raycaster(), o = new THREE.Vector3(), d = new THREE.Vector3(), mat = new THREE.MeshBasicMaterial(); let rays = 0;
    for (const fine of [true, false]) for (let topStyle = 0; topStyle < TOP_STYLES.length; topStyle++) for (let bottomStyle = 0; bottomStyle < BOTTOM_STYLES.length; bottomStyle++) {
      for (let build = 0; build < 5; build++) {
        const c = createCharacter({ ...defaultLook(), top: 4, bottom: 0, topStyle, bottomStyle, build }, { fine }), g = c.mesh.geometry, body = new THREE.Mesh(g, mat), bad = new Set(); // a red top, blue trousers
        const hit = (x, y, z, [a, b, e]) => { ray.set(o.set(x + a * 0.3, y + b * 0.3, z + e * 0.3), d.set(-a, -b, -e)); ray.far = 0.3; rays++; return ray.intersectObject(body)[0]; };
        const at = (name, x, y, z, ...from) => { for (const f of from) if (!hit(x, y, z, f)) bad.add(`hole in ${name} at ${Math.round(y * 100)} cm`); };
        if (!build) for (const s of [-1, 1]) {
          const [J, D, out] = bindArms(s); if (!bottomStyle) for (let t = 0; t < 0.62; t += 0.008) at('arm', J[0] + D[0] * t, J[1] + D[1] * t, J[2] + D[2] * t, out, [0, 0, 1], [0, 0, -1]);
          if (!topStyle) for (let y = 0.05; y < 0.9; y += 0.008) at('leg', s * REST.hip[0] * 1.03, y, 0.004, [s, 0, 0], [0, 0, 1], [0, 0, -1]);
        }
        if (!build) for (let y = 0.86; y < 1.6; y += 0.008) at('body', 0, y, 0.005, [0, 0, 1], [0, 0, -1]);
        for (const y of [0.91, 0.93, 0.96]) for (let x = -0.15; x < 0.16; x += 0.02) for (const e of [1, -1]) { const h = hit(x, y, 0.004, [0, 0, e]); if (h && g.attributes.color.getZ(h.face.a) > g.attributes.color.getX(h.face.a) + 0.2) bad.add(`trousers through the shirt at ${Math.round(y * 100)} cm`); }
        check(!bad.size, `${TOP_STYLES[topStyle]}, ${BOTTOM_STYLES[bottomStyle]}, build ${build}${fine ? '' : ', simple'}: ${[...bad].join(', ')}`); c.dispose();
      }
      await new Promise(r => setTimeout(r)); // the page stays alive
    }
    info.rays = rays;
  }
  if (part === 'counts') {
    const lm = T.info.landmarks.landmarks;
    info.landmarks = lm.length; check(lm.length >= 15, `landmarks ${lm.length} < 15`);
    check(T.signs.length === 2, `signs ${T.signs.length}`);
    check(T.trials.length === 3, `trials ${T.trials.length}`);
    check(T.renderer.getContext().getError() === 0, 'GL error');
    check(!window.__errors?.length, `page errors: ${window.__errors?.join(' | ')}`);
  }
  if (part === 'steps') {
    if (!lib?.from) fails.push('library steps missing');
    else {
      const dx = lib.to[0] - lib.from[0], dz = lib.to[1] - lib.from[1], fwd = Math.atan2(-dx, -dz);
      place(...lib.from);
      const up = hold(fwd, 24); check(Math.abs(up[up.length - 1] - lib.height) < 0.05, `library steps top ${up[up.length - 1].toFixed(2)}`);
      for (const off of [1.1, -1.1]) { const w = hold(fwd + off, 20); check(Math.min(...w) > lib.height - 0.05, `library landing drop near wall (${off})`); }
    }
  }
  if (part === 'library') { // in through the doors, up the stair of the book wall, over both bridges into the cone, up its curved stair to the top and down to the hall; then wander about with jumps
    const res = T.landmarks.byKey.library?.res, fr = res?.spots.frame; if (!fr) fails.push('no library');
    else {
      const down = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c })), step = () => { T.setState('play'); P.update(1 / 30); };
      const walk = pts => { down('keydown', 'KeyW'); for (const [u, v, y] of pts) { const [x, z] = fr.at(u, v); let d = 9; for (let n = 0; n < 900 && d > 0.35; n++) { st.camYaw = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); step(); d = Math.hypot(P.pos.x - x, P.pos.z - z); } check(d < 0.36 && (y === undefined || Math.abs(P.pos.y - res.floor - y) < 0.12), `stuck on the way to ${u}, ${v}: ${fr.uv(P.pos.x, P.pos.z).map(q => q.toFixed(1))} at ${(P.pos.y - res.floor).toFixed(2)}`); } down('keyup', 'KeyW'); };
      place(...lib.from); const [tu, tv] = fr.uv(...lib.to);
      const D = [2.65, 5.3, 7.95], C = [4.7, 8.1, 11.5, 14.9], arc = (r, a, b) => Array.from({ length: 11 }, (_, i) => a + (b - a) * i / 10).map(q => [36 + Math.cos(q) * r, 31 + Math.sin(q) * r]); // the galleries and the rings of the cone, over the floor of the hall
      walk([[tu, tv, 0], [66, 39.2, 0], [56, 36.5, 0], [44, 44.5, 0], [33, 54.7, 0], [26, 57, 0], [19.9, 58.6, 0], [17.1, 58.6, 0], [17.1, 52, D[0]], [15.4, 51.8, D[0]], [15.4, 63, D[0]], [15.4, 8, D[0]], [15.4, 51.8, D[0]], [17.1, 51.8, D[0]], [17.1, 45, D[1]], [15.4, 44.8, D[1]], [15.4, 31, D[1]], [22.6, 31, C[0]], [26.8, 34.8, C[0]], [28.7, 37.7, C[0]], [31.5, 38.8, C[0]], [32.4, 37.9, C[0]], [31.5, 38.8, C[0]], [28.7, 37.7, C[0]], [26.8, 34.8, C[0]], [22.6, 31, C[0]], [15.4, 31, D[1]], [15.4, 44.8, D[1]], [17.1, 44.8, D[1]], [17.1, 38.3, D[2]], [15.4, 38.2, D[2]], [15.4, 31, D[2]], [26.6, 31, C[1]], [28.8, 31.3, C[1]], ...arc(7.2, 3.15, 4.1), [31.9, 25.1, C[2]], ...arc(6.85, 4.25, 5.25), [39.5, 25.1, C[3]], ...arc(6.85, 5.25, 4.2), [31.9, 25.1, C[2]], ...arc(7.2, 4.1, 3.12), [28.8, 31.3, C[1]], ...arc(7.75, 3.0, 2.05), [32.4, 37.9, C[0]], ...arc(8.25, 1.95, 0.6), [44, 35, 0]]);
      down('keydown', 'KeyW'); let k = 11, worst = 9, out = 0; const rnd = () => (k = (k * 16807) % 2147483647) / 2147483647;
      for (const [u, v, y] of [[50, 38, 0], [20, 25, 0], [45, 50, 0], [15.4, 40, D[0]], [15.4, 40, D[1]], [15.4, 40, D[2]], [44, 31, C[0]], [44, 31, C[1]], [28.6, 32, C[2]], [30, 31, C[3]], [36, 23.8, C[2] + 3], [26.7, 70, 0], [59, 5, 0], [58, 30, 0]]) { const [x, z] = fr.at(u, v); P.go(x, z); P.pos.y = res.floor + y; for (let n = 0; n < 1200; n++) { if (n % 40 === 0) st.camYaw = rnd() * 6.28; if (rnd() < 0.012) P.jump(); step(); const [a, b] = fr.uv(P.pos.x, P.pos.z); if (!res.indoors(P.pos.x, P.pos.y, P.pos.z)) { if (!(a > 62 && b > 30 && b < 46)) { out++; info.escaped = [a, b, P.pos.y]; } break; } worst = Math.min(worst, P.pos.y - res.floor); } }
      down('keyup', 'KeyW'); check(!out, `left the hall other than by the door ${out} times`); check(worst > -0.05, `sank ${worst.toFixed(2)} m under the floor`);
      // on the lawn, round the cone: nobody falls in
      let low = 9; for (let a = 0; a < 12; a++) { const [x, z] = fr.at(36 + Math.cos(a / 2) * 16, 31 + Math.sin(a / 2) * 16); P.travel(x, z); down('keydown', 'KeyW'); st.camYaw = Math.atan2(-(res.spots.cone[0] - x), -(res.spots.cone[1] - z)); for (let n = 0; n < 200; n++) { if (n % 25 === 20) P.jump(); step(); low = Math.min(low, P.pos.y - res.surface(P.pos.x, P.pos.z)); } down('keyup', 'KeyW'); }
      check(low > -0.3, `fell ${low.toFixed(2)} m through the lawn by the cone`); T.step(5);
    }
  }
  if (INSIDE[part]) { // a building you can walk into: every room, up and down every stair, and what holds for all of them (tools/walk.js)
    const { inside } = await import('./walk.js'), { HALLWAYS } = await import('/src/landmarks/index.js'), o = INSIDE[part], R = T.landmarks.halls.find(h => h === T.landmarks.byKey[o.key]?.res || h.name === o.key);
    for (const b of await inside(T, R, { ...o, run: (await import(o.walk)).run, lines: HALLWAYS.filter(h => h.id.startsWith(o.key + '-')).map(h => h.line) })) check(false, b);
  }
  if (part === 'bikes') { // a bike stops at the doors of the Library, of Echo and of X, can turn round there, and does not appear indoors
    const X = await import('/src/landmarks/x.js'), res = T.landmarks.byKey.library.res, fr = res.spots.frame, echo = T.landmarks.byKey.echo.res, inEcho = () => echo.indoors(P.pos.x, P.pos.y, P.pos.z), down = (t, c) => dispatchEvent(new KeyboardEvent(t, { code: c })), inX = () => { const [w, v] = X.local(P.pos.x, P.pos.z); return w > 0 && w < X.HALL.w1 && v > X.HALL.v0 && v < X.HALL.v1; };
    const ride = to => { down('keydown', 'KeyW'); for (const [x, z] of to) for (let n = 0; n < 260 && Math.hypot(P.pos.x - x, P.pos.z - z) > 0.6; n++) { st.camYaw = Math.atan2(-(x - P.pos.x), -(z - P.pos.z)); T.setState('play'); if (n % 15) P.update(1 / 30); else T.step(1); } down('keyup', 'KeyW'); };
    for (const [name, from, to, back, inside] of [['Library', lib.from, [lib.to, fr.at(68, 39.5), fr.at(50, 37)], fr.at(80, 37), () => res.indoors(P.pos.x, P.pos.y, P.pos.z)], ['X front', X.at(-9, 50.7), [X.at(30, 50.7)], X.at(-9, 50.7), inX], ['X back', X.at(68, 50.7), [X.at(30, 50.7)], X.at(68, 50.7), inX], ['Echo', echo.at(33.45, -6), [echo.at(33.45, 0.5), echo.at(35.5, 8)], echo.at(33.45, -9), inEcho], ['Echo, east', echo.at(34.6, 42), [echo.at(34.6, 35), echo.at(35.8, 25)], echo.at(34.6, 44), inEcho]]) {
      if (P.mode === 'bike') P.dismount(); P.go(...from); P.mount(); T.step(2); ride(to); check(!inside() && P.mode === 'bike', `rode a bike into ${name}`); const a = P.pos.clone(); ride([back]); check(P.pos.distanceTo(a) > 3, `cannot ride away from ${name}`); P.dismount();
    }
    const press = (x, z, y) => { P.go(x, z); if (y) P.pos.y = y; T.step(3); down('keydown', 'KeyB'); down('keyup', 'KeyB'); T.step(2); const m = P.mode; if (m === 'bike') P.dismount(); return m; };
    check(press(...X.at(20, 50.7)) === 'walk', 'got a bike inside X'); check(press(...fr.at(50, 38), res.floor) === 'walk', 'got a bike inside the Library'); check(press(...echo.at(35.5, 10)) === 'walk', 'got a bike inside Echo'); check(press(...X.at(-12, 50.7)) === 'bike', 'no bike outside X');
    P.go(...X.at(-12, 50.7)); P.mount(); P.travel(...X.at(20, 50.7)); T.step(3); check(P.mode === 'walk', 'travelled into X on a bike');
  }
  if (part === 'crossings') { // over every bridge and ditch on foot and by bike, and never onto the water (tools/crossings.js)
    const r = (await import('./crossings.js')).run(); info.crossings = r.crossings; check(r.crossings > 60, `only ${r.crossings} crossings`); for (const b of r.bad) check(false, `crossing ${b.join(' ')}`);
  }
  if (part === 'roof') {
    for (const yaw of [-Math.PI / 2, 0, Math.PI]) { place(127, -402, 14); const w = hold(yaw, 45); check(Math.min(...w) > 8, `library roof fall (yaw ${yaw.toFixed(2)})`); }
  }
  if (part === 'aula') {
    place(-55, -290); const a0 = P.pos.clone(); hold(Math.atan2(-(-78 + 55), -(-344 + 290)), 70); // ~9 s at walking pace
    info.aulaDrive = +P.pos.distanceTo(a0).toFixed(1); check(info.aulaDrive > 20, `aula drive-through blocked (${info.aulaDrive} m)`);
  }
  if (part === 'edge') {
    // walk straight at the edge of campus from inside, all the way round: nobody may get across it
    if (!T.edge) fails.push('no edge');
    else {
      const E = T.edge, L = E.poly.length; let tried = 0, out = 0, told = false;
      for (let i = 0; i < L; i += 3) {
        const a = E.poly[i], b = E.poly[(i + 1) % L], n = Math.hypot(b[0] - a[0], b[1] - a[1]), mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2, nx = -(b[1] - a[1]) / n, nz = (b[0] - a[0]) / n;
        for (let d = 4; d < 40; d += 2) { const x = mx + nx * d, z = mz + nz * d; if (!E.inside(x, z) || !T.isFree(x, z)) continue;
          place(x, z); hold(Math.atan2(nx, nz), 20); tried++; if (!E.inside(P.pos.x, P.pos.z)) out++; if (/closed here/i.test(document.getElementById('toasts').innerText)) told = true; break; }
      }
      info.edge = { tried, out }; check(tried > 8, 'too few places tried'); check(!out, `left the map in ${out} places`); void told;
    }
  }
  // every gesture: in every way you can stand, sit or ride it either plays and ends in the pose it began with, or does nothing (the neck, head and eyelids move by themselves)
  if (part === 'emotes') {
    const key = code => dispatchEvent(new KeyboardEvent('keydown', { code })), strip = document.getElementById('emotes'), bones = P.character.mesh.skeleton.bones, pose = () => bones.filter((b, i) => i < 3 || i > 5).flatMap(b => b.quaternion.toArray()).concat(bones[0].position.toArray()), names = [...strip.querySelectorAll('.l')].map(e => e.textContent);
    const lowest = () => { P.rig.updateMatrixWorld(true); return Math.min(...[14, 17].map(i => bones[i].matrixWorld.elements[13])) - P.pos.y; }, off = (a, b) => Math.max(...a.map((v, i) => Math.abs(v - b[i])));
    check(names.length === 9 && names.every(Boolean), 'not nine gestures in the strip'); T.freeCam = null; let at = [4, -14]; for (let k = 0; k < 4000; k++) { const r = 20 + Math.sqrt(k) * 3, x = Math.cos(k * 2.4) * r, z = Math.sin(k * 2.4) * r; if (T.ground.grass(x, z) && T.crowd.open(x, z, 1) && T.crowd.trackDist(x, z) > 15 && !T.roads.on(x, z, 6)) { at = [x, z]; break; } } place(...at); // a quiet lawn: a tram or a bus would make you stand up
    const bench = T.props.seats.find(s => s.kind === 'bench' && T.edge.inside(s.x, s.z) && T.crowd.trackDist(s.x, s.z) > 15), hands = () => { P.rig.updateMatrixWorld(true); const h = i => bones[i].matrixWorld.elements; return [8, 11].map(i => [h(i)[13] - h(4)[13], Math.hypot(h(i)[12] - h(4)[12], h(i)[13] - h(4)[13], h(i)[14] - h(4)[14])]); }; // of each hand: its height over the neck, and how far from it
    for (const [mode, enter] of [['walk', () => {}], ['sitGround', () => P.sitGround()], ['sit', () => P.sitAt(bench)], ['bike', () => P.mount()]]) for (let k = 1; k < 9; k++) {
      P.go(...at); if (P.mode === 'bike') P.dismount(); T.step(30); enter(); T.step(30); const can = P.emote(k); st.emote = null; if (can) key(`Digit${k + 1}`); check(!!st.emote === can, `${names[k]}: key ${k + 1} does ${can ? 'nothing' : 'something'} (${mode})`); info[mode] = (info[mode] || 0) + (can ? 1 : 0); if (!can) continue;
      let far = 0, low = 9, n = 0; const p0 = pose(); for (; st.emote && n < 330; n++) { T.step(1); const q = pose(); check(q.every(Number.isFinite), `${names[k]}: broken (${mode})`); far = Math.max(far, off(p0, q)); low = Math.min(low, lowest());
        if (n === 26) { const [l, r] = hands(); check([null, l[0] > 0.05 && r[0] > 0.05, l[0] < -0.05 && r[0] < -0.05, true, l[0] < -0.2 && r[0] < -0.2, l[0] < -0.1 && r[0] < -0.1, r[1] < 0.3, r[0] < 0.05 && r[0] > -0.35, true][k], `${names[k]}: the hands are in the wrong place (${mode}, ${l[0].toFixed(2)} ${r[0].toFixed(2)} ${r[1].toFixed(2)})`); } }
      check(!st.emote, `${names[k]} never ends (${mode})`); check(far > 0.15, `${names[k]} does not show (${mode})`); if (mode === 'walk') check(low > 0.05, `${names[k]}: a foot ${(low * 100).toFixed(0)} cm from the ground`); T.step(20); check(off(p0, pose()) < 0.12, `${names[k]} leaves the body bent (${mode}, ${off(p0, pose()).toFixed(2)})`);
    }
    if (P.mode === 'bike') P.dismount(); P.go(...at); T.step(20); key('Digit4'); T.step(20); check(st.emote?.k === 3, 'no dance'); hold(0, 10); check(!st.emote, 'dances on while walking'); key('KeyG'); check(st.waveT > 1 && !strip.classList.contains('hidden'), 'G does not wave and show the strip'); T.step(400); check(strip.classList.contains('hidden'), 'the strip stays'); // 6 s, on a phone 12 s
    check(!window.__errors?.length, `errors: ${window.__errors}`);
  }
  // in a game: the controls stay on the screen, the card explains, goes by itself and comes back with H
  if (part === 'sports') {
    const key = code => dispatchEvent(new KeyboardEvent('keydown', { code })), $ = i => document.getElementById(i), open = i => !$(i).classList.contains('hidden'); const seen = JSON.parse(localStorage.getItem('campusDelft.sports.v1') || '{}'); localStorage.removeItem('campusDelft.sports.v1');
    for (const i of [0, 1, 2]) { const p = T.sports.plans[i], [x, z] = p.f.world(0, -9); place(x, z); T.step(30); for (let n = 0; n < 60 && !p.game; n++) T.step(2); T.sports.join(p); T.step(5); const k = T.sports.playing; check(k, `cannot join game ${i}`); if (!k) continue;
      check(open('sport-keys') && $('sport-keys').innerText.length > 20, `${k}: no controls`); if (window.__explained?.has(k) || seen[k] >= 2) T.sports.explain(true); (window.__explained ||= new Set()).add(k); /* it comes by itself the first times only */ check(open('sport-how') && $('sport-how').querySelectorAll('li').length === 3, `${k}: no explanation`); T.step(200); check(open('sport-how'), `${k}: the explanation went by itself before you played`);
      for (let n = 0; n < 4; n++) { T.sports.press(); T.step(25); } check(!open('sport-how'), `${k}: the explanation stays`); if (T.sports.playing) { key('KeyH'); check(open('sport-how') && !open('panel-help'), `${k}: H does not explain`); key('KeyH'); check(!open('sport-how'), `${k}: H does not close it`); }
      T.sports.leave(); T.step(3); check(!open('sport-keys') && !open('sport-how') && !document.body.classList.contains('explaining'), `${k}: controls left behind`); }
    check(!window.__errors?.length, `errors: ${window.__errors}`);
  }
  // the big map: the whole campus is on it, it zooms and moves under the hand, a click lands where you point, and nothing else in the game zooms along
  if (part === 'map') {
    const auto = T.settings.quality; T.settings.quality = 'high'; // on 'auto' a slow moment lowers the sharpness by itself, which has nothing to do with the map
    const M = T.map, B = document.getElementById('bigmap'), panel = document.getElementById('panel-map'), opened = () => !panel.classList.contains('hidden'), tick = ms => new Promise(r => setTimeout(r, ms));
    const key = code => dispatchEvent(new KeyboardEvent('keydown', { code })), open = () => { T.setState('play'); if (opened()) key('KeyM'); key('KeyM'); }, rect = () => B.getBoundingClientRect(), W = (x, y) => M.bigToWorld(x, y);
    const V = (x, z) => { const r = rect(), o = W(0, 0), u = W(r.width, 0), v = W(0, r.height), f = (p, n) => ((x - o[0]) * (p[0] - o[0]) + (z - o[1]) * (p[1] - o[1])) / ((p[0] - o[0]) ** 2 + (p[1] - o[1]) ** 2) * n; return [f(u, r.width), f(v, r.height)]; }; // metres to the map
    const scale = () => { const a = W(0, 0), b = W(100, 0); return 100 / Math.hypot(a[0] - b[0], a[1] - b[1]); }, off = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]);
    const send = (type, x, y, more = {}) => { const r = rect(); B.dispatchEvent(new (type === 'wheel' ? WheelEvent : type === 'click' ? MouseEvent : PointerEvent)(type, { bubbles: true, cancelable: true, clientX: r.left + x, clientY: r.top + y, pointerId: 1, pointerType: 'mouse', ...more })); };
    const others = () => JSON.stringify([st.zoom, T.camera.fov, T.renderer.getPixelRatio(), visualViewport.scale, document.querySelector('#mini canvas').width]); place(0, 0); for (let i = 0, f = 0; i < 80 && Math.abs(f - T.camera.fov) > 1e-6; i++) { f = T.camera.fov; T.step(4); } const before = others();
    open(); check(opened(), 'the map does not open'); const w = rect().width, h = rect().height, whole = scale();
    const lost = T.edge.poly.filter(p => { const [x, y] = V(...p); return x < 0 || y < 0 || x > w || y > h; }).length; check(!lost, `${lost} corners of the campus are not on the map`);
    const r0 = rect(), px = Math.round(r0.left + w * 0.3) - r0.left, py = Math.round(r0.top + h * 0.4) - r0.top, at = W(px, py); let worst = 0; for (let i = 0; i < 40; i++) { send('wheel', px, py, { deltaY: -100 }); worst = Math.max(worst, off(at, W(px, py))); } // a wheel knows whole pixels only
    check(worst < 0.05, `zooming moves the spot under the pointer by ${worst.toFixed(2)} m`); check(scale() > 4.5 && scale() < 5.5, `closest: ${scale().toFixed(2)} pixels to the metre`);
    const a = W(200, 200), pos = [P.pos.x, P.pos.z]; send('pointerdown', 200, 200); for (let i = 1; i < 9; i++) send('pointermove', 200 + i * 10, 200 + i * 5); send('pointerup', 280, 240); send('click', 280, 240);
    check(off(a, W(280, 240)) < 0.05, 'the map does not follow the hand'); check(opened() && off(pos, [P.pos.x, P.pos.z]) < 0.01, 'a drag travelled');
    for (let i = 0; i < 40; i++) { send('pointerdown', 300, 200); send('pointermove', 100, 100); send('pointerup', 100, 100); } const [ex, ez] = W(w / 2, h / 2), [vx, vy] = (open(), V(ex, ez)); check(vx > 0 && vy > 0 && vx < w && vy < h, 'the map can be dragged off the campus');
    check(Math.abs(scale() - whole) < 1e-6, 'opening the map again does not show everything'); for (let i = 0; i < 9; i++) send('wheel', 100, 100, { deltaY: 100 }); check(Math.abs(scale() - whole) < 1e-6, 'the map zooms out past the campus');
    const T1 = { pointerType: 'touch' }, T2 = { pointerType: 'touch', pointerId: 2 }, mid = W(200, 150); send('pointerdown', 180, 150, T1); send('pointerdown', 220, 150, T2); for (let i = 1; i <= 10; i++) { send('pointermove', 180 - i * 8, 150, T1); send('pointermove', 220 + i * 8, 150, T2); } send('pointerup', 100, 150, T1); send('pointerup', 300, 150, T2);
    check(Math.abs(scale() / whole - 5) < 0.1, `a pinch zooms ${(scale() / whole).toFixed(2)} times, not 5`); check(off(mid, W(200, 150)) < 1, 'a pinch moves the map'); check(opened(), 'a pinch travelled');
    const spots = [[-100, -100], [250, 40], [-300, -760], [420, 900], [-60, 420], [150, 700], [-560, -300], [330, 330]], far = []; let tried = 0;
    for (const [x0, z0] of spots) { let q = null; for (let k = 0; k < 400 && !q; k++) { const r = Math.sqrt(k) * 3, x = x0 + Math.cos(k * 2.4) * r, z = z0 + Math.sin(k * 2.4) * r; if (T.edge.inside(x, z) && off(T.edge.nearest(x, z, 8), [x, z]) < 0.01 && T.isFree(x, z) && !T.cover.wet(x, z) && !T.crowd.hit(x, z, 0.45)) q = [x, z]; } if (!q) continue;
      open(); for (let i = 0; i < 25; i++) send('wheel', ...V(...q), { deltaY: -100 }); const s = V(...q); send('pointerdown', ...s); send('pointerup', ...s); send('click', ...s); tried++; const d = off(q, [P.pos.x, P.pos.z]); if (d > 0.5 || opened()) far.push(`${q.map(Math.round)}: ${d.toFixed(1)} m off`); T.step(4); await tick(20); }
    check(tried > 5, 'too few places to travel to'); check(!far.length, `travelled wrong: ${far.join('; ')}`); if (opened()) key('KeyM'); T.setState('play'); T.step(4);
    check(others() === before, `something else zoomed along: ${before} ${others()}`); const z0 = st.zoom; document.getElementById('view').dispatchEvent(new WheelEvent('wheel', { deltaY: 100, bubbles: true, cancelable: true })); check(st.zoom > z0, 'the wheel no longer moves the camera'); st.zoom = z0;
    check(!window.__errors?.length, `errors: ${window.__errors}`); info.map = { whole: +whole.toFixed(3), tried };
    T.settings.quality = auto;
  }
  // nothing may stand in a road, on a cycle path or on a footpath: walk all of them, across their full width
  if (part === 'clear') {
    const got = new Map(), pts = p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; }; let m = 0;
    for (const p of T.data.paths) { if (p.k === 'walk') continue; const q = pts(p.p); for (let i = 1; i < q.length; i++) {
      const [a, b] = [q[i - 1], q[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, w = p.w / 2 - 0.05; m += L;
      for (let t = 0; t <= L; t += 0.6) for (let o = -w; o <= w + 0.01; o += Math.max(0.3, w * 2 / Math.ceil(w * 2 / 0.6))) {
        const x = a[0] + ux * t - uz * o, z = a[1] + uz * t + ux * o, c = T.crowd.hit(x, z, 0.12); if (c && !c.edge && !got.has(c)) got.set(c, ['thing', p.k, +c.r.toFixed(2), +c.h.toFixed(1), Math.round(x), Math.round(z), p.id]);
        for (const k of T.trees.trunks.at(x, z)) if (!got.has(k) && Math.hypot(k[0] - x, k[1] - z) < 0.12 + k[2]) got.set(k, ['tree', p.k, 0, 0, Math.round(x), Math.round(z), p.id]);
      } } }
    info.km = Math.round(m / 100) / 10; info.found = got.size; info.list = [...got.values()].slice(0, 30); check(!got.size, `${got.size} things stand on roads or paths`);
  }
  // no invisible walls: raised ground only at its own building, and every path can be walked. paths:<k>/<n> does one share
  if (part === 'walls') {
    const E = T.edge.poly, xs = E.map(p => p[0]), zs = E.map(p => p[1]), boxes = Object.values(T.landmarks.byKey).map(l => l.rec.box), got = [];
    for (let x = Math.min(...xs); x < Math.max(...xs); x += 0.9) for (let z = Math.min(...zs); z < Math.max(...zs); z += 0.9) {
      if (!T.landmarks.surfaces.some(f => { const h = f(x, z); return h !== null && h > T.heightAt(x, z) + 0.3; })) continue;
      if (!boxes.some(b => x > b[0] - 7 && x < b[2] + 7 && z > b[1] - 7 && z < b[3] + 7)) got.push([Math.round(x), Math.round(z)]);
    }
    info.found = got.length; info.list = got.slice(0, 10); check(!got.length, `raised ground away from any building in ${got.length} places`);
  }
  if (part.startsWith('paths:')) {
    const [k, n] = part.slice(6).split('/').map(Number), got = []; let tried = 0; for (const v of T.traffic?.vehicles || []) v.body.on = false; // cars come and go T.setState('play');
    T.data.paths.forEach((p, i) => { if (i % n !== k) return; const q = p.p;
      for (let j = 2; j < q.length; j += 2) { const ax = q[j - 2], az = q[j - 1], L = Math.hypot(q[j] - ax, q[j + 1] - az); if (L < 4) continue; const ux = (q[j] - ax) / L, uz = (q[j + 1] - az) / L;
        for (let t = 1; t < L - 2.5; t += 7) { const x = ax + ux * t, z = az + uz * t, ok = d => T.isFree(x + ux * d, z + uz * d) && T.edge.inside(x + ux * d, z + uz * d); if (![-1, 0, 1, 2, 3].every(ok)) continue;
          if (p.k === 'walk' && [0, 1, 2, 3].some(d => T.crowd.hit(x + ux * d, z + uz * d, 0.45))) continue; // posts and signs do stand on pavements
          P.pos.set(x, Math.max(T.heightAt(x, z), ...T.landmarks.surfaces.map(f => f(x, z) ?? 0)), z); st.mode = 'walk'; st.vx = st.vz = st.vy = 0; st.yaw = st.camYaw = Math.atan2(-ux, -uz);
          dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' })); for (let u = 0; u < 20; u++) P.update(0.05); dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }));
          tried++; const m = Math.hypot(P.pos.x - x, P.pos.z - z); if (m < 0.8) got.push([Math.round(x), Math.round(z), p.k, p.id, +m.toFixed(1)]); } } });
    for (const v of T.traffic?.vehicles || []) v.body.on = v.on;
    info.tried = tried; info.found = got.length; info.list = got.slice(0, 25); check(!got.length, `${got.length} of ${tried} spots on paths cannot be walked`);
  }
  // every text has a Dutch version: the page, _t('...') in the sources, the places, the choices of your student
  if (part === 'lang') {
    const urls = performance.getEntriesByType('resource').map(r => r.name).filter(n => /\/src\/.*\.js/.test(n)), find = k => urls.find(n => n.includes(`/src/${k}.js`));
    const NL = (await import(find('nl'))).default, L = await import(find('lang')), I = await import(find('info')), C = await import(find('character')), keys = new Set(L.pageTexts().filter(k => /[A-Za-z]{2}/.test(k.replace(/<span class="key">[^<]*<\/span>/g, '')))); // not the bare key caps
    for (const u of urls.filter(n => !/\/(nl|lang)\.js/.test(n))) { const s = await (await fetch(u)).text(); for (const m of s.matchAll(/_t\(([^\n]*)/g)) for (const q of m[1].split(/\)\)|, \{|\}\)/)[0].matchAll(/'((?:[^'\\]|\\.)*)'/g)) if (/[A-Za-z]{2}/.test(q[1]) && !/^( on|\.sub|[a-z]+(-[a-z]+)*)$/.test(q[1])) keys.add(q[1].replace(/\\'/g, "'")); }
    for (const st of T.guide.STEPS) { keys.add(st.t); keys.add(st.d); if (st.panel) keys.add(st.panel[1]); }
    for (const p of Object.values(I.PLACES)) [p.name, p.full, ...p.lines].forEach(k => keys.add(k)); for (const l of [C.HAIR_STYLES, C.TOP_STYLES, C.BOTTOM_STYLES, C.BUILDS, C.HEIGHTS, C.BEARDS, C.EXTRAS]) l.forEach(k => keys.add(k)); for (const d of T.challenges.ducks) keys.add(d.hint); for (const t of T.challenges.trials) keys.add(t.name);
    const miss = [...keys].filter(k => k && NL[k] === undefined), holes = Object.entries(NL).filter(([a, b]) => [...a.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join() !== [...b.matchAll(/\{\w+\}/g)].map(m => m[0]).sort().join()).map(e => e[0]);
    info.keys = keys.size; info.miss = miss.slice(0, 30); info.holes = holes; check(!miss.length, `${miss.length} texts have no Dutch version`); check(!holes.length, `${holes.length} Dutch texts miss a {part}`);
  }
  if (part === 'bench') { place(4, -14); info.bench = await T.bench(30); }
  // sweep:<key>: walk into a landmark from four sides and back out. Fails on any frame below the ground (fell
  // through) or when the player cannot walk back out the way they came (stuck).
  // random:<seed>: 12 random spots in the campus core, each walked out in a random direction and back
  if (part.startsWith('random:')) {
    let seed = +part.slice(7) || 1; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    info.spots = 0;
    for (let k = 0; k < 12; k++) {
      const x = -430 + rnd() * 850, z = -520 + rnd() * 1080, yaw = rnd() * Math.PI * 2;
      place(x, z); const start = P.pos.clone(); let low = Infinity;
      const walk = (yw, n) => { st.yaw = st.camYaw = yw; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
        for (let i = 0; i < n; i++) { T.setState('play'); T.step(4); low = Math.min(low, P.pos.y - T.heightAt(P.pos.x, P.pos.z)); }
        dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); };
      walk(yaw, 10); const far = P.pos.clone(); walk(yaw + Math.PI, 10);
      const out = start.distanceTo(far), back = P.pos.distanceTo(far);
      check(low > -0.3, `below ground (${low.toFixed(2)}) near ${Math.round(x)},${Math.round(z)}`);
      check(out < 1 || back > Math.min(2, out * 0.6), `stuck near ${Math.round(far.x)},${Math.round(far.z)} (out ${out.toFixed(1)}, back ${back.toFixed(1)})`);
      info.spots++;
    }
  }
  if (part.startsWith('sweep:')) {
    const key = part.slice(6), L = T.landmarks.byKey[key];
    if (!L) fails.push(`no landmark ${key}`);
    else {
      const [x0, z0, x1, z1] = L.rec.box, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, hx = (x1 - x0) / 2 + 4, hz = (z1 - z0) / 2 + 4;
      info.approaches = [];
      for (const [ox, oz] of [[-hx, 0], [hx, 0], [0, -hz], [0, hz]]) {
        let k = 1; while (k > 0.5 && T.ground.water(cx + ox * k, cz + oz * k)) k -= 0.01; // start on the bank, not in a canal
        place(cx + ox * k, cz + oz * k);
        const start = P.pos.clone(), inYaw = Math.atan2(ox, oz);              // facing the centre
        let low = Infinity;
        const walk = (yaw, n) => { st.yaw = st.camYaw = yaw; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
          for (let i = 0; i < n; i++) { T.setState('play'); T.step(4); low = Math.min(low, P.pos.y - T.heightAt(P.pos.x, P.pos.z)); }
          dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); };
        walk(inYaw, 14); const deep = P.pos.clone(); walk(inYaw + Math.PI, 14);
        const back = P.pos.distanceTo(deep), inward = start.distanceTo(deep);
        info.approaches.push({ from: [Math.round(start.x), Math.round(start.z)], inward: +inward.toFixed(1), back: +back.toFixed(1), low: +low.toFixed(2) });
        check(low > -0.3, `${key}: below ground (${low.toFixed(2)}) from ${Math.round(start.x)},${Math.round(start.z)}`);
        let room = 0; while (room < 4 && !T.ground.water(deep.x + Math.sin(inYaw) * room, deep.z + Math.cos(inYaw) * room)) room += 0.2; // a canal behind you stops you too
        check(inward < 1 || back > Math.min(2, inward * 0.6, room - 0.8), `${key}: stuck after walking ${inward.toFixed(1)} m in from ${Math.round(start.x)},${Math.round(start.z)}`);
      }
    }
  }
  return { part, ok: !fails.length, fails, info };
}
