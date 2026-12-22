// clouds.js: bakes one tiling cloud texture on the GPU at load, and holds the shader code that lights clouds with it.
//
//   R cumulus: soft noise carved by cellular noise, which gives the round, billowing edges
//   G finer cellular detail, to break the edges up close
//   B cirrus: noise stretched along the wind and bent by a second noise
//   A large slow patches: where the sky has more or fewer clouds
import * as THREE from 'three';

export function bakeClouds(renderer, size = 1024) {
  const rt = new THREE.WebGLRenderTarget(size, size, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
  rt.texture.wrapS = rt.texture.wrapT = THREE.RepeatWrapping; rt.texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
  const mat = new THREE.ShaderMaterial({
    depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }',
    fragmentShader: /* glsl */`
      precision highp float;
      varying vec2 vUv;
      vec2 h2(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
      float perlin(vec2 p, vec2 f) { // gradient noise, tiling with period f, about 0..1
        p *= f; vec2 i = floor(p), u = fract(p), s = u * u * u * (u * (u * 6.0 - 15.0) + 10.0);
        #define G(o) dot(h2(mod(i + o, f) + f * 1.7) * 2.0 - 1.0, u - o)
        return mix(mix(G(vec2(0, 0)), G(vec2(1, 0)), s.x), mix(G(vec2(0, 1)), G(vec2(1, 1)), s.x), s.y) * 0.9 + 0.5;
      }
      float worley(vec2 p, float f) { // 1 at a cell's heart, 0 at its edge, tiling
        p *= f; vec2 i = floor(p), u = fract(p); float d = 1.0;
        for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y); d = min(d, length(o + h2(mod(i + o, f) + 7.3) - u)); }
        return 1.0 - d;
      }
      float fbm(vec2 p, vec2 f) { float s = 0.0, a = 0.5; for (int i = 0; i < 6; i++) { s += a * (perlin(p, f) - 0.5); f *= 2.0; a *= 0.5; } return s + 0.5; }
      void main() {
        vec2 p = vUv;
        float w = worley(p, 7.0) * 0.55 + worley(p, 15.0) * 0.28 + worley(p, 31.0) * 0.17;
        float base = fbm(p, vec2(4.0));
        float cu = base + (w - 0.55) * 0.42;
        float fine = worley(p, 24.0) * 0.5 + worley(p, 53.0) * 0.3 + worley(p, 107.0) * 0.2;
        vec2 bend = vec2(perlin(p, vec2(3.0)), perlin(p + 0.31, vec2(3.0))) - 0.5;
        float ci = fbm(p + bend * 0.12, vec2(2.0, 11.0));
        float big = perlin(p, vec2(2.0)) * 0.7 + perlin(p + 0.5, vec2(5.0)) * 0.3;
        gl_FragColor = clamp(vec4((cu - 0.5) * 1.5 + 0.5, fine, (ci - 0.5) * 1.8 + 0.5, (big - 0.5) * 1.4 + 0.5), 0.0, 1.0);
      }`,
  });
  const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat), scene = new THREE.Scene(); quad.frustumCulled = false; scene.add(quad);
  const prev = renderer.getRenderTarget();
  renderer.setRenderTarget(rt); renderer.render(scene, new THREE.Camera()); renderer.setRenderTarget(prev);
  mat.dispose(); quad.geometry.dispose();
  return rt.texture;
}

// Clouds seen from the ground, as a plane overhead that curves down to the horizon. cloudLayer() mixes them over a
// sky colour. Each cloud is lit by how much cloud lies between it and the sun: white where the light gets in, blue-grey
// in the thick middles, glowing rims toward the sun, and coloured from below when the sun is low.
export const CLOUDS = /* glsl */`
uniform float uCloud; uniform vec3 uCloudLit, uCloudShade, uSunColor;
float cumulus(vec2 uv, float th) {
  vec4 a = texture2D(uCloudTex, uv);
  float big = texture2D(uCloudTex, uv * 0.23 + 0.4).a;
  return a.r + (big - 0.5) * 0.5 - th;
}
vec3 cloudLayer(vec3 sky, vec3 hor, vec3 d, vec3 sd) {
  if (d.y < 0.005) return sky;
  float far = 1.0 / (d.y + 0.1), sun = max(dot(d, sd), 0.0), low = 1.0 - smoothstep(0.05, 0.5, sd.y);
  vec2 wind = vec2(uTime * 0.0011, uTime * 0.0004);
  // cirrus, high and thin; it fades as the lower cloud closes in
  vec2 cu = d.xz * far * 0.075 + wind * 0.4 + 0.2;
  float ci = smoothstep(0.52, 0.95, texture2D(uCloudTex, cu).b) * smoothstep(0.42, 0.7, texture2D(uCloudTex, cu * 0.4).a);
  sky = mix(sky, mix(uCloudLit, uSunColor, 0.3 * pow(sun, 4.0)), ci * 0.5 * (1.0 - uCloud) * smoothstep(0.04, 0.3, d.y));
  // cumulus
  vec2 uv = d.xz * far * 0.125 + wind;
  float th = mix(0.7, 0.16, uCloud) - 0.4 * smoothstep(0.85, 0.95, uCloud);
  float n = cumulus(uv, th), edge = texture2D(uCloudTex, uv * 3.7 + wind * 0.5).g;
  float body = n - (1.0 - edge) * 0.2 * (1.0 - smoothstep(0.0, 0.45, n)) + 0.06;
  float cover = smoothstep(0.0, 0.13, body) * smoothstep(0.01, 0.09, d.y);
  if (cover < 0.004) return sky;
  vec2 toSun = normalize(sd.xz + 1e-4) * mix(0.012, 0.03, low);
  float between = max(cumulus(uv + toSun, th), 0.0) * 1.2 + max(cumulus(uv + toSun * 2.4, th), 0.0) * 0.8;
  float thick = max(body, 0.0) + (edge - 0.5) * 0.12;
  float light = exp(-(thick * mix(2.6, 1.0, low) + between * mix(0.9, 2.4, low)));
  light = mix(light, 0.42 + 0.3 * (edge - 0.5) + 0.35 * (n - 0.3), smoothstep(0.6, 1.0, uCloud));  // a closed deck: soft lumps
  vec3 c = mix(uCloudShade, uCloudLit, clamp(light, 0.0, 1.0));
  c += uSunColor * pow(sun, 10.0) * (1.0 - smoothstep(0.0, 0.5, body)) * 0.55 * (1.0 - uNight) * smoothstep(-0.05, 0.05, sd.y); // silver lining
  c = mix(c, hor, exp(-max(d.y, 0.0) * 11.0) * 0.85);   // haze toward the horizon
  return mix(sky, c, cover * 0.97);
}`;
