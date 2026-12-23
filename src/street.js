// street.js: what belongs to a street besides its asphalt.
//   pavements()     tiled pavements along the streets of the neighbourhoods, laid before the ground is painted
//   streetMarks()   zebra crossings, give-way teeth, stop lines, parking bays: flat quads drawn by surfaces.js
//   buildStreet()   traffic lights, signs, bus stops, bins, letter boxes, cabinets, bottle banks (data/streets.json)
// Nothing here ever stands on a road, a cycle path, a footpath or the tram tracks (`clear`).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, paint, prep } from './look.js';
import { toPts, inside, closest, hash, Grid, pathIndex } from './geom.js';

const box = r => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of r) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };

// ---- pavements: strips beside a street wherever houses stand near it and nothing else is already there
const WALKED = new Set(['residential', 'unclassified', 'tertiary', 'secondary']), PW = 1.7;
export function pavements(data) {
  const R = pathIndex(data.paths, data.joints?.corners), B = new Grid(16), near = new Grid(24), W = new Grid(24), T = new Grid(16);
  for (const b of data.buildings) { const rings = b.rings.map(toPts), q = box(rings[0]); B.add(rings, ...q); near.add(1, q[0] - 15, q[1] - 15, q[2] + 15, q[3] + 15); }
  for (const a of data.areas) if (a.k === 'water' || (a.pk && a.pk !== 'underground')) { const rings = a.rings.map(toPts); W.add(rings, ...box(rings[0])); }
  for (const w of [...data.waterways.map(w => [w.p, w.w / 2 + 1]), ...data.tram.map(t => [t.p, 2.6])]) { const q = toPts(w[0]); for (let i = 1; i < q.length; i++) { const b = box([q[i - 1], q[i]]), m = w[1]; T.add([...q[i - 1], ...q[i], m * m], b[0] - m, b[1] - m, b[2] + m, b[3] + m); } }
  const bad = (x, z) => R.on(x, z, 0.12) || B.at(x, z).some(r => inside(r, x, z)) || W.at(x, z).some(r => inside(r, x, z)) || T.at(x, z).some(s => closest(x, z, s[0], s[1], s[2], s[3])[2] < s[4]);
  const out = [];
  for (const p of data.paths) {
    if (p.k !== 'road' || !WALKED.has(p.c) || p.br || p.pass) continue;
    const q = toPts(p.p);
    for (const sd of [-1, 1]) {
      let run = []; const flush = () => { if (run.length > 2) out.push({ k: 'walk', w: PW, id: `walk-${out.length}`, p: run.filter((c, i) => !i || i === run.length - 1 || run[i - 1][2] !== c[2] || run[i + 1][2] !== c[2]).flatMap(c => [c[0], c[1]]) }); run = []; };
      for (let i = 1; i < q.length; i++) {
        const [a, b] = [q[i - 1], q[i]], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.2) continue;
        const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, n = Math.max(1, Math.round(L / 2)), o = p.w / 2 + PW / 2 - 0.02;
        for (let k = 0; k <= n; k++) { const x = a[0] + ux * L * k / n, z = a[1] + uz * L * k / n, at = d => [x - uz * d * sd, z + ux * d * sd];
          if (!near.at(x, z).length || [o - PW / 2 + 0.3, o, o + PW / 2 - 0.1].some(d => bad(...at(d)))) flush(); else run.push([...at(o).map(v => Math.round(v * 100) / 100), i]); }
      }
      flush();
    }
  }
  return out;
}

// ---- marks on the road. Each quad: { q: four corners, k: 'paint' | 'tooth' }
export function streetMarks({ data, streets, roads, buildings }) {
  const quads = [], bays = [], paint = (x, z, ux, uz, l, w) => quads.push([[-l, -w], [l, -w], [l, w], [-l, w]].map(([s, t]) => [x + ux * s / 2 - uz * t / 2, z + uz * s / 2 + ux * t / 2]));
  const segs = new Grid(16); for (const p of data.paths) if (p.k === 'road') { const q = toPts(p.p); for (let i = 1; i < q.length; i++) segs.add({ a: q[i - 1], b: q[i], p }, ...(b => [b[0] - 4, b[1] - 4, b[2] + 4, b[3] + 4])(box([q[i - 1], q[i]]))); }
  const road = (x, z) => { let best = null; for (const s of segs.at(x, z)) { const c = closest(x, z, ...s.a, ...s.b); if (c[2] < 12 && (!best || c[2] < best.d)) best = { d: c[2], x: c[0], z: c[1], s }; } if (!best) return null; const { a, b, p } = best.s, L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: best.x, z: best.z, ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L, w: p.w, one: !!p.o, br: !!p.br, L }; };
  const each = (l, f) => { for (let i = 0; i < l.length; i += 2) f(l[i], l[i + 1]); };
  const zebras = [];
  each(streets.zebra, (x, z) => { const r = road(x, z); if (!r || zebras.some(q => Math.hypot(q.x - r.x, q.z - r.z) < 4)) return; zebras.push(r); const n = Math.floor((r.w - 0.5) / 1); for (let k = 0; k < n; k++) { const t = -(n - 1) / 2 + k; paint(r.x - r.uz * t, r.z + r.ux * t, r.ux, r.uz, 3.6, 0.5); } });
  // which way does traffic run here: toward the nearest junction of the driving network
  const deg = new Map(); for (const e of streets.edges) for (const n of [e.a, e.b]) deg.set(n, (deg.get(n) || 0) + 1);
  const J = new Grid(30); for (const [n, d] of deg) if (d > 2) J.add([streets.xy[n * 2], streets.xy[n * 2 + 1]], streets.xy[n * 2], streets.xy[n * 2 + 1], streets.xy[n * 2], streets.xy[n * 2 + 1]);
  const toward = r => { let best = null; for (let dx = -30; dx <= 30; dx += 30) for (let dz = -30; dz <= 30; dz += 30) for (const j of J.at(r.x + dx, r.z + dz)) { const d = Math.hypot(j[0] - r.x, j[1] - r.z); if (d > 1 && d < 32 && (!best || d < best.d)) best = { d, j }; } if (r.one || !best) return r.one ? 1 : 0; return Math.sign((best.j[0] - r.x) * r.ux + (best.j[1] - r.z) * r.uz) || 1; };
  const incoming = r => { const g = toward(r); if (!g) return null; const dx = r.ux * g, dz = r.uz * g, w = r.one ? r.w - 0.6 : r.w / 2 - 0.4, o = r.one ? 0 : r.w / 4; return { x: r.x - dz * o, z: r.z + dx * o, dx, dz, w, edge: r.one ? r.w / 2 : r.w / 4 }; }; // the lane that comes in, on the right
  const yields = [], signals = [];
  each(streets.yield, (x, z) => { const r = road(x, z), l = r && incoming(r); if (!l || yields.some(q => Math.hypot(q.x - l.x, q.z - l.z) < 3)) return; for (let k = 0; k < 14 && [-0.8, 0, 0.8].some(d => roads.on(l.x + l.dx * d, l.z + l.dz * d, 0.25, ['cycle'])); k++) { l.x -= l.dx * 0.5; l.z -= l.dz * 0.5; } yields.push(l); // the teeth stand before a cycle crossing, not on it
    const n = Math.max(2, Math.floor(l.w / 0.75)); for (let k = 0; k < n; k++) { const t = (k - (n - 1) / 2) * 0.75, cx = l.x - l.dz * t, cz = l.z + l.dx * t; quads.push([[0.35, 0.27], [0.35, -0.27], [-0.35, -0.02], [-0.35, 0.02]].map(([s, q]) => [cx + l.dx * s - l.dz * q, cz + l.dz * s + l.dx * q])); } });
  each(streets.signals, (x, z) => { const r = road(x, z), l = r && incoming(r); if (!l || signals.some(q => Math.hypot(q.x - l.x, q.z - l.z) < 3)) return; signals.push(l); paint(l.x, l.z, l.dx, l.dz, 0.35, l.w); });

  // ---- parking bays: along the aisles of a car park, in a strip beside the street, or in rows
  const B = new Grid(8), inB = (x, z) => buildings.at(x, z).some(b => inside(b.rings, x, z));
  const bay = (rings, x, z, dx, dz, len, wid, kind) => { // (dx, dz): the way a car stands; true when it fits
    for (const [s, t] of [[0, 0], [-1, -1], [1, -1], [1, 1], [-1, 1]]) { const px = x + dx * s * (len / 2 - 0.45) - dz * t * (wid / 2 - 0.35), pz = z + dz * s * (len / 2 - 0.45) + dx * t * (wid / 2 - 0.35); if (!inside(rings, px, pz) || roads.on(px, pz, 0) || inB(px, pz)) return false; }
    if (B.at(x, z).some(b => Math.hypot(b.x - x, b.z - z) < Math.min(wid, b.wid) * 0.9)) return false;
    const b = { x, z, dx, dz, len, wid, kind }; bays.push(b); B.add(b, x - 6, z - 6, x + 6, z + 6);
    for (const s of [-1, 1]) paint(x - dz * wid / 2 * s, z + dx * wid / 2 * s, dx, dz, len, 0.1); return true; };
  for (const a of data.areas) {
    if (!a.pk || a.pk === 'underground' || a.pk === 'multi-storey') continue;
    const rings = a.rings.map(toPts), r = rings[0]; let best = null;
    for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 1) continue; const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, s = r.map(c => c[0] * ux + c[1] * uz), t = r.map(c => -c[0] * uz + c[1] * ux), s0 = Math.min(...s), s1 = Math.max(...s), t0 = Math.min(...t), t1 = Math.max(...t), A = (s1 - s0) * (t1 - t0); if (!best || A < best.A) best = { A, ux, uz, s0, s1, t0, t1 }; }
    if (!best) continue; let { ux, uz, s0, s1, t0, t1 } = best; if (s1 - s0 < t1 - t0) [ux, uz, s0, s1, t0, t1] = [-uz, ux, t0, t1, -s1, -s0];
    const L = s1 - s0, W = t1 - t0, at = (s, t) => [ux * s - uz * t, uz * s + ux * t];
    if (W < 8) { // a strip: cars in line when it is narrow, side by side when it is deep
      const par = W < 3.6, step = par ? 5.9 : 2.5, n = Math.floor(L / step), len = par ? 5.9 : Math.min(5, W), wid = par ? Math.min(2.2, W) : 2.5;
      for (let k = 0; k < n; k++) { const [x, z] = at(s0 + (L - n * step) / 2 + (k + 0.5) * step, (t0 + t1) / 2); bay(rings, x, z, ...(par ? [ux, uz] : [-uz, ux]), len, wid, par ? 'line' : 'row'); }
      continue;
    }
    let any = 0; const b0 = box(r), seen = new Set();
    for (let gx = b0[0]; gx <= b0[2] + 16; gx += 14) for (let gz = b0[1]; gz <= b0[3] + 16; gz += 14) for (const sg of segs.at(gx, gz)) { // the aisles that run through it
      if (seen.has(sg) || !['service', undefined].includes(sg.p.c)) continue; seen.add(sg);
      const D = Math.hypot(sg.b[0] - sg.a[0], sg.b[1] - sg.a[1]); if (D < 5) continue; const vx = (sg.b[0] - sg.a[0]) / D, vz = (sg.b[1] - sg.a[1]) / D, n = Math.floor(D / 2.5);
      for (const sd of [-1, 1]) for (let k = 0; k < n; k++) { const s = (D - n * 2.5) / 2 + (k + 0.5) * 2.5, o = sg.p.w / 2 + 2.55; if (bay(rings, sg.a[0] + vx * s - vz * o * sd, sg.a[1] + vz * s + vx * o * sd, -vz * sd, vx * sd, 4.9, 2.5, 'row')) any++; } }
    if (!any) for (let t = t0 + 2.6, k = 0; t < t1 - 2.4; t += k++ % 2 ? 5 : 11) for (let s = s0 + 1.3; s < s1 - 1.2; s += 2.5) bay(rings, ...at(s, t), -uz, ux, 4.9, 2.5, 'row');
  }
  return { quads, bays, zebras, yields, signals };
}

// ---- things on the kerb
const G = (g, c, glow = 0) => paint(prep(g), c, glow), cyl = (r0, r1, h, n = 10) => new THREE.CylinderGeometry(r0, r1, h, n).translate(0, h / 2, 0), bx = (x, y, z, w, h, d) => new THREE.BoxGeometry(w, h, d).translate(x, y, z);
const MODELS = {
  bin: () => mergeGeometries([G(cyl(0.2, 0.18, 0.8), '#3c4a42'), G(cyl(0.215, 0.215, 0.06).translate(0, 0.78, 0), '#2a302d'), G(bx(0, 0.68, -0.2, 0.2, 0.08, 0.02), '#15181a')]),
  post: () => mergeGeometries([G(bx(0, 0.35, 0, 0.1, 0.7, 0.1), '#8b8f92'), G(bx(0, 1.05, 0, 0.62, 0.75, 0.42), '#ef7d1a'), G(bx(0, 1.44, 0, 0.66, 0.05, 0.46), '#d96c0d'), G(bx(0, 1.24, -0.215, 0.44, 0.06, 0.02), '#2a2c2e'), G(bx(0, 1.0, -0.215, 0.36, 0.2, 0.01), '#f7f4ec')]),
  cabinet: () => mergeGeometries([G(bx(0, 0.55, 0, 1.05, 1.1, 0.4), '#7e8a80'), G(bx(0, 1.13, 0, 1.12, 0.06, 0.46), '#6c776e'), G(bx(0, 0.55, -0.205, 0.02, 1.0, 0.01), '#59635b')]),
  glass: () => mergeGeometries([G(bx(0, 0.04, 0, 1.5, 0.08, 1.5), '#8f9294'), G(bx(0, 0.62, 0, 0.62, 1.1, 0.62), '#5d6b63'), G(cyl(0.34, 0.4, 0.2, 14).translate(0, 1.14, 0), '#48554e'), G(new THREE.CylinderGeometry(0.13, 0.13, 0.04, 14).rotateX(Math.PI / 2).translate(0, 0.95, -0.32), '#16191a')]),
  busstop: () => mergeGeometries([G(cyl(0.035, 0.035, 2.8, 8), '#7d8387'), G(bx(0, 2.55, 0, 0.46, 0.5, 0.05), '#f3cf2c'), G(bx(0, 2.6, -0.03, 0.3, 0.16, 0.01), '#1c1f22'), G(bx(0, 2.6, 0.03, 0.3, 0.16, 0.01), '#1c1f22'), G(bx(0, 1.45, -0.03, 0.36, 0.55, 0.03), '#e9ebea'), G(bx(0, 1.45, -0.05, 0.3, 0.46, 0.005), '#9fc3dd')]),
  yield: () => { const tri = (s, z, c) => { const g = new THREE.CylinderGeometry(s, s, 0.02, 3).rotateX(Math.PI / 2).rotateZ(Math.PI / 3 * (1)); return G(g.translate(0, 2.35, z), c); }; return mergeGeometries([G(cyl(0.03, 0.03, 2.3, 8), '#8d9296'), tri(0.46, 0, '#c8302a'), tri(0.31, -0.012, '#f4f2ec')]); },
  zebra: () => mergeGeometries([G(cyl(0.03, 0.03, 2.3, 8), '#8d9296'), G(bx(0, 2.45, 0, 0.56, 0.56, 0.02), '#1f5fae'), (() => { const g = new THREE.CylinderGeometry(0.25, 0.25, 0.022, 3).rotateX(Math.PI / 2).rotateZ(Math.PI); return G(g.translate(0, 2.42, -0.004), '#f4f2ec'); })(), G(bx(0, 2.42, -0.02, 0.05, 0.2, 0.01), '#1c1f22')]),
  light: () => mergeGeometries([G(cyl(0.055, 0.07, 3.0, 8), '#3a3e41'), G(bx(0, 2.75, 0, 0.3, 0.86, 0.22), '#17191b'), G(bx(0, 2.75, 0.06, 0.46, 1.02, 0.02), '#22262a'), ...[3.02, 2.75, 2.48].map(y => G(bx(0, y + 0.11, -0.17, 0.22, 0.02, 0.14), '#17191b'))]),
};
export function buildStreet({ streets, marks, heightAt, crowd, clear, freeAt, far = 220 }) {
  const group = new THREE.Group(), mat = solidMaterial(), sets = {}, put = (kind, x, z, yaw, r, h) => { (sets[kind] ||= []).push([x, z, yaw]); if (r) crowd.post(x, z, r, h); };
  const place = (x, z, m) => { for (const d of [0, 0.5, 1, 1.6, 2.3, 3.2]) for (let k = 0; k < (d ? 10 : 1); k++) { const a = k * Math.PI / 5, p = [x + Math.cos(a) * d, z + Math.sin(a) * d]; if (clear(...p, m) && freeAt(...p) && !crowd.hit(...p, m)) return p; } return null; };
  const each = (l, f) => { for (let i = 0; i < l.length; i += 2) f(l[i], l[i + 1]); };
  for (const [key, kind, m, r, h] of [['bins', 'bin', 0.3, 0.2, 0.8], ['post', 'post', 0.4, 0.3, 1.4], ['cabinets', 'cabinet', 0.6, 0.45, 1.1], ['glass', 'glass', 0.8, 0.5, 1.2]]) each(streets[key], (x, z) => { const p = place(x, z, m); if (p) put(kind, ...p, hash(`${x},${z}`) * 6.28, r, h); });
  for (const [x, z] of streets.stops) { const p = place(x, z, 0.35); if (p) put('busstop', ...p, 0, 0.05, 2.7); }
  // beside the lane, on the right, facing the driver
  const beside = (l, m, back = 0.6) => { for (const o of [0.7, 1.1, 1.6, 2.4]) for (const s of [0, 1.5, -1.5]) { const x = l.x - l.dz * (l.edge + o) + l.dx * (back + s), z = l.z + l.dx * (l.edge + o) + l.dz * (back + s); if (clear(x, z, m) && freeAt(x, z) && !crowd.hit(x, z, m)) return [x, z]; } return null; };
  for (const l of marks.yields) { const p = beside(l, 0.2); if (p) put('yield', ...p, Math.atan2(l.dx, l.dz), 0.04, 2.3); }
  for (const q of marks.zebras) for (const g of q.one ? [1] : [1, -1]) { const l = { x: q.x - q.uz * g * q.w / 4 * (q.one ? 0 : 1), z: q.z + q.ux * g * q.w / 4 * (q.one ? 0 : 1), dx: q.ux * g, dz: q.uz * g, edge: q.one ? q.w / 2 : q.w / 4 }, p = beside(l, 0.2, -2.4); if (p) put('zebra', ...p, Math.atan2(l.dx, l.dz), 0.04, 2.3); }
  const heads = []; for (const l of marks.signals) { const p = beside(l, 0.2); if (p) { const yaw = Math.atan2(l.dx, l.dz); put('light', ...p, yaw, 0.08, 3); heads.push({ x: p[0], z: p[1], yaw, lane: l }); } }
  const m4 = new THREE.Matrix4(), q4 = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), one = new THREE.Vector3(1, 1, 1), v = new THREE.Vector3(), CELL = 180, chunks = [];
  for (const [kind, list] of Object.entries(sets)) { const geo = MODELS[kind](), cells = new Map(); for (const p of list) { const k = `${Math.floor(p[0] / CELL)},${Math.floor(p[1] / CELL)}`; if (!cells.has(k)) cells.set(k, []); cells.get(k).push(p); }
    for (const c of cells.values()) { const mesh = new THREE.InstancedMesh(geo, mat, c.length); c.forEach(([x, z, yaw], i) => { q4.setFromAxisAngle(up, yaw + Math.PI); mesh.setMatrixAt(i, m4.compose(v.set(x, heightAt(x, z), z), q4, one)); }); mesh.computeBoundingSphere(); mesh.userData.far = kind === 'light' ? far * 1.6 : far; group.add(mesh); chunks.push(mesh); } }
  // the lamps of the traffic lights: one disc each, moved to the lamp that is lit
  let lampMesh = null; const COL = { r: new THREE.Color('#ff3524'), y: new THREE.Color('#ffb020'), g: new THREE.Color('#2fe06a') }, Y = { r: 3.02, y: 2.75, g: 2.48 };
  if (heads.length) { lampMesh = new THREE.InstancedMesh(new THREE.CircleGeometry(0.085, 14).rotateY(Math.PI), new THREE.MeshBasicMaterial({ toneMapped: false }), heads.length); lampMesh.layers.set(1); lampMesh.frustumCulled = false; group.add(lampMesh); }
  const show = (i, s) => { const h = heads[i]; if (h.s === s) return; h.s = s; q4.setFromAxisAngle(up, h.yaw + Math.PI); const f = [-Math.sin(h.yaw + Math.PI) * 0.125, -Math.cos(h.yaw + Math.PI) * 0.125]; lampMesh.setMatrixAt(i, m4.compose(v.set(h.x + f[0], heightAt(h.x, h.z) + Y[s], h.z + f[1]), q4, one)); lampMesh.setColorAt(i, COL[s]); lampMesh.instanceMatrix.needsUpdate = true; lampMesh.instanceColor.needsUpdate = true; };
  heads.forEach((h, i) => show(i, 'r'));
  const update = cam => { for (const c of chunks) c.visible = c.boundingSphere.center.distanceTo(cam) - c.boundingSphere.radius < c.userData.far; };
  return { group, update, heads, show, stats: Object.fromEntries(Object.entries(sets).map(([k, l]) => [k, l.length])) };
}

