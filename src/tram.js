// tram.js: tram line 19 through campus. From photos (Wikimedia Commons "Mekelpark tram stop", "Aula tram stop",
// "Tramline 19 in The Hague"): two tracks laid in grey concrete paving, slim grey catenary poles with arms over the
// track, low side platforms with a white tactile edge, small glass shelters and a stop sign, and white trams with
// red fronts and a red skirt.
// Data: OSM railway=tram ways, platforms and stops (baked by tools/fetch_campus.py).
//
// The trams run along chains built by joining the track ways end to end and dwell at each stop. The driver watches the
// track: anybody on it (you, another player, a student, a bike you left there) makes the tram brake, ring its bell and
// wait until the way is clear. The carriages are solid (crowd.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, paint, prep } from './look.js';
import { toPts, closest, Grid } from './geom.js';

const GAUGE = 1.435, WIRE = 5.8;
const P = (g, c, glow = 0) => paint(prep(g), c, glow);

// a flat ribbon along a polyline at height y, width w, offset `off` to the right
function ribbon(pts, w, y, off, hex) {
  const pos = [], nrm = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 1e-3) continue;
    const nx = -(bz - az) / L, nz = (bx - ax) / L, o0 = off - w / 2, o1 = off + w / 2;
    const q = [[ax + nx * o0, az + nz * o0], [bx + nx * o0, bz + nz * o0], [bx + nx * o1, bz + nz * o1], [ax + nx * o1, az + nz * o1]];
    for (const k of [0, 2, 1, 0, 3, 2]) { pos.push(q[k][0], y, q[k][1]); nrm.push(0, 1, 0); }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nrm, 3));
  return P(g, hex);
}

// join the track ways into long chains (straightest continuation at each switch)
function chains(ways) {
  const key = p => `${Math.round(p[0] * 2)},${Math.round(p[1] * 2)}`, ends = new Map();
  ways.forEach((w, i) => { for (const e of [0, 1]) { const k = key(e ? w[w.length - 1] : w[0]); if (!ends.has(k)) ends.set(k, []); ends.get(k).push([i, e]); } });
  const used = new Set(), out = [];
  const dir = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const order = ways.map((w, i) => i).sort((a, b) => (ends.get(key(ways[a][0])).length === 1 ? -1 : 0) - (ends.get(key(ways[b][0])).length === 1 ? -1 : 0));
  for (const s of order) {
    if (used.has(s)) continue;
    used.add(s);
    let line = [...ways[s]];
    for (;;) {
      const end = line[line.length - 1], h = dir(line[line.length - 2], end);
      let best = null;
      for (const [i, e] of ends.get(key(end)) || []) {
        if (used.has(i)) continue;
        const w = e ? [...ways[i]].reverse() : ways[i], turn = Math.abs(Math.atan2(Math.sin(dir(w[0], w[1]) - h), Math.cos(dir(w[0], w[1]) - h)));
        if (turn < 1.2 && (!best || turn < best.turn)) best = { i, w, turn };
      }
      if (!best) break;
      used.add(best.i); line = line.concat(best.w.slice(1));
    }
    out.push(line);
  }
  return out.map(l => { const d = [0]; for (let i = 1; i < l.length; i++) d.push(d[i - 1] + Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1])); return { pts: l, d, L: d[d.length - 1] }; })
    .sort((a, b) => b.L - a.L);
}
const at = (c, s) => { // position and heading at distance s along a chain
  s = Math.max(0, Math.min(c.L, s));
  let i = 1; while (i < c.d.length - 1 && c.d[i] < s) i++;
  const t = (s - c.d[i - 1]) / ((c.d[i] - c.d[i - 1]) || 1), a = c.pts[i - 1], b = c.pts[i];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]))];
};

function tramModule(len, front) { // one carriage, facing -z, length len; `front`: a sloped red nose at -z
  const W = 2.55, p = [];
  p.push(P(new THREE.BoxGeometry(W, 0.55, len).translate(0, 0.62, 0), '#c8202f'));             // red skirt
  p.push(P(new THREE.BoxGeometry(W, 0.55, len).translate(0, 1.17, 0), '#f1f0ec'));             // white body
  p.push(P(new THREE.BoxGeometry(W + 0.02, 1.3, len - 0.6).translate(0, 2.07, 0), '#232930')); // window band
  p.push(P(new THREE.BoxGeometry(W, 0.55, len).translate(0, 2.98, 0), '#f1f0ec'));             // white top
  p.push(P(new THREE.BoxGeometry(W * 0.7, 0.35, len * 0.6).translate(0, 3.42, 0), '#b9bcbf'));  // roof equipment
  for (const s of [-1, 1]) p.push(P(new THREE.BoxGeometry(0.06, 1.9, 1.3).translate(s * (W / 2 + 0.01), 1.45, 0), '#3a4048')); // doors
  if (front) {
    const nose = new THREE.CylinderGeometry(W / 2, W / 2, 2.9, 12, 1, false, Math.PI / 2, Math.PI).scale(1, 1, 0.55).translate(0, 1.8, -len / 2);
    p.push(P(nose, '#c8202f'));
    p.push(P(new THREE.CylinderGeometry(W / 2 + 0.02, W / 2 + 0.02, 1.2, 12, 1, false, Math.PI / 2, Math.PI).scale(1, 1, 0.56).translate(0, 2.25, -len / 2), '#1f252c'));
    for (const s of [-0.8, 0.8]) p.push(P(new THREE.BoxGeometry(0.25, 0.12, 0.05).translate(s, 0.95, -len / 2 - 0.68), '#fff6d8', 1));
  }
  return mergeGeometries(p);
}

// distance to the nearest tram track (up to about 8 m; 99 further away)
export function trackFinder(data) {
  const g = new Grid(8);
  for (const t of data.tram || []) { const w = toPts(t.p); for (let i = 1; i < w.length; i++) { const [a, b] = [w[i - 1], w[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6); for (let k = 0; k < n; k++) { const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], q = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n]; g.add([...p, ...q], Math.min(p[0], q[0]) - 8, Math.min(p[1], q[1]) - 8, Math.max(p[0], q[0]) + 8, Math.max(p[1], q[1]) + 8); } } }
  return (x, z) => { let d = 99 * 99; for (const s of g.at(x, z)) d = Math.min(d, closest(x, z, s[0], s[1], s[2], s[3])[2]); return Math.sqrt(d); };
}

export function buildTram({ data, heightAt, ground, audio, roads }) {
  const group = new THREE.Group(), mat = solidMaterial(), parts = [], solids = []; // solids: poles and shelters, for crowd.js
  const ways = (data.tram || []).map(t => toPts(t.p)).filter(w => w.length >= 2);
  if (!ways.length) return { group, update() {}, trams: [], boxes: [], solids: [], stats: { tracks: 0 } };
  // track bed, rails, wire
  for (const w of ways) {
    parts.push(ribbon(w, 3.1, 0.025, 0, '#aaa69e'));
    for (const s of [-1, 1]) {
      parts.push(ribbon(w, 0.09, 0.055, s * GAUGE / 2, '#8d9094'));
      parts.push(ribbon(w, 0.05, 0.045, s * (GAUGE / 2 + 0.12), '#7c7a74'));
    }
    parts.push(ribbon(w, 0.04, WIRE, 0, '#2a2c2e'));
  }
  // catenary poles: every ~32 m beside each track, never between two tracks that are close together
  const near = (x, z, r) => ways.some(w => w.some((p, i) => i && closest(x, z, ...w[i - 1], ...p)[2] < r * r));
  for (const w of ways) {
    let carry = 10;
    for (let i = 0; i < w.length - 1; i++) {
      const [ax, az] = w[i], [bx, bz] = w[i + 1], L = Math.hypot(bx - ax, bz - az), ux = (bx - ax) / L, uz = (bz - az) / L;
      for (let t = carry; t < L; t += 32) {
        for (const [sd, dt] of [[1, 0], [-1, 0], [1, 3], [-1, 3], [1, -3], [-1, -3], [1, 6], [-1, 6]]) { // either side, or a little further on: never in a road, a cycle path or a footpath
          const x = ax + ux * (t + dt) - uz * 2.4 * sd, z = az + uz * (t + dt) + ux * 2.4 * sd;
          if (near(x, z, 2.0) || ground.water(x, z) || roads?.on(x, z, 0.3)) continue;
          const yaw = Math.atan2(-uz * sd, ux * sd); // the arm reaches from the pole over the track
          solids.push({ ax: x, az: z, bx: x, bz: z, r: 0.14, h: 7 });
          parts.push(P(new THREE.CylinderGeometry(0.11, 0.14, 7.2, 8).translate(x, 3.6, z), '#7d8287'));
          parts.push(P(new THREE.BoxGeometry(0.08, 0.08, 2.6).translate(0, 0, -1.3).rotateY(yaw).translate(x, WIRE + 0.6, z), '#7d8287'));
          parts.push(P(new THREE.BoxGeometry(0.04, 0.6, 0.04).translate(0, -0.3, 0).rotateY(yaw).translate(x - uz * 2.4 * -sd, WIRE + 0.6, z + ux * 2.4 * -sd), '#5b5f63'));
          break;
        }
      }
      carry = ((carry - L) % 32 + 32) % 32;
    }
  }
  // platforms: raised paving with a white tactile edge, a glass shelter, a stop sign
  for (const pf of data.platforms || []) {
    const ring = toPts(pf.rings[0]);
    let cx = 0, cz = 0; for (const p of ring) { cx += p[0]; cz += p[1]; } cx /= ring.length; cz /= ring.length;
    if (Math.hypot(cx, cz) > 1300) continue;
    const shape = new THREE.Shape(ring.map(p => new THREE.Vector2(p[0], -p[1])));
    parts.push(P(new THREE.ExtrudeGeometry(shape, { depth: 0.3, bevelEnabled: false }).rotateX(-Math.PI / 2), '#c9c6bf'));
    // long axis of the platform
    let best = null;
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (!best || L > best.L) best = { a, b, L }; }
    const ux = (best.b[0] - best.a[0]) / best.L, uz = (best.b[1] - best.a[1]) / best.L, yaw = Math.atan2(ux, uz);
    parts.push(ribbon(ring.concat([ring[0]]), 0.35, 0.305, 0.25, '#efeeea'));
    // the shelter stands at the back of the platform and opens toward the track (its back wall away from the rails)
    const track = (x, z) => { let d = Infinity; for (const w of ways) for (let i = 1; i < w.length; i++) d = Math.min(d, closest(x, z, ...w[i - 1], ...w[i])[2]); return d; };
    const sd = track(cx - uz * 1.5, cz + ux * 1.5) < track(cx + uz * 1.5, cz - ux * 1.5) ? -1 : 1, bk = -sd;
    { // slide it along the platform until nothing of it stands where a street or a path crosses
      const ok = o => [-3.3, -1.9, 0, 1.9, 6].every(l => [0, 1.75].every(b => !roads?.on(cx + ux * (o + l) - uz * b * sd, cz + uz * (o + l) + ux * b * sd, 0.15))), o = [0, 2, -2, 4, -4, 6, -6, 8, -8, 11, -11, 14, -14].find(o => Math.abs(o) < best.L / 2 - 4 && ok(o));
      if (o === undefined) continue; cx += ux * o; cz += uz * o; }
    const sx = cx - uz * 0.9 * sd, sz = cz + ux * 0.9 * sd;
    const sh = [P(new THREE.BoxGeometry(3.6, 0.12, 1.7).translate(0, 2.62, 0), '#2e3338'),
      P(new THREE.BoxGeometry(3.6, 2.3, 0.05).translate(0, 1.45, 0.8 * bk), '#9fb4bd'),
      P(new THREE.BoxGeometry(0.05, 2.3, 1.6).translate(-1.78, 1.45, 0), '#9fb4bd'), P(new THREE.BoxGeometry(0.05, 2.3, 1.6).translate(1.78, 1.45, 0), '#9fb4bd'),
      P(new THREE.BoxGeometry(1.8, 0.06, 0.4).translate(0, 0.75, 0.55 * bk), '#6d6a66'),
      P(new THREE.BoxGeometry(1.3, 2.0, 0.1).translate(2.6, 1.3, 0), '#1d2a3a'), P(new THREE.BoxGeometry(1.15, 1.75, 0.12).translate(2.6, 1.35, 0), '#e8d7a6', 0.8)];
    parts.push(mergeGeometries(sh).rotateY(yaw + Math.PI / 2).translate(sx, 0.3, sz));
    { // the shelter's back and end walls, and the map case
      const g = yaw + Math.PI / 2, w = (lx, lz) => [sx + lx * Math.cos(g) + lz * Math.sin(g), sz - lx * Math.sin(g) + lz * Math.cos(g)];
      for (const [p, q, r] of [[[-1.78, 0.8 * bk], [1.78, 0.8 * bk], 0.05], [[-1.78, -0.75], [-1.78, 0.75], 0.05], [[1.78, -0.75], [1.78, 0.75], 0.05], [[1.98, 0], [3.22, 0], 0.08], [[-0.85, 0.55 * bk], [0.85, 0.55 * bk], 0.2]]) { const a = w(...p), b = w(...q); solids.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r, h: r === 0.2 ? 0.8 : 2.6 }); }
      solids.push({ ax: cx + ux * 6, az: cz + uz * 6, bx: cx + ux * 6, bz: cz + uz * 6, r: 0.06, h: 3 });
    }
    parts.push(P(new THREE.CylinderGeometry(0.05, 0.05, 3, 6).translate(cx + ux * 6, 1.8, cz + uz * 6), '#555a5f'));
    parts.push(P(new THREE.BoxGeometry(0.7, 0.7, 0.06).rotateY(yaw).translate(cx + ux * 6, 3.1, cz + uz * 6), '#f2d64b'));
  }
  const geo = mergeGeometries(parts.map(g => (g.index ? g.toNonIndexed() : g)));
  group.add(new THREE.Mesh(geo, mat));

  // the trams
  const routes = chains(ways).filter(c => c.L > 150).slice(0, 2);
  const MOD = 6.9, N = 5, front = tramModule(MOD, true), mid = tramModule(MOD, false);
  const stops = (data.stops || []).map(s => ({ name: s[0], x: s[1], z: s[2] }));
  const trams = routes.map((c, k) => {
    const meshes = Array.from({ length: N }, (_, i) => new THREE.Mesh(i === 0 || i === N - 1 ? front : mid, mat));
    meshes.forEach(m => group.add(m));
    // stop positions along this route: the closest point to each stop, if the stop is on this track
    const at2 = [];
    for (const st of stops) { let best = null; for (let i = 1; i < c.pts.length; i++) { const q = closest(st.x, st.z, ...c.pts[i - 1], ...c.pts[i]); if (q[2] < 64 && (!best || q[2] < best.d2)) best = { d2: q[2], s: c.d[i - 1] + Math.hypot(q[0] - c.pts[i - 1][0], q[1] - c.pts[i - 1][1]) }; } if (best) at2.push(best.s); }
    at2.sort((a, b) => a - b);
    return { c, meshes, s: (k * 0.45 + 0.1) * c.L, v: 0, dwell: 0, stops: at2, bellT: 0 };
  });
  const len = N * MOD + (N - 1) * 0.3, HALF = 1.275, NOSE = 0.75, boxes = trams.flatMap(T => T.meshes.map((m, i) => ({ x: 0, z: 0, yaw: 0, hw: HALF + 0.03, hl: MOD / 2 + (i === 0 || i === N - 1 ? NOSE : 0.17), v: 0, end: i === 0 || i === N - 1, T, i })));
  // how far the track ahead is free: metres from the nose to the first person (or bike left on the rails), and who
  function clearAhead(T, crowd, far) {
    let gap = Infinity, who = null; const [hx, hz] = at(T.c, T.s);
    const near = crowd.bodies.filter(b => b.on && Math.hypot(b.x - hx, b.z - hz) < far + 12);
    if (!near.length && !crowd.loose?.length) return { gap, who };
    for (let s = Math.max(0, T.s - 0.6); s < Math.min(T.c.L, T.s + NOSE + far); s += 0.75) {
      const [x, z] = at(T.c, s), g = s - T.s - NOSE;
      for (const b of near) {
        const m = HALF + b.r + 0.07; let d = Infinity; for (const o of b.parts || [[0, 0]]) d = Math.min(d, Math.hypot(b.x + o[0] - x, b.z + o[1] - z)); if (d > m) continue;
        // somebody crossing briskly who will be off the track well before the tram gets there
        const v = Math.hypot(b.vx, b.vz); if (b.kind === 'npc' && v > 0.7 && g > 9 && T.v > 0.5 && (g - 7) / T.v > (m + 1.6) / v) continue;
        if (g - b.r < gap) { gap = g - b.r; who = b; }
      }
      for (const c of crowd.loose || []) if (!c.gone() && closest(x, z, c.ax, c.az, c.bx, c.bz)[2] < (HALF + 0.2) ** 2 && g - 0.3 < gap) { gap = g - 0.3; who = c; }
      if (gap < Infinity && s - T.s > gap + 3) break;
    }
    return { gap, who };
  }
  function update(dt, player, crowd) {
    for (const T of trams) {
      // cruise at 9 m/s, slow into stops, wait 12 s there; brake for anybody on the track and wait until it is clear
      const next = T.stops.find(s => s > T.s + 0.5), toStop = next !== undefined ? next - T.s : Infinity;
      let want = Math.min(9, Math.sqrt(Math.max(0, 2 * 0.9 * (toStop - 0.5))) + 0.6);
      const { gap, who } = crowd ? clearAhead(T, crowd, 48) : { gap: Infinity };
      if (T.dwell > 0) { T.dwell -= dt; want = 0; }
      else if (toStop < 0.8 && T.v < 1) { T.dwell = 12; T.s = next + 0.6; }
      let brake = 1.2; T.blocked = gap < 45 ? who : null;
      if (gap < Infinity) {
        const v = Math.sqrt(2 * 1.25 * Math.max(0, gap - 2.6)); // a smooth stop, nose 2.6 m short of them
        if (v < want) { want = v; if (T.v > v + 0.6) brake = Math.min(9, Math.max(1.5, T.v * T.v / (2 * Math.max(0.4, gap - 1.4)))); }
        if (gap < 26 && T.v + (T.held || 0) > 0.4) { T.bellT -= dt; if (T.bellT < 0) { const [hx, hz] = at(T.c, T.s); audio?.call('tram', Math.hypot(player.pos.x - hx, player.pos.z - hz)); T.bellT = T.v > 0.5 ? 1.6 : 6; } }
      }
      T.held = gap < 4 && T.dwell <= 0 ? (T.held || 0) + dt : 0;
      T.v += Math.max(-brake * dt, Math.min(0.9 * dt, want - T.v));
      T.v = Math.max(0, Math.min(T.v, Math.sqrt(2 * 9 * Math.max(0, gap - 0.45)))); // whatever happens: never into somebody
      T.s += Math.min(T.v * dt, Math.max(0, gap - 0.4));
      if (T.s > T.c.L + 5) { T.s = -len; T.v = 6; }
      // carriages follow the track, each one placed by arc length so the tram bends through curves
      T.meshes.forEach((m, i) => {
        const s = T.s - i * (MOD + 0.3) - MOD / 2, [x, z, yaw] = at(T.c, s), back = i === T.meshes.length - 1;
        m.position.set(x, heightAt(x, z) + 0.05, z); m.rotation.set(0, yaw + (back ? Math.PI : 0), 0);
        m.visible = s > -MOD && s < T.c.L + MOD;
      });
    }
    for (const b of boxes) { const m = b.T.meshes[b.i]; b.x = m.visible ? m.position.x : 1e7; b.z = m.position.z; b.yaw = m.rotation.y - (b.i === N - 1 ? Math.PI : 0); b.v = b.T.v; }
    crowd?.setBoxes(boxes);
  }
  return { group, update, routes, trams, boxes, solids, stats: { tracks: ways.length, trams: trams.length, platforms: (data.platforms || []).length } };
}
