// route.js: the fastest bike route between two points over the mapped roads, cycle paths and footpaths, and gates
// placed along it. Time-trial gates used to sit at hand-picked points, some off the best line or half inside a
// building; now every trial follows the real street network and each gate stands on it, facing along it, with room
// for the whole ring.
import { toPts } from './geom.js';

const COST = { cycle: 0.85, road: 1.0, path: 1.15, hall: 1.6 }; // a bike is fastest on cycle paths; steps are not ridden; hall: indoors, on foot

export function buildRouter(data) {
  const key = (x, z) => `${Math.round(x * 4)},${Math.round(z * 4)}`; // shared OSM nodes have identical coordinates
  const nodes = new Map(), xy = [];
  const id = (x, z) => { const k = key(x, z); let i = nodes.get(k); if (i === undefined) { i = xy.length; nodes.set(k, i); xy.push([x, z]); } return i; };
  const adj = [];
  const link = (a, b, w) => { (adj[a] ||= []).push([b, w]); (adj[b] ||= []).push([a, w]); };
  for (const p of data.paths) {
    const c = COST[p.k]; if (!c) continue;
    const pts = toPts(p.p);
    for (let i = 0; i < pts.length - 1; i++) {
      const a = id(...pts[i]), b = id(...pts[i + 1]);
      link(a, b, Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]) * c);
    }
  }
  // The baked paths are simplified, so a junction in the middle of a way often lost its shared node: link every vertex
  // to any other segment passing within 2.5 m (to both ends of that segment, via the closest point on it).
  const segs = [], cell = 10, grid = new Map(), gk = (x, z) => `${Math.floor(x / cell)},${Math.floor(z / cell)}`;
  for (let a = 0; a < adj.length; a++) for (const [b, w] of adj[a] || []) if (a < b) {
    const s = { a, b, c: w / Math.max(1e-6, Math.hypot(xy[b][0] - xy[a][0], xy[b][1] - xy[a][1])) }; segs.push(s);
    const [x0, z0] = xy[a], [x1, z1] = xy[b], n = Math.ceil(Math.hypot(x1 - x0, z1 - z0) / cell) + 1;
    for (let k = 0; k <= n; k++) { const g = gk(x0 + (x1 - x0) * k / n, z0 + (z1 - z0) * k / n); (grid.get(g) || grid.set(g, new Set()).get(g)).add(s); }
  }
  for (let i = 0; i < xy.length; i++) {
    if (!adj[i]) continue;
    const [x, z] = xy[i], seen = new Set();
    for (let gx = -1; gx <= 1; gx++) for (let gz = -1; gz <= 1; gz++) for (const s of grid.get(`${Math.floor(x / cell) + gx},${Math.floor(z / cell) + gz}`) || []) {
      if (seen.has(s) || s.a === i || s.b === i) continue; seen.add(s);
      const [ax, az] = xy[s.a], [bx, bz] = xy[s.b], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
      const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), px = ax + dx * t, pz = az + dz * t, d = Math.hypot(x - px, z - pz);
      if (d > 2.5) continue;
      const L = Math.sqrt(L2);
      link(i, s.a, d + t * L * s.c); link(i, s.b, d + (1 - t) * L * s.c);
    }
  }
  const nearest = (x, z, ok = null) => {
    if (ok) return xy.map(([a, b], i) => [(a - x) ** 2 + (b - z) ** 2, i]).filter(([d, i]) => d < 3600 && adj[i]).sort((a, b) => a[0] - b[0]).slice(0, 30).find(([, i]) => ok(i))?.[1] ?? -1;
    let best = -1, bd = Infinity; for (let i = 0; i < xy.length; i++) { const d = (xy[i][0] - x) ** 2 + (xy[i][1] - z) ** 2; if (d < bd && adj[i]) { bd = d; best = i; } } return best;
  };

  // Dijkstra with a binary heap. avoid [{ x, z, r }]: blocked spots, streets passing them become
  // very expensive. reach(x0, z0, x1, z1): can one walk straight there? (for the way onto the network)
  function route(from, to, avoid = null, reach = null) {
    const block = (a, b) => { let c = 0; for (const o of avoid || []) { const [ax, az] = xy[a], dx = xy[b][0] - ax, dz = xy[b][1] - az, L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((o.x - ax) * dx + (o.z - az) * dz) / L2)); if (Math.hypot(ax + dx * t - o.x, az + dz * t - o.z) < o.r) c += 400; } return c; };
    const s = reach ? nearest(...from, i => reach(...from, ...xy[i])) : nearest(...from), t = nearest(...to);
    if (s < 0 || t < 0) return reach ? null : [from, to];
    const dist = new Float64Array(xy.length).fill(Infinity), prev = new Int32Array(xy.length).fill(-1), heap = [[0, s]];
    dist[s] = 0;
    const push = e => { heap.push(e); let i = heap.length - 1; while (i) { const p = (i - 1) >> 1; if (heap[p][0] <= heap[i][0]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
    const pop = () => { const top = heap[0], last = heap.pop(); if (heap.length) { heap[0] = last; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && heap[l][0] < heap[m][0]) m = l; if (r < heap.length && heap[r][0] < heap[m][0]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
    while (heap.length) {
      const [d, u] = pop(); if (u === t) break; if (d > dist[u]) continue;
      for (const [v, w0] of adj[u] || []) { if (d + w0 >= dist[v]) continue; const w = w0 + block(u, v); if (d + w < dist[v]) { dist[v] = d + w; prev[v] = u; push([d + w, v]); } }
    }
    if (!isFinite(dist[t])) return [from, to];
    const path = []; for (let u = t; u !== -1; u = prev[u]) path.push(xy[u]);
    return [from, ...path.reverse(), to];
  }

  // Gates along a polyline: about every `every` metres, each where the whole ring is clear (`clear(x, z, dx, dz)`),
  // sliding along the route to find room. Returns points [x, z] and directions [dx, dz] (unit, along the route).
  function gates(line, every, clear) {
    const seg = [], cum = [0];
    for (let i = 0; i < line.length - 1; i++) { const L = Math.hypot(line[i + 1][0] - line[i][0], line[i + 1][1] - line[i][1]); seg.push(L); cum.push(cum[i] + L); }
    const total = cum[cum.length - 1];
    const at = d => {
      let i = 0; while (i < seg.length - 1 && cum[i + 1] < d) i++;
      const f = seg[i] ? (d - cum[i]) / seg[i] : 0, a = line[i], b = line[i + 1] || a;
      const dx = (b[0] - a[0]) / (seg[i] || 1), dz = (b[1] - a[1]) / (seg[i] || 1);
      return { p: [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f], dir: [dx, dz] };
    };
    const n = Math.max(1, Math.round(total / every)), out = [];
    for (let k = 1; k < n; k++) {
      const d0 = total * k / n;
      for (const off of [0, 6, -6, 12, -12, 20, -20, 30, -30]) {
        const d = Math.min(total - 8, Math.max(8, d0 + off)), g = at(d);
        if (clear(...g.p, ...g.dir)) { out.push(g); break; }
      }
    }
    return out;
  }
  // a random walk for the people on campus: from a network point between rMin and rMax from (x, z) to another one
  // 60 to 260 m further on, following the network. Returns a polyline, or null.
  function wander(x, z, rMin, rMax, rnd = Math.random) {
    for (let tries = 0; tries < 40; tries++) {
      const i = Math.floor(rnd() * xy.length); if (!adj[i]) continue;
      const d = Math.hypot(xy[i][0] - x, xy[i][1] - z); if (d < rMin || d > rMax) continue;
      for (let t2 = 0; t2 < 20; t2++) {
        const j = Math.floor(rnd() * xy.length); if (!adj[j]) continue;
        const e = Math.hypot(xy[j][0] - xy[i][0], xy[j][1] - xy[i][1]); if (e < 60 || e > 260) continue;
        const line = route(xy[i], xy[j]);
        if (line.length > 3) return line.slice(1, -1);                       // network points only
      }
    }
    return null;
  }
  return { route, gates, wander };
}

// self-check: a three-node network routes through its middle node and gates land on the line
{
  const r = buildRouter({ paths: [{ k: 'road', p: [0, 0, 100, 0] }, { k: 'road', p: [100, 0, 100, 100] }] });
  const line = r.route([0, 0], [100, 100]);
  console.assert(line.some(([x, z]) => x === 100 && z === 0), 'route.js: route should pass the shared corner');
  const g = r.gates(line, 60, () => true);
  console.assert(g.length >= 2 && g.every(({ p: [x, z] }) => Math.abs(z) < 1e-6 || Math.abs(x - 100) < 1e-6), 'route.js: gates lie on the route');
}
