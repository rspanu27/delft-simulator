// banks.js: the edges of every canal and pond. The terrain is cut away over water (ground.js) and the water surface
// lies WATER_Y below it, so without this the ground would end in a paper-thin edge over a gap. Along every water edge:
//   hard banks (paving, paths, roads beside the water): a concrete quay wall from the ground down into the water,
//     with a light coping on top (like the Echo pond and the Mekelweg canal);
//   soft banks (lawns): a short earth slope down to the water, and reed clumps in patches just off the bank.
// cover.js knows the shape of the water and what lies over it: the banks run right up to every road, path and bridge
// (bridges.js puts a head wall or an abutment there) and stop where two bodies of water meet.
import * as THREE from 'three';
import { along, stretch } from './cover.js';
import { solidMaterial } from './look.js';
import { Floats } from './geom.js';
import { WATER_Y } from './water.js';

const STEP = 3;                 // edge pieces at most this long (metres)
const [wall, coping, earth, grassy] = ['#a7a59e', '#cfccc4', '#4d4a38', '#5c7a37'].map(c => new THREE.Color(c)), STEMS = ['#a39f68', '#56722f', '#6e8a3e'].map(c => new THREE.Color(c));

export function buildBanks({ cover, ground, heightAt, built = () => false, reeds = 1 }) {
  const W = ground.water, bag = () => ({ P: new Floats(), N: new Floats(), C: new Floats() }), faces = bag(), count = { hard: 0, soft: 0 }, reed = new Map(); let clumps = 0;
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  for (const line of cover.shores) {
    // 0 nothing to see here (water on both sides, or something lies over it); 1, 2 a soft or a hard bank; minus: the land is
    // on the other side of the line
    const kind = (x, z, nx, nz) => {
      const a = cover.water(x + nx * 0.3, z + nz * 0.3), b = cover.water(x - nx * 0.3, z - nz * 0.3); if (a === b || cover.over(x, z)) return 0;
      const s = a ? -1 : 1, lx = x + nx * 1.6 * s, lz = z + nz * 1.6 * s;
      return s * ((ground.blocked(lx, lz) && !ground.grass(lx, lz) && !W(lx, lz)) || built(x + nx * s, z + nz * s) ? 2 : 1); // paved, or a building at the water's edge: a quay wall
    };
    const walk = along(line, kind, 1, (x, z) => !cover.nearWater(x, z)), runs = [];
    // a few metres of quay beside a bridge, where a path only comes near the water: earth there too
    const beside = r => { let k = 0; for (const f of [0.1, 0.3, 0.5, 0.7, 0.9]) { const [x, z, nx, nz] = walk.at(r[0] + (r[1] - r[0]) * f), s = Math.sign(r[2]) * 0.9; if (cover.over(x + nx * s, z + nz * s) || built(x + nx * s, z + nz * s)) k++; } return k > 2; };
    for (const r of walk.runs) { if (Math.abs(r[2]) === 2 && r[1] - r[0] < 9 && !beside(r)) r[2] = Math.sign(r[2]); else if (Math.abs(r[2]) === 1 && r[1] - r[0] < 2.5 && beside(r)) r[2] *= 2; const p = runs.at(-1); if (p && p[2] === r[2] && r[0] - p[1] < 0.05) p[1] = r[1]; else runs.push([...r]); }
    for (let i = 0; i < runs.length; i++) { const r = runs[i], p = runs[i - 1], q = runs[i + 1]; if (Math.abs(r[2]) === 1 && r[1] - r[0] < 2.5 && ((p && r[0] - p[1] < 0.1 && p[2] === r[2] * 2) || (q && q[0] - r[1] < 0.1 && q[2] === r[2] * 2))) r[2] *= 2; } // and no tuft of earth at the end of a quay
    for (const [t0, t1, k] of runs) { if (t1 - t0 < 0.08) continue; const Q = stretch(line, walk, t0, t1, STEP), s = Math.sign(k); for (const q of Q) { q.nx *= s; q.nz *= s; q.y = heightAt(q.x, q.z); }
      for (let i = 1; i < Q.length; i++) {
        const p = Q[i - 1], q = Q[i]; if (Math.abs(k) === 2) { quay(p, q); continue; }
        slope(p, q);
        // reeds in patches: a slow wave along the bank decides where they grow
        const mx = (p.x + q.x) / 2, mz = (p.z + q.z) / 2, patch = Math.sin(mx * 0.11 + mz * 0.07) + Math.sin(mx * 0.031 - mz * 0.047) * 0.8, L = q.t - p.t;
        if (patch > 0.35) for (let t = 0; t < L; t += 1.3 / reeds) {
          if (rnd() < 0.35) continue;
          const o = 0.35 + rnd() * 0.6, x = p.x + (q.x - p.x) * t / L - p.nx * o, z = p.z + (q.z - p.z) * t / L - p.nz * o;
          if (W(x, z)) { const cell = `${Math.floor(x / 150)},${Math.floor(z / 150)}`; if (!reed.has(cell)) reed.set(cell, bag()); clump(reed.get(cell), x, z, 1.4 + rnd() * 0.8); clumps++; }
        }
      } }
  }

  // the walls and slopes are one mesh; the reeds (most of the triangles) one per 150 m cell, drawn when near
  const group = new THREE.Group(), mat = solidMaterial({ glow: false }), reedMat = solidMaterial({ glow: false, side: THREE.DoubleSide });
  const solid = b => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(b.P.done(), 3)); g.setAttribute('normal', new THREE.BufferAttribute(b.N.done(), 3)); g.setAttribute('color', new THREE.BufferAttribute(b.C.done(), 3)); return g; };
  if (faces.P.length) group.add(new THREE.Mesh(solid(faces), mat));
  const beds = [...reed.values()].map(b => new THREE.Mesh(solid(b), reedMat));
  for (const m of beds) { m.geometry.computeBoundingSphere(); group.add(m); }
  group.userData.update = cam => { for (const m of beds) { const s = m.geometry.boundingSphere; m.visible = s.center.distanceTo(cam) - s.radius < 260; } };
  group.traverse(o => { if (o.isMesh) o.layers.set(1); });   // receive the sun shadow, never cast it
  group.userData.stats = { ...count, reeds: clumps };
  return group;

  // two triangles, turned so that they face along n; the colour of each corner
  function quad(a, b, c, d, n, cols) {
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2], q = [a, b, c, d];
    for (const i of (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] < 0 ? [0, 2, 1, 0, 3, 2] : [0, 1, 2, 0, 2, 3]) { const p = q[i], k = cols[i]; faces.P.add3(p[0], p[1], p[2]); faces.N.add3(n[0], n[1], n[2]); faces.C.add3(k.r, k.g, k.b); }
  }
  // a quay: a vertical wall face over the water from the ground down past the water line, and a light coping on top
  // (two flat faces: the water side of the wall and the top of the coping; nothing else is ever seen)
  function quay(p, q) {
    const bot = WATER_Y - 0.4, o = 0.25, l = Math.hypot(p.nx + q.nx, p.nz + q.nz) || 1, at = (r, k, y) => [r.x + r.nx * k, y, r.z + r.nz * k], a = p.y + 0.035, b = q.y + 0.035; // o: the face stands this far out over the water
    quad(at(p, -o, a), at(q, -o, b), at(q, -o, bot), at(p, -o, bot), [-(p.nx + q.nx) / l, 0, -(p.nz + q.nz) / l], [wall, wall, wall, wall]);
    quad(at(p, -o, a), at(q, -o, b), at(q, 0.3, b), at(p, 0.3, a), [0, 1, 0], [coping, coping, coping, coping]); count.hard++;
  }
  // a soft bank: earth sloping from the edge of the ground down under the water surface, grass down to the water line
  function slope(p, q) {
    const at = (r, o, y) => [r.x + r.nx * o, y, r.z + r.nz * o], l = Math.hypot(p.nx + q.nx, p.nz + q.nz) || 1, k = 0.72 / l;
    quad(at(p, 0.25, p.y - 0.015), at(q, 0.25, q.y - 0.015), at(q, -0.75, WATER_Y - 0.25), at(p, -0.75, WATER_Y - 0.25), [-(p.nx + q.nx) * k, 0.69, -(p.nz + q.nz) * k], [grassy, grassy, earth, earth]);
    quad(at(p, 0.95, p.y - 0.02), at(q, 0.95, q.y - 0.02), at(q, 0.25, q.y - 0.015), at(p, 0.25, p.y - 0.015), [0, 1, 0], [grassy, grassy, grassy, grassy]); count.soft++; // a lip under the lawn: its painted edge is a little ragged
  }
  // a reed clump: thin tapered blades leaning out a little, green with paler tips (two tones in one clump)
  function clump(b, x, z, h) {
    const blades = 11 + Math.floor(rnd() * 5), w = 0.05;
    for (let i = 0; i < blades; i++) {
      const a = rnd() * Math.PI * 2, r = rnd() * 0.3, lean = (rnd() - 0.5) * 0.45, bh = h * (0.6 + rnd() * 0.5);
      const c = Math.cos(a), s = Math.sin(a), cl = Math.cos(lean), sl = Math.sin(lean), k = STEMS[rnd() < 0.35 ? 0 : rnd() < 0.5 ? 1 : 2]; // some dry, pale stems
      for (let j = 0; j < 3; j++) { // the two feet and the tip: u along the blade's flat side, v up
        const u = j === 2 ? -bh * sl : (j ? w : -w) * cl, v = j === 2 ? bh * cl : (j ? w : -w) * sl;
        b.P.add3(x + c * r + u * c, WATER_Y + v, z + s * r - u * s); b.N.add3(s, 0, c); b.C.add3(k.r, k.g, k.b);
      }
    }
  }
}
