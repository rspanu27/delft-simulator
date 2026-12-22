// mesh.js: see-through wire: nets, chain-link fences and railings. One plane per stretch; the strands are drawn in the
// shader from metres along the plane, so they stay thin up close and fade to an even veil in the distance.
import * as THREE from 'three';
import { U, LIGHT, FOG } from './look.js';

let mat = null;
export function wireMaterial() {
  return mat ||= new THREE.ShaderMaterial({
    uniforms: { ...U }, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexColors: true,
    vertexShader: /* glsl */`attribute vec3 aWire; varying vec2 vUv; varying vec3 vCol, vWorld, vWire, vN;
      void main() { vUv = uv; vCol = color; vWire = aWire; vWorld = position; vN = normal; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG} varying vec2 vUv; varying vec3 vCol, vWorld, vWire, vN;
      void main() { // vWire: size of a mesh, thickness of the wire, 1 for diamonds
        vec2 p = vWire.z > 0.5 ? vec2(vUv.x + vUv.y, vUv.x - vUv.y) * 0.7071 : vUv, g = p / vWire.x, fw = fwidth(g) + 1e-5;
        float w = vWire.y / vWire.x; vec2 d = abs(fract(g - 0.5) - 0.5);
        vec2 l = clamp((w * 0.5 + fw * 0.5 - d) / fw, 0.0, 1.0) * clamp(w / fw, 0.0, 1.0);
        float a = 1.0 - (1.0 - l.x) * (1.0 - l.y), far = clamp(max(fw.x, fw.y) * 2.0 - 0.3, 0.0, 1.0);
        a = mix(a, min(1.0, w * 2.0), far); if (a < 0.01) discard;
        vec3 n = normalize(vN); if (dot(n, cameraPosition - vWorld) < 0.0) n = -n;
        gl_FragColor = vec4(fog(lightAt(vCol, n, vWorld), vWorld), a);
        #include <colorspace_fragment>
      }`,
  });
}
// a stretch of wire: corners a, b along the bottom ([x, y, z]), height up; cell and wire in metres
export class Wire {
  constructor() { this.P = []; this.N = []; this.UV = []; this.C = []; this.W = []; }
  quad(a, b, c, d, hex, cell = 0.1, wire = 0.006, diamond = false) { // a b along the bottom, c above b, d above a
    const A = new THREE.Vector3(...a), Bv = new THREE.Vector3(...b), D = new THREE.Vector3(...d), n = Bv.clone().sub(A).cross(D.clone().sub(A)).normalize(), k = new THREE.Color(hex), u = Bv.clone().sub(A).normalize(), v = n.clone().cross(u);
    for (const q of [a, b, c, a, c, d]) { const r = new THREE.Vector3(...q).sub(A); this.P.push(...q); this.N.push(n.x, n.y, n.z); this.UV.push(r.dot(u), r.dot(v)); this.C.push(k.r, k.g, k.b); this.W.push(cell, wire, diamond ? 1 : 0); }
  }
  wall(a, b, y0, y1, hex, cell, wire, diamond) { this.quad([a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]], hex, cell, wire, diamond); }
  build() {
    const g = new THREE.BufferGeometry(), f = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
    f('position', this.P, 3); f('normal', this.N, 3); f('uv', this.UV, 2); f('color', this.C, 3); f('aWire', this.W, 3);
    const m = new THREE.Mesh(g, wireMaterial()); m.layers.set(1); m.renderOrder = 3; return m;
  }
}
