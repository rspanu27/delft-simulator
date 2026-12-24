// traffic.js: cars and buses on the real street network (data/streets.json), and the cars in the car parks.
//
// Every vehicle drives along its own track: the middle of its lane, on the right, with rounded corners through the
// junctions, laid a few streets ahead as it goes. It keeps to the speed limit, eases into bends, keeps its distance,
// waits at red lights, gives way where the teeth are painted, stops for anybody at a zebra crossing and for anybody who
// stands in or steps into its way, and never crosses in front of a tram. At a junction one stream goes at a time.
// Cars drive on the public roads around campus, never on it; they live around the player like the students do; buses drive their whole real line and call at the stops.
// Moving vehicles are bodies in crowd.js (solid, and known to the tram and to everyone on foot); parked ones capsules.
import * as THREE from 'three';
import { solidMaterial } from './look.js';
import { closest, hash, Grid } from './geom.js';
import { carTypes, busGeo, CAR_COLOURS } from './vehicles.js';
import { clock } from './world.js'; // the traffic lights change for everybody at the same time

const RIGHT = ([ax, az], [bx, bz]) => { const L = Math.hypot(bx - ax, bz - az) || 1; return [-(bz - az) / L, (bx - ax) / L]; };

function shift(p, o) { // a polyline moved o metres to its right, mitred
  return p.map((q, i) => { const n0 = RIGHT(p[Math.max(0, i - 1)], p[Math.max(1, i)]), n1 = RIGHT(p[Math.min(p.length - 2, i)], p[Math.min(p.length - 1, i + 1)]); let mx = n0[0] + n1[0], mz = n0[1] + n1[1]; const l = Math.hypot(mx, mz) || 1; mx /= l; mz /= l; const k = o / Math.max(0.5, mx * n1[0] + mz * n1[1]); return [q[0] + mx * k, q[1] + mz * k]; });
}
const lens = p => { const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1])); return d; };
function cut(p, a, b) { // take a metres off the start and b off the end
  const d = lens(p), L = d.at(-1), at = s => { let i = 1; while (i < d.length - 1 && d[i] < s) i++; const t = (s - d[i - 1]) / (d[i] - d[i - 1] || 1); return [p[i - 1][0] + (p[i][0] - p[i - 1][0]) * t, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * t]; };
  return [at(a), ...p.filter((q, i) => d[i] > a + 0.2 && d[i] < L - b - 0.2), at(L - b)];
}
function bend(P, d0, Q, d1) { // a smooth way from P (heading d0) to Q (heading d1)
  const D = Math.hypot(Q[0] - P[0], Q[1] - P[1]), h = D * 0.42, A = [P[0] + d0[0] * h, P[1] + d0[1] * h], B = [Q[0] - d1[0] * h, Q[1] - d1[1] * h], n = Math.max(2, Math.ceil(D / 1.6)), out = [];
  for (let i = 1; i < n; i++) { const t = i / n, u = 1 - t; out.push([0, 1].map(k => u * u * u * P[k] + 3 * u * u * t * A[k] + 3 * u * t * t * B[k] + t * t * t * Q[k])); }
  return out;
}

export function buildTraffic({ streets, marks, heads, showLight, crowd, roads, heightAt, gates = [], audio, coarse = false, inside = () => true }) {
  const group = new THREE.Group(), mat = solidMaterial({ tintAttr: true, gloss: true }), types = carTypes(), X = i => [streets.xy[i * 2], streets.xy[i * 2 + 1]];

  // ---- the network: arcs (one per direction), what may follow what
  const out = new Map(), arcs = [], reach = new Map();
  for (const e of streets.edges) {
    if (e.c === 'busway') continue; const mid = []; for (let i = 0; i < (e.p || []).length; i += 2) mid.push([e.p[i], e.p[i + 1]]);
    const pts = [X(e.a), ...mid, X(e.b)]; if (lens(pts).at(-1) < 1) continue;
    const f = { e, a: e.a, b: e.b, pts, L: lens(pts).at(-1) }; arcs.push(f); if (!e.o) { const r = { e, a: e.b, b: e.a, pts: [...pts].reverse(), L: f.L, rev: f }; f.rev = r; arcs.push(r); }
  }
  for (const a of arcs) { if (!out.has(a.a)) out.set(a.a, []); out.get(a.a).push(a); for (const n of [a.a, a.b]) { if (!reach.has(n)) reach.set(n, new Set()); reach.get(n).add(a.e); } }
  const xs = arcs.flatMap(a => a.pts.map(p => p[0])), zs = arcs.flatMap(a => a.pts.map(p => p[1])), B = [xs, zs].map(l => [l.reduce((m, v) => Math.min(m, v), 1e9), l.reduce((m, v) => Math.max(m, v), -1e9)]);
  // no cars on campus: a street that touches it is for buses and bikes only
  for (const a of arcs) a.dead = a.pts.some((p, i) => { if (!i) return inside(...p); const q = a.pts[i - 1], n = Math.ceil(Math.hypot(p[0] - q[0], p[1] - q[1]) / 6); for (let k = 1; k <= n; k++) if (inside(q[0] + (p[0] - q[0]) * k / n, q[1] + (p[1] - q[1]) * k / n)) return true; return false; });
  const exit = n => { const [x, z] = X(n); return x < B[0][0] + 90 || x > B[0][1] - 90 || z < B[1][0] + 90 || z > B[1][1] - 90; };
  const next = a => (out.get(a.b) || []).filter(o => !o.dead && o !== a.rev);
  for (let go = true; go;) { go = false; for (const a of arcs) if (!a.dead && !exit(a.b) && !next(a).length) a.dead = go = true; } // no way on: a cul-de-sac
  const live = arcs.filter(a => !a.dead && a.L > 12), byPlace = new Grid(60); for (const a of live) { const m = a.pts[a.pts.length >> 1]; a.mid = a.pts.length > 2 ? m : [(a.pts[0][0] + a.pts.at(-1)[0]) / 2, (a.pts[0][1] + a.pts.at(-1)[1]) / 2]; byPlace.add(a, a.mid[0], a.mid[1], a.mid[0], a.mid[1]); }
  const lane = a => { const e = a.e; if (!e.o) return e.w / 4; const n = Math.max(1, Math.min(e.n || 1, Math.round((e.w - 1.2) / 3.2))); return (n - 1) * 1.65 - Math.floor(Math.random() * n) * 3.3; };

  // ---- traffic lights: the ones close together are one junction, two streams take turns
  const groups = []; heads.forEach((h, i) => { const l = h.lane; let g = groups.find(g => Math.hypot(g.x - l.x, g.z - l.z) < 45); if (!g) groups.push(g = { x: l.x, z: l.z, list: [], ax: Math.atan2(l.dx, l.dz), off: hash(`${l.x}`) * 40 }); const turn = Math.abs(Math.sin(Math.atan2(l.dx, l.dz) - g.ax)); h.i = i; h.g = g; h.phase = turn > 0.7 ? 1 : 0; g.list.push(h); });
  const state = h => { const t = (clock.t + h.g.off + h.phase * 20) % 40; return t < 15 ? 'g' : t < 18 ? 'y' : 'r'; };
  const signalAt = new Grid(20); for (const h of heads) signalAt.add(h, h.lane.x - 3, h.lane.z - 3, h.lane.x + 3, h.lane.z + 3);
  const zebraAt = new Grid(20); for (const q of marks.zebras) zebraAt.add(q, q.x - 4, q.z - 4, q.x + 4, q.z + 4);
  const yieldAt = new Grid(20); for (const q of marks.yields) yieldAt.add(q, q.x - 3, q.z - 3, q.x + 3, q.z + 3);
  const gateAt = new Grid(20); for (const g of gates) gateAt.add(g, g.x - 8, g.z - 8, g.x + 8, g.z + 8);

  // ---- a track: points, distance along it, how fast each may be taken, and what comes along it
  function lay(T, pts, vmax) {
    for (const p of pts) { const n = T.p.length; if (n && Math.hypot(p[0] - T.p[n - 1][0], p[1] - T.p[n - 1][1]) < 0.05) continue; T.d.push(n ? T.d[n - 1] + Math.hypot(p[0] - T.p[n - 1][0], p[1] - T.p[n - 1][1]) : T.base || 0); T.p.push(p); T.v.push(vmax); }
    for (let i = Math.max(1, T.p.length - pts.length - 2); i < T.p.length - 1; i++) { const a = T.p[i - 1], b = T.p[i], c = T.p[i + 1], h0 = Math.atan2(b[0] - a[0], b[1] - a[1]), h1 = Math.atan2(c[0] - b[0], c[1] - b[1]), k = Math.abs(Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0))) / Math.max(0.8, (T.d[i + 1] - T.d[i - 1]) / 2); if (k > 0.004) T.v[i] = Math.min(T.v[i], Math.max(2.4, Math.sqrt(2.3 / k))); }
  }
  function events(T, from) { // the lights, crossings and give-way lines on the stretch laid since `from`
    for (let i = Math.max(1, from); i < T.p.length; i++) { const a = T.p[i - 1], b = T.p[i], L = T.d[i] - T.d[i - 1], ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      for (let t = 0; t < L + 14; t += 14) { const x = a[0] + ux * Math.min(t, L), z = a[1] + uz * Math.min(t, L);
        const add = (o, kind, px, pz, wide) => { if (T.ev.some(e => e.o === o)) return; const s = (px - a[0]) * ux + (pz - a[1]) * uz; if (s < -0.01 || s > L || Math.abs(-(px - a[0]) * uz + (pz - a[1]) * ux) > wide) return; T.ev.push({ o, kind, s: T.d[i - 1] + s }); };
        for (let k = -7; k <= 7; k += 7) { const X1 = x + ux * k, Z1 = z + uz * k;
          for (const h of signalAt.at(X1, Z1)) if (h.lane.dx * ux + h.lane.dz * uz > 0.75) add(h, 'light', h.lane.x, h.lane.z, 4.5); for (const q of zebraAt.at(X1, Z1)) add(q, 'zebra', q.x, q.z, q.w / 2 + 0.5); for (const q of yieldAt.at(X1, Z1)) if (q.dx * ux + q.dz * uz > 0.6) add(q, 'yield', q.x, q.z, 2.6); for (const g of gateAt.at(X1, Z1)) add(g, 'gate', g.x, g.z, g.w / 2 + 0.5); } } }
  }
  const at = (T, s) => { const d = T.d; let lo = 0, hi = d.length - 1; if (s <= d[0]) return T.p[0]; if (s >= d[hi]) return T.p[hi]; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (d[m] <= s) lo = m; else hi = m; } const t = (s - d[lo]) / (d[hi] - d[lo] || 1), a = T.p[lo], b = T.p[hi]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; };

  const claims = new Map(); // junction node -> { from: arc, who: Set }
  function extend(V) { // lay the next street
    const T = V.T, a = V.arc, o = next(a); if (!o.length) { V.last = true; return; }
    const dir = p => { const n = p.length, A = p[n - 2], C = p[n - 1], L = Math.hypot(C[0] - A[0], C[1] - A[1]) || 1; return [(C[0] - A[0]) / L, (C[1] - A[1]) / L]; }, d0 = dir(a.pts);
    const w = o.map(q => { const d1 = dir([...q.pts].reverse()).map(v => -v), c = d0[0] * d1[0] + d0[1] * d1[1]; return (c < -0.75 ? 0.02 : 0.35 + Math.max(0, c)) * (q.e.c === a.e.c ? 1.6 : 1) * (q.e.c === 'living_street' ? 0.35 : 1); });
    let r = Math.random() * w.reduce((m, v) => m + v, 0), k = 0; while (k < o.length - 1 && (r -= w[k]) > 0) k++;
    const b = o[k], big = reach.get(a.b).size > 2, off = lane(b), t0 = big ? Math.min(7, a.L * 0.35, 3.5 + a.e.w / 2) : Math.min(1.5, a.L * 0.3), t1 = big ? Math.min(7, b.L * 0.35, 3.5 + b.e.w / 2) : Math.min(1.5, b.L * 0.3);
    // the street we are on was laid without its end; round the corner and on
    const p = cut(shift(b.pts, off), t1, Math.min(7, b.L * 0.35)), P = T.p.at(-1), h0 = dir(T.p), h1 = dir([p[1], p[0]]).map(v => -v), from = T.p.length, s0 = T.d.at(-1); void t0;
    lay(T, [...bend(P, h0, p[0], h1), ...p], b.e.s * 0.92); events(T, from); if (big) T.ev.push({ kind: 'node', n: a.b, s: s0, s1: s0 + Math.hypot(p[0][0] - P[0], p[0][1] - P[1]) + 1, from: a }); V.arc = b;
  }

  const bodies = [], rings = V => { const n = V.hl > 4 ? 6 : 3; return Array.from({ length: n }, (_, i) => (V.hl - V.hw) * (i / (n - 1) * 2 - 1)); };
  function vehicle(type, colour, bus = null) {
    const V = { type, colour, bus, hl: bus ? 6 : types[type].hl, hw: bus ? 1.3 : types[type].hw, v: 0, s: 0, held: 0, back: 0, gap: 1e9, force: null, nerve: 7 + Math.random() * 6, stuck: 0, horn: 0, dwell: 0, yaw: 0, on: false, arc: null, T: null };
    V.off = rings(V); V.body = crowd.body({ on: false, kind: 'car', r: V.hw, parts: V.off.map(() => [0, 0]), veh: V }); bodies.push(V); return V;
  }
  function pose(V) { // the axles stand on the track
    const [ax, az] = at(V.T, V.s + V.hl * 0.6), [bx, bz] = at(V.T, V.s - V.hl * 0.6); V.yaw = Math.atan2(-(ax - bx), -(az - bz)); V.x = (ax + bx) / 2; V.z = (az + bz) / 2;
    const b = V.body, f = [-Math.sin(V.yaw), -Math.cos(V.yaw)]; b.x = V.x; b.z = V.z; b.y = heightAt(V.x, V.z); b.vx = f[0] * V.v; b.vz = f[1] * V.v; V.off.forEach((o, i) => { b.parts[i][0] = f[0] * o; b.parts[i][1] = f[1] * o; });
  }

  // how far V may go: metres from its nose to the first thing in the way
  const near = [];
  function ahead(V, far) {
    const T = V.T, nose = V.s + V.hl; let gap = Infinity, who = null; near.length = 0;
    for (const b of crowd.bodies) if (b !== V.body && b.on && Math.abs(b.x - V.x) < far + 12 && Math.abs(b.z - V.z) < far + 12) near.push(b);
    if (V.push > 0) for (let i = near.length - 1; i >= 0; i--) if (near[i].kind !== 'car') near.splice(i, 1); // has waited long enough: people step aside
    const f = at(T, nose), onTrack = crowd.trackDist(f[0], f[1]) < 2.6;
    for (let s = nose - 0.4; s < nose + far; s += 0.9) {
      const [x, z] = at(T, s), g = s - nose;
      for (const b of near) { const car = b.kind === 'car', m = V.hw + b.r + (car ? 0.12 : 0.22);
        if (car && (b.vx * V.body.vx + b.vz * V.body.vz < -4) && Math.abs(b.veh.v) > 1 && g < 14) { let d = Infinity; for (const o of b.parts) d = Math.min(d, Math.hypot(b.x + o[0] - x, b.z + o[1] - z)); if (d > m - 0.35) continue; } // somebody coming the other way, passing by
        let d = Infinity; for (const o of b.parts || ONE) { const ox = b.x + o[0], oz = b.z + o[1]; d = Math.min(d, Math.hypot(ox - x, oz - z)); if (!car && (b.vx || b.vz)) for (const t of [0.5, 1, 1.5]) d = Math.min(d, Math.hypot(ox + b.vx * t - x, oz + b.vz * t - z) + (g > 6 ? 0 : 0.1)); }
        if (d < m && g - (car ? 0.3 : 0.2) < gap) { gap = g - (car ? 0.3 : 0.2); who = b; } }
      for (const c of crowd.loose || []) if (!c.gone() && closest(x, z, c.ax, c.az, c.bx, c.bz)[2] < (V.hw + 0.25) ** 2 && g - 0.3 < gap) { gap = g - 0.3; who = c; }
      const t = crowd.inBox(x, z, V.hw + 0.35, onTrack || V.bus ? 0 : 3); if (t && g - 0.8 < gap) { gap = g - 0.8; who = t; }
      if (gap < Infinity) break;
    }
    return [gap, who];
  }
  const ONE = [[0, 0]];
  function drive(V, dt, player) {
    const T = V.T, nose = V.s + V.hl, brake = 3.2;
    let want = 30; for (let i = 0; i < T.d.length; i++) { const D = T.d[i] - V.s; if (D < -6) continue; if (D > 45) break; want = Math.min(want, Math.sqrt(T.v[i] ** 2 + 2 * 1.8 * Math.max(0, D - 1))); }
    if (V.bus) want = Math.min(want * V.pace, 12);
    const stop = s => { want = Math.min(want, Math.sqrt(2 * 2.2 * Math.max(0, s - nose - 0.3))); };
    for (const e of T.ev) {
      const D = e.s - nose; if (e.kind === 'node' && !e.left && V.s - V.hl > e.s1) { const c = claims.get(e.n); if (c?.who.delete(V) && !c.who.size) claims.delete(e.n); e.left = true; }
      if (D < -V.hl * 2 - 14 || D > 45) continue;
      if (e.kind === 'light' && D > -1) { const c = state(e.o); if (c === 'r' || (c === 'y' && D > V.v * V.v / (2 * 4))) stop(e.s - 0.8); }
      else if (e.kind === 'zebra' && D > -0.5) { const q = e.o, reachd = Math.max(8, V.v * V.v / (2 * 2.4) + 4); if (D < reachd) for (const b of crowd.bodies) { if (!b.on || b.kind === 'car') continue; const rx = b.x - q.x, rz = b.z - q.z, l = rx * q.ux + rz * q.uz, c = -rx * q.uz + rz * q.ux; if (Math.abs(l) < 2.6 && Math.abs(c) < q.w / 2 + 1.7) { const toward = (-b.vx * q.uz + b.vz * q.ux) * -Math.sign(c); if (Math.abs(c) < q.w / 2 + 0.2 || toward > 0.2 || b.kind === 'player') { stop(e.s - 3.2); break; } } } }
      else if (e.kind === 'gate') { if (D < 26 && D > -V.hl * 2 - 6) e.o.want = 2.5; if (D > -1 && e.o.a < 0.75) stop(e.s - 3); }
      else if (e.kind === 'node') { // one stream at a time
        if (e.left) continue; const c = claims.get(e.n);
        if (T.ev.some(l => l.kind === 'light' && l.s > nose - 1 && l.s < e.s + 3 && state(l.o) !== 'g')) { if (c?.who.delete(V) && !c.who.size) claims.delete(e.n); continue; } // waiting at the lights: the junction is for the others
        if (V.force === e.n) continue;                                      // waited long enough with nobody in front: go (ahead() still keeps it off everything)
        if (V.stuck > V.nerve && V.gap > 3) { V.force = e.n; continue; }
        if (c?.who.has(V) && D > -1.5 && (V.held = V.v < 0.2 ? V.held + dt : 0) > 3) { c.who.delete(V); if (!c.who.size) claims.delete(e.n); V.back = 1 + Math.random() * 2; V.held = 0; } // held up before the junction: let somebody else go first
        if (V.back > 0) { V.back -= dt; if (D > -1.5) stop(e.s - 1.5); continue; }
        if (D < Math.max(5, V.v * V.v / (2 * 2.2) + 4)) { const give = V.stuck < 9 && T.ev.some(y => y.kind === 'yield' && y.s < e.s + 6 && y.s > e.s - 16) && D > -1 && bodies.some(o => o !== V && o.on && o.v > 1 && o.T.ev.some(q => q.kind === 'node' && q.n === e.n && q.from !== e.from && q.s - o.s - o.hl > -4 && (q.s - o.s - o.hl) / o.v < 3.5));
          if (!give && (!c || c.from === e.from)) { if (!c) claims.set(e.n, { from: e.from, who: new Set([V]) }); else c.who.add(V); } else if (!c?.who.has(V) && D > -2) stop(e.s - 1.5); } }
      else if (e.kind === 'stop' && !e.done) { if (D > -1) want = Math.min(want, Math.sqrt(2 * 1.3 * Math.max(0, D)) + 0.4); if (D < 0.7) { e.done = true; V.dwell = 9; } }
    }
    if (V.dwell > 0) { V.dwell -= dt; want = 0; }
    if (V.push > 0) { V.push -= dt; want = Math.min(want, 1.3); }
    if (V.last) stop(T.d.at(-1));
    // tram tracks ahead: only onto them when there is room to get off again on the far side
    let far = Math.min(42, 7 + V.v * V.v / (2 * 2.6)), z0 = 0, z1 = 0;
    if (!V.bus) { const f = at(T, nose); if (crowd.trackDist(f[0], f[1]) > 2.3) for (let s = nose + 1; s < nose + far + 6; s += 1.4) { const q = at(T, s), on = crowd.trackDist(q[0], q[1]) < 2.3; if (on) { z0 ||= s; z1 = s; } else if (z0 && s > z1 + 3) break; } if (z0) far = Math.max(far, z1 - nose + V.hl * 2 + 3); }
    const [gap, who] = ahead(V, far); if (z0 && gap < z1 - nose + V.hl * 2 + 1.5) stop(z0 - 1.2); let hard = brake;
    if (gap < Infinity) { const g = who?.kind === 'car' ? 1.6 : 2.0, vm = Math.sqrt(2 * 2.4 * Math.max(0, gap - g)); if (vm < want) { want = vm; if (V.v > vm + 0.5) hard = Math.min(9, Math.max(brake, V.v * V.v / (2 * Math.max(0.3, gap - 0.7)))); } }
    V.v += Math.max(-hard * dt, Math.min((V.bus ? 1.1 : 1.9) * dt, want - V.v)); V.v = Math.max(0, Math.min(V.v, Math.sqrt(2 * 9 * Math.max(0, gap - 0.35)))); if (V.v < 0.05 && want < 0.1) V.v = 0;
    V.s += Math.min(V.v * dt, Math.max(0, gap - 0.3)); V.stuck = V.v < 0.2 && V.dwell <= 0 ? V.stuck + dt : 0; V.who = who; V.gap = gap;
    if (V.stuck > 4 && gap < 4 && who && who.kind === 'player') { V.horn -= dt; if (V.horn <= 0) { audio?.call('horn', [V.x, V.z]); V.horn = 7 + Math.random() * 5; } }
    // twelve seconds is long enough, as for the trams: a bike is brought back, people are moved to the side
    if (V.stuck > 12 && gap < 4 && who) { if (who.back) who.back(); else if (who.kind && who.kind !== 'car' && !(V.push > 0)) { V.push = 6; V.stuck = 0; audio?.call('horn', [V.x, V.z]); } }
  }

  // ---- cars come and go around the player
  const MAX = coarse ? 9 : 26; for (let i = 0; i < MAX; i++) { let r = Math.random(), k = 0; while (k < types.length - 1 && (r -= types[k].share) > 0) k++; vehicle(k, CAR_COLOURS[Math.floor(Math.random() * CAR_COLOURS.length)]); }
  const drop = V => { V.on = V.body.on = false; for (const [n, c] of claims) if (c.who.delete(V) && !c.who.size) claims.delete(n); };
  const CLASS = { motorway: 0.5, trunk: 1.4, primary: 1.3, secondary: 1.4, tertiary: 1.2, residential: 0.5, unclassified: 0.7, living_street: 0.15 };
  function spawn(V, f, seen, first) {
    for (let k = 0; k < 14; k++) {
      const a = live[Math.floor(Math.random() * live.length)], [mx, mz] = a.mid, d = Math.hypot(mx - f.x, mz - f.z); if (d < (first ? 35 : 95) || d > 270 || Math.random() > CLASS[a.e.c]) continue; if (!first && d < 190 && seen(mx, mz)) continue;
      const T = { p: [], d: [], v: [], ev: [] }, o = lane(a), p = cut(shift(a.pts, o), Math.min(3, a.L * 0.2), Math.min(7, a.L * 0.35)); V.T = T; V.arc = a; V.last = false; lay(T, p, a.e.s * 0.92); events(T, 1); if (T.d.at(-1) < V.hl * 2 + 1.5) continue;
      V.s = V.hl + Math.random() * Math.max(0.1, T.d.at(-1) * 0.5 - V.hl); for (let j = 0; j < 4 && T.d.at(-1) - V.s < 70; j++) extend(V); pose(V);
      if (crowd.bodies.some(b => b !== V.body && b.on && Math.hypot(b.x - V.x, b.z - V.z) < (b.kind === 'car' ? 14 : 5)) || crowd.inBox(V.x, V.z, 6)) continue;
      V.v = first ? 5 : a.e.s * 0.7; V.stuck = V.held = V.back = 0; V.gap = 1e9; V.force = null; V.on = V.body.on = true; V.colour = CAR_COLOURS[Math.floor(Math.random() * CAR_COLOURS.length)]; return true;
    }
    return false;
  }

  // ---- buses: each on its own line, end to end, again and again
  const wide = new Grid(30); for (const e of streets.edges) { const m = []; for (let i = 0; i < (e.p || []).length; i += 2) m.push([e.p[i], e.p[i + 1]]); const p = [X(e.a), ...m, X(e.b)]; for (let i = 1; i < p.length; i++) wide.add([...p[i - 1], ...p[i], e], Math.min(p[i - 1][0], p[i][0]) - 3, Math.min(p[i - 1][1], p[i][1]) - 3, Math.max(p[i - 1][0], p[i][0]) + 3, Math.max(p[i - 1][1], p[i][1]) + 3); }
  const roadAt = (x, z) => { let best = null; for (const s of wide.at(x, z)) { const c = closest(x, z, s[0], s[1], s[2], s[3])[2]; if (c < 9 && (!best || c < best.c)) best = { c, e: s[4] }; } return best?.e; };
  const lines = streets.lines.filter((l, i) => !coarse || ['69', '40', '63'].includes(l.ref) || i % 4 === 0).map(l => {
    let p = []; for (let i = 0; i < l.p.length; i += 2) p.push([l.p[i], l.p[i + 1]]); const fine = [p[0]]; for (let i = 1; i < p.length; i++) { const L = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]), n = Math.ceil(L / 14); for (let k = 1; k <= n; k++) fine.push([p[i - 1][0] + (p[i][0] - p[i - 1][0]) * k / n, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * k / n]); }
    let off = fine.map((q, i) => { const e = roadAt((q[0] * 3 + fine[Math.min(fine.length - 1, i + 1)][0]) / 4, (q[1] * 3 + fine[Math.min(fine.length - 1, i + 1)][1]) / 4); return !e || e.o ? 0 : e.w / 4; }); off = off.map((v, i) => (off[Math.max(0, i - 1)] + v * 2 + off[Math.min(off.length - 1, i + 1)]) / 4);
    let q = fine.map((c, i) => { const n = RIGHT(fine[Math.max(0, i - 1)], fine[Math.min(fine.length - 1, i + 1)]); return [c[0] + n[0] * off[i], c[1] + n[1] * off[i]]; });
    for (let k = 0; k < 3; k++) q = q.flatMap((c, i) => (i === 0 ? [c] : i === q.length - 1 ? [c] : [[q[i - 1][0] * 0.25 + c[0] * 0.75, q[i - 1][1] * 0.25 + c[1] * 0.75], [c[0] * 0.75 + q[i + 1][0] * 0.25, c[1] * 0.75 + q[i + 1][1] * 0.25]]));
    const T = { p: [], d: [], v: [], ev: [] }; lay(T, q, 11.5); events(T, 1);
    for (const st of streets.stops) { let b = null; for (let i = 1; i < T.p.length; i++) { const p = T.p[i - 1], o = T.p[i], far = 9 + T.d[i] - T.d[i - 1]; if (Math.abs(p[0] - st[0]) > far || Math.abs(p[1] - st[1]) > far) continue; const c = closest(st[0], st[1], p[0], p[1], o[0], o[1]); if (c[2] < 80 && (!b || c[2] < b.d)) { const n = RIGHT(T.p[i - 1], T.p[i]); if ((st[0] - c[0]) * n[0] + (st[1] - c[1]) * n[1] > -1) b = { d: c[2], s: T.d[i - 1] + Math.hypot(c[0] - T.p[i - 1][0], c[1] - T.p[i - 1][1]) }; } } if (b) T.ev.push({ kind: 'stop', o: st, s: b.s + 5, name: st[2] }); }
    // where this bus should be at any time: the same for everybody. It drives by what it meets, and keeps to this as well as it can
    const when = [0]; for (let i = 1; i < T.d.length; i++) { const stops = T.ev.filter(e => e.kind === 'stop' && e.s > T.d[i - 1] && e.s <= T.d[i]).length; when.push(when[i - 1] + (T.d[i] - T.d[i - 1]) / (0.78 * Math.min(T.v[i], 11.5)) + stops * 11); }
    const P = when.at(-1) + 6, lead = hash(`${l.ref}${l.to}`) * P, due = () => { const u = (clock.t + lead) % P; let lo = 0, hi = when.length - 1; if (u >= when[hi]) return T.d[hi] - 7; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (when[m] <= u) lo = m; else hi = m; } return Math.max(7, Math.min(T.d.at(-1) - 7, T.d[lo] + (T.d[hi] - T.d[lo]) * (u - when[lo]) / (when[hi] - when[lo] || 1))); };
    return { ref: l.ref, to: l.to, T, due };
  });
  const put = (V, s) => { V.s = s; V.v = 8; V.stuck = 0; for (const e of V.T.ev) e.done = e.s < s + V.hl; for (const [k, c] of claims) if (c.who.delete(V) && !c.who.size) claims.delete(k); };
  const buses = lines.map(l => { const V = vehicle(0, null, l); V.T = l.T; V.pace = 1; put(V, l.due()); V.on = V.body.on = true; pose(V); return V; });

  // ---- drawing: one instanced mesh per type, wheels and all
  const geos = types.map(t => t.geo), meshes = geos.map(g => { const m = new THREE.InstancedMesh(g, mat, MAX); m.count = 0; m.frustumCulled = false; m.castShadow = true; m.setColorAt(0, new THREE.Color('#fff')); group.add(m); return m; });
  const busMesh = new THREE.InstancedMesh(busGeo(), solidMaterial(), Math.max(1, buses.length)); busMesh.count = 0; busMesh.frustumCulled = false; busMesh.castShadow = true; group.add(busMesh);
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v3 = new THREE.Vector3(), one = new THREE.Vector3(1, 1, 1), col = new THREE.Color();

  // ---- the car parks: about one bay in eight taken, drawn by cell, plain far away
  const parked = new Map(); let nParked = 0; const CELL = 80;
  for (const bay of marks.bays) { const b = { ...bay }, h = hash(`${b.x.toFixed(1)},${b.z.toFixed(1)}`); if (h > (b.kind === 'line' ? 0.1435 : 0.116) || (coarse && h > 0.085)) continue; let r = hash(`${b.z}t`), k = 0; while (k < types.length - 1 && (r -= types[k].share) > 0) k++; if (types[k].hl * 2 > b.len + 0.35) k = 0;
    const half = types[k].hl - types[k].hw, off = [0, 0.2, -0.2, 0.4, -0.4].flatMap(s => [0, 0.25, -0.25, 0.5, -0.5].map(l => [s, l])).find(([s, l]) => [-1, -0.5, 0, 0.5, 1].every(t => !roads.on(bay.x - b.dz * s + b.dx * (l + half * t), bay.z + b.dx * s + b.dz * (l + half * t), types[k].hw + 0.1))); if (!off) continue; // wholly off the road and the paths
    b.x += -b.dz * off[0] + b.dx * off[1]; b.z += b.dx * off[0] + b.dz * off[1]; const ax = b.x - b.dx * half, az = b.z - b.dz * half, bx = b.x + b.dx * half, bz = b.z + b.dz * half; if ([0, 0.25, 0.5, 0.75, 1].some(t => crowd.hit(ax + (bx - ax) * t, az + (bz - az) * t, types[k].hw + 0.1))) continue; // a lamp post stands in it
    const flip = hash(`${b.x}f`) < 0.3 ? Math.PI : 0, key = `${Math.floor(b.x / CELL)},${Math.floor(b.z / CELL)},${k}`; if (!parked.has(key)) parked.set(key, { k, list: [] }); parked.get(key).list.push([b.x, b.z, Math.atan2(-b.dx, -b.dz) + flip + (hash(`${b.x}y`) - 0.5) * 0.05, CAR_COLOURS[Math.floor(hash(`c${b.z}${b.x}`) * CAR_COLOURS.length)]]); nParked++;
    if (inside(b.x, b.z)) crowd.solid({ ax, az, bx, bz, r: types[k].hw - 0.04, h: 1.5 }); }
  const lite = carTypes(true).map(t => t.geo), cells = []; for (const { k, list } of parked.values()) { const m = new THREE.InstancedMesh(geos[k], mat, list.length); list.forEach(([x, z, yaw, c], i) => { q4.setFromAxisAngle(up, yaw); m.setMatrixAt(i, m4.compose(v3.set(x, heightAt(x, z), z), q4, one)); m.setColorAt(i, col.set(c)); }); m.computeBoundingSphere(); m.castShadow = true; m.userData.k = k; group.add(m); cells.push(m); }

  let first = true, thinkAt = 0; const dirV = new THREE.Vector3();
  function update(dt, focus, camera, hour, player) {
    dt = Math.min(dt, 0.1);
    heads.forEach((h, i) => showLight(i, state(h)));
    for (const g of gates) { g.want = Math.max(0, (g.want || 0) - dt); g.a = Math.max(0, Math.min(1, (g.a || 0) + (g.want > 0 ? dt / 1.4 : -dt / 2.2))); g.set(g.a); }
    camera.getWorldDirection(dirV); const seen = (x, z) => { const dx = x - camera.position.x, dz = z - camera.position.z, L = Math.hypot(dx, dz) || 1; return (dx * dirV.x + dz * dirV.z) / L > 0.45; };
    const want = Math.round(MAX * (hour >= 7 && hour < 19 ? 1 : hour >= 19 && hour < 23 ? 0.55 : 0.2)); let n = 0;
    for (const V of bodies) if (V.on && !V.bus) n++;
    for (const V of bodies) {
      // cannot get off the tram track and a tram is coming: out of the way, whatever stands in front
      if (V.on && (V.bus || V.d < 330) && crowd.trackDist(V.x, V.z) < 4 && (V.flee > 0 || (V.v < 1.5 && crowd.coming?.(V.body)))) { V.flee = (V.flee > 0 ? V.flee : 2) - dt; V.v = 0; V.s += 5 * dt; pose(V); V.d = Math.hypot(V.x - focus.x, V.z - focus.z); if (V.s < V.T.d.at(-1) - V.hl - 1) continue; }
      if (V.bus) { const d = Math.hypot(V.x - focus.x, V.z - focus.z), end = V.T.d.at(-1), due = V.bus.due(), late = due - V.s; V.pace = Math.max(0.7, Math.min(1.25, 1 + late / 80));
        // out of sight and off its timetable: put it where it should be, if that is out of sight too
        if (Math.abs(late) > (d < 420 ? 70 : 12) && (d > 420 || (d > 120 && !seen(V.x, V.z)))) { const q = at(V.T, due), e = Math.hypot(q[0] - focus.x, q[1] - focus.z); if ((e > 420 || (e > 120 && !seen(...q))) && ![-6, 0, 6].some(t => crowd.inBox(...at(V.T, due + t), 1.5)) && !bodies.some(o => o !== V && o.on && Math.hypot(o.x - q[0], o.z - q[1]) < 16)) put(V, due); }
        // far away a bus just moves on, also through a tram: one that is still inside a tram when you get there drives on out of it (else both would wait for ever)
        const tramAt = (t, m) => { const q = at(V.T, V.s + t); return crowd.inBox(q[0], q[1], m); }, inTram = V.stuck > 3 && tramAt(0, -0.2) || V.stuck > 3 && tramAt(V.hl - 0.5, -0.2);
        if (inTram) { V.v = 0; V.s += 6 * dt; V.stuck += dt; } else if (d < 420) drive(V, dt, player); else { V.v = 8; V.s += 8 * dt; for (const e of V.T.ev) if (e.kind === 'stop' && Math.abs(e.s - V.s) < 1) e.done = true; } if (d < 420 && V.stuck > 45 && !(d < 160 && seen(V.x, V.z)) && ![8, 14, 20].some(t => tramAt(t, 1))) { V.s += 14; V.stuck = 0; }
        if (V.s > end - V.hl - 1) { V.s = V.hl + 1; V.v = 0; for (const e of V.T.ev) e.done = false; for (const [k, c] of claims) if (c.who.delete(V) && !c.who.size) claims.delete(k); }
        pose(V); V.d = d; continue; }
      if (!V.on) { if (n < want && (first || Math.random() < 0.12) && spawn(V, focus, seen, first)) n++; continue; }
      const d = Math.hypot(V.x - focus.x, V.z - focus.z); V.d = d;
      if (d > 330 || (V.stuck > 22 && d > 70 && !seen(V.x, V.z)) || (V.last && V.s > V.T.d.at(-1) - V.hl - 2) || (n > want + 1 && d > 120 && !seen(V.x, V.z))) { drop(V); n--; continue; }
      for (let j = 0; j < 3 && !V.last && V.T.d.at(-1) - V.s < 60; j++) extend(V);
      if (V.T.p.length > 160 && V.T.d[90] < V.s - 25) { V.T.p.splice(0, 80); V.T.d.splice(0, 80); V.T.v.splice(0, 80); V.T.ev = V.T.ev.filter(e => (e.s1 ?? e.s) > V.s - 30); }
      drive(V, dt, player); pose(V);
    }
    first = false;
    const c = meshes.map(() => 0); let nb = 0;
    for (const V of bodies) { if (!V.on || V.d > (V.bus ? 520 : 330)) continue; q4.setFromAxisAngle(up, V.yaw); m4.compose(v3.set(V.x, V.body.y, V.z), q4, one); if (V.bus) busMesh.setMatrixAt(nb++, m4); else { const m = meshes[V.type]; m.setMatrixAt(c[V.type], m4); m.setColorAt(c[V.type]++, col.set(V.colour)); } }
    meshes.forEach((m, i) => { m.count = c[i]; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; }); busMesh.count = nb; busMesh.instanceMatrix.needsUpdate = true;
    thinkAt -= dt; if (thinkAt <= 0) { thinkAt = 0.25; for (const m of cells) { const e = m.boundingSphere.center.distanceTo(camera.position) - m.boundingSphere.radius; m.visible = e < (coarse ? 130 : 260); m.castShadow = e < 60; m.geometry = e < (coarse ? -20 : 12) ? geos[m.userData.k] : lite[m.userData.k]; } }
  }
  const pushing = (x, z) => bodies.some(V => V.on && V.push > 0 && Math.hypot(V.x - x, V.z - z) < V.hl + 2.5);
  return { group, update, pushing, vehicles: bodies, buses, claims, state, stats: { arcs: live.length, parked: nParked, lines: lines.length, tris: geos.map(g => g.attributes.position.count / 3), bus: busMesh.geometry.attributes.position.count / 3 } };
}
