// tools/traffic.js: let traffic, trams and students run for a while without drawing, and look for trouble: vehicles
// overlapping each other, a person or a tram, standing on the pavement, or stuck. drive(seconds, x, z, { hour, stand })
export function drive(seconds, x, z, { hour = 13, stand = false } = {}) {
  const T = window.toolkit, P = T.player, V = T.traffic.vehicles, r = { crash: 0, person: 0, tram: 0, off: 0, moved: 0, stuckMax: 0, ex: [], errors: window.__errors.length }, seenC = new Set(), stuck = [];
  P.pos.set(x, 0, z); P.state.mode = 'walk'; const dt = 0.05, t0 = performance.now(), cam = T.camera; cam.position.set(x, 2, z); cam.lookAt(x + 30, 1, z); cam.updateMatrixWorld();
  let held = 0; const pair = (a, b, m) => { for (const o of a.parts || [[0, 0]]) for (const q of b.parts || [[0, 0]]) if (Math.hypot(a.x + o[0] - b.x - q[0], a.z + o[1] - b.z - q[1]) < m) return true; return false; };
  for (let k = 0; k < seconds / dt; k++) {
    T.clock.skip(dt); T.tram.update(dt, P, T.crowd); T.people.update(dt, P.pos, hour, P.pos); T.traffic.update(dt, P.pos, cam, hour, P.pos); if (!stand) { P.pos.x += 0; }
    if (T.tram.lines.some(l => !l.to)) held += dt; // seconds that a line stood still for somebody
    if (k % 6) continue; const on = V.filter(v => v.on && Math.hypot(v.x - x, v.z - z) < 380);
    for (let i = 0; i < on.length; i++) { const a = on[i]; r.moved += a.v * dt * 6; if (a.stuck > r.stuckMax) r.stuckMax = a.stuck; if (a.stuck > 25 && !stuck.includes(a)) { stuck.push(a); r.ex.push(['stuck', Math.round(a.x), Math.round(a.z), a.bus?.ref || a.type, a.who?.kind || (a.who ? 'thing' : ''), a.T.ev.filter(e => Math.abs(e.s - a.s) < 14).map(e => e.kind).join()]); }
      for (let j = i + 1; j < on.length; j++) { const b = on[j], id = i * 1000 + j; if (Math.hypot(a.x - b.x, a.z - b.z) < 13 && pair(a.body, b.body, a.hw + b.hw - 0.25)) { if (!seenC.has(id)) { seenC.add(id); r.crash++; r.ex.push(['crash', Math.round(a.x), Math.round(a.z), a.bus?.ref || 'car', b.bus?.ref || 'car', +a.v.toFixed(1), +b.v.toFixed(1)]); } } }
      for (const b of T.crowd.bodies) if (b.on && b.kind !== 'car' && Math.hypot(a.x - b.x, a.z - b.z) < 9 && pair(a.body, b, a.hw + b.r - 0.2)) { r.person++; if (r.ex.length < 30) r.ex.push(['person', b.kind, Math.round(a.x), Math.round(a.z), +a.v.toFixed(1)]); }
      if (a.body.parts.some(o => T.crowd.inBox(a.x + o[0], a.z + o[1], a.hw - 0.3))) { r.tram++; if (r.ex.length < 30) r.ex.push(['tram', Math.round(a.x), Math.round(a.z), a.bus?.ref || 'car', +a.v.toFixed(1)]); }
      if (!T.data.paths.some(() => false) && !a.bus && !T.roads.on(a.x, a.z, 0.4, ['road'])) { r.off++; if (r.off < 6) r.ex.push(['off', Math.round(a.x), Math.round(a.z)]); } }
  }
  r.moved = Math.round(r.moved); r.on = V.filter(v => v.on).length; r.tramHeld = Math.round(held); r.stuckMax = Math.round(r.stuckMax); r.ms = Math.round(performance.now() - t0); r.ex = r.ex.slice(0, 24); return r;
}
