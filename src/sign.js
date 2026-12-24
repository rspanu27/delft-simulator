// sign.js: the big "TU DELFT" letters (one in front of the Aula, one behind Echo). The real ones are TU Delft's logo, which
// may only be shown with permission (asked for in December 2026). Until there is an answer these are plain block capitals in
// one colour, without the flame; the version with the logo is in the git history, in the commit before this one.
// Slate grey letters on a long pale concrete plinth over the cobbles, built in local space (letters along +x, readable from +z),
// then placed and turned to face `yaw`. Returns the mesh, collision solids, and seats on top of the letters.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paint, prep } from './look.js';

const H = 1.9, S = 0.4, DEPTH = 0.42, BASE = 0.26;
const INK = '#4b5965', PLINTH = '#dcd9d2';

const arc = (cx, cy, r, a0, a1, n = 6) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [cx + Math.cos(a) * r, cy + Math.sin(a) * r]; });
const PI = Math.PI, MID = (H - S) / 2, R = 0.52, r = R - S; // MID: the underside of the middle bar; R, r: the round corners of U and D, outside and inside

// letter outlines, origin at the letter's bottom left, metres. w: how wide; seat: the middle of the spot where you sit on top
const LETTERS = {
  T: { w: 1.2, seat: 0.6, pts: [[0.4, 0], [0.8, 0], [0.8, H - S], [1.2, H - S], [1.2, H], [0, H], [0, H - S], [0.4, H - S]] },
  U: { w: 1.2, seat: 1.2 - S / 2, pts: [[0, H], ...arc(R, R, R, PI, 1.5 * PI), ...arc(1.2 - R, R, R, -PI / 2, 0), [1.2, H], [1.2 - S, H], ...arc(1.2 - R, R, r, 0, -PI / 2), ...arc(R, R, r, 1.5 * PI, PI), [S, H]] },
  D: { w: 1.22, seat: 0.45, pts: [[0, 0], ...arc(1.22 - R, R, R, -PI / 2, 0), ...arc(1.22 - R, H - R, R, 0, PI / 2), [0, H]], hole: [[S, S], [S, H - S], ...arc(1.22 - R, H - R, r, PI / 2, 0), ...arc(1.22 - R, R, r, 0, -PI / 2)] },
  E: { w: 1.0, seat: 0.5, pts: [[0, 0], [1.0, 0], [1.0, S], [S, S], [S, MID], [0.9, MID], [0.9, MID + S], [S, MID + S], [S, H - S], [1.0, H - S], [1.0, H], [0, H]] },
  L: { w: 0.95, seat: S / 2, pts: [[0, 0], [0.95, 0], [0.95, S], [S, S], [S, H], [0, H]], blocks: [[0, S, H], [S, 0.95, S]] },
  F: { w: 0.95, seat: 0.48, pts: [[0, 0], [S, 0], [S, MID], [0.85, MID], [0.85, MID + S], [S, MID + S], [S, H - S], [0.95, H - S], [0.95, H], [0, H]] },
};
const GAP = 0.3, SPACE = 0.75;

// The letters as merge-ready parts, readable from +z, standing on y = y0, starting at x = 0.
export function wordmark({ ink = INK, depth = DEPTH, y0 = BASE } = {}) {
  const parts = [], placed = [], path = pts => pts.map(p => new THREE.Vector2(...p)); let cx = 0;
  for (const k of 'TU DELFT') {
    if (k === ' ') { cx += SPACE - GAP; continue; }
    const L = LETTERS[k], sh = new THREE.Shape(path(L.pts)); if (L.hole) sh.holes.push(new THREE.Path(path(L.hole)));
    parts.push(paint(prep(new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: true, bevelThickness: Math.min(0.03, depth * 0.2), bevelSize: 0.03, bevelSegments: 1 }).translate(cx, y0, -depth / 2)), ink));
    placed.push({ k, seat: cx + L.seat, blocks: (L.blocks || [[0, L.w, H]]).map(([a, b, top]) => [cx + a, cx + b, top]) });
    cx += L.w + GAP;
  }
  return { parts, placed, total: cx - GAP };
}

export function buildSign({ x, z, yaw, base = 0, trackDist = () => 99 }) {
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
    for (const [a, b, top] of p.blocks) solids.push({ id: `sign-${p.k}`, rings: [ccw(rect(a - total / 2 + 0.05, b - total / 2 - 0.05, -DEPTH / 2, DEPTH / 2))], base, top: base + BASE + top, h: top + BASE, platform: true });
    const [wx, wz] = toWorld(p.seat - total / 2, 0.05);
    seats.push({ x: wx, z: wz, y: base + BASE + H, yaw, letter: p.k });
  }
  // where the photographer stands: 14 m back, or closer (with a wider lens) when that is on the tram track
  let back = 14; while (back > 9 && trackDist(...toWorld(0, back)) < 2.9) back -= 0.5;
  const [fx, fz] = toWorld(0, back);
  return { geo, seats, solids, photo: { x: fx, z: fz, y: base + 1.6, near: 14 / back }, center: [x, z], yaw, width: pw };
}
