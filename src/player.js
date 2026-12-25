// player.js: the player's body, how it moves, and the third-person camera.
//
// - WASD / arrows move relative to the camera, Shift runs, Space jumps, mouse looks (pointer lock), wheel zooms.
// - On a bike: the same keys steer toward where you point; speed builds up, the bike leans into turns, the camera
//   swings in behind when you stop moving the mouse.
// - On the tram (tram.js) you sit by the window and look out; the wheel or C shows the tram from outside.
// - Sitting (bench), sitting and lying on the grass, climbing onto the TU Delft letters, waving: poses from one rig.
// - Collision: building footprints (2D), extra solids (sign letters, the Library cone), water (you cannot walk into a
//   canal), tree trunks, people and street furniture (crowd.js). Walkable surfaces (the Library's grass roof, low platforms) lift you up when the step is small
//   enough; a step that is too high is a wall.
import * as THREE from 'three';
import { createCharacter } from './character.js';
import { rideBike } from './bike.js';
import { inside, closest, passageAt } from './geom.js';
import { strideOf, ACTS, EMOTES, EMOTE_END, emoteFits } from './rig.js';

const R = 0.35, WALK = 2.9, RUN = 6.2, BIKE = 7.2, BIKE_FAST = 10.8, EYE = 1.5, STEP = 0.65;

export function createPlayer({ camera, dom, world, look }) {
  const pos = new THREE.Vector3(0, 0, 0);
  const st = {
    yaw: 0, camYaw: 0, camPitch: -0.12, vy: 0, ground: true, phase: 0, camDist: 5, zoom: 5, mode: 'walk',
    speed: 0, bikeV: 0, bikeDist: 0, lean: 0, wave: 0, waveT: 0, emote: null, t: 0, idleMouse: 0, seat: null, climb: null, photo: null, sprint: false,
    down: false, held: 0, // the key that jumps, or plays the ball: is it down, and for how long already
    vx: 0, vz: 0, v: 0, land: 0, halt: 0, act: null, face: null, stance: 0, carry: false, pace: 1, look: 0,
  };
  const body = world.crowd?.body({ kind: 'player', r: R }); let ghost = new Set(); // ghost: things you are already inside (your bike among the others in a rack): they stop you only once you are clear of them
  const keys = new Set();
  const input = { mx: 0, mz: 0, run: false, touch: false };
  const char = createCharacter(look);
  const rig = new THREE.Group(), tilt = new THREE.Group(); rig.add(tilt); tilt.add(char.root); // tilt: rider and bike lean together about the tyres
  let bike = null, bikeColor = '#1f1f22';

  // ---- input
  addEventListener('keydown', e => {
    if (e.target?.tagName === 'INPUT') return;
    keys.add(e.code);
    if (e.code === 'Space' && !e.repeat) { hold(true); jump(); }
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => { keys.clear(); hold(false); });
  addEventListener('keyup', e => { if (e.code === 'Space') hold(false); });
  addEventListener('mousemove', e => { if (document.pointerLockElement === dom) addLook(e.movementX, e.movementY); });
  dom.addEventListener('wheel', e => { if (st.mode === 'ride') st.rideOut = e.deltaY > 0; else st.zoom = THREE.MathUtils.clamp(st.zoom * (1 + Math.sign(e.deltaY) * 0.12), 2.2, 16); e.preventDefault(); }, { passive: false });
  function addLook(dx, dy, k = 0.0025) {
    const inv = world.settings?.invertY ? -1 : 1, sens = world.settings?.sensitivity ?? 1;
    st.camYaw -= dx * k * sens; st.camPitch = THREE.MathUtils.clamp(st.camPitch - dy * k * sens * inv, -1.25, 0.85); st.idleMouse = 0;
  }
  function hold(on) { st.down = on; if (on) st.held = 0; }
  function jump() {
    if (st.onAct) return st.onAct();                       // in a game this key plays the ball (sports/)
    if (st.mode === 'walk' && st.ground) { st.vy = 5.4; st.ground = false; }
    else if (st.mode === 'sit' || st.mode === 'sitGround' || st.mode === 'lie') stand();
  }

  // ---- the world: ground height under a point, and what blocks it
  function groundAt(x, z, y, stay = false) { // stay: do not count what hangs overhead (the Aula) as ground
    let g = world.heightAt(x, z);
    for (const f of world.surfaces) { const h = f(x, z, y); if (h !== null && h <= y + STEP && h > g) g = h; }
    for (const b of world.grid.at(x, z)) if (stay && (b.minY ?? b.base) > world.heightAt(x, z) + 1.9) continue; else if ((b.platform || b.top - b.base < 30) && !b.walkable && b.top <= y + STEP && b.top > g && inside(b.rings, x, z)) g = b.top;
    return g;
  }
  function blockedSurface(x, z, y) { // a walkable surface too high to step onto
    for (const f of world.surfaces) { const h = f(x, z, y); if ((h !== null && h > y + STEP) || f.low?.(x, z, y)) return true; }
    return false;
  }
  const near = (x, z, r) => { const s = new Set(); for (const [a, b] of [[r, r], [-r, r], [r, -r], [-r, -r]]) for (const rec of world.grid.at(x + a, z + b)) s.add(rec); return s; };
  function collide(r) {
    if (world.crowd) {
      const x = pos.x, z = pos.z; if (ghost.size) { const t = world.crowd.touching(pos.x, pos.z, r, pos.y); for (const c of ghost) if (!t.has(c)) ghost.delete(c); }
      if (world.crowd.pushOut(pos, r, body, ghost) && st.mode === 'bike') st.bikeV *= 0.8;
      if (world.water(pos.x, pos.z) && !world.water(x, z) && groundAt(pos.x, pos.z, pos.y) < 0.6) { pos.x = x; pos.z = z; }
    }
    for (const b of near(pos.x, pos.z, r)) {
      if (b.walkable || pos.y > b.top - 0.2 || pos.y + 1.8 < (b.minY ?? b.base)) continue;
      const head = pos.y + 1.9 - b.base;
      let best = null;
      for (const ring of b.rings) for (let i = 0; i < ring.length; i++) {
        const c = closest(pos.x, pos.z, ...ring[i], ...ring[(i + 1) % ring.length]);
        if (!best || c[2] < best[2]) best = c;
      }
      if (!best) continue;
      if (b.passages && (passageAt(b, pos.x, pos.z) > head || passageAt(b, best[0], best[1]) > head)) continue; // walking through a passage
      const d = Math.sqrt(best[2]), into = inside(b.rings, pos.x, pos.z);
      if (!into && d >= r) continue;
      const nx = (pos.x - best[0]) / (d || 1), nz = (pos.z - best[1]) / (d || 1), s = into ? -1 : 1;
      pos.x = best[0] + nx * s * r; pos.z = best[1] + nz * s * r;
      if (st.mode === 'bike') st.bikeV *= 0.6;
    }
    for (const t of world.trunks.at(pos.x, pos.z)) {
      const dx = pos.x - t[0], dz = pos.z - t[1], d = Math.hypot(dx, dz), m = r * 0.7 + t[2];
      if (d < m && d > 1e-4) { pos.x = t[0] + dx / d * m; pos.z = t[1] + dz / d * m; }
    }
  }
  const camSolid = (x, y, z) => y < world.heightAt(x, z) + 0.25 || [...world.grid.at(x, z)].some(b => y < (b.walkable ? -1e9 : b.top + 0.6) && y > (b.minY ?? b.base) - (b.minY ? 0.3 : 1) && !(passageAt(b, x, z) > y - b.base + 0.4) && inside(b.rings, x, z))
    || world.surfaces.some(f => { const h = f(x, z, y); return (h !== null && y < h + 0.3) || !!f.solidAt?.(x, z, y); })
    || (y < 3.4 && st.mode !== 'ride' && !!world.crowd?.inBox(x, z, 0.2));   // not inside a tram

  // ---- actions (main.js decides when they apply)
  function mount(color) {
    bikeColor = color || bikeColor;
    if (bike) tilt.remove(bike.group);
    bike = rideBike(bikeColor); tilt.add(bike.group);
    st.mode = 'bike'; st.bikeV = 0; st.zoom = Math.max(st.zoom, 6.5); loosen();
  }
  const loosen = () => { if (world.crowd) ghost = world.crowd.touching(pos.x, pos.z, 0.5, pos.y); };
  function dismount() {
    const out = { x: pos.x, z: pos.z, yaw: st.yaw, color: bikeColor };
    if (bike) { tilt.remove(bike.group); bike = null; }
    tilt.rotation.z = 0; st.lean = 0;
    // step off to the side, the right one if there is room: not off a bridge and not through its railing
    for (const s of [0.8, -0.8]) { const x = pos.x + Math.cos(st.yaw) * s, z = pos.z - Math.sin(st.yaw) * s; if ((world.water(x, z) && groundAt(x, z, pos.y) < 0.6) || world.crowd?.hit(x, z, 0.25, pos.y) || world.crowd?.hit((x + pos.x) / 2, (z + pos.z) / 2, 0.1, pos.y)) continue; pos.x = x; pos.z = z; break; }
    st.mode = 'walk'; st.bikeV = 0; st.zoom = Math.min(st.zoom, 5.5); loosen();
    return out;
  }
  function sitAt(seat) { st.mode = 'sit'; st.seat = seat; pos.set(seat.x, seat.y ?? world.heightAt(seat.x, seat.z), seat.z); st.yaw = seat.yaw; }
  // on the tram: seat.at() says where the seat is now, seat.leave() is called when you are off it
  function ride(seat) { endRide(); st.mode = 'ride'; st.ride = seat; st.rideOut = false; const q = seat.at(); st.yaw = st.camYaw = q.yaw; st.camPitch = -0.05; st.vx = st.vz = st.vy = st.v = 0; if (body) body.on = false; }
  function endRide() { if (!st.ride) return; st.ride.leave?.(); st.ride = null; if (st.mode === 'ride') st.mode = 'walk'; if (body) body.on = true; }
  function sitGround() { st.mode = st.mode === 'sitGround' ? 'lie' : 'sitGround'; }
  function stand() {
    if (st.mode === 'sign') return climbDown();
    if (st.mode === 'sit' && st.seat) { const k = st.seat.out ?? 0.7; pos.x -= Math.sin(st.yaw) * k; pos.z -= Math.cos(st.yaw) * k; } // out: how far, and which way, you step off it
    st.mode = 'walk'; st.seat = null; st.photo = null; loosen();
  }
  function climbTo(seat, photo) {
    st.mode = 'climb';
    const fx = -Math.sin(seat.yaw), fz = -Math.cos(seat.yaw);
    st.climb = { seat, photo, t: 0, from: pos.clone(), foot: new THREE.Vector3(seat.x + fx * 0.75, groundAt(seat.x + fx * 0.75, seat.z + fz * 0.75, pos.y + 0.5), seat.z + fz * 0.75) };
  }
  function climbDown() {
    const s = st.seat; st.photo = null; st.seat = null; st.mode = 'walk';
    if (s) { const fx = -Math.sin(s.yaw), fz = -Math.cos(s.yaw); pos.set(s.x + fx * 1.4, 0, s.z + fz * 1.4); pos.y = groundAt(pos.x, pos.z, 0.5); st.vy = 0; }
  }
  const settle = () => { if (st.emote) st.emote.t = Math.max(st.emote.t, EMOTES[st.emote.k].time - EMOTE_END); }; // a gesture ends early, but not with a jolt
  const poseOf = () => (st.mode === 'walk' && !st.ground ? 'air' : st.mode);
  function wave() { settle(); st.waveT = EMOTES[0].time; }
  function emote(k) { if (!emoteFits(k, poseOf(), st.v)) return false; if (!k) wave(); else { st.waveT = 0; st.emote = { k, t: 0 }; } return true; }
  // a stroke, a kick: plays over whatever the legs are doing; onHit runs at the moment of contact
  function act(name, onHit = null, from = 0) { if (!ACTS[name]) return false; st.act = { name, u: from, onHit }; return true; }

  const fwd = new THREE.Vector3(), right = new THREE.Vector3(), move = new THREE.Vector3(), pivot = new THREE.Vector3(), dir = new THREE.Vector3();
  function update(dt) {
    dt = Math.min(dt, 0.05); st.t += dt; st.idleMouse += dt; if (st.down) st.held += dt;
    fwd.set(-Math.sin(st.camYaw), 0, -Math.cos(st.camYaw)); right.set(-fwd.z, 0, fwd.x);
    move.set(0, 0, 0);
    if (keys.has('KeyW') || keys.has('ArrowUp')) move.add(fwd);
    if (keys.has('KeyS') || keys.has('ArrowDown')) move.sub(fwd);
    if (keys.has('KeyD') || keys.has('ArrowRight')) move.add(right);
    if (keys.has('KeyA') || keys.has('ArrowLeft')) move.sub(right);
    if (input.mx || input.mz) move.addScaledVector(right, input.mx).addScaledVector(fwd, -input.mz);
    const amount = Math.min(1, move.length()), wl = amount > 0.05 ? move.length() : Infinity;
    st.wish = [move.x / wl * amount, move.z / wl * amount];                                         // which way you steer
    st.sprint = keys.has('ShiftLeft') || keys.has('ShiftRight') || input.run;
    const x0 = pos.x, z0 = pos.z;
    st.waveT = Math.max(0, st.waveT - dt);
    st.wave += ((st.waveT > 0 ? 1 : 0) - st.wave) * Math.min(1, dt * 8);

    if (st.mode === 'ride') { // the tram carries you, and your view turns with it
      const q = st.ride.at(); pos.set(q.x, q.y, q.z); st.camYaw += Math.atan2(Math.sin(q.yaw - st.yaw), Math.cos(q.yaw - st.yaw)); st.yaw = q.yaw;
    } else if (st.mode === 'walk') {
      const v = amount > 0.05 ? (st.sprint ? RUN : WALK) * amount * st.pace : 0, k = Math.min(1, dt * (v ? 11 : 14)); // a step or two to get going, and to stop
      if (v) move.normalize().multiplyScalar(v); else move.set(0, 0, 0);
      st.vx += (move.x - st.vx) * k; st.vz += (move.z - st.vz) * k;
      if (Math.hypot(st.vx, st.vz) > 0.03) tryMove(st.vx * dt, st.vz * dt, R); else st.vx = st.vz = 0;
      if (st.face !== null || v) { const want = st.face ?? Math.atan2(-move.x, -move.z); st.yaw += Math.atan2(Math.sin(want - st.yaw), Math.cos(want - st.yaw)) * Math.min(1, dt * 12); }
      collide(R);
      physics(dt);
    } else if (st.mode === 'bike') {
      let target = 0;
      if (amount > 0.05) {
        const want = Math.atan2(-move.x, -move.z), diff = Math.atan2(Math.sin(want - st.yaw), Math.cos(want - st.yaw));
        if (Math.abs(diff) > 2.3 && st.bikeV > 0.5) target = 0;                       // pulling back: brake
        else {
          const rate = Math.min(2.4, 0.9 + st.bikeV * 0.25);
          const turn = THREE.MathUtils.clamp(diff, -rate * dt, rate * dt);
          st.yaw += turn; st.lean += ((turn / dt) * st.bikeV * 0.03 - st.lean) * Math.min(1, dt * 6);
          target = (st.sprint ? BIKE_FAST : BIKE) * amount * Math.max(0.2, Math.cos(diff));
        }
      } else st.lean *= Math.max(0, 1 - dt * 4);
      st.lean = THREE.MathUtils.clamp(st.lean, -0.3, 0.3);
      st.bikeV += (target - st.bikeV) * Math.min(1, dt * (target > st.bikeV ? 1.2 : 2.5));
      const s = st.bikeV * dt;
      tryMove(-Math.sin(st.yaw) * s, -Math.cos(st.yaw) * s, 0.45);
      collide(0.45);
      physics(dt);
      st.bikeDist += Math.hypot(pos.x - x0, pos.z - z0);
      bike.spin(st.bikeDist);
      // the camera swings in behind the bike when the mouse is left alone
      if (st.idleMouse > 1.2 && st.bikeV > 1) st.camYaw += Math.atan2(Math.sin(st.yaw - st.camYaw), Math.cos(st.yaw - st.camYaw)) * Math.min(1, dt * 1.6);
    } else if (st.mode === 'climb') {
      const c = st.climb; c.t += dt;
      if (c.t < 0.5) { pos.lerpVectors(c.from, c.foot, c.t / 0.5); st.yaw += Math.atan2(Math.sin(c.seat.yaw + Math.PI - st.yaw), Math.cos(c.seat.yaw + Math.PI - st.yaw)) * Math.min(1, dt * 10); }
      else if (c.t < 1.9) { const k = (c.t - 0.5) / 1.4; pos.set(c.foot.x + (c.seat.x - c.foot.x) * k, c.foot.y + (c.seat.y - c.foot.y) * Math.sin(k * Math.PI / 2), c.foot.z + (c.seat.z - c.foot.z) * k); }
      else { st.mode = 'sign'; st.seat = c.seat; st.photo = c.photo; pos.set(c.seat.x, c.seat.y, c.seat.z); st.yaw = c.seat.yaw; }
    }
    // the edge of campus (edge.js): hold the player on this side of it and let main.js say why
    if (st.mode !== 'ride' && world.edge?.keep(pos, st.mode === 'bike' ? 1.1 : 0.9)) { if (st.mode === 'bike') st.bikeV *= 0.6; world.onEdge?.(); }
    // whatever pushed you (a wall beside the bank, a car, somebody passing): never out onto the water
    if ((st.mode === 'walk' || st.mode === 'bike') && world.water(pos.x, pos.z) && !world.water(x0, z0) && groundAt(pos.x, pos.z, pos.y) < 0.6) { pos.x = x0; pos.z = z0; }
    st.speed = st.mode === 'ride' ? 0 : Math.hypot(pos.x - x0, pos.z - z0) / Math.max(dt, 1e-4);
    // safety net: pressing to move but boxed in for a second (dropped into a gap between surfaces you cannot step
    // up from)? Lift onto the lowest ledge within 2 m above, nearby, so nobody is ever stuck in the ground.
    const pushing = (st.mode === 'walk' || st.mode === 'bike') && amount > 0.05;
    st.stuck = pushing && Math.hypot(pos.x - x0, pos.z - z0) < 0.004 ? (st.stuck || 0) + dt : 0;
    const pit = () => { // walled in on (nearly) every side, not just pushing against one wall
      let n = 0; for (let a = 0; a < 16; a++) if (blockedSurface(pos.x + Math.cos(a / 16 * Math.PI * 2) * 0.7, pos.z + Math.sin(a / 16 * Math.PI * 2) * 0.7, pos.y)) n++;
      return n >= 13;
    };
    if (st.stuck > 0.9 && pit()) {
      let best = null;
      for (let a = 0; a < 16; a++) for (const r of [0.7, 1.4]) {
        const x = pos.x + Math.cos(a / 16 * Math.PI * 2) * r, z = pos.z + Math.sin(a / 16 * Math.PI * 2) * r;
        const g = groundAt(x, z, pos.y + 2);
        if (g > pos.y + STEP && g < pos.y + 2 && !world.water(x, z) && (!best || g < best.g)) best = { x, z, g };
      }
      if (best) { pos.set(best.x, best.g, best.z); st.vy = 0; st.ground = true; }
      st.stuck = 0;
    }

    // ---- pose
    const moved = Math.hypot(pos.x - x0, pos.z - z0);
    st.v += (moved / Math.max(dt, 1e-3) - st.v) * Math.min(1, dt * 14); if (st.v > 14) st.v = 0;
    st.phase = (st.phase + moved / strideOf(Math.max(0.4, st.v))) % 1;
    st.land = Math.max(0, st.land - dt * 4.5); st.halt += ((st.mode === 'bike' && st.v < 0.4 ? 1 : 0) - st.halt) * Math.min(1, dt * 6);
    if (st.act) { const A = ACTS[st.act.name], u0 = st.act.u; st.act.u += dt / A.time; if (u0 < A.hit && st.act.u >= A.hit) st.act.onHit?.(); if (st.act?.u >= 1) st.act = null; }
    if (st.emote) { if (st.act || !emoteFits(st.emote.k, poseOf(), st.v)) settle(); st.emote.t += dt; if (st.emote.t >= EMOTES[st.emote.k].time) st.emote = null; }
    // your head turns a little to where the camera looks
    { const a = Math.atan2(Math.sin(st.camYaw - st.yaw), Math.cos(st.camYaw - st.yaw)); st.look += ((Math.abs(a) < 1.9 ? THREE.MathUtils.clamp(a, -0.8, 0.8) : 0) - st.look) * Math.min(1, dt * 5); }
    // which way the feet go when the body faces somewhere else (side steps on a court)
    let dirIn = null; if (st.face !== null && moved > 1e-4) { const c = Math.cos(st.yaw), s = Math.sin(st.yaw), dx = (pos.x - x0) / moved, dz = (pos.z - z0) / moved; dirIn = [dx * c - dz * s, dx * s + dz * c]; }
    const poseMode = st.mode === 'walk' ? (st.ground ? 'walk' : 'air') : st.mode === 'sign' ? 'sitHigh' : st.mode === 'ride' ? 'sit' : st.mode;
    char.pose({ mode: poseMode, phase: st.phase, speed: st.v, move: dirIn, t: st.t, wave: st.wave, crank: st.bikeDist / 0.34 / 2.4 / (Math.PI * 2), vy: st.vy, land: st.land, halt: st.halt, look: st.look, stance: st.stance, carry: st.carry, act: st.act, emote: st.emote }, dt);
    if (body) { body.vx = (pos.x - x0) / Math.max(dt, 1e-3); body.vz = (pos.z - z0) / Math.max(dt, 1e-3); if (Math.hypot(body.vx, body.vz) > 15) body.vx = body.vz = 0; body.x = pos.x; body.z = pos.z; body.y = pos.y; body.r = st.mode === 'bike' ? 0.42 : 0.33; body.parts = st.mode === 'lie' ? [-0.7, -0.2, 0.3, 0.7].map(d => [-Math.sin(st.yaw) * d, -Math.cos(st.yaw) * d]) : null; }
    rig.position.copy(pos);
    rig.rotation.set(0, st.yaw, 0);
    tilt.rotation.z = st.mode === 'bike' ? st.lean : 0;

    updateCamera(dt);
  }

  function tryMove(dx, dz, r) {
    // open water stops you at any height, also in the middle of a jump: only something to stand on there lets you pass
    const wet = !!world.water(pos.x, pos.z), water = (x, z) => !wet && world.water(x, z) && groundAt(x, z, pos.y) < 0.6;
    // no bikes indoors: a door stops the front wheel (world.door, from main.js)
    const fx = -Math.sin(st.yaw) * 0.8, fz = -Math.cos(st.yaw) * 0.8, door = (x, z) => { if (st.mode !== 'bike' || !world.door?.(x + fx, z + fz, pos.y)) return false; world.onDoor?.(); return true; };
    const ok = (x, z) => !water(x, z) && !blockedSurface(x, z, pos.y) && !door(x, z);
    if (ok(pos.x + dx, pos.z + dz)) { pos.x += dx; pos.z += dz; return; }
    if (ok(pos.x + dx, pos.z)) { pos.x += dx; if (st.mode === 'bike') st.bikeV *= 0.85; return; }
    if (ok(pos.x, pos.z + dz)) { pos.z += dz; if (st.mode === 'bike') st.bikeV *= 0.85; return; }
    if (st.mode === 'bike') st.bikeV *= 0.5;
  }
  function physics(dt) {
    const g = groundAt(pos.x, pos.z, pos.y);
    st.vy -= 15 * dt; pos.y += st.vy * dt;
    if (pos.y <= g) { if (!st.ground) st.land = Math.min(1, -st.vy / 9); pos.y = g; st.vy = 0; st.ground = true; }
    else if (st.ground && pos.y - g < STEP && st.vy <= 0) pos.y = g; // follow slopes and steps down
    else st.ground = false;
  }

  function updateCamera(dt) {
    if (st.photo) { // the graduation photo: pull back in front of the sign, frame the sitter and the letters
      const p = st.photo, tx = (pos.x + p.cx) / 2, tz = (pos.z + p.cz) / 2;
      camera.position.lerp(dir.set(p.x, p.y, p.z), Math.min(1, dt * 2.2));
      pivot.set(tx, pos.y * 0.55 + 0.9, tz);
      camera.lookAt(pivot);
      setFov(Math.min(80, Math.atan(Math.tan((camera.aspect < 1 ? 35 : 23) * Math.PI / 180) * p.near) * 360 / Math.PI), dt);
      return;
    }
    if (st.mode === 'ride' && !st.rideOut) { // from your seat, looking out of the window
      camera.position.set(pos.x - Math.sin(st.yaw) * 0.12, pos.y + 1.2, pos.z - Math.cos(st.yaw) * 0.12); rig.visible = false;
      pivot.copy(camera.position); pivot.x -= Math.sin(st.camYaw) * Math.cos(st.camPitch); pivot.y += Math.sin(st.camPitch); pivot.z -= Math.cos(st.camYaw) * Math.cos(st.camPitch);
      camera.lookAt(pivot); setFov(camera.aspect < 1 ? 78 : 62, dt); return;
    }
    const sitting = st.mode !== 'walk' && st.mode !== 'bike';
    pivot.set(pos.x, pos.y + (sitting ? (st.mode === 'sign' ? 0.9 : 0.9) : EYE), pos.z);
    dir.set(Math.sin(st.camYaw) * Math.cos(st.camPitch), -Math.sin(st.camPitch), Math.cos(st.camYaw) * Math.cos(st.camPitch));
    const want = st.mode === 'ride' ? 13 : st.zoom * (st.sprint && st.speed > 3 ? 1.1 : 1) * (st.mode === 'bike' ? 1.15 : 1);
    let free = want;
    for (let t = 0.3; t <= want; t += 0.25) { const x = pivot.x + dir.x * t, y = pivot.y + dir.y * t, z = pivot.z + dir.z * t; if (camSolid(x, y, z)) { free = Math.max(0.3, t - 0.3); break; } }
    st.camDist = free < st.camDist ? free : st.camDist + (free - st.camDist) * Math.min(1, dt * 3);
    camera.position.copy(pivot).addScaledVector(dir, st.camDist);
    rig.visible = st.camDist > 1.0;
    camera.lookAt(pivot);
    setFov((camera.aspect < 1 ? 72 : 55) + (st.speed > 6.5 ? 5 : 0), dt);
  }
  function setFov(f, dt) { if (Math.abs(camera.fov - f) > 0.05) { camera.fov += (f - camera.fov) * Math.min(1, dt * 4); camera.updateProjectionMatrix(); } }

  return {
    rig, pos, state: st, input, character: char, update, addLook, keys,
    get mode() { return st.mode; }, get speed() { return st.speed; }, get yaw() { return st.yaw; },
    get busy() { return st.mode !== 'walk'; }, get bikeColor() { return bikeColor; },
    ride, endRide, mount, dismount, sitAt, sitGround, stand, climbTo, wave, emote, jump, hold, act, body,
    go(x, z) { endRide(); pos.set(x, world.heightAt(x, z), z); st.vy = 0; st.vx = st.vz = 0; st.mode = 'walk'; loosen(); },
    // travel (the map, the journal): get up first if seated or on the letters, keep the bike if riding, and land on
    // the highest walkable surface there (a roof you can walk on, not the ground under it)
    travel(x, z, top = 1e4) { // top: stay under this height
      endRide();
      if (st.mode === 'climb') { st.mode = 'walk'; st.climb = null; }
      if (st.mode === 'sit' || st.mode === 'sitGround' || st.mode === 'lie' || st.mode === 'sign') stand();
      st.photo = null;
      pos.set(x, groundAt(x, z, top, true), z); st.vy = 0; st.ground = true; st.bikeV = 0; st.stuck = 0; st.vx = st.vz = 0; loosen();
    },
    look(yaw, pitch = st.camPitch) { st.camYaw = yaw; st.camPitch = pitch; },
  };
}
