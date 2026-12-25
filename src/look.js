// look.js: the palette, the shared uniforms and the shader chunks every material uses.
//
// One sun, two tones: lit = albedo x sun tint, shade = albedo x a cool multiplier borrowed from the sky (hue kept).
// A real sun shadow map (env.js renders it) decides lit or shade on the ground and walls. Every material ends with
// the same fog() call, so the campus melts into the horizon colour. The time-of-day and weather code (env.js) writes
// the uniforms in U once per frame; no material owns its own light.
import * as THREE from 'three';
import { HMAX, U0, TILE, F, CONE, RINGS, SLAB } from './landmarks/librarysize.js';
import { LEN, WID, F1, F2, LINK } from './landmarks/echoplan.js';

const n3 = v => v.toFixed(4); // a number for a shader

export const palette = {
  // identity
  cyan: '#00A6D6', navy: '#0C2340',
  // buildings
  wall: '#d4cfc5', wallJitter: 0.05,
  concrete: '#bcb6aa', concreteLight: '#d0cabe', render: '#e9e7e1', brick: '#9b5a45', brickDark: '#7d4636',
  yellowBrick: '#c4a06c', metal: '#8f969c',
  roof: '#7d8186', roofPitched: '#5a4a44', roofTile: '#8b4e3c', trim: '#ece9e2', base: '#8f897f',
  glass: '#4f5f69', red: '#c8452f',
  // ground
  ground: '#8aa565', grass: '#6a9843', park: '#66943f', wood: '#5f8f42', pitch: '#6aaa45', court: '#8a8f5c',
  water: '#3f7a7c', bank: '#6f6a5f', path: '#cdc6b8', road: '#62656a', cycle: '#b0574a', steps: '#bfb8aa',
  paving: '#c3bcae', sand: '#d8c9a3',
  // trees
  crowns: ['#5b8c3c', '#6c9a43', '#4d7f36', '#79a547'], conifer: '#3d6a3a', trunk: '#6b5a4a',
  // the default character
  body: '#f0ebe2', accent: '#00A6D6',
};

export const lin = hex => new THREE.Color(hex);

// A small tiling value-noise texture (256 x 256, 4 channels of independent noise at different scales). Materials read
// it instead of computing sin() hashes per pixel (cheap on phones).
export const noiseTex = (() => {
  const N = 256, d = new Uint8Array(N * N * 4);
  const lattice = (cells, seed) => {
    const g = new Float32Array(cells * cells);
    let s = seed;
    for (let i = 0; i < g.length; i++) { s = (s * 16807) % 2147483647; g[i] = s / 2147483647; }
    return (x, y) => { // smooth value noise, tiling
      const fx = x * cells / N, fy = y * cells / N, i = Math.floor(fx), j = Math.floor(fy), u = fx - i, v = fy - j;
      const a = g[(j % cells) * cells + (i % cells)], b = g[(j % cells) * cells + ((i + 1) % cells)];
      const c = g[((j + 1) % cells) * cells + (i % cells)], e = g[((j + 1) % cells) * cells + ((i + 1) % cells)];
      const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
      return (a * (1 - su) + b * su) * (1 - sv) + (c * (1 - su) + e * su) * sv;
    };
  };
  const ch = [[lattice(8, 11), lattice(16, 12)], [lattice(32, 13), lattice(64, 14)], [lattice(4, 15), lattice(8, 16)], [lattice(128, 17), lattice(256, 18)]];
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) for (let k = 0; k < 4; k++) {
    const [a, b] = ch[k]; d[(y * N + x) * 4 + k] = Math.round((a(x, y) * 0.65 + b(x, y) * 0.35) * 255);
  }
  const t = new THREE.DataTexture(d, N, N, THREE.RGBAFormat);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter;
  t.generateMipmaps = true; t.needsUpdate = true;
  return t;
})();

const vec4s = n => Array.from({ length: n }, () => new THREE.Vector4());
// Shared uniforms: every material spreads these in. env.js updates the values each frame.
export const U = {
  uSunDir: { value: new THREE.Vector3(0.4, 0.8, 0.3).normalize() }, uSunTint: { value: new THREE.Vector3(1, 0.97, 0.92) },
  uShadeMul: { value: new THREE.Vector3(0.45, 0.52, 0.66) }, uBounce: { value: new THREE.Vector3(0.08, 0.06, 0.04) },
  uHorizon: { value: lin('#dfe9ef') }, uHorizonSun: { value: lin('#f6eedd') },
  uFog: { value: new THREE.Vector4(0.0002, 0.00006, 1 / 35, 0.9) }, uFogDesat: { value: 0.15 },
  uSkyTop: { value: lin('#5e9ad6') }, uSkyMid: { value: lin('#9cc4e8') }, uSunColor: { value: lin('#fff4dc') },
  uNight: { value: 0 }, uWet: { value: 0 }, uCloud: { value: 0.35 }, uTime: { value: 0 },
  uNoise: { value: noiseTex },
  uShadowMap: { value: null }, uShadowMat: { value: new THREE.Matrix4() }, uShadowOn: { value: 0 }, uShadowTexel: { value: 1 / 2048 },
  uShadowStrength: { value: 1 },
  uGlowDir: { value: new THREE.Vector3(0.4, 0.8, 0.3) },   // always the real sun, also after sunset (uSunDir turns into the moon)
  uCloudTex: { value: null }, uCloudShadow: { value: 0 }, uCloudLit: { value: lin('#ffffff') }, uCloudShade: { value: lin('#b4c2d4') },
  uLampMap: { value: null }, uLampRect: { value: new THREE.Vector4(0, 0, 1, 1) }, uLamps: { value: 0 }, // street light (lights.js)
  uHall: { value: new THREE.Vector4(0, 0, 1, 0) }, uHallBox: { value: new THREE.Vector4(1e6, 1e6, 0, 0) }, // the corridor of X (landmarks/x.js): origin and axis, and w0, w1, v0, v1
  uLib: { value: new THREE.Vector4(1e6, 1e6, 1, 0) }, uLibY: { value: 0 }, // the hall of the Library (landmarks/libraryhall.js): its corner and axis, and the ground there
  uEcho: { value: new THREE.Vector4(1e6, 1e6, 1, 0) }, uEchoY: { value: 0 }, // Echo (landmarks/echoplan.js): its north-west corner and long axis, and the ground there
  uRooms: { value: 0 }, uRoomAt: { value: vec4s(12) }, uRoomBox: { value: vec4s(12) }, uRoomUp: { value: vec4s(12) }, uRoomLit: { value: vec4s(12) }, // rooms with a light of their own: see lightRoom
  uBounds: { value: new THREE.Vector4(-1e6, -1e6, 1e6, 1e6) }, // the mapped city (x0, z0, x1, z1): it ends in haze
};

// A room with light of its own, for everything in it (people and chairs too): a box in a building's measures.
// frame: { o, u, v }, box: [u0, u1, v0, v1], y: [lowest, highest] in world heights. side: how much daylight comes in through
// the outer walls (1 = glass all round), falling off toward the middle; top: daylight through a glass roof (1 = all glass);
// lamp: how bright the lamps are; warm: how yellow they look at night. The sun shines in wherever no wall casts a shadow.
// Any number of rooms, but no more than 12 near each other: the shader only gets those round the camera (nearRooms).
const rooms = [], ROOMS = 12;
export function lightRoom({ frame, box, y, side = 1, top = 0, lamp = 1, warm = 1 }) {
  const flip = Math.sign(frame.v[0] * frame.u[1] - frame.v[1] * frame.u[0]) || 1, [u, v] = [(box[0] + box[1]) / 2, (box[2] + box[3]) / 2]; // the shader measures v along (u.z, -u.x)
  rooms.push({ x: frame.o[0] + frame.u[0] * u + frame.v[0] * v, z: frame.o[1] + frame.u[1] * u + frame.v[1] * v, r: Math.hypot(box[1] - box[0], box[3] - box[2]) / 2, set: [[...frame.o, ...frame.u], [box[0], box[1], ...(flip > 0 ? [box[2], box[3]] : [-box[3], -box[2]])], [y[0], y[1], warm, 0], [side, top, lamp, 0]] });
}
// once a frame: the rooms round (x, z), as far as the inside of a building is drawn at all
export function nearRooms(x, z) {
  let n = 0; for (const q of rooms) if (n < ROOMS && Math.hypot(q.x - x, q.z - z) - q.r < 190) { U.uRoomAt.value[n].set(...q.set[0]); U.uRoomBox.value[n].set(...q.set[1]); U.uRoomUp.value[n].set(...q.set[2]); U.uRoomLit.value[n].set(...q.set[3]); n++; } U.uRooms.value = n;
}

// Two-tone lighting with a sun shadow map. `n` is the world normal, `wp` the world position.
export const LIGHT = /* glsl */`
uniform vec3 uSunDir, uSunTint, uShadeMul, uBounce;
uniform float uNight, uWet, uTime, uShadowOn, uShadowTexel, uShadowStrength;
uniform sampler2D uNoise, uShadowMap, uCloudTex, uLampMap; uniform mat4 uShadowMat; uniform float uCloudShadow, uLamps; uniform vec4 uLampRect;
float luma(vec3 c) { return dot(c, vec3(0.2126, 0.7152, 0.0722)); }
float mapShadow(vec3 wp, vec3 n) {
  if (uShadowOn < 0.5) return 1.0;
  float ndl = dot(n, uSunDir);
  vec4 sc = uShadowMat * vec4(wp + n * (0.06 + 0.25 * (1.0 - abs(ndl))), 1.0);
  vec3 p = sc.xyz * 0.5 + 0.5;
  vec2 e = min(p.xy, 1.0 - p.xy);
  float edge = smoothstep(0.0, 0.06, min(e.x, e.y));
  if (edge <= 0.0 || p.z > 1.0) return 1.0;
  float z = p.z - 0.0009, t = uShadowTexel, s = 0.0;
  s += step(z, texture2D(uShadowMap, p.xy + vec2(-0.6, -0.6) * t).r);
  s += step(z, texture2D(uShadowMap, p.xy + vec2( 0.6, -0.6) * t).r);
  s += step(z, texture2D(uShadowMap, p.xy + vec2(-0.6,  0.6) * t).r);
  s += step(z, texture2D(uShadowMap, p.xy + vec2( 0.6,  0.6) * t).r);
  return mix(1.0, mix(1.0, s * 0.25, uShadowStrength), edge);
}
// the sun shadow, and the soft shadows of clouds drifting over the campus
float sunShadow(vec3 wp, vec3 n) {
  float s = mapShadow(wp, n);
  if (uCloudShadow > 0.01) s *= 1.0 - uCloudShadow * smoothstep(0.56, 0.74, textureLod(uCloudTex, wp.xz / 1500.0 + uTime * vec2(0.0028, 0.001), 3.0).r);
  return s;
}
vec3 twoTone(vec3 albedo, vec3 n, float shadow) {
  albedo *= 1.0 - 0.28 * uWet * (1.0 - abs(n.y) * 0.3);
  float ndl = dot(n, uSunDir);
  float lit = smoothstep(-0.04, 0.16, ndl) * shadow;
  float wall = 1.0 - abs(n.y);
  vec3 sun = albedo * uSunTint;
  vec3 form = albedo * mix(uShadeMul, vec3(0.80, 0.80, 0.86) * length(uShadeMul) / 0.97, 0.55) + albedo * uBounce * wall;
  vec3 castShade = albedo * uShadeMul + albedo * uBounce * wall * 0.5;
  vec3 shade = ndl < 0.0 ? form : castShade;
  shade *= min(1.0, 0.62 * luma(sun) / max(luma(shade), 1e-4) + uNight);
  sun *= mix(1.0, mix(0.84, 1.0, clamp(ndl, 0.0, 1.0)), wall);
  return mix(shade, sun, lit);
}
// light from the street lamps: the light map holds its square root on the ground; walls take the light in front of them
vec3 lampLight(vec3 albedo, vec3 n, vec3 wp) {
  if (uLamps < 0.01) return vec3(0.0);
  float l = texture2D(uLampMap, (wp.xz + n.xz * 1.2 - uLampRect.xy) / uLampRect.zw).r;
  return albedo * vec3(1.0, 0.8, 0.54) * (l * l * uLamps * 1.75 * (0.45 + 0.5 * max(n.y, 0.0)) * (1.0 - smoothstep(3.0, 9.0, wp.y)));
}
// everything together: sun or shade, plus the lamps
// Indoors (one box, the corridor of X): an even light from above, day and night, plus the sun that falls through the roof.
uniform vec4 uHall, uHallBox, uLib, uEcho; uniform float uLibY, uEchoY; uniform int uRooms; uniform vec4 uRoomAt[12], uRoomBox[12], uRoomUp[12], uRoomLit[12];
// The Library: under the sloping roof or inside the cone. Light from the ceiling lamps, warm light back from the orange
// floor, daylight falling in round the cone and through the glass of the north side.
vec3 libLight(vec3 albedo, vec3 n, vec3 wp, float u, float v, float r) {
  float day = 1.0 - uNight, y = wp.y - uLibY, below = ${n3(HMAX - TILE)} - ${n3(HMAX / U0)} * u - y;
  vec3 l = mix(vec3(0.45, 0.435, 0.42), vec3(0.78, 0.76, 0.735), clamp(0.5 + 0.5 * n.y, 0.0, 1.0)) + vec3(0.16, 0.08, 0.02) * max(-n.y, 0.0) * smoothstep(11.0, 1.0, y - 1.3);
  l *= mix(0.93, 1.0, abs(dot(n.xz, uLib.zw))) * mix(vec3(0.92, 0.84, 0.72), vec3(1.0), day);
  float ring = abs(r - 12.2), glass = max(90.2 - 0.5005 * u - v, 0.0), inCone = step(${n3(RINGS[0] - SLAB)}, y) * step(r, ${n3(CONE.r0 - 0.14)} - ${n3(CONE.k)} * (y - ${n3(CONE.y0)})); // in the cone: lamps, no daylight from the ring round it
  l += day * vec3(0.86, 0.95, 1.05) * (0.8 * exp(-ring * 0.3) * exp(-max(below, 0.0) * 0.3) * (0.6 + 0.4 * abs(n.y)) * (1.0 - inCone) + 0.22 * exp(-glass * 0.12) + (y > ${n3(RINGS[0] - SLAB)} ? (0.05 + 0.018 * y) * smoothstep(12.0, 6.0, r) : 0.0)) + inCone * vec3(0.17, 0.155, 0.13);
  float skin = step(10.0, r) * step(r, 12.9) * step(abs(n.y), 0.5);
  if (skin > 0.5) l *= mix(0.74, 1.0, smoothstep(${n3(RINGS[0] - SLAB)}, 10.6, y) + step(y, ${n3(RINGS[0] - SLAB - 0.1)})); // the skin of the cone: darker toward its lower edge
  return albedo * (l * (1.0 - 0.18 * (1.0 - smoothstep(0.0, 0.45, y - ${n3(F)})) * (1.0 - max(n.y, 0.0))) + uSunTint * 0.35 * day * (1.0 - skin) * max(dot(n, uSunDir), 0.0) * mapShadow(wp, n));
}
// Echo: glass all round, so daylight reaches in from every front and falls off toward the middle; lamps in the ceilings,
// and on the top floor the strip of roof lights along the middle.
vec3 echoLight(vec3 albedo, vec3 n, vec3 wp, float u, float v) {
  float day = 1.0 - uNight, y = wp.y - uEchoY, edge = max(min(min(u, ${n3(LEN)} - u), min(v, ${n3(WID)} - v)), 0.0);
  vec3 l = mix(vec3(0.5, 0.485, 0.465), vec3(0.79, 0.77, 0.74), clamp(0.5 + 0.5 * n.y, 0.0, 1.0)) * mix(vec3(0.94, 0.85, 0.72), vec3(1.0), day) * mix(0.93, 1.0, abs(dot(n.xz, uEcho.zw)));
  l += day * vec3(0.27, 0.3, 0.33) * exp(-edge * 0.15) * (0.7 + 0.3 * abs(n.y)) + day * vec3(0.17, 0.18, 0.19) * step(${n3(F2 - 0.3)}, y) * smoothstep(9.0, 2.0, abs(v - 18.3));
  return albedo * (l + uSunTint * 0.42 * day * max(dot(n, uSunDir), 0.0) * mapShadow(wp, n));
}
// any other room (lightRoom): lamps, daylight from the sides or through the roof, and the sun
vec3 roomLight(vec3 albedo, vec3 n, vec3 wp, float edge, vec2 axis, float warm, vec3 lit) {
  float day = 1.0 - uNight;
  vec3 l = lit.z * mix(vec3(0.5, 0.485, 0.465), vec3(0.79, 0.77, 0.74), clamp(0.5 + 0.5 * n.y, 0.0, 1.0)) * mix(mix(vec3(0.97, 0.96, 0.95), vec3(0.93, 0.83, 0.69), warm), vec3(1.0), day) * mix(0.93, 1.0, abs(dot(n.xz, axis)));
  l += day * (lit.x * vec3(0.27, 0.3, 0.33) * exp(-edge * 0.15) * (0.7 + 0.3 * abs(n.y)) + lit.y * vec3(0.3, 0.32, 0.34) * (0.6 + 0.4 * n.y));
  return albedo * (l + uSunTint * 0.42 * day * max(dot(n, uSunDir), 0.0) * mapShadow(wp, n));
}
vec3 lightAt(vec3 albedo, vec3 n, vec3 wp) {
  for (int i = 0; i < 12; i++) {
    if (i >= uRooms) break;
    vec4 b = uRoomBox[i]; if (wp.y < uRoomUp[i].x || wp.y > uRoomUp[i].y) continue;
    vec2 q = wp.xz - uRoomAt[i].xy, ax = uRoomAt[i].zw, p = vec2(dot(q, ax), dot(q, vec2(ax.y, -ax.x)));
    if (p.x > b.x && p.x < b.y && p.y > b.z && p.y < b.w) return roomLight(albedo, n, wp, min(min(p.x - b.x, b.y - p.x), min(p.y - b.z, b.w - p.y)), ax, uRoomUp[i].z, uRoomLit[i].xyz);
  }
  vec2 eq = wp.xz - uEcho.xy; float eu = dot(eq, uEcho.zw), ev = dot(eq, vec2(uEcho.w, -uEcho.z));
  if (eu > 0.03 && ev > 0.03 && ev < ${n3(WID - 0.03)} && eu < ${n3(LINK[1][0])} && wp.y > uEchoY + 0.05 && wp.y < uEchoY + (eu < ${n3(LEN - 0.03)} ? 15.2 : ${n3(F1 - 0.2)}) && (eu < ${n3(LEN - 0.03)} || (ev > 1.1 + (eu - ${n3(LEN)}) * 0.147 && ev < 21.32))) return echoLight(albedo, n, wp, eu, ev);
  vec2 lq = wp.xz - uLib.xy; float lu = dot(lq, uLib.zw);
  if (lu > 13.2 && lu < 66.4) {
    float lv = dot(lq, vec2(-uLib.w, uLib.z)), r = length(vec2(lu - ${n3(CONE.u)}, lv - ${n3(CONE.v)})), y = wp.y - uLibY;
    if (y < ${n3(CONE.top - 0.05)} && lv > 0.1 - 0.0332 * lu && lv < 90.1 - 0.5005 * lu && lu < 66.3 - 0.389 * max(lv - 35.4, 0.0) && y > 1.3 && (y < ${n3(HMAX - 0.01)} - ${n3(HMAX / U0)} * lu || r < ${n3(CONE.r0 - 0.05)} - ${n3(CONE.k)} * (y - ${n3(CONE.y0)}))) return libLight(albedo, n, wp, lu, lv, r);
  }
  vec2 d = wp.xz - uHall.xy; float w = dot(d, uHall.zw), v = dot(d, vec2(uHall.w, -uHall.z));
  if (w > uHallBox.x && w < uHallBox.y && v > uHallBox.z && v < uHallBox.w && wp.y < 9.9) {
    float day = 1.0 - uNight, up = n.y * 0.5 + 0.5;
    vec3 l = mix(vec3(0.6, 0.62, 0.66), vec3(0.96, 0.96, 0.95), up * 0.75 + 0.25 * smoothstep(0.0, 6.0, wp.y)) * mix(vec3(0.86, 0.8, 0.7), vec3(1.0), day) * mix(0.9, 1.0, abs(dot(n, vec3(uHall.w, 0.0, -uHall.z))));
    return albedo * (l * (1.0 - 0.12 * (1.0 - smoothstep(0.0, 0.5, wp.y)) * (1.0 - up)) + uSunTint * 0.4 * day * max(dot(n, uSunDir), 0.0) * mapShadow(wp, n));
  }
  return twoTone(albedo, n, sunShadow(wp, n)) + lampLight(albedo, n, wp);
}`;

// Fog to the horizon colour (distance + analytic height fog), slightly desaturating.
// Windows. room(): what you see through a pane, a box of a room behind it (walls, ceiling with lamps, floor), traced
// from the view ray so it shifts as you walk past. mirror(): the sky, and a dark line of trees, reflected in the glass.
// Use after LIGHT and FOG.
export const GLASS = /* glsl */`
float hash11(float p) { return fract(sin(p * 12.9898) * 43758.5453); }
// p: metres from the room's lower left corner; size: the room's width and height; d: the ray (along, up, inward)
vec3 room(vec2 p, vec2 size, vec3 d, float seed) {
  const float DEPTH = 4.5;
  vec3 a = vec3(abs(d.x) < 1e-3 ? 1e-3 : d.x, abs(d.y) < 1e-3 ? 1e-3 : d.y, max(d.z, 0.08));
  vec3 t = vec3((a.x > 0.0 ? size.x - p.x : -p.x) / a.x, (a.y > 0.0 ? size.y - p.y : -p.y) / a.y, DEPTH / a.z);
  float m = min(t.x, min(t.y, t.z)); vec3 h = vec3(p, 0.0) + a * m;
  float k = hash11(seed + 3.1);
  vec3 wall = mix(vec3(0.66, 0.62, 0.55), mix(vec3(0.5, 0.56, 0.6), vec3(0.62, 0.45, 0.33), step(0.5, k)), 0.35 * hash11(seed + 9.7));
  vec3 c = wall * (m == t.x ? 0.72 : 0.9);
  if (m == t.z) c *= h.y < 1.1 ? 0.55 + 0.3 * step(0.4, fract(h.x * 0.6 + k)) : 1.0;     // desks and cupboards along the back
  if (m == t.y) c = a.y > 0.0 ? vec3(0.72) + 1.1 * step(abs(fract(h.z / 2.2) - 0.5), 0.09) * step(abs(h.x / size.x - 0.5), 0.36) : vec3(0.24, 0.2, 0.17);
  return c * (1.0 - 0.09 * h.z);
}
vec3 mirror(vec3 n, vec3 wp) {
  vec3 r = reflect(normalize(wp - cameraPosition), n);
  vec3 sky = mix(horizonColor(r), uSkyMid, smoothstep(0.02, 0.5, r.y));
  float a = atan(r.x, r.z), line = 0.05 + 0.13 * texture2D(uNoise, vec2(a * 0.9, 0.37)).r;
  return mix(sky * vec3(0.3, 0.36, 0.3), sky, smoothstep(line - 0.02, line + 0.03, r.y));
}`;

export const FOG = /* glsl */`
uniform vec3 uHorizon, uHorizonSun, uGlowDir; uniform vec4 uFog, uBounds; uniform float uFogDesat;
vec3 horizonColor(vec3 dir) {
  vec2 d = normalize(dir.xz + 1e-5), s = normalize(uGlowDir.xz + 1e-5);
  float c = max(dot(d, s), 0.0), low = 1.0 - smoothstep(0.1, 0.45, uGlowDir.y); // a low sun spreads its colour wider
  return mix(uHorizon, uHorizonSun, mix(pow(c, 4.0), smoothstep(-0.1, 1.0, dot(d, s)), low * 0.7) * smoothstep(-0.25, 0.02, uGlowDir.y));
}
vec3 fog(vec3 col, vec3 wp) {
  vec3 v = wp - cameraPosition; float d = length(v), k = uFog.z;
  float fd = 1.0 - exp(-uFog.x * d);
  float hi = abs(v.y) > 0.01 ? (exp(-k * cameraPosition.y) - exp(-k * wp.y)) / (k * v.y) * d : exp(-k * cameraPosition.y) * d;
  float f = min(1.0 - (1.0 - fd) * exp(-uFog.y * max(hi, 0.0)), uFog.w);
  // far beyond the walkable campus the mapped city ends (outer.js): it melts into the haze over the last few hundred metres
  float o = max(max(uBounds.x - wp.x, wp.x - uBounds.z), max(uBounds.y - wp.z, wp.z - uBounds.w));
  f = max(f, smoothstep(-430.0, -20.0, o));
  col = mix(col, vec3(dot(col, vec3(0.299, 0.587, 0.114))), uFogDesat * f);
  return mix(col, horizonColor(v / max(d, 1e-3)), f);
}`;

// One shared material for anything coloured per vertex (trees, props, landmarks, animals). Instanced meshes with
// instance colours multiply them in where the vertex attribute aTint says so (default 1 when absent: use opts).
// opts.tint: a uniform colour multiplier (characters use one material per part). opts.emissive: per-vertex emission
// lives in the alpha of a vec4 colour? No: parts that glow at night are painted with paintGlow() (attribute aGlow).
export function solidMaterial(opts = {}) {
  const m = new THREE.ShaderMaterial({
    uniforms: { ...U, uTintColor: { value: new THREE.Color(opts.tint ?? '#ffffff') }, uWind: { value: opts.wind ?? 0 } },
    vertexColors: true,
    side: opts.side ?? THREE.FrontSide,
    defines: { HAS_TINT_ATTR: opts.tintAttr ? 1 : 0, HAS_GLOW: opts.glow === false ? 0 : 1, LEAF: opts.leaf ? 1 : 0, CONCRETE: opts.concrete ? 1 : 0, GLOSS: opts.gloss ? 1 : 0 },
    vertexShader: /* glsl */`
      #include <skinning_pars_vertex>
      varying vec3 vCol, vN, vWorld; varying float vGlow, vLeaf;
      uniform float uTime, uWind;
      #if HAS_TINT_ATTR
      attribute float aTint;
      #endif
      #if HAS_GLOW
      attribute float aGlow;
      #endif
      void main() {
        mat4 m = modelMatrix;
        vec3 pos0 = position, nrm0 = normal;
        #ifdef USE_SKINNING // people: the skeleton moves the skin (rig.js)
        mat4 sk = skinWeight.x * getBoneMatrix(skinIndex.x) + skinWeight.y * getBoneMatrix(skinIndex.y);
        sk = bindMatrixInverse * sk * bindMatrix;
        pos0 = (sk * vec4(position, 1.0)).xyz; nrm0 = mat3(sk) * normal;
        #endif
        #ifdef USE_INSTANCING
        m = m * instanceMatrix;
        #endif
        vCol = color;
        #ifdef USE_INSTANCING_COLOR
        #if HAS_TINT_ATTR
        vCol *= mix(vec3(1.0), instanceColor, aTint);
        #else
        vCol *= instanceColor;
        #endif
        #endif
        vGlow = 0.0; vLeaf = 0.0;
        #if HAS_TINT_ATTR
        vLeaf = aTint;
        #endif
        #if HAS_GLOW
        vGlow = aGlow;
        #endif
        vec4 wp = m * vec4(pos0, 1.0);
        if (uWind > 0.0) { // gentle sway for crowns: grows with height above the trunk, slow gusts in world space
          float h = max(position.y - 2.5, 0.0);
          float g = sin(uTime * 0.9 + wp.x * 0.05 + wp.z * 0.04) * 0.5 + sin(uTime * 2.3 + wp.x * 0.3) * 0.15;
          wp.x += g * h * 0.03 * uWind; wp.z += g * h * 0.02 * uWind;
        }
        vWorld = wp.xyz;
        vN = normalize(mat3(m) * nrm0);
        gl_Position = projectionMatrix * viewMatrix * wp;
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uTintColor;
      #if GLOSS
      uniform vec3 uSkyMid;
      #endif
      varying vec3 vCol, vN, vWorld; varying float vGlow, vLeaf;
      void main() {
        vec3 n = normalize(vN);
        if (!gl_FrontFacing) n = -n;
        vec3 alb = vCol * uTintColor;
        #if LEAF
        if (vLeaf > 0.5) { // foliage: leaf clusters in light and shadow, sampled on the two planes the normal faces most
          vec3 a = abs(n);
          float l = (texture2D(uNoise, vWorld.xz * 2.4).a * a.y + texture2D(uNoise, vWorld.xy * 2.4).a * a.z + texture2D(uNoise, vWorld.zy * 2.4).a * a.x) / (a.x + a.y + a.z);
          l = smoothstep(0.25, 0.75, l);
          float m = texture2D(uNoise, vWorld.xz * 0.35 + vWorld.y * 0.2).g;
          alb *= 0.55 + 0.75 * l * (0.7 + 0.6 * m);
          alb = mix(alb, alb * vec3(1.08, 1.05, 0.8), smoothstep(0.55, 0.8, l));
        }
        #endif
        #if CONCRETE
        { // cast in place: rows of boards, the joints between lifts, stains, and rain streaks running down
          vec3 tn = abs(n.y) > 0.98 ? vec3(1.0, 0.0, 0.0) : normalize(cross(vec3(0.0, 1.0, 0.0), n)), bn = cross(n, tn);
          vec2 p = vec2(dot(vWorld, tn), dot(vWorld, bn)), fw = fwidth(p);
          float dist = length(vWorld - cameraPosition), near = 1.0 - smoothstep(18.0, 70.0, dist);
          float row = floor(p.y / 0.16), len = floor(p.x / 3.2 + fract(row * 0.37) * 1.0);
          float board = texture2D(uNoise, vec2(row * 0.137 + len * 0.31, row * 0.071)).a;
          float seam = 1.0 - smoothstep(0.006, 0.006 + max(fw.y, 0.004), min(fract(p.y / 0.16), 1.0 - fract(p.y / 0.16)) * 0.16);
          float lift = 1.0 - smoothstep(0.014, 0.014 + max(fw.y, 0.004), abs(fract(p.y / 1.12) - 0.5) * 1.12);
          float stain = texture2D(uNoise, p * 0.021).r * 0.6 + texture2D(uNoise, p * 0.11 + 0.3).g * 0.4;
          float streak = texture2D(uNoise, vec2(p.x * 0.055, p.y * 0.0035)).a * 0.6 + texture2D(uNoise, vec2(p.x * 0.21 + 0.5, p.y * 0.009)).g * 0.4;
          float grain = texture2D(uNoise, p * 0.9).a;
          alb *= 0.93 + 0.2 * (stain - 0.5) + 0.1 * (board - 0.5) * near + 0.09 * (grain - 0.5) * near;
          alb *= 1.0 - 0.16 * smoothstep(0.5, 0.78, streak) * (1.0 - abs(n.y) * 0.6);
          alb *= 1.0 - 0.13 * seam * near * (1.0 - smoothstep(0.03, 0.09, fw.y)) - 0.11 * lift * (1.0 - smoothstep(0.05, 0.25, fw.y)) * (1.0 - step(0.98, n.y)) * (n.y < -0.1 ? 0.5 : 1.0);
          alb *= 1.0 - 0.3 * max(-n.y, 0.0);                                                   // undersides see little sky
          alb = mix(alb, alb * vec3(1.05, 1.0, 0.9), smoothstep(0.55, 0.8, stain) * 0.5);
        }
        #endif
        vec3 c = lightAt(alb, n, vWorld);
        #if GLOSS
        { // car paint and glass: the sky mirrored in it, more at a glance, and a glint of the sun. Glass has a glow of -1
          float glass = step(vGlow, -0.5), on = max(glass, vLeaf); vec3 vd = normalize(vWorld - cameraPosition), r = reflect(vd, n); float fr = pow(1.0 - max(dot(-vd, n), 0.0), 4.0);
          vec3 sky = mix(vec3(0.1, 0.105, 0.1) * (1.0 - 0.8 * uNight), mix(uHorizon, uSkyMid, smoothstep(0.05, 0.6, r.y)), smoothstep(-0.02, 0.12, r.y));
          c = mix(c, sky, on * mix(0.05 + 0.4 * fr, 0.2 + 0.6 * fr, glass)); c += on * uSunTint * pow(max(dot(r, uSunDir), 0.0), 140.0) * 0.7 * (1.0 - uNight) * (1.0 - 0.7 * uWet);
        }
        #endif
        c = fog(c, vWorld);
        c += max(vGlow, 0.0) * uNight * vec3(1.0, 0.78, 0.45) * 1.4;
        gl_FragColor = vec4(c, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  return m;
}

// the colour of a hex string, looked up once: the same few hundred come back for thousands of parts
const tones = new Map();
export function tone(hex) { if (hex?.isColor) return hex; let c = tones.get(hex); if (!c) tones.set(hex, c = new THREE.Color(hex)); return c; }

// what geometry.toNonIndexed() does, without its detour over plain arrays of numbers
export function flat(geo, skip = '') { // skip: an attribute that is not needed any more
  if (!geo.index) return geo;
  const out = new THREE.BufferGeometry(), ix = geo.index.array, n = ix.length;
  for (const k in geo.attributes) {
    if (k === skip) continue; const { array: a, itemSize: s, normalized } = geo.attributes[k], b = new a.constructor(n * s);
    for (let i = 0, j = 0; i < n; i++) for (let q = ix[i] * s, e = q + s; q < e; q++) b[j++] = a[q];
    out.setAttribute(k, new THREE.BufferAttribute(b, s, normalized));
  }
  for (const g of geo.groups) out.addGroup(g.start, g.count, g.materialIndex);
  return out;
}

// new THREE.BoxGeometry(w, h, d), quicker: buildings are made of tens of thousands of these
let cube = null;
export function boxGeo(w, h, d) {
  cube ||= new THREE.BoxGeometry(2, 2, 2); const { position, normal, uv } = cube.attributes, P = new Float32Array(position.array), g = new THREE.BufferGeometry();
  for (let i = 0; i < P.length; i += 3) { P[i] *= w / 2; P[i + 1] *= h / 2; P[i + 2] *= d / 2; }
  g.setIndex(new THREE.BufferAttribute(cube.index.array, 1));
  g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(normal.array.slice(), 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv.array.slice(), 2));
  return g;
}

// Paint a geometry with one colour as a vertex attribute (so differently coloured parts merge into one mesh).
export function paint(geo, hex, glow = 0) {
  const { r, g, b } = tone(hex), n = geo.attributes.position.count, a = new Float32Array(n * 3);
  for (let i = 0; i < n * 3; i += 3) { a[i] = r; a[i + 1] = g; a[i + 2] = b; }
  geo.setAttribute('color', new THREE.BufferAttribute(a, 3));
  geo.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  return geo;
}

// Merge-ready: non-indexed, no uv, colour + glow present.
export function prep(geo) {
  geo = flat(geo, 'uv');
  if (geo.attributes.uv) geo.deleteAttribute('uv');
  if (geo.attributes.uv1) geo.deleteAttribute('uv1');
  if (!geo.attributes.color) paint(geo, '#ffffff');
  if (!geo.attributes.aGlow) geo.setAttribute('aGlow', new THREE.BufferAttribute(new Float32Array(geo.attributes.position.count), 1));
  return geo;
}
