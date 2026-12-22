// lights.js: what shines after dark.
//
// - A light map of the whole campus (one channel, metres to pixels): a warm pool under every street lamp, and a faint
//   spill along the walls of the larger buildings. Every material reads it through lampLight() in look.js, so paths,
//   lawns, people, trees and walls near a lamp are all lit by it, for one texture read per pixel.
// - A soft halo round every lamp head: one draw call of additive points.
import * as THREE from 'three';
import { U } from './look.js';

export function buildLights({ lamps, rings, field, coarse, floods = [] }) { // floods { x, z, r, k }: sports-ground lights, a wide even pool
  const s = coarse ? 0.5 : 1, W = Math.ceil(field.W * s), H = Math.ceil(field.D * s);
  const c = document.createElement('canvas'); c.width = W; c.height = H;
  const ctx = c.getContext('2d', { willReadFrequently: true }), X = x => (x - field.x0) * s, Z = z => (z - field.z0) * s;
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
  ctx.globalCompositeOperation = 'lighter'; ctx.lineJoin = 'round';
  for (const [w, a] of [[11, 0.07], [6, 0.08], [2.5, 0.1]]) { // spill from lit ground floors
    ctx.strokeStyle = `rgba(255,255,255,${a})`; ctx.lineWidth = w * s;
    for (const r of rings) { ctx.beginPath(); r.forEach((p, i) => (i ? ctx.lineTo(X(p[0]), Z(p[1])) : ctx.moveTo(X(p[0]), Z(p[1])))); ctx.closePath(); ctx.stroke(); }
  }
  // the pool of a lamp 5 m up: brightness falls as (1 + r^2/h^2)^-1.5; the map stores its square root (finer darks)
  const R = 15, heads = lamps.map(l => [l.x - Math.sin(l.yaw) * 0.62, l.z - Math.cos(l.yaw) * 0.62]);
  for (const [x, z] of heads) {
    const g = ctx.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), R * s);
    for (let i = 0; i <= 10; i++) { const r = i / 10 * R, v = Math.sqrt((1 + r * r / 25) ** -1.5 * (1 - (r / R) ** 2)); g.addColorStop(i / 10, `rgba(255,255,255,${(v * 0.95).toFixed(3)})`); }
    ctx.fillStyle = g; ctx.fillRect(X(x) - R * s, Z(z) - R * s, 2 * R * s, 2 * R * s);
  }
  for (const { x, z, r, k } of floods) {
    const g = ctx.createRadialGradient(X(x), Z(z), 0, X(x), Z(z), r * s); for (let i = 0; i <= 8; i++) { const t = i / 8; g.addColorStop(t, `rgba(255,255,255,${(k * 0.62 * (1 - t * t) ** 1.5).toFixed(3)})`); }
    ctx.fillStyle = g; ctx.fillRect(X(x) - r * s, Z(z) - r * s, 2 * r * s, 2 * r * s);
  }
  ctx.globalCompositeOperation = 'source-over'; ctx.strokeStyle = '#000'; ctx.lineWidth = 2; ctx.strokeRect(0, 0, W, H); // dark past the edge
  const px = ctx.getImageData(0, 0, W, H).data, d = new Uint8Array(W * H);
  for (let i = 0; i < d.length; i++) d[i] = px[i * 4];
  c.width = c.height = 1;
  const t = new THREE.DataTexture(d, W, H, THREE.RedFormat);
  t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.unpackAlignment = 1; t.needsUpdate = true;
  U.uLampMap.value = t; U.uLampRect.value.set(field.x0, field.z0, W / s, H / s);

  // halos
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(heads.flatMap(([x, z]) => [x, 5.0, z]), 3));
  const mat = new THREE.ShaderMaterial({
    uniforms: { uLamps: U.uLamps, uFog: U.uFog, uPx: { value: 1000 } },
    transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor,
    vertexShader: /* glsl */`
      uniform float uPx, uLamps; uniform vec4 uFog; varying float vA;
      void main() {
        vec4 v = viewMatrix * vec4(position, 1.0);
        float d = length(v.xyz);
        v.xyz *= 1.0 - min(0.5, 0.45 / d);                       // in front of the lamp's own glass
        gl_Position = projectionMatrix * v;
        gl_PointSize = uLamps < 0.02 ? 0.0 : clamp(uPx * 3.6 / d, 5.0, 520.0);
        vA = uLamps * exp(-uFog.x * d * 3.0) * smoothstep(1.0, 4.0, d);
        if (uLamps < 0.02) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      }`,
    fragmentShader: /* glsl */`
      varying float vA;
      void main() {
        float r = length(gl_PointCoord - 0.5) * 2.0;
        float a = (0.7 * exp(-r * r * 90.0) + 0.34 * exp(-r * 4.6)) * (1.0 - smoothstep(0.7, 1.0, r)) * vA;
        if (a < 0.003) discard;
        gl_FragColor = vec4(vec3(1.0, 0.84, 0.58) * a, a);
      }`,
  });
  const halos = new THREE.Points(geo, mat), size = new THREE.Vector2();
  halos.frustumCulled = false; halos.renderOrder = 5; halos.layers.set(2); // layer 2: seen by the eye and the water, never by the sun
  halos.onBeforeRender = (r, sc, cam) => { const rt = r.getRenderTarget(); if (rt) size.set(rt.width, rt.height); else r.getDrawingBufferSize(size); mat.uniforms.uPx.value = size.y * 0.5 * Math.abs(cam.projectionMatrix.elements[5]); mat.uniformsNeedUpdate = true; };
  return halos;
}
