// tools/smoke.js: a regression check to run in the browser console of a loaded page (after ?play). Each part takes
// a few seconds (a frame is simulated and drawn every step), so run them one by one:
//   const S = await import('/tools/smoke.js'); await S.smoke('counts'); await S.smoke('steps'); ...
// Parts: counts, steps, roof, aula, edge, clear, bench. Each returns { ok, fails, info }.
export const PARTS = ['counts', 'steps', 'roof', 'aula', 'edge', 'clear', 'bench'];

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
  if (part === 'roof') {
    for (const yaw of [-Math.PI / 2, 0, Math.PI]) { place(120, -395, 14); const w = hold(yaw, 45); check(Math.min(...w) > 8, `library roof fall (yaw ${yaw.toFixed(2)})`); }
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
  // nothing may stand in a road, on a cycle path or on a footpath: walk all of them, across their full width
  if (part === 'clear') {
    const got = new Map(), pts = p => { const o = []; for (let i = 0; i < p.length; i += 2) o.push([p[i], p[i + 1]]); return o; }; let m = 0;
    for (const p of T.data.paths) { const q = pts(p.p); for (let i = 1; i < q.length; i++) {
      const [a, b] = [q[i - 1], q[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, w = p.w / 2 - 0.05; m += L;
      for (let t = 0; t <= L; t += 0.6) for (let o = -w; o <= w + 0.01; o += Math.max(0.3, w * 2 / Math.ceil(w * 2 / 0.6))) {
        const x = a[0] + ux * t - uz * o, z = a[1] + uz * t + ux * o, c = T.crowd.hit(x, z, 0.12); if (c && !c.edge && !got.has(c)) got.set(c, ['thing', p.k, +c.r.toFixed(2), +c.h.toFixed(1), Math.round(x), Math.round(z), p.id]);
        for (const k of T.trees.trunks.at(x, z)) if (!got.has(k) && Math.hypot(k[0] - x, k[1] - z) < 0.12 + k[2]) got.set(k, ['tree', p.k, 0, 0, Math.round(x), Math.round(z), p.id]);
      } } }
    info.km = Math.round(m / 100) / 10; info.found = got.size; info.list = [...got.values()].slice(0, 30); check(!got.size, `${got.size} things stand on roads or paths`);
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
        place(cx + ox, cz + oz);
        const start = P.pos.clone(), inYaw = Math.atan2(ox, oz);              // facing the centre
        let low = Infinity;
        const walk = (yaw, n) => { st.yaw = st.camYaw = yaw; dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }));
          for (let i = 0; i < n; i++) { T.setState('play'); T.step(4); low = Math.min(low, P.pos.y - T.heightAt(P.pos.x, P.pos.z)); }
          dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' })); };
        walk(inYaw, 14); const deep = P.pos.clone(); walk(inYaw + Math.PI, 14);
        const back = P.pos.distanceTo(deep), inward = start.distanceTo(deep);
        info.approaches.push({ from: [Math.round(start.x), Math.round(start.z)], inward: +inward.toFixed(1), back: +back.toFixed(1), low: +low.toFixed(2) });
        check(low > -0.3, `${key}: below ground (${low.toFixed(2)}) from ${Math.round(start.x)},${Math.round(start.z)}`);
        check(inward < 1 || back > Math.min(2, inward * 0.6), `${key}: stuck after walking ${inward.toFixed(1)} m in from ${Math.round(start.x)},${Math.round(start.z)}`);
      }
    }
  }
  return { part, ok: !fails.length, fails, info };
}
