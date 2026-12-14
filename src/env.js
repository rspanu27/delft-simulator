// env.js: the sky, the sun and its shadow map, time of day, weather, rain.
//
// - The sun's direction is computed for Delft (52.0 N, 4.37 E) on 1 June, so shadows fall the real way all day.
// - Lighting is a keyframe table indexed by the sun's elevation, interpolated; weather (clear, cloudy, rain, mist)
//   then pulls light, contrast, sky and fog toward overcast. Everything writes the shared uniforms in look.js.
// - One orthographic sun shadow map follows the player, snapped to whole texels so edges do not crawl.
import * as THREE from 'three';
import { U, LIGHT, FOG, lin } from './look.js';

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
const K = [
  { e: -14, top: '#0a1630', mid: '#11264a', hor: '#1d3354', horS: '#22395c', sun: '#a9b8d6', tint: [0.05, 0.062, 0.11], shade: [0.032, 0.04, 0.075], bounce: [0.006, 0.006, 0.01], night: 1, fog: 0.00035 },
  { e: -6, top: '#1b3262', mid: '#41629a', hor: '#8f97b8', horS: '#d39b82', sun: '#ffc9a0', tint: [0.15, 0.15, 0.24], shade: [0.09, 0.1, 0.17], bounce: [0.02, 0.015, 0.015], night: 0.8, fog: 0.0003 },
  { e: -1, top: '#3a63a0', mid: '#8199c4', hor: '#e9bfa2', horS: '#ffa566', sun: '#ffc48a', tint: [0.62, 0.4, 0.27], shade: [0.22, 0.23, 0.35], bounce: [0.06, 0.035, 0.025], night: 0.35, fog: 0.00028 },
  { e: 5, top: '#4b80c0', mid: '#9ebde0', hor: '#f2d9bd', horS: '#ffcf92', sun: '#ffdcaa', tint: [1.06, 0.8, 0.58], shade: [0.38, 0.42, 0.57], bounce: [0.1, 0.06, 0.03], night: 0, fog: 0.00024 },
  { e: 18, top: '#5490d0', mid: '#a4c7e8', hor: '#e3ebef', horS: '#f8ecd6', sun: '#fff0d4', tint: [1.03, 0.94, 0.84], shade: [0.43, 0.49, 0.63], bounce: [0.09, 0.06, 0.04], night: 0, fog: 0.0002 },
  { e: 45, top: '#4c8dd2', mid: '#9cc5ea', hor: '#dde9f0', horS: '#f3efe2', sun: '#fff6e4', tint: [1.04, 1.0, 0.94], shade: [0.46, 0.52, 0.66], bounce: [0.08, 0.06, 0.04], night: 0, fog: 0.00018 },
];
const KC = K.map(k => ({ ...k, top: lin(k.top), mid: lin(k.mid), hor: lin(k.hor), horS: lin(k.horS), sun: lin(k.sun) }));

export const WEATHER = {
  clear: { cloud: 0.28, over: 0.0, rain: 0, mist: 0 },
  cloudy: { cloud: 0.72, over: 0.6, rain: 0, mist: 0 },
  rain: { cloud: 0.95, over: 0.92, rain: 1, mist: 0.15 },
  mist: { cloud: 0.6, over: 0.7, rain: 0, mist: 1 },
};

export function createEnv({ renderer, quality }) {
  const st = { hour: 13.0, speed: 1 / 60, weather: 'clear', auto: true, w: { ...WEATHER.clear }, nextWeather: 300 };

  // ---- sky dome
  const sky = new THREE.Mesh(new THREE.SphereGeometry(7000, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false,
    uniforms: { ...U, uMoonDir: { value: new THREE.Vector3() } },
    vertexShader: /* glsl */`
      varying vec3 vDir;
      void main() { vDir = position; gl_Position = projectionMatrix * viewMatrix * modelMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uSkyTop, uSkyMid, uSunColor, uMoonDir; uniform float uCloud;
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        float h = clamp(d.y, -0.2, 1.0);
        vec3 hor = horizonColor(d);
        vec3 sky = h < 0.2 ? mix(hor, uSkyMid, smoothstep(0.0, 0.2, h)) : mix(uSkyMid, uSkyTop, smoothstep(0.2, 0.9, h));
        vec3 sd = normalize(uSunDir);
        float sun = max(dot(d, sd), 0.0);
        float up = smoothstep(-0.12, 0.02, sd.y);
        sky += uSunColor * (0.22 * pow(sun, 12.0) + 0.6 * smoothstep(0.9992, 0.9996, sun)) * up * (1.0 - uCloud * 0.85);
        // stars and moon at night
        if (uNight > 0.01 && d.y > 0.0) {
          vec2 sp = d.xz / (d.y + 0.35) * 3.0;
          float s = texture2D(uNoise, sp).a;
          float star = smoothstep(0.78, 0.86, s) * smoothstep(0.0, 0.3, d.y) * (1.0 - uCloud);
          sky += vec3(0.9, 0.95, 1.0) * star * uNight * 0.9;
          float m = max(dot(d, uMoonDir), 0.0);
          sky += vec3(0.85, 0.9, 1.0) * (smoothstep(0.9993, 0.9995, m) * 1.2 + pow(m, 40.0) * 0.15) * uNight * (1.0 - uCloud * 0.8);
        }
        // clouds: two octaves of the shared noise on a plane above the campus, drifting with the wind
        if (d.y > -0.02) {
          vec2 uv = d.xz / (d.y + 0.12) * 0.18 + vec2(uTime * 0.0012, uTime * 0.0005);
          float n = texture2D(uNoise, uv).r * 0.62 + texture2D(uNoise, uv * 2.9 + 0.37).g * 0.38;
          float c = smoothstep(1.0 - uCloud - 0.08, 1.0 - uCloud + 0.28, n) * smoothstep(-0.02, 0.12, d.y);
          float lift = texture2D(uNoise, uv * 2.9 + 0.37 + sd.xz * 0.02).g;
          vec3 lit = mix(vec3(1.0), uSunColor, 0.5) * (0.55 + 0.6 * max(sd.y, 0.0)) * (1.0 - 0.5 * uNight);
          vec3 shadeC = mix(uSkyMid, hor, 0.5) * 0.92 + 0.08;
          vec3 cc = mix(shadeC, lit, clamp(0.35 + (n - lift) * 2.5 + pow(sun, 6.0) * 0.4, 0.0, 1.0));
          cc = mix(cc, cc * vec3(0.72, 0.74, 0.78), uCloud * uCloud * 0.6);
          sky = mix(sky, cc, c * 0.95);
        }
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
  scam.layers.set(0);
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
  const grey = { top: lin('#8d9aa6'), mid: lin('#aab4bd'), hor: lin('#c3c9cd') };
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
    U.uSunDir.value.copy(elev > -4 ? sun : moon);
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
    U.uNight.value = Math.max(night, w.over * 0.25 * (1 - Math.min(1, elev / 20)));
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
