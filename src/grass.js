// grass.js: tufts of grass around the player, only on lawns, in clumps with ground showing between them. One
// InstancedMesh; the tufts are re-dealt on a jittered grid whenever the player has moved a few metres, and sway in
// slow world-space gusts in the vertex shader. Blade roots take the lawn colour so the edge of the patch disappears.
import * as THREE from 'three';
import { U, LIGHT, FOG } from './look.js';

export function buildGrass({ ground, heightAt, count = 9000, radius = 42 }) {
  const blades = [];
  for (let k = 0; k < 5; k++) { // five blades leaning out from a point
    const a = k / 5 * Math.PI * 2 + 0.3, lean = 0.25, h = 0.22 + (k % 3) * 0.06, w = 0.035;
    const bx = Math.cos(a) * 0.04, bz = Math.sin(a) * 0.04, tx = Math.cos(a) * lean * h, tz = Math.sin(a) * lean * h;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    blades.push(bx - px, 0, bz - pz, bx + px, 0, bz + pz, bx + tx, h, bz + tz);
  }
  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(blades, 3));
  const off = new Float32Array(count * 4); // x, z, scale, shade
  geo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 4));
  geo.instanceCount = 0;
  const mat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { ...U, uBase: { value: new THREE.Color('#6c9a42') }, uTip: { value: new THREE.Color('#a9c860') }, uCenter: { value: new THREE.Vector2() }, uRadius: { value: radius } },
    vertexShader: /* glsl */`
      attribute vec4 aOff; uniform float uTime, uRadius; uniform vec2 uCenter;
      varying float vH, vShade; varying vec3 vWorld;
      void main() {
        float fade = 1.0 - smoothstep(uRadius * 0.7, uRadius, length(aOff.xy - uCenter));
        vec3 p = position * aOff.z * fade;
        float g = sin(uTime * 1.3 + aOff.x * 0.11 + aOff.y * 0.07) * 0.6 + sin(uTime * 3.1 + aOff.x * 0.9) * 0.25;
        p.x += g * position.y * 0.35; p.z += g * position.y * 0.2;
        vec3 wp = vec3(aOff.x, 0.0, aOff.y) + p;
        vH = position.y / 0.34; vShade = aOff.w; vWorld = wp;
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uBase, uTip; varying float vH, vShade; varying vec3 vWorld;
      void main() {
        vec3 c = mix(uBase, uTip, clamp(vH, 0.0, 1.0)) * (0.85 + 0.3 * vShade);
        vec3 n = vec3(0.0, 1.0, 0.0);
        gl_FragColor = vec4(fog(twoTone(c, n, sunShadow(vWorld, n)), vWorld), 1.0);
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
    if (Math.hypot(focus.x - cx, focus.z - cz) < 6) return;
    cx = focus.x; cz = focus.z;
    const cell = Math.sqrt(Math.PI * radius * radius / count) * 0.95;
    let n = 0;
    const i0 = Math.floor((cx - radius) / cell), i1 = Math.floor((cx + radius) / cell), j0 = Math.floor((cz - radius) / cell), j1 = Math.floor((cz + radius) / cell);
    for (let i = i0; i <= i1 && n < count; i++) for (let j = j0; j <= j1 && n < count; j++) {
      const h1 = hash(i, j), h2 = hash(j + 0.5, i - 0.3), x = (i + h1) * cell, z = (j + h2) * cell;
      if ((x - cx) ** 2 + (z - cz) ** 2 > radius * radius) continue;
      const clump = hash(Math.floor(x / 3.1), Math.floor(z / 2.7));
      if (clump < 0.35 || !ground.grass(x, z)) continue; // clumps, with ground between them
      off[n * 4] = x; off[n * 4 + 1] = z; off[n * 4 + 2] = 0.7 + hash(x, z) * 0.9 * clump; off[n * 4 + 3] = hash(z, x);
      n++;
    }
    geo.instanceCount = n;
    geo.attributes.aOff.needsUpdate = true;
  }
  return { mesh, update };
}
