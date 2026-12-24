// animals.js: the ducks and geese of Mekelpark.
//
// Species (low-poly, one merged geometry each, instanced): mallard drakes and hens, ducklings, Egyptian geese (the
// most common goose on campus) and greylag geese. Each animal runs a tiny state machine:
//   ducks:   swim, dabble (tail up!), waddle ashore, wander, rest on the grass, return to the water, flee from bikes
//   family:  ducklings follow their mother in a line, wherever she goes
//   geese:   graze, wander across paths and cycle lanes, sometimes walk up to the player and hiss, then lose interest
// Everything is cheap: ~150 animals, one matrix each per frame, five draw calls.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, paint, prep } from './look.js';
import { WATER_Y } from './water.js';
import { inside, rng, passageAt } from './geom.js';

const P = (g, hex) => paint(prep(g), hex);
const sph = (r, sx, sy, sz, x, y, z) => new THREE.SphereGeometry(r, 9, 6).scale(sx, sy, sz).translate(x, y, z);
const cone = (r, h, x, y, z, rx = Math.PI / 2) => new THREE.ConeGeometry(r, h, 6).rotateX(-rx).translate(x, y, z);
const legs = (hex, y, h, w = 0.05) => [-1, 1].map(s => P(new THREE.CylinderGeometry(0.012, 0.012, h, 4).translate(s * w, y - h / 2, 0.02), hex));

function duck(body, chest, head, bill, tail, ring = null, scale = 1) {
  const p = [
    P(sph(0.16, 1, 0.75, 1.65, 0, 0.17, 0.02), body),
    P(sph(0.12, 1, 1, 1, 0, 0.17, -0.16), chest),
    P(cone(0.08, 0.16, 0, 0.21, 0.27, -Math.PI / 2.6), tail),
    P(new THREE.CylinderGeometry(0.045, 0.06, 0.16, 6).rotateX(0.3).translate(0, 0.3, -0.2), head),
    P(sph(0.075, 1, 0.95, 1.15, 0, 0.39, -0.23), head),
    P(new THREE.BoxGeometry(0.05, 0.02, 0.1).translate(0, 0.375, -0.32), bill),
    P(sph(0.012, 1, 1, 1, 0.055, 0.41, -0.27), '#111'), P(sph(0.012, 1, 1, 1, -0.055, 0.41, -0.27), '#111'),
    ...legs('#e2862e', 0.08, 0.08),
  ];
  if (ring) p.push(P(new THREE.TorusGeometry(0.05, 0.012, 4, 10).rotateX(Math.PI / 2 - 0.3).translate(0, 0.29, -0.2), ring));
  return mergeGeometries(p).scale(scale, scale, scale);
}
function goose(body, wing, neck, head, patch, bill, leg) {
  return mergeGeometries([
    P(sph(0.2, 1, 0.8, 1.7, 0, 0.36, 0.03), body),
    P(sph(0.16, 1.05, 0.6, 1.5, 0, 0.42, 0.08), wing),
    P(cone(0.1, 0.18, 0, 0.42, 0.37, -Math.PI / 2.4), wing),
    P(new THREE.CylinderGeometry(0.04, 0.065, 0.32, 6).rotateX(0.25).translate(0, 0.58, -0.22), neck),
    P(sph(0.07, 1, 1, 1.25, 0, 0.75, -0.27), head),
    P(sph(0.03, 1.1, 1, 1, 0.045, 0.77, -0.29), patch), P(sph(0.03, 1.1, 1, 1, -0.045, 0.77, -0.29), patch),
    P(cone(0.03, 0.1, 0, 0.73, -0.37), bill),
    ...legs(leg, 0.2, 0.2, 0.07),
  ]);
}

const SPECIES = {
  drake: { geo: () => duck('#a3a29b', '#6f3f2b', '#1d6a3c', '#e5bb2d', '#2b2b2b', '#f2f2ee'), swim: true, speed: 0.9 },
  hen: { geo: () => duck('#8c6b4a', '#7d5d3e', '#7a5a3c', '#d1863a', '#6b5038'), swim: true, speed: 0.9 },
  duckling: { geo: () => duck('#cfae4e', '#e3c766', '#6d5530', '#5a4a30', '#6d5530', null, 0.42), swim: true, speed: 1.1 },
  egyptian: { geo: () => goose('#b89a74', '#5a3a2a', '#d9c8a8', '#dccbb0', '#6b3a28', '#d28474', '#d6877a'), swim: true, speed: 0.8 },
  greylag: { geo: () => goose('#938d82', '#6f6a62', '#8a857b', '#8f897f', '#8f897f', '#e58a35', '#e2a08f'), swim: true, speed: 0.8 },
};

export function buildAnimals({ data, ground, buildings, heightAt, audio }) {
  const r = rng(99), group = new THREE.Group(), mat = solidMaterial({ glow: false });
  const A = [], meshes = {};
  const inBuilding = (x, z) => buildings.grid.at(x, z).some(b => !b.walkable && !b.mh && !passageAt(b, x, z) && inside(b.rings, x, z));
  const isWater = (x, z) => ground.water(x, z);
  const isLand = (x, z) => !ground.water(x, z) && !inBuilding(x, z);
  // sample spawn points around Mekelpark and the ponds near the core of campus
  const sample = (pred, cx = 0, cz = -60, rad = 520, tries = 4000) => {
    for (let i = 0; i < tries; i++) {
      const x = cx + (r() * 2 - 1) * rad, z = cz + (r() * 2 - 1) * rad * 1.1;
      if (pred(x, z)) return [x, z];
    }
    return null;
  };
  const add = (sp, x, z, extra = {}) => {
    const a = { sp, x, z, yaw: r() * 6.28, state: isWater(x, z) ? 'swim' : 'walk', t: r() * 4, tx: x, tz: z, v: 0, ph: r() * 10, pitch: 0, k: A.length, ...extra };
    A.push(a); return a;
  };
  // duck groups
  for (let g = 0; g < 42; g++) {
    const p = sample(isWater) || sample(isLand); if (!p) continue;
    const n = 2 + Math.floor(r() * 4), lead = add(r() < 0.5 ? 'drake' : 'hen', ...p);
    for (let i = 1; i < n; i++) add(r() < 0.55 ? 'drake' : 'hen', p[0] + r() * 2, p[1] + r() * 2, { leader: lead });
  }
  // families: a hen and a line of ducklings
  for (let f = 0; f < 16; f++) {
    const p = sample(isWater); if (!p) continue;
    const mom = add('hen', ...p, { mom: true });
    let prev = mom;
    for (let i = 0, n = 4 + Math.floor(r() * 4); i < n; i++) prev = add('duckling', p[0] + i * 0.3, p[1], { follow: prev, mother: mom });
  }
  // geese: Egyptian pairs and greylag groups, mostly on the lawns
  const lawn = (x, z) => isLand(x, z) && ground.grass(x, z);
  for (let g = 0; g < 28; g++) { const p = sample(lawn); if (p) { const a = add('egyptian', ...p); add('egyptian', p[0] + 1, p[1] + 0.5, { leader: a }); } }
  for (let g = 0; g < 9; g++) { const p = sample(lawn); if (p) { const a = add('greylag', ...p); for (let i = 0; i < 3; i++) add('greylag', p[0] + r() * 3, p[1] + r() * 3, { leader: a }); } }

  for (const [k, s] of Object.entries(SPECIES)) {
    const list = A.filter(a => a.sp === k);
    const m = new THREE.InstancedMesh(s.geo(), mat, Math.max(1, list.length));
    m.count = list.length; m.frustumCulled = false;
    const c = new THREE.Color();
    list.forEach((a, i) => { a.i = i; m.setColorAt(i, c.setScalar(0.92 + r() * 0.14)); });
    meshes[k] = m; group.add(m);
  }

  const goal = (a, rad, pred) => { // a random reachable target nearby
    for (let i = 0; i < 12; i++) {
      const ang = r() * Math.PI * 2, d = rad * (0.3 + r() * 0.7), x = a.x + Math.cos(ang) * d, z = a.z + Math.sin(ang) * d;
      if (pred(x, z)) { a.tx = x; a.tz = z; return true; }
    }
    return false;
  };
  const shore = (a, wantWater, rad) => { // the nearest point of the other medium
    for (let d = 1.5; d < rad; d += 1.5) for (let i = 0; i < 12; i++) {
      const ang = i / 12 * Math.PI * 2 + r() * 0.3, x = a.x + Math.cos(ang) * d, z = a.z + Math.sin(ang) * d;
      if (wantWater ? isWater(x, z) : (isLand(x, z) && ground.grass(x, z))) { a.tx = x; a.tz = z; return true; }
    }
    return false;
  };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), pos = new THREE.Vector3(), scl = new THREE.Vector3(1, 1, 1);
  const voice = a => ({ egyptian: 'egyptian', greylag: 'honk', duckling: 'peep' })[a.sp] || 'quack';
  let frame = 0, quackT = 4;
  function update(dt, player) {
    frame++;
    const px = player.pos.x, pz = player.pos.z, fast = player.speed > 5;
    quackT -= dt;
    for (const a of A) {
      const dP = Math.hypot(a.x - px, a.z - pz);
      if (dP > 260 && frame > 1 && (frame + a.k) % 6) continue; // far away: think less often (but not before everybody has their place)
      const step = dP > 260 ? dt * 6 : dt;
      const sp = SPECIES[a.sp], water = isWater(a.x, a.z), goose = a.sp === 'egyptian' || a.sp === 'greylag';
      a.t -= step;
      // react to the player
      if (dP < (fast ? 5 : 2.2) && a.state !== 'flee' && !(goose && a.state === 'approach')) {
        a.state = 'flee'; a.t = 1.5 + r(); const k = 6 / Math.max(dP, 0.3); a.tx = a.x + (a.x - px) * k; a.tz = a.z + (a.z - pz) * k;
        if (audio && dP < 20 && r() < 0.5) audio.call(voice(a), [a.x, a.z]);
      }
      if (goose && a.state !== 'approach' && a.state !== 'flee' && !player.busy && dP < 14 && dP > 3 && r() < step * 0.04) {
        a.state = 'approach'; a.t = 5 + r() * 3;
      }
      // decide
      if (a.follow) { // ducklings: stay in line behind the one in front
        const f = a.follow, d = Math.hypot(f.x - a.x, f.z - a.z);
        a.tx = f.x - Math.sin(f.yaw) * -0.35; a.tz = f.z - Math.cos(f.yaw) * -0.35;
        a.v = d > 0.5 ? Math.min(2.2, d * 1.6) : 0;
        a.state = isWater(a.x, a.z) ? 'swim' : 'walk';
      } else if (a.state === 'approach') {
        a.tx = px; a.tz = pz; a.v = dP > 1.6 ? 0.9 : 0;
        if (dP < 2 && r() < step * 0.6) { if (audio) audio.call('hiss', [a.x, a.z]); player.onHiss?.(a); }
        if (a.t < 0) { a.state = 'walk'; goal(a, 12, isLand); a.t = 6; }
      } else if (a.state === 'flee') {
        a.v = goose ? 1.8 : 2.0;
        if (a.t < 0) { a.state = water ? 'swim' : 'walk'; a.t = 2; }
      } else if (a.leader && a.leader.state !== 'flee' && r() < 0.7) { // stay near the group's leader
        const L = a.leader, d = Math.hypot(L.x - a.x, L.z - a.z);
        if (d > 2.5) { a.tx = L.x + Math.sin(a.k) * 1.2; a.tz = L.z + Math.cos(a.k) * 1.2; a.v = sp.speed * (d > 6 ? 1.6 : 1); }
        else { a.v = 0; if (a.t < 0) { a.state = L.state === 'rest' ? 'rest' : water ? (r() < 0.3 ? 'dabble' : 'swim') : goose ? 'graze' : 'walk'; a.t = 2 + r() * 4; } }
      } else if (a.t < 0) {
        const roll = r();
        if (water) {
          if (!goose && roll < 0.25) { a.state = 'dabble'; a.t = 2 + r() * 3; a.v = 0; }
          else if (roll < (goose ? 0.5 : 0.36) && shore(a, false, 18)) { a.state = 'walk'; a.t = 12; a.v = sp.speed; }
          else { a.state = 'swim'; goal(a, 14, isWater); a.t = 4 + r() * 6; a.v = sp.speed * 0.7; }
        } else {
          if (roll < (goose ? 0.15 : 0.3) && shore(a, true, 30)) { a.state = 'walk'; a.t = 14; a.v = sp.speed; }
          else if (roll < 0.55) { a.state = goose ? 'graze' : 'rest'; a.t = goose ? 3 + r() * 5 : 10 + r() * 25; a.v = 0; }
          else { a.state = 'walk'; goal(a, goose ? 16 : 9, (x, z) => isLand(x, z) && (goose || ground.grass(x, z) || r() < 0.3)); a.t = 4 + r() * 5; a.v = sp.speed * 0.6; }
        }
      }
      // move toward the target, turning gradually; never into a building, never onto water unless allowed
      const dx = a.tx - a.x, dz = a.tz - a.z, d = Math.hypot(dx, dz);
      let moving = 0;
      if (a.v > 0 && d > 0.15 && a.state !== 'rest' && a.state !== 'dabble' && a.state !== 'graze') {
        const want = Math.atan2(-dx, -dz);
        a.yaw += Math.atan2(Math.sin(want - a.yaw), Math.cos(want - a.yaw)) * Math.min(1, step * 4);
        const s = Math.min(d, a.v * step), nx = a.x - Math.sin(a.yaw) * s, nz = a.z - Math.cos(a.yaw) * s;
        if (!inBuilding(nx, nz)) { a.x = nx; a.z = nz; moving = s / Math.max(step, 1e-3); }
        else { a.t = 0; a.state = 'walk'; }
      }
      // pose
      const onWater = isWater(a.x, a.z); if (audio && onWater && !a.wet && a.wet !== undefined && !a.follow && dP < 25) audio.call('splash', [a.x, a.z], a.state === 'flee' ? 1 : 0.6); a.wet = onWater;
      a.ph += moving * step * (onWater ? 2 : 9);
      const y = onWater ? WATER_Y - (goose ? 0.18 : 0.12) + Math.sin(a.ph * 0.6 + a.k) * 0.01 : heightAt(a.x, a.z) - (a.state === 'rest' ? 0.07 : 0);
      let pitch = 0, roll = 0;
      if (a.state === 'dabble') pitch = 1.25 + Math.sin(a.ph + frame * 0.05) * 0.1;   // tail up, head under
      else if (a.state === 'graze') pitch = 0.5 + Math.max(0, Math.sin(frame * 0.12 + a.k)) * 0.25;
      if (!onWater && moving) roll = Math.sin(a.ph) * 0.14;                        // the waddle
      a.pitch += (pitch - a.pitch) * Math.min(1, step * 5);
      e.set(-a.pitch * 0.9 * (a.state === 'dabble' ? 1 : 0.6), a.yaw, roll);
      q.setFromEuler(e);
      pos.set(a.x, y + (a.state === 'dabble' ? 0.08 : 0), a.z);
      m4.compose(pos, q, scl);
      meshes[a.sp].setMatrixAt(a.i, m4);
    }
    for (const m of Object.values(meshes)) m.instanceMatrix.needsUpdate = true;
    // ambient quacks near the player
    if (audio && quackT < 0) {
      quackT = 5 + r() * 11;
      let best = null; for (const a of A) { const d = Math.hypot(a.x - px, a.z - pz); if (d < 30 && (!best || d < best.d)) best = { a, d }; }
      if (best && r() < 0.6) audio.call(voice(best.a), [best.a.x, best.a.z]);
    }
  }
  return { group, update, list: A, stats: { animals: A.length } };
}
