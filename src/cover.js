// cover.js: where the map has water, and what lies over it. The mask of ground.js answers "can I walk here" to the
// metre; the edges of banks and bridges need it to the centimetre. So this keeps the shapes themselves, sorted into
// squares of 8 m, and answers for a point:
//   water(x, z)   is there water on the map here, also under a road or a bridge
//   over(x, z)    does a road, path, paved area, bridge deck or tram track lie here
//   wet(x, z)     open water, where you cannot stand: further than the stone edge (0.4 m) from anything that lies over it
// chains: the edges of everything that can lie over water, as lines; along() walks a line and reports its stretches.
import { toPts } from './geom.js';
import { cornerFan } from './junctions.js';

const C = 8;
class Shapes {
  constructor({ x0, z0, W, D }) { this.cells = new Map(); this.box = [x0, z0, x0 + W, z0 + D]; }
  cell(x, z) { const b = this.box; if (x < b[0] || z < b[1] || x > b[2] || z > b[3]) return null; const k = Math.floor(x / C) * 65536 + Math.floor(z / C); let c = this.cells.get(k); if (!c) this.cells.set(k, c = { full: false, polys: [], segs: [] }); return c; }
  near(x, z) { return this.cells.has(Math.floor(x / C) * 65536 + Math.floor(z / C)); }
  strip(pts, hw) { // a line with a width, round at the ends and bends
    const R = hw + 1.5; for (let i = 1; i < pts.length; i++) { const [ax, az] = pts[i - 1], [bx, bz] = pts[i], s = [ax, az, bx, bz, hw * hw], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 3) || 1, m = Math.ceil(R / 4), seen = new Set();
      for (let k = 0; k <= n; k++) for (let u = -m; u <= m; u++) for (let v = -m; v <= m; v++) { const c = this.cell(ax + (bx - ax) * k / n + u * R / m, az + (bz - az) * k / n + v * R / m); if (c && !seen.has(c)) { seen.add(c); c.segs.push(s); } } }
  }
  // a polygon: each square it cuts through keeps the edges that pass there, and whether its own middle lies inside
  poly(rings) {
    const all = rings.flatMap(r => r.map((a, i) => [...a, ...r[(i + 1) % r.length]])), cut = new Map(); let z0 = Infinity, z1 = -Infinity;
    for (const e of all) { const [ax, az, bx, bz] = e, n = Math.ceil(Math.hypot(bx - ax, bz - az) / 2) || 1; z0 = Math.min(z0, az); z1 = Math.max(z1, az);
      for (let k = 0; k <= n; k++) for (const u of [-1.5, 1.5]) for (const v of [-1.5, 1.5]) { const x = ax + (bx - ax) * k / n + u, z = az + (bz - az) * k / n + v, c = this.cell(x, z); if (!c) continue; let p = cut.get(c); if (!p) cut.set(c, p = { x: (Math.floor(x / C) + 0.5) * C, z: (Math.floor(z / C) + 0.5) * C, in: false, e: [] }); if (p.e.at(-1) !== e) p.e.push(e); } }
    for (const [c, p] of cut) c.polys.push(p);
    const [bx0, bz0, bx1, bz1] = this.box;
    for (let j = Math.floor(Math.max(z0 - 1.5, bz0) / C); j <= Math.floor(Math.min(z1 + 1.5, bz1) / C); j++) { // row by row: what lies inside
      const z = (j + 0.5) * C, xs = []; for (const [ax, az, bx, bz] of all) if ((az > z) !== (bz > z)) xs.push((bx - ax) * (z - az) / (bz - az) + ax); xs.sort((a, b) => a - b);
      for (let k = 0; k + 1 < xs.length; k += 2) for (let i = Math.ceil(Math.max(xs[k], bx0) / C - 0.5); (i + 0.5) * C < Math.min(xs[k + 1], bx1); i++) { const c = this.cell((i + 0.5) * C, z); if (!c) continue; const p = cut.get(c); if (p) p.in = true; else c.full = true; }
    }
  }
  at(x, z) {
    const c = this.cells.get(Math.floor(x / C) * 65536 + Math.floor(z / C)); if (!c) return false; if (c.full) return true;
    // asked hundreds of thousands of times while the campus is built: no lists are made here
    for (let i = 0; i < c.segs.length; i++) { const s = c.segs[i], ex = s[2] - s[0], ez = s[3] - s[1], L = ex * ex + ez * ez, t = L ? Math.min(1, Math.max(0, ((x - s[0]) * ex + (z - s[1]) * ez) / L)) : 0, u = x - (s[0] + ex * t), v = z - (s[1] + ez * t); if (u * u + v * v < s[4]) return true; }
    for (let j = 0; j < c.polys.length; j++) { // how often is an edge crossed on the way from the middle of the square?
      const p = c.polys[j], dx = x - p.x, dz = z - p.z; let on = p.in;
      for (let i = 0; i < p.e.length; i++) { const e = p.e[i], ax = e[0], az = e[1], bx = e[2], bz = e[3]; if (((ax - p.x) * dz - (az - p.z) * dx > 0) !== ((bx - p.x) * dz - (bz - p.z) * dx > 0)) { const ex = bx - ax, ez = bz - az; if (((p.x - ax) * ez - (p.z - az) * ex > 0) !== ((x - ax) * ez - (z - az) * ex > 0)) on = !on; } }
      if (on) return true;
    }
    return false;
  }
}

// a line moved sideways by d, its corners mitred like the drawn paths (surfaces.js)
export function shifted(pts, d) {
  const n = pts.length, seg = []; for (let i = 1; i < n; i++) { const x = pts[i][0] - pts[i - 1][0], z = pts[i][1] - pts[i - 1][1], l = Math.hypot(x, z) || 1; seg.push([-z / l, x / l]); }
  return pts.map((p, i) => { const a = seg[Math.max(0, i - 1)], b = seg[Math.min(n - 2, i)]; let x = a[0] + b[0], z = a[1] + b[1]; const l = Math.hypot(x, z) || 1; x /= l; z /= l; const s = d / Math.max(0.35, x * b[0] + z * b[1]); return [p[0] + x * s, p[1] + z * s]; });
}
export const TRACK = 1.85; // half the paved bed of a tram track

export function findCover(data, field) { // field: the part of the world that is looked at
  const W = new Shapes(field), O = new Shapes(field), chains = [], shores = [], close = r => (r[0][0] === r.at(-1)[0] && r[0][1] === r.at(-1)[1] ? r : [...r, r[0]]), tidy = p => p.filter((q, i) => i === 0 || Math.hypot(q[0] - p[i - 1][0], q[1] - p[i - 1][1]) > 0.05);
  for (const a of data.areas) if (a.k === 'water') { const r = a.rings.map(toPts); W.poly(r); for (const q of r) shores.push(tidy(close(q))); }
  for (const w of data.waterways || []) { // a ditch: both sides, and a round end
    const p = tidy(toPts(w.p)); if (p.length < 2) continue; const h = w.w / 2; W.strip(p, h); const cap = (a, b) => { const t = Math.atan2(a[1] - b[1], a[0] - b[0]); return Array.from({ length: 7 }, (_, i) => t + Math.PI / 2 - Math.PI * (i + 1) / 8).map(g => [a[0] + Math.cos(g) * h, a[1] + Math.sin(g) * h]); };
    shores.push(close([...shifted(p, h), ...cap(p.at(-1), p.at(-2)), ...shifted(p, -h).reverse(), ...cap(p[0], p[1])]));
  }
  for (const p of data.paths) if (p.k !== 'hall') { const q = tidy(toPts(p.p)); if (q.length < 2) continue; O.strip(q, p.w / 2); for (const s of [-1, 1]) chains.push({ pts: shifted(q, p.w / 2 * s), hw: p.w / 2, br: !!p.br, id: p.id }); }
  for (const c of data.joints?.corners || []) O.poly([cornerFan(c)]);
  for (const t of data.tram || []) { const q = tidy(toPts(t.p)); if (q.length < 2) continue; O.strip(q, TRACK); for (const s of [-1, 1]) chains.push({ pts: shifted(q, TRACK * s), hw: TRACK }); }
  for (const a of data.areas) if (a.k === 'paving') { const r = a.rings.map(toPts); O.poly(r); for (const q of r) chains.push({ pts: tidy(close(q)), hw: 2, id: a.id }); }
  for (const b of data.bridges || []) { const r = b.map(toPts); O.poly(r); for (const q of r) chains.push({ pts: tidy(close(q)), hw: 1.5, br: true }); }
  const EDGE = [0, 1, 2, 3, 4, 5, 6, 7].map(k => [Math.cos(k * Math.PI / 4), Math.sin(k * Math.PI / 4)]);
  const wet = (x, z) => W.at(x, z) && !O.at(x, z) && !EDGE.some(([a, b]) => O.at(x + a * 0.4, z + b * 0.4)) && !EDGE.slice(0, 4).some(([a, b]) => O.at(x + a, z + b) && O.at(x - a, z - b)); // the last: a slit between two decks
  return { wet, water: (x, z) => W.at(x, z), nearWater: (x, z) => W.near(x, z), over: (x, z) => O.at(x, z), chains, shores };
}

// Walk along a line. kind(x, z, nx, nz) says what is there (0: nothing; n: the normal of the line); the result is the
// stretches [from, to, kind] in metres along it, their ends found to a few centimetres. skip(x, z): jump ahead.
export function along(pts, kind, step = 1, skip = null) {
  const len = [0]; for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1])); const T = len.at(-1); let i = 1;
  const at = t => { while (i < pts.length - 1 && len[i] < t) i++; while (i > 1 && len[i - 1] > t) i--; const l = len[i] - len[i - 1] || 1, k = (t - len[i - 1]) / l, a = pts[i - 1], b = pts[i], x = (b[0] - a[0]) / l, z = (b[1] - a[1]) / l; return [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, -z, x]; };
  const out = []; let from = 0, last = null, t0 = 0;
  for (let t = 0; ; t = Math.min(T, t + step)) {
    const p = at(t), far = skip?.(p[0], p[1]), k = far ? 0 : kind(...p);
    if (last === null) last = k; else if (k !== last) { let a = t0, b = t; for (let q = 0; q < 6; q++) { const m = (a + b) / 2; if (kind(...at(m)) === last) a = m; else b = m; } if (last) out.push([from, a, last]); from = b; last = k; }
    t0 = t; if (t >= T) break; if (far && t + 3 < T) { t += 2; }
  }
  if (last) out.push([from, T, last]); return { runs: out, len, T, at };
}
// the points of a stretch of a line: its ends, its corners, and more where a piece would be longer than `max`; each
// with the normal to move it sideways by (mitred in the corners). Before 0 and after T the line runs straight on.
export function stretch(pts, { len, T }, a, b, max = 99) {
  const nrm = i => { const x = pts[i + 1][0] - pts[i][0], z = pts[i + 1][1] - pts[i][1], l = Math.hypot(x, z) || 1; return [-z / l, x / l]; }, N = pts.length - 1, out = [];
  let lo = 0, hi = N; while (lo < hi) { const m = (lo + hi + 1) >> 1; if (len[m] <= a) lo = m; else hi = m - 1; } // the first piece it touches
  const first = lo, stops = [a]; for (let j = first; j <= N && len[j] < b - 0.05; j++) if (len[j] > a + 0.05) stops.push(len[j]); stops.push(b);
  let i = Math.min(first, N - 1); const add = t => { while (i < N - 1 && len[i + 1] <= t) i++; const l = len[i + 1] - len[i] || 1, k = (t - len[i]) / l, n = nrm(i); let [x, z] = n; // straight on past the ends
    if (Math.abs(t - len[i]) < 1e-6 && (i > 0 || (pts[0][0] === pts[N][0] && pts[0][1] === pts[N][1]))) { const m = nrm(i > 0 ? i - 1 : N - 1); let u = m[0] + n[0], v = m[1] + n[1]; const q = Math.hypot(u, v); if (q > 0.2) { u /= q; v /= q; const s = 1 / Math.max(0.65, u * n[0] + v * n[1]); x = u * s; z = v * s; } }
    out.push({ t, x: pts[i][0] + (pts[i + 1][0] - pts[i][0]) * k, z: pts[i][1] + (pts[i + 1][1] - pts[i][1]) * k, nx: x, nz: z }); };
  for (let j = 0; j < stops.length - 1; j++) { const n = Math.max(1, Math.ceil((stops[j + 1] - stops[j]) / max)); for (let k = 0; k < n; k++) add(stops[j] + (stops[j + 1] - stops[j]) * k / n); } add(b); return out;
}
