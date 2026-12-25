// net.js: the other players. Talks to the server (server/worker.js) and draws everybody it tells us about: walking, on a
// bike, on a bench, in a seat on the tram, with their name and what they say above their head.
//
// Your own movement goes out as a string of positions in one message, a few times a second when somebody is near, less
// often when nobody is, never when you stand still or are alone on campus: the server is free up to so many messages a day.
// Other players are drawn a moment behind the time, so that there is always a next position to move towards; that moment is
// as short as the messages of each of them allow.
// Without a server, or without a connection, everything else simply works as it does alone.
import * as THREE from 'three';
import { createCharacter, CLOTHES, SKINS, HAIRS, HAIR_STYLES, TOP_STYLES, BOTTOM_STYLES, BUILDS, HEIGHTS, BEARDS, EXTRAS, defaultLook } from './character.js';
import { rideBike } from './bike.js';
import { strideOf, EMOTES, EMOTE_END, emoteFits } from './rig.js';
import { solidMaterial, paint, prep } from './look.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clock } from './world.js';

export const VERSION = 2, MODES = ['walk', 'bike', 'sit', 'sitGround', 'lie', 'sign', 'ride', 'climb', 'air'];
const WAVE = 64, STILL = 128, SAMPLE = 16, TAG = 75, U32 = 2 ** 32;
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const RANGE = { skin: SKINS, hair: HAIRS, hairStyle: HAIR_STYLES, top: CLOTHES, topStyle: TOP_STYLES, bottom: CLOTHES, bottomStyle: BOTTOM_STYLES, shoes: CLOTHES, build: BUILDS, height: HEIGHTS, beard: BEARDS, extra: EXTRAS };
const dress = l => { const o = { ...defaultLook() }; for (const k in RANGE) if (Number.isInteger(l?.[k])) o[k] = l[k] % RANGE[k].length; return o; }; // never trust a number from outside
const pack = hex => { const c = parseInt((hex || '#1f1f22').slice(1), 16); return ((c >> 16) & 0xe0) | ((c >> 11) & 0x1c) | ((c >> 6) & 3); }, unpack = b => '#' + [(b & 0xe0) / 0xe0, (b & 0x1c) / 0x1c, (b & 3) / 3].map(v => Math.round(v * 235 + 10).toString(16).padStart(2, '0')).join(''); // a bike's colour in one byte

export function createNet({ url, scene, camera, labels, me, crowd, tram, mobile = false, sees = () => true, on = {} }) {
  const roster = new Map(), peers = new Map(), far = new Map(), MOST = mobile ? 14 : 36; // everybody online, those in sight, where the rest is; and how many are drawn in full
  let ws = null, id = null, rate = 250, wait = 1500, timer = 0, stop = false, over = false, quiet = 0;
  const send = m => { if (ws?.readyState === 1) ws.send(typeof m === 'string' ? m : JSON.stringify(m)); }, now = () => clock.t * 1000;

  // ---- the connection
  function connect() {
    stop = over = false; clearTimeout(timer); if (!url || ws) return; on.status?.('connecting'); let s; try { s = new WebSocket(url); } catch { return again(); } ws = s; s.binaryType = 'arraybuffer';
    s.onopen = () => { const l = me().look; s.send(JSON.stringify({ t: 'hello', v: VERSION, name: me().name, look: l, key: key(), most: mobile ? 24 : 60, now: Date.now() })); };
    s.onmessage = e => { quiet = 0; if (typeof e.data !== 'string') return moves(new DataView(e.data)); if (e.data[0] !== '{') return; let m; try { m = JSON.parse(e.data); } catch { return; } hear(m); };
    s.onclose = () => { if (ws === s) lost(); }; s.onerror = () => s.close();
  }
  function lost() { ws = null; id = null; for (const p of peers.values()) drop(p); peers.clear(); roster.clear(); far.clear(); queue.length = 0; on.lost?.(); on.status?.('offline'); again(); }
  function again() { if (stop || over || document.hidden) return; clearTimeout(timer); timer = setTimeout(connect, wait * (0.7 + Math.random() * 0.6)); wait = Math.min(60e3, wait * 1.8); }
  function close() { stop = true; clearTimeout(timer); const s = ws; if (s) { lost(); s.close(); } }
  let away = Date.now(); if (url) {
    setInterval(() => { if (ws?.readyState !== 1) return; quiet++; if (quiet > 2) ws.close(); else ws.send('ping'); if (document.hidden && Date.now() - away > 10 * 60e3) ws.close(); }, 45e3); // nobody looks at this page for ten minutes: give up the place
    document.addEventListener('visibilitychange', () => { away = Date.now(); if (!document.hidden && !stop && !over && !ws) { wait = 1500; connect(); } });
  }
  const key = () => { const K = 'campusDelft.key'; try { let k = localStorage.getItem(K); if (!k) localStorage.setItem(K, k = crypto.randomUUID()); return k; } catch { return String(Math.random()); } }; // only so that the server knows you again when you come back

  function hear(m) {
    if (m.t === 'hi') {
      id = m.id; wait = 1500; rate = m.rate; quick = Infinity; time(m); for (const s of [1, 3, 6, 12]) setTimeout(() => send({ t: 'time', now: Date.now() }), s * 1000);
      for (const [i, name, look, tag] of m.players) roster.set(i, { id: i, name, look, tag }); last = null; on.hi?.(m); on.status?.('online');
    } else if (m.t === 'time') time(m);
    else if (m.t === 'in') { roster.set(m.id, m); last = null; on.status?.('online'); on.in?.(m); }
    else if (m.t === 'out') { roster.delete(m.id); far.delete(m.id); gone(m.id); on.status?.('online'); }
    else if (m.t === 'look') { roster.set(m.id, { ...roster.get(m.id), ...m }); const p = peers.get(m.id); if (p) { p.name = m.name; p.label.firstChild.textContent = m.name; p.look = dress(m.look); p.char?.setLook(p.look); } }
    else if (m.t === 'wave') { const p = peers.get(m.id); if (p) p.wave = 2.2; }
    else if (m.t === 'emote') { const p = peers.get(m.id); if (p && emoteFits(m.k, p.mode, p.v)) p.emote = { k: m.k, t: 0 }; }
    else if (m.t === 'say') { if (m.id === id) bubble(self, m.m); else { const p = peers.get(m.id); if (p) bubble(p, m.m); } }
    else if (m.t === 'rate') rate = m.r;
    else if (m.t === 'closed' || m.t === 'old') { over = true; on[m.t]?.(m); if (m.t === 'closed' && m.until > Date.now()) timer = setTimeout(connect, Math.min(864e5, m.until - Date.now()) + Math.random() * 12e4); } // open again after midnight, not everybody in the same second
    else on[m.t]?.(m);
  }

  // the server's clock: asked a few times, the quickest answer is the most exact
  let quick = Infinity;
  function time(m) { const trip = Date.now() - m.echo; if (trip >= quick) return; quick = trip; const s = (m.now + trip / 2 - Date.now()) / 1000; clock.skew = Math.abs(s) < 0.02 ? 0 : s; }

  // ---- your own movement
  const queue = []; let last = null, sampleAt = 0, sentAt = 0, sent = [0, 0]; // sent: where the server thinks you are
  function sample(fast) {
    const s = me(), ride = s.seat, mode = MODES.indexOf(s.mode === 'walk' && !s.ground ? 'air' : s.mode), q = { t: now(), x: s.pos.x, z: s.pos.z, y: ride ? ride.k * 100 + ride.i : clamp(Math.round(s.pos.y * 100), -3e4, 3e4), yaw: ride ? ride.n : Math.round(turn(0, s.yaw) / Math.PI * 32767) & 65535, f: mode | (s.wave ? WAVE : 0), b: s.mode === 'bike' ? pack(s.bikeColor) : 0 };
    const same = last && (ride ? q.y === last.y && q.yaw === last.yaw : Math.abs(q.x - last.x) + Math.abs(q.z - last.z) < 0.02 && Math.abs(q.y - last.y) < 2 && Math.abs(((q.yaw - last.yaw + 32768) & 65535) - 32768) < 260) && q.f === (last.f & ~STILL) && q.b === last.b;
    if (same && last.f & STILL) return; if (same || ride) q.f |= STILL; // the last one before you stand still says so
    queue.push(q); last = q; if (!fast && queue.length > 24) queue.shift();
  }
  function flush() {
    if (!queue.length) return; const n = Math.min(24, queue.length), Q = queue.splice(-n), v = new DataView(new ArrayBuffer(6 + n * SAMPLE)), t0 = Q[0].t; queue.length = 0; v.setUint8(0, 1); v.setUint32(1, Math.floor(t0) % U32, true); v.setUint8(5, n);
    Q.forEach((q, i) => { const o = 6 + i * SAMPLE; v.setUint16(o, clamp(Math.round(q.t - t0), 0, 65535), true); v.setInt32(o + 2, Math.round(q.x * 256), true); v.setInt32(o + 6, Math.round(q.z * 256), true); v.setInt16(o + 10, q.y, true); v.setUint16(o + 12, q.yaw, true); v.setUint8(o + 14, q.f); v.setUint8(o + 15, q.b); });
    ws.send(v.buffer); sent = [Q[n - 1].x, Q[n - 1].z];
  }
  function report(dt) {
    if (!id || ws?.readyState !== 1 || !roster.size) return; const s = me(); let d = Infinity; for (const p of peers.values()) d = Math.min(d, p.d);
    const alone = !peers.size, every = alone ? 4000 : s.game ? Math.max(110, rate * 0.5) : d < 40 ? rate : rate * 2; sampleAt -= dt * 1000; sentAt += dt * 1000;
    if (alone) { // nobody in sight: only roughly where you are, so the server can tell when somebody is (60 m at once: you travelled by the map, tell it now)
      const far = Math.hypot(s.pos.x - sent[0], s.pos.z - sent[1]); if (sentAt < 1500 || (last && (far < 12 || (sentAt < every && far < 60)))) return; queue.length = 0; last = null; sample(true); sentAt = 0; return flush(); }
    if (sampleAt <= 0) { sampleAt = Math.max(s.game ? 60 : 100, every / 12); sample(); }
    if (queue.length && (sentAt >= every || (last?.f & STILL && sentAt >= every * 0.6))) { sentAt = 0; flush(); }
  }

  // ---- everybody else
  function moves(v) {
    const kind = v.getUint8(0), n = v.byteLength;
    if (kind === 3) { for (let o = 1; o < n; o += 2) gone(v.getUint16(o, true)); return; }
    if (kind === 4) { far.clear(); for (let o = 1; o < n; o += 6) { const i = v.getUint16(o, true); if (i !== id) far.set(i, [v.getInt16(o + 2, true), v.getInt16(o + 4, true)]); } return; }
    if (kind !== 2) return; const T = now();
    for (let o = 1; o < n;) {
      const i = v.getUint16(o, true), k = v.getUint8(o + 2), t0 = T + ((v.getUint32(o + 3, true) - Math.floor(T) % U32) | 0), p = peer(i); o += 7;
      for (let j = 0; j < k; j++, o += SAMPLE) { if (!p) continue; const f = v.getUint8(o + 14), q = { t: t0 + v.getUint16(o, true), x: v.getInt32(o + 2, true) / 256, z: v.getInt32(o + 6, true) / 256, y: v.getInt16(o + 10, true), yaw: v.getUint16(o + 12, true), mode: MODES[f & 15] || 'walk', still: !!(f & STILL), wave: !!(f & WAVE), b: v.getUint8(o + 15) }; q.r = q.yaw / 32767 * Math.PI; const e = p.buf.at(-1); if (!e || q.t > e.t) p.buf.push(q); }
      if (!p || !p.buf.length) continue; const e = p.buf.at(-1), behind = T - e.t, gap = p.heard && !p.rest ? Math.min(2500, T - p.heard) : 0; p.heard = T; if (p.rest !== false) p.need = 0; p.rest = e.still; // after standing still: a new start
      p.need = Math.max(behind + gap, (p.need || 0) * 0.93); if (p.delay === undefined) p.delay = p.need; while (p.buf.length > 60) p.buf.shift();
    }
  }
  const clash = () => { const s = me().seat, k = s && (s.k * 100 + s.i) * 1000 + s.n; return !!s && [...peers.values()].some(p => p.seatOf === k && p.id < id); }; // two in the same seat: the last to come moves over
  function peer(i) {
    let p = peers.get(i); if (p) return p; const r = roster.get(i); if (!r) return null;
    const label = document.createElement('div'); label.className = 'name-tag'; label.append(document.createElement('span')); label.firstChild.textContent = r.name; label.style.display = 'none'; labels.appendChild(label);
    p = { id: i, name: r.name, look: dress(r.look), label, rig: new THREE.Group(), char: null, buf: [], x: 0, y: 0, z: 0, yaw: 0, v: 0, vy: 0, dist: 0, phase: 0, wave: 0, waveK: 0, t: Math.random() * 9, d: 999, mode: 'walk', stance: 0, act: null, emote: null, seen: 1, body: crowd?.body({ kind: 'peer', on: false, r: 0.33 }) };
    p.rig.visible = false; scene.add(p.rig); peers.set(i, p); return p;
  }
  function gone(i) { const p = peers.get(i); if (p) { drop(p); peers.delete(i); } }
  function drop(p) { scene.remove(p.rig); p.label.remove(); p.char?.dispose(); if (p.body) crowd.drop(p.body); }

  // where somebody is at this moment (a little ago)
  function place(p, dt) {
    const B = p.buf, want = clamp((p.need || 200) + 40, 90, 4000); p.delay = p.delay - want > 1200 || (B.length && B.at(-1).still && now() - want > B.at(-1).t && now() - p.delay > B.at(-1).t) ? want : p.delay + clamp(want - p.delay, -dt * 100, dt * 400); const T = now() - p.delay; if (!B.length) return false;
    let i = B.length - 1; while (i > 0 && B[i - 1].t > T) i--; if (i > 2) { B.splice(0, i - 2); i = 2; } let b = B[i], a = B[Math.max(0, i - 1)], x = b.x, z = b.z, y = b.y, r = b.r, m = b;
    if (T < b.t && a !== b) { const t0 = a.still ? Math.max(a.t, b.t - 130) : a.t, k = clamp((T - t0) / (b.t - t0 || 1), 0, 1), jump = Math.hypot(b.x - a.x, b.z - a.z) > 5 + 16 * (b.t - t0) / 1000; m = k < 1 ? a : b; if (jump) { m = b; } else { x = a.x + (b.x - a.x) * k; z = a.z + (b.z - a.z) * k; if (a.mode !== 'ride' && b.mode !== 'ride') { y = a.y + (b.y - a.y) * k; r = a.r + turn(a.r, b.r) * k; } else { y = m.y; r = m.r; } } }
    else if (T > b.t && !b.still && a !== b && b.t - a.t < 600) { const k = Math.min(250, T - b.t) / (b.t - a.t), s = Math.hypot(b.x - a.x, b.z - a.z); if (s < 8) { x += (b.x - a.x) * k; z += (b.z - a.z) * k; } } // nothing new yet: straight on for a moment
    const px = p.x, pz = p.z, py = p.y; p.mode = m.mode; p.waving = m.wave;
    if (m.mode === 'ride') { const q = tram?.seat(Math.floor(m.y / 100), m.y % 100, m.yaw); p.seatOf = m.y * 1000 + m.yaw; if (q) { p.x = q.x; p.y = q.y; p.z = q.z; p.yaw = q.yaw; } p.v = 0; return true; }
    p.seatOf = -1; p.x = x; p.z = z; p.y = y / 100; p.yaw = r; const mv = Math.hypot(p.x - px, p.z - pz), v = mv / Math.max(dt, 1e-3); if (mv > 4) p.v = 0; else { p.v += (v - p.v) * Math.min(1, dt * 9); p.dist += mv; p.phase = (p.phase + mv / strideOf(Math.max(0.4, p.v))) % 1; } if (mv > 1e-4) { const c = Math.cos(p.yaw), s = Math.sin(p.yaw), dx = (p.x - px) / mv, dz = (p.z - pz) / mv; p.dir = [dx * c - dz * s, dx * s + dz * c]; p.go = [dx * p.v, dz * p.v]; } else p.go = [0, 0]; p.vy = (p.y - py) / Math.max(dt, 1e-3); p.bike = m.mode === 'bike' ? m.b : -1;
    return true;
  }

  // further off, or when it is very busy: a simple figure in the colours of their clothes
  const figure = () => { const b = (w, h, d, x, y, z, c, t) => { const g = prep(paint(prep(new THREE.BoxGeometry(w, h, d).translate(x, y, z)), c)); g.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count).fill(t), 1)); return g; }; return mergeGeometries([b(0.13, 0.84, 0.15, -0.09, 0.42, 0, '#3a4354', 0), b(0.13, 0.84, 0.15, 0.09, 0.42, 0, '#3a4354', 0), b(0.4, 0.6, 0.22, 0, 1.13, 0, '#ffffff', 1), b(0.1, 0.56, 0.12, -0.25, 1.12, 0, '#ffffff', 1), b(0.1, 0.56, 0.12, 0.25, 1.12, 0, '#ffffff', 1), b(0.19, 0.25, 0.21, 0, 1.58, 0, '#c99b7c', 0), b(0.21, 0.1, 0.23, 0, 1.72, 0.01, '#3a2a20', 0)]); };
  let crowdMesh = null; const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();
  function plain(list) {
    if (!list.length) { if (crowdMesh) crowdMesh.count = 0; return; }
    if (!crowdMesh) { crowdMesh = new THREE.InstancedMesh(figure(), solidMaterial({ tintAttr: true, glow: false }), 64); crowdMesh.frustumCulled = false; crowdMesh.setColorAt(0, col.set('#fff')); crowdMesh.castShadow = false; crowdMesh.layers.set(1); scene.add(crowdMesh); }
    const n = Math.min(64, list.length); for (let i = 0; i < n; i++) { const p = list[i], low = /sit|ride/.test(p.mode) ? 0.55 : p.mode === 'lie' ? 0.15 : 1; one.y = low; crowdMesh.setMatrixAt(i, m4.compose(v3.set(p.x, p.y, p.z), q4.setFromAxisAngle(up, p.yaw), one)); crowdMesh.setColorAt(i, col.set(CLOTHES[p.look.top])); } one.y = 1;
    crowdMesh.count = n; crowdMesh.instanceMatrix.needsUpdate = true; crowdMesh.instanceColor.needsUpdate = true;
  }

  // ---- names, and what people say
  const self = { label: null };
  function bubble(p, text) {
    if (p === self && !self.label) { self.label = document.createElement('div'); self.label.className = 'name-tag mine'; labels.appendChild(self.label); }
    p.say?.el.remove(); const el = document.createElement('p'); el.className = 'say'; el.textContent = text; p.label.append(el); p.say = { el, left: Math.min(11, 4.5 + text.length * 0.07) };
  }
  function tag(p, x, y, z, dt, name, w, h) {
    if (p.say) { p.say.left -= dt; if (p.say.left < 0.4) p.say.el.classList.add('off'); if (p.say.left <= 0) { p.say.el.remove(); p.say = null; } }
    let show = name || !!p.say; if (show) { v3.set(x, y, z).project(camera); show = v3.z < 1 && Math.abs(v3.x) < 1.2 && Math.abs(v3.y) < 1.3; }
    const css = show ? 'flex' : 'none'; if (p.shown !== css) p.label.style.display = p.shown = css; if (!show) return; p.label.classList.toggle('bare', !name);
    p.label.style.transform = `translate(${((v3.x * 0.5 + 0.5) * w).toFixed(1)}px, ${((-v3.y * 0.5 + 0.5) * h).toFixed(1)}px) translate(-50%, -100%)`;
  }
  const HIGH = { sit: 1.62, sitGround: 1.3, lie: 0.85, ride: 1.62, sign: 1.75, bike: 2.2 };

  let turnOf = 0;
  function update(dt, names = true, viewer = camera.position) {
    report(dt); if (!peers.size && !self.say) { plain([]); return; } const w = innerWidth, h = innerHeight, L = []; dt = Math.min(dt, 0.1); turnOf++;
    for (const p of peers.values()) { if (!place(p, dt)) { p.rig.visible = false; continue; } p.d = Math.hypot(p.x - me().pos.x, p.z - me().pos.z); p.dc = Math.hypot(p.x - viewer.x, p.y - viewer.y, p.z - viewer.z); L.push(p); }
    L.sort((a, b) => a.dc - b.dc); const rest = []; let built = false;
    L.forEach((p, i) => {
      const full = i < MOST && p.dc < (mobile ? 70 : 120); if (full && !p.char && !built) { built = true; p.char = createCharacter(p.look, { fine: !mobile }); p.rig.add(p.char.root); if (p.tool) p.char.hold('R', p.tool()); } // one a frame: no stutter when a group comes in sight
      const drawn = full && !!p.char; p.rig.visible = drawn; if (!drawn) rest.push(p); p.t += dt;
      if (p.body) Object.assign(p.body, { on: p.mode !== 'ride', x: p.x, y: p.y, z: p.z, vx: p.v * -Math.sin(p.yaw), vz: p.v * -Math.cos(p.yaw), r: p.mode === 'bike' ? 0.42 : 0.33 });
      p.wave = Math.max(0, p.wave - dt); p.waveK += ((p.waving || p.wave > 0 ? 1 : 0) - p.waveK) * Math.min(1, dt * 8); if (p.act) { p.act.u += dt / p.act.time; if (p.act.u >= 1) p.act = null; }
      if (p.emote) { const E = EMOTES[p.emote.k]; if (p.act || p.wave > 0 || !emoteFits(p.emote.k, p.mode, p.v)) p.emote.t = Math.max(p.emote.t, E.time - EMOTE_END); p.emote.t += dt; if (p.emote.t >= E.time) p.emote = null; }
      if (drawn) {
        p.rig.position.set(p.x, p.y, p.z); p.rig.rotation.y = p.yaw; const bike = p.mode === 'bike' ? p.bike : -1; if (bike !== (p.has ?? -1)) { if (p.wheels) p.rig.remove(p.wheels.group); p.wheels = bike >= 0 ? rideBike(unpack(bike)) : null; if (p.wheels) p.rig.add(p.wheels.group); p.has = bike; }
        p.wheels?.spin(p.dist); p.char.mesh.castShadow = p.dc < 45; const slow = p.dc > 60 ? 4 : p.dc > 28 ? 2 : 1; p.owed = (p.owed || 0) + dt;
        if ((turnOf + p.id) % slow === 0) { const mode = p.mode === 'sign' ? 'sitHigh' : p.mode === 'ride' ? 'sit' : p.mode, f = p.v > 0.4 && p.stance ? p.dir : null; p.char.pose({ mode, phase: p.phase, speed: p.v, move: f, t: p.t, wave: p.waveK, halt: p.mode === 'bike' && p.v < 0.4 ? 1 : 0, vy: p.vy, act: p.act, emote: p.emote, stance: p.stance, carry: !!p.tool, crank: p.dist / 0.34 / 2.4 / (Math.PI * 2), talk: p.say ? 1 : 0 }, p.owed); p.owed = 0; }
      }
      if ((turnOf + p.id) % 12 === 0) p.seen = p.dc < 4 || sees(viewer, p) ? 1 : 0;
      tag(p, p.x, p.y + (HIGH[p.mode] || 2.02), p.z, dt, names && i < 20 && p.dc < TAG && !!p.seen, w, h); if (p.shown === 'flex') p.label.style.opacity = clamp((TAG - p.dc) / 15, 0, 1);
    });
    plain(rest); if (self.say) { const s = me(); tag(self, s.pos.x, s.pos.y + (HIGH[s.mode] || 2.02), s.pos.z, dt, false, w, h); }
  }

  return {
    connect, close, update, peers, roster, far, send,
    say(text) { if (id && roster.size) send({ t: 'say', m: text }); else bubble(self, text); }, // alone: talk to yourself
    wave() { send({ t: 'wave' }); }, emote(k) { send({ t: 'emote', k }); }, rename(name, look) { if (id) send({ t: 'look', name, look }); }, hide(i, h, again = false) { send({ t: 'hide', id: i, on: h ? 1 : 0, again: again ? 1 : 0 }); }, // again: hidden earlier, not a new vote
    sitting: (x, z, r = 0.5) => [...peers.values()].some(p => /sit|lie|sign/.test(p.mode) && Math.hypot(p.x - x, p.z - z) < r), // is that seat taken?
    seated: (k, i, n) => { const s = (k * 100 + i) * 1000 + n; for (const p of peers.values()) if (p.seatOf === s) return true; return false; },
    clash, where: i => { const p = peers.get(i); return p ? [p.x, p.z] : far.get(i) || null; },
    get online() { return !!id; }, get id() { return id; }, get url() { return url; }, get rate() { return rate; },
  };
}
