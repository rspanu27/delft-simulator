// people.js: students on campus. A small pool of people lives around the player: they walk the paths (keeping to the
// right), cycle, sit on benches and lie on the lawns, more at lunchtime and fewer at night. Each uses the cheap baked
// character (bakeLite: 11 meshes, one material), is only drawn within 130 m and only casts a shadow up close.
// People never block the player; walkers stop for a moment when the player is in their way.
import * as THREE from 'three';
import { createCharacter, bakeLite, randomLook } from './character.js';
import { rideBike } from './bike.js';

const WALK = 1.35, BIKE = 4.6, SEE = 130, SHADOW = 40, FAR = 190;
const BIKE_COLORS = ['#1f1f22', '#2f4f7a', '#7a2f2f', '#d9d4c8', '#3f5f3f', '#5a5a5e'];

export function buildPeople({ router, heightAt, surfaces, props, ground, isFree, tram = [], count }) {
  // nobody lies down on or beside the tram tracks (the track bed is green)
  const nearTram = (x, z, r) => tram.some(w => w.some((b, i) => {
    if (!i) return false;
    const a = w[i - 1], dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / L2));
    return Math.hypot(x - a[0] - dx * t, z - a[1] - dz * t) < r;
  }));
  const group = new THREE.Group(), pool = [];
  const groundY = (x, z, y) => { let g = heightAt(x, z); for (const f of surfaces) { const h = f(x, z); if (h !== null && h <= y + 0.6 && h > g) g = h; } return g; };
  for (let i = 0; i < count; i++) {
    const char = bakeLite(createCharacter(randomLook()));
    const rig = new THREE.Group(); rig.add(char.root); rig.visible = false; group.add(rig);
    pool.push({ char, rig, bike: null, active: false, kind: 'walk', line: null, seg: 0, t: 0, speed: 0, phase: Math.random(), dist: 0, wait: 0, seat: null, timer: 0 });
  }

  const density = h => (h >= 8 && h < 18 ? 1 : h >= 7 && h < 8 ? 0.55 : h >= 18 && h < 21 ? 0.6 : h >= 21 ? 0.25 : 0.1);

  function spawn(p, focus) {
    p.wait = 0; p.dist = 0; p.seat = null;
    if (p.bike) { p.rig.remove(p.bike.group); p.bike = null; }
    const roll = Math.random();
    if (roll < 0.2) { // sit: a free bench near the player, or a lawn spot
      const seats = props.seats.filter(s => !s.busy && s.kind === 'bench' && isFree(s.x, s.z) && Math.hypot(s.x - focus.x, s.z - focus.z) < 110 && Math.hypot(s.x - focus.x, s.z - focus.z) > 3); // not the bench you sit on
      if (seats.length && Math.random() < 0.6) {
        const s = seats[Math.floor(Math.random() * seats.length)];
        s.busy = p; p.seat = s; p.kind = 'sit'; p.timer = 40 + Math.random() * 80;
        p.rig.position.set(s.x, heightAt(s.x, s.z), s.z); p.rig.rotation.y = s.yaw; return true;
      }
      for (let k = 0; k < 20; k++) {
        const a = Math.random() * Math.PI * 2, r = 30 + Math.random() * 80, x = focus.x + Math.cos(a) * r, z = focus.z + Math.sin(a) * r;
        if (!ground.grass(x, z) || !isFree(x, z) || nearTram(x, z, 6)) continue;   // lawns only, never one under a building outline
        p.kind = Math.random() < 0.7 ? 'sitGround' : 'lie'; p.timer = 40 + Math.random() * 80;
        p.rig.position.set(x, heightAt(x, z), z); p.rig.rotation.y = Math.random() * Math.PI * 2; return true;
      }
    }
    // a route that is open the whole way (some mapped paths run through buildings the game keeps closed)
    const clear = l => l.every((q, i) => i === 0 || subClear(l[i - 1], q));
    let line = null;
    for (let k = 0; k < 4 && !line; k++) { const l = router.wander(focus.x, focus.z, 40, 150); if (l && clear(l)) line = l; }
    if (!line) return false;
    if (Math.random() < 0.5) line.reverse();
    p.line = line; p.seg = 0; p.t = 0;
    p.kind = roll < 0.45 ? 'bike' : 'walk';
    p.speed = p.kind === 'bike' ? BIKE * (0.85 + Math.random() * 0.3) : WALK * (0.85 + Math.random() * 0.3);
    if (p.kind === 'bike') { p.bike = rideBike(BIKE_COLORS[Math.floor(Math.random() * BIKE_COLORS.length)]); p.rig.add(p.bike.group); }
    p.rig.position.set(line[0][0], heightAt(line[0][0], line[0][1]), line[0][1]);
    return true;
  }
  const subClear = (a, b) => { const n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2); for (let i = 1; i <= n; i++) if (!isFree(a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n)) return false; return true; };
  function retire(p) { p.active = false; p.rig.visible = false; if (p.seat) { p.seat.busy = null; p.seat = null; } }

  let shadowsAt = 0;
  function update(dt, focus, hour, player) {
    const want = Math.round(count * density(hour));
    let active = pool.filter(p => p.active).length;
    for (const p of pool) {
      if (!p.active) { if (active < want && spawn(p, focus)) { p.active = true; active++; } continue; }
      const d = Math.hypot(p.rig.position.x - focus.x, p.rig.position.z - focus.z);
      if (d > FAR || (active > want + 1 && d > 80)) { retire(p); active--; continue; }
      if (p.kind === 'walk' || p.kind === 'bike') {
        // follow the line, keeping to the right of it
        const ahead = Math.hypot(player.x - p.rig.position.x, player.z - p.rig.position.z);
        const blocked = p.kind === 'walk' && ahead < 1.3;
        let step = blocked ? 0 : p.speed * dt;
        while (step > 0 && p.seg < p.line.length - 1) {
          const [ax, az] = p.line[p.seg], [bx, bz] = p.line[p.seg + 1], L = Math.hypot(bx - ax, bz - az) || 1e-6;
          const left = L - p.t;
          if (step < left) { p.t += step; step = 0; } else { step -= left; p.seg++; p.t = 0; }
        }
        if (p.seg >= p.line.length - 1) { retire(p); active--; continue; }
        const [ax, az] = p.line[p.seg], [bx, bz] = p.line[p.seg + 1], L = Math.hypot(bx - ax, bz - az) || 1e-6;
        const ux = (bx - ax) / L, uz = (bz - az) / L, side = p.kind === 'bike' ? 0.9 : 0.7;
        let x = ax + ux * p.t - uz * side, z = az + uz * p.t + ux * side;  // right-hand side of the direction of travel
        if (!isFree(x, z)) { x = ax + ux * p.t; z = az + uz * p.t; }         // a path along a wall: keep to its middle
        const moved = Math.hypot(x - p.rig.position.x, z - p.rig.position.z);
        p.rig.position.set(x, groundY(x, z, p.rig.position.y), z);
        const yaw = Math.atan2(-ux, -uz); p.rig.rotation.y += Math.atan2(Math.sin(yaw - p.rig.rotation.y), Math.cos(yaw - p.rig.rotation.y)) * Math.min(1, dt * 6);
        p.dist += moved; p.phase = (p.phase + moved / 1.5) % 1;
        if (p.bike) p.bike.spin(p.dist);
      } else {
        p.timer -= dt; if (p.timer <= 0) { retire(p); active--; continue; }
      }
      p.rig.visible = d < SEE;
      if (p.rig.visible) {
        const mode = p.kind === 'walk' ? (p.speed && !(Math.hypot(player.x - p.rig.position.x, player.z - p.rig.position.z) < 1.3) ? 'walk' : 'idle') : p.kind;
        p.char.pose({ mode, phase: p.phase, k: mode === 'walk' ? Math.min(1, p.speed / 2.9) : 0, run: 0, t: performance.now() / 1000 + p.phase * 10, crank: p.dist / 0.34 / 2.4 / (Math.PI * 2), wave: 0, lean: 0 });
      }
    }
    // shadows only for the people close by (checked a few times a second)
    shadowsAt -= dt;
    if (shadowsAt <= 0) {
      shadowsAt = 0.3;
      for (const p of pool) { const near = p.active && Math.hypot(p.rig.position.x - focus.x, p.rig.position.z - focus.z) < SHADOW; p.rig.traverse(o => { if (o.isMesh) o.castShadow = near; }); }
    }
  }
  return { group, update, pool, get stats() {
    const kinds = {}; for (const p of pool) if (p.active) kinds[p.kind] = (kinds[p.kind] || 0) + 1;
    return { pool: count, active: pool.filter(p => p.active).length, visible: pool.filter(p => p.rig.visible).length, kinds };
  } };
}
