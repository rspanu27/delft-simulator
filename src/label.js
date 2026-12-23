// label.js: flat lettering and pictures drawn on a canvas and hung in the world (signs, a scoreboard), lit like
// everything else. label(text, height, options) returns a mesh whose front faces +z, its middle at the origin.
import * as THREE from 'three';
import { U, LIGHT, FOG } from './look.js';

export function panelMaterial(texture, glow = 0) {
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uMap: { value: texture }, uGlow: { value: glow } }, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2,
    vertexShader: /* glsl */`varying vec2 vUv; varying vec3 vN, vWorld; void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG} uniform sampler2D uMap; uniform float uGlow; varying vec2 vUv; varying vec3 vN, vWorld;
      void main() { vec4 t = texture2D(uMap, vUv); if (t.a < 0.02) discard; vec3 c = mix(lightAt(t.rgb, normalize(vN), vWorld), t.rgb, uGlow * max(uNight, 0.6)); gl_FragColor = vec4(fog(c, vWorld), t.a); #include <colorspace_fragment>
      }`.replace('gl_FragColor = vec4(fog(c, vWorld), t.a); #include', 'gl_FragColor = vec4(fog(c, vWorld), t.a);\n      #include'),
  });
}
export function canvasPanel(w, h, draw, { px = 128, glow = 0 } = {}) { // draw(ctx, width, height) in pixels
  px = Math.min(px, 2048 / w, 1024 / h); // long lettering: coarser, not cut off
  const c = document.createElement('canvas'); c.width = Math.ceil(w * px); c.height = Math.ceil(h * px);
  const ctx = c.getContext('2d'); draw(ctx, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), panelMaterial(t, glow)); m.layers.set(1);
  m.userData.redraw = f => { ctx.clearRect(0, 0, c.width, c.height); f(ctx, c.width, c.height); t.needsUpdate = true; };
  return m;
}
export function label(text, h, { color = '#ffffff', weight = 800, font = '"Arial Narrow", "Roboto Condensed", Arial, sans-serif', glow = 0, spacing = 0 } = {}) {
  const probe = document.createElement('canvas').getContext('2d'); const set = (x, s) => { x.font = `${weight} ${s}px ${font}`; if ('letterSpacing' in x) x.letterSpacing = `${spacing * s}px`; };
  set(probe, 100); const w = (probe.measureText(text).width / 100 + 0.15) * h;
  return canvasPanel(w, h * 1.25, (x, W, H) => { set(x, H / 1.25); x.fillStyle = color; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(text, W / 2, H * 0.53); }, { px: 160 / Math.max(0.4, h) ** 0.5, glow });
}
