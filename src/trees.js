// trees.js: where the trees stand and how they are drawn (foliage.js makes them).
//
// Eight species; neighbours tend to be the same one, willows and poplars keep to the water. Trees are grouped into
// cells with one InstancedMesh per species per cell, so whole cells frustum-cull. A cell shows leaf cards up to
// `midLod` metres away and plain leaf masses beyond it. The trees right around you (`nearLod`) move out of their cell
// into a finer set. Shadows come from a simple copy of each tree on layer 3, which only the sun sees. Each tree has
// its own scale, rotation, hue and value (instanceColor), so a grove never looks stamped.
//
// Where they come from: OSM natural=tree points first. Woods are filled with clustered scatter (a jittered grid
// thinned by low-frequency noise, so you get groves and clearings, never an even grid); parks get a sparser scatter.
// Nothing lands on paths, roads, water, pitches, paving or inside buildings.
import * as THREE from 'three';
import { palette } from './look.js';
import { SPECIES, CONIFER, tree, foliageMaterial } from './foliage.js';
import { toPts, inside, rng, Grid, passageAt } from './geom.js';

const CELL = 250, FAR = 1600;
const hashXZ = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };

export function buildTrees(data, heightAt, buildings, ground, { nearLod = 60, midLod = 170, step = 6, cell = CELL, coarse = false, space = 0, clear = () => true } = {}) { // clear(x, z): no road or path there; nearLod 0: no finer set, midLod 0: plain masses everywhere; space: metres of room around each tree in a wood
  const r = rng(42), pts = [];
  const inBuilding = (x, z) => buildings.grid.at(x, z).some(b => !b.walkable && !b.mh && !passageAt(b, x, z) && inside(b.rings, x, z));
  const free = (x, z) => !ground.blocked(x, z) && ![[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].some(([a, b]) => inBuilding(x + a, z + b));
  // a tree mapped a little inside a road or a path moves to the verge beside it
  const spot = (x, z) => { for (const d of [0, 0.6, 1.2, 1.8, 2.6]) for (let k = 0; k < (d ? 8 : 1); k++) { const a = k * Math.PI / 4, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (clear(px, pz) && !inBuilding(px, pz) && !ground.water(px, pz)) return [px, pz]; } return null; };
  for (let i = 0; i < data.trees.length; i += 2) { const p = spot(data.trees[i], data.trees[i + 1]); if (p) pts.push([...p, r() < 0.04 ? 1 : 0]); }

  // clustered scatter: jittered grid, kept where a low-frequency noise field is high (groves) and the ground is free
  const ph = [r() * 6.3, r() * 6.3, r() * 6.3];
  const grove = (x, z) => (Math.sin(x / 37 + ph[0]) + Math.sin(z / 29 + ph[1]) + Math.sin((x + z) / 53 + ph[2])) / 3;
  // room to grow: in a wood no tree stands closer than about `space` to the next, tighter in the heart of a grove and wider
  // at its edge, so the crowns touch here and there but you can see (and walk) between the trunks
  const planted = new Grid(12); if (space) for (const p of pts) planted.add(p, p[0], p[1], p[0], p[1]);
  const crowded = (x, z) => { const d = space * (1.2 - 0.35 * grove(x, z)); for (const a of [-12, 0, 12]) for (const b of [-12, 0, 12]) for (const p of planted.at(x + a, z + b)) if (Math.hypot(p[0] - x, p[1] - z) < d) return true; return false; };
  const scatter = (ring, step, keep, conifers) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of ring[0]) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) {
      const px = x + r() * step, pz = z + r() * step;
      if (grove(px, pz) + r() * 0.5 < keep || !inside(ring, px, pz) || !free(px, pz) || !clear(px, pz) || (space && crowded(px, pz))) continue;
      const p = [px, pz, r() < conifers ? 1 : 0]; pts.push(p); if (space) planted.add(p, px, pz, px, pz);
    }
  };
  for (const a of data.areas) {
    if (a.k === 'wood') scatter(a.rings.map(toPts), step, -0.35, 0.35);
    else if (a.k === 'park' || (a.k === 'grass' && data.trees.length === 0)) scatter(a.rings.map(toPts), 13, 0.25, 0.1);
  }

  // which species: patches of the same one, with some mixed in; willows and poplars by the water
  const wet = (x, z) => [[7, 0], [-7, 0], [0, 7], [0, -7]].some(([a, b]) => ground.water(x + a, z + b));
  const patch = (x, z) => hashXZ(Math.floor((x + 9 * Math.sin(z / 23)) / 46), Math.floor((z + 9 * Math.sin(x / 19)) / 46)), DRY = [0, 0, 0, 1, 1, 2, 2, 5, 6, 6, 3], WET = [4, 4, 3, 5, 0, 4, 6];
  const kindOf = (x, z, conifer) => { if (conifer) return CONIFER; const h = hashXZ(x, z), v = h < 0.24 ? h / 0.24 : patch(x, z), L = midLod && wet(x, z) ? WET : DRY; return L[Math.min(L.length - 1, Math.floor(v * L.length))]; };

  const mat = foliageMaterial(coarse), geo = l => SPECIES.map(s => tree(s, l)), far0 = geo(0), mid = midLod ? geo(1) : far0, fine = nearLod ? geo(2) : null, cast = midLod ? geo(-1) : null, cells = new Map();
  const trunks = new Grid(8);
  for (const p of pts) {
    const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`;
    if (!cells.has(k)) cells.set(k, SPECIES.map(() => []));
    cells.get(k)[kindOf(p[0], p[1], p[2])].push(p);
  }
  const group = new THREE.Group(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0), none = new THREE.Matrix4().makeScale(0, 0, 0), meshes = [], shades = [], all = new Grid(20);
  const crowns = palette.crowns.map(c => new THREE.Color(c)), conifer = new THREE.Color(palette.conifer);
  let triangles = 0;
  for (const lists of cells.values()) lists.forEach((list, kind) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(far0[kind], mat, list.length); mesh.layers.set(1); mesh.userData.kind = kind;
    const shade = cast ? new THREE.InstancedMesh(cast[kind], mat, list.length) : null;
    list.forEach(([x, z], i) => {
      const s = 0.8 + r() * 0.5;
      trunks.add([x, z, SPECIES[kind].r * 1.1 * s], x, z, x, z);
      q.setFromAxisAngle(up, r() * Math.PI * 2);
      m4.compose(new THREE.Vector3(x, heightAt(x, z) - 0.1, z), q, new THREE.Vector3(s, s * (0.9 + r() * 0.25), s));
      mesh.setMatrixAt(i, m4); shade?.setMatrixAt(i, m4);
      col.copy(kind === CONIFER ? conifer : crowns[Math.floor(r() * crowns.length)]).offsetHSL((r() - 0.5) * 0.04, (r() - 0.5) * 0.08, (r() - 0.5) * 0.06);
      mesh.setColorAt(i, col);
      if (fine) all.add({ x, z, mesh, i, kind, m: m4.clone(), c: col.clone(), near: false }, x, z, x, z);
    });
    mesh.computeBoundingSphere(); group.add(mesh); meshes.push(mesh);
    if (shade) { shade.layers.set(3); shade.castShadow = true; shade.boundingSphere = mesh.boundingSphere; group.add(shade); shades.push(shade); }
    triangles += list.length * mid[kind].attributes.position.count / 3;
  });
  // the trees around you, each in full detail; their plain selves step aside meanwhile
  const MAXN = 90, close = fine ? fine.map(g => { const m = new THREE.InstancedMesh(g, mat, MAXN); m.count = 0; m.layers.set(1); m.frustumCulled = false; m.setColorAt(0, col); group.add(m); return m; }) : [], shown = new Set(); let px = 1e9, pz = 1e9;
  function around(cam) {
    if (!fine || Math.hypot(cam.x - px, cam.z - pz) < 5) return; px = cam.x; pz = cam.z;
    const want = new Set(), n = SPECIES.map(() => 0), found = [], dirty = new Set(); for (let x = px - nearLod; x <= px + nearLod + 19; x += 20) for (let z = pz - nearLod; z <= pz + nearLod + 19; z += 20) for (const t of all.at(x, z)) if (!want.has(t)) { const d = Math.hypot(t.x - px, t.z - pz); if (d < nearLod + (t.near ? 4 : 0)) { want.add(t); found.push([d, t]); } }
    found.sort((a, b) => a[0] - b[0]); want.clear();
    for (const [, t] of found) { const k = t.kind; if (n[k] >= MAXN) continue; want.add(t); close[k].setMatrixAt(n[k], t.m); close[k].setColorAt(n[k]++, t.c); }
    for (const t of shown) if (!want.has(t)) { t.near = false; t.mesh.setMatrixAt(t.i, t.m); dirty.add(t.mesh); shown.delete(t); }
    for (const t of want) if (!t.near) { t.near = true; t.mesh.setMatrixAt(t.i, none); dirty.add(t.mesh); shown.add(t); }
    for (const m of dirty) m.instanceMatrix.needsUpdate = true;
    close.forEach((m, k) => { m.count = n[k]; m.visible = n[k] > 0; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
  }
  const update = (cam, far = FAR) => {
    for (const m of meshes) { const d = m.boundingSphere.center.distanceTo(cam) - m.boundingSphere.radius; m.visible = d < far; m.geometry = d < midLod ? mid[m.userData.kind] : far0[m.userData.kind]; }
    for (const m of shades) m.visible = m.boundingSphere.center.distanceTo(cam) - m.boundingSphere.radius < 190;
    around(cam);
  };
  return { group, update, trunks, points: pts, near: shown, stats: { trees: pts.length, drawCalls: group.children.length, triangles, fine: fine?.map(g => g.attributes.position.count / 3), mid: mid.map(g => g.attributes.position.count / 3), far: far0.map(g => g.attributes.position.count / 3) } };
}
