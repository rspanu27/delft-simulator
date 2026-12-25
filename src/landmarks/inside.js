// inside.js: what every building you can walk into shares (Echo, and those after it): one material for all its parts, and
// room(), the builder's toolbox: walls that stop you, glass, guards, signs, lamps, chairs, tables, plants, seats, and the
// floors under your feet. A building has its own measures u, v (metres along frame.u and frame.v from frame.o) and heights
// above y0; its levels(u, v, out) lists every floor at a spot as [height, underside], the ground floor first.
import * as THREE from 'three';
import { ccw, clearGlass } from './kit.js';
import { U, LIGHT, FOG } from '../look.js';
import { label } from '../label.js';
import { Bag } from './bag.js';

const TIM2 = '#b98a4b', BLUE2 = '#3d62a3', BLACK = '#1b1d20', LAMP = '#fff3dc', TAU = Math.PI * 2, STEP = 0.65, rad = d => d * Math.PI / 180;

// One material for a whole inside; the box is where its outer walls stand (daylight on the floor falls off from there),
// vents: round vents in the tiled floor. uv.x says what a part is: 0 plain, 1 cast floor, 2 floor tiles, 3 boards, 4 timber,
// 5 daylight, 6 a lamp or a screen, always on, 7 felt in panels, 8 carpet.
export function insideMaterial(frame, [u0, u1, v0, v1], vents = false) {
  return new THREE.ShaderMaterial({
    vertexColors: true, uniforms: { ...U, uFrame: { value: new THREE.Vector4(...frame.o, ...frame.u) }, uAcross: { value: new THREE.Vector2(...frame.v) }, uSize: { value: new THREE.Vector4(u0, u1, v0, v1) }, uVents: { value: vents ? 1 : 0 } },
    vertexShader: /* glsl */`varying vec3 vCol, vN, vWorld; varying vec2 vKind;
      void main() { vCol = color; vKind = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      varying vec3 vCol, vN, vWorld; varying vec2 vKind; uniform vec4 uFrame, uSize; uniform vec2 uAcross; uniform float uVents;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main() {
        vec3 n = normalize(vN), c = vCol, add = vec3(0.0); float k = floor(vKind.x + 0.5), day = 1.0 - uNight;
        if (k > 4.5 && k < 6.5) { gl_FragColor = vec4(fog(k > 5.5 ? vCol : mix(vec3(0.05, 0.06, 0.09), mix(uHorizon, vec3(1.0), 0.5), day) * vCol, vWorld), 1.0);
          #include <colorspace_fragment>
          return; }
        vec2 q = vWorld.xz - uFrame.xy, p = vec2(dot(q, uFrame.zw), dot(q, uAcross)); // u and v in the building
        vec2 nl = vec2(dot(n.xz, uFrame.zw), dot(n.xz, uAcross)); float s = dot(p, vec2(-nl.y, nl.x)); // along a wall
        if (k > 0.5 && k < 2.5) {
          float fr = pow(1.0 - max(dot(normalize(cameraPosition - vWorld), n), 0.0), 3.0);
          if (k < 1.5) c *= 0.93 + 0.13 * texture2D(uNoise, p * 0.05).r; // cast in one piece, a little cloudy
          else { vec2 f = abs(fract(p / 0.6) - 0.5), w = fwidth(p / 0.6); float far0 = smoothstep(0.1, 0.5, max(w.x, w.y)); c *= 0.95 + 0.07 * mix(h1(floor(p / 0.6)), 0.5, far0) - 0.1 * (1.0 - smoothstep(0.02, 0.12, max(w.x, w.y))) * smoothstep(0.485, 0.495, max(f.x, f.y));
            vec2 g = fract(p / vec2(2.4, 1.8)) - 0.5; float d = length(g * vec2(2.4, 1.8)); c *= 1.0 - 0.62 * uVents * step(d, 0.11) * step(0.35, fract(d * 34.0)) * (1.0 - smoothstep(0.01, 0.04, w.x * 0.6)); } // the round vents in the floor
          float edge = min(min(p.x - uSize.x, uSize.y - p.x), min(p.y - uSize.z, uSize.w - p.y)); add = vec3(0.9, 0.95, 1.0) * fr * (0.05 + 0.4 * day * exp(-max(edge, 0.0) * 0.14)); c *= 1.0 - 0.3 * fr;
        } else if (k > 2.5 && k < 3.5) { // narrow boards side by side
          float a = s / 0.16, w = fwidth(a), id = floor(a); c *= mix(0.88 + 0.2 * h1(vec2(id, 3.0)), 0.98, smoothstep(0.3, 1.0, w)) * (0.95 + 0.1 * texture2D(uNoise, vec2(s * 1.3, vWorld.y * 0.06)).a);
          c *= 1.0 - 0.3 * (1.0 - smoothstep(0.03, 0.07 + w, min(fract(a), 1.0 - fract(a)))) * (1.0 - smoothstep(0.2, 0.6, w));
        } else if (k > 3.5 && k < 4.5) { vec2 g = abs(n.y) > 0.7 ? p : vec2(s, vWorld.y); c *= 0.9 + 0.2 * texture2D(uNoise, g * vec2(0.09, 0.9)).a; }
        else if (k > 6.5 && k < 7.5) { float a = s / 1.5, w = fwidth(a); c *= 0.94 + 0.12 * texture2D(uNoise, vec2(s, vWorld.y) * 0.35).g; c *= 1.0 - 0.3 * vKind.y * (1.0 - smoothstep(0.004, 0.008 + w, min(fract(a), 1.0 - fract(a)))) * (1.0 - smoothstep(0.02, 0.1, w)); }
        else if (k > 7.5) c *= 0.75 + 0.5 * texture2D(uNoise, p * vec2(0.9, 0.35)).a;
        gl_FragColor = vec4(fog(lightAt(c, n, vWorld) + add, vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// name: goes into the names of its walls; floor: the height of the ground floor
export function room({ frame, y0, name, floor = 0, coarse = false }) {
  const B = new Bag(), I = new Bag(), G = new Bag(), group = new THREE.Group(), solids = [], seats = [], readers = []; let id = 0; // B: walls and floors, which cast shadows; I: everything else; G: glass
  const at = (u, v) => [frame.o[0] + frame.u[0] * u + frame.v[0] * v, frame.o[1] + frame.u[1] * u + frame.v[1] * v];
  const block = (ring, lo, hi) => solids.push({ id: `${name}-in-${id++}`, rings: [ccw(ring.map(p => at(...p)))], base: y0 + lo, top: y0 + hi, h: hi - lo, mh: 99, minY: y0 + lo });
  const thin = (a, b, lo, hi, t = 0.16) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / L * t / 2, z = (b[0] - a[0]) / L * t / 2; block([[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]], lo, hi); };
  const round = (u, v, r, lo, hi, n = 8) => block(Array.from({ length: n }, (_, i) => [u + Math.cos(i / n * TAU) * r, v + Math.sin(i / n * TAU) * r]), lo, hi);
  const rect = (a, b, c, d) => [[a, c], [b, c], [b, d], [a, d]], loop = (ring, f) => ring.forEach((p, i) => f(p, ring[(i + 1) % ring.length], i)), chain = (ring, f) => { for (let i = 1; i < ring.length; i++) f(ring[i - 1], ring[i], i - 1); };
  const arcs = (a, b, step) => { const n = Math.max(1, Math.round(Math.abs(b - a) / step)); return Array.from({ length: n }, (_, k) => [a + (b - a) * k / n, a + (b - a) * (k + 1) / n]); };
  const mixp = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], dist = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);
  // round a middle P(r, a): a flat ring and an upright one, in pieces
  const ringFlat = (L, P, r0, r1, a0, a1, y, up, hex, k = 0, w = 0, st = rad(5)) => { for (const [a, b] of arcs(a0, a1, st)) { const p = (r, t) => { const [u, v] = P(r, t); return [u, y, v]; }; L.quad(p(r0, a), p(r1, a), p(r1, b), p(r0, b), [0, up ? 1 : -1, 0], hex, k, w); } };
  const ringWall = (L, P, r, a0, a1, lo, hi, out, hex, k = 0, w = 0, st = rad(4)) => { for (const [a, b] of arcs(a0, a1, st)) L.face(P(r, a), P(r, b), lo, hi, hex, k, w, a1 > a0 ? out > 0 : out < 0); }; // out > 0: seen from outside the circle
  const ringBlock = (P, r0, r1, a0, a1, lo, hi, st = rad(6)) => { const n = Math.max(1, Math.round(Math.abs(a1 - a0) / st)), p = r => Array.from({ length: n + 1 }, (_, i) => P(r, a0 + (a1 - a0) * i / n)); block([...p(r0), ...p(r1).reverse()], lo, hi); };
  const pane = (a, b, lo, hi) => G.face(a, b, lo, hi, '#a9c4c6');
  const sign = (text, h, u, y, v, nu, nv, o = {}) => { const m = label(text, h, { color: BLUE2, weight: 700, glow: 0.2, ...o }), [x, z] = at(u, v); m.position.set(x, y0 + y, z); m.rotation.y = Math.atan2(frame.u[0] * nu + frame.v[0] * nv, frame.u[1] * nu + frame.v[1] * nv); group.add(m); return m; };
  // a guard of glass with a dark cap on a dark foot, along a line in the plan; heights may slope
  const guard = (a, b, ya, yb = ya, hold = true, h = 1.05) => { G.face(a, b, [ya, yb], [ya + h, yb + h], '#a9c4c6'); const L = dist(a, b) || 1, sd = [-(b[1] - a[1]) / L, 0, (b[0] - a[0]) / L]; I.bar([a[0], ya + h, a[1]], [b[0], yb + h, b[1]], 0.07, 0.05, BLACK, sd); I.bar([a[0], ya + 0.05, a[1]], [b[0], yb + 0.05, b[1]], 0.06, 0.12, BLACK, sd); if (hold) thin(a, b, Math.min(ya, yb) - 0.05, Math.max(ya, yb) + h, 0.12); };
  const lampRow = (u, v, y, L, a = 0) => I.box(u, y - 0.03, v, L, 0.05, 0.09, LAMP, 6, 0, a);

  function chair(u, v, a, hex, y, type = 'leg') { // a: the way you face
    const c = Math.cos(a), s = Math.sin(a), p = (x, h, z, w, t, d, col, k = 0) => I.box(u + c * x - s * z, y + h, v + s * x + c * z, w, t, d, col, k, 0, a);
    if (type === 'high') { p(0, 0.74, 0, 0.38, 0.05, 0.4, hex); p(-0.17, 0.88, 0, 0.04, 0.24, 0.38, hex); if (!coarse) for (const [x, z] of [[-0.15, -0.15], [-0.15, 0.15], [0.15, -0.15], [0.15, 0.15]]) p(x, 0.37, z, 0.03, 0.74, 0.03, TIM2, 4); else p(0, 0.37, 0, 0.2, 0.74, 0.2, TIM2); return; }
    p(0, 0.45, 0, 0.42, 0.05, 0.44, hex); p(-0.2, 0.7, 0, 0.04, 0.36, 0.42, hex); if (type === 'office') { p(0, 0.23, 0, 0.05, 0.42, 0.05, '#3a3d40'); p(0, 0.04, 0, 0.5, 0.04, 0.05, '#3a3d40'); p(0, 0.04, 0, 0.05, 0.04, 0.5, '#3a3d40'); } else if (type === 'shell' || coarse) p(0, 0.22, 0, 0.3, 0.44, 0.3, '#4a4d50'); else for (const [x, z] of [[-0.17, -0.17], [-0.17, 0.17], [0.17, -0.17], [0.17, 0.17]]) p(x, 0.22, z, 0.03, 0.44, 0.03, TIM2, 4);
  }
  function addSeat(u, v, a, y, out) { const [x, z] = at(u, v), [x1, z1] = at(u + Math.cos(a), v + Math.sin(a)); seats.push({ x, z, y: y0 + y, yaw: Math.atan2(-(x1 - x), -(z1 - z)), out, kind: 'study' }); }
  function laptop(u, v, a, y) { const c = Math.cos(a), s = Math.sin(a), p = (x, h, w, t, d, hex, k = 0) => I.box(u + c * x, y + h, v + s * x, w, t, d, hex, k, 0, a); p(0, 0.01, 0.22, 0.02, 0.32, '#8f9397'); p(0.13, 0.12, 0.012, 0.22, 0.32, '#8f9397'); p(0.12, 0.12, 0.006, 0.19, 0.29, '#b9d3ea', 6); }
  // a table du by dv with n chairs along each long side (one: only on that side; all: on all four). k: its number, which decides what lies on it
  function table(u, v, du, dv, { n = 2, along = false, all = false, one = 0, high = false, office = false, top = '#e6e3db', leg = '#c9cccd', hex = '#e2dfd8', y = floor, k = 0 } = {}) {
    const h = high ? 1.02 : 0.74, t = high ? 'high' : office ? 'office' : 'leg', gap = high ? 0.3 : 0.26; I.box(u, y + h, v, du, 0.045, dv, top, top[1] === 'c' ? 4 : 0); for (const x of [-1, 1]) for (const z of [-1, 1]) I.box(u + x * (du / 2 - 0.06), y + h / 2, v + z * (dv / 2 - 0.06), 0.05, h, 0.05, leg);
    const sides = all ? [[1, 0], [-1, 0], [0, 1], [0, -1]] : along ? [[0, 1], [0, -1]] : [[1, 0], [-1, 0]]; let i = 0;
    for (const [x, z] of sides) { if (one && x !== one) continue; for (let q = 0; q < n; q++) { const f = ((q + 0.5) / n - 0.5), cu = u + x * (du / 2 + gap) + (z ? f * du : 0), cv = v + z * (dv / 2 + gap) + (x ? f * dv : 0), a = Math.atan2(-z, -x), r = (k * 53 + i * 37) % 10; i++; chair(cu, cv, a, hex, y, t); const lu = u + x * (du / 2 - 0.22) + (z ? f * du : 0), lv = v + z * (dv / 2 - 0.22) + (x ? f * dv : 0); if (r === 1) { readers.push([cu, cv, a, y + (high ? 0.29 : 0)]); laptop(lu, lv, a, y + h + 0.02); } else { if (r < 4) laptop(lu, lv, a, y + h + 0.02); else if (r === 5) I.box(lu, y + h + 0.035, lv, 0.21, 0.03, 0.29, k % 2 ? '#f3f1ea' : '#2f5f9e', 0, 0, a); if (!high && r % 2) addSeat(cu, cv, a, y, -0.75); } } }
    const mu = (all || !along ? 0.42 : 0), mv = (all || along ? 0.42 : 0); block(rect(u - du / 2 - (one > 0 ? 0 : mu), u + du / 2 + (one < 0 ? 0 : mu), v - dv / 2 - mv, v + dv / 2 + mv), y, y + 0.75);
  }
  function plant(u, v, y, s = 1) { I.cyl(u, v, y, y + 0.5, 0.21, '#d9d6ce', 12, 0, 0, 0.27); for (let k = 0; k < 9; k++) { const a = k * 2.4, h = 0.55 + 0.14 * k * s; I.ball(u + Math.cos(a) * 0.2, y + h + 0.1, v + Math.sin(a) * 0.2, 0.24, k % 2 ? '#4f7d3a' : '#3d6a31'); } round(u, v, 0.3, y, y + 1.6); }

  const uv = (x, z) => { const dx = x - frame.o[0], dz = z - frame.o[1]; return [dx * frame.u[0] + dz * frame.u[1], dx * frame.v[0] + dz * frame.v[1]]; };
  // The floors. within(u, v): inside this building? top(u, v): higher than this you are on or over the roof
  function floors({ levels, within, top }) {
    const list = [];
    return {
      // the floor under your feet, or null when this spot is not in the building. Without a height, or from over the roof: the ground floor
      place(x, z, y) { const [u, v] = uv(x, z); if (!within(u, v)) return null; levels(u, v, list); let best = list[0][0]; if (y === undefined || y > y0 + top(u, v)) return y0 + best; for (const [h] of list) if (h <= y - y0 + STEP && h > best) best = h; return y0 + best; },
      // something overhead that is too low to walk under
      low(x, z, y) { const [u, v] = uv(x, z); if (!within(u, v)) return false; for (const [h, under] of levels(u, v, list)) if (h > y - y0 + STEP && under < y - y0 + 1.75) return true; return false; },
      // for the camera: is this height in the middle of a floor?
      inFloor(u, v, h) { for (const [f, under] of levels(u, v, list)) if (h > under - 0.1 && h < f + 0.15) return true; return false; },
    };
  }
  // the people on the chairs (one in `every`; those with a job, r[4], always)
  const crowd = (every = coarse ? 7 : 3) => readers.filter((r, i) => r[4] || i % every === 1).map(([u, v, a, y, what]) => { const [x, z] = at(u, v), [x1, z1] = at(u + Math.cos(a), v + Math.sin(a)); return { x, z, y: y0 + y, yaw: Math.atan2(-(x1 - x), -(z1 - z)), what }; });
  // everything that was put into the bags becomes three meshes in `group`: walls, the rest (seen, but casts no shadow), glass
  function finish(size, vents = false) {
    const mat = insideMaterial(frame, size, vents), big = new THREE.Mesh(B.geometry(frame, y0), mat), small = new THREE.Mesh(I.geometry(frame, y0), mat); small.layers.set(1); big.name = `${name}-walls`; small.name = `${name}-inside`;
    group.add(big, small, clearGlass(null, 0, 0, { list: [G.geometry(frame, y0)] })); return group;
  }
  return { B, I, G, group, solids, seats, readers, at, uv, block, thin, round, rect, loop, chain, arcs, mixp, dist, ringFlat, ringWall, ringBlock, pane, sign, guard, lampRow, chair, addSeat, laptop, table, plant, floors, crowd, finish };
}
