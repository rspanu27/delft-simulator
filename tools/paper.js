// tools/paper.js: look for walls that are thin as paper, the way a player would meet them. From eye height, every few
// metres along the paths, rays go out in all directions. What the first thing they meet looks like:
//   back:  the back of a face that is only drawn from the front. The player looks straight through it into nothing.
//   paper: a face with another one right behind it (under `thin` metres), looking the other way: a sheet.
//   const A = await import('/tools/paper.js'); A.look()                    all of campus, share k of n: look({ k: 0, n: 4 })
//   A.look({ at: [[x, z], ...], rays: 2000 })                              from these places
let cache = null, cacheAll = null;
const C = 4;
function world(all = false) { // all: glass too. every triangle of the buildings, landmarks and street things, in a grid (instanced things are left out)
  if (all ? cacheAll : cache) return all ? cacheAll : cache;
  const T = window.toolkit, V = T.camera.position.constructor, tris = [], grid = new Map(), a = new V(), b = new V(), c = new V(), e1 = new V(), e2 = new V(), n = new V();
  const skip = new Set([T.people.group, T.trees.group, T.traffic.group, T.animals?.group, T.ground?.group].filter(Boolean));
  T.scene.updateMatrixWorld(true);
  (function walk(o, name) {
    if (skip.has(o) || !o.visible) return; name = o.name || name;
    if (o.isMesh && !o.isInstancedMesh && !o.isSkinnedMesh && (all ? o.geometry.attributes.position.count > 5 : !o.material.transparent) && o.geometry.attributes.normal && !o.geometry.isInstancedBufferGeometry) {
      const g = o.geometry, P = g.attributes.position, I = g.index, m = o.matrixWorld, N = I ? I.count : P.count, at = i => (I ? I.getX(i) : i);
      for (let i = 0; i < N; i += 3) {
        a.fromBufferAttribute(P, at(i)).applyMatrix4(m); b.fromBufferAttribute(P, at(i + 1)).applyMatrix4(m); c.fromBufferAttribute(P, at(i + 2)).applyMatrix4(m);
        if (Math.max(a.y, b.y, c.y) < 0.45) continue; // the ground and what lies on it
        const x0 = Math.min(a.x, b.x, c.x), x1 = Math.max(a.x, b.x, c.x), z0 = Math.min(a.z, b.z, c.z), z1 = Math.max(a.z, b.z, c.z); if (x1 - x0 > 400 || z1 - z0 > 400) continue; // the sky
        e1.subVectors(b, a); e2.subVectors(c, a); n.crossVectors(e1, e2); if (n.length() < 1e-6) continue; n.normalize();
        const t = { p: [a.x, a.y, a.z, e1.x, e1.y, e1.z, e2.x, e2.y, e2.z], n: [n.x, n.y, n.z], name, q: 0, dbl: o.material.side === 2 }; tris.push(t);
        for (let x = Math.floor(x0 / C); x <= Math.floor(x1 / C); x++) for (let z = Math.floor(z0 / C); z <= Math.floor(z1 / C); z++) { const k = x * 100003 + z; let l = grid.get(k); if (!l) grid.set(k, l = []); l.push(t); }
      }
    }
    for (const k of o.children) walk(k, name);
  })(T.scene, '');
  return all ? (cacheAll = { tris, grid }) : (cache = { tris, grid });
}
const hit = (o, d, t) => { // Moller-Trumbore, both sides
  const p = t.p, px = d[1] * p[8] - d[2] * p[7], py = d[2] * p[6] - d[0] * p[8], pz = d[0] * p[7] - d[1] * p[6], det = p[3] * px + p[4] * py + p[5] * pz; if (det < 1e-9 && det > -1e-9) return -1;
  const f = 1 / det, sx = o[0] - p[0], sy = o[1] - p[1], sz = o[2] - p[2], u = f * (sx * px + sy * py + sz * pz); if (u < -1e-5 || u > 1.00001) return -1;
  const qx = sy * p[5] - sz * p[4], qy = sz * p[3] - sx * p[5], qz = sx * p[4] - sy * p[3], v = f * (d[0] * qx + d[1] * qy + d[2] * qz); if (v < -1e-5 || u + v > 1.00001) return -1;
  return f * (p[6] * qx + p[7] * qy + p[8] * qz);
};
let Q = 0;
function cast(grid, o, d, reach) { // all hits, near to far, cell by cell (stops one cell after the first)
  Q++; const h = Math.hypot(d[0], d[2]) || 1e-9, out = []; let x = Math.floor(o[0] / C), z = Math.floor(o[2] / C), s = 0, first = Infinity;
  const sx = Math.sign(d[0]) || 1, sz = Math.sign(d[2]) || 1, dx = Math.abs(C / (d[0] || 1e-9)), dz = Math.abs(C / (d[2] || 1e-9)); let tx = ((x + (sx > 0)) * C - o[0]) / (d[0] || 1e-9 * sx), tz = ((z + (sz > 0)) * C - o[2]) / (d[2] || 1e-9 * sz); void h;
  while (s < reach && s < first + 1.5) {
    for (const t of grid.get(x * 100003 + z) || []) { if (t.q === Q) continue; t.q = Q; const k = hit(o, d, t); if (k > 0.001 && k < reach) { out.push([k, t]); if (k < first) first = k; } }
    if (tx < tz) { s = tx; tx += dx; x += sx; } else { s = tz; tz += dz; z += sz; }
  }
  return out.sort((a, b) => a[0] - b[0]);
}
export function look({ k = 0, n = 1, at = null, step = 9, rays = 500, thin = 0.05, reach = 60, eye = 1.65 } = {}) {
  const T = window.toolkit, { grid, tris } = world(), t0 = performance.now(), from = [], seen = new Set(), out = new Map(), count = { back: 0, paper: 0 };
  if (at) from.push(...at); else for (const p of T.data.paths) { const q = p.p; for (let i = 2; i < q.length; i += 2) { const L = Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]); for (let s = 0; s < L; s += step) { const x = q[i - 2] + (q[i] - q[i - 2]) * s / L, z = q[i - 1] + (q[i + 1] - q[i - 1]) * s / L, c = Math.round(x / step) * 10007 + Math.round(z / step); if (seen.has(c) || !T.edge.inside(x, z) || !T.isFree(x, z)) continue; seen.add(c); from.push([x, z]); } } }
  const rings = new Map(); for (const b of T.data.buildings) if (!b.mh) { const q = b.rings[0]; for (let i = 0; i < q.length; i += 2) for (const [u, v] of [[-1, -1], [0, 0], [1, 1], [-1, 1], [1, -1]]) { const c = `${Math.floor(q[i] / 64) + u},${Math.floor(q[i + 1] / 64) + v}`; if (!rings.has(c)) rings.set(c, new Set()); rings.get(c).add(q); } }
  const within = (q, x, z) => { let r = false; for (let i = 0, j = q.length - 2; i < q.length; j = i, i += 2) if ((q[i + 1] > z) !== (q[j + 1] > z) && x < (q[j] - q[i]) * (z - q[i + 1]) / (q[j + 1] - q[i + 1]) + q[i]) r = !r; return r; };
  const indoors = (x, z) => [...(rings.get(`${Math.floor(x / 64)},${Math.floor(z / 64)}`) || [])].some(q => within(q, x, z));
  let places = 0, cut = 0;
  for (let i = k; i < from.length; i += n) {
    if (performance.now() - t0 > 40000) { cut = from.length - i; break; }
    const [x, z] = from[i], o = [x, T.heightAt(x, z) + eye, z]; places++; let own = at ? 1 : 0; // indoors only counts in a passage: something overhead, open to the sides
    if (!own) { const u = cast(grid, o, [0.001, 1, 0.001], 60)[0]; if (u && u[1].n[1] > 0.1) continue; } // under a roof seen from inside: not a place to stand
    if (!own && indoors(x, z)) { let open = 0; for (let j = 0; j < 12; j++) { const H = cast(grid, o, [Math.cos(j * 0.5236), 0, Math.sin(j * 0.5236)], 12), f = H[0]; if (f && f[1].n[0] * Math.cos(j * 0.5236) + f[1].n[2] * Math.sin(j * 0.5236) > 0) open = -99; } if (open < 0) continue; }
    if (!own && [0, 1, 2, 3, 4, 5, 6, 7].some(j => cast(grid, o, [Math.cos(j * 0.785), 0, Math.sin(j * 0.785)], 0.7).length)) continue; // nobody stands that close
    for (let r = 0; r < rays; r++) { // evenly over the sphere, from a little below the horizon up
      const y = -0.12 + 1.05 * (r + 0.5) / rays, w = Math.sqrt(Math.max(0, 1 - y * y)), a = r * 2.399963, d = [Math.cos(a) * w, y, Math.sin(a) * w], H = cast(grid, o, d, reach); if (!H.length) continue;
      const [s, t] = H[0], f = t.n[0] * d[0] + t.n[1] * d[1] + t.n[2] * d[2]; let kind = null;
      if (t.dbl) continue; if (f > 0.02) { if (!H.some(([u, v]) => u - s < 0.02 && v.n[0] * d[0] + v.n[1] * d[1] + v.n[2] * d[2] < 0)) kind = 'back'; }
      else if (f < -0.15) { const b = H.find(([u, v]) => u > s && v.n[0] * d[0] + v.n[1] * d[1] + v.n[2] * d[2] > 0); if (b && (b[0] - s) * -f < thin && Math.min(Math.hypot(t.p[3], t.p[4], t.p[5]), Math.hypot(t.p[6], t.p[7], t.p[8]), Math.hypot(t.p[6] - t.p[3], t.p[7] - t.p[4], t.p[8] - t.p[5])) > 0.45 && !H.some(([u, v]) => u > s && u < b[0] + 0.05 && v !== b[1] && v.n[0] * d[0] + v.n[1] * d[1] + v.n[2] * d[2] < 0)) kind = 'paper'; }
      if (!kind) continue; count[kind]++;
      const hx = o[0] + d[0] * s, hy = o[1] + d[1] * s, hz = o[2] + d[2] * s, key = `${kind}|${t.name}|${Math.round(hx / 8)}|${Math.round(hz / 8)}`, e = out.get(key) || { kind, mesh: t.name.replace('landmark:', ''), n: 0, hit: [hx, hy, hz].map(v => +v.toFixed(1)), eye: [x, z].map(v => +v.toFixed(1)), nrm: t.n.map(v => +v.toFixed(1)) }; e.n++; out.set(key, e);
    }
  }
  return { tris: tris.length, places, cut, ms: Math.round(performance.now() - t0), count, list: [...out.values()].sort((a, b) => b.n - a.n) };
}

// walls that stand across a road or path, or stick into it: rays run along every way at knee, eye and lorry height.
// What they meet is listed; `free` says that the player can walk through it (nothing there collides).
export function across({ k = 0, n = 1, kinds = ['road', 'cycle', 'path', 'steps'] } = {}) {
  const T = window.toolkit, { grid } = world(), out = new Map(), t0 = performance.now(); let ways = 0;
  for (let w = k; w < T.data.paths.length; w += n) {
    const p = T.data.paths[w]; if (!kinds.includes(p.k)) continue; ways++;
    for (let i = 2; i < p.p.length; i += 2) {
      const ax = p.p[i - 2], az = p.p[i - 1], L = Math.hypot(p.p[i] - ax, p.p[i + 1] - az); if (L < 0.5) continue; const ux = (p.p[i] - ax) / L, uz = (p.p[i + 1] - az) / L;
      for (const o of [0, 0.35, -0.35]) for (const h of [0.6, 1.6, 2.4]) for (const g of [1, -1]) {
        const sx = (g > 0 ? ax : p.p[i]) - uz * o * p.w, sz = (g > 0 ? az : p.p[i + 1]) + ux * o * p.w; if (!T.edge.inside(sx, sz)) continue;
        const y = T.heightAt(sx, sz) + h, H = cast(grid, [sx, y, sz], [ux * g, 1e-6, uz * g], L); if (!H.length) continue;
        const [s, t] = H[0], x = sx + ux * g * s, z = sz + uz * g * s; if (Math.abs(T.heightAt(x, z) - T.heightAt(sx, sz)) > 0.5) continue;
        const key = `${t.name}|${Math.round(x / 3)}|${Math.round(z / 3)}`, e = out.get(key) || { mesh: t.name.replace('landmark:', ''), n: 0, at: [+x.toFixed(1), +z.toFixed(1)], way: p.k, id: p.id, h: new Set(), free: T.isFree(x + ux * 0.4, z + uz * 0.4) && T.isFree(x - ux * 0.4, z - uz * 0.4) }; e.n++; e.h.add(h); out.set(key, e);
      }
    }
  }
  return { ways, ms: Math.round(performance.now() - t0), list: [...out.values()].map(e => ({ ...e, h: [...e.h].join() })).sort((a, b) => b.n - a.n) };
}

// invisible walls: along the outline of everything that stops the player, is there something to see where they are stopped?
// Each metre of outline is looked at from just outside, at knee, hip and head height. Gives the stretches with nothing there.
export function ghosts({ k = 0, n = 1, reach = 1.5 } = {}) {
  const T = window.toolkit, { grid } = world(true), t0 = performance.now(), recs = [...new Set([...T.landmarks.solids, ...Object.values(T.landmarks.byKey).map(l => l.rec), ...T.buildings.records])], out = []; let tried = 0;
  for (let r = k; r < recs.length; r += n) { const b = recs[r]; if (b.walkable || b.mh || (b.minY ?? b.base) > T.heightAt(b.rings[0]?.[0][0] ?? 0, b.rings[0]?.[0][1] ?? 0) + 1.9 || !b.rings.length) continue; let run = null; const flush = () => { if (run && run.n >= 2) out.push(run); run = null; };
    for (const ring of b.rings) { let A = 0; ring.forEach((p, i) => { const q = ring[(i + 1) % ring.length]; A += p[0] * q[1] - q[0] * p[1]; }); const sg = A > 0 ? 1 : -1;
      for (let i = 0; i < ring.length; i++) { const a = ring[i], c = ring[(i + 1) % ring.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.4) continue; const ux = (c[0] - a[0]) / L, uz = (c[1] - a[1]) / L, nx = uz * sg, nz = -ux * sg;
        for (let s = Math.min(0.5, L / 2); s < L; s += 1) { const x = a[0] + ux * s, z = a[1] + uz * s, px = x + nx * 0.45, pz = z + nz * 0.45; if (!T.edge.inside(px, pz) || !T.isFree(px, pz) || T.isFree(x - nx * 0.25, z - nz * 0.25)) { flush(); continue; } tried++;
          const y = T.heightAt(px, pz); let seen = false; for (const h of [0.35, 0.7, 1.1, 1.6]) for (const o of [0, 0.35, -0.35]) if (!seen && y + h < b.top + 0.05 && cast(grid, [px + ux * o, y + h, pz + uz * o], [-nx, 1e-6, -nz], reach).length) seen = true;
          if (seen) { flush(); continue; } if (!run) { const H = cast(grid, [px, y + 1.1, pz], [-nx, 1e-6, -nz], 12); run = { id: b.id, n: 0, gap: H.length ? +(H[0][0] - 0.45).toFixed(1) : 99, from: [+x.toFixed(1), +z.toFixed(1)] }; } run.n++; run.to = [+x.toFixed(1), +z.toFixed(1)]; } flush(); } } }
  return { tried, ms: Math.round(performance.now() - t0), list: out.sort((a, b) => b.n - a.n) };
}

// walls you can walk through: neighbouring places that are both free, with something to see in between at hip height
export function through({ box = null, step = 0.8, h = [0.6, 1.2], min = 2 } = {}) {
  const T = window.toolkit, { grid } = world(true), t0 = performance.now(), out = new Map(), [x0, z0, x1, z1] = box || [-420, -760, 340, 480];
  const ok = (x, z) => T.edge.inside(x, z) && T.isFree(x, z) && [[0.28, 0], [-0.28, 0], [0, 0.28], [0, -0.28]].every(([a, b]) => T.isFree(x + a, z + b)) && !T.crowd.hit(x, z, 0.28);
  for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) for (const [dx, dz] of [[1, 0], [0, 1]]) {
    const y = T.heightAt(x, z), H = h.map(v => cast(grid, [x, y + v, z], [dx + 1e-7, 1e-7, dz + 1e-7], step)[0]).filter(Boolean); if (H.length < h.length || !ok(x, z) || !ok(x + dx * step, z + dz * step)) continue;
    if (T.landmarks.surfaces?.some(f => { const v = f(x, z); return v !== null && v > y + 0.5; }) || [0.25, 0.5, 0.75].some(f => !ok(x + dx * step * f, z + dz * step * f))) continue;
    const name = H[0][1].name.replace('landmark:', ''), key = `${name}|${Math.round(x / 6)}|${Math.round(z / 6)}`, e = out.get(key) || { mesh: name, n: 0, deep: 0, at: [+(x + dx * H[0][0]).toFixed(1), +(z + dz * H[0][0]).toFixed(1)] }; e.n++; { const d = [0, 0]; for (const s of [0, 1]) while (d[s] < 6 && ok(x + dx * (H[0][0] + (s ? -1 : 1) * d[s]), z + dz * (H[0][0] + (s ? -1 : 1) * d[s]))) d[s] += 0.2; e.deep = Math.max(e.deep, +Math.min(...d).toFixed(1)); } out.set(key, e); // deep: how far you get on both sides of it
  }
  return { ms: Math.round(performance.now() - t0), list: [...out.values()].filter(e => e.n >= min).sort((a, b) => b.n - a.n) };
}
