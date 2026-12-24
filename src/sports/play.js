// play.js: what the sports share: balls and how they fly, the students who play, and the marker that shows where a ball
// will come down. All games work in the frame of their own field (courts.js field(): x across, z along, metres).
import * as THREE from 'three';
import { createCharacter, randomLook } from '../character.js';
import { strideOf, ACTS } from '../rig.js';
import { solidMaterial, paint, prep } from '../look.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const G = 9.81;
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const rand = (a, b) => a + Math.random() * (b - a);
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a));

// the throw that takes a ball from one point to another in T seconds
export const shot = (a, b, T) => ({ vx: (b.x - a.x) / T, vz: (b.z - a.z) / T, vy: (b.y - a.y) / T + G * T / 2 });
// ... by way of a highest point
export function arc(a, b, top) { const h = Math.max(top, a.y + 0.05, b.y + 0.05), up = Math.sqrt(2 * G * (h - a.y)), T = (up + Math.sqrt(2 * G * (h - b.y))) / G; return { ...shot(a, b, T), T }; }
// ... over a net at z = 0: the quickest throw at about `pace` that still clears it
export function over(a, b, pace, net, clear = 0.25) {
  const d = Math.hypot(b.x - a.x, b.z - a.z); let T = Math.max(0.25, d / pace), v;
  for (let i = 0; i < 60; i++, T += 0.04) { v = shot(a, b, T); if (a.z * b.z >= 0) break; const t = -a.z / v.vz, y = a.y + v.vy * t - G * t * t / 2; if (y > net + clear) break; }
  return { ...v, T };
}

export class Ball {
  constructor(scene, { r, look, bounce, grip, roll = 0, show = 1 }) {
    this.r = r; this.b = bounce; this.grip = grip; this.roll = roll; Object.assign(this, { x: 0, y: r, z: 0, vx: 0, vy: 0, vz: 0, live: false, on: true });
    this.mesh = new THREE.Mesh(look, MAT()); this.mesh.castShadow = true; this.mesh.scale.setScalar(show);
    this.spot = new THREE.Mesh(SPOT(), SPOTM()); this.spot.scale.setScalar(r * show * 1.25); this.spot.layers.set(1); this.spot.renderOrder = 2; scene.add(this.mesh, this.spot);
    this.q = new THREE.Quaternion(); this.ax = new THREE.Vector3();
  }
  put(x, y, z) { Object.assign(this, { x, y, z, vx: 0, vy: 0, vz: 0 }); return this; }
  go(v) { this.vx = v.vx; this.vy = v.vy; this.vz = v.vz; this.live = true; return this; }
  // one step; returns true at the moment it touches the ground
  step(dt) {
    if (!this.live) return false;
    const flying = this.y > this.r + 0.005 || Math.abs(this.vy) > 0.3; let hit = false;
    this.x += this.vx * dt; this.z += this.vz * dt;
    if (flying) {
      this.y += this.vy * dt - G * dt * dt / 2; this.vy -= G * dt;
      if (this.y <= this.r) { hit = true; this.y = this.r; this.vy = -this.vy * this.b; this.vx *= this.grip; this.vz *= this.grip; if (this.vy < 0.7) this.vy = 0; }
    } else { this.y = this.r; this.vy = 0; const v = Math.hypot(this.vx, this.vz), k = v > 1e-3 ? Math.max(0, v - this.roll * dt) / v : 0; this.vx *= k; this.vz *= k; }
    return hit;
  }
  // where it will be over the next `time` seconds: [t, x, y, z, bounces]
  path(time = 2.6) { const g = { ...this, step: Ball.prototype.step, live: true }, out = []; let n = 0; for (let t = 0; t < time; t += 1 / 60) { if (g.step(1 / 60)) n++; out.push([t + 1 / 60, g.x, g.y, g.z, n]); } return out; }
  lands() { const t = (this.vy + Math.sqrt(Math.max(0, this.vy ** 2 + 2 * G * (this.y - this.r)))) / G; return { t, x: this.x + this.vx * t, z: this.z + this.vz * t }; }
  draw(f, dt, ground = 0) {
    this.mesh.visible = this.spot.visible = this.on; if (!this.on) return;
    let sx = 0, sy = 0, sz = 0; if (this.slip) { const k = Math.exp(-dt * 14); this.slip = this.slip.map(q => q * k); [sx, sy, sz] = this.slip; if (Math.abs(sx) + Math.abs(sy) + Math.abs(sz) < 0.01) this.slip = null; }
    const [x, z] = f.world(this.x + sx, this.z + sz), v = f.dir(this.vx, this.vz), s = Math.hypot(...v);
    if (s > 0.05) { this.ax.set(v[1] / s, 0, -v[0] / s); this.q.setFromAxisAngle(this.ax, -Math.min(0.6, s * dt / (this.r * this.mesh.scale.x))); this.mesh.quaternion.premultiply(this.q); }
    this.mesh.position.set(x, ground + Math.max(this.r, this.y + sy) + this.r * (this.mesh.scale.x - 1), z); this.spot.position.set(x, ground + 0.03, z); this.spot.material.opacity = 0.34;
  }
  hide() { this.mesh.visible = this.spot.visible = false; }
  // somebody else played it `age` seconds ago: b is [x, y, z, vx, vy, vz] at that moment. What you see glides over to where it is
  // now instead of jumping. Returns how often it has touched the ground since
  set(b, age = 0, live = true) {
    const o = [this.x, this.y, this.z]; this.put(b[0], b[1], b[2]); let n = 0; if (live) { this.go({ vx: b[3], vy: b[4], vz: b[5] }); for (let t = Math.max(0, Math.min(0.6, age)); t > 1e-3; t -= 1 / 60) if (this.step(Math.min(t, 1 / 60))) n++; } else this.live = false;
    const d = [o[0] - this.x, o[1] - this.y, o[2] - this.z]; this.slip = Math.hypot(...d) < 5 ? d : null; return n;
  }
  get state() { return [this.x, this.y, this.z, this.vx, this.vy, this.vz].map(v => +v.toFixed(3)); }
}
let mat, spot, spotM; const MAT = () => (mat ||= solidMaterial()), SPOT = () => (spot ||= new THREE.CircleGeometry(1, 20).rotateX(-Math.PI / 2)), SPOTM = () => (spotM ||= new THREE.MeshBasicMaterial({ color: '#0c1420', transparent: true, opacity: 0.34, depthWrite: false }));

// ---- how the balls look
const tone = (geo, f) => { if (geo.index) geo = geo.toNonIndexed(); const p = geo.attributes.position, c = new Float32Array(p.count * 3), v = new THREE.Vector3(), col = new THREE.Color(); for (let i = 0; i < p.count; i += 3) { v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(new THREE.Vector3().fromBufferAttribute(p, i + k)); v.normalize(); col.set(f(v)); for (let k = 0; k < 3; k++) c.set([col.r, col.g, col.b], (i + k) * 3); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); return prep(geo); };
export const tennisBall = () => tone(new THREE.SphereGeometry(0.033, 16, 12), v => (Math.abs(v.y - 0.45 * (v.x * v.x - v.z * v.z)) < 0.09 ? '#f3f4e6' : '#d8ea3a'));
export const volleyball = () => tone(new THREE.SphereGeometry(0.105, 24, 16), v => { const a = [Math.abs(v.x), Math.abs(v.y), Math.abs(v.z)], m = a.indexOf(Math.max(...a)), s = v.getComponent((m + 1) % 3) / a[m]; return Math.abs(s) < 0.34 ? '#f0d53a' : s > 0 ? '#2f63b5' : '#f4f3ee'; });
export const football = () => { const P = new THREE.IcosahedronGeometry(1, 0).attributes.position, V = []; for (let i = 0; i < P.count; i++) V.push(new THREE.Vector3().fromBufferAttribute(P, i).normalize()); return tone(new THREE.IcosahedronGeometry(0.11, 5), v => (V.some(q => q.dot(v) > 0.935) ? '#1d1f22' : '#f5f4f0')); };
const rackets = new Map(); // one model for each colour
export function racket(color = '#d8452f') { // held at the origin, the head along -y
  const p = rackets.has(color) ? null : [], done = () => { if (p) rackets.set(color, mergeGeometries(p)); const m = new THREE.Mesh(rackets.get(color), MAT()); m.position.set(0, -0.075, -0.012); m.rotation.set(-0.42, 0.35, 0); m.castShadow = true; return m; }; if (!p) return done();
  const tint = (g, c) => p.push(paint(prep(g), c));
  tint(new THREE.CylinderGeometry(0.016, 0.018, 0.2, 8).translate(0, -0.1, 0), '#1c1d20');
  for (const s of [-1, 1]) tint(new THREE.CylinderGeometry(0.007, 0.007, 0.17, 6).rotateZ(s * 0.34).translate(s * 0.03, -0.27, 0), color);
  tint(new THREE.TorusGeometry(0.13, 0.0095, 7, 30).scale(1, 1.28, 1).translate(0, -0.5, 0), color);
  for (let i = -4; i <= 4; i++) { const q = i / 4.6, h = Math.sqrt(1 - q * q); tint(new THREE.BoxGeometry(0.0022, 0.33 * h, 0.0022).translate(q * 0.13, -0.5, 0), '#f3f2ea'); tint(new THREE.BoxGeometry(0.255 * h, 0.0022, 0.0022).translate(0, -0.5 + q * 0.165, 0), '#f3f2ea'); }
  return done();
}

// ---- the students who play
export class Athlete {
  constructor(group, crowd, look, { fine = true, name = '' } = {}) {
    this.char = createCharacter({ ...randomLook(), topStyle: 5, bottomStyle: 2, extra: 0, ...look }, { fine }); this.rig = new THREE.Group(); this.rig.add(this.char.root); group.add(this.rig); this.name = name;
    this.body = crowd.body({ on: false, kind: 'athlete', r: 0.28 }); this.crowd = crowd; Object.assign(this, { x: 0, z: 0, vx: 0, vz: 0, tx: 0, tz: 0, top: 5, yaw: 0, face: null, phase: Math.random(), v: 0, act: null, stance: 0.7, carry: false, busy: 0, out: false });
  }
  place(f, x, z) { this.f = f; this.x = this.tx = x; this.z = this.tz = z; this.vx = this.vz = 0; this.yaw = f.yaw(0, -Math.sign(z) || 1); }
  goTo(x, z, top = 5) { this.tx = x; this.tz = z; this.top = top; }
  play(name, from = 0, onHit = null) { this.act = { name, u: from, onHit }; }
  dist(x, z) { return Math.hypot(this.x - x, this.z - z); }
  update(dt, t, shadow) {
    const f = this.f, dx = this.tx - this.x, dz = this.tz - this.z, d = Math.hypot(dx, dz), want = d < 0.06 ? 0 : Math.min(this.top, Math.sqrt(2 * 7 * d)), wx = d ? dx / d * want : 0, wz = d ? dz / d * want : 0;
    const ex = wx - this.vx, ez = wz - this.vz, e = Math.hypot(ex, ez), a = 11 * dt, k = e > a ? a / e : 1; this.vx += ex * k; this.vz += ez * k;
    const x0 = this.x, z0 = this.z; let [px, pz] = f.world(this.x + this.vx * dt, this.z + this.vz * dt); const pos = { x: px, y: 0, z: pz }; if (!this.ghost) this.crowd.pushOut(pos, 0.27, this.body);
    [this.x, this.z] = f.local(pos.x, pos.z);
    const mx = this.x - x0, mz = this.z - z0, m = Math.hypot(mx, mz); this.v += (m / Math.max(dt, 1e-3) - this.v) * Math.min(1, dt * 10); this.phase = (this.phase + m / strideOf(Math.max(0.4, this.v))) % 1;
    const goal = this.face ? f.yaw(this.face[0] - this.x, this.face[1] - this.z) : m > 0.004 ? f.yaw(mx, mz) : this.yaw, dy = turn(this.yaw, goal); this.yaw += dy * Math.min(1, dt * 9);
    if (this.act) { const A = ACTS[this.act.name], u = this.act.u; this.act.u += dt / A.time; if (u < A.hit && this.act.u >= A.hit) this.act.onHit?.(); if (this.act && this.act.u >= 1) this.act = null; }
    let move = null; if (m > 1e-4) { const w = f.dir(mx / m, mz / m), c = Math.cos(this.yaw), s = Math.sin(this.yaw); move = [w[0] * c - w[1] * s, w[0] * s + w[1] * c]; }
    const vw = f.dir(this.vx, this.vz); Object.assign(this.body, { x: pos.x, z: pos.z, y: 0, vx: vw[0], vz: vw[1] });
    this.rig.visible = this.body.on = true;                      // back in the game after somebody took this place
    this.rig.position.set(pos.x, 0, pos.z); this.rig.rotation.y = this.yaw; this.char.mesh.castShadow = shadow;
    this.char.pose({ mode: 'walk', speed: this.v, phase: this.phase, move, t, stance: this.stance, carry: this.carry, act: this.act }, dt);
  }
  show(on) { this.rig.visible = on; this.body.on = on && !this.out; if (this.out) this.rig.visible = false; }
}

// a ring on the ground: where to be for the next ball
export function marker(scene, color = '#ffe34a') {
  const m = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.54, 36).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color, transparent: true, opacity: 0.9, depthWrite: false })), dot = new THREE.Mesh(new THREE.CircleGeometry(0.09, 16).rotateX(-Math.PI / 2), m.material); m.add(dot);
  m.layers.set(1); dot.layers.set(1); m.renderOrder = dot.renderOrder = 2; m.visible = false; scene.add(m);
  return { at(f, x, z, k = 1) { const [a, b] = f.world(x, z); m.position.set(a, 0.035, b); m.scale.setScalar(1 + 0.8 * Math.max(0, k)); m.material.opacity = 0.95 - 0.45 * clamp(k, 0, 1); m.visible = true; }, off() { m.visible = false; } };
}
