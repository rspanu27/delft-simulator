// water.js: one water surface for every canal and pond. The terrain discards its fragments over water (ground.js
// cuts the water out of the ground paint), so a single large plane a little below the ground shows through exactly
// there. Flat colour, a sky-reflection gradient by view angle, slow ripples from the shared noise, sun glints.
import * as THREE from 'three';
import { U, LIGHT, FOG, palette } from './look.js';

export const WATER_Y = -0.55;

export function buildWater(field) {
  const pad = 9000, geo = new THREE.PlaneGeometry(field.W + pad, field.D + pad).rotateX(-Math.PI / 2);
  geo.translate(field.x0 + field.W / 2, WATER_Y, field.z0 + field.D / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uWater: { value: new THREE.Color(palette.water) }, uDeep: { value: new THREE.Color('#284f52') } },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uWater, uDeep, uSkyMid, uSunColor;
      varying vec3 vWorld;
      void main() {
        vec3 v = normalize(cameraPosition - vWorld);
        vec2 p = vWorld.xz;
        float t = uTime;
        float a = texture2D(uNoise, p * 0.06 + vec2(t * 0.010, t * 0.006)).r;
        float b = texture2D(uNoise, p * 0.13 - vec2(t * 0.012, -t * 0.009)).g;
        float r = texture2D(uNoise, p * 0.9 + vec2(t * 0.15, 0.0)).a * uWet;  // rain roughens the surface
        vec3 n = normalize(vec3((a - 0.5) * 0.22 + (r - 0.5) * 0.3, 1.0, (b - 0.5) * 0.22 + (r - 0.5) * 0.3));
        float fres = pow(1.0 - max(dot(v, n), 0.0), 3.0);
        vec3 refl = mix(horizonColor(reflect(-v, n)), uSkyMid, 0.35) * 0.8;
        float shadow = sunShadow(vWorld, vec3(0.0, 1.0, 0.0));
        vec3 base = twoTone(mix(uDeep, uWater, 0.55 + (a - 0.5) * 0.3), vec3(0.0, 1.0, 0.0), shadow);
        vec3 col = mix(base, refl, 0.1 + 0.42 * fres);
        float glint = pow(max(dot(reflect(-v, n), uSunDir), 0.0), 220.0) * shadow * (1.0 - uNight);
        col += uSunColor * glint * 1.4;
        gl_FragColor = vec4(fog(col, vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.layers.set(1);
  mesh.renderOrder = -0.5;
  return mesh;
}
