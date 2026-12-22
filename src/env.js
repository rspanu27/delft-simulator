// env.js: the sky, the sun and its shadow map, time of day, weather, rain.
//
// - The sun's direction is computed for Delft (52.0 N, 4.37 E) on 1 June, so shadows fall the real way all day.
// - Lighting is a keyframe table indexed by the sun's elevation, interpolated; weather (clear, cloudy, rain, mist)
//   then pulls light, contrast, sky and fog toward overcast. Everything writes the shared uniforms in look.js.
// - One orthographic sun shadow map follows the player, snapped to whole texels so edges do not crawl.
import * as THREE from 'three';
import { U, LIGHT, FOG, lin } from './look.js';
import { bakeClouds, CLOUDS } from './clouds.js';

const LAT = 52.0 * Math.PI / 180, LON = 4.37, DECL = 22.0 * Math.PI / 180, TZ = 2; // CEST

// sun direction (+x east, +y up, +z south) for a local clock hour
export function sunAt(hour) {
  const solar = hour - TZ + LON / 15, H = (solar - 12) * 15 * Math.PI / 180;
  const sinAlt = Math.sin(LAT) * Math.sin(DECL) + Math.cos(LAT) * Math.cos(DECL) * Math.cos(H);
  const alt = Math.asin(sinAlt);
  const az = Math.atan2(Math.sin(H), Math.cos(H) * Math.sin(LAT) - Math.tan(DECL) * Math.cos(LAT)) + Math.PI; // from north, clockwise
  return new THREE.Vector3(Math.sin(az) * Math.cos(alt), Math.sin(alt), -Math.cos(az) * Math.cos(alt));
}

// keyframes by sun elevation in degrees
// (cl, cs: the colours of clouds in the light and in their own shade)
const K = [
  { e: -14, top: '#081228', mid: '#0f2142', hor: '#1c3050', horS: '#2a3f5e', sun: '#a9b8d6', cl: '#2b3a57', cs: '#111b31', tint: [0.05, 0.062, 0.11], shade: [0.032, 0.04, 0.075], bounce: [0.006, 0.006, 0.01], night: 1, fog: 0.00035 },
  { e: -8, top: '#142a58', mid: '#2f4c82', hor: '#5d6c94', horS: '#c08a7c', sun: '#ffc0a0', cl: '#6d6a8c', cs: '#28345a', tint: [0.1, 0.105, 0.18], shade: [0.06, 0.068, 0.125], bounce: [0.012, 0.01, 0.012], night: 0.92, fog: 0.00032 },
  { e: -4, top: '#23427c', mid: '#5872a8', hor: '#a79fb8', horS: '#f39a6c', sun: '#ffb98a', cl: '#d98a86', cs: '#4c5a86', tint: [0.24, 0.21, 0.27], shade: [0.13, 0.14, 0.235], bounce: [0.03, 0.02, 0.02], night: 0.62, fog: 0.0003 },
  { e: -0.5, top: '#36609f', mid: '#8298c4', hor: '#d3b7b8', horS: '#ff9a55', sun: '#ffb070', cl: '#ffa277', cs: '#7079a2', tint: [0.62, 0.4, 0.27], shade: [0.22, 0.23, 0.35], bounce: [0.06, 0.035, 0.025], night: 0.3, fog: 0.00028 },
  { e: 4, top: '#4479bb', mid: '#98b6db', hor: '#ecd0ba', horS: '#ffc07c', sun: '#ffd49a', cl: '#ffd3a4', cs: '#8f98b8', tint: [1.08, 0.76, 0.5], shade: [0.36, 0.4, 0.55], bounce: [0.1, 0.06, 0.03], night: 0, fog: 0.00024 },
  { e: 10, top: '#4c88c8', mid: '#a0c2e4', hor: '#ead9c8', horS: '#fbdcae', sun: '#ffe6bd', cl: '#fff0d8', cs: '#a0aec8', tint: [1.07, 0.87, 0.7], shade: [0.4, 0.45, 0.6], bounce: [0.1, 0.06, 0.035], night: 0, fog: 0.00022 },
  { e: 20, top: '#4a8ad0', mid: '#9dc4e8', hor: '#dbe7ee', horS: '#f1ead8', sun: '#fff0d4', cl: '#fffaf0', cs: '#aabbd0', tint: [1.03, 0.94, 0.84], shade: [0.43, 0.49, 0.63], bounce: [0.09, 0.06, 0.04], night: 0, fog: 0.0002 },
  { e: 45, top: '#3f82cc', mid: '#92c0e8', hor: '#d6e6f0', horS: '#ebeee8', sun: '#fff6e4', cl: '#ffffff', cs: '#b2c1d3', tint: [1.04, 1.0, 0.94], shade: [0.46, 0.52, 0.66], bounce: [0.08, 0.06, 0.04], night: 0, fog: 0.00018 },
];
const KC = K.map(k => ({ ...k, top: lin(k.top), mid: lin(k.mid), hor: lin(k.hor), horS: lin(k.horS), sun: lin(k.sun), cl: lin(k.cl), cs: lin(k.cs) }));

export const WEATHER = {
  clear: { cloud: 0.28, over: 0.0, rain: 0, mist: 0 },
  cloudy: { cloud: 0.72, over: 0.6, rain: 0, mist: 0 },
  rain: { cloud: 0.95, over: 0.92, rain: 1, mist: 0.15 },
  mist: { cloud: 0.6, over: 0.7, rain: 0, mist: 1 },
};

export function createEnv({ renderer, quality }) {
  const st = { hour: 13.0, speed: 1 / 60, weather: 'clear', auto: true, w: { ...WEATHER.clear }, nextWeather: 300 };

  U.uCloudTex.value = bakeClouds(renderer);

  // ---- sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(7000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uMoonDir: { value: new THREE.Vector3() } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}${CLOUDS}
      uniform vec3 uSkyTop, uSkyMid, uMoonDir;
      varying vec3 vDir;
      vec3 h33(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.xxy + p.yxx) * p.zyx); }
      void main() {
        vec3 d = normalize(vDir), sd = normalize(uGlowDir);
        float h = max(d.y, 0.0);
        vec3 hor = horizonColor(d);
        // horizon to zenith: thin air low down, deep blue overhead
        vec3 sky = mix(hor, uSkyMid, smoothstep(0.0, 0.26, h));
        sky = mix(sky, uSkyTop, smoothstep(0.1, 0.85, h));
        // dusk and dawn: a glow that hugs the horizon round the sun, and the pink band over the earth's shadow opposite
        float az = dot(normalize(d.xz + 1e-5), normalize(sd.xz + 1e-5)), clearSky = 1.0 - smoothstep(0.4, 0.95, uCloud);
        float dusk = smoothstep(-0.24, -0.02, sd.y) * (1.0 - smoothstep(0.08, 0.3, sd.y)) * clearSky;
        sky = mix(sky, uHorizonSun, dusk * 0.75 * smoothstep(0.0, 1.0, az) * exp(-h * mix(9.0, 4.0, smoothstep(0.4, 1.0, az))));
        sky = mix(sky, vec3(0.62, 0.36, 0.42) * luma(uHorizon) * 1.7, dusk * 0.4 * (1.0 - smoothstep(-0.9, 0.1, az)) * smoothstep(0.03, 0.12, h) * (1.0 - smoothstep(0.14, 0.32, h)));
        // the sun: disc, corona, and a wide haze that grows as it sinks
        float sun = max(dot(d, sd), 0.0), up = smoothstep(-0.1, 0.0, sd.y), low = 1.0 - smoothstep(0.03, 0.4, sd.y);
        float veil = 1.0 - smoothstep(0.3, 0.85, uCloud) * 0.95;
        sky += uSunColor * (0.16 * pow(sun, 10.0) * (1.0 + low) + 0.35 * pow(sun, 180.0) + 0.5 * pow(sun, 1600.0)) * up * veil;
        sky = mix(sky, mix(vec3(1.0), uSunColor, 0.5 + 0.5 * low) * 1.15, smoothstep(0.99990, 0.99994, sun) * smoothstep(-0.012, 0.0, d.y) * veil);
        // stars and the moon
        if (uNight > 0.3 && d.y > 0.0) {
          float seen = smoothstep(0.55, 1.0, uNight) * smoothstep(0.02, 0.35, d.y) * clearSky;
          vec3 q = d * 90.0, id = floor(q), r = h33(id);
          float mag = pow(r.z, 5.0), sd2 = length(q - id - 0.25 - 0.5 * h33(id + 7.0));
          float tw = 0.8 + 0.2 * sin(uTime * (2.0 + 4.0 * r.x) + r.y * 40.0);
          sky += mix(vec3(0.75, 0.85, 1.0), vec3(1.0, 0.9, 0.75), r.x) * step(0.72, r.y) * (0.12 + 1.1 * mag) * tw * (1.0 - smoothstep(0.03, 0.13, sd2)) * seen;
          float m = dot(d, uMoonDir), disc = smoothstep(0.99984, 0.99988, m);
          vec3 mx = normalize(cross(uMoonDir, vec3(0.0, 1.0, 0.0))); vec2 mp = vec2(dot(d, mx), dot(d, cross(mx, uMoonDir)));
          float maria = smoothstep(0.42, 0.62, texture2D(uNoise, mp * 7.0 + 0.3).r);
          float mv = smoothstep(0.35, 0.9, uNight) * (1.0 - smoothstep(0.4, 0.95, uCloud) * 0.9);
          sky += vec3(0.7, 0.8, 1.0) * (pow(max(m, 0.0), 60.0) * 0.07 + pow(max(m, 0.0), 900.0) * 0.16) * mv;
          sky = mix(sky, vec3(0.93, 0.94, 0.9) * mix(1.0, 0.72, maria), disc * mv);
        }
        sky = cloudLayer(sky, hor, d, sd.y > -0.12 ? sd : normalize(uSunDir));
        sky += (texture2D(uNoise, gl_FragCoord.xy / 256.0).a - 0.5) / 160.0 * (0.3 + 0.7 * luma(sky)); // no colour bands
        gl_FragColor = vec4(sky, 1.0);
        #include <colorspace_fragment>
      }`,
  }));
  sky.renderOrder = -1; sky.frustumCulled = false; sky.layers.set(1);

  // ---- rain: streaks wrapped in a box around the camera, animated entirely on the GPU
  const RN = 3500, drop = new THREE.PlaneGeometry(0.025, 0.7);
  const rainGeo = new THREE.InstancedBufferGeometry().copy(drop);
  const off = new Float32Array(RN * 3);
  for (let i = 0; i < RN; i++) off.set([Math.random() * 50, Math.random() * 28, Math.random() * 50], i * 3);
  rainGeo.setAttribute('aOff', new THREE.InstancedBufferAttribute(off, 3));
  rainGeo.instanceCount = RN;
  const rainMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: { uTime: U.uTime, uRain: { value: 0 }, uCam: { value: new THREE.Vector3() }, uCol: { value: new THREE.Color('#cfd8e0') } },
    vertexShader: /* glsl */`
      attribute vec3 aOff; uniform float uTime; uniform vec3 uCam; varying float vA;
      void main() {
        vec3 p = aOff;
        p.y = mod(aOff.y - uTime * 13.0, 28.0) - 10.0 + uCam.y;
        p.xz = mod(aOff.xz - uCam.xz + 25.0, 50.0) - 25.0 + uCam.xz;
        p.x += (p.y - uCam.y) * 0.08;                       // a little wind slant
        vec3 toCam = normalize(vec3(uCam.x - p.x, 0.0, uCam.z - p.z));
        vec3 side = vec3(toCam.z, 0.0, -toCam.x);
        vec3 wp = p + side * position.x + vec3(0.0, position.y, 0.0);
        vA = 1.0 - smoothstep(10.0, 25.0, length(p.xz - uCam.xz));
        gl_Position = projectionMatrix * viewMatrix * vec4(wp, 1.0);
      }`,
    fragmentShader: /* glsl */`
      uniform float uRain; uniform vec3 uCol; varying float vA;
      void main() { gl_FragColor = vec4(uCol, 0.32 * uRain * vA); }`,
  });
  const rain = new THREE.Mesh(rainGeo, rainMat);
  rain.frustumCulled = false; rain.layers.set(1); rain.visible = false;

  // ---- shadow map
  let shadowSize = 0, target = null;
  const scam = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 1200);
  scam.layers.set(0); scam.layers.enable(3); // 3: shapes only the sun sees (tree shadows)
  const depthMat = new THREE.MeshBasicMaterial({ colorWrite: false });
  function setShadowSize(n) {
    if (n === shadowSize) return;
    target?.dispose(); shadowSize = n; frame = 0; // draw the new map on the very next frame
    if (!n) { target = null; U.uShadowOn.value = 0; U.uShadowMap.value = null; return; }
    target = new THREE.WebGLRenderTarget(n, n, { depthBuffer: true });
    target.depthTexture = new THREE.DepthTexture(n, n, THREE.UnsignedIntType);
    target.depthTexture.minFilter = target.depthTexture.magFilter = THREE.NearestFilter;
    U.uShadowMap.value = target.depthTexture; U.uShadowTexel.value = 1 / n;
  }
  const tmp = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0), m4 = new THREE.Matrix4();
  let frame = 0;
  function renderShadow(scene, focus) {
    if (!target) return;
    const sd = U.uSunDir.value;
    if (sd.y < 0.06 || st.w.over > 0.97) { U.uShadowOn.value = 0; return; }
    const every = quality().shadowEvery;
    if (frame++ % every !== 0) return;
    const half = quality().shadowRange;
    scam.left = -half; scam.right = half; scam.top = half; scam.bottom = -half; scam.near = 1; scam.far = 900;
    scam.updateProjectionMatrix();
    // snap the centre to whole texels in light space so edges do not crawl as the player walks
    scam.position.set(0, 0, 0); scam.lookAt(-sd.x, -sd.y, -sd.z); scam.updateMatrixWorld();
    const texel = (2 * half) / shadowSize;
    tmp.copy(focus).applyMatrix4(scam.matrixWorldInverse);
    tmp.x = Math.round(tmp.x / texel) * texel; tmp.y = Math.round(tmp.y / texel) * texel;
    tmp.applyMatrix4(scam.matrixWorld);
    scam.position.copy(tmp).addScaledVector(sd, 450);
    scam.lookAt(tmp); scam.updateMatrixWorld();
    m4.multiplyMatrices(scam.projectionMatrix, scam.matrixWorldInverse);
    U.uShadowMat.value.copy(m4);
    const prevOverride = scene.overrideMaterial, prevTarget = renderer.getRenderTarget(), prevAuto = scene.autoUpdate;
    scene.overrideMaterial = depthMat;
    renderer.setRenderTarget(target);
    renderer.clear(false, true, false);
    renderer.render(scene, scam);
    renderer.setRenderTarget(prevTarget);
    scene.overrideMaterial = prevOverride;
    U.uShadowOn.value = 1;
  }

  // ---- per frame: clock, keyframes, weather
  const mix3 = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
  const lerpV = (dst, a, t) => dst.set(dst.x + (a[0] - dst.x) * t, dst.y + (a[1] - dst.y) * t, dst.z + (a[2] - dst.z) * t);
  const grey = { top: lin('#8d9aa6'), mid: lin('#aab4bd'), hor: lin('#c3c9cd'), lit: lin('#cdd3d8'), shade: lin('#8b96a1') };
  const c1 = new THREE.Color(), moon = new THREE.Vector3();
  function update(dt, cam) {
    st.hour = (st.hour + dt * st.speed + 24) % 24;
    U.uTime.value += dt;
    if (st.auto) { // weather drifts on its own every few minutes
      st.nextWeather -= dt;
      if (st.nextWeather < 0) {
        const r = Math.random();
        st.weather = r < 0.5 ? 'clear' : r < 0.75 ? 'cloudy' : r < 0.9 ? 'rain' : 'mist';
        st.nextWeather = 180 + Math.random() * 240;
      }
    }
    const goal = WEATHER[st.weather], k = Math.min(1, dt * 0.25);
    for (const key in goal) st.w[key] += (goal[key] - st.w[key]) * k;
    const w = st.w;

    const sun = sunAt(st.hour), elev = Math.asin(sun.y) * 180 / Math.PI;
    let i = 0; while (i < K.length - 2 && elev > K[i + 1].e) i++;
    const a = KC[i], b = KC[i + 1], t = THREE.MathUtils.clamp((elev - a.e) / (b.e - a.e), 0, 1);
    const night = a.night + (b.night - a.night) * t;
    // below the horizon the moon lights the campus: a fixed, high, cool direction (the switch hides in the dusk minimum)
    moon.set(-sun.x, Math.max(0.55, -sun.y), -sun.z).normalize();
    U.uSunDir.value.copy(elev > -4 ? sun : moon); U.uGlowDir.value.copy(sun);
    sky.material.uniforms.uMoonDir.value.copy(moon);
    let tint = mix3(a.tint, b.tint, t), shade = mix3(a.shade, b.shade, t);
    // overcast: dimmer, flatter light (shade lifts toward lit), weaker shadows
    tint = tint.map(v => v * (1 - 0.45 * w.over));
    shade = shade.map((v, j) => v + (tint[j] * 0.78 - v) * w.over * 0.75);
    U.uSunTint.value.set(...tint); U.uShadeMul.value.set(...shade);
    U.uBounce.value.set(...mix3(a.bounce, b.bounce, t));
    U.uShadowStrength.value = 1 - 0.9 * w.over;
    U.uSkyTop.value.copy(a.top).lerp(b.top, t).lerp(c1.copy(grey.top).multiplyScalar(1 - 0.85 * night), w.over * 0.85);
    U.uSkyMid.value.copy(a.mid).lerp(b.mid, t).lerp(c1.copy(grey.mid).multiplyScalar(1 - 0.85 * night), w.over * 0.85);
    U.uHorizon.value.copy(a.hor).lerp(b.hor, t).lerp(c1.copy(grey.hor).multiplyScalar(1 - 0.85 * night), w.over * 0.8);
    U.uHorizonSun.value.copy(a.horS).lerp(b.horS, t).lerp(c1.copy(grey.hor).multiplyScalar(1 - 0.8 * night), w.over * 0.8);
    U.uSunColor.value.copy(a.sun).lerp(b.sun, t);
    U.uCloudLit.value.copy(a.cl).lerp(b.cl, t).lerp(c1.copy(grey.lit).multiplyScalar(1 - 0.88 * night), w.over * 0.9);
    U.uCloudShade.value.copy(a.cs).lerp(b.cs, t).lerp(c1.copy(grey.shade).multiplyScalar(1 - 0.88 * night), w.over * 0.9);
    U.uCloudShadow.value = 0.5 * (1 - w.over) * (1 - w.mist) * THREE.MathUtils.smoothstep(elev, 3, 14);
    U.uNight.value = Math.max(night, w.over * 0.25 * (1 - Math.min(1, elev / 20)));
    U.uLamps.value = THREE.MathUtils.smoothstep(U.uNight.value, 0.2, 0.55);
    U.uCloud.value = w.cloud;
    U.uWet.value += ((w.rain > 0.5 ? 1 : 0) - U.uWet.value) * Math.min(1, dt * 0.05);
    const fog = a.fog + (b.fog - a.fog) * t;
    U.uFog.value.set(fog * (1 + 2.5 * w.over) + 0.0035 * w.mist, 0.00006 + 0.0006 * w.mist, 1 / 35, 0.9 + 0.08 * w.mist);
    U.uFogDesat.value = 0.15 + 0.25 * w.over;
    rainMat.uniforms.uRain.value = w.rain;
    rain.visible = w.rain > 0.02;
    rainMat.uniforms.uCam.value.copy(cam);
    sky.position.copy(cam);
    st.elev = elev;
  }

  return { sky, rain, update, renderShadow, setShadowSize, state: st };
}
