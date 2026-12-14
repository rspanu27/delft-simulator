// kit.js: small modelling helpers shared by the landmark builders.
//
// Every part is a non-indexed geometry with the same attributes (position, normal, color, uv, aGlow) so parts merge
// into one mesh per material. Two materials per landmark at most:
//   - the shared solid material (look.js) for plain parts;
//   - gridMaterial(): a curtain-wall shader that draws window cells from uv in metres (u along the wall, v up),
//     so a 90 m glass tower costs a few triangles, not thousands. uv.x < -1000 means "no grid" (plain colour).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { U, LIGHT, FOG } from '../look.js';
import { clipConvex, corridorQuad, passageInteriors } from '../geom.js';

export const NOGRID = -9999;

export function std(g, hex, glow = 0, keepUV = false) {
  if (g.index) g = g.toNonIndexed();
  const n = g.attributes.position.count, c = new THREE.Color(hex), col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) col.set([c.r, c.g, c.b], i * 3);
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
// passages: { list, base } (see geom.js): where a road runs through, that stretch of wall starts at the headroom.
export function walls(ring, y0, y1, hex, { grid = true, gridY = y0, uOffset = 0, passages = null } = {}) {
  if (ring.length > 2) ring = ccw(ring);
  const P = [], N = [], UV = [];
  let u = uOffset;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.05) continue;
    const n = outward(a, b);
    const cuts = [];
    for (const p of passages?.list || []) { const c = clipConvex(a[0], a[1], b[0], b[1], corridorQuad(p)); if (c && c[1] - c[0] > 1e-4) cuts.push([...c, passages.base + p.clear]); }
    cuts.sort((x, y) => x[0] - y[0]);
    const pieces = []; let t = 0;
    for (const [c0, c1, yc] of cuts) { if (c0 > t) pieces.push([t, c0, y0]); pieces.push([Math.max(t, c0), c1, Math.max(y0, yc)]); t = Math.max(t, c1); }
    if (t < 1) pieces.push([t, 1, y0]);
    for (const [t0, t1, ys] of pieces) {
      if (ys >= y1 - 0.01 || t1 - t0 < 1e-4) continue;
      const pa = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], pb = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
      const v0 = ys - gridY, v1 = y1 - gridY, ua = u + L * t0, ub = u + L * t1;
      const q = [[pa[0], ys, pa[1], ua, v0], [pb[0], ys, pb[1], ub, v0], [pb[0], y1, pb[1], ub, v1], [pa[0], y1, pa[1], ua, v1]];
      for (const k of [0, 1, 2, 0, 2, 3]) { P.push(q[k][0], q[k][1], q[k][2]); N.push(...n); UV.push(grid ? q[k][3] : NOGRID, grid ? q[k][4] : NOGRID); }
    }
    u += Math.ceil(L / 0.01) * 0.01;
  }
  return tris(P, N, UV, hex);
}

// The inside of each passage through a landmark: side walls (both faces) and a ceiling.
export function passageParts(rings, list, foot, base, hex) {
  const out = [];
  for (const p of passageInteriors(rings, list || [])) {
    const yc = base + p.clear;
    for (const s of p.sides) { out.push(walls([s.a, s.b], foot, yc, hex, { grid: false }), walls([s.b, s.a], foot, yc, hex, { grid: false })); }
    for (const q of p.ceil) out.push(cap([q], yc, '#6f6b65', true));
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
// frame/glass colours; optional per-cell tint variety (a few coloured panels, like the EEMCS tower).
export function gridMaterial({ cell = [1.8, 3.6], glass = [0.85, 0.7], frameHex = '#d8dadb', glassHex = '#46586a', variety = 0.0, varietyHex = '#7a5a8a', lit = 0.35, side = THREE.FrontSide, pi = false } = {}) {
  return new THREE.ShaderMaterial({
    vertexColors: true, side,
    uniforms: { ...U, uCell: { value: new THREE.Vector2(...cell) }, uGlassF: { value: new THREE.Vector2(...glass) },
      uFrame: { value: new THREE.Color(frameHex) }, uGlass: { value: new THREE.Color(glassHex) }, uVar: { value: variety },
      uVarCol: { value: new THREE.Color(varietyHex) }, uLit: { value: lit }, uPi: { value: pi ? 1 : 0 } },
    vertexShader: /* glsl */`
      attribute float aGlow;
      varying vec3 vCol, vN, vWorld; varying vec2 vUv; varying float vGlow;
      void main() {
        vCol = color; vUv = uv; vGlow = aGlow;
        vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz;
        vN = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec2 uCell, uGlassF; uniform vec3 uFrame, uGlass, uVarCol, uSkyMid; uniform float uVar, uLit, uPi;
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
        vec3 col = vCol, emis = vec3(0.0);
        if (vUv.x > -1000.0) {
          vec2 c = vUv / uCell, id = floor(c), f = fract(c);
          float fw = max(fwidth(c.x), fwidth(c.y)) + 1e-4;
          float detail = 1.0 - smoothstep(0.08, 0.35, fw);
          vec2 g = (1.0 - uGlassF) * 0.5;
          // signed distance (metres) to the pane: negative inside the glass; a thin frame ring around it
          float dx = max(g.x - f.x, f.x - (1.0 - g.x)) * uCell.x;
          float dy = max(g.y * 0.6 - f.y, f.y - (1.0 - g.y * 1.4)) * uCell.y;
          float d = max(dx, dy), fm = fw * max(uCell.x, uCell.y);
          float glass = 1.0 - smoothstep(-fm, fm, d);
          float frame = (1.0 - smoothstep(0.1 - fm, 0.1 + fm, d)) - glass;
          float r = h21(id + floor(vWorld.y / 500.0));
          vec3 gc = mix(uGlass, uVarCol, step(1.0 - uVar, r)) * (0.9 + 0.2 * h21(id * 1.7));
          vec3 v = normalize(cameraPosition - vWorld);
          gc = mix(gc, uSkyMid * 0.8, 0.35 * pow(1.0 - abs(dot(n, v)), 2.0));
          vec3 near = mix(mix(col, uFrame, frame), gc, glass);
          vec3 far = mix(col, gc, uGlassF.x * uGlassF.y);
          col = mix(far, near, detail);
          float on = uPi > 0.5 ? max(piMask(id), step(0.97, h21(id * 3.1 + 7.0)) * 0.35) : step(1.0 - uLit, h21(id * 3.1 + 7.0));
          emis = vec3(1.0, 0.8, 0.52) * on * mix(uGlassF.x * uGlassF.y, glass, detail) * uNight * 1.25;
        }
        vec3 o = fog(twoTone(col, n, sunShadow(vWorld, n)), vWorld) + emis + vGlow * uNight * vec3(1.0, 0.8, 0.5);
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
