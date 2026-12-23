// edge.js: the edge of the walkable campus (the line itself: edgeline.js) and what stands on it. Most of it is water,
// which stops people anyway. Where the line crosses land it looks at what is there and closes it the way it would be
// closed in Delft: barrier arms on a bridge, red-and-white road barriers across a street, a steel gate over a path, a
// hedge with trees through green, a green mesh fence between buildings. The trams still run through.
// inside() answers for everybody (you, students, routes, travel); keep() holds a body back from the line.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EDGE } from './edgeline.js';
import { inside as within, closest } from './geom.js';
import { solidMaterial, paint, prep, palette } from './look.js';
import { Wire } from './mesh.js';

export function createEdge(poly = EDGE) {
  const C = 4, x0 = Math.min(...poly.map(p => p[0])) - C, z0 = Math.min(...poly.map(p => p[1])) - C, W = Math.ceil((Math.max(...poly.map(p => p[0])) - x0) / C) + 1, D = Math.ceil((Math.max(...poly.map(p => p[1])) - z0) / C) + 1;
  const cell = new Uint8Array(W * D), near = new Map(); // 0 outside, 1 inside, 2 the line passes: ask exactly
  poly.forEach((a, i) => { // which stretches of the line pass near each cell
    const b = poly[(i + 1) % poly.length], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 2);
    for (let k = 0; k <= n; k++) { const cx = Math.floor((a[0] + (b[0] - a[0]) * k / n - x0) / C), cz = Math.floor((a[1] + (b[1] - a[1]) * k / n - z0) / C);
      for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) { const x = cx + dx, z = cz + dz; if (x < 0 || z < 0 || x >= W || z >= D) continue; const c = z * W + x; cell[c] = 2; if (!near.has(c)) near.set(c, new Set()); near.get(c).add(i); } }
  });
  for (let z = 0; z < D; z++) { // row by row: campus lies between the first and second place where the row crosses the line, the third and fourth, and so on
    const q = z0 + (z + 0.5) * C, cuts = []; poly.forEach(([ax, az], i) => { const [bx, bz] = poly[(i + 1) % poly.length]; if ((az > q) !== (bz > q)) cuts.push((bx - ax) * (q - az) / (bz - az) + ax); }); cuts.sort((a, b) => a - b);
    for (let x = 0, k = 0; x < W; x++) { while (k < cuts.length && cuts[k] <= x0 + (x + 0.5) * C) k++; if (!cell[z * W + x]) cell[z * W + x] = k & 1; }
  }
  const at = (x, z) => { const i = Math.floor((x - x0) / C), j = Math.floor((z - z0) / C); return i < 0 || j < 0 || i >= W || j >= D ? 0 : cell[j * W + i]; };
  const inside = (x, z) => { const c = at(x, z); return c === 2 ? within([poly], x, z) : c === 1; };
  const line = (x, z, list) => { let best = null; for (const i of list) { const c = closest(x, z, ...poly[i], ...poly[(i + 1) % poly.length]); if (!best || c[2] < best[2]) best = c; } return best; };
  // hold a body of radius r on the campus side; true when it was pushed
  function keep(pos, r) {
    const c = at(pos.x, pos.z); if (c === 1) return false;
    if (c === 2 && line(pos.x, pos.z, poly.keys())[2] < 1e-6) for (let k = 0; k < 16; k++) { // exactly on the line: step to the campus side first
      const x = pos.x + Math.cos(k * Math.PI / 8) * 0.05, z = pos.z + Math.sin(k * Math.PI / 8) * 0.05; if (inside(x, z)) { pos.x = x; pos.z = z; break; }
    }
    const q = line(pos.x, pos.z, c === 2 ? near.get(Math.floor((pos.z - z0) / C) * W + Math.floor((pos.x - x0) / C)) : poly.keys()), d = Math.sqrt(q[2]), into = inside(pos.x, pos.z);
    if (into && d >= r) return false; const s = (into ? 1 : -1) / (d || 1); pos.x = q[0] + (pos.x - q[0]) * s * r; pos.z = q[1] + (pos.z - q[1]) * s * r; return true;
  }
  // the nearest place at least m metres inside
  function nearest(x, z, m = 6) { const p = { x, z }; for (let k = 0; k < 6 && keep(p, m); k++); return [p.x, p.z]; }
  return { poly, inside, keep, nearest };
}

// what stands along the line. roads: pathIndex() (geom.js). Returns the meshes, solids for crowd.js, and trees to plant
export function planEdge({ edge, ground, isFree, roads, trackDist }) {
  const runs = [], P = edge.poly, S = 0.5;
  for (let i = 0; i < P.length; i++) {
    const a = P[i], b = P[(i + 1) % P.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / S), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    for (let k = 0; k < n; k++) {
      const t = (k + 0.5) * L / n, x = a[0] + ux * t, z = a[1] + uz * t, road = roads.on(x, z, 0.35);
      const kind = road ? (trackDist(x, z) < 1.9 ? 'tram' : 'gate') : trackDist(x, z) < 1.9 ? 'tram' : ground.water(x, z) ? 'water' : !isFree(x, z) ? 'wall' : ground.grass(x, z) || (!ground.blocked(x, z) && [[9, 0], [-9, 0], [0, 9], [0, -9]].every(([p, q]) => isFree(x + p, z + q))) ? 'hedge' : 'fence', key = kind === 'gate' ? `g${road.k === 'road' ? 'r' : 'p'}` : kind;
      const last = runs[runs.length - 1]; if (last && last.key === key && last.i === i) { last.t1 = t + L / n / 2; if (road && road.w > (last.road?.w || 0)) last.road = road; } else runs.push({ key, kind, i, a, ux, uz, t0: t - L / n / 2, t1: t + L / n / 2, road });
    }
  }
  const trees = [];
  for (const r of runs) if (r.kind === 'hedge' && r.t1 - r.t0 > 6) for (let t = r.t0 + 2.5; t < r.t1 - 1; t += 5.5 + ((t * 7.3) % 3)) { const o = 2.6 + ((t * 3.7) % 2.5), x = r.a[0] + r.ux * t + r.uz * o, z = r.a[1] + r.uz * t - r.ux * o; if (!edge.inside(x, z) && isFree(x, z) && !ground.water(x, z) && !roads.on(x, z, 1)) trees.push(x, z); }
  return { runs, trees };
}

export function buildEdge({ edge, runs, heightAt, crowd, ground }) {
  const S = [], H = [], wire = new Wire(), group = new THREE.Group(), RED = '#c8302a', WHITE = '#f1efe9', STEEL = '#8b9095';
  const put = (L, g, c, glow = 0) => L.push(paint(prep(g), c, glow));
  let gates = 0; const booms = [];
  for (const r of runs) {
    const L = r.t1 - r.t0, yaw = Math.atan2(-r.uz, r.ux), pt = (t, o = 0) => [r.a[0] + r.ux * t - r.uz * o, r.a[1] + r.uz * t + r.ux * o]; // o > 0: the campus side (the line runs clockwise)
    if (r.kind === 'water' || r.kind === 'wall' || r.kind === 'tram' || L < 0.3) continue;
    const box = (t, o, y, sx, sy, sz, c, glow) => { const [x, z] = pt(t, o); put(S, new THREE.BoxGeometry(sx, sy, sz).rotateY(yaw).translate(x, heightAt(x, z) + y, z), c, glow); };
    const disc = (t, o, y, rad, c, d = 0.03) => { const [x, z] = pt(t, o); put(S, new THREE.CylinderGeometry(rad, rad, d, 28).rotateX(Math.PI / 2).rotateY(yaw).translate(x, heightAt(x, z) + y, z), c); };
    const stripes = (t0, t1, o, y, h, d) => { const n = Math.max(2, Math.round((t1 - t0) / 0.42)); for (let k = 0; k < n; k++) box(t0 + (t1 - t0) * (k + 0.5) / n, o, y, (t1 - t0) / n + 0.002, h, d, k % 2 ? WHITE : RED); };
    const closed = (t, o) => { box(t, o - 0.05, 1.3, 0.06, 2.6, 0.06, STEEL); for (const s of [1, -1]) { disc(t, o + s * 0.012, 2.3, 0.33, RED); disc(t, o + s * 0.022, 2.3, 0.25, WHITE); } }; // the round sign: closed to everybody
    if (r.kind === 'gate') {
      gates++; const m = (r.t0 + r.t1) / 2, w = L;
      if (r.key === 'gr') { // a road: two barrier arms that lift for cars and buses (traffic.js), never for people
        const arms = [], y0 = heightAt(...pt(m));
        for (const [t, s] of [[r.t0 + 0.25, 1], [r.t1 - 0.25, -1]]) { box(t, 0.5, 0.62, 0.42, 1.24, 0.42, '#d9d8d2'); box(t, 0.5, 1.27, 0.46, 0.08, 0.46, '#55595d'); box(t, 0.5, 2.0, 0.07, 1.5, 0.07, STEEL); for (const d of [-0.16, 0.16]) disc(t + d, 0.56, 2.6, 0.1, '#ff3b2f', 0.12); box(t, 0.5, 2.6, 0.62, 0.34, 0.08, '#24272a');
          const A = [], len = w / 2 - 0.35, n = Math.max(3, Math.round(len / 0.42)), add = (g, c) => A.push(paint(prep(g), c)); for (let k = 0; k < n; k++) add(new THREE.BoxGeometry(len / n + 0.002, 0.13, 0.07).translate((k + 0.5) * len / n, 0, 0), k % 2 ? WHITE : RED); for (let q = 0.7; q < len - 0.3; q += 0.7) add(new THREE.BoxGeometry(0.025, 0.72, 0.025).translate(q, -0.4, 0), WHITE); add(new THREE.BoxGeometry(0.5, 0.24, 0.16).translate(-0.3, 0, 0), '#55595d');
          const arm = new THREE.Mesh(mergeGeometries(A), solidMaterial()), hold = new THREE.Group(), [x, z] = pt(t, 0.5); hold.position.set(x, y0 + 1.02, z); hold.rotation.y = yaw + (s < 0 ? Math.PI : 0); hold.add(arm); arms.push(arm); group.add(hold); }
        const [gx, gz] = pt(m), g = { x: gx, z: gz, w, a: 0, set: v => { const e = v * v * (3 - 2 * v); for (const q of arms) q.rotation.z = e * 1.4; } }; booms.push(g); [r.t0 + 0.7].forEach(t => closed(t, 0.9)); // the round sign stands beside the lane
      } else { // a path: a steel field gate
        for (const t of [r.t0 + 0.05, r.t1 - 0.05]) box(t, 0.4, 0.62, 0.1, 1.24, 0.1, STEEL); for (const y of [0.25, 0.5, 0.75, 1.0, 1.14]) box(m, 0.4, y, w - 0.1, 0.04, 0.04, STEEL); stripes(m - 0.6, m + 0.6, 0.44, 0.87, 0.2, 0.02); if (w > 1.6) closed(r.t1 - 0.05, 0.4);
      }
    } else if (r.kind === 'hedge') { // a clipped hedge: overlapping rounded blocks, a little uneven
      const n = Math.max(1, Math.round(L / 1.1)); for (let k = 0; k < n; k++) { const t = r.t0 + L * (k + 0.5) / n, q = Math.sin(t * 12.9) * 43758.5, h = 1.65 + 0.22 * (q - Math.floor(q)), [x, z] = pt(t, 0.1), g = new THREE.BoxGeometry(L / n + 0.28, h, 1.15, 3, 3, 3), p = g.attributes.position, v = new THREE.Vector3();
        for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const e = Math.max(0, Math.abs(v.z) / 0.575 - 0.4), u = Math.max(0, v.y / (h / 2) - 0.5), m = Math.sin(v.x * 9 + t * 3 + v.y * 7) * 0.05 + Math.sin(v.z * 11 - t * 5 + v.y * 5) * 0.05; v.z *= 1 - 0.16 * u * u; v.y -= e * u * 0.22; v.z += m * Math.sign(v.z); v.y += v.y > 0 ? m : 0; p.setXYZ(i, v.x, v.y, v.z); }
        g.computeVertexNormals(); g.rotateY(yaw).translate(x, heightAt(x, z) + h / 2 - 0.06, z); const f = g.toNonIndexed(); f.deleteAttribute('uv'); const c = new THREE.Color(['#4f7d36', '#5a8a3c', '#487432'][k % 3]), a = new Float32Array(f.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) a.set([c.r, c.g, c.b], i); f.setAttribute('color', new THREE.BufferAttribute(a, 3)); f.setAttribute('aTint', new THREE.BufferAttribute(new Float32Array(a.length / 3).fill(1), 1)); H.push(f); }
    } else { // green mesh panels
      const n = Math.max(1, Math.round(L / 2.5)), A = pt(r.t0), B = pt(r.t1), y = heightAt(...A); wire.wall(A, B, y + 0.06, y + 1.85, '#2f5140', 0.075, 0.006); for (let k = 0; k <= n; k++) box(r.t0 + L * k / n, 0, 0.98, 0.06, 1.96, 0.05, '#2f5140'); for (const h of [0.08, 1.85]) box((r.t0 + r.t1) / 2, 0, h, L, 0.03, 0.03, '#2f5140');
    }
    const o = r.kind === 'gate' ? 0.45 : 0.1, a = pt(r.t0, o), b = pt(r.t1, o); crowd.solid({ ax: a[0], az: a[1], bx: b[0], bz: b[1], r: r.kind === 'hedge' ? 0.55 : r.kind === 'gate' ? 0.16 : 0.08, h: r.kind === 'gate' ? 1.4 : 2.2, edge: true });
  }
  void ground; if (S.length) group.add(new THREE.Mesh(mergeGeometries(S), solidMaterial()));
  if (H.length) group.add(new THREE.Mesh(mergeGeometries(H), solidMaterial({ tintAttr: true, glow: false, leaf: true })));
  if (wire.P.length) group.add(wire.build()); void palette;
  return { group, booms, stats: { gates, runs: runs.length } };
}
