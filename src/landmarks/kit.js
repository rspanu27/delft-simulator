// kit.js: small modelling helpers shared by the landmark builders.
//
// Every part is a non-indexed geometry with the same attributes (position, normal, color, uv, aGlow) so parts merge
// into one mesh per material. Two materials per landmark at most:
//   - the shared solid material (look.js) for plain parts;
//   - gridMaterial(): a curtain-wall shader that draws window cells from uv in metres (u along the wall, v up),
//     so a 90 m glass tower costs a few triangles, not thousands. uv.x < -1000 means "no grid" (plain colour).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, LIGHT, FOG, GLASS, flat, tone, boxGeo } from '../look.js';
export { boxGeo };
import { clipConvex, corridorQuad, passageInteriors } from '../geom.js';

export const NOGRID = -9999;

export function std(g, hex, glow = 0, keepUV = false) {
  g = flat(g, keepUV ? '' : 'uv');
  const n = g.attributes.position.count, { r, g: gr, b } = tone(hex), col = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i += 3) { col[i] = r; col[i + 1] = gr; col[i + 2] = b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  if (!keepUV || !g.attributes.uv) g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(NOGRID), 2));
  if (g.attributes.uv1) g.deleteAttribute('uv1');
  if (!g.attributes.normal) g.computeVertexNormals();
  return g;
}

// raw triangles -> geometry. Each triangle is wound so its front face agrees with the normal given for it.
export function tris(P, N, UV, hex, glow = 0) {
  for (let i = 0; i < P.length; i += 9) {
    const ax = P[i + 3] - P[i], ay = P[i + 4] - P[i + 1], az = P[i + 5] - P[i + 2];
    const bx = P[i + 6] - P[i], by = P[i + 7] - P[i + 1], bz = P[i + 8] - P[i + 2];
    const cx = ay * bz - az * by, cy = az * bx - ax * bz, cz = ax * by - ay * bx;
    if (cx * N[i] + cy * N[i + 1] + cz * N[i + 2] < 0) { // swap the 2nd and 3rd vertex (position and uv)
      for (let k = 0; k < 3; k++) { const t = P[i + 3 + k]; P[i + 3 + k] = P[i + 6 + k]; P[i + 6 + k] = t; }
      const j = (i / 9) * 6; for (let k = 0; k < 2; k++) { const t = UV[j + 2 + k]; UV[j + 2 + k] = UV[j + 4 + k]; UV[j + 4 + k] = t; }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(UV, 2));
  return std(g, hex, glow, true);
}

export const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };
export const ccw = r => (area(r) > 0 ? r : [...r].reverse()); // the orientation buildings.js uses (outward = (dz, -dx))
const outward = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [dz / L, 0, -dx / L]; };

// grow (d > 0) or shrink (d < 0) a ring by d metres
export function offset(r, d) {
  r = ccw(r);
  return r.map((p, i) => {
    const n1 = outward(r[(i - 1 + r.length) % r.length], p), n2 = outward(p, r[(i + 1) % r.length]);
    let mx = n1[0] + n2[0], mz = n1[2] + n2[2]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = d / Math.max(0.5, mx * n1[0] + mz * n1[2]);
    return [p[0] + mx * k, p[1] + mz * k];
  });
}

// walls of a ring between y0 and y1; uv = (metres along the ring, metres above gridY). grid = false: plain.
// cell: [width, height] of a window cell: then only whole cells are drawn, centred on each wall, with at least `margin`
// metres of plain wall at both ends; walls shorter than `blank` stay plain. Without it the grid runs edge to edge.
// hole: the ring is a courtyard, its walls face inward. skip(a, b): leave this wall out.
// passages: { list, base } (see geom.js): where a road runs through, that stretch of wall starts at the headroom.
export function walls(ring, y0, y1, hex, { grid = true, gridY = y0, uOffset = 0, passages = null, cell = null, margin = 0.4, blank = 0, hole = false, skip = null } = {}) {
  if (ring.length > 2) ring = hole ? ccw(ring).reverse() : ccw(ring);
  const P = [], N = [], UV = [];
  let u = uOffset;
  const put = (a, b, t0, t1, ya, yb, n, ua, ub, on) => {
    if (t1 - t0 < 1e-5 || yb - ya < 1e-3) return;
    const at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], pa = at(t0), pb = at(t1), v0 = ya - gridY, v1 = yb - gridY;
    const q = [[pa[0], ya, pa[1], ua, v0], [pb[0], ya, pb[1], ub, v0], [pb[0], yb, pb[1], ub, v1], [pa[0], yb, pa[1], ua, v1]];
    for (const k of [0, 1, 2, 0, 2, 3]) { P.push(q[k][0], q[k][1], q[k][2]); N.push(...n); UV.push(on ? q[k][3] : NOGRID, on ? q[k][4] : NOGRID); }
  };
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.05 || skip?.(a, b)) continue;
    const n = outward(a, b);
    const cuts = [];
    for (const p of passages?.list || []) { const c = clipConvex(a[0], a[1], b[0], b[1], corridorQuad(p)); if (c && c[1] - c[0] > 1e-4) cuts.push([...c, passages.base + p.clear]); }
    cuts.sort((x, y) => x[0] - y[0]);
    const pieces = []; let t = 0;
    for (const [c0, c1, yc] of cuts) { if (c0 > t) pieces.push([t, c0, y0]); pieces.push([Math.max(t, c0), c1, Math.max(y0, yc)]); t = Math.max(t, c1); }
    if (t < 1) pieces.push([t, 1, y0]);
    for (const [t0, t1, ys] of pieces) {
      if (ys >= y1 - 0.01 || t1 - t0 < 1e-4) continue;
      if (!grid || !cell) { put(a, b, t0, t1, ys, y1, n, u + L * t0, u + L * t1, grid); continue; }
      const cols = L < blank ? 0 : Math.max(0, Math.floor((L - 2 * margin) / cell[0])), rows = Math.max(0, Math.floor((y1 - gridY - 0.35) / cell[1]));
      const g0 = (L - cols * cell[0]) / 2 / L, g1 = 1 - g0, top = Math.max(ys, gridY + rows * cell[1]), low = Math.min(Math.max(ys, gridY), top), first = (i * 37 % 60) * cell[0];
      const s0 = Math.max(t0, g0), s1 = Math.min(t1, g1);
      if (!cols || s1 <= s0) { put(a, b, t0, t1, ys, y1, n, 0, 0, false); continue; }
      put(a, b, t0, s0, ys, y1, n, 0, 0, false); put(a, b, s1, t1, ys, y1, n, 0, 0, false);
      put(a, b, s0, s1, ys, low, n, 0, 0, false); put(a, b, s0, s1, top, y1, n, 0, 0, false);
      put(a, b, s0, s1, low, top, n, first + (s0 - g0) * L, first + (s1 - g0) * L, true);
    }
    u += Math.ceil(L / 0.01) * 0.01;
  }
  return tris(P, N, UV, hex);
}

// The inside of each passage through a landmark: its walls and a ceiling.
export function passageParts(rings, list, foot, base, hex) {
  const out = []; if (!list?.length) return out;
  const R = rings.map(r => r.map(p => new THREE.Vector2(p[0], p[1]))), all = R.flat();
  const triangles = THREE.ShapeUtils.triangulateShape(R[0], R.slice(1)).map(f => f.map(i => [all[i].x, all[i].y]));
  for (const p of passageInteriors(rings, list, triangles)) {
    const yc = base + p.clear;
    for (const { a, b } of p.sides) { const n = outward(a, b); out.push(tris([a, b, b, a, b, a].flatMap((q, i) => [q[0], i < 2 || i === 3 ? foot : yc, q[1]]), Array(6).fill(n).flat(), Array(12).fill(NOGRID), hex)); }
    for (const c of p.ceil) out.push(cap([c], yc, '#6f6b65', true));
  }
  return out;
}

// a flat cap (roof or floor) over a ring and its holes
export function cap(rings, y, hex, down = false) {
  const V = THREE.Vector2, outer = ccw(rings[0]), contour = outer.map(p => new V(p[0], p[1]));
  const holes = rings.slice(1).map(r => ccw(r).reverse().map(p => new V(p[0], p[1])));
  const all = [contour, ...holes].flat(), P = [], N = [], UV = [];
  for (const f of THREE.ShapeUtils.triangulateShape(contour, holes)) {
    const t = down ? f : [f[0], f[2], f[1]];
    for (const i of t) { P.push(all[i].x, y, all[i].y); N.push(0, down ? -1 : 1, 0); UV.push(NOGRID, NOGRID); }
  }
  return tris(P, N, UV, hex);
}

// a prism: walls (optionally gridded) and a flat top
export function prism(ring, y0, y1, wallHex, roofHex, opts = {}) {
  return [walls(ring, y0, y1, wallHex, opts), cap([ring], y1, roofHex)];
}

// a horizontal band around a ring, proud of the wall by `out` (spandrels, cornices, fascias)
export function band(ring, y0, y1, out, hex, top = true) {
  const r = offset(ring, out), parts = [walls(r, y0, y1, hex, { grid: false })];
  if (top) parts.push(capRing(ring, r, y1, hex));
  return parts;
}
// the flat strip between two rings at height y (the top of a band or a parapet)
export function capRing(inner, outer, y, hex) {
  inner = ccw(inner); outer = ccw(outer);
  const P = [], N = [], UV = [];
  for (let i = 0; i < inner.length; i++) {
    const j = (i + 1) % inner.length, q = [inner[i], outer[i], outer[j], inner[j]];
    for (const k of [0, 2, 1, 0, 3, 2]) { P.push(q[k][0], y, q[k][1]); N.push(0, 1, 0); UV.push(NOGRID, NOGRID); }
  }
  return tris(P, N, UV, hex);
}

// oriented frame of a ring: the minimum-area rectangle. Returns centre, long axis u, normal v, length L, width W,
// and helpers to go between world (x, z) and local (s along u, t along v).
export function frame(r) {
  let best = null;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.5) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const p of r) { const s = p[0] * ux + p[1] * uz, t = -p[0] * uz + p[1] * ux; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    if (!best || (s1 - s0) * (t1 - t0) < best.A) best = { A: (s1 - s0) * (t1 - t0), ux, uz, s0, s1, t0, t1 };
  }
  let { ux, uz, s0, s1, t0, t1 } = best;
  if (s1 - s0 < t1 - t0) { [ux, uz] = [-uz, ux]; [s0, s1, t0, t1] = [t0, t1, -s1, -s0]; }
  const sc = (s0 + s1) / 2, tc = (t0 + t1) / 2;
  const cx = sc * ux - tc * uz, cz = sc * uz + tc * ux;
  const F = { cx, cz, ux, uz, vx: -uz, vz: ux, L: s1 - s0, W: t1 - t0, yaw: Math.atan2(ux, uz) };
  F.world = (s, t) => [cx + ux * s - uz * t, cz + uz * s + ux * t];
  F.local = (x, z) => [(x - cx) * ux + (z - cz) * uz, -(x - cx) * uz + (z - cz) * ux];
  F.rect = (sa, sb, ta, tb) => ccw([F.world(sa, ta), F.world(sb, ta), F.world(sb, tb), F.world(sa, tb)]);
  return F;
}

// place a geometry built in a local frame (x along u, z along v) into the world
export function placeIn(F, g, s = 0, t = 0, y = 0) {
  const [x, z] = F.world(s, t);
  const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(F.ux, 0, F.uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(-F.uz, 0, F.ux)).setPosition(x, y, z);
  return g.applyMatrix4(m);
}

export function merge(parts) {
  const g = mergeGeometries(parts.flat().filter(Boolean));
  return g;
}

// The curtain-wall material. cell: [width, floor height] in metres; glass: [fraction of width, fraction of height];
// bars: [columns, rows] of smaller panes in each window; infill: the lower part of the opening that is a solid panel;
// deep: how far the pane sits back in the wall (metres); brick: draw brick courses on the wall; boards: height of
// horizontal boards; slate: courses of slate on slopes; room: size of the room behind a cell when uv counts cells, not metres. frame/glass colours; optional per-cell tint variety (a few coloured panels, like the EEMCS tower).
export function gridMaterial({ cell = [1.8, 3.6], glass = [0.85, 0.7], frameHex = '#d8dadb', glassHex = '#46586a', variety = 0.0, varietyHex = '#7a5a8a', lit = 0.35, side = THREE.FrontSide, pi = false, bars = [1, 1], infill = 0, infillHex = '#8f8d87', deep = glass[0] < 0.8 ? 0.16 : 0.05, brick = false, slate = false, boards = 0, room = null } = {}) {
  return new THREE.ShaderMaterial({
    vertexColors: true, side,
    uniforms: { ...U, uCell: { value: new THREE.Vector2(...cell) }, uGlassF: { value: new THREE.Vector2(...glass) },
      uFrame: { value: new THREE.Color(frameHex) }, uGlass: { value: new THREE.Color(glassHex) }, uVar: { value: variety },
      uVarCol: { value: new THREE.Color(varietyHex) }, uLit: { value: lit }, uPi: { value: pi ? 1 : 0 },
      uBars: { value: new THREE.Vector2(...bars) }, uInfill: { value: infill }, uInfillCol: { value: new THREE.Color(infillHex) }, uDeep: { value: deep }, uBrick: { value: brick ? 1 : 0 }, uSlate: { value: slate ? 1 : 0 },
      uBoards: { value: boards }, uRoom: { value: new THREE.Vector2(...(room || cell)) } },
    vertexShader: /* glsl */`
      attribute float aGlow;
      varying vec3 vCol, vN, vWorld; varying vec2 vUv; varying float vGlow;
      void main() {
        vCol = color; vUv = uv; vGlow = aGlow;
        vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`${LIGHT}uniform vec3 uSkyMid;
${FOG}${GLASS}
      uniform vec2 uCell, uGlassF; uniform vec3 uFrame, uGlass, uVarCol; uniform float uVar, uLit, uPi, uInfill, uDeep, uBrick, uSlate, uBoards; uniform vec2 uBars, uRoom; uniform vec3 uInfillCol;
      // a pi drawn in lit windows (EEMCS at night): columns from the start of the wall, floors from the ground
      float piMask(vec2 id) {
        float x = id.x, y = id.y;
        float bar = step(8.0, x) * step(x, 36.0) * step(16.0, y) * step(y, 17.0);
        float tips = (step(8.0, x) * step(x, 9.0) + step(35.0, x) * step(x, 36.0)) * step(15.0, y) * step(y, 15.0);
        float l = step(14.0, x) * step(x, 16.0) * step(4.0, y) * step(y, 15.0) + step(12.0, x) * step(x, 14.0) * step(3.0, y) * step(y, 3.0);
        float r = step(28.0, x) * step(x, 30.0) * step(4.0, y) * step(y, 15.0) + step(30.0, x) * step(x, 32.0) * step(3.0, y) * step(y, 3.0);
        return clamp(bar + tips + l + r, 0.0, 1.0);
      }
      varying vec3 vCol, vN, vWorld; varying vec2 vUv; varying float vGlow;
      float h21(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 n = normalize(vN); if (!gl_FrontFacing) n = -n;
        vec3 col = vCol, emis = vec3(0.0); float shine = 0.0;
        if (abs(n.y) < 0.5) { // the wall itself: patches, rain streaks, and bricks up close
          vec2 p = vec2(dot(vWorld.xz, vec2(-n.z, n.x)), vWorld.y), pw = fwidth(p); float far0 = smoothstep(0.02, 0.06, max(pw.x, pw.y));
          float streak = texture2D(uNoise, vec2(p.x * 0.06, p.y * 0.006)).a * 0.6 + texture2D(uNoise, vec2(p.x * 0.23, p.y * 0.014)).g * 0.4;
          col *= 1.0 - 0.11 * smoothstep(0.5, 0.78, streak) + 0.1 * (texture2D(uNoise, p * 0.03).r - 0.5) + 0.07 * (texture2D(uNoise, p * 0.8).a - 0.5) * (1.0 - far0);
          if (uBoards > 0.0) { float b = p.y / uBoards, fb = fwidth(b); col *= 1.0 - 0.32 * (1.0 - smoothstep(0.03, 0.05 + fb, abs(fract(b) - 0.5) < 0.5 ? min(fract(b), 1.0 - fract(b)) : 1.0)) * (1.0 - smoothstep(0.2, 0.6, fb)); col *= 0.94 + 0.12 * h21(vec2(floor(b), floor(p.x / 3.0 + floor(b) * 0.37))) * (1.0 - far0 * 0.6); }
          if (uBrick > 0.5) {
            vec2 bp = vec2(p.x + mod(floor(p.y / 0.075), 2.0) * 0.105, p.y), id = floor(bp / vec2(0.21, 0.075));
            vec2 bf = abs(fract(bp / vec2(0.21, 0.075)) - 0.5) * vec2(0.21, 0.075);
            float mortar = 1.0 - (1.0 - smoothstep(0.1 - pw.x, 0.1, bf.x)) * (1.0 - smoothstep(0.0325 - pw.y, 0.0325, bf.y));
            col *= 1.0 + (0.5 * h21(id) - 0.22) * (1.0 - far0);
            col = mix(col, col * 1.5 + 0.03, mortar * (1.0 - far0) * 0.55);
          }
        }
        else if (uSlate > 0.5 && n.y > 0.0 && n.y < 0.95) { // a slate roof: rows of slates, each a little different, darker under every edge
          vec2 hd = normalize(n.xz), p = vec2(dot(vWorld.xz, vec2(-hd.y, hd.x)), vWorld.y / max(length(n.xz), 0.3)), pw = fwidth(p); float far0 = smoothstep(0.03, 0.12, max(pw.x, pw.y));
          float row = floor(p.y / 0.17), qx = p.x / 0.3 + mod(row, 2.0) * 0.5; vec2 id = vec2(floor(qx), row); float fy = fract(p.y / 0.17), fx = min(fract(qx), 1.0 - fract(qx)) * 0.3;
          col *= 1.0 + (0.34 * h21(id) - 0.17) * (1.0 - far0); col *= 1.0 - 0.4 * (1.0 - smoothstep(0.08, 0.16 + pw.y * 6.0, fy)) * (1.0 - far0) - 0.22 * (1.0 - smoothstep(0.006, 0.006 + pw.x, fx)) * (1.0 - far0);
          col *= 0.93 + 0.18 * texture2D(uNoise, p * 0.021).r - 0.1 * smoothstep(0.52, 0.78, texture2D(uNoise, vec2(p.x * 0.07, p.y * 0.008)).a);
        }
        if (vUv.x > -1000.0) {
          vec2 c = vUv / uCell, id = floor(c), f = fract(c);
          float fw = max(fwidth(c.x), fwidth(c.y)) + 1e-4;
          float detail = 1.0 - smoothstep(0.08, 0.35, fw);
          vec2 g = (1.0 - uGlassF) * 0.5;
          vec3 v = normalize(cameraPosition - vWorld); float facing = abs(dot(n, v));
          vec3 tn = abs(n.y) < 0.9 ? normalize(cross(n, vec3(0.0, 1.0, 0.0))) : vec3(1.0, 0.0, 0.0), bn = cross(tn, n);
          tn *= sign(dot(dFdx(vWorld), tn) * dFdx(vUv.x) + dot(dFdy(vWorld), tn) * dFdy(vUv.x) + 1e-9);     // the way u runs
          vec2 slip = vec2(-dot(v, tn), -dot(v, bn)) / max(facing, 0.2);                                       // how the view shifts per metre of depth
          // signed distance (metres) to the pane: negative inside the glass; a thin frame ring around it
          float dx = max(g.x - f.x, f.x - (1.0 - g.x)) * uCell.x;
          float dy = max(g.y * 0.6 - f.y, f.y - (1.0 - g.y * 1.4)) * uCell.y;
          float d = max(dx, dy), fm = fw * max(uCell.x, uCell.y);
          float glass = 1.0 - smoothstep(-fm, fm, d);
          float frame = (1.0 - smoothstep(0.1 - fm, 0.1 + fm, d)) - glass;
          // the pane as seen through the opening: it sits back, so the sides of the opening show at an angle
          vec2 fp = f + slip * uDeep / uCell, lo = vec2(g.x, g.y * 0.6), hi = vec2(1.0 - g.x, 1.0 - g.y * 1.4), pq = (fp - lo) / (hi - lo);
          vec2 pd = (0.5 - abs(pq - 0.5)) * (hi - lo) * uCell; float in2 = smoothstep(-fm, fm, min(pd.x, pd.y));
          vec2 bq = abs(fract(pq * uBars - 0.5) - 0.5) / uBars * (hi - lo) * uCell;
          float bar = max((1.0 - smoothstep(0.025 - fm, 0.025 + fm, bq.x)) * step(1.5, uBars.x), (1.0 - smoothstep(0.025 - fm, 0.025 + fm, bq.y)) * step(1.5, uBars.y));
          float sash = clamp(1.0 - smoothstep(0.05 - fm, 0.05 + fm, min(pd.x, pd.y)) + bar, 0.0, 1.0) * step(0.1, uDeep);
          float solid = step(pq.y, uInfill);
          float r = h21(id + floor(vWorld.y / 500.0));
          vec3 gc = mix(uGlass, uVarCol, step(1.0 - uVar, r)) * (0.9 + 0.2 * h21(id * 1.7));
          float many = max(1.0, floor(4.5 / uRoom.x + 0.5)), group = floor((id.x + 0.5) / many); // the half: 9 / 3 can come out just under 3
          float seed = h21(vec2(group, id.y) * 1.3 + 2.0); vec3 inside = vec3(0.6);
          if (detail > 0.001 && abs(n.y) < 0.9) { // the room behind the pane, a few cells wide
            inside = room(vec2(vUv.x - group * many * uCell.x, f.y * uCell.y) * uRoom / uCell, vec2(many * uRoom.x, uRoom.y), vec3(-dot(v, tn), -dot(v, bn), facing), seed * 57.0);
            gc = mix(gc, inside * uGlass * 1.6, 0.4);
          }
          float clear = glass * in2 * (1.0 - sash) * (1.0 - solid);
          shine = clear * detail * (0.12 + 0.62 * pow(1.0 - facing, 3.0));
          float drop = 1.0 - smoothstep(0.0, 0.25, (1.0 - pq.y) * (hi.y - lo.y) * uCell.y);                      // the lintel's shadow
          gc = mix(mix(gc, uInfillCol, solid), uFrame, sash) * (1.0 - 0.45 * drop * step(0.1, uDeep));
          gc = mix(vCol * (pq.y > 1.0 ? 0.5 : 0.72), gc, in2);
          vec3 near = mix(mix(col, uFrame, frame), gc, glass);
          vec3 far = mix(col, gc, uGlassF.x * uGlassF.y);
          col = mix(far, near, detail);
          float on = uPi > 0.5 ? max(piMask(id), step(0.97, h21(id * 3.1 + 7.0)) * 0.35) : step(1.0 - uLit, h21(vec2(group, id.y) * 3.1 + 7.0));
          float level = uPi > 0.5 ? 1.0 : 0.45 + 0.65 * seed;                                       // rooms differ in brightness and warmth
          emis = mix(vec3(1.0, 0.74, 0.44), vec3(1.0, 0.88, 0.68), uPi > 0.5 ? 0.4 : fract(seed * 7.0)) * on * level * mix(vec3(uGlassF.x * uGlassF.y) * 0.8, inside * 1.3 * clear, detail) * uNight * 1.25;
        }
        vec3 o = lightAt(col, n, vWorld) + emis;
        if (shine > 0.001) o = mix(o, mirror(n, vWorld), shine);
        o = fog(o, vWorld) + vGlow * uNight * vec3(1.0, 0.8, 0.5);
        gl_FragColor = vec4(o, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// one wall quad from a to b ([x, z]), facing outward to the right of a->b when the ring is counter-clockwise
export function wall(a, b, y0, y1, hex, opts = {}) {
  const g = walls([a, b], y0, y1, hex, opts);
  // walls() closes the ring (a->b and b->a); keep only the first quad (6 vertices)
  const keep = (name, k) => { const s = g.attributes[name]; g.setAttribute(name, new THREE.BufferAttribute(s.array.slice(0, 6 * k), k)); };
  keep('position', 3); keep('normal', 3); keep('uv', 2); keep('color', 3); keep('aGlow', 1);
  return g;
}

// give a merge-ready geometry from elsewhere (look.js paint/prep) the uv attribute landmark parts carry
export function withUV(g) {
  if (g.index) g = g.toNonIndexed();
  const n = g.attributes.position.count;
  g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(n * 2).fill(NOGRID), 2));
  if (!g.attributes.aGlow) g.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n), 1));
  if (!g.attributes.color) std(g, '#ffffff');
  return g;
}

// Clear glass you can look through (a real room stands behind it): a faint tint, the sky mirrored at shallow angles.
// Put it on layer 1 (it casts no shadow).
export function clearGlass(ring, y0, y1, { list = null, tint = '#a9c4c6' } = {}) {
  const g = list ? merge(list) : walls(ring, y0, y1, tint, { grid: false });
  const m = new THREE.Mesh(g, glassMat ||= new THREE.ShaderMaterial({
    vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U },
    vertexShader: /* glsl */`varying vec3 vCol, vN, vWorld; void main() { vCol = color; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`${LIGHT}uniform vec3 uSkyMid;
${FOG}${GLASS}
      varying vec3 vCol, vN, vWorld;
      void main() {
        vec3 n = normalize(vN), v = normalize(cameraPosition - vWorld); if (dot(n, v) < 0.0) n = -n;
        float f = pow(1.0 - dot(n, v), 3.0), a = 0.1 + 0.62 * f;
        vec3 c = mix(vCol * (0.25 + 0.5 * (1.0 - uNight)), mirror(n, vWorld), 0.55 + 0.45 * f);
        gl_FragColor = vec4(fog(c, vWorld), a * (1.0 - 0.35 * uNight));
        #include <colorspace_fragment>
      }`,
  }));
  m.layers.set(1); m.renderOrder = 2; return m;
}
let glassMat = null;

// slim uprights (and one rail at each height in `rails`) along a ring: the frame of a glass wall
export function mullions(ring, y0, y1, step, hex, { w = 0.06, d = 0.12, rails = [], skip = null } = {}) {
  const out = [], r = ccw(ring);
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 0.1 || skip?.(a, b)) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, yaw = Math.atan2(-uz, ux), n = Math.max(1, Math.round(L / step));
    for (let k = 0; k < n; k++) out.push(std(boxGeo(w, y1 - y0, d).rotateY(yaw).translate(a[0] + ux * L * k / n, (y0 + y1) / 2, a[1] + uz * L * k / n), hex));
    for (const y of rails) out.push(std(boxGeo(L, w * 1.3, d).rotateY(yaw).translate(a[0] + ux * L / 2, y, a[1] + uz * L / 2), hex));
  }
  return out;
}

// a straight bar from A to B ([x, y, z]), w wide and d deep; `side` is the direction its width points in
export function stick(A, B, w, d, hex, side = [0, 0, 1], glow = 0) {
  const a = new THREE.Vector3(...A), b = new THREE.Vector3(...B), y = b.clone().sub(a), L = y.length(); y.normalize();
  const x = new THREE.Vector3(...side).normalize(), z = new THREE.Vector3().crossVectors(x, y).normalize(); x.crossVectors(y, z);
  return std(boxGeo(w, L, d).applyMatrix4(new THREE.Matrix4().makeBasis(x, y, z).setPosition((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2)), hex, glow);
}

// a sloping surface between two rings of the same outline (the underside of a roof edge)
export function skirt(inner, yi, outer, yo, hex, down = true) {
  const P = [], N = [], UV = []; inner = ccw(inner); outer = ccw(outer);
  for (let i = 0; i < inner.length; i++) {
    const j = (i + 1) % inner.length, q = [[...inner[i], yi], [...outer[i], yo], [...outer[j], yo], [...inner[j], yi]].map(p => new THREE.Vector3(p[0], p[2], p[1]));
    const nn = new THREE.Vector3().crossVectors(q[1].clone().sub(q[0]), q[2].clone().sub(q[0])).normalize(); if ((nn.y > 0) === down) nn.negate();
    for (const k of [0, 1, 2, 0, 2, 3]) { P.push(q[k].x, q[k].y, q[k].z); N.push(nn.x, nn.y, nn.z); UV.push(NOGRID, NOGRID); }
  }
  return tris(P, N, UV, hex);
}
