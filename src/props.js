// props.js: the street furniture that makes it feel like a Dutch campus. All instanced: one draw call per prototype.
//
// - Benches and picnic tables from OSM, each turned to face its nearest path (OSM nodes have no direction).
// - Bike racks from OSM, filled with parked city bikes in rows along the nearest path. Every parked bike is rideable:
//   main.js hides an instance when the player takes it and puts it back where the player leaves it.
// - Street lamps along roads and main paths, their heads glowing at night.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, paint, prep } from './look.js';
import { parkedGeometry, bikeMaterial } from './bike.js';
import { toPts, inside, rng, Grid, closest, passageAt } from './geom.js';

const BIKE_COLOURS = ['#1f1f22', '#1f1f22', '#1f1f22', '#2a2f3a', '#3b4a5c', '#6b6f73', '#7b2a26', '#2d4a35', '#d8d4cc', '#1c3d6e', '#5b3b2a', '#9a9da0'];

function benchGeo() {
  const wood = '#9a6b45', metal = '#3a3d40', p = [];
  for (let k = 0; k < 3; k++) p.push(paint(prep(new THREE.BoxGeometry(1.8, 0.04, 0.11).translate(0, 0.45, -0.17 + k * 0.13)), wood));
  for (let k = 0; k < 2; k++) p.push(paint(prep(new THREE.BoxGeometry(1.8, 0.11, 0.04).rotateX(-0.2).translate(0, 0.66 + k * 0.15, 0.19 + k * 0.03)), wood));
  for (const x of [-0.75, 0.75]) {
    p.push(paint(prep(new THREE.BoxGeometry(0.06, 0.45, 0.06).translate(x, 0.225, -0.15)), metal));
    p.push(paint(prep(new THREE.BoxGeometry(0.06, 0.85, 0.06).rotateX(-0.2).translate(x, 0.42, 0.15)), metal));
    p.push(paint(prep(new THREE.BoxGeometry(0.06, 0.05, 0.45).translate(x, 0.42, 0.0)), metal));
  }
  return mergeGeometries(p); // faces -z (people sit looking toward -z)
}
function picnicGeo() {
  const wood = '#8f6a47', p = [];
  p.push(paint(prep(new THREE.BoxGeometry(1.9, 0.06, 0.8).translate(0, 0.75, 0)), wood));
  for (const z of [-0.65, 0.65]) p.push(paint(prep(new THREE.BoxGeometry(1.9, 0.05, 0.28).translate(0, 0.45, z)), wood));
  for (const x of [-0.75, 0.75]) for (const s of [-1, 1]) p.push(paint(prep(new THREE.BoxGeometry(0.08, 0.95, 0.08).rotateX(s * 0.6).translate(x, 0.38, 0)), wood));
  return mergeGeometries(p);
}
function rackGeo() { // a low "nietje" rack: an inverted U loop
  const g = new THREE.TorusGeometry(0.32, 0.025, 4, 10, Math.PI).translate(0, 0.5, 0);
  return mergeGeometries([paint(prep(g), '#8b9096'), paint(prep(new THREE.BoxGeometry(0.05, 0.5, 0.05).translate(0.32, 0.25, 0)), '#8b9096'),
    paint(prep(new THREE.BoxGeometry(0.05, 0.5, 0.05).translate(-0.32, 0.25, 0)), '#8b9096')]);
}
function lampGeo() {
  const pole = '#5d6166';
  return mergeGeometries([
    paint(prep(new THREE.CylinderGeometry(0.05, 0.08, 5.2, 6).translate(0, 2.6, 0)), pole),
    paint(prep(new THREE.BoxGeometry(0.08, 0.06, 0.7).translate(0, 5.15, -0.3)), pole),
    paint(prep(new THREE.CylinderGeometry(0.17, 0.12, 0.16, 8).translate(0, 5.05, -0.62)), '#e9e4d0', 1),
  ]);
}

export function buildProps({ data, heightAt, buildings, ground, crowd, roads, trackDist = () => 99, view = null }) { // view(x, z): in the picture of the letters, no lamp there
  const road = (x, z, m) => roads?.on(x, z, m) || trackDist(x, z) < 1.9; // nothing stands in a road, a path or the tram tracks
  const r = rng(7), group = new THREE.Group(), mat = solidMaterial();
  const inBuilding = (x, z) => buildings.grid.at(x, z).some(b => !b.walkable && !b.mh && !passageAt(b, x, z) && inside(b.rings, x, z));
  const freeAt = (x, z) => !inBuilding(x, z) && !ground.water(x, z);

  // nearest path direction: a grid of path segments
  const segs = new Grid(24);
  for (const p of data.paths) {
    const pts = toPts(p.p);
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]];
      segs.add([...a, ...b, p.w, p.k], Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]));
    }
  }
  const nearestPath = (x, z, kinds) => {
    let best = null;
    for (let dx = -1; dx <= 1; dx++) for (let dz = -1; dz <= 1; dz++) for (const s of segs.at(x + dx * 24, z + dz * 24)) {
      if (kinds && !kinds.includes(s[5])) continue;
      const c = closest(x, z, s[0], s[1], s[2], s[3]);
      if (!best || c[2] < best.d) best = { d: c[2], px: c[0], pz: c[1], dir: Math.atan2(s[2] - s[0], s[3] - s[1]), w: s[4] };
    }
    return best;
  };

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3();
  // one mesh per 200 m cell, drawn only within `far` metres of the camera (update())
  const chunks = [];
  const place = (geo, list, far) => {
    const cells = new Map();
    for (const p of list) { const k = `${Math.floor(p.x / 200)},${Math.floor(p.z / 200)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
    for (const c of cells.values()) {
      const mesh = new THREE.InstancedMesh(geo, mat, c.length);
      c.forEach((p, i) => { q.setFromAxisAngle(up, p.yaw); m4.compose(v.set(p.x, heightAt(p.x, p.z), p.z), q, one); mesh.setMatrixAt(i, m4); });
      mesh.computeBoundingSphere(); mesh.userData.far = far; group.add(mesh); chunks.push(mesh);
    }
  };

  // ---- benches and picnic tables: face the nearest path
  const benches = [], picnics = [], seats = [];
  for (let [k, x, z] of data.props) {
    if (k === 'rack' || !freeAt(x, z)) continue;
    const n = nearestPath(x, z); const size = k === 'bench' ? 1.05 : 1.25;
    if (road(x, z, size)) { // mapped on the path itself: move it to the verge
      const l = Math.hypot(x - n.px, z - n.pz) || 1, dx = l > 0.05 ? (x - n.px) / l : Math.cos(n.dir), dz = l > 0.05 ? (z - n.pz) / l : -Math.sin(n.dir), o = n.w / 2 + size + 0.1, to = [1, -1].map(s => [n.px + dx * o * s, n.pz + dz * o * s]).find(([a, b]) => freeAt(a, b) && !road(a, b, size - 0.05)); if (!to) continue; [x, z] = to;
    }
    let yaw = r() * Math.PI * 2;
    if (n && n.d < 400) { yaw = Math.atan2(-(n.px - x), -(n.pz - z)); } // -z of the model points at the path
    if (k === 'bench') {
      benches.push({ x, z, yaw });
      seats.push({ x: x + Math.sin(yaw) * 0.02, z: z + Math.cos(yaw) * 0.02, yaw, kind: 'bench' });
    } else {
      picnics.push({ x, z, yaw });
      for (const s of [-1, 1]) seats.push({ x: x - Math.sin(yaw) * 0.65 * s, z: z - Math.cos(yaw) * 0.65 * s, yaw: yaw + (s > 0 ? Math.PI : 0), kind: 'picnic' });
    }
  }
  const line = (x, z, yaw, half, r, h, off = 0) => { const ux = Math.cos(yaw), uz = -Math.sin(yaw), ox = Math.sin(yaw) * off, oz = Math.cos(yaw) * off; return crowd?.solid({ ax: x - ux * half + ox, az: z - uz * half + oz, bx: x + ux * half + ox, bz: z + uz * half + oz, r, h }); };
  for (const b of benches) line(b.x, b.z, b.yaw, 0.78, 0.2, 0.9);
  for (const p of picnics) line(p.x, p.z, p.yaw, 0.6, 0.62, 0.8);
  place(benchGeo(), benches, 260);
  place(picnicGeo(), picnics, 260);

  // ---- bike racks with parked bikes. No two parked bikes may overlap: each is a 1.7 m segment, kept 0.45 m apart.
  const bikes = [], racks = [], spacing = new Grid(4);
  const seg = b => { const fx = -Math.sin(b.yaw) * 0.85, fz = -Math.cos(b.yaw) * 0.85; return [b.x - fx, b.z - fz, b.x + fx, b.z + fz]; };
  const cross = (a, b) => { // do two segments intersect?
    const d = (p, q, r) => (q[0] - p[0]) * (r[1] - p[1]) - (q[1] - p[1]) * (r[0] - p[0]);
    const A = [a[0], a[1]], B = [a[2], a[3]], C = [b[0], b[1]], D = [b[2], b[3]];
    return d(A, B, C) * d(A, B, D) < 0 && d(C, D, A) * d(C, D, B) < 0;
  };
  const segDist = (a, b) => cross(a, b) ? 0 : Math.sqrt(Math.min(closest(a[0], a[1], b[0], b[1], b[2], b[3])[2], closest(a[2], a[3], b[0], b[1], b[2], b[3])[2],
    closest(b[0], b[1], a[0], a[1], a[2], a[3])[2], closest(b[2], b[3], a[0], a[1], a[2], a[3])[2]));
  const fits = b => {
    const sb = seg(b);
    if (!freeAt(sb[0], sb[1]) || !freeAt(sb[2], sb[3]) || road(sb[0], sb[1], 0.25) || road(b.x, b.z, 0.25) || road(sb[2], sb[3], 0.25)) return false;
    for (let dx = -4; dx <= 4; dx += 4) for (let dz = -4; dz <= 4; dz += 4) for (const o of spacing.at(b.x + dx, b.z + dz)) if (segDist(sb, seg(o)) < 0.45) return false;
    return true;
  };
  const park = b => { if (!fits(b)) return false; bikes.push(b); spacing.add(b, b.x, b.z, b.x, b.z); return true; };
  for (const [k, x, z, cap] of data.props) {
    if (k !== 'rack' || !freeAt(x, z)) continue;
    const n = nearestPath(x, z), along = n ? n.dir : r() * 6.28; // the row runs along the path; bikes stand across it
    const count = Math.max(3, Math.min(16, Math.round((cap || 10) * (0.45 + r() * 0.4))));
    const ax = Math.sin(along), az = Math.cos(along);
    for (let i = 0; i < count; i++) {
      const o = (i - (count - 1) / 2) * 0.7, bx = x + ax * o, bz = z + az * o;
      const cx = Math.cos(along) * 0.8, cz = -Math.sin(along) * 0.8; if (!freeAt(bx, bz) || road(bx, bz, 0.15) || road(bx + cx, bz + cz, 0) || road(bx - cx, bz - cz, 0)) continue;
      racks.push({ x: bx, z: bz, yaw: along });
      if (r() < 0.82) park({ x: bx, z: bz, yaw: along + Math.PI / 2 + (r() < 0.5 ? 0 : Math.PI) + (r() - 0.5) * 0.12, color: BIKE_COLOURS[Math.floor(r() * BIKE_COLOURS.length)], parked: true });
    }
  }
  // a few bikes left leaning wherever people stopped: near the landmark entrances (main.js adds those) and benches
  for (const b of benches) if (r() < 0.12) {
    const bx = b.x + Math.cos(b.yaw) * 1.6, bz = b.z - Math.sin(b.yaw) * 1.6;
    park({ x: bx, z: bz, yaw: b.yaw + (r() - 0.5), color: BIKE_COLOURS[Math.floor(r() * BIKE_COLOURS.length)], parked: true });
  }
  place(rackGeo(), racks, 160);

  const bikeMesh = new THREE.InstancedMesh(parkedGeometry(), bikeMaterial, bikes.length + 64);
  const bikeGrid = new Grid(12), col = new THREE.Color();
  // only the bikes near the camera are drawn: update() packs them into the mesh again when the camera has moved or a
  // bike was taken, parked or added
  const BIKE_FAR = 170, packed = { x: 1e9, z: 1e9 };
  const setBike = (i, show = true) => { bikes[i].hidden = !show; packed.x = 1e9; if (show && bikes[i].moved) stand(bikes[i]); };
  function update(cam) {
    for (const m of chunks) m.visible = m.boundingSphere.center.distanceTo(cam) - m.boundingSphere.radius < m.userData.far;
    if (Math.hypot(cam.x - packed.x, cam.z - packed.z) < 10) return;
    packed.x = cam.x; packed.z = cam.z;
    let n = 0;
    for (const b of bikes) {
      if (b.hidden || Math.hypot(b.x - cam.x, b.z - cam.z) > BIKE_FAR || n >= bikeMesh.instanceMatrix.count) continue;
      q.setFromAxisAngle(up, b.yaw); m4.compose(v.set(b.x, heightAt(b.x, b.z), b.z), q, one);
      bikeMesh.setMatrixAt(n, m4); bikeMesh.setColorAt(n++, col.set(b.color));
    }
    bikeMesh.count = n; bikeMesh.instanceMatrix.needsUpdate = true; if (bikeMesh.instanceColor) bikeMesh.instanceColor.needsUpdate = true;
  }
  // a parked bike is as solid as a bike; the capsule moves with it when it is parked somewhere else
  const stand = b => { if (!crowd) return; const s = seg(b), c = crowd.solid({ ax: s[0], az: s[1], bx: s[2], bz: s[3], r: 0.13, h: 1.05, gone: () => b.solid !== c || !!b.hidden, back: () => goHome(b) }); b.solid = c; if (b.moved) (crowd.loose ||= []).push(c); };
  // a bike left on the rails or in the street is brought back to where it stood (tram.js, traffic.js)
  const goHome = b => { if (!b.home || !b.moved) return; [b.x, b.z, b.yaw] = b.home; b.moved = false; setBike(b.i); bikeGrid.add(b, b.x, b.z, b.x, b.z); stand(b); };
  bikes.forEach((b, i) => { b.i = i; b.home = [b.x, b.z, b.yaw]; bikeGrid.add(b, b.x, b.z, b.x, b.z); stand(b); });
  bikeMesh.setColorAt(0, col.set('#ffffff')); // the shader needs the colour attribute from the first frame
  bikeMesh.frustumCulled = false; bikeMesh.count = 0;
  group.add(bikeMesh);
  const addBike = (x, z, yaw, color) => {
    const b = { x, z, yaw, color, parked: true, i: bikes.length, home: [x, z, yaw] };
    if (!fits(b)) return null;
    bikes.push(b); spacing.add(b, x, z, x, z);
    setBike(b.i); bikeGrid.add(b, x, z, x, z); stand(b); return b;
  };

  // ---- street lamps along roads and wide paths, every ~30 m, on alternating sides
  const lamps = [];
  for (const p of data.paths) {
    if (!(p.k === 'road' || (p.k === 'path' && p.w >= 2.4) || p.k === 'cycle')) continue;
    const pts = toPts(p.p);
    let carry = r() * 30;
    for (let i = 0; i < pts.length - 1; i++) {
      const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (Math.hypot(a[0], a[1]) > 1100) { carry = 0; continue; }
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L;
      for (let t = carry; t < L; t += 30) {
        const side = p.w / 2 + 0.9, x = a[0] + dx * t + dz * side, z = a[1] + dz * t - dx * side;
        if (freeAt(x, z) && !road(x, z, 0.35)) lamps.push({ x, z, yaw: Math.atan2(dz, -dx) });
        else { const qx = a[0] + dx * t - dz * side, qz = a[1] + dz * t + dx * side; if (freeAt(qx, qz) && !road(qx, qz, 0.35)) lamps.push({ x: qx, z: qz, yaw: Math.atan2(-dz, dx) }); } // the other side is clear
      }
      carry = (carry - L % 30 + 30) % 30;
    }
  }
  // thin out lamps that ended up within 12 m of each other (parallel paths)
  const lampGrid = new Grid(12), kept = [];
  for (const l of lamps) { if (Math.hypot(l.x, l.z) < 8 || view?.(l.x, l.z)) continue; /* the start: nothing between the camera and you */ if (lampGrid.at(l.x, l.z).some(o => Math.hypot(o.x - l.x, o.z - l.z) < 12)) continue; lampGrid.add(l, l.x, l.z, l.x, l.z); kept.push(l); }
  for (const l of kept) crowd?.post(l.x, l.z, 0.09, 5);
  place(lampGeo(), kept, 520);

  return { group, update, bikes, bikeGrid, bikeMesh, setBike, addBike, seats, lamps: kept, nearestPath,
    stats: { benches: benches.length, picnics: picnics.length, racks: racks.length, bikes: bikes.length, lamps: kept.length } };
}
