// sign.js: the big "TU Delft" letters (one in front of the Aula, one behind Echo). From the photo: thick near-black
// letters with a cyan "U", one flame standing on the T on four pins, all on a long pale concrete plinth over the cobbles.
// Built in local space (letters along +x, readable from +z), then placed and turned to face `yaw`.
// Returns the mesh, collision solids, and seats on top of the letters (students sit up there for photos).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, prep } from './look.js';

const H = 1.9, S = 0.46, XH = 1.32, DEPTH = 0.42, BASE = 0.26;
const INK = '#1e2226', CYAN = '#1b9fd8', PLINTH = '#dcd9d2';

const arc = (cx, cy, r, a0, a1, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const shape = (pts, holes = []) => {
  const s = new THREE.Shape(pts.map(([x, y]) => new THREE.Vector2(x, y)));
  for (const h of holes) s.holes.push(new THREE.Path(h.map(([x, y]) => new THREE.Vector2(x, y))));
  return s;
};

// letter outlines, origin at the letter's bottom-left, units metres
const LETTERS = {
  T: () => ({ w: 1.32, s: [shape([[0.43, 0], [0.89, 0], [0.89, H - S], [1.32, H - S], [1.32, H], [0, H], [0, H - S], [0.43, H - S]])] }),
  U: () => { const w = 1.42, ro = w / 2, ri = ro - S;
    return { w, s: [shape([[0, H], [S, H], ...arc(ro, ro, ri, Math.PI, 2 * Math.PI), [w - S, H], [w, H], ...arc(ro, ro, ro, 0, -Math.PI)])] }; },
  D: () => { const r = H / 2, w = r + 0.62, c = w - r;
    return { w, s: [shape([[0, 0], [c, 0], ...arc(c, r, r, -Math.PI / 2, Math.PI / 2), [0, H]], [[[S, S], [S, H - S], [c, H - S], ...arc(c, r, r - S, Math.PI / 2, -Math.PI / 2)].reverse()])] }; },
  e: () => { const ro = XH / 2, ri = ro - 0.38, c = ro, cb = 0.15, a = Math.asin(cb / ri);
    return { w: XH, s: [shape([[c + ro, c], ...arc(c, c, ro, 0, 2 * Math.PI - 0.55, 20), ...arc(c, c, ri, -0.55, -Math.PI, 10), [c + ri, c]],
      [[...arc(c, c, ri, a, Math.PI - a, 10)].reverse()])] }; },
  l: () => ({ w: 0.44, s: [shape([[0, 0], [0.44, 0], [0.44, H + 0.12], [0, H + 0.12]])] }),
  f: () => { const s = 0.44, top = H + 0.12;
    return { w: 1.05, s: [shape([[0, 0], [s, 0], [s, XH - 0.36], [0.95, XH - 0.36], [0.95, XH], [s, XH], [s, top - 0.55],
      ...arc(s + 0.15, top - 0.55, 0.15, Math.PI, Math.PI / 2, 5), [1.05, top - 0.4], [1.05, top], ...arc(s + 0.15, top - 0.55, 0.55, Math.PI / 2, Math.PI, 8), [0, XH], [-0.3, XH], [-0.3, XH - 0.36], [0, XH - 0.36]])] }; },
  t: () => { const s = 0.44;
    return { w: 0.95, s: [shape([[0, 0.38], ...arc(0.38, 0.38, 0.38, Math.PI, 1.5 * Math.PI, 6), [0.95, 0], [0.95, 0.36], [0.4, 0.36],
      [s, 0.4], [s, XH - 0.36], [0.92, XH - 0.36], [0.92, XH], [s, XH], [s, H - 0.2], [0, H - 0.2], [0, XH], [-0.28, XH], [-0.28, XH - 0.36], [0, XH - 0.36]])] }; },
};

// The flame, traced from a photo of the real sign: one body leaning to the right, on a slim leg and a foot. Origin at the
// top left corner of the T. Each run is a smooth curve through its points; where two runs meet there is a sharp corner.
const FLAME = [
  [[0.41, 0.215], [0.377, 0.45], [0.42, 0.78], [0.595, 1.07], [0.975, 1.33], [1.42, 1.49], [1.7, 1.62], [1.85, 1.77]],  // the back, up to the tip
  [[1.85, 1.77], [1.74, 1.6], [1.53, 1.43], [1.32, 1.24], [1.24, 1.08], [1.24, 0.95], [1.31, 0.85], [1.43, 0.84], [1.55, 0.91], [1.63, 0.985]], // the bay, to the lower tongue
  [[1.63, 0.985], [1.58, 0.78], [1.47, 0.55], [1.31, 0.32], [1.15, 0.1]], [[1.15, 0.1], [0.83, 0.12]],                  // down to the foot
  [[0.83, 0.12], [0.98, 0.21], [1.07, 0.34], [1.12, 0.52], [1.138, 0.71]],                                             // up between the foot and the middle
  [[1.138, 0.71], [1.07, 0.61], [0.97, 0.535], [0.87, 0.51], [0.81, 0.58], [0.795, 0.7], [0.84, 0.79], [0.925, 0.94], [0.98, 1.097]], // round the middle
  [[0.98, 1.097], [0.81, 0.89], [0.63, 0.73], [0.53, 0.53], [0.505, 0.205]]];                                           // down the leg
function flame() {
  const s = new THREE.Shape(); s.moveTo(...FLAME[0][0]);
  for (const run of FLAME) if (run.length < 3) s.lineTo(...run[1]); else s.splineThru(run.slice(1).map(p => new THREE.Vector2(...p)));
  s.closePath(); return s;
}

// The "TU Delft" letters as merge-ready parts, readable from +z, standing on y = y0, starting at x = 0.
export function wordmark({ ink = INK, accent = CYAN, depth = DEPTH, y0 = BASE, withFlame = true } = {}) {
  const parts = [], placed = [];
  const ext = sh => new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: Math.min(0.03, depth * 0.2), bevelSize: 0.03, bevelSegments: 1, curveSegments: 6 });
  const order = [['T', ink], ['U', accent], ['D', ink], ['e', ink], ['l', ink], ['f', ink], ['t', ink]];
  const gaps = { T: 0.05, U: 0.22, D: 0.2, e: 0.18, l: 0.32, f: 0.08, t: 0 };
  let cx = 0;
  for (const [k, col] of order) {
    const L = LETTERS[k]();
    const ox = k === 'f' || k === 't' ? cx + 0.3 : cx;
    for (const sh of L.s) parts.push(paint(prep(ext(sh).translate(ox, y0, -depth / 2)), col));
    const top = k === 'e' ? XH : k === 'l' || k === 'f' ? H + 0.12 : k === 't' ? H - 0.2 : H;
    placed.push({ k, x0: ox, x1: ox + L.w, top });
    cx = ox + L.w + gaps[k];
  }
  if (withFlame) {
    const d = depth * 0.8, fl = new THREE.ExtrudeGeometry(flame(), { depth: d, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.012, bevelSegments: 1, curveSegments: 5 });
    parts.push(paint(prep(fl.translate(0, y0 + H, -d / 2)), ink));
    for (const [px, py] of [[0.455, 0.23], [1.0, 0.13]]) for (const pz of [-d * 0.32, d * 0.32]) parts.push(paint(prep(new THREE.CylinderGeometry(0.02, 0.02, py + 0.02, 8).translate(px, y0 + H + py / 2, pz)), '#9aa1a6')); // it stands on four steel pins
  }
  return { parts, placed, total: cx, height: H + 1.77 };
}

export function buildSign({ x, z, yaw, base = 0 }) {
  const seats = [], solids = [];
  const { parts, placed, total } = wordmark();
  // plinth: two long slabs, slightly proud, sunk into the paving
  const pw = total + 1.1;
  parts.push(paint(prep(new THREE.BoxGeometry(pw, BASE + 0.15, 1.45).translate(total / 2, (BASE - 0.15) / 2, 0)), PLINTH));
  parts.push(paint(prep(new THREE.BoxGeometry(pw - 0.02, 0.02, 0.02).translate(total / 2, BASE + 0.005, 0.73)), '#b9b5ac'));

  const geo = mergeGeometries(parts);
  geo.translate(-total / 2, 0, 0);
  geo.computeVertexNormals();
  // place: the letters read from local +z (that is the front); turn it so the front faces `yaw` (0 = north)
  const th = yaw + Math.PI, c = Math.cos(th), s = Math.sin(th);
  const toWorld = (lx, lz) => [x + lx * c + lz * s, z - lx * s + lz * c];
  const mat4 = new THREE.Matrix4().makeRotationY(th).setPosition(x, base, z);
  geo.applyMatrix4(mat4);

  // collision: the plinth is a low platform you can step on, each letter a solid block
  const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]].map(([a, b]) => toWorld(a, b));
  const ccw = r => { let A = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; A += p[0] * q[1] - q[0] * p[1]; } return A > 0 ? r : r.reverse(); };
  solids.push({ id: 'sign-plinth', rings: [ccw(rect(-pw / 2, pw / 2, -0.72, 0.72))], base, top: base + BASE, h: BASE, platform: true });
  for (const p of placed) {
    const x0 = p.x0 - total / 2, x1 = p.x1 - total / 2;
    solids.push({ id: `sign-${p.k}`, rings: [ccw(rect(x0 + 0.05, x1 - 0.05, -DEPTH / 2, DEPTH / 2))], base, top: base + BASE + p.top, h: p.top + BASE, platform: true });
    if (p.k !== 'e' && p.k !== 'T') { // the flame takes up the whole T, and leans over the near arm of the U
      const mid = (x0 + x1) / 2 + (p.k === 'U' ? (x1 - x0) / 2 - S / 2 : p.k === 'D' ? -0.3 : p.k === 'f' ? -0.3 : 0);
      const [wx, wz] = toWorld(mid, 0.05);
      seats.push({ x: wx, z: wz, y: base + BASE + p.top, yaw, letter: p.k });
    }
  }
  { const x0 = -total / 2, y = base + BASE + H; solids.push({ id: 'sign-flame', rings: [ccw(rect(x0 + 0.4, x0 + 1.6, -DEPTH * 0.4, DEPTH * 0.4))], base, minY: y + 0.1, top: y + 1.77, h: BASE + H + 1.77 }); }
  const [fx, fz] = toWorld(0, 14); // where the photographer stands
  return { geo, seats, solids, photo: { x: fx, z: fz, y: base + 1.6 }, center: [x, z], yaw, width: pw };
}
