// water.js: one water surface for every canal and pond. The terrain discards its fragments over water (ground.js
// cuts the water out of the ground paint), so a single large plane a little below the ground shows through exactly
// there. Flat colour, a sky-reflection gradient by view angle, slow ripples from the shared noise, sun glints, and
// (High quality, water in view) real reflections: a mirrored camera renders the solid scene (layer 0: buildings,
// trees, people, props; not the sky, terrain or grass) at a third of the resolution every other frame.
import * as THREE from 'three';
import { U, LIGHT, FOG, palette } from './look.js';

export const WATER_Y = -0.55;

export function buildWater(field) {
  const pad = 9000, geo = new THREE.PlaneGeometry(field.W + pad, field.D + pad).rotateX(-Math.PI / 2);
  geo.translate(field.x0 + field.W / 2, WATER_Y, field.z0 + field.D / 2);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U, uWater: { value: new THREE.Color(palette.water) }, uDeep: { value: new THREE.Color('#284f52') },
      uRefl: { value: null }, uRes: { value: new THREE.Vector2(1, 1) }, uReflOn: { value: 0 } },
    vertexShader: /* glsl */`
      varying vec3 vWorld;
      void main() { vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uWater, uDeep, uSkyMid, uSunColor;
      uniform sampler2D uRefl; uniform vec2 uRes; uniform float uReflOn;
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
        if (uReflOn > 0.5) { // the mirrored scene, rippled; its projection is flipped in x, so is the lookup
          vec2 suv = gl_FragCoord.xy / uRes; suv.x = 1.0 - suv.x; suv += vec2(n.x, n.z) * 0.035;
          vec4 rc = texture2D(uRefl, clamp(suv, 0.001, 0.999));
          refl = mix(refl, rc.rgb * 0.85, rc.a);
          fres = max(fres, rc.a * 0.35);   // solid things reflect clearly even looking fairly steeply down
        }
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

  // the reflection pass
  const rt = new THREE.WebGLRenderTarget(1, 1), mc = new THREE.PerspectiveCamera(), size = new THREE.Vector2();
  const mirror = new THREE.Matrix4().makeTranslation(0, WATER_Y, 0).multiply(new THREE.Matrix4().makeScale(1, -1, 1)).multiply(new THREE.Matrix4().makeTranslation(0, -WATER_Y, 0));
  const flipX = new THREE.Matrix4().makeScale(-1, 1, 1), clear = new THREE.Color();
  let frame = 0;
  mesh.userData.rt = rt; // for debugging: look at what the mirror saw
  mesh.userData.reflect = (renderer, scene, camera, on) => {
    mat.uniforms.uReflOn.value = 0;
    if (!on || camera.position.y < WATER_Y + 0.2) return;
    renderer.getDrawingBufferSize(size);
    mat.uniforms.uRes.value.copy(size);
    mat.uniforms.uReflOn.value = 1;
    if (frame++ % 2) return;                              // every other frame; the texture holds in between
    const w = Math.max(64, Math.round(size.x / 3)), h = Math.max(64, Math.round(size.y / 3));
    if (rt.width !== w || rt.height !== h) rt.setSize(w, h);
    camera.updateMatrixWorld();                           // this frame's view, not the last one drawn
    mc.copy(camera); mc.far = Math.min(camera.far, 600); mc.updateProjectionMatrix();
    mc.matrixAutoUpdate = false; mc.matrixWorldAutoUpdate = false;
    mc.projectionMatrix.premultiply(flipX); mc.projectionMatrixInverse.copy(mc.projectionMatrix).invert();
    mc.matrixWorld.multiplyMatrices(mirror, camera.matrixWorld); mc.matrixWorldInverse.copy(mc.matrixWorld).invert();
    mc.layers.set(0); mc.layers.enable(2);
    const prev = renderer.getRenderTarget(), alpha = renderer.getClearAlpha(); renderer.getClearColor(clear);
    renderer.setClearColor(0x000000, 0); renderer.setRenderTarget(rt); renderer.clear();
    renderer.render(scene, mc);
    renderer.setRenderTarget(prev); renderer.setClearColor(clear, alpha);
    mat.uniforms.uRefl.value = rt.texture;
  };
  return mesh;
}
