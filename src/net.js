// net.js: multiplayer. Each client sends its position, pose and look ~10 times a second to a tiny relay (a
// Cloudflare Worker with a Durable Object in production, server/worker.js; tools/relay.py locally). Other players are
// drawn with the same character rig, interpolated ~150 ms behind, with their name floating above them.
// With no server configured the game simply stays single-player.
import * as THREE from 'three';
import { createCharacter } from './character.js';
import { rideBike } from './bike.js';
import { strideOf } from './rig.js';

const clean = s => String(s || '').replace(/[^\p{L}\p{N} _.\-']/gu, '').slice(0, 18).trim();

export function createNet({ url, scene, camera, labels, getSelf, crowd, onStatus, onEvent }) {
  const peers = new Map();
  let ws = null, id = null, sendT = 0, retry = 1, closed = false, lastSent = '';

  function connect() {
    if (!url || closed) return;
    onStatus?.('connecting');
    try { ws = new WebSocket(url); } catch { schedule(); return; }
    ws.onopen = () => { retry = 1; const s = getSelf(); send({ t: 'hello', name: clean(s.name) || 'Student', look: s.look }); onStatus?.('online'); };
    ws.onmessage = ev => { let m; try { m = JSON.parse(ev.data); } catch { return; } handle(m); };
    ws.onclose = () => { onStatus?.('offline'); for (const p of peers.values()) drop(p); peers.clear(); schedule(); };
    ws.onerror = () => ws?.close();
  }
  function schedule() { if (!closed) setTimeout(connect, Math.min(30000, 1500 * (retry *= 2))); }
  const send = m => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };

  function peer(pid) {
    let p = peers.get(pid);
    if (!p) {
      const char = createCharacter();
      const label = document.createElement('div'); label.className = 'name-tag'; labels.appendChild(label);
      p = { id: pid, char, label, rig: new THREE.Group(), buf: [], name: 'Student', mode: 'walk', bike: null, phase: 0, wave: 0, t: 0 };
      p.rig.add(char.root); scene.add(p.rig); p.body = crowd?.body({ kind: 'peer', on: false, r: 0.33 });
      peers.set(pid, p);
    }
    return p;
  }
  function drop(p) { scene.remove(p.rig); p.label.remove(); p.char.dispose(); if (p.body) crowd.drop(p.body); }
  function handle(m) {
    if (m.t === 'welcome') { id = m.id; onStatus?.('online', m.count); }
    else if (m.t === 'hello' || m.t === 'join') { if (m.id === id) return; const p = peer(m.id); p.name = clean(m.name) || 'Student'; p.label.textContent = p.name; if (m.look) p.char.setLook(m.look); }
    else if (m.t === 'leave') { const p = peers.get(m.id); if (p) { drop(p); peers.delete(m.id); } }
    else if (m.t === 's') {
      if (m.id === id) return;
      const p = peer(m.id);
      p.buf.push({ at: performance.now(), x: m.x, y: m.y, z: m.z, yaw: m.yaw, mode: m.m, w: m.w, b: m.b });
      if (p.buf.length > 20) p.buf.shift();
    } else if (m.t === 'e') { const p = peers.get(m.id); if (p && m.e === 'wave') p.wave = 2.2; onEvent?.(m, p); }
    else if (m.t === 'count') onStatus?.('online', m.count);
  }

  const v = new THREE.Vector3();
  function update(dt, showNames = true) {
    sendT -= dt;
    if (ws?.readyState === 1 && sendT <= 0) {
      sendT = 0.1;
      const s = getSelf();
      const msg = { t: 's', x: +s.pos.x.toFixed(2), y: +s.pos.y.toFixed(2), z: +s.pos.z.toFixed(2), yaw: +s.yaw.toFixed(3), m: s.mode === 'ride' ? 'sit' : s.mode, w: s.wave ? 1 : 0, b: s.bikeColor };
      const key = JSON.stringify(msg);
      if (key !== lastSent || Math.random() < 0.05) { send(msg); lastSent = key; }
    }
    const now = performance.now() - 150, w = innerWidth, h = innerHeight;
    for (const p of peers.values()) {
      const b = p.buf; if (!b.length) continue;
      let i = b.length - 1; while (i > 0 && b[i - 1].at > now) i--;
      const a = b[Math.max(0, i - 1)], c = b[i], k = c.at === a.at ? 1 : THREE.MathUtils.clamp((now - a.at) / (c.at - a.at), 0, 1);
      const x = a.x + (c.x - a.x) * k, y = a.y + (c.y - a.y) * k, z = a.z + (c.z - a.z) * k;
      const moved = Math.hypot(x - p.rig.position.x, z - p.rig.position.z);
      p.rig.position.set(x, y, z);
      p.rig.rotation.y = a.yaw + Math.atan2(Math.sin(c.yaw - a.yaw), Math.cos(c.yaw - a.yaw)) * k;
      if (c.mode === 'bike' && !p.bike) { p.bike = rideBike(c.b || '#1f1f22'); p.rig.add(p.bike.group); }
      if (c.mode !== 'bike' && p.bike) { p.rig.remove(p.bike.group); p.bike = null; }
      p.t += dt; p.v = (p.v || 0) + (Math.min(12, moved / Math.max(dt, 1e-3)) - (p.v || 0)) * Math.min(1, dt * 8); p.phase = (p.phase + moved / strideOf(Math.max(0.4, p.v))) % 1; p.dist = (p.dist || 0) + moved;
      if (p.body) Object.assign(p.body, { on: true, x, y, z, vx: p.v * -Math.sin(p.rig.rotation.y), vz: p.v * -Math.cos(p.rig.rotation.y), r: p.bike ? 0.42 : 0.33 });
      if (p.act) { p.act.u += dt / p.act.time; if (p.act.u >= 1) p.act = null; }
      if (p.bike) p.bike.spin(p.dist);
      p.wave = Math.max(0, p.wave - dt);
      const mode = c.mode === 'sign' ? 'sitHigh' : c.mode === 'walk' ? 'walk' : c.mode;
      p.waveK = (p.waveK || 0) + ((c.w || p.wave > 0 ? 1 : 0) - (p.waveK || 0)) * Math.min(1, dt * 8);
      p.char.pose({ mode, phase: p.phase, speed: p.v, t: p.t, wave: p.waveK, halt: p.bike && p.v < 0.4 ? 1 : 0, act: p.act, crank: p.dist / 0.34 / 2.4 / (Math.PI * 2) }, dt);
      // name tag
      v.set(x, y + 2.15, z).project(camera);
      const vis = showNames && v.z < 1 && camera.position.distanceTo(p.rig.position) < 70;
      p.label.style.display = vis ? 'block' : 'none';
      if (vis) p.label.style.transform = `translate(${(v.x * 0.5 + 0.5) * w}px, ${(-v.y * 0.5 + 0.5) * h}px) translate(-50%, -100%)`;
    }
  }
  return {
    connect, update, peers,
    emit(e, d) { send(d ? { t: 'e', e, d } : { t: 'e', e }); },
    rename(name, look) { send({ t: 'hello', name: clean(name) || 'Student', look }); },
    close() { closed = true; ws?.close(); },
    get online() { return ws?.readyState === 1; },
  };
}
