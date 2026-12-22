// trees.js: instanced trees.
//
// Two low-poly prototypes (a round broadleaf and a conifer), each one merged geometry. Trees are grouped into 250 m
// cells with one InstancedMesh per prototype per cell, so whole cells frustum-cull and far cells switch off. Each
// tree gets its own scale, rotation, hue and value (instanceColor), so a grove never looks stamped.
//
// Where they come from: OSM natural=tree points first. Woods are filled with clustered scatter (a jittered grid
// thinned by low-frequency noise, so you get groves and clearings, never an even grid); parks get a sparser scatter.
// Nothing lands on paths, roads, water, pitches, paving or inside buildings.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { palette, solidMaterial } from './look.js';
import { toPts, inside, rng, Grid, passageAt } from './geom.js';

const CELL = 250, FAR = 1600;
const hashXZ = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };

// color = per-vertex shade; aTint = how much the per-tree colour applies (crown 1, trunk 0)
function part(geo, color, tint, smoothFrom = null) {
  if (geo.index) geo = geo.toNonIndexed();
  const n = geo.attributes.position.count, c = new Float32Array(n * 3), t = new Float32Array(n).fill(tint), p = geo.attributes.position;
  const lo = new THREE.Box3().setFromBufferAttribute(p);
  for (let i = 0; i < n; i++) {
    const k = tint ? 0.78 + 0.3 * (p.getY(i) - lo.min.y) / (lo.max.y - lo.min.y || 1) : 1; // crowns darken toward the bottom
    c.set([color.r * k, color.g * k, color.b * k], i * 3);
  }
  if (smoothFrom) { // soft round shading: normals point out from the crown centre
    const nrm = geo.attributes.normal;
    for (let i = 0; i < n; i++) { const v = new THREE.Vector3(p.getX(i), p.getY(i), p.getZ(i)).sub(smoothFrom).normalize(); nrm.setXYZ(i, v.x, v.y, v.z); }
  }
  geo.setAttribute('color', new THREE.BufferAttribute(c, 3));
  geo.setAttribute('aTint', new THREE.BufferAttribute(t, 1));
  geo.deleteAttribute('uv');
  return geo;
}

function prototypes(D = 1) {
  const trunk = new THREE.Color(palette.trunk), white = new THREE.Color(1, 1, 1);
  const stem = (h, r = 0.2) => part(new THREE.CylinderGeometry(r * 0.65, r, h, 6).translate(0, h / 2, 0), trunk, 0);
  const limb = (x, y, z, len, tilt, yaw) => part(new THREE.CylinderGeometry(0.07, 0.12, len, 5).translate(0, len / 2, 0).rotateZ(tilt).rotateY(yaw).translate(x, y, z), trunk, 0);
  // a leaf mass: an icosphere pushed in and out by a seeded 3D hash of each vertex (the same for the copies of a vertex
  // in the non-indexed mesh, so no cracks), so crowns read as clumps of foliage rather than smooth balls
  const lumpy = (r, detail, sy) => {
    const g = new THREE.IcosahedronGeometry(r, detail).toNonIndexed(), p = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const h = hashXZ(Math.round(v.x * 997) + Math.round(v.y * 31), Math.round(v.z * 613) - Math.round(v.y * 17));
      v.multiplyScalar(0.82 + 0.3 * h); p.setXYZ(i, v.x, v.y * sy, v.z);
    }
    return g;
  };
  const blob = (r, x, y, z, sy = 0.85, c = new THREE.Vector3(0, 4.2, 0)) => {
    const g = [part(lumpy(r, D, sy).translate(x, y, z), white, 1, c)];
    if (D > 0) for (let k = 0; k < 3; k++) { // small clusters poking out of the mass
      const a = hashXZ(x * 7 + k, z * 3 - k) * Math.PI * 2, e = (hashXZ(y + k * 5, x - k) - 0.3) * 1.2;
      g.push(part(lumpy(r * 0.45, D - 1, 1).translate(x + Math.cos(a) * Math.cos(e) * r * 0.85, y + Math.sin(e) * r * 0.8 * sy, z + Math.sin(a) * Math.cos(e) * r * 0.85), white, 1, c));
    }
    return mergeGeometries(g);
  };
  // a round lime / oak: layered masses with a little gap so the light gets in
  const round = mergeGeometries([stem(3.4), limb(0, 2.4, 0, 2.2, 0.7, 0.3), limb(0, 2.6, 0, 2.0, -0.6, 2.2),
    blob(2.4, 0, 5.0, 0), blob(1.8, 1.5, 4.2, 0.7), blob(1.7, -1.3, 4.4, -0.8), blob(1.5, 0.3, 4.0, -1.6), blob(1.4, -0.4, 6.4, 0.6)]);
  // a tall oval (hornbeam, poplar): narrow and high
  const tall = mergeGeometries([stem(4.2, 0.18), blob(1.6, 0, 5.2, 0, 1.3, new THREE.Vector3(0, 6.5, 0)), blob(1.5, 0.3, 7.2, 0.2, 1.3, new THREE.Vector3(0, 6.5, 0)),
    blob(1.2, -0.2, 8.8, -0.1, 1.2, new THREE.Vector3(0, 6.5, 0))]);
  // a wide plane tree: forked trunk, flat broad crown
  const wide = mergeGeometries([stem(3.0, 0.26), limb(0, 2.6, 0, 3.0, 0.8, 0), limb(0, 2.6, 0, 3.0, 0.8, 2.1), limb(0, 2.6, 0, 2.8, 0.75, 4.2),
    blob(2.3, 1.8, 5.4, 0.3, 0.7, new THREE.Vector3(0, 4.6, 0)), blob(2.2, -1.6, 5.6, 1.0, 0.7, new THREE.Vector3(0, 4.6, 0)), blob(2.1, -0.4, 5.3, -1.9, 0.7, new THREE.Vector3(0, 4.6, 0)),
    blob(2.0, 0.2, 6.6, 0.1, 0.65, new THREE.Vector3(0, 4.6, 0))]);
  const cone = (r, h, y) => part(new THREE.ConeGeometry(r, h, D > 1 ? 12 : 7, D > 1 ? 3 : 1).translate(0, y, 0), white, 1);
  const conifer = mergeGeometries([stem(2), cone(2.2, 3.6, 3.2), cone(1.7, 3.0, 5.0), cone(1.1, 2.4, 6.7)]);
  return [round, tall, wide, conifer];
}

export function buildTrees(data, heightAt, buildings, ground, { nearLod = 90, midLod = 280, step = 6, cell = CELL, clear = () => true } = {}) { // clear(x, z): no road or path there // nearLod: finer crowns within this distance (0: never); past midLod: plain lumps
  const r = rng(42), pts = [];
  const inBuilding = (x, z) => buildings.grid.at(x, z).some(b => !b.walkable && !b.mh && !passageAt(b, x, z) && inside(b.rings, x, z));
  const free = (x, z) => !ground.blocked(x, z) && ![[0, 0], [2.5, 0], [-2.5, 0], [0, 2.5], [0, -2.5]].some(([a, b]) => inBuilding(x + a, z + b));
  // a tree mapped a little inside a road or a path moves to the verge beside it
  const spot = (x, z) => { for (const d of [0, 0.6, 1.2, 1.8, 2.6]) for (let k = 0; k < (d ? 8 : 1); k++) { const a = k * Math.PI / 4, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (clear(px, pz) && !inBuilding(px, pz) && !ground.water(px, pz)) return [px, pz]; } return null; };
  for (let i = 0; i < data.trees.length; i += 2) { const p = spot(data.trees[i], data.trees[i + 1]); if (p) pts.push([...p, r() < 0.04 ? 1 : 0]); }

  // clustered scatter: jittered grid, kept where a low-frequency noise field is high (groves) and the ground is free
  const ph = [r() * 6.3, r() * 6.3, r() * 6.3];
  const grove = (x, z) => (Math.sin(x / 37 + ph[0]) + Math.sin(z / 29 + ph[1]) + Math.sin((x + z) / 53 + ph[2])) / 3;
  const scatter = (ring, step, keep, conifers) => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of ring[0]) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    for (let x = x0; x < x1; x += step) for (let z = z0; z < z1; z += step) {
      const px = x + r() * step, pz = z + r() * step;
      if (grove(px, pz) + r() * 0.5 < keep || !inside(ring, px, pz) || !free(px, pz) || !clear(px, pz)) continue;
      pts.push([px, pz, r() < conifers ? 1 : 0]);
    }
  };
  for (const a of data.areas) {
    if (a.k === 'wood') scatter(a.rings.map(toPts), step, -0.35, 0.35);
    else if (a.k === 'park' || (a.k === 'grass' && data.trees.length === 0)) scatter(a.rings.map(toPts), 13, 0.25, 0.1);
  }

  // one InstancedMesh per prototype per cell
  const protos = prototypes(1), near = prototypes(2), distant = prototypes(0), material = solidMaterial({ tintAttr: true, glow: false, wind: 1, leaf: true }), cells = new Map();
  const trunks = new Grid(8);
  for (const p of pts) {
    const k = `${Math.floor(p[0] / cell)},${Math.floor(p[1] / cell)}`;
    if (!cells.has(k)) cells.set(k, [[], [], [], []]);
    cells.get(k)[p[2] ? 3 : Math.floor(hashXZ(p[0], p[1]) * 3)].push(p);
  }
  const group = new THREE.Group(), m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), col = new THREE.Color(), up = new THREE.Vector3(0, 1, 0);
  const crowns = palette.crowns.map(c => new THREE.Color(c)), conifer = new THREE.Color(palette.conifer);
  let triangles = 0;
  for (const lists of cells.values()) lists.forEach((list, kind) => {
    if (!list.length) return;
    const mesh = new THREE.InstancedMesh(protos[kind], material, list.length);
    mesh.userData.lods = [distant[kind], protos[kind], near[kind]]; // plain lumps in the distance, finer crowns close up
    list.forEach(([x, z], i) => {
      const s = 0.75 + r() * 0.55;
      trunks.add([x, z, 0.3 * s], x, z, x, z);
      q.setFromAxisAngle(up, r() * Math.PI * 2);
      m4.compose(new THREE.Vector3(x, heightAt(x, z) - 0.15, z), q, new THREE.Vector3(s, s * (0.9 + r() * 0.25), s));
      mesh.setMatrixAt(i, m4);
      col.copy(kind === 3 ? conifer : crowns[Math.floor(r() * crowns.length)]).offsetHSL((r() - 0.5) * 0.04, (r() - 0.5) * 0.08, (r() - 0.5) * 0.06);
      mesh.setColorAt(i, col);
    });
    mesh.computeBoundingSphere();
    triangles += list.length * protos[kind].attributes.position.count / 3;
    group.add(mesh);
  });
  const update = (cam, far = FAR) => {
    for (const m of group.children) {
      const d = m.boundingSphere.center.distanceTo(cam) - m.boundingSphere.radius;
      m.visible = d < far;
      m.geometry = m.userData.lods[d < nearLod ? 2 : d < midLod ? 1 : 0];
    }
  };
  return { group, update, trunks, points: pts, stats: { trees: pts.length, drawCalls: group.children.length, triangles } };
}
