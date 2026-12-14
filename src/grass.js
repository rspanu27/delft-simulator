// grass.js: a dense lawn of real blades around the player, only on lawns. One instanced mesh of tufts (seven tapered,
// curved blades each), dealt evenly on a jittered grid that is re-dealt whenever the player has moved a few metres;
// further out the tufts thin and shrink into the painted lawn so there is no visible edge. Blades sway in slow
// world-space gusts, darken toward the roots, vary from deep green to a few dry straw tips, and glow a little when
// the sun is behind them.
import * as THREE from 'three';
import { U, LIGHT, FOG } from './look.js';

const BLADES = 7, SEG = 3; // segments per blade: a curved, tapering strip

export function buildGrass({ ground, count = 9000, radius = 42 }) {
  const P = [], H = [], S = [];
  for (let k = 0; k < BLADES; k++) {
    const a = k / BLADES * Math.PI * 2 + (k % 2) * 0.9, r = 0.03 + (k % 3) * 0.035;
    const bx = Math.cos(a) * r, bz = Math.sin(a) * r;                        // root
    const h = 0.16 + ((k * 7) % 5) * 0.035, lean = 0.18 + ((k * 3) % 4) * 0.08, w = 0.016 + (k % 2) * 0.006;
    const dx = Math.cos(a + 0.6), dz = Math.sin(a + 0.6);                    // which way it bends
    const px = -dz * w, pz = dx * w;                                         // across the blade
    const at = t => [bx + dx * lean * h * t * t, h * t, bz + dz * lean * h * t * t]; // curve: bends more toward the tip
    for (let i = 0; i < SEG; i++) {
      const t0 = i / SEG, t1 = (i + 1) / SEG, w0 = 1 - t0 * 0.85, w1 = 1 - t1 * 0.85;
      const [x0, y0, z0] = at(t0), [x1, y1, z1] = at(t1);
      const q = i === SEG - 1
        ? [[x0 - px * w0, y0, z0 - pz * w0], [x0 + px * w0, y0, z0 + pz * w0], [x1, y1, z1]]   // pointed tip
        : [[x0 - px * w0, y0, z0 - pz * w0], [x0 + px * w0, y0, z0 + pz * w0], [x1 + px * w1, y1, z1 + pz * w1],
           [x0 - px * w0, y0, z0 - pz * w0], [x1 + px * w1, y1, z1 + pz * w1], [x1 - px * w1, y1, z1 - pz * w1]];
      for (const v of q) { P.push(...v); H.push(v[1] / h); S.push(k / BLADES); }
    }
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('aH', new THREE.Float32BufferAttribute(H, 1));            // 0 at the root, 1 at the tip
  geo.setAttribute('aBlade', new THREE.Float32BufferAttribute(S, 1));
  const off = new Float32Array(count * 4); // x, z, scale, random
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uRoot: { value: new THREE.Color('#2f4a1c') }, uMid: { value: new THREE.Color('#5d8a35') }, uTip: { value: new THREE.Color('#8fb24f') },
      uDry: { value: new THREE.Color('#b8ab6a') }, uCenter: { value: new THREE.Vector2() }, uRadius: { value: radius } },
    vertexShader: /* glsl */`
      attribute vec4 aOff; attribute float aH, aBlade; uniform float uTime, uRadius; uniform vec2 uCenter;
      varying float vH, vRand, vBlade; varying vec3 vWorld;
      void main() {
        float d = length(aOff.xy - uCenter);
        float fade = 1.0 - smoothstep(uRadius * 0.55, uRadius, d);          // shrink into the painted lawn
        float rot = aOff.w * 6.2832, c = cos(rot), s = sin(rot);
        vec3 p = vec3(c * position.x - s * position.z, position.y, s * position.x + c * position.z) * aOff.z;
        p.y *= fade;
        float g = sin(uTime * 1.2 + aOff.x * 0.09 + aOff.y * 0.06) * 0.6 + sin(uTime * 2.7 + aOff.x * 0.8 + aBlade * 3.0) * 0.25;
        p.x += g * aH * aH * 0.07; p.z += g * aH * aH * 0.045;
        vec3 wp = vec3(aOff.x, 0.0, aOff.y) + p;
        vH = aH; vRand = fract(aOff.w * 13.7 + aBlade * 5.3); vBlade = aBlade; vWorld = wp;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uRoot, uMid, uTip, uDry; varying float vH, vRand, vBlade; varying vec3 vWorld;
      void main() {
        vec3 c = mix(uRoot, uMid, smoothstep(0.0, 0.45, vH));
        c = mix(c, uTip, smoothstep(0.45, 1.0, vH) * (0.5 + 0.5 * vRand));
        float patchy = texture2D(uNoise, vWorld.xz * 0.06).g;                 // the lawn varies in metre-sized patches
        c *= 0.82 + 0.36 * patchy;
        c = mix(c, uDry, step(0.93, vRand) * smoothstep(0.3, 1.0, vH) * 0.8); // a few dry blades
        vec3 n = vec3(0.0, 1.0, 0.0);
        vec3 col = twoTone(c, n, sunShadow(vWorld, n));
        // backlight: blades glow when you look toward the sun through them
        vec3 v = normalize(vWorld - cameraPosition);
        col += c * uSunTint * 0.35 * vH * pow(max(dot(v, uSunDir), 0.0), 3.0) * (1.0 - uNight);
        gl_FragColor = vec4(fog(col, vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false; mesh.layers.set(1);
  let cx = 1e9, cz = 1e9;
  const hash = (x, z) => { const v = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return v - Math.floor(v); };
  function update(focus, enabled = true) {
    mesh.visible = enabled;
    if (!enabled) return;
    mat.uniforms.uCenter.value.set(focus.x, focus.z);
    if (Math.hypot(focus.x - cx, focus.z - cz) < 4) return;
    cx = focus.x; cz = focus.z;
    // denser near the player: the grid cell grows with distance (rings of cells), so the budget goes where you look
    let n = 0;
    const near = Math.sqrt(Math.PI * (radius * 0.5) ** 2 / (count * 0.62)); // ~62% of tufts inside half the radius
    for (const [r0, r1, cell] of [[0, radius * 0.5, near], [radius * 0.5, radius, near * 1.7]]) {
      const i0 = Math.floor((cx - r1) / cell), i1 = Math.floor((cx + r1) / cell), j0 = Math.floor((cz - r1) / cell), j1 = Math.floor((cz + r1) / cell);
      for (let i = i0; i <= i1 && n < count; i++) for (let j = j0; j <= j1 && n < count; j++) {
        const x = (i + hash(i, j)) * cell, z = (j + hash(j + 0.5, i - 0.3)) * cell, d2 = (x - cx) ** 2 + (z - cz) ** 2;
        if (d2 < r0 * r0 || d2 > r1 * r1 || !ground.grass(x, z)) continue;
        off[n * 4] = x; off[n * 4 + 1] = z; off[n * 4 + 2] = (0.75 + hash(x, z) * 0.6) * (cell / near) ** 0.5; off[n * 4 + 3] = hash(z, x);
        n++;
      }
    }
    geo.instanceCount = n;
    geo.attributes.aOff.needsUpdate = true;
  }
  return { mesh, update };
}
