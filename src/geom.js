// geom.js: small 2D helpers shared by buildings, trees, the player and landmarks.
// Footprints arrive as flat [x0, z0, x1, z1, ...] rings in local metres (outer ring first, holes after).

export const toPts = flat => { const p = []; for (let i = 0; i < flat.length; i += 2) p.push([flat[i], flat[i + 1]]); return p; };

// A growing list of numbers for the graphics card. A plain array of millions of numbers costs several times the memory
// and keeps the browser busy tidying up while the campus loads.
export class Floats {
  constructor(n = 3072) { this.a = new Float32Array(n); this.length = 0; }
  room(k) { const n = this.length + k; if (n > this.a.length) { const b = new Float32Array(Math.max(n, this.a.length * 2)); b.set(this.a); this.a = b; } }
  add2(x, y) { let n = this.length; if (n + 2 > this.a.length) this.room(2); const a = this.a; a[n++] = x; a[n++] = y; this.length = n; }
  add3(x, y, z) { let n = this.length; if (n + 3 > this.a.length) this.room(3); const a = this.a; a[n++] = x; a[n++] = y; a[n++] = z; this.length = n; }
  add4(x, y, z, w) { let n = this.length; if (n + 4 > this.a.length) this.room(4); const a = this.a; a[n++] = x; a[n++] = y; a[n++] = z; a[n++] = w; this.length = n; }
  done() { return this.a.slice(0, this.length); } // exactly as long as it is full
  static join(list) { const out = new Float32Array(list.reduce((n, l) => n + l.length, 0)); let n = 0; for (const l of list) { out.set(l.a.subarray(0, l.length), n); n += l.length; } return out; }
}

// Deterministic 0..1 hash of a string or number, for per-building and per-tree jitter that stays put across reloads.
export function hash(s) {
  let h = 2166136261;
  for (const ch of String(s)) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return ((h >>> 0) % 100000) / 100000;
}

// A seeded random generator (mulberry32).
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t ^= t + Math.imul(t ^ (t >>> 7), 61 | t); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

// Even-odd point in polygon over all rings (holes count as outside).
export function inside(rings, x, z) {
  let c = false;
  for (let k = 0; k < rings.length; k++) {
    const r = rings[k], n = r.length; if (!n) continue;
    for (let i = 0, q = r[n - 1]; i < n; i++) { // q: the corner before p
      const p = r[i], zi = p[1], zj = q[1];
      if ((zi > z) !== (zj > z) && x < (q[0] - p[0]) * (z - zi) / (zj - zi) + p[0]) c = !c;
      q = p;
    }
  }
  return c;
}

export const centroid = r => { let x = 0, z = 0; for (const p of r) { x += p[0]; z += p[1]; } return [x / r.length, z / r.length]; };
export const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };

// Uniform grid over bounding boxes: "which footprints are near (x, z)" without scanning them all. No allocation
// per query, so it is safe to call many times a frame (collision, camera, tree scatter).
export class Grid {
  constructor(cell = 16) { this.cell = cell; this.map = new Map(); }
  key(i, j) { return i * 65536 + j; }
  add(item, x0, z0, x1, z1) {
    const c = this.cell;
    for (let i = Math.floor(x0 / c); i <= Math.floor(x1 / c); i++) for (let j = Math.floor(z0 / c); j <= Math.floor(z1 / c); j++) {
      const k = this.key(i, j); let l = this.map.get(k);
      if (!l) this.map.set(k, l = []);
      l.push(item);
    }
  }
  at(x, z) { return this.map.get(this.key(Math.floor(x / this.cell), Math.floor(z / this.cell))) || EMPTY; }
}
const EMPTY = [];

// The mapped roads, cycle paths and footpaths, for "is this spot on one?" (nothing may stand in the middle of them).
// on(x, z, m): the widest one that covers the spot, m metres wider on each side, or null.
export function pathIndex(paths, corners = []) { // corners: the rounded ones at the junctions (junctions.js)
  const g = new Grid(16); for (const c of corners) { const e = c.t + 2.5; g.add({ corner: c, path: { k: c.k, w: c.w, c: c.c1 } }, c.C[0] - e, c.C[1] - e, c.C[0] + e, c.C[1] + e); }
  for (const p of paths) { const q = toPts(p.p); for (let i = 1; i < q.length; i++) { const [a, b] = [q[i - 1], q[i]], r = p.w / 2 + 2; g.add({ a, b, path: p }, Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r); } }
  return { on(x, z, m = 0, kinds = null) { let best = null; for (const s of g.at(x, z)) { const p = s.path; if ((kinds && !kinds.includes(p.k)) || (best && best.w >= p.w)) continue; if (s.corner) { if (onCorner(s.corner, x, z, m)) best = p; continue; } const h = p.w / 2 + m; if (closest(x, z, s.a[0], s.a[1], s.b[0], s.b[1])[2] < h * h) best = p; } return best; } };
}

// Closest point on segment ab to p, as [x, z, distance squared].
export function closest(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, L = dx * dx + dz * dz;
  const t = L ? Math.min(1, Math.max(0, ((px - ax) * dx + (pz - az) * dz) / L)) : 0;
  const x = ax + dx * t, z = az + dz * t;
  return [x, z, (px - x) ** 2 + (pz - z) ** 2];
}

// ---- building passages: roads and paths that run through a building (OSM tunnel=building_passage / covered=yes).
// A passage is a straight corridor { ax, az, bx, bz, hw (half width), clear (headroom above the pad) }.

// Clip segment a->b to a convex polygon (counter-clockwise or clockwise); returns [t0, t1] or null.
export function clipConvex(ax, az, bx, bz, poly) {
  let t0 = 0, t1 = 1;
  const dx = bx - ax, dz = bz - az;
  let s = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], q = poly[(i + 1) % poly.length]; s += p[0] * q[1] - q[0] * p[1]; }
  const sign = s > 0 ? 1 : -1;
  for (let i = 0; i < poly.length; i++) {
    const p = poly[i], q = poly[(i + 1) % poly.length];
    const nx = -(q[1] - p[1]) * sign, nz = (q[0] - p[0]) * sign; // inward normal
    const num = nx * (ax - p[0]) + nz * (az - p[1]), den = nx * dx + nz * dz;
    if (Math.abs(den) < 1e-9) { if (num < 0) return null; continue; }
    const t = -num / den;
    if (den > 0) t0 = Math.max(t0, t); else t1 = Math.min(t1, t);
    if (t0 > t1) return null;
  }
  return [t0, t1];
}

// The parts of segment a->b inside the polygon (even-odd over all rings): a list of [t0, t1].
export function clipToPolygon(rings, ax, az, bx, bz) {
  const ts = [0, 1], dx = bx - ax, dz = bz - az;
  for (const r of rings) for (let i = 0; i < r.length; i++) {
    const p = r[i], q = r[(i + 1) % r.length], ex = q[0] - p[0], ez = q[1] - p[1];
    const den = dx * ez - dz * ex; if (Math.abs(den) < 1e-9) continue;
    const t = ((p[0] - ax) * ez - (p[1] - az) * ex) / den, u = ((p[0] - ax) * dz - (p[1] - az) * dx) / den;
    if (t > 0 && t < 1 && u >= 0 && u <= 1) ts.push(t);
  }
  ts.sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < ts.length - 1; i++) {
    const m = (ts[i] + ts[i + 1]) / 2;
    if (ts[i + 1] - ts[i] > 1e-4 && inside(rings, ax + dx * m, az + dz * m)) {
      if (out.length && Math.abs(out[out.length - 1][1] - ts[i]) < 1e-6) out[out.length - 1][1] = ts[i + 1]; else out.push([ts[i], ts[i + 1]]);
    }
  }
  return out;
}

export function corridorQuad(p, ext = 0.4) {
  const L = Math.hypot(p.bx - p.ax, p.bz - p.az) || 1, ux = (p.bx - p.ax) / L, uz = (p.bz - p.az) / L, nx = -uz * p.hw, nz = ux * p.hw;
  const ax = p.ax - ux * ext, az = p.az - uz * ext, bx = p.bx + ux * ext, bz = p.bz + uz * ext;
  return [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]];
}

// A building whose outline is not what stands on the ground (it rests on columns, or is drawn part by part): the record
// keeps its outline for maps and signs but stops nobody; what does stand there goes in as solids of its own.
export function hollow(rec) { rec.mh = 99; rec.minY = 1e6; }
export const post = (id, x, z, r, y, h) => ({ id, rings: [[[x - r, z - r], [x - r, z + r], [x + r, z + r], [x + r, z - r]]], base: y, top: y + h, h }); // a column

// Is (x, z) inside one of a building's passages? Returns the headroom there, or 0.
export function passageAt(rec, x, z) {
  if (!rec.passages) return 0;
  for (const p of rec.passages) {
    const dx = p.bx - p.ax, dz = p.bz - p.az, L = Math.hypot(dx, dz) || 1, s = ((x - p.ax) * dx + (z - p.az) * dz) / L; // the same shape as corridorQuad: what you see is where you can walk
    if (s > -0.4 && s < L + 0.4 && Math.abs((x - p.ax) * dz - (z - p.az) * dx) / L < p.hw) return p.clear;
  }
  return 0;
}

// Split each wall of a ring into pieces: { a, b, clear } where clear > 0 means "the wall starts this high up here".
export function wallPieces(ring, passages) {
  const out = [];
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length];
    const cuts = [];
    for (const p of passages || []) { const c = clipConvex(a[0], a[1], b[0], b[1], corridorQuad(p)); if (c && c[1] - c[0] > 1e-4) cuts.push([...c, p.clear]); }
    cuts.sort((x, y) => x[0] - y[0]);
    let t = 0;
    const at = s => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
    for (const [c0, c1, clear] of cuts) {
      if (c0 > t) out.push({ a: at(t), b: at(c0), clear: 0 });
      out.push({ a: at(Math.max(t, c0)), b: at(c1), clear });
      t = Math.max(t, c1);
    }
    if (t < 1) out.push({ a: at(t), b: b, clear: 0 });
  }
  return out;
}

// The convex polygon of a clipped by the convex quad q (wound as corridorQuad winds it).
function clipToQuad(a, q) {
  let s = 0; for (let i = 0; i < 4; i++) { const u = q[i], v = q[(i + 1) % 4]; s += u[0] * v[1] - v[0] * u[1]; }
  for (let i = 0; i < 4 && a.length; i++) {
    const u = q[i], v = q[(i + 1) % 4], side = p => ((v[0] - u[0]) * (p[1] - u[1]) - (v[1] - u[1]) * (p[0] - u[0])) * Math.sign(s), out = [];
    for (let k = 0; k < a.length; k++) {
      const m = a[k], n = a[(k + 1) % a.length], dm = side(m), dn = side(n);
      if (dm >= 0) out.push(m);
      if ((dm > 0 && dn < 0) || (dm < 0 && dn > 0)) { const t = dm / (dm - dn); out.push([m[0] + (n[0] - m[0]) * t, m[1] + (n[1] - m[1]) * t]); }
    }
    a = out;
  }
  return a.length > 2 ? a : [];
}

// Inside a building: the walls and the ceiling around its passages, cut to the footprint. The corridors together are one
// open space: its walls are the corridor edges that lie inside the building and in no other corridor, so there is
// always solid building behind them and one face each is enough.
// sides: { a, b } wound so that walls() style "outward" (dz, -dx) faces into the corridor. ceil: convex polygons.
// triangles: the footprint cut into triangles ([[x, z] x 3]).
export function passageInteriors(rings, passages, triangles) {
  const out = [];
  for (const p of passages || []) {
    const q = corridorQuad(p, 0.4), parts = { clear: p.clear, sides: [], ceil: [] };
    const others = passages.filter(o => o !== p).map(o => corridorQuad({ ...o, hw: o.hw - 0.01 }, 0.39));
    for (let k = 0; k < 4; k++) {
      const s = q[k], e = q[(k + 1) % 4], at = t => [s[0] + (e[0] - s[0]) * t, s[1] + (e[1] - s[1]) * t], len = Math.hypot(e[0] - s[0], e[1] - s[1]);
      for (const [t0, t1] of clipToPolygon(rings, s[0], s[1], e[0], e[1])) {
        const cuts = others.map(o => clipConvex(s[0], s[1], e[0], e[1], o)).filter(c => c && c[1] - c[0] > 1e-4).sort((x, y) => x[0] - y[0]);
        let from = t0;
        for (const [c0, c1] of [...cuts, [t1, t1]]) { const to = Math.min(c0, t1); if ((to - from) * len > 0.02) parts.sides.push({ a: at(from), b: at(to) }); from = Math.max(from, c1); }
      }
    }
    for (const t of triangles) { const c = clipToQuad(t, q); if (c.length) parts.ceil.push(c); }
    if (parts.sides.length || parts.ceil.length) out.push(parts);
  }
  return out;
}

// Find the passages through each building from the baked paths (flag `pass`), and set rec.passages.
export function findPassages(buildings, paths, clearFor) {
  const grid = new Grid(32);
  for (const b of buildings) { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of b.rings[0]) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } grid.add(b, x0, z0, x1, z1); }
  for (const p of paths) {
    if (!p.pass) continue;
    const pts = toPts(p.p), hw = Math.max(2.2, p.w / 2 + 1.2);
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], seen = new Set();
      const L = Math.hypot(bx - ax, bz - az), n = Math.max(1, Math.ceil(L / 16));
      for (let k = 0; k <= n; k++) for (const b of grid.at(ax + (bx - ax) * k / n, az + (bz - az) * k / n)) {
        if (seen.has(b) || b.mh) continue; seen.add(b);
        if (!clipToPolygon(b.rings, ax, az, bx, bz).length) continue;
        (b.passages ||= []).push({ ax, az, bx, bz, hw, clear: clearFor(b) });
      }
    }
  }
}

// is a point (with m metres to spare) on the paved part of a rounded corner?
export function onCorner(c, x, z, m = 0) {
  if (Math.hypot(x - c.c[0], z - c.c[1]) < c.R - m) return false; const px = x - c.C[0], pz = z - c.C[1], den = c.u1[0] * c.u2[1] - c.u1[1] * c.u2[0], a = (px * c.u2[1] - pz * c.u2[0]) / den, b = (c.u1[0] * pz - c.u1[1] * px) / den; return a > -0.3 && b > -0.3 && a < c.t + m && b < c.t + m && a + b < c.t + m * 2;
}
