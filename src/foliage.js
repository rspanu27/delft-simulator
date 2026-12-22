// foliage.js: what the trees are made of. A sheet of leaf sprays is drawn at start-up (one square per kind of leaf:
// lime hearts, plane and oak lobes, chestnut hands, poplar, willow, birch, needles). Each species is a trunk with
// branches and bark, and a crown built from a few hundred small cards showing those sprays, lit as one soft mass
// (their normals point out from the crown) round a dark core, so no sky shows straight through the middle.
import * as THREE from 'three';
import { U, LIGHT, FOG } from './look.js';
import { rng } from './geom.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), COLS = 4, ROWS = 2;

// ---- the leaf sheet: red = shade, green = twig, alpha = where the leaf is
const LEAF = {
  heart(c, L) { c.moveTo(0, 0); c.bezierCurveTo(L * 0.55, L * 0.05, L * 0.5, -L * 0.6, 0, -L); c.bezierCurveTo(-L * 0.5, -L * 0.6, -L * 0.55, L * 0.05, 0, 0); },
  lobed(c, L) { c.moveTo(0, 0); for (const [x, y] of [[0.42, -0.08], [0.3, -0.28], [0.56, -0.5], [0.24, -0.58], [0.2, -0.82], [0, -1], [-0.2, -0.82], [-0.24, -0.58], [-0.56, -0.5], [-0.3, -0.28], [-0.42, -0.08]]) c.lineTo(x * L, y * L); c.closePath(); },
  hand(c, L) { for (const a of [-1.5, -0.78, 0, 0.78, 1.5]) { const s = 1 - Math.abs(a) * 0.22, X = (u, v) => [(Math.cos(a) * u - Math.sin(a) * v) * L * s, (Math.sin(a) * u + Math.cos(a) * v) * L * s]; c.moveTo(0, 0); c.quadraticCurveTo(...X(0.24, -0.7), ...X(0, -1)); c.quadraticCurveTo(...X(-0.24, -0.7), 0, 0); } },
  oak(c, L) { c.moveTo(0, 0); for (const s of [1, -1]) { for (let k = 0; k < 4; k++) { const y0 = s > 0 ? -k / 4 : -(4 - k) / 4, y1 = s > 0 ? -(k + 1) / 4 : -(3 - k) / 4, w = 0.2 + 0.16 * Math.sin((s > 0 ? k + 0.6 : 3.4 - k) / 4 * Math.PI); c.quadraticCurveTo(s * w * 1.7 * L, (y0 + y1) / 2 * L, s * (k === 3 && s > 0 ? 0 : 0.1) * L, y1 * L); } } c.closePath(); },
  spade(c, L) { c.moveTo(0, 0); c.lineTo(L * 0.42, -L * 0.22); c.quadraticCurveTo(L * 0.2, -L * 0.7, 0, -L); c.quadraticCurveTo(-L * 0.2, -L * 0.7, -L * 0.42, -L * 0.22); c.closePath(); },
  blade(c, L) { c.moveTo(0, 0); c.quadraticCurveTo(L * 0.13, -L * 0.45, 0, -L); c.quadraticCurveTo(-L * 0.13, -L * 0.45, 0, 0); },
};
const SPRAY = [['heart', 30, 58], ['lobed', 40, 40], ['hand', 46, 30], ['spade', 27, 64], ['blade', 40, 130], ['spade', 19, 78], ['oak', 38, 52], ['needle', 26, 0]]; // shape, size (of 256), how many
function sheet(S) {
  const mk = () => { const c = document.createElement('canvas'); c.width = S * COLS; c.height = S * ROWS; return c.getContext('2d', { willReadFrequently: true }); }, A = mk(), B = mk(), r = rng(7), k0 = S / 256;
  A.fillStyle = 'rgb(150,0,0)'; A.fillRect(0, 0, S * COLS, S * ROWS);
  SPRAY.forEach(([shape, size, count], i) => {
    const ox = (i % COLS) * S, oy = Math.floor(i / COLS) * S, both = f => { for (const c of [A, B]) { c.save(); c.beginPath(); c.rect(ox + 2, oy + 2, S - 4, S - 4); c.clip(); c.translate(ox, oy); c.scale(k0, k0); f(c, c === B); c.restore(); } };
    const twig = (pts, w) => both((c, m) => { c.strokeStyle = m ? '#fff' : 'rgb(70,255,0)'; c.lineWidth = w; c.lineCap = 'round'; c.beginPath(); c.moveTo(...pts[0]); c.quadraticCurveTo(...pts[1], ...pts[2]); c.stroke(); });
    const leaf = (x, y, a, L) => { const g = Math.round(120 + r() * 125); both((c, m) => { c.translate(x, y); c.rotate(a); c.beginPath(); LEAF[shape](c, L); if (m) { c.fillStyle = '#fff'; c.fill(); return; }
      const q = c.createLinearGradient(-L * 0.4, 0, L * 0.4, 0); q.addColorStop(0, `rgb(${g * 0.78 | 0},0,0)`); q.addColorStop(0.5, `rgb(${g},0,0)`); q.addColorStop(1, `rgb(${Math.min(255, g * 1.08) | 0},0,0)`); c.fillStyle = q; c.fill(); c.strokeStyle = `rgb(${g * 0.62 | 0},0,0)`; c.lineWidth = 1; c.stroke(); c.strokeStyle = `rgb(${Math.min(255, g * 1.3) | 0},0,0)`; c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -L * 0.9); c.stroke(); }); };
    if (shape === 'needle') { // a flat spray of a fir branch: ribs with needles on both sides
      const rib = (x0, y0, x1, y1, len) => { const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) / 3.2), a = Math.atan2(y1 - y0, x1 - x0); twig([[x0, y0], [(x0 + x1) / 2, (y0 + y1) / 2], [x1, y1]], 3); for (let k = 0; k <= n; k++) for (const s of [-1, 1]) { const t = k / n, x = x0 + (x1 - x0) * t, y = y0 + (y1 - y0) * t, b = a + s * (0.95 + r() * 0.3), l = len * (0.75 + r() * 0.4) * (1 - t * 0.35), g = 110 + r() * 130 | 0; both((c, m) => { c.strokeStyle = m ? '#fff' : `rgb(${g},0,0)`; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(b) * l, y + Math.sin(b) * l); c.stroke(); }); } };
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { const y = 236 - k * 36, l = 104 * (1 - k * 0.13); rib(128, y, 128 + s * l, y - l * 0.62, size * 0.62); } rib(128, 254, 128, 14, size * 0.7); return;
    }
    if (shape === 'blade') { // willow: strands that hang from the top edge
      for (let s = 0; s < 9; s++) { const x = 24 + s * 26 + r() * 10, x1 = x + (r() - 0.5) * 40, end = 170 + r() * 80; twig([[x, 0], [x, end * 0.5], [x1, end]], 2); for (let t = 0.02; t < 1; t += 0.055) for (const e of [-1, 1]) leaf(x + (x1 - x) * t * t, end * t, Math.PI + e * (0.35 + r() * 0.35), size * (0.75 + r() * 0.4)); } return; }
    const tips = []; for (let s = 0; s < 7; s++) { const a = -Math.PI / 2 + (s - 3) * 0.44 + (r() - 0.5) * 0.2, L = 150 + r() * 70, p = [128 + Math.cos(a) * L * 0.72, 232 + Math.sin(a) * L]; twig([[128, 254], [128 + Math.cos(a) * L * 0.2, 254 + Math.sin(a) * L * 0.55], p], 2.4); tips.push(p); }
    for (let n = 0; n < count; n++) { const q = tips[n % tips.length], t = 0.3 + 0.75 * Math.sqrt(r()), x = 128 + (q[0] - 128) * t + (r() - 0.5) * 46, y = 250 + (q[1] - 250) * t + (r() - 0.5) * 46; leaf(Math.max(size * 0.7, Math.min(256 - size * 0.7, x)), Math.max(size * 0.8, Math.min(250, y)), Math.atan2(x - 128, 262 - y) + (r() - 0.5) * 1.5, size * (0.75 + r() * 0.5)); }
  });
  const a = A.getImageData(0, 0, S * COLS, S * ROWS).data, b = B.getImageData(0, 0, S * COLS, S * ROWS).data; for (let i = 0; i < a.length; i += 4) a[i + 3] = b[i + 3];
  const t = new THREE.DataTexture(new Uint8Array(a.buffer), S * COLS, S * ROWS, THREE.RGBAFormat); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 4; t.flipY = false; t.needsUpdate = true; return t;
}

// ---- the material. aLeaf = (u, v, what): 0 a plain leaf mass (far away), 1 a leaf card, 2.. bark (rough, plane, birch, smooth)
let shared = null;
export function foliageMaterial(coarse = false) {
  return shared ||= new THREE.ShaderMaterial({
    uniforms: { ...U, uLeafTex: { value: sheet(coarse ? 128 : 256) }, uCell: { value: coarse ? 128 : 256 } }, vertexColors: true, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: /* glsl */`
      attribute float aTint; attribute vec3 aLeaf;
      varying vec3 vCol, vN, vWorld, vLeaf;
      uniform float uTime;
      void main() {
        mat4 m = modelMatrix;
        #ifdef USE_INSTANCING
        m = m * instanceMatrix;
        #endif
        vCol = color;
        #ifdef USE_INSTANCING_COLOR
        vCol *= mix(vec3(1.0), instanceColor, aTint);
        #endif
        vLeaf = aLeaf;
        vec4 wp = m * vec4(position, 1.0);
        float h = max(position.y - 2.5, 0.0), g = sin(uTime * 0.9 + wp.x * 0.05 + wp.z * 0.04) * 0.5 + sin(uTime * 2.3 + wp.x * 0.3) * 0.15; // slow gusts
        wp.x += g * h * 0.03; wp.z += g * h * 0.02;
        if (aLeaf.z > 0.5 && aLeaf.z < 1.5) { float f = sin(uTime * 3.1 + position.x * 5.0 + position.z * 4.0 + wp.x); wp.xyz += vec3(f, cos(uTime * 2.7 + position.y * 6.0) * 0.7, -f) * 0.018; } // leaves flutter
        vWorld = wp.xyz; vN = normalize(mat3(m) * normal);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform sampler2D uLeafTex; uniform float uCell;
      varying vec3 vCol, vN, vWorld, vLeaf;
      void main() {
        vec3 n = normalize(vN), alb = vCol; float alpha = 1.0, through = 0.0;
        if (vLeaf.z > 0.5 && vLeaf.z < 1.5) {
          vec4 t = texture2D(uLeafTex, vLeaf.xy);
          vec2 d = fwidth(vLeaf.xy) * vec2(${COLS}.0, ${ROWS}.0) * uCell; float lod = log2(max(max(d.x, d.y), 1.0)), cut = mix(0.5, 0.28, clamp(lod / 4.0, 0.0, 1.0));
          alpha = clamp((t.a - cut) / max(fwidth(t.a), 0.02) + 0.5, 0.0, 1.0);
          if (alpha < 0.12) discard;
          alb *= mix(0.45 + 0.85 * t.r, 0.95, clamp(lod / 5.0, 0.0, 1.0)); alb = mix(alb, vec3(0.2, 0.15, 0.1), t.g * 0.75 * (1.0 - clamp(lod / 3.0, 0.0, 1.0)));
          through = 1.0;
        } else if (vLeaf.z < 0.5) { // a leaf mass seen from far off, or the dark heart of a crown
          if (!gl_FrontFacing) discard;
          vec3 a = abs(n);
          float l = (texture2D(uNoise, vWorld.xz * 2.4).a * a.y + texture2D(uNoise, vWorld.xy * 2.4).a * a.z + texture2D(uNoise, vWorld.zy * 2.4).a * a.x) / (a.x + a.y + a.z), m = texture2D(uNoise, vWorld.xz * 0.35 + vWorld.y * 0.2).g;
          l = smoothstep(0.25, 0.75, l); alb *= 0.55 + 0.75 * l * (0.7 + 0.6 * m); alb = mix(alb, alb * vec3(1.08, 1.05, 0.8), smoothstep(0.55, 0.8, l));
        } else { // bark
          if (!gl_FrontFacing) n = -n;
          float near = 1.0 - smoothstep(14.0, 60.0, length(vWorld - cameraPosition)); vec2 p = vLeaf.xy;
          if (vLeaf.z < 2.5) { float f = texture2D(uNoise, vec2(p.x * 0.95, p.y * 0.16)).a * 0.65 + texture2D(uNoise, vec2(p.x * 2.6 + 0.4, p.y * 0.5)).g * 0.35; alb *= mix(1.0, 0.45 + 1.05 * smoothstep(0.32, 0.62, f), near); }
          else if (vLeaf.z < 3.5) { float f = texture2D(uNoise, p * vec2(0.5, 0.34)).g, g = texture2D(uNoise, p * vec2(0.8, 0.55) + 0.37).r; alb = mix(alb, vec3(0.42, 0.4, 0.27), smoothstep(0.5, 0.53, f)); alb = mix(alb, vec3(0.62, 0.6, 0.46), smoothstep(0.55, 0.57, g)); alb *= 0.9 + 0.2 * texture2D(uNoise, p * 3.0).a; }
          else if (vLeaf.z < 4.5) { float f = texture2D(uNoise, vec2(p.x * 0.35, p.y * 2.1)).a, b = texture2D(uNoise, p * vec2(0.5, 0.28)).g; alb = mix(alb, vec3(0.1, 0.095, 0.09), max(smoothstep(0.62, 0.68, f) * near, smoothstep(0.6, 0.66, b + max(0.0, 1.2 - p.y) * 0.12))); }
          else alb *= 0.86 + 0.28 * texture2D(uNoise, vec2(p.x * 1.4, p.y * 0.4)).a;
        }
        vec3 c = lightAt(alb, n, vWorld);
        if (through > 0.5) { vec3 v = normalize(vWorld - cameraPosition); c += alb * vec3(1.15, 1.2, 0.35) * uSunTint * (1.0 - uNight) * pow(max(dot(v, uSunDir), 0.0), 3.0) * 0.45; } // the sun behind the leaves
        gl_FragColor = vec4(fog(c, vWorld), alpha);
        #include <colorspace_fragment>
      }`,
  });
}

// ---- geometry
class Mesh { // a little triangle bag
  constructor() { this.p = []; this.n = []; this.c = []; this.t = []; this.l = []; }
  v(p, n, c, t, l) { this.p.push(p.x, p.y, p.z); this.n.push(n.x, n.y, n.z); this.c.push(c[0], c[1], c[2]); this.t.push(t); this.l.push(...l); }
  geo() { const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n)); f('position', this.p, 3); f('normal', this.n, 3); f('color', this.c, 3); f('aTint', this.t, 1); f('aLeaf', this.l, 3); g.computeBoundingSphere(); return g; }
  // a bending, tapering tube through the points: trunk or branch
  tube(pts, r0, r1, col, bark, sides) {
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + pts[i].distanceTo(pts[i - 1]));
    const ring = pts.map((q, i) => { const d = V(0, 0, 0).subVectors(pts[Math.min(pts.length - 1, i + 1)], pts[Math.max(0, i - 1)]).normalize(), a = V(1, 0, 0).addScaledVector(d, -d.x).normalize(), b = V(0, 0, 0).crossVectors(d, a), r = r0 + (r1 - r0) * L[i] / L.at(-1); return Array.from({ length: sides + 1 }, (_, k) => { const t = k / sides * Math.PI * 2, n = a.clone().multiplyScalar(Math.cos(t)).addScaledVector(b, Math.sin(t)), flare = i === 0 && r0 > 0.15 ? 1.35 + 0.18 * Math.sin(t * 3) : 1; return { p: q.clone().addScaledVector(n, r * flare), n, u: t * Math.max(r0, 0.12), v: L[i] + q.y * 0.01 }; }); });
    for (let i = 1; i < ring.length; i++) for (let k = 0; k < sides; k++) for (const [a, b] of [[i - 1, k], [i - 1, k + 1], [i, k + 1], [i - 1, k], [i, k + 1], [i, k]]) { const q = ring[a][b]; this.v(q.p, q.n, col, 0, [q.u, q.v, bark]); }
  }
  // a leaf mass: an uneven ball (far trees, cores, shadows)
  lump(c, r, detail, shade, tint, mid) {
    const g = new THREE.IcosahedronGeometry(1, detail).toNonIndexed(), a = g.attributes.position, q = V(0, 0, 0);
    for (let i = 0; i < a.count; i++) { q.fromBufferAttribute(a, i); const h = Math.sin(Math.round(q.x * 97) * 12.9 + Math.round(q.y * 61) * 78.2 + Math.round(q.z * 43) * 37.7) * 43758.5, k = 0.84 + 0.28 * (h - Math.floor(h)); const w = V(c.x + q.x * k * r.x, c.y + q.y * k * r.y, c.z + q.z * k * r.z), n = w.clone().sub(mid).normalize(), s = shade * (0.8 + 0.28 * (q.y * 0.5 + 0.5)); this.v(w, n, [s * tint[0], s * tint[1], s * tint[2]], 1, [0, 0, 0]); }
  }
  card(c, right, up, w, h, cell, normal, col, bendy = 0.45) {
    const u0 = (cell % COLS) / COLS, v0 = Math.floor(cell / COLS) / ROWS, e = 0.012, P = (a, b) => c.clone().addScaledVector(right, a * w / 2).addScaledVector(up, b * h / 2), N = (a, b) => normal.clone().addScaledVector(right, a * bendy).addScaledVector(up, b * bendy).normalize();
    for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) this.v(P(a, b), N(a, b), col, 1, [u0 + (e + (a + 1) / 2 * (1 - 2 * e)) / COLS, v0 + (e + (1 - b) / 2 * (1 - 2 * e)) / ROWS, 1]);
  }
}

// species: trunk height and radius, bark, leaf cell, lobes of the crown [x, y, z, rx, ry, rz], card size, tint
const R3 = (x, y, z, rx, ry = rx, rz = rx) => ({ c: V(x, y, z), r: V(rx, ry, rz) });
export const SPECIES = [
  { name: 'lime', h: 3.0, r: 0.21, bark: 2, wood: [0.33, 0.28, 0.22], cell: 0, size: 1.25, tint: [1, 1, 0.95], lobes: [R3(0, 6.0, 0, 2.5, 2.9), R3(1.4, 4.7, 0.8, 1.8, 1.6), R3(-1.4, 4.9, -0.7, 1.8, 1.7), R3(0.3, 4.6, -1.6, 1.6, 1.4), R3(-0.3, 8.1, 0.3, 1.6, 1.7)] },
  { name: 'plane', h: 3.2, r: 0.27, bark: 3, wood: [0.47, 0.42, 0.33], cell: 1, size: 1.45, tint: [1.06, 1.05, 0.88], lobes: [R3(1.9, 5.8, 0.3, 2.2, 1.7), R3(-1.6, 6.1, 1.2, 2.2, 1.7), R3(-0.5, 5.7, -2.0, 2.1, 1.6), R3(0.2, 7.4, 0.1, 2.2, 1.7)] },
  { name: 'chestnut', h: 2.4, r: 0.25, bark: 2, wood: [0.3, 0.25, 0.21], cell: 2, size: 1.4, tint: [0.84, 0.92, 0.84], lobes: [R3(0, 5.0, 0, 2.9, 2.6), R3(1.2, 3.9, 0.9, 1.9, 1.5), R3(-1.2, 4.0, -0.9, 1.9, 1.5), R3(0, 7.2, 0, 1.9, 1.7)] },
  { name: 'poplar', h: 3.2, r: 0.2, bark: 5, wood: [0.42, 0.4, 0.34], cell: 3, size: 1.1, airy: 0.6, tint: [1, 1.03, 0.9], lobes: [R3(0, 4.9, 0, 1.45, 2.3), R3(0.2, 7.6, 0.1, 1.5, 2.3), R3(-0.1, 10.0, -0.1, 1.15, 2.1)] },
  { name: 'willow', h: 2.4, r: 0.29, bark: 2, wood: [0.36, 0.32, 0.25], cell: 4, size: 1.35, hang: true, tint: [1.1, 1.12, 0.78], lobes: [R3(0, 5.2, 0, 2.9, 2.3), R3(1.5, 4.7, 0.8, 1.8, 1.6), R3(-1.4, 4.8, -0.9, 1.8, 1.6)] },
  { name: 'birch', h: 3.0, r: 0.13, bark: 4, wood: [0.86, 0.85, 0.8], cell: 5, size: 1.0, airy: 0.62, tint: [1.1, 1.1, 0.8], lobes: [R3(0, 5.2, 0, 1.7, 2.2), R3(0.3, 7.6, 0.1, 1.35, 1.9), R3(-0.6, 4.2, 0.5, 1.2, 1.2)] },
  { name: 'oak', h: 2.6, r: 0.3, bark: 2, wood: [0.29, 0.25, 0.2], cell: 6, size: 1.35, tint: [0.92, 0.94, 0.8], lobes: [R3(0, 5.6, 0, 2.5, 2.2), R3(2.0, 5.0, 0.5, 1.8, 1.4), R3(-1.8, 5.1, -0.9, 1.9, 1.5), R3(-0.3, 4.7, 2.0, 1.7, 1.3), R3(0.4, 5.0, -1.9, 1.7, 1.4), R3(0, 7.5, 0, 1.6, 1.3)] },
  { name: 'conifer', h: 9.6, r: 0.2, bark: 2, wood: [0.29, 0.22, 0.18], cell: 7, size: 1.3, needles: true, tint: [1, 1, 1], lobes: [] },
];
export const CONIFER = 7;

// level 2: close up; 1: a street away; 0: far off (plain masses); -1: the shape that casts the shadow
export function tree(sp, level) {
  const M = new Mesh(), r = rng(sp.name.length * 131 + sp.cell * 17 + 5), up = V(0, 1, 0), close = level === 2, sides = close ? 9 : level === 1 ? 6 : 4;
  const mid = sp.needles ? V(0, 4, 0) : sp.lobes.reduce((a, l) => a.addScaledVector(l.c, 1 / sp.lobes.length), V(0, 0, 0)).add(V(0, -0.7, 0));
  if (sp.needles) {
    M.tube([V(0, -0.1, 0), V(0, 3, 0), V(0, sp.h, 0)], sp.r, 0.03, sp.wood, sp.bark, sides); const reach = h => 2.35 * Math.pow(Math.max(0, 1 - h / 10.1), 0.85);
    if (level < 1) { for (const h of [1.0, 3.3, 5.6, 7.7]) { const R = reach(h) * (level < 0 ? 0.82 : 1), g = new THREE.ConeGeometry(R, 3.2, 7, 1, true).toNonIndexed().translate(0, h + 1.55, 0), a = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < a.count; i++) { const k = 0.7 + 0.35 * a.getY(i) / 10; M.v(V(a.getX(i), a.getY(i), a.getZ(i)), V(n.getX(i), n.getY(i), n.getZ(i)), [k, k, k], 1, [0, 0, 0]); } } return M.geo(); }
    { const g = new THREE.ConeGeometry(1.25, 8.6, 7, 1, true).toNonIndexed().translate(0, 5.3, 0), a = g.attributes.position, n = g.attributes.normal; for (let i = 0; i < a.count; i++) M.v(V(a.getX(i), a.getY(i), a.getZ(i)), V(n.getX(i), n.getY(i), n.getZ(i)), [0.4, 0.4, 0.4], 1, [0, 0, 0]); }
    let turn = 0; for (let h = 1.0; h < 9.7; h += close ? 0.42 : 0.95) { const R = reach(h), n = Math.max(3, Math.round((close ? 5 : 3.4) * (0.5 + R / 2))); for (let k = 0; k < n; k++) { const a = turn + k / n * Math.PI * 2 + (r() - 0.5) * 0.5, o = V(Math.cos(a), 0, Math.sin(a)), dir = o.clone().multiplyScalar(0.93).addScaledVector(up, -0.36 + h * 0.035 + (r() - 0.5) * 0.12).normalize(), side = V(-Math.sin(a), 0, Math.cos(a)), len = R * (0.95 + r() * 0.2) + 0.25, w = len * (close ? 0.85 : 1.25), s = (0.72 + 0.34 * h / 10) * (0.86 + r() * 0.26); const c = V(0, h, 0).addScaledVector(dir, len / 2), nn = V(0, 0.75, 0).addScaledVector(o, 0.65).normalize(); side.addScaledVector(up, (r() - 0.5) * 0.7).normalize(); M.card(c, side, dir, w, len, sp.cell, nn, [s, s, s], 0.3); } turn += 1.1; }
    return M.geo();
  }
  // trunk, then a branch into every lobe
  const top = sp.lobes.reduce((a, l) => (l.c.y > a.c.y ? l : a)), lean = V((r() - 0.5) * 0.3, 0, (r() - 0.5) * 0.3), fork = V(lean.x * 0.6, sp.h, lean.z * 0.6);
  M.tube([V(0, -0.1, 0), V(lean.x * 0.2, sp.h * 0.45, lean.z * 0.3), fork, V((fork.x + top.c.x) / 2, (sp.h + top.c.y) / 2, (fork.z + top.c.z) / 2), top.c.clone().add(V(0, top.r.y * 0.4, 0))], sp.r, 0.035, sp.wood, sp.bark, sides);
  if (level > 0) { const n = close ? 3 : 1; for (const l of sp.lobes) for (let k = 0; k < n; k++) { const from = V(fork.x, sp.h * (0.8 + 0.12 * k + r() * 0.1) + Math.max(0, l.c.y - 5.5) * 0.5, fork.z), to = l.c.clone().add(V((r() - 0.5) * l.r.x * 1.3, (r() - 0.2) * l.r.y * 0.7, (r() - 0.5) * l.r.z * 1.3)), m = from.clone().lerp(to, 0.5).add(V(0, 0.25, 0)); M.tube(close ? [from, m, to] : [from, to], sp.r * 0.38, 0.02, sp.wood, sp.bark, close ? 5 : 3); } }
  if (level < 1) { for (const l of sp.lobes) M.lump(l.c, level < 0 ? l.r.clone().multiplyScalar(0.86) : l.r.clone().multiplyScalar(1.04), 1, 1, sp.tint, mid); if (sp.hang && level < 1) M.lump(V(0, 3.6, 0), V(3.0, 1.6, 3.0), 1, 0.9, sp.tint, mid); return M.geo(); }
  for (const l of sp.lobes) M.lump(l.c, l.r.clone().multiplyScalar(sp.airy || 0.74), close ? 1 : 0, 0.42, sp.tint, mid);
  const area = l => (l.r.x * l.r.y + l.r.y * l.r.z + l.r.x * l.r.z) / 3, total = sp.lobes.reduce((a, l) => a + area(l), 0), size = sp.size * (close ? 1 : 1.75), N = Math.round(total * (close ? 27 : 7.5) / (sp.size * sp.size)) , inside = (p, self) => sp.lobes.some(l => l !== self && ((p.x - l.c.x) / l.r.x) ** 2 + ((p.y - l.c.y) / l.r.y) ** 2 + ((p.z - l.c.z) / l.r.z) ** 2 < 0.55);
  for (const l of sp.lobes) { const n = Math.round(N * area(l) / total); for (let i = 0; i < n; i++) {
    const y = 1 - 2 * (i + 0.5) / n, a = i * 2.39996 + r() * 0.4, q = Math.sqrt(1 - y * y), d = V(Math.cos(a) * q, y, Math.sin(a) * q), deep = r(), k = 0.7 + 0.32 * Math.sqrt(deep), c = V(l.c.x + d.x * l.r.x * k, l.c.y + d.y * l.r.y * k, l.c.z + d.z * l.r.z * k);
    if (inside(c, l) || (sp.hang && d.y < -0.35)) continue;
    const out = c.clone().sub(mid).normalize(), nrm = out.clone().multiplyScalar(0.7).addScaledVector(d, 0.45).normalize(), face = d.clone().add(V((r() - 0.5) * 1.7, (r() - 0.5) * 1.7, (r() - 0.5) * 1.7)).normalize(), u = (sp.hang ? V(0, 1, 0).addScaledVector(d, 0.25) : d.clone().multiplyScalar(0.5).add(V((r() - 0.5) * 1.2, 0.35, (r() - 0.5) * 1.2))); u.addScaledVector(face, -u.dot(face)).normalize(); const rt = V(0, 0, 0).crossVectors(u, face).normalize();
    const s = (0.66 + 0.3 * deep) * (0.82 + 0.26 * (d.y * 0.5 + 0.5)) * (0.86 + r() * 0.28), z = size * (0.85 + r() * 0.35), warm = 0.94 + r() * 0.14;
    M.card(c, rt, u, z, sp.hang ? z * 1.25 : z, sp.cell, nrm, [s * warm * sp.tint[0], s * sp.tint[1], s * sp.tint[2] * (2 - warm)]);
  } }
  if (sp.hang) { const n = close ? 90 : 26; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 * 3 + r() * 0.3, R = 2.1 + r() * 1.35, o = V(Math.cos(a), 0, Math.sin(a)), hgt = (close ? 2.5 : 3.0) * (0.8 + r() * 0.5), y0 = 4.9 + r() * 0.8, rt = V(-Math.sin(a), 0, Math.cos(a)).addScaledVector(o, (r() - 0.5) * 1.1).normalize(), s = 0.72 + r() * 0.3; M.card(V(o.x * R, Math.max(y0 - hgt / 2, 0.9 + hgt / 2), o.z * R), rt, up, close ? 1.25 : 2.2, hgt, sp.cell, o.clone().add(V(0, 0.35, 0)).normalize(), [s * sp.tint[0], s * sp.tint[1], s * sp.tint[2]]); } }
  return M.geo();
}
