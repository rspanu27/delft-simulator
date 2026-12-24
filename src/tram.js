// tram.js: tram line 19 through campus. From photos (Wikimedia Commons "Mekelpark tram stop", "Aula tram stop",
// "Tramline 19 in The Hague"): two tracks laid in grey concrete paving, slim grey catenary poles with arms over the
// track, low side platforms with a white tactile edge, small glass shelters and a stop sign, and white trams with
// red fronts and a red skirt.
// Data: OSM railway=tram ways, platforms and stops (baked by tools/fetch_campus.py).
//
// The trams run along chains built by joining the track ways end to end, four on each track, by a timetable that depends on
// the time alone (world.js), so every player sees the same tram in the same place. Step in front of one, or leave a bike on
// the rails, and it rings and brakes, for everybody: the whole line waits, twelve seconds at most, then it drives on and
// pushes you aside. The carriages are solid (crowd.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, paint, prep } from './look.js';
import { toPts, closest, inside, Grid } from './geom.js';
import { clock, running, lineTime, lineSpeed, held, deaf, brake, release } from './world.js';
import { clearGlass } from './landmarks/kit.js';
import { createCharacter, randomLook } from './character.js';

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
// One run along a track: cruise at 9 m/s, slow into the stops, wait 12 s there. Where the nose is every quarter of a second,
// from when to when it stands at each stop, and how long the whole run takes
function timetable(c, halts, len) {
  const S = [], stay = [], dt = 0.05; let s = -2, v = 8, dwell = 0, h = 0;
  for (let n = 0; s < c.L + len + 8 && n < 4e4; n++) {
    if (n % 5 === 0) S.push(s);
    const to = halts[h] ? halts[h].s - s : Infinity, want = dwell > 0 ? 0 : Math.min(9, Math.sqrt(Math.max(0, 1.8 * (to - 0.5))) + 0.6);
    if (dwell > 0) { dwell -= dt; if (dwell <= 0) { stay.at(-1).b = n * dt; h++; } } else if (to < 0.8 && v < 2) { dwell = 12; stay.push({ h: halts[h], a: n * dt, b: 0 }); }
    v = Math.max(0, v + Math.max(-1.2 * dt, Math.min(0.9 * dt, want - v))); s += v * dt;
  }
  return { S, stay, P: (S.length - 1) * 0.25, s: u => { const i = Math.min(S.length - 2, Math.floor(u * 4)), k = u * 4 - i; return S[i] + (S[i + 1] - S[i]) * k; } };
}
const at = (c, s) => { // position and heading at distance s along a chain
  s = Math.max(0, Math.min(c.L, s));
  let i = 1; while (i < c.d.length - 1 && c.d[i] < s) i++;
  const t = (s - c.d[i - 1]) / ((c.d[i] - c.d[i - 1]) || 1), a = c.pts[i - 1], b = c.pts[i];
  return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]))];
};

// One carriage of the tram, facing -z, from photos of the HTM Avenio: white sides over a dark sill, a black window band,
// a red roof line, red door frames, and inside a grey floor, purple seats in facing pairs, red and steel poles and a
// strip of light along the ceiling. `front`: a driver's cab and the raked nose at -z. Returns { solid, glass, seats }.
const FLOOR = 0.35, DOOR = 0.72;
function tramModule(len, front) {
  const H = 1.275, p = [], g = [], h = len / 2, box = (x, y, z, w, hh, d, c, glow) => p.push(P(new THREE.BoxGeometry(w, hh, d).translate(x, y, z), c, glow));
  box(0, 0.2, 0, 2.4, 0.26, len, '#33373a'); box(0, FLOOR - 0.03, 0, 2.5, 0.06, len, '#9da2a5');
  box(0, 2.84, 0, 2.5, 0.1, len, '#e9e9e5'); box(0, 2.775, 0, 0.34, 0.03, len, '#fff8e6', 0.9); for (const s of [-1, 1]) box(s * 0.62, 2.78, 0, 0.5, 0.03, len, '#d9dcdc');
  box(0, 3.08, 0.2, 1.7, 0.38, len * 0.62, '#b9bcbf'); box(0, 3.05, 0.2, 2.1, 0.2, len * 0.7, '#a4a8ab');
  const seats = [];
  for (const s of [-1, 1]) {
    const x = s * (H - 0.03);
    for (const [z0, z1] of [[-h, -DOOR], [DOOR, h]]) { const m = (z0 + z1) / 2, d = z1 - z0; box(x, 0.36, m, 0.06, 0.2, d, '#4a4e52'); box(x, 0.8, m, 0.06, 0.72, d, '#f1f0ec'); box(x, 1.19, m, 0.065, 0.07, d, '#16191c'); box(x, 2.36, m, 0.065, 0.1, d, '#16191c');
      for (let k = 0; k <= 2; k++) box(x, 1.77, z0 + (k ? k / 2 : 0) * d + (k === 0 ? 0.05 : k === 2 ? -0.05 : 0), 0.062, 1.12, 0.1, '#16191c');
      const q = P(new THREE.PlaneGeometry(d, 1.1).rotateY(s * Math.PI / 2).translate(x, 1.77, m), '#a9c4c6'); g.push(q); }
    box(x, 2.55, 0, 0.06, 0.3, len, '#f1f0ec'); box(x, 2.76, 0, 0.07, 0.14, len, '#c8202f'); box(x, 2.38, 0, 0.066, 0.06, DOOR * 2, '#c8202f');
    for (const z of [-DOOR + 0.02, DOOR - 0.02]) box(x, 1.35, z, 0.075, 2.1, 0.05, '#c8202f');
    for (const z of [-h + 0.02, h - 0.02]) box(s * 0.97, 1.6, z, 0.6, 2.5, 0.05, '#2b2f33');            // the frame of the gangway
    box(s * 1.2, 1.55, h + 0.07, 0.1, 2.4, 0.2, '#1c1f22');
    // seats in facing pairs, a window seat and an aisle seat; rails and grab loops above them
    for (const [z, f] of [[-2.95, 1], [-1.42, -1], [1.42, 1], [2.95, -1]]) { if (front && z < -1.5) continue; const back = z - f * 0.27; // f: +1 looks to +z
      box(s * 0.75, 0.57, z - f * 0.05, 0.86, 0.36, 0.4, '#7c848a');
      for (const k of [0.96, 0.52]) { box(s * k, 0.79, z, 0.41, 0.08, 0.44, '#54446c'); p.push(P(new THREE.BoxGeometry(0.41, 0.6, 0.07).rotateX(-f * 0.12).translate(s * k, 1.12, back), '#54446c')); p.push(P(new THREE.BoxGeometry(0.43, 0.62, 0.03).rotateX(-f * 0.12).translate(s * k, 1.12, back - f * 0.05), '#6f777d')); box(s * k, 1.47, back - f * 0.06, 0.3, 0.05, 0.05, '#26292c'); seats.push({ x: s * k, z, yaw: f > 0 ? Math.PI : 0, window: k > 0.9 }); } }
    for (const z of [-0.98, 0.98]) p.push(P(new THREE.CylinderGeometry(0.018, 0.018, 2.4, 8).translate(s * 0.72, FLOOR + 1.2, z), '#c8302a'));
    p.push(P(new THREE.CylinderGeometry(0.014, 0.014, len - 1.2, 6).rotateX(Math.PI / 2).translate(s * 0.4, 2.3, front ? 0.5 : 0), '#b8bdc0'));
    for (let z = front ? -1.2 : -2.4; z < 2.6; z += 0.8) { box(s * 0.4, 2.2, z, 0.02, 0.18, 0.025, '#b8bdc0'); p.push(P(new THREE.TorusGeometry(0.055, 0.012, 5, 10).translate(s * 0.4, 2.06, z), '#c8302a')); }
  }
  box(0, 2.72, h + 0.07, 2.4, 0.12, 0.2, '#1c1f22'); box(0, FLOOR - 0.02, h + 0.07, 1.4, 0.05, 0.2, '#5a5e62');
  if (front) {
    box(0, 1.55, -1.98, 2.44, 2.4, 0.05, '#c9ccce'); box(0.1, 1.5, -1.95, 0.8, 2.0, 0.03, '#4a5157'); box(0, 1.0, -3.2, 2.2, 0.7, 0.5, '#2a2e32');   // the cab door and the desk
    // the nose: rows of points from the sill to the roof, drawn as a front pane and two corners
    const row = [[0.12, -4.02, 0.98], [0.62, -4.16, 1.0], [1.12, -4.14, 1.0], [1.5, -4.04, 1.0], [2.42, -3.76, 0.98], [2.9, -3.5, 0.94]], col = ['#2b2f33', '#c8202f', '#c8202f', '#14181c', '#14181c'], quad = (A, B, C, D, c) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute([...A, ...B, ...C, ...A, ...C, ...D], 3)); q.computeVertexNormals(); p.push(P(q, c)); };
    for (let i = 0; i < row.length - 1; i++) { const [y0, z0, w0] = row[i], [y1, z1, w1] = row[i + 1];
      quad([w0, y0, z0], [-w0, y0, z0], [-w1, y1, z1], [w1, y1, z1], col[i]);
      const cc = i === 4 ? '#c8202f' : i === 3 ? '#14181c' : col[i];
      quad([H, y0, -h], [w0, y0, z0], [w1, y1, z1], [H, y1, -h], cc); quad([-w0, y0, z0], [-H, y0, -h], [-H, y1, -h], [-w1, y1, z1], cc); }
    quad([0.94, 2.9, -3.5], [-0.94, 2.9, -3.5], [-H, 2.9, -h], [H, 2.9, -h], '#e9e9e5');
    for (const s of [-1, 1]) { box(s * 0.78, 0.86, -4.15, 0.34, 0.11, 0.08, '#fff6d8', 1); box(s * 0.78, 0.7, -4.14, 0.3, 0.06, 0.08, '#8d1218', 0.4); }
  }
  return { solid: mergeGeometries(p), glass: mergeGeometries(g), seats };
}
const leafGeo = () => mergeGeometries([[-0.3, 1.35, 0.06, 2.0], [0.3, 1.35, 0.06, 2.0], [0, 0.5, 0.6, 0.3], [0, 2.32, 0.6, 0.06], [0, 1.25, 0.6, 0.04]].map(([z, y, d, hh]) => P(new THREE.BoxGeometry(0.045, hh, d).translate(0, y, z), '#c8202f')));
function sign19(text) { // the destination board: orange letters on black
  const c = document.createElement('canvas'); c.width = 512; c.height = 80; const x = c.getContext('2d'); x.fillStyle = '#0b0c0d'; x.fillRect(0, 0, 512, 80); x.fillStyle = '#ffa41c'; x.font = 'bold 52px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(`19  ${text}`, 256, 43, 480);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t });
}

// distance to the nearest tram track (up to about 8 m; 99 further away)
export function trackFinder(data) {
  const g = new Grid(8);
  for (const t of data.tram || []) { const w = toPts(t.p); for (let i = 1; i < w.length; i++) { const [a, b] = [w[i - 1], w[i]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 6); for (let k = 0; k < n; k++) { const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], q = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n]; g.add([...p, ...q], Math.min(p[0], q[0]) - 8, Math.min(p[1], q[1]) - 8, Math.max(p[0], q[0]) + 8, Math.max(p[1], q[1]) + 8); } } }
  return (x, z) => { let d = 99 * 99; for (const s of g.at(x, z)) d = Math.min(d, closest(x, z, s[0], s[1], s[2], s[3])[2]); return Math.sqrt(d); };
}

export function buildTram({ data, heightAt, ground, audio, roads, edge, coarse = false, seen = () => true }) {
  const group = new THREE.Group(), mat = solidMaterial(), parts = [], solids = []; // solids: poles and shelters, for crowd.js
  const ways = (data.tram || []).map(t => toPts(t.p)).filter(w => w.length >= 2);
  if (!ways.length) return { group, update() {}, trams: [], boxes: [], solids: [], surface: () => null, door: () => null, stats: { tracks: 0 } };
  // track bed, rails, wire
  for (const w of ways) {
    parts.push(ribbon(w, 3.7, 0.025, 0, '#aaa69e'));
    for (const s of [-1, 1]) {
      parts.push(ribbon(w, 0.09, 0.055, s * GAUGE / 2, '#8d9094'));
      parts.push(ribbon(w, 0.05, 0.045, s * (GAUGE / 2 + 0.12), '#7c7a74'));
    }
    for (let i = 1; i < w.length; i++) { const [a, b] = [w[i - 1], w[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 0.01) parts.push(P(new THREE.BoxGeometry(0.045, 0.045, L + 0.02).rotateY(Math.atan2(b[0] - a[0], b[1] - a[1])).translate((a[0] + b[0]) / 2, WIRE, (a[1] + b[1]) / 2), '#2a2c2e')); } // the overhead wire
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
  const glass = [];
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
    // it stands on the platform on four posts; the glass hangs in a frame of rails between them, 12 cm off the paving
    const D = '#2e3338', bar = (w, h, d, x, y, z, hex = D, glow) => P(new THREE.BoxGeometry(w, h, d).translate(x, y, z), hex, glow), zb = 0.8 * bk, zf = -0.8 * bk;
    const sh = [bar(3.8, 0.14, 1.9, 0, 2.63, 0), bar(3.7, 0.05, 1.8, 0, 2.725, 0, '#4a5157'),
      ...[-1.78, 1.78].flatMap(x => [zb, zf].flatMap(z => [bar(0.09, 2.58, 0.09, x, 1.28, z), bar(0.2, 0.03, 0.2, x, 0.015, z)])), bar(0.07, 2.58, 0.07, 0, 1.28, zb),
      ...[0.15, 2.3].flatMap(y => [bar(3.5, 0.06, 0.06, 0, y, zb), bar(0.06, 0.06, 1.52, -1.78, y, 0), bar(0.06, 0.06, 1.52, 1.78, y, 0)]),
      bar(1.8, 0.06, 0.4, 0, 0.47, 0.5 * bk, '#8a6a48'), ...[-0.75, 0.75].map(x => bar(0.06, 0.44, 0.34, x, 0.22, 0.5 * bk)),
      bar(1.3, 2.0, 0.14, 2.75, 1.3, 0, '#1d2a3a'), bar(1.12, 1.72, 0.17, 2.75, 1.34, 0, '#e8d7a6', 0.8), ...[2.2, 3.3].map(x => bar(0.1, 2.3, 0.1, x, 1.15, 0, '#1d2a3a'))];
    const pane = [bar(3.5, 2.1, 0.02, 0, 1.225, zb), bar(0.02, 2.1, 1.5, -1.78, 1.225, 0), bar(0.02, 2.1, 1.5, 1.78, 1.225, 0)];
    glass.push(P(mergeGeometries(pane.map(g => (g.index ? g.toNonIndexed() : g))).rotateY(yaw + Math.PI / 2).translate(sx, 0.3, sz), '#a9c4c6'));
    parts.push(mergeGeometries(sh.map(g => (g.index ? g.toNonIndexed() : g))).rotateY(yaw + Math.PI / 2).translate(sx, 0.3, sz));
    { // the shelter's back and end walls, and the map case
      const g = yaw + Math.PI / 2, w = (lx, lz) => [sx + lx * Math.cos(g) + lz * Math.sin(g), sz - lx * Math.sin(g) + lz * Math.cos(g)];
      for (const [p, q, r] of [[[-1.78, 0.8 * bk], [1.78, 0.8 * bk], 0.05], [[-1.78, -0.75], [-1.78, 0.75], 0.05], [[1.78, -0.75], [1.78, 0.75], 0.05], [[2.13, 0], [3.37, 0], 0.08], [[-0.85, 0.55 * bk], [0.85, 0.55 * bk], 0.2]]) { const a = w(...p), b = w(...q); solids.push({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r, h: r === 0.2 ? 0.8 : 2.6 }); }
      solids.push({ ax: cx + ux * 6, az: cz + uz * 6, bx: cx + ux * 6, bz: cz + uz * 6, r: 0.06, h: 3 });
    }
    parts.push(P(new THREE.CylinderGeometry(0.05, 0.05, 3, 6).translate(cx + ux * 6, 1.8, cz + uz * 6), '#555a5f'));
    parts.push(P(new THREE.BoxGeometry(0.7, 0.7, 0.06).rotateY(yaw).translate(cx + ux * 6, 3.1, cz + uz * 6), '#f2d64b'));
  }
  const geo = mergeGeometries(parts.map(g => (g.index ? g.toNonIndexed() : g)));
  group.add(new THREE.Mesh(geo, mat)); if (glass.length) group.add(clearGlass(null, 0, 0, { list: glass }));

  // the trams: four on each track, all day, by a timetable that is the same for everybody (world.js)
  const routes = chains(ways).filter(c => c.L > 150).slice(0, 2);
  const MOD = 6.9, N = 5, len = N * MOD + (N - 1) * 0.3, front = tramModule(MOD, true), mid = tramModule(MOD, false), glassMat = clearGlass(null, 0, 0, { list: [front.glass.clone()] }).material, leaf = leafGeo();
  const stops = (data.stops || []).map(s => ({ name: s[0], x: s[1], z: s[2] }));
  const plats = (data.platforms || []).map(p => toPts(p.rings[0])).map(r => ({ r, x: r.reduce((a, q) => a + q[0], 0) / r.length, z: r.reduce((a, q) => a + q[1], 0) / r.length }));
  const project = (c, x, z) => { let best = null; for (let i = 1; i < c.pts.length; i++) { const a = c.pts[i - 1], b = c.pts[i], q = closest(x, z, ...a, ...b); if (!best || q[2] < best.d2) best = { d2: q[2], s: c.d[i - 1] + Math.hypot(q[0] - a[0], q[1] - a[1]), side: Math.sign(-(b[1] - a[1]) * (x - a[0]) + (b[0] - a[0]) * (z - a[1])) || 1 }; } return best; };
  // where a tram on this track stops: once per stop, its middle at the middle of the platform beside it (side: +1 = on the right)
  function haltsOf(c) {
    const halts = [];
    for (const name of new Set(stops.map(s => s.name))) {
      const own = stops.filter(s => s.name === name).map(s => ({ ...project(c, s.x, s.z), x: s.x, z: s.z })).filter(q => q.d2 < 64).sort((a, b) => a.d2 - b.d2)[0]; if (!own) continue;
      const pf = plats.map(p => ({ p, ...project(c, p.x, p.z) })).filter(q => q.d2 < 36 && Math.abs(q.s - own.s) < 70).sort((a, b) => a.d2 - b.d2)[0], s = Math.min(c.L - 1, (pf || own).s + len / 2), [x, z] = at(c, s - len / 2);
      halts.push({ name, s, side: pf ? pf.side : 1, x, z, on: edge ? edge.inside(x, z) : true, plat: pf?.p || null });
    }
    halts.sort((a, b) => a.s - b.s); const real = halts.filter(h => h.on); real.forEach((h, i) => { h.last = i === real.length - 1; });
    return halts;
  }
  const PER = 4, trams = routes.flatMap((c, line) => { const halts = haltsOf(c), plan = timetable(c, halts, len); return Array.from({ length: PER }, (_, j) => { const k = line * PER + j;
    const meshes = Array.from({ length: N }, (_, i) => { const e = i === 0 || i === N - 1, m = new THREE.Mesh(e ? front.solid : mid.solid, mat), w = new THREE.Mesh(e ? front.glass : mid.glass, glassMat); w.layers.set(1); m.castShadow = true; m.add(w); m.userData.seats = e ? front.seats : mid.seats; return m; });
    meshes.forEach(m => group.add(m));
    const to = halts.at(-1)?.name || '', board = sign19(to), plate = new THREE.PlaneGeometry(1.5, 0.24);
    for (const i of [0, N - 1]) { const b = new THREE.Mesh(plate, board); b.rotation.set(-0.5, Math.PI, 0, 'YXZ'); b.position.set(0, 2.62, -3.68); meshes[i].add(b); const n = new THREE.Mesh(plate, board); n.position.set(0, 2.5, -1.94); meshes[i].add(n); }
    const doors = new THREE.InstancedMesh(leaf, mat, N * 4); doors.frustumCulled = false; group.add(doors);
    // a few people already on board
    const riders = []; for (let n = 0; n < (coarse ? j % 2 : 2); n++) { const i = n % N, list = meshes[i].userData.seats, seat = list[(n * 7 + k * 3 + 1) % list.length]; if (seat.busy?.[k * 10 + i]) continue; (seat.busy ||= {})[k * 10 + i] = true; const ch = createCharacter(randomLook(), { fine: false }); ch.root.position.set(seat.x, FLOOR, seat.z); ch.root.rotation.y = seat.yaw; ch.pose({ mode: 'sit', t: n, speed: 0, phase: 0 }, 1); ch.root.visible = false; meshes[i].add(ch.root); riders.push(ch.root); }
    return { k, line, c, meshes, doors, riders, halts, to, plan, off: j * plan.P / PER, s: 0, v: 0, dwell: 0, open: 0, bellT: 0, halt: null };
  }); });
  const HALF = 1.275, NOSE = 0.75, boxes = trams.flatMap(T => T.meshes.map((m, i) => ({ x: 0, z: 0, yaw: 0, hw: HALF + 0.03, hl: MOD / 2 + (i === 0 || i === N - 1 ? NOSE : 0.17), v: 0, end: i === 0 || i === N - 1, T, i })));

  // ---- riding
  const v3 = new THREE.Vector3(), m4 = new THREE.Matrix4(), m5 = new THREE.Matrix4(), right = b => [Math.cos(b.yaw), -Math.sin(b.yaw)];
  const doorAt = (T, i, out) => { const b = boxes[T.k * N + i], [rx, rz] = right(b), d = T.halt.side * (HALF + out); return [b.x + rx * d, b.z + rz * d]; };
  // the open door you are standing at: { T, i } (never at the last stop on campus)
  function door(x, z) { let best = null; for (const T of trams) if (T.halt && !T.halt.last && T.halt.on && T.dwell > 0.6) for (let i = 0; i < N; i++) { const [a, b] = doorAt(T, i, 0.7), d = Math.hypot(a - x, b - z); if (d < 2.4 && (!best || d < best.d)) best = { d, T, i }; } return best; }
  function board({ T, i }) { // take a seat by the window, looking forward; null when this carriage is full
    const m = T.meshes[i], fwd = i === N - 1 ? Math.PI : 0, list = m.userData.seats.filter((s, n) => !s.busy?.[T.k * 10 + i] && !api.taken?.(T.k, i, n)), seat = list.find(s => s.window && s.yaw === fwd && Math.sign(s.x) * (fwd ? -1 : 1) !== T.halt?.side) || list.find(s => s.window && s.yaw === fwd) || list.find(s => s.window) || list[0];
    if (!seat) return null; T.rider = { i, seat };
    return { T, i, n: m.userData.seats.indexOf(seat), at() { v3.set(seat.x, FLOOR, seat.z); m.updateMatrixWorld(); m.localToWorld(v3); return { x: v3.x, y: v3.y, z: v3.z, yaw: m.rotation.y + seat.yaw }; } };
  }
  const atStop = T => (T.halt && T.dwell > 0.3 && T.halt.on ? T.halt : null), ahead = T => T.halts.find(h => h.s > T.s + 1.5);
  function alight(T, free) { // a free spot on the platform, by the nearest door
    const i0 = T.rider?.i ?? 2; T.rider = null; let spot = null;
    for (const o of [0.8, 1.2, 1.7, 2.4, 3.4]) for (const j of [i0, i0 - 1, i0 + 1, i0 - 2, i0 + 2, 0, 1, 2, 3, 4]) { if (spot || j < 0 || j >= N) continue; const q = doorAt(T, j, o); if (free(...q)) spot = q; }
    return spot || doorAt(T, i0, 1);
  }
  const leave = T => { T.rider = null; }; let wait = 0, waitAt = null, told = false;
  // the platforms are 30 cm high: you stand on them
  const pg = new Grid(20); for (const p of plats) if (Math.hypot(p.x, p.z) < 1300) pg.add(p.r, Math.min(...p.r.map(q => q[0])), Math.min(...p.r.map(q => q[1])), Math.max(...p.r.map(q => q[0])), Math.max(...p.r.map(q => q[1])));
  const surface = (x, z) => { for (const r of pg.at(x, z)) if (inside([r], x, z)) return heightAt(x, z) + 0.3; return null; };
  // how far the track ahead of a tram is free of you and of a bike you left there: metres from its nose, or Infinity
  function gapAhead(T, me, loose, far = 45) {
    const [hx, hz] = at(T.c, T.s), list = [...(me?.on && Math.abs(me.y) < 1.5 ? [me] : []).flatMap(b => (b.parts || [[0, 0]]).map(o => [b.x + o[0], b.z + o[1], b.r])), ...loose.filter(c => !c.gone()).map(c => [(c.ax + c.bx) / 2, (c.az + c.bz) / 2, 0.8])].filter(q => Math.hypot(q[0] - hx, q[1] - hz) < far + 12);
    if (list.length) for (let s = Math.max(0, T.s - 0.6); s < Math.min(T.c.L, T.s + NOSE + far); s += 0.75) { const [x, z] = at(T.c, s); if (list.some(q => Math.hypot(q[0] - x, q[1] - z) < HALF + q[2] + 0.07)) return s - T.s - NOSE; }
    return Infinity;
  }
  // is a tram about to run into this body (a bus that cannot get off the track)? traffic.js then gets it out of the way
  const coming = b => trams.some(T => T.near < 260 && !T.halt && T.v > 1 && gapAhead(T, b, [], T.v * 4 + 6) < Infinity);
  const lines = routes.map(running), mine = routes.map(() => false); // the clocks of the two lines, and whether you are what they wait for
  let asked = 0;
  function update(dt, player, crowd, focus = player.pos) {
    const t = clock.t, me = crowd?.bodies.find(b => b.kind === 'player'); if (crowd) crowd.coming = coming;
    for (const T of trams) {
      const u = ((lineTime(lines[T.line], t) + T.off) % T.plan.P + T.plan.P) % T.plan.P, stay = T.plan.stay.find(q => u >= q.a && u < q.b), rate = lineSpeed(lines[T.line], t);
      T.u = u; T.s = T.plan.s(u); T.v = (T.plan.s(Math.min(T.plan.P - 0.01, u + 0.1)) - T.plan.s(u)) / 0.1 * rate; T.dwell = stay ? stay.b - u : 0; T.halt = stay?.h || null;
      T.open += ((T.dwell > 1.4 && T.dwell < 11.2 ? 1 : 0) - T.open) * Math.min(1, dt * 3);
    }
    // somebody on the track: the whole line brakes, for everybody (world.js: for so long, then it drives on)
    asked -= dt;
    for (const k of lines.keys()) {
      let near = null; if (me) for (const T of trams) if (T.line === k && !T.halt && T.s < T.c.L) { const g = gapAhead(T, me, crowd.loose || []); if (g < 26 && (!near || g < near.g)) near = { g, T }; }
      if (near) { near.T.bellT -= dt; if (near.T.bellT < 0) { audio?.call('tram', at(near.T.c, near.T.s).slice(0, 2)); near.T.bellT = near.T.v > 0.5 ? 1.6 : 6; }
        if (deaf(lines[k], t) && gapAhead(near.T, null, crowd.loose || []) < 26) for (const c of crowd.loose) if (!c.gone() && Math.hypot(c.ax - at(near.T.c, near.T.s)[0], c.az - at(near.T.c, near.T.s)[1]) < 32) c.back?.(); // it has waited long enough for a bike
        if (!held(lines[k], t) && !deaf(lines[k], t) && near.T.v > 0.5 && asked <= 0) { asked = 0.4; mine[k] = true; api.brake(k, Math.max(0.5, Math.min(4, 2 * (near.g - 3) / Math.max(1, near.T.v)))); }
      } else if (mine[k]) { mine[k] = false; api.brake(k, 0); }
    }
    // somebody waits at a stop: tell them when the next one comes
    const w = !trams.some(T => T.rider) && player.mode !== 'ride' && trams.flatMap(T => T.halts).find(h => h.on && !h.last && Math.hypot(h.x - player.pos.x, h.z - player.pos.z) < 24);
    if (w && w === waitAt) wait += dt; else { wait = 0; waitAt = w || null; told = false; }
    if (w && wait > 4 && !told) { told = true; const L = trams.filter(T => T.halts.includes(w)).map(T => { const q = T.plan.stay.find(q => q.h === w); return { T, s: ((q.a - T.u) % T.plan.P + T.plan.P) % T.plan.P, here: T.halt === w }; }); if (!L.some(l => l.here)) { const n = L.sort((a, b) => a.s - b.s)[0]; api.onSoon?.(n.T, w, Math.max(5, Math.round(n.s / 5) * 5)); } }
    for (const T of trams) {
      const [cx, cz] = at(T.c, T.s - len / 2); T.near = Math.hypot(cx - focus.x, cz - focus.z);
      // carriages follow the track, each one placed by arc length so the tram bends through curves
      T.meshes.forEach((m, i) => {
        const s = T.s - i * (MOD + 0.3) - MOD / 2, [x, z, yaw] = at(T.c, s), back = i === T.meshes.length - 1;
        m.position.set(x, heightAt(x, z) + 0.05, z); m.rotation.set(0, yaw + (back ? Math.PI : 0), 0);
        m.visible = s > -MOD && s < T.c.L + MOD && T.near < 1100;
      });
      const close = Math.hypot(T.meshes[2].position.x - player.pos.x, T.meshes[2].position.z - player.pos.z); T.riders.forEach(r => { r.visible = close < 60; });
      // the doors slide open on the platform side
      let n = 0; T.meshes.forEach((m, i) => { m.updateMatrix(); const flip = i === N - 1 ? -1 : 1; for (const sd of [-1, 1]) for (const e of [-1, 1]) { const o = T.halt && T.halt.side * flip === sd ? T.open : 0; m5.makeTranslation(sd * (HALF - 0.03 + o * 0.07), 0, e * (0.35 + o * 0.6)); T.doors.setMatrixAt(n++, m.visible ? m4.multiplyMatrices(m.matrix, m5) : m5.makeTranslation(0, -50, 0)); } }); T.doors.instanceMatrix.needsUpdate = true;
    }
    const solid = boxes.filter(b => b.T.near < 260); for (const b of solid) { const m = b.T.meshes[b.i]; b.x = m.visible ? m.position.x : 1e7; b.z = m.position.z; b.yaw = m.rotation.y - (b.i === N - 1 ? Math.PI : 0); b.v = b.T.v; }
    crowd?.setBoxes(solid);
  }
  // seat n of carriage i of tram k, where it is now: somebody else sits there (net.js)
  const seat = (k, i, n) => { const m = trams[k]?.meshes[i], q = m?.userData.seats[n]; if (!q || !m.visible) return null; v3.set(q.x, FLOOR, q.z); m.updateMatrixWorld(); m.localToWorld(v3); return { x: v3.x, y: v3.y, z: v3.z, yaw: m.rotation.y + q.yaw }; };
  const api = { group, update, routes, trams, lines, seat, taken: null, brake(k, b) { lines[k] = b ? brake(lines[k], clock.t, b) : held(lines[k], clock.t) ? release(lines[k], clock.t) : lines[k]; }, // alone; with others the server decides (main.js)
    boxes, solids, surface, door, board, alight, atStop, ahead, leave, onSoon: null, stats: { tracks: ways.length, trams: trams.length, platforms: (data.platforms || []).length } };
  return api;
}
