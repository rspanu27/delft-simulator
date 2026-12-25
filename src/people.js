// people.js: students on campus. A small pool of people lives around the player: they walk the paths (keeping to the
// right), cycle, stand and talk, sit on benches and lie on the lawns, more in the middle of the day and fewer at night,
// most of them around the main places (MAIN) and only a few elsewhere. Each is one draw call (character.js), only drawn
// within 130 m, and only casts a shadow up close. People with a role (players, the host at X, tram passengers) are not in here.
//
// Walkers and cyclists follow a route over the real path network, but nobody is on rails: crowd.js steers each one
// round the others, round you and round whatever stands in the way. Somebody who cannot get through for a few seconds
// looks for another route (route.js, with the blocked spot made expensive), and turns back if there is none.
// Nobody stops, sits or lies on the tram tracks.
import * as THREE from 'three';
import { createCharacter, randomLook } from './character.js';
import { strideOf } from './rig.js';
import { rideBike } from './bike.js';
import { closest } from './geom.js';

const WALK = 1.35, BIKE = 4.4, SEE = 130, SHADOW = 45, FAR = 190;
const BIKE_COLORS = ['#1f1f22', '#2f4f7a', '#7a2f2f', '#d9d4c8', '#3f5f3f', '#5a5a5e'];
// where it is busy: Aula and Library, Mekelpark from Applied Sciences down to Civil Engineering, the square at the shop, Echo, Pulse and IDE, X
const MAIN = [[-10, -340, 100], [90, -380, 80], [-50, -190, 70], [10, -10, 80], [60, 110, 80], [172, -125, 45], [262, -40, 75], [-215, -270, 75], [130, 405, 85]];
export const busy = (x, z) => { let m = 0; for (const [a, b, r] of MAIN) m = Math.max(m, 1 - (Math.hypot(x - a, z - b) - r) / 80); return Math.max(0, Math.min(1, m)); }; // 1 in a main place, 0 from 80 m outside it
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

export function buildPeople({ router, heightAt, surfaces, props, ground, crowd, isFree, indoors = () => false, count, fine = true }) {
  const group = new THREE.Group(), pool = [], nearTram = (x, z, r) => crowd.trackDist(x, z) < r;
  const throughHall = l => { for (let i = 1; i < l.length; i++) { const [a, b] = [l[i - 1], l[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4); for (let k = 0; k <= n; k++) if (indoors(a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n, 0.2)) return true; } return false; }; // nobody cycles through the corridor of X or through Echo
  const groundY = (x, z, y) => { let g = heightAt(x, z); for (const f of surfaces) { const h = f(x, z); if (h !== null && h <= y + 0.6 && h > g) g = h; } return g; };
  for (let i = 0; i < count; i++) {
    const char = createCharacter(randomLook(), { fine }), rig = new THREE.Group(); rig.add(char.root); rig.visible = false; group.add(rig);
    pool.push({ i, char, rig, bike: null, active: false, kind: 'walk', line: null, len: null, s: 0, speed: 0, yaw: 0, phase: Math.random(), dist: 0, seat: null, timer: 0, stuck: 0, tries: 0, think: Math.random() * 0.15, look: 0, halt: 0,
      body: crowd.body({ on: false }) });
  }
  const density = h => (h >= 8 && h < 18 ? 1 : h >= 7 && h < 8 ? 0.55 : h >= 18 && h < 21 ? 0.6 : h >= 21 ? 0.25 : 0.1);

  // ---- routes
  const measure = l => { const d = [0]; for (let i = 1; i < l.length; i++) d.push(d[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); return d; };
  const at = (p, s) => { const l = p.line, d = p.len; s = Math.max(0, Math.min(d[d.length - 1], s)); let i = 1; while (i < d.length - 1 && d[i] < s) i++; const a = l[i - 1], b = l[i], L = d[i] - d[i - 1] || 1e-6, t = (s - d[i - 1]) / L; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, (b[0] - a[0]) / L, (b[1] - a[1]) / L]; };
  // open the whole way (some mapped paths run through closed buildings), and never along the tram tracks, only across
  const clear = l => {
    let along = 0;
    for (let i = 1; i < l.length; i++) { const a = l[i - 1], b = l[i], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 2); for (let k = 1; k <= n; k++) { const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n; if (!isFree(x, z)) return false; if (nearTram(x, z, 1.7)) { along += L / n; if (along > 9) return false; } else along = 0; } }
    return true;
  };
  const follow = (p, line, fresh = false) => { if (fresh || !p.home) { p.home = line[0]; p.avoid = []; } p.line = line; p.len = measure(line); p.s = 0; p.stuck = 0; };

  function place(p, x, z, yaw) { p.body.x = x; p.body.z = z; p.body.y = groundY(x, z, heightAt(x, z) + 0.3); p.body.vx = p.body.vz = 0; p.yaw = yaw; p.rig.position.set(x, p.body.y, z); p.rig.rotation.y = yaw; }
  const here = (x, z) => Math.random() < 0.15 + 0.85 * busy(x, z); // away from the main places, few turn up
  function spawn(p, focus) {
    p.dist = 0; p.seat = null; p.tries = 0; p.stuck = 0; p.halt = 0; p.body.parts = null; p.body.r = 0.29;
    if (p.bike) { p.rig.remove(p.bike.group); p.bike = null; }
    if (Math.random() < 0.5) p.char.setLook(randomLook());                       // someone new
    const roll = Math.random();
    if (roll < 0.24 && pool.filter(q => q.active && q.kind !== 'walk' && q.kind !== 'bike').length < count * 0.3) { // sit on a free bench near the player, on a lawn, or stand and talk
      const seats = props.seats.filter(s => !s.busy && s.kind === 'bench' && isFree(s.x, s.z) && Math.hypot(s.x - focus.x, s.z - focus.z) < 110 && Math.hypot(s.x - focus.x, s.z - focus.z) > 3 && !nearTram(s.x, s.z, 2.6)); // not the bench you sit on
      if (seats.length && Math.random() < 0.45) {
        const s = seats[Math.floor(Math.random() * seats.length)]; if (!here(s.x, s.z)) return false;
        s.busy = p; p.seat = s; p.kind = 'sit'; p.timer = 40 + Math.random() * 80; place(p, s.x, s.z, s.yaw); return true;
      }
      for (let k = 0; k < 20; k++) {
        const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 80, x = focus.x + Math.cos(a) * r, z = focus.z + Math.sin(a) * r;
        if (!ground.grass(x, z) || !crowd.open(x, z, 0.9) || nearTram(x, z, 6) || !here(x, z)) continue;   // lawns only, never one under a building outline
        if (crowd.bodies.some(b => b.on && Math.hypot(b.x - x, b.z - z) < 2)) continue;
        const yaw = Math.random() * Math.PI * 2, mate = Math.random() < 0.5 && pool.find(q => !q.active && q !== p);
        if (mate) { // two friends, standing face to face or sitting side by side
          const stand = Math.random() < 0.6, d = stand ? 0.62 : 0.55, fx = stand ? -Math.sin(yaw) : Math.cos(yaw), fz = stand ? -Math.cos(yaw) : -Math.sin(yaw);
          for (const [q, sd] of [[p, 1], [mate, -1]]) { if (q.bike) { q.rig.remove(q.bike.group); q.bike = null; } q.kind = stand ? 'chat' : 'sitGround'; q.timer = 40 + Math.random() * 60; q.seat = null; place(q, x - fx * d * sd, z - fz * d * sd, stand && sd < 0 ? yaw + Math.PI : yaw); lay(q); }
          mate.active = true; mate.body.on = true; return true;
        }
        p.kind = Math.random() < 0.6 ? 'sitGround' : 'lie'; p.timer = 40 + Math.random() * 80; place(p, x, z, yaw); lay(p); return true;
      }
    }
    let line = null;
    for (let k = 0; k < 4 && !line; k++) { const l = router.wander(focus.x, focus.z, 40, 150); if (l && Math.max(here(...l[0]), here(...l.at(-1))) && clear(l)) line = l; }
    if (!line) return false;
    if (Math.random() < 0.5) line.reverse();
    const [x, z] = line[0];
    if (!crowd.open(x, z, 0.4) || nearTram(x, z, 3) || crowd.bodies.some(b => b.on && Math.hypot(b.x - x, b.z - z) < 1.5)) return false;
    p.kind = roll < 0.45 && !throughHall(line) ? 'bike' : 'walk'; p.speed = (p.kind === 'bike' ? BIKE : WALK) * (0.85 + Math.random() * 0.3);
    if (p.kind === 'bike') { p.bike = rideBike(BIKE_COLORS[Math.floor(Math.random() * BIKE_COLORS.length)]); p.rig.add(p.bike.group); p.body.r = 0.4; }
    follow(p, line, true); place(p, x, z, Math.atan2(-(line[1][0] - x), -(line[1][1] - z)));
    return true;
  }
  // somebody lying or sitting on the grass takes up their own length
  function lay(p) { const f = d => [-Math.sin(p.yaw) * d, -Math.cos(p.yaw) * d]; p.body.parts = p.kind === 'lie' ? [f(-0.75), f(-0.25), f(0.25), f(0.7)] : p.kind === 'sitGround' ? [f(-0.15), f(0.45)] : null; }
  function retire(p) { p.active = false; p.rig.visible = false; p.body.on = false; if (p.seat) { p.seat.busy = null; p.seat = null; } }

  // cannot get through: another way there, else back home, else anywhere the paths still lead. Blocked spots are
  // remembered, so a way round that turns out to be blocked too is not tried again
  const straight = (x0, z0, x1, z1) => { const n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / 0.6); for (let i = 1; i <= n; i++) { const x = x0 + (x1 - x0) * i / n, z = z0 + (z1 - z0) * i / n; if (!isFree(x, z) || crowd.hit(x, z, 0.3)) return false; } return true; };
  function detour(p) {
    const b = p.body, goal = p.line[p.line.length - 1], [ax, az] = at(p, p.s + 1.5); p.tries++; p.stuck = 0;
    p.avoid.push({ x: ax, z: az, r: 2.5 }); if (p.avoid.length > 6) p.avoid.shift();
    const passes = l => l.some((q, i) => i && p.avoid.some(o => closest(o.x, o.z, ...l[i - 1], ...q)[2] < 2.2 * 2.2));
    const far = p.tries > 2 ? router.wander(b.x, b.z, 15, 120)?.at(-1) : null;
    for (const to of [goal, p.home, far]) {
      if (!to || Math.hypot(to[0] - b.x, to[1] - b.z) < 6) continue;
      let l = router.route([b.x, b.z], to, p.avoid, straight); if (!l) continue; l = l.filter((q, i) => !i || Math.hypot(q[0] - l[i - 1][0], q[1] - l[i - 1][1]) > 0.05);
      if (l.length > 1 && measure(l).at(-1) < 450 && clear(l) && !passes(l) && !(p.kind === 'bike' && throughHall(l))) return follow(p, l);
    }
  }

  let shadowsAt = 0;
  function update(dt, focus, hour, player, limit = count) {
    const want = Math.round(Math.min(limit, count) * density(hour) * (0.35 + 0.65 * busy(focus.x, focus.z))), now = performance.now() / 1000; let active = 0;
    for (const p of pool) if (p.active) active++;
    dt = Math.min(dt, 0.1);
    for (const p of pool) {
      if (!p.active) { if (active < want && spawn(p, focus)) { p.active = true; p.body.on = true; active++; } continue; }
      const b = p.body, d = Math.hypot(b.x - focus.x, b.z - focus.z);
      if (d > FAR || (active > want + 1 && d > 80)) { retire(p); active--; continue; }
      const move = p.kind === 'walk' || p.kind === 'bike', ride = p.kind === 'bike';
      if (move) {
        // where we are along the route: the nearest point on the next few metres of it
        const total = p.len[p.len.length - 1]; let best = 1e9, bs = p.s;
        for (let k = 0; k <= 8; k++) { const s = Math.min(total, p.s + k * (ride ? 0.8 : 0.4)), q = at(p, s), e = (q[0] - b.x) ** 2 + (q[1] - b.z) ** 2; if (e < best - 1e-6) { best = e; bs = s; } }
        p.s = bs;
        if (p.s > total - 1.2) { retire(p); active--; continue; }
        p.think -= dt;
        if (p.think <= 0) {
          p.think = 0.1 + Math.random() * 0.05;
          const beside = !ride && p.stuck > 0.8, [tx, tz, ux, uz] = at(p, p.s + (ride ? 5 : beside ? 0.3 : 2.2)), side = ride ? 0.9 : beside ? 0 : 0.7; // beside a door and not getting on: first back to the middle of the way
          let gx = tx - uz * side, gz = tz + ux * side; if (!isFree(gx, gz) || crowd.hit(gx, gz, 0.35)) { gx = tx; gz = tz; }   // keep right; along a wall, the middle
          const L = Math.hypot(gx - b.x, gz - b.z) || 1; let v = p.speed;
          if (ride) { const [, , vx, vz] = at(p, p.s + 7); v *= 0.45 + 0.55 * Math.max(0, vx * ux + vz * uz); }                     // ease off into corners
          crowd.steer(b, (gx - b.x) / L * v, (gz - b.z) / L * v, ride);
        }
        // speed changes like a person's: a firm push, no jerks
        const ex = b.tx - b.vx, ez = b.tz - b.vz, e = Math.hypot(ex, ez), a = (ride ? 3.2 : 3.6) * dt, k = e > a ? a / e : 1;
        b.vx += ex * k; b.vz += ez * k;
        const px = b.x, pz = b.z, pos = { x: b.x + b.vx * dt, y: b.y, z: b.z + b.vz * dt };
        crowd.pushOut(pos, b.r * 0.94, b); if (!isFree(pos.x, pos.z)) { // caught on a wall or a door post: a small step sideways to the middle of the way, if there is room
          const [qx, qz] = at(p, p.s), L = Math.hypot(qx - b.x, qz - b.z) || 1, w = ride ? 0 : Math.min(L, 0.6 * dt); b.vx *= 0.5; b.vz *= 0.5;
          pos.x = b.x + (qx - b.x) / L * w; pos.z = b.z + (qz - b.z) / L * w; if (!isFree(pos.x, pos.z) || crowd.bodies.some(o => o !== b && o.on && Math.hypot(o.x - pos.x, o.z - pos.z) < b.r + o.r)) { pos.x = b.x; pos.z = b.z; }
        }
        b.x = pos.x; b.z = pos.z; b.y = groundY(b.x, b.z, b.y);
        const moved = Math.hypot(b.x - px, b.z - pz), v = moved / Math.max(dt, 1e-4);
        if (v > 0.25) { const dy = turn(p.yaw, Math.atan2(-b.vx, -b.vz)), r = (ride ? 2.6 : 5.5) * dt; p.yaw += Math.max(-r, Math.min(r, dy * Math.min(1, dt * 9))); }
        const [, , dx, dz] = at(p, p.s); p.stuck = b.vx * dx + b.vz * dz < p.speed * 0.25 ? p.stuck + dt : Math.max(0, p.stuck - dt * 2);
        if (p.stuck > (p.tries ? 5 : 3.2)) detour(p);
        p.v = (p.v || 0) + (v - (p.v || 0)) * Math.min(1, dt * 8);
        p.dist += moved; p.phase = (p.phase + moved / strideOf(Math.max(0.4, p.v))) % 1;
        p.bike?.spin(p.dist); p.halt += ((ride && p.v < 0.5 ? 1 : 0) - p.halt) * Math.min(1, dt * 5);
      } else { p.v = 0; p.timer -= dt; if (p.timer <= 0 && d > 25) { retire(p); active--; continue; } }
      p.rig.visible = d < SEE;
      if (!p.rig.visible) continue;
      p.rig.position.set(b.x, b.y, b.z); p.rig.rotation.y = p.yaw;
      // a glance at somebody who comes close
      let look = 0; if (player && d < 5 && p.kind !== 'lie') { const a = turn(p.yaw, Math.atan2(-(player.x - b.x), -(player.z - b.z))); if (Math.abs(a) < 1.6) look = Math.max(-0.9, Math.min(0.9, a)); }
      p.look += (look - p.look) * Math.min(1, dt * 4);
      p.char.pose({ mode: p.kind === 'chat' ? 'walk' : p.kind, speed: p.v, phase: p.phase, t: now, crank: p.dist / 0.34 / 2.4 / (Math.PI * 2), look: p.look, halt: p.halt, talk: p.kind === 'chat' ? 1 : 0 }, dt);
    }
    // shadows only for the people close by (checked a few times a second)
    shadowsAt -= dt;
    if (shadowsAt <= 0) { shadowsAt = 0.3; for (const p of pool) { const near = p.active && Math.hypot(p.body.x - focus.x, p.body.z - focus.z) < SHADOW; p.char.mesh.castShadow = near; p.bike?.group.traverse(o => { if (o.isMesh) o.castShadow = near; }); } }
  }
  return { group, update, pool, retire, follow, get stats() {
    const kinds = {}; for (const p of pool) if (p.active) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
    return { pool: count, active: pool.filter(p => p.active).length, visible: pool.filter(p => p.rig.visible).length, kinds };
  } };
}
