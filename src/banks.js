// banks.js: the edges of every canal and pond. The terrain is cut away over water (ground.js) and the water surface
// lies WATER_Y below it, so without this the ground would end in a paper-thin edge over a gap. Along every water edge:
//   hard banks (paving, paths, roads beside the water): a concrete quay wall from the ground down into the water,
//     with a light coping on top (like the Echo pond and the Mekelweg canal);
//   soft banks (lawns): a short earth slope down to the water, and reed clumps in patches just off the bank.
// Which side is land is decided by sampling the water mask on both sides of each piece of edge, so pieces between two
// bodies of water, and the water under bridges and paths, get nothing.
import * as THREE from 'three';
import { toPts } from './geom.js';
import { solidMaterial } from './look.js';
import { std, merge } from './landmarks/kit.js';
import { WATER_Y } from './water.js';

const STEP = 3;                 // edge pieces at most this long (metres)
const WALL = '#a7a59e', COPING = '#cfccc4', EARTH = '#4d4a38', GRASSY = '#5c7a37';

export function buildBanks({ data, ground, heightAt, isFree = () => true, reeds = 1 }) {
  const W = ground.water, hard = [], soft = [], reed = new Map(); let clumps = 0;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // every water edge as segments: polygon rings, and both sides of each waterway line
  const chains = [];
  for (const a of data.areas) if (a.k === 'water') for (const r of a.rings) { const p = toPts(r); chains.push([...p, p[0]]); }
  for (const w of data.waterways || []) {
    const p = toPts(w.p); if (p.length < 2) continue;
    for (const s of [-1, 1]) chains.push(p.map((q, i) => {
      const a = p[Math.max(0, i - 1)], b = p[Math.min(p.length - 1, i + 1)], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      return [q[0] - (b[1] - a[1]) / L * w.w / 2 * s, q[1] + (b[0] - a[0]) / L * w.w / 2 * s];
    }));
  }

  for (const c of chains) for (let i = 1; i < c.length; i++) {
    const [ax, az] = c[i - 1], [bx, bz] = c[i], L = Math.hypot(bx - ax, bz - az);
    if (L < 0.05) continue;
    const n = Math.ceil(L / STEP), tx = (bx - ax) / L, tz = (bz - az) / L;
    for (let k = 0; k < n; k++) {
      const s0 = L * k / n, s1 = L * (k + 1) / n, sm = (s0 + s1) / 2;
      const mx = ax + tx * sm, mz = az + tz * sm;
      // land side: the normal that points away from the water
      let nx = -tz, nz = tx;
      const wa = W(mx + nx * 1.0, mz + nz * 1.0), wb = W(mx - nx * 1.0, mz - nz * 1.0);
      if (wa === wb) continue;                       // water on both sides (joins, bridges) or none: no bank
      if (wa) { nx = -nx; nz = -nz; }
      const p0 = [ax + tx * s0, az + tz * s0], p1 = [ax + tx * s1, az + tz * s1];
      const y = heightAt(mx, mz);
      const lx = mx + nx * 1.6, lz = mz + nz * 1.6;
      // paved, or a building standing at the water's edge: a quay wall
      if ((ground.blocked(lx, lz) && !ground.grass(lx, lz)) || !isFree(mx + nx * 1.0, mz + nz * 1.0)) hard.push(quay(p0, p1, nx, nz, y));
      else {
        soft.push(slope(p0, p1, nx, nz, y));
        // reeds in patches: a slow wave along the bank decides where they grow
        const patch = Math.sin(mx * 0.11 + mz * 0.07) + Math.sin(mx * 0.031 - mz * 0.047) * 0.8;
        if (patch > 0.35) for (let t = s0; t < s1; t += 1.3 / reeds) {
          if (rnd() < 0.35) continue;
          const o = 0.35 + rnd() * 0.6, x = ax + tx * t - nx * o, z = az + tz * t - nz * o;
          if (W(x, z)) { const cell = `${Math.floor(x / 150)},${Math.floor(z / 150)}`; if (!reed.has(cell)) reed.set(cell, []); reed.get(cell).push(clump(x, z, 1.4 + rnd() * 0.8)); clumps++; }
        }
      }
    }
  }

  // the walls and slopes are one mesh each; the reeds (most of the triangles) one per 150 m cell, drawn when near
  const group = new THREE.Group(), mat = solidMaterial({ glow: false }), reedMat = solidMaterial({ glow: false, side: THREE.DoubleSide });
  if (hard.length) group.add(new THREE.Mesh(merge(hard), mat));
  if (soft.length) group.add(new THREE.Mesh(merge(soft), mat));
  const beds = [...reed.values()].map(c => new THREE.Mesh(merge(c), reedMat));
  for (const m of beds) { m.geometry.computeBoundingSphere(); group.add(m); }
  group.userData.update = cam => { for (const m of beds) { const s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(cam) - s.radius < 260; } };
  group.traverse(o => { if (o.isMesh) o.layers.set(1); });   // receive the sun shadow, never cast it
  group.userData.stats = { hard: hard.length, soft: soft.length, reeds: clumps };
  return group;

  // a quay: a vertical wall face over the water from the ground down past the water line, and a light coping on top
  // (two flat faces: the water side of the wall and the top of the coping; nothing else is ever seen)
  function quay(p0, p1, nx, nz, y) {
    const top = y + 0.035, bot = WATER_Y - 0.4, o = 0.25, e = 0.03;   // o: the face stands this far out over the water
    const ex = (p1[0] - p0[0]), ez = (p1[1] - p0[1]), L = Math.hypot(ex, ez), ux = ex / L * e, uz = ez / L * e;
    const A = [p0[0] - ux - nx * o, p0[1] - uz - nz * o], B = [p1[0] + ux - nx * o, p1[1] + uz - nz * o];
    const C = [p0[0] - ux + nx * 0.3, p0[1] - uz + nz * 0.3], D = [p1[0] + ux + nx * 0.3, p1[1] + uz + nz * 0.3];
    return [quad([A[0], top, A[1]], [B[0], top, B[1]], [B[0], bot, B[1]], [A[0], bot, A[1]], [-nx, 0, -nz], WALL),
      quad([A[0], top, A[1]], [B[0], top, B[1]], [D[0], top, D[1]], [C[0], top, C[1]], [0, 1, 0], COPING)];
  }
  // a quad facing along n, wound to match it
  function quad(a, b, c, d, n, hex) {
    const g = new THREE.BufferGeometry();
    let P = [...a, ...b, ...c, ...a, ...c, ...d];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    if ((uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0) P = [...a, ...c, ...b, ...a, ...d, ...c];
    g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill(n).flat(), 3));
    return std(g, hex);
  }
  // a soft bank: earth sloping from the edge of the ground down under the water surface
  function slope(p0, p1, nx, nz, y) {
    const a = [p0[0] + nx * 0.25, y - 0.015, p0[1] + nz * 0.25], b = [p1[0] + nx * 0.25, y - 0.015, p1[1] + nz * 0.25];
    const c = [p1[0] - nx * 0.75, WATER_Y - 0.25, p1[1] - nz * 0.75], d = [p0[0] - nx * 0.75, WATER_Y - 0.25, p0[1] - nz * 0.75];
    const e = [p1[0] + nx * 0.95, y - 0.02, p1[1] + nz * 0.95], f = [p0[0] + nx * 0.95, y - 0.02, p0[1] + nz * 0.95]; // a lip under the lawn: its painted edge is a little ragged
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...d, ...c, ...a, ...c, ...b, ...f, ...a, ...b, ...f, ...b, ...e], 3));
    g.computeVertexNormals();
    if (g.attributes.normal.getY(0) < 0) { // face up, whichever way the edge ran
      g.setAttribute('position', new THREE.Float32BufferAttribute([...a, ...c, ...d, ...a, ...b, ...c, ...f, ...b, ...a, ...f, ...e, ...b], 3));
      g.computeVertexNormals();
    }
    const out = std(g, EARTH), col = out.attributes.color, pos = out.attributes.position, top = new THREE.Color(GRASSY), mud = new THREE.Color(EARTH);
    for (let i = 0; i < col.count; i++) { const c = pos.getY(i) > WATER_Y ? top : mud; col.setXYZ(i, c.r, c.g, c.b); }   // grass down to the water line
    return out;
  }
  // a reed clump: thin tapered blades leaning out a little, green with paler tips (two tones in one clump)
  function clump(x, z, h) {
    const parts = [], blades = 11 + Math.floor(rnd() * 5);
    for (let i = 0; i < blades; i++) {
      const a = rnd() * Math.PI * 2, r = rnd() * 0.3, lean = (rnd() - 0.5) * 0.45, bh = h * (0.6 + rnd() * 0.5);
      const g = new THREE.BufferGeometry(), w = 0.05;
      g.setAttribute('position', new THREE.Float32BufferAttribute([-w, 0, 0, w, 0, 0, 0, bh, 0], 3));
      g.computeVertexNormals();
      g.rotateZ(lean).rotateY(a).translate(x + Math.cos(a) * r, WATER_Y, z + Math.sin(a) * r);
      parts.push(std(g, rnd() < 0.35 ? '#a39f68' : rnd() < 0.5 ? '#56722f' : '#6e8a3e'));   // some dry, pale stems
    }
    return parts;
  }
}
