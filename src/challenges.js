// challenges.js: small, optional things to do. Nothing is required.
//  - Golden ducks: ten hidden around campus (under the Aula, up on the Library roof, by the ponds...). Walk into one.
//  - Bike time trials: ride a bike through a cyan ring on the ground to start; ride through the gates in order.
// Progress and best times are kept in localStorage.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, paint, prep } from './look.js';
import { _t } from './lang.js';

const KEY = 'campusDelft.progress.v1';
export const load = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
export const save = s => { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* private mode */ } };

function duckGeo() {
  const g = '#ffcf33', P = (geo, c) => paint(prep(geo), c, 0.6);
  return mergeGeometries([
    P(new THREE.SphereGeometry(0.22, 12, 8).scale(1, 0.8, 1.25).translate(0, 0.2, 0), g),
    P(new THREE.SphereGeometry(0.14, 12, 8).translate(0, 0.42, -0.14), g),
    P(new THREE.ConeGeometry(0.05, 0.14, 6).rotateX(-Math.PI / 2).translate(0, 0.4, -0.3), '#ff8a2a'),
    P(new THREE.SphereGeometry(0.02, 6, 4).translate(0.06, 0.46, -0.25), '#111'), P(new THREE.SphereGeometry(0.02, 6, 4).translate(-0.06, 0.46, -0.25), '#111'),
  ]);
}

export function createChallenges({ scene, spots, trials, groundAt, audio, toast, state }) {
  const prog = Object.assign({ ducks: [], best: {}, seen: [] }, load());
  // ---- golden ducks
  const mesh = new THREE.InstancedMesh(duckGeo(), solidMaterial(), spots.length);
  mesh.frustumCulled = false; scene.add(mesh);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), zero = new THREE.Vector3();
  const ducks = spots.map((s, i) => ({ ...s, i, y: s.y ?? groundAt(s.x, s.z, 50), got: prog.ducks.includes(s.id) }));

  // ---- trials: start rings on the ground, gates (vertical rings) along the route
  const ringGeo = new THREE.TorusGeometry(3.2, 0.12, 6, 40).rotateX(Math.PI / 2);
  const gateGeo = new THREE.TorusGeometry(3.4, 0.22, 6, 40);
  const ringMat = new THREE.MeshBasicMaterial({ color: '#00A6D6', transparent: true, opacity: 0.85, depthWrite: false });
  const gateMat = new THREE.MeshBasicMaterial({ color: '#ffd24a', transparent: true, opacity: 0.9, depthWrite: false });
  const starts = trials.map(t => {
    const m = new THREE.Mesh(ringGeo, ringMat); const [x, z] = t.points[0];
    m.position.set(x, groundAt(x, z, 1) + 0.08, z); scene.add(m); m.layers.set(1); return m;
  });
  const gate = new THREE.Mesh(gateGeo, gateMat); gate.visible = false; gate.layers.set(1); scene.add(gate);
  let run = null, cooldown = 0;

  function placeGate() {
    const t = run.trial, i = run.next, [x, z] = t.points[i], [px, pz] = t.points[i - 1];
    gate.position.set(x, groundAt(x, z, 1) + 3.4, z);
    const d = t.dirs?.[i]; gate.rotation.set(0, d ? Math.atan2(d[0], d[1]) : Math.atan2(x - px, z - pz), 0); // face along the route
    gate.visible = true;
  }
  const fmt = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`;

  function update(dt, player) {
    const t = performance.now() / 1000;
    // ducks spin and bob; walk into one to collect it
    for (const d of ducks) {
      if (d.got) { m4.compose(zero, q, zero); mesh.setMatrixAt(d.i, m4); continue; }
      q.setFromAxisAngle(up, t * 1.5 + d.i);
      m4.compose(v.set(d.x, d.y + 0.35 + Math.sin(t * 2 + d.i) * 0.08, d.z), q, one);
      mesh.setMatrixAt(d.i, m4);
      if (Math.hypot(player.pos.x - d.x, player.pos.z - d.z) < 1.3 && Math.abs(player.pos.y - d.y) < 2.5) {
        d.got = true; prog.ducks.push(d.id); save(prog);
        audio?.call('ding'); audio?.call('quack');
        const n = ducks.filter(x => x.got).length;
        toast(`<b>${_t('Golden duck {n}/{all}', { n, all: ducks.length })}</b><br>${_t(d.hint || 'Found one!')}`);
        if (n === ducks.length) toast(_t('<b>All golden ducks found.</b> The geese are, grudgingly, impressed.'));
      }
    }
    mesh.instanceMatrix.needsUpdate = true;
    for (const s of starts) s.material.opacity = 0.55 + Math.sin(t * 3) * 0.3;

    // trials
    cooldown -= dt;
    let hud = null;
    if (!run && cooldown < 0) {
      trials.forEach((tr, k) => {
        const [x, z] = tr.points[0];
        if (Math.hypot(player.pos.x - x, player.pos.z - z) < 3.2) {
          if (player.mode !== 'bike') { if (!state.toldBike) { toast(`<b>${_t(tr.name)}</b><br>${_t('Grab a bike first, then ride through the ring.')}`); state.toldBike = true; cooldown = 6; } return; }
          run = { trial: tr, k, next: 1, t0: performance.now() / 1000 };
          placeGate(); audio?.call('bell'); toast(_t('<b>{name}</b> started. Ride through the yellow gates.', { name: _t(tr.name) }));
        }
      });
    }
    if (run) {
      if (player.mode !== 'bike') { toast(_t('Time trial cancelled (you got off your bike).')); run = null; gate.visible = false; cooldown = 3; }
      else {
        const el = performance.now() / 1000 - run.t0, [gx, gz] = run.trial.points[run.next];
        const dist = Math.hypot(player.pos.x - gx, player.pos.z - gz);
        gate.rotation.y += 0; gate.material.opacity = 0.7 + Math.sin(t * 6) * 0.2;
        if (dist < 4.2) {
          run.next++; audio?.call(run.next >= run.trial.points.length ? 'done' : 'gate');
          if (run.next >= run.trial.points.length) {
            const best = prog.best[run.trial.id];
            const rec = !best || el < best;
            if (rec) { prog.best[run.trial.id] = +el.toFixed(2); save(prog); }
            toast(`<b>${_t(run.trial.name)}</b>: ${fmt(el)} &middot; ${rec ? _t('new best!') : _t('best {time}', { time: fmt(best) })}`);
            run = null; gate.visible = false; cooldown = 4;
          } else placeGate();
        }
        if (run) hud = { name: run.trial.name, time: fmt(el), target: run.trial.points[run.next], gate: `${run.next}/${run.trial.points.length - 1}`, dist };
      }
    }
    return hud;
  }
  return {
    update, prog, ducks, trials, fmt,
    markers() {
      const m = ducks.filter(d => d.got).map(d => ({ kind: 'duck', x: d.x, z: d.z }));
      for (const tr of trials) m.push({ kind: 'trial', x: tr.points[0][0], z: tr.points[0][1] });
      if (run) { const [x, z] = run.trial.points[run.next]; m.push({ kind: 'target', x, z }); }
      return m;
    },
    cancel() { if (run) { run = null; gate.visible = false; } },
    get running() { return !!run; },
  };
}
