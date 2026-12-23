// The inside of the TU Delft Library: the big hall you can walk through, up the stairs of the book wall and over the
// bridges into the cone.
//
// From the architects' floor plan and photographs (mecanoo.nl, project 27; also on Wikimedia Commons, "Library Delft
// 1..13"), looked at for reference. Nothing is copied from them.
//   Hall    one sloping metal ceiling full of small lamps, tall silver columns with a thin neck, an orange floor
//   Wall    four storeys of books on steel galleries, hanging in front of a deep blue wall, with one long stair
//   Cone    hovers on slanted columns; round it a ring of daylight; inside, four floors of study places round an open
//           middle (Cone One, Two, Three and Cone Sky, photographs on spacefinder.tudelft.nl), joined by a curved stair
//   South   storeys of small rooms behind black framed glass, red and black sofas with big lamp shades before them
//   North   a study room along the glass, with rows of computers
//
// Everything is drawn in the building's own frame: u runs from the street side (0) toward the entrance (120), v from the
// south corner (0) to the north corner (90), y up from the ground. The measures are in librarysize.js: F is the floor of
// the hall (the landing of the front steps), DECKS the galleries of the book wall, RINGS the floors in the cone.
import * as THREE from 'three';
import { std, merge, stick, tris, clearGlass, ccw } from './kit.js';
import { U, LIGHT, FOG } from '../look.js';
import { inside } from '../geom.js';
import { label } from '../label.js';
import { script } from './script.js';
import { F, TILE, HMAX, U0, STOREY, DECKS, RINGS, SLAB, CONE, SPIRAL, inSlot, stairAt, roofAt } from './librarysize.js';

const [L1, L2] = RINGS, STEP = 0.65;
const TREADS = 15, RISE = STOREY / TREADS, RUN = 0.3, GO = TREADS * RUN; // the stair of the book wall
const BACK = 13.3, CASE = 14.44, EDGE = 16.35, OUT = 17.85;     // the blue wall, the front of the bookcases, the edge of the galleries, the outer side of the stair
const WALL = [6.12, 64.2], DOOR = 0.95, BRIDGE = [CONE.v - DOOR, CONE.v + DOOR]; // the galleries from end to end; the bridges
const FLIGHTS = [[57.5, F], [50.6, DECKS[0]], [43.7, DECKS[1]]], LANDINGS = [[50.6, 53.0], [43.7, 46.1], [37.4, 39.2]]; // each flight goes up toward the bridges, from v; the landing at the top of each
const BRIDGES = [[DECKS[1], L1], [DECKS[2], L2]];               // from the gallery to the ring in the cone, a gentle slope
const VOID = [5.1, 4.8, 4.5, 4.2]; // the open middle of the cone, floor by floor

// the frame: at(u, v) gives world [x, z], uv(x, z) goes back
export function frameOf(a, b) { // the two ends of the street side
  const D = a[1] > b[1] ? a : b, C = D === a ? b : a, L = Math.hypot(C[0] - D[0], C[1] - D[1]), vx = (C[0] - D[0]) / L, vz = (C[1] - D[1]) / L, ux = vz, uz = -vx;
  return { D, ux, uz, vx, vz, yaw: Math.atan2(-uz, ux), at: (u, v) => [D[0] + ux * u + vx * v, D[1] + uz * u + vz * v], uv: (x, z) => [(x - D[0]) * ux + (z - D[1]) * uz, (x - D[0]) * vx + (z - D[1]) * vz] };
}

// One material for the whole inside. uv.x says what a part is: 0 plain, 1 floor, 2 ceiling, 3 boards of wood, 4 books
// (uv.y: height of the lowest shelf), 5 daylight, 6 a lamp or a screen, always on,
// 8 pleated felt round the cone, 9 carpet.
function hallMaterial() {
  return new THREE.ShaderMaterial({
    vertexColors: true, uniforms: { ...U },
    vertexShader: /* glsl */`
      varying vec3 vCol, vN, vWorld, vL, vNL; varying vec2 vKind;
      void main() { vCol = color; vKind = uv; vL = position; vNL = normal; vec4 w = modelMatrix * vec4(position, 1.0); vWorld = w.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */`${LIGHT}uniform vec3 uSkyMid;
${FOG}
      varying vec3 vCol, vN, vWorld, vL, vNL; varying vec2 vKind;
      float h1(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      const vec2 MID = vec2(${CONE.u.toFixed(1)}, ${CONE.v.toFixed(1)});
      void main() {
        vec3 n = normalize(vN), c = vCol, add = vec3(0.0); float k = floor(vKind.x + 0.5), day = 1.0 - uNight;
        if (k > 4.5 && k < 6.5) { gl_FragColor = vec4(fog(k > 5.5 ? vCol : mix(vec3(0.10, 0.12, 0.17), mix(uHorizon, vec3(1.0), 0.55), day) * vCol, vWorld), 1.0);
          #include <colorspace_fragment>
          return; }
        if (k > 0.5 && k < 1.5) { // linoleum: a little cloudy, and shiny enough to mirror the daylight round the cone
          c *= 0.93 + 0.14 * texture2D(uNoise, vL.xz * 0.05).r + 0.05 * (texture2D(uNoise, vL.xz * 0.7).a - 0.5);
          vec3 v = normalize(vWorld - cameraPosition); float fr = pow(1.0 - max(-dot(v, n), 0.0), 3.0);
          vec2 dir = vec2(dot(v.xz, uLib.zw), dot(v.xz, vec2(-uLib.w, uLib.z))); float up = max(-v.y, 0.02);
          float t = (${(HMAX - TILE).toFixed(2)} - ${(HMAX / U0).toFixed(5)} * vL.x - vL.y) / max(up + ${(HMAX / U0).toFixed(5)} * dir.x, 0.02); vec2 q = vL.xz + dir * t; // where the mirrored ray meets the ceiling
          float ring = abs(length(q - MID) - 12.2), soft = 0.9 + 0.12 * t;
          add = (vec3(0.95, 0.98, 1.0) * day * 0.9 * (1.0 - smoothstep(0.2, soft + 2.0, ring)) + vec3(0.2, 0.17, 0.15)) * (0.05 + 0.55 * fr);
          c *= 1.0 - 0.35 * fr;
        } else if (k > 1.5 && k < 2.5) { // metal panels, each a shade of its own, with dark joints
          vec2 p = vL.xz / vec2(2.7, 0.45), f = fract(p), w = fwidth(p), id = floor(p); float far0 = smoothstep(0.15, 0.6, w.y);
          c *= 0.86 + 0.22 * mix(h1(id), 0.5, far0) + 0.12 * (texture2D(uNoise, vL.xz * vec2(0.03, 0.3)).a - 0.5);
          c *= 1.0 - 0.4 * (1.0 - smoothstep(0.02, 0.05 + w.y, min(f.y, 1.0 - f.y))) * (1.0 - far0) - 0.35 * (1.0 - smoothstep(0.004, 0.01 + w.x, min(f.x, 1.0 - f.x))) * (1.0 - smoothstep(0.1, 0.4, w.x));
        } else if (k > 2.5 && k < 3.5) { // boards side by side
          float a = vL.z / 0.14, w = fwidth(a); c *= 0.84 + 0.3 * mix(h1(vec2(floor(a), floor(vL.x / 2.4 + h1(vec2(floor(a), 3.0))))), 0.5, smoothstep(0.3, 1.0, w)); c *= 1.0 - 0.45 * (1.0 - smoothstep(0.04, 0.08 + w, min(fract(a), 1.0 - fract(a)))) * (1.0 - smoothstep(0.2, 0.7, w));
        } else if (k > 8.5) { // carpet: a fine weave in two tones
          float w = fwidth(vL.x) + fwidth(vL.z); c *= 0.93 + 0.16 * (texture2D(uNoise, vL.xz * 0.9).a * 0.6 + texture2D(uNoise, vL.xz * 0.11).g * 0.4) - 0.05 * step(0.62, texture2D(uNoise, vL.xz * 1.9).b) * (1.0 - smoothstep(0.02, 0.1, w));
        } else if (k > 7.5) { // pleats of felt, no two the same width
          float a = atan(vL.z - MID.y, vL.x - MID.x) * 10.0, p = a / 0.16 + 0.7 * sin(a * 2.3) + 0.4 * sin(a * 5.1), f = fract(p), w = fwidth(p); w = min(w, 1.0);
          c *= mix((0.8 + 0.3 * f) * (0.88 + 0.24 * h1(vec2(floor(p), 7.0))) * (1.0 - 0.4 * (1.0 - smoothstep(0.0, 0.1 + w, f))), 0.92, smoothstep(0.35, 0.9, w));
        } else if (k > 3.5) { // shelves full of books in front of the blue wall
          float s = vL.z, y = vL.y - vKind.y, bay = floor(s / 1.08), row = floor(y / 0.37), x = fract(s / 1.08) * 1.08, h = fract(y / 0.37) * 0.37;
          float w = max(fwidth(s), fwidth(y)), near = 1.0 - smoothstep(0.018, 0.07, w);
          vec2 cell = vec2(bay, row + floor(vKind.y) * 17.0); float full = 0.45 + 0.75 * h1(cell + 4.1), slot = floor(x / 0.034), pair = h1(vec2(slot * 0.5 - mod(slot, 2.0) * 0.5, cell.x + cell.y * 31.0)) > 0.55 ? floor(slot / 2.0) * 2.0 : slot;
          vec2 book = vec2(pair + cell.x * 40.0, cell.y); float r = h1(book), tall = 0.2 + 0.1 * h1(cell + 9.0) + 0.035 * h1(book + 2.0);
          vec3 blue = vec3(0.018, 0.03, 0.42), tone = r < 0.36 ? vec3(0.74, 0.71, 0.62) : r < 0.52 ? vec3(0.45, 0.55, 0.62) : r < 0.66 ? vec3(0.09, 0.2, 0.42) : r < 0.76 ? vec3(0.12, 0.34, 0.36) : r < 0.84 ? vec3(0.42, 0.1, 0.07) : r < 0.9 ? vec3(0.55, 0.36, 0.1) : r < 0.95 ? vec3(0.05, 0.05, 0.06) : vec3(0.85, 0.85, 0.85);
          tone *= 0.8 + 0.4 * h1(book + 5.0); float px = fract(x / 0.034), edge = pair == slot ? px : 1.0; tone *= 0.72 + 0.28 * smoothstep(0.0, 0.16, edge);
          tone = mix(tone, vec3(0.9), 0.55 * step(abs(h - 0.09 - 0.05 * h1(book + 7.0)), 0.012) * step(r, 0.85)); // the labels on the backs
          float on = step(h - 0.03, tall) * step(x, full); vec3 shelf = vCol * 1.05;
          vec3 fine = mix(blue * (0.6 + 0.4 * smoothstep(0.37, 0.25, h)), tone, on); fine = mix(fine, shelf, max(step(h, 0.03), 1.0 - step(0.022, min(x, 1.08 - x))));
          vec3 rough = mix(blue * 0.8, vec3(0.42, 0.42, 0.4), min(1.0, full) * smoothstep(0.02, 0.05, h) * (1.0 - smoothstep(tall - 0.02, tall + 0.05, h))); rough = mix(rough, shelf, 1.0 - smoothstep(0.02, 0.03 + w, min(h, 0.37 - h)));
          rough = mix(rough, vec3(0.33, 0.32, 0.31), smoothstep(0.1, 0.3, w));
          c = mix(rough, fine, near); add = c * 0.18; // each gallery has its own strip of light over the books
        }
        gl_FragColor = vec4(fog(lightAt(c, n, vWorld) + add, vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

// ---- where you can stand, and what is too low to walk under
const flight = (v, v0, y) => (v <= v0 && v > v0 - GO ? y + RISE * (Math.floor((v0 - v) / RUN) + 1) : null);
const bridgeAt = (u, k) => { const end = CONE.u - CONE.r(RINGS[k]) + 0.3, t = Math.max(0, Math.min(1, (u - EDGE) / (end - EDGE))); return BRIDGES[k][0] + (BRIDGES[k][1] - BRIDGES[k][0]) * t; };
function levels(u, v, out) { // every floor above the hall at this spot
  out.length = 0; const r = Math.hypot(u - CONE.u, v - CONE.v);
  if (u >= CASE && u <= EDGE && v >= WALL[0] && v <= WALL[1]) out.push(...DECKS);
  if (u >= EDGE && u <= OUT) for (let k = 0; k < 3; k++) { const y = flight(v, ...FLIGHTS[k]); if (y !== null) out.push(y); if (v >= LANDINGS[k][0] && v <= LANDINGS[k][1]) out.push(DECKS[k]); }
  if (r < 13) { const a = (Math.atan2(v - CONE.v, u - CONE.u) + Math.PI * 2) % (Math.PI * 2); for (let k = 0; k < 4; k++) { if (r > VOID[k] && r < CONE.r(RINGS[k]) - 0.1 && !inSlot(k, r, a)) out.push(RINGS[k]); const y = stairAt(k, r, a); if (y !== null) out.push(y); } }
  for (let k = 0; k < 2; k++) if (r >= CONE.r(RINGS[k]) - 0.1 && v >= BRIDGE[0] && v <= BRIDGE[1] && u > EDGE - 0.1 && u < CONE.u - 8) out.push(bridgeAt(u, k));
  return out;
}

export function buildHall({ frame, y0, I, J, coarse = false }) {
  const S = [], Gl = [], solids = [], seats = [], readers = [], group = new THREE.Group(); let id = 0;
  // the outline: `walk` is where you can go (a step back from the glass), `draw` the room itself
  const [Iu, Iv] = frame.uv(...I), [Ju, Jv] = frame.uv(...J);
  const walk = [[13.3, 6], [55, 6], [55, -1], [63.6, -1.3], [61.2, 34], [Iu, Iv], [Ju, Jv], [59.5, 43.3], [42, 52.2], [42, 68.3], [13.3, 82.6]];
  const draw = walk.map(p => [...p]); draw[2] = [55, -1.7]; draw[3] = [63.2, -1.98]; draw[9] = [42, 69.05]; draw[10] = [13.3, 83.4];
  const under = u => roofAt(u) - TILE;
  const kind = (g, k, w = 0) => { const a = g.attributes.uv; for (let i = 0; i < a.count; i++) a.setXY(i, k, w); return g; };
  const put = (g, hex, k = 0, w = 0) => { S.push(kind(std(g, hex), k, w)); };
  const box = (u, y, v, du, h, dv, hex, k = 0, w = 0) => put(new THREE.BoxGeometry(du, h, dv).translate(u, y, v), hex, k, w);
  const bar = (A, B, w, d, hex, side) => S.push(kind(stick(A, B, w, d, hex, side), 0));
  const face = (q, n, hex, k = 0, w = 0) => { const P = [], N = [], UV = []; for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...q[i]); N.push(...n); UV.push(k, w); } S.push(tris(P, N, UV, hex)); };
  const block = (pts, base, h, o = {}) => solids.push({ id: `library-in-${id++}`, rings: [ccw(pts.map(p => frame.at(...p)))], base: y0 + base, top: y0 + base + h, h, mh: 99, minY: y0 + base, ...o });
  const rect = (u0, u1, v0, v1) => [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
  const ring = (u, v, r, n = 10) => Array.from({ length: n }, (_, i) => [u + Math.cos(i / n * 6.2832) * r, v + Math.sin(i / n * 6.2832) * r]);
  const thin = (a, b, base, h, t = 0.12) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, x = -(b[1] - a[1]) / L * t / 2, z = (b[0] - a[0]) / L * t / 2; block([[a[0] + x, a[1] + z], [b[0] + x, b[1] + z], [b[0] - x, b[1] - z], [a[0] - x, a[1] - z]], base, h); };

  // ================= floor, ceiling, walls
  const V2 = p => new THREE.Vector2(...p), hole = ring(CONE.u, CONE.v, CONE.ring, 64);
  const plane = (outer, holes, yOf, down, hex, k) => { const all = [outer, ...holes].flat(), P = [], N = [], UV = []; for (const f of THREE.ShapeUtils.triangulateShape(outer.map(V2), holes.map(h => h.map(V2)))) for (const i of f) { P.push(all[i][0], yOf(all[i][0]), all[i][1]); N.push(0, down ? -1 : 1, 0); UV.push(k, 0); } S.push(tris(P, N, UV, hex)); };
  plane(draw, [], () => F, false, '#d58436', 1);
  plane(draw, [[...hole].reverse()], under, true, '#8d857c', 2);
  // the ring of daylight between the lawn and the cone, with its white bars
  for (let i = 0; i < 64; i++) { const [a, b] = [hole[i], hole[(i + 1) % 64]], inn = p => { const g = Math.atan2(p[1] - CONE.v, p[0] - CONE.u); let r = 11; for (let q = 0; q < 4; q++) r = CONE.r(roofAt(CONE.u + Math.cos(g) * r)) - 0.03; return [CONE.u + Math.cos(g) * r, CONE.v + Math.sin(g) * r]; }, c = inn(a), d = inn(b), y = p => roofAt(p[0]) - 0.06;
    face([[a[0], y(a), a[1]], [b[0], y(b), b[1]], [d[0], y(d), d[1]], [c[0], y(c), c[1]]], [0, -1, 0], '#ffffff', 5);
    face([[a[0], under(a[0]), a[1]], [b[0], under(b[0]), b[1]], [b[0], y(b), b[1]], [a[0], y(a), a[1]]], [CONE.u - a[0], 0, CONE.v - a[1]].map(q => q / CONE.ring), '#e9e8e3');
    if (i % 2 === 0) bar([a[0], y(a) - 0.05, a[1]], [c[0], y(c) - 0.05, c[1]], 0.05, 0.08, '#e4e5e2', [0, 1, 0]); }
  const inward = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / L, 0, (b[0] - a[0]) / L]; };
  const wallAt = (i, hex, y1 = F) => { const a = draw[i], b = draw[(i + 1) % draw.length]; face([[a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], under(b[0]) + 0.02, b[1]], [a[0], under(a[0]) + 0.02, a[1]]], inward(a, b), hex); };
  const BLUE = '#1c25c4', WHITE = '#e6e4de', STEEL = '#8a929b', DARK = '#23282c', WOOD = '#c08a4c';
  wallAt(0, '#8f8d86'); wallAt(1, WHITE); wallAt(3, WHITE); wallAt(4, WHITE); wallAt(5, WHITE, F + 3.1); wallAt(6, WHITE); wallAt(7, WHITE); wallAt(8, BLUE); wallAt(10, BLUE);
  // solid walls all round, in pieces that stay under the slope of the roof; the door is left open
  for (let i = 0; i < walk.length; i++) if (i !== 5) { const a = walk[i], b = walk[(i + 1) % walk.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 3)), o = inward(a, b), p = (t, d) => [a[0] + (b[0] - a[0]) * t - o[0] * d, a[1] + (b[1] - a[1]) * t - o[2] * d];
    for (let k = 0; k < n; k++) { const q = [p(k / n, 0), p((k + 1) / n, 0), p((k + 1) / n, 0.35), p(k / n, 0.35)]; block(q, F, Math.min(...q.map(c => roofAt(c[0]))) - 1.1 - F); } }
  // skirting, and the warm air vents along the glass
  for (const [a, b] of [[walk[9], walk[10]], [walk[2], walk[3]]]) bar([a[0], F + 0.2, a[1]], [b[0], F + 0.2, b[1]], 0.4, 0.55, '#a9adb0', [0, 1, 0]);

  // ================= the doors
  { const L = Math.hypot(Ju - Iu, Jv - Iv), du = (Ju - Iu) / L, dv = (Jv - Iv) / L, p = s => [Iu + du * s, Iv + dv * s], m = L / 2, up = s => { const [u, v] = p(s); bar([u, F, v], [u, F + 3.1, v], 0.08, 0.14, DARK, [du, 0, dv]); };
    for (const s of [0.05, 1.15, m - 1.6, m + 1.6, L - 1.15, L - 0.05]) up(s);
    for (const y of [F + 0.05, F + 2.45, F + 3.05]) for (const [s0, s1] of y > F + 1 ? [[0, L]] : [[0, m - 1.6], [m + 1.6, L]]) { const a = p(s0), b = p(s1); bar([a[0], y, a[1]], [b[0], y, b[1]], 0.09, 0.14, DARK, [0, 1, 0]); }
    const pane = (s0, s1, y1, y2, off = 0) => { const a = p(s0), b = p(s1), n = [dv * off, 0, -du * off], q = [[a[0] + n[0], y1, a[1] + n[2]], [b[0] + n[0], y1, b[1] + n[2]], [b[0] + n[0], y2, b[1] + n[2]], [a[0] + n[0], y2, a[1] + n[2]]], P = [], N = [], UV = []; for (const i of [0, 1, 2, 0, 2, 3]) { P.push(...q[i]); N.push(dv, 0, -du); UV.push(0, 0); } Gl.push(tris(P, N, UV, '#a9c4c6')); };
    pane(0, m - 1.6, F, F + 2.45); pane(m + 1.6, L, F, F + 2.45); pane(0, L, F + 2.45, F + 3.05); pane(m - 3, m - 1.55, F, F + 2.4, 0.12); pane(m + 1.55, m + 3, F, F + 2.4, 0.12); // the doors themselves, slid open
    thin(p(0), p(m - 1.65), F, 3.0, 0.2); thin(p(m + 1.65), p(L), F, 3.0, 0.2);
    { const c = p(m), yaw = -Math.atan2(dv, du); put(new THREE.BoxGeometry(L, 0.02, 2.2).rotateY(yaw).translate(c[0] - dv * 0.4, F, c[1] + du * 0.4), '#74777a'); } // the threshold, over the seam between the landing and the floor
    const c = p(m); put(new THREE.BoxGeometry(2.2, 0.02, 3).rotateY(-Math.atan2(dv, du) + Math.PI / 2).translate(c[0] - 1.9, F + 0.014, c[1] - 0.7), '#3b3d40'); } // the mat

  // ================= rails: a wooden handrail on steel posts, three wires; what you see is what holds you
  const rail = (a, b, o = {}) => { const L = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(L / 1.25)), at = t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], sd = [(b[2] - a[2]) / L, 0, -(b[0] - a[0]) / L];
    for (let k = 0; k <= n; k++) { const q = at(k / n); bar(q, [q[0], q[1] + 1, q[2]], 0.035, 0.035, STEEL, sd); }
    for (const [y, w, hex] of [[1.02, 0.06, WOOD], [0.75, 0.018, STEEL], [0.5, 0.018, STEEL], [0.25, 0.018, STEEL]]) bar([a[0], a[1] + y, a[2]], [b[0], b[1] + y, b[2]], w, w, hex, sd);
    if (o.open) return; for (let k = 0; k < n; k++) { const p = at(k / n), q = at((k + 1) / n), lo = Math.min(p[1], q[1]); thin([p[0], p[2]], [q[0], q[2]], lo, Math.max(p[1], q[1]) + 1.02 - lo, 0.08); } };

  // ================= the book wall: a storey of cases on the floor and one on each gallery. The galleries run back to the
  // blue wall, so every case stands on something; a board along the top of the cases holds the lamps
  const rowsOf = []; { let i = 6; for (const n of [4, 5, 3, 5, 4, 5, 4, 5, 3, 5]) { rowsOf.push([i * 1.08, n]); i += n + 1; } }
  for (const [t, base] of [F, ...DECKS].entries()) for (const [i, [s0, n]] of rowsOf.entries()) {
    if (t === 3 && i === 4) continue; // a gap that shows the blue
    const w = n * 1.08, H = (t === 3 ? 7 : 6) * 0.37 + 0.03, m = s0 + w / 2;
    box((BACK + CASE) / 2, base + H / 2, m, CASE - BACK, H, w + 0.05, '#a9743c'); face([[CASE + 0.02, base, s0], [CASE + 0.02, base, s0 + w], [CASE + 0.02, base + H, s0 + w], [CASE + 0.02, base + H, s0]], [1, 0, 0], WOOD, 4, base);
    box((BACK + 14.86) / 2, base + H + 0.03, m, 14.86 - BACK, 0.06, w + 0.12, '#8f6230'); box(14.76, base + H - 0.02, m, 0.1, 0.05, w - 0.1, '#fff3dc', 6);
  }
  block(rect(BACK, CASE + 0.06, WALL[0] - 0.1, WALL[1]), F, 10.6);
  const [w0, w1] = WALL, wm = (w0 + w1) / 2, wl = w1 - w0;
  for (const y of DECKS) {
    box((BACK + EDGE) / 2, y - 0.09, wm, EDGE - BACK, 0.18, wl, '#7d858d'); box(EDGE - 0.05, y - 0.14, wm, 0.12, 0.3, wl, STEEL);
    for (const v of [w0 + 0.06, w1 - 0.06]) box((BACK + EDGE) / 2, y - 0.14, v, EDGE - BACK, 0.3, 0.12, STEEL);
    for (let v = 9.5; v < w1; v += 5.4) { box((BACK + EDGE) / 2, y - 0.22, v, EDGE - BACK, 0.16, 0.08, STEEL); bar([BACK + 0.02, y - 0.95, v], [15.2, y - 0.26, v], 0.06, 0.08, STEEL, [0, 0, 1]); } // a beam from the wall, with a strut under it
  }
  const open = v => LANDINGS.some(([a, b]) => v > a - 0.1 && v < b + 0.1) || (v > BRIDGE[0] - 0.3 && v < BRIDGE[1] + 0.3);
  for (let v = 9.5; v < w1; v += 5.4) if (!open(v)) bar([EDGE + 0.03, DECKS[0] - 0.28, v], [EDGE + 0.03, under(EDGE) + 0.05, v], 0.035, 0.035, '#b9bec2', [0, 0, 1]); // the galleries also hang from the roof
  const E = EDGE - 0.03; // the open edge of the galleries
  for (const [k, y] of DECKS.entries()) { const gaps = [LANDINGS[k], ...(k ? [BRIDGE] : [])].sort((a, b) => a[0] - b[0]); let v = w0; for (const [g0, g1] of [...gaps, [w1 - 0.03, 0]]) { rail([E, y, v], [E, y, g0]); v = g1; } rail([CASE, y, w1 - 0.03], [E, y, w1 - 0.03]); }
  for (const [k, [v0, y]] of FLIGHTS.entries()) { // the stair: three flights in one line, up toward the bridges
    for (let t = 0; t < TREADS; t++) box((EDGE + OUT) / 2, y + RISE * (t + 1) - 0.03, v0 - RUN * (t + 0.5), OUT - EDGE - 0.06, 0.06, 0.32, WOOD);
    for (const u of [EDGE + 0.03, OUT - 0.03]) { bar([u, y - 0.04, v0 + 0.1], [u, y + STOREY - 0.12, v0 - GO], 0.06, 0.28, '#6f7a88', [1, 0, 0]); rail([u, y + RISE, v0], [u, y + STOREY, v0 - GO]); }
    const [a, b] = LANDINGS[k], top = DECKS[k], next = FLIGHTS[k + 1]; box((EDGE + OUT) / 2, top - 0.09, (a + b) / 2, OUT - EDGE, 0.18, b - a, '#7d858d'); box(OUT - 0.05, top - 0.14, (a + b) / 2, 0.1, 0.3, b - a, STEEL); for (const v of [a + 0.05, b - 0.05]) box((EDGE + OUT) / 2, top - 0.16, v, OUT - EDGE, 0.26, 0.1, STEEL);
    rail([OUT - 0.03, top, b], [OUT - 0.03, top, a]); if (!next) rail([EDGE, top, a + 0.03], [OUT, top, a + 0.03]);
    bar([OUT - 0.03, top - 0.28, (a + b) / 2], [OUT - 0.03, under(OUT) + 0.05, (a + b) / 2], 0.035, 0.035, '#b9bec2', [0, 0, 1]);
  }

  // ================= columns: a thick silver tube with a thin neck under the ceiling
  for (let i = 0; i < 6; i++) for (let j = 0; j < 10; j++) {
    const u = 18.6 + i * 8.08, v = 8.6 + j * 7.24, H = under(u); if (Math.hypot(u - CONE.u, v - CONE.v) < 15.2 || (u < 25 && Math.abs(v - CONE.v) < 1.8) || !inside([walk], u, v) || !inside([walk], u - 1, v + 1.6)) continue;
    put(new THREE.CylinderGeometry(0.2, 0.2, H - F - 0.9, 14).translate(u, F + (H - F - 0.9) / 2, v), '#a3a9ae'); put(new THREE.CylinderGeometry(0.21, 0.21, 1.1, 14).translate(u, F + 0.55, v), '#7f868b'); put(new THREE.CylinderGeometry(0.09, 0.09, 1, 8).translate(u, H - 0.48, v), '#b4b9bd'); put(new THREE.CylinderGeometry(0.3, 0.3, 0.03, 16).translate(u, F + 0.015, v), '#6c7276');
    put(new THREE.CylinderGeometry(0.17, 0.17, 0.03, 10).translate(u, H - 0.89, v), '#fff1d6', 6); block(ring(u, v, 0.22, 8), F, H - F - 0.9);
  }
  for (let u = 14.8; u < 42; u += 3.9) { const v = 82.3 - (u - 13.3) * 0.499; bar([u, F, v - 0.5], [u + 0.1, under(u), v + 0.25], 0.16, 0.16, '#9aa1a6', [1, 0, 0]); } // the slanted posts at the north glass
  for (let u = 14.6; u < 63; u += 2.7) for (let v = 0; v < 82; v += 2.7) if (inside([walk], u, v) && Math.hypot(u - CONE.u, v - CONE.v) > 13.8) put(new THREE.CylinderGeometry(0.07, 0.09, 0.05, 8).translate(u, under(u) - 0.03, v), '#fff4dd', 6);

  // ================= the cone
  const [cu, cv] = [CONE.u, CONE.v], TAU = Math.PI * 2, pol = (r, a, y) => [cu + Math.cos(a) * r, y, cv + Math.sin(a) * r], G = r => Math.asin((DOOR + 0.03) / r); // G: half the angle of a doorway, DOOR wide on both sides at any height
  const arcs = (a0, a1, n) => Array.from({ length: n }, (_, i) => [a0 + (a1 - a0) * i / n, a0 + (a1 - a0) * (i + 1) / n]);
  // flat rings and upright hoops, or a piece of them; `slot`: leave out the hole for the stair (floor number)
  const flat = (r0, r1, y, down, hex, k = 0, { a0 = 0, a1 = TAU, slot = null } = {}) => { const P = [], N = [], UV = [], s = slot === null ? null : SPIRAL[slot]; let list = arcs(a0, a1, Math.max(2, Math.round((a1 - a0) * 10.2)));
    if (s) { const cut = [...new Set([...list.map(q => q[0]), a1, s.open, s.end])].sort((p, q) => p - q); list = cut.slice(1).map((b, i) => [cut[i], b]); }
    for (const [a, b] of list) for (const [ra, rb] of s ? [[r0, s.r0], [s.r0, s.r1], [s.r1, r1]] : [[r0, r1]]) { if (s && inSlot(slot, (ra + rb) / 2, (a + b) / 2)) continue; const q = [pol(ra, a, y), pol(rb, a, y), pol(rb, b, y), pol(ra, b, y)]; for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...q[j]); N.push(0, down ? -1 : 1, 0); UV.push(k, 0); } }
    S.push(tris(P, N, UV, hex)); };
  const hoop = (r, y1, y2, sign, hex, k = 0, a0 = 0, a1 = TAU, r2 = r) => { const P = [], N = [], UV = []; for (const [a, b] of arcs(a0, a1, Math.max(2, Math.round((a1 - a0) * 10.2)))) { const q = [pol(r, a, y1), pol(r, b, y1), pol(r2, b, y2), pol(r2, a, y2)]; for (const j of [0, 1, 2, 0, 2, 3]) { const t = j === 0 || j === 3 ? a : b; P.push(...q[j]); N.push(Math.cos(t) * sign, 0, Math.sin(t) * sign); UV.push(k, 0); } } S.push(tris(P, N, UV, hex)); };
  const inDoor = y => RINGS.slice(0, 2).some(L => Math.abs(y - L) < 0.01), HEAD = 2.25; // HEAD: how high a doorway is
  // a skin: strips from row to row; the first and last strip end exactly at the doorway, the piece between them is left out where a door is
  const shell = (rows, rOf, sign, hex, NS = 72) => { const step = i => Math.PI + 0.1 + (TAU - 0.2) * i / (NS - 2); const P = [], N = [], UV = [], ang = (i, y) => (i === 0 ? Math.PI + G(rOf(y)) : i === NS - 1 ? Math.PI * 3 - G(rOf(y)) : i === NS ? Math.PI * 3 + G(rOf(y)) : step(i - 0.5)); for (let i = 0; i < NS; i++) for (let j = 0; j < rows.length - 1; j++) { const y = rows[j], z = rows[j + 1]; if (i === NS - 1 && inDoor(y)) continue;
    const c = [[i, y], [i + 1, y], [i + 1, z], [i, z]].map(([k, h]) => [ang(k, h), h]); for (const k of [0, 1, 2, 0, 2, 3]) { const [t, h] = c[k]; P.push(...pol(rOf(h), t, h)); N.push(Math.cos(t) * sign * 0.947, 0.32 * sign, Math.sin(t) * sign * 0.947); UV.push(0, 0); } } return tris(P, N, UV, hex); };
  const rows = [L1 - SLAB, L1, L1 + HEAD, L2, L2 + HEAD, 14, CONE.top], outerShell = shell(rows, CONE.r, 1, '#dddcd6', 180), INNER = y => CONE.r(y) - 0.28; // the outer skin goes with the building: it also stands on the roof
  S.push(shell(rows.slice(1), INNER, -1, '#c4bcac')); hoop(CONE.r(L1 - SLAB) - 0.001, L1 - SLAB - 0.05, L1 - SLAB + 0.02, 1, '#b7b5ae');
  // the doorways: deep frames that reach from the inside of the sloping skin to well outside it, so they close on every side
  for (const L of RINGS.slice(0, 2)) { const o = cu - CONE.r(L) - 0.06, i = cu - INNER(L + HEAD) + 0.04, m = (o + i) / 2, d = i - o; for (const q of [-1, 1]) box(m, L + HEAD / 2, cv + q * (DOOR + 0.06), d, HEAD, 0.12, '#cfcdc6'); box(m, L + HEAD + 0.06, cv, d, 0.12, DOOR * 2 + 0.24, '#cfcdc6'); box(m, L + 0.004, cv, d, 0.02, DOOR * 2, '#74777a'); box(m, L + HEAD - 0.015, cv, d * 0.5, 0.03, 0.12, '#fff3dc', 6); }

  // the floors, from photographs of each of them: beige carpet, boards of wood under the next floor, a white table round the
  // open middle with slim posts standing in it, grey felt along the wall with a counter in front, a name in blue on the wall
  const EDGEHEX = '#9fb1b8', CARPET = '#cbbda3', SKY = RINGS[3] + 3.2, ceilOf = i => (i < 3 ? RINGS[i + 1] - SLAB : SKY), OPEN = [...VOID, 4.4]; // SKY: the ceiling over the top floor
  const NAMES = [['cone one', 4.6], ['cone two', 6.15], ['cone three', 6.55], ['cone sky', 7.38]];
  const COUNTERS = [[[3.55, 4.95], [5.9, 7.0]], [[5.8, 6.5], [7.95, 8.35]], [[6.2, 6.88], [8.35, 8.95]], [[6.1, 6.5], [7.15, 7.6], [8.2, 8.68], [9.3, 9.9]]];     // from, to
  const DROPS = [[3.75, 4.4, 5.05, 5.7, 6.35, 7.0], [4.75, 5.4, 6.9, 7.55], [5.85, 7.25, 8.0], [5.75, 6.85, 7.9, 9.0]], DROPR = [8.7, 8.4, 7.85, 6.45]; // tables in the shape of a drop, and how far out they stand
  const byStair = (i, a, pad) => { a = (a % TAU + TAU) % TAU; const s = SPIRAL[i], n = SPIRAL[i + 1]; return (a > s.open - pad && a < s.end + pad + 0.1) || (n && a > n.a0 - pad - 0.1 && a < n.end + pad); }; // next to the slot, or to the flight going up
  // a guard along an arc at radius r: a wooden handrail, posts, rods; what you see is what holds you
  const guard = (r, a0, a1, yOf, o = {}) => { const n = Math.max(1, Math.round(Math.abs(a1 - a0) * r / 0.62)), at = i => { const a = a0 + (a1 - a0) * i / n; return pol(r, a, yOf(a)); };
    for (let i = 0; i <= n; i++) if (i % 2 === 0 || i === n) { const p = at(i), a = a0 + (a1 - a0) * i / n; bar([p[0], p[1] - (o.drop ?? 0), p[2]], [p[0], p[1] + 1, p[2]], 0.045, 0.045, '#8f979c', [Math.cos(a), 0, Math.sin(a)]); }
    for (let i = 0; i < n; i++) { const p = at(i), q = at(i + 1), lo = Math.min(p[1], q[1]); for (const [y, w, hex] of [[1.02, 0.06, o.hex || '#d9b46a'], [0.77, 0.018, STEEL], [0.52, 0.018, STEEL], [0.27, 0.018, STEEL]]) bar([p[0], p[1] + y, p[2]], [q[0], q[1] + y, q[2]], w, w, hex, [0, 1, 0]); if (!o.air) thin([p[0], p[2]], [q[0], q[2]], lo, Math.max(p[1], q[1]) + 1.02 - lo, 0.08); } };
  const wedge = (r0, r1, a, b, y1, y2, hex) => { const m = (a + b) / 2, c = [Math.cos(m), Math.sin(m)], q = (r, t, y) => pol(r, t, y); face([q(r0, a, y2), q(r1, a, y2), q(r1, b, y2), q(r0, b, y2)], [0, 1, 0], hex); face([q(r0, a, y1), q(r1, a, y1), q(r1, b, y1), q(r0, b, y1)], [0, -1, 0], hex); face([q(r1, a, y1), q(r1, b, y1), q(r1, b, y2), q(r1, a, y2)], [c[0], 0, c[1]], hex); face([q(r0, a, y1), q(r0, b, y1), q(r0, b, y2), q(r0, a, y2)], [-c[0], 0, -c[1]], hex); face([q(r0, a, y1), q(r1, a, y1), q(r1, a, y2), q(r0, a, y2)], [Math.sin(a), 0, -Math.cos(a)], hex); face([q(r0, b, y1), q(r1, b, y1), q(r1, b, y2), q(r0, b, y2)], [-Math.sin(b), 0, Math.cos(b)], hex); };
  const turned = (w, h, d, a, r, t, y, hex, k = 0, x = 0, z = 0) => put(new THREE.BoxGeometry(w, h, d).translate(x, 0, z).rotateY(-t).translate(...pol(r, a, y)), hex, k); // a box at (r, a), its width along direction t; x, z: moved in its own frame first
  function office(u, v, a, y) { const g = [[0, 0.47, 0, 0.47, 0.07, 0.47], [-0.25, 0.83, 0, 0.05, 0.52, 0.43], [-0.22, 0.55, 0, 0.05, 0.16, 0.08], [0, 0.27, 0, 0.05, 0.36, 0.05], [0, 0.07, 0, 0.56, 0.04, 0.05], [0, 0.07, 0, 0.05, 0.04, 0.56], [-0.02, 0.66, 0.25, 0.26, 0.03, 0.05], [-0.02, 0.66, -0.25, 0.26, 0.03, 0.05], [-0.1, 0.57, 0.25, 0.04, 0.18, 0.03], [-0.1, 0.57, -0.25, 0.04, 0.18, 0.03]]; // a black desk chair
    for (const [i, [x, h, z, w, t, d]] of g.entries()) put(new THREE.BoxGeometry(w, t, d).translate(x, h, z).rotateY(-a).translate(u, y, v), i < 2 ? '#1d1f22' : '#2c2f33'); }
  const spot = (r, a) => { const p = pol(r, a, 0); return [p[0], p[2]]; };
  for (const [i, L] of RINGS.entries()) { const r0 = VOID[i], rTop = i ? INNER(L) + 0.06 : CONE.r(L) - 0.02, low = L - SLAB, rLow = i ? INNER(low) + 0.06 : CONE.r(low), s = SPIRAL[i];
    flat(r0, rTop, L, false, CARPET, 9, { slot: i }); flat(r0, rLow, low, true, '#c47c40', 3, { slot: i });
    hoop(r0, low - 0.06, L + 0.04, -1, EDGEHEX); flat(r0, r0 + 0.16, L + 0.04, false, '#b5b3ac'); hoop(r0 + 0.16, L, L + 0.04, 1, '#b5b3ac'); flat(r0, r0 + 0.14, low - 0.06, true, EDGEHEX); hoop(r0 + 0.14, low - 0.06, low, 1, EDGEHEX);
    // the slot for the stair: its sides, and a guard on three of them
    hoop(s.r0, low - 0.04, L, 1, EDGEHEX, 0, s.open, s.end); hoop(s.r1, low - 0.04, L, -1, EDGEHEX, 0, s.open, s.end); for (const [a, q] of [[s.open, 1], [s.end, -1]]) face([pol(s.r0, a, low - 0.04), pol(s.r1, a, low - 0.04), pol(s.r1, a, L), pol(s.r0, a, L)], [-Math.sin(a) * q, 0, Math.cos(a) * q], EDGEHEX);
    guard(s.r0 - 0.05, s.open - 0.012, s.end, () => L, { drop: 0.1 }); guard(s.r1 + 0.05, s.open - 0.012, s.end, () => L, { drop: 0.1 }); { const a = s.open - 0.012; rail(pol(s.r0 - 0.05, a, L), pol(s.r1 + 0.05, a, L)); }
    // the guard round the open middle
    const n = 24; for (const [a, b] of arcs(0.1, 0.1 + TAU, n)) { bar(pol(r0 + 0.08, a, L), pol(r0 + 0.08, a, L + 1), 0.045, 0.045, '#8f979c', [Math.cos(a), 0, Math.sin(a)]); for (const [y, w, hex] of [[1.0, 0.06, '#aab1b6'], [0.62, 0.03, STEEL], [0.34, 0.02, STEEL]]) bar(pol(r0 + 0.08, a, L + y), pol(r0 + 0.08, b, L + y), w, w, hex, [0, 1, 0]); if (i === 3) thin(spot(r0 + 0.08, a), spot(r0 + 0.08, b), L, 1.02, 0.1); }
    // lamps in the ceiling, clear of the next slot
    const up = ceilOf(i), rm = (OPEN[i + 1] + INNER(up)) / 2; for (let k = 0; k < 14; k++) { const a = k / 14 * TAU + 0.05; if (i < 3 && [-0.12, 0, 0.12].some(d => [-0.9, 0, 0.9].some(q => inSlot(i + 1, rm + q, (a + d + TAU) % TAU)))) continue; turned(1.7, 0.04, 0.1, a, rm, a, up - 0.02, '#fff3dc', 6); }
    // slim posts, floor to ceiling
    const rp = i < 3 ? r0 + 0.52 : 4.72; for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU; put(new THREE.CylinderGeometry(0.055, 0.055, up - L, 8).translate(...pol(rp, a, (L + up) / 2)), '#a3a9ae'); if (i === 3) block(ring(...spot(rp, a), 0.09, 6), L, 2.4); }
    if (i < 3) { // the white table round the middle, chairs where there is room beside the stair
      const d0 = r0 + 0.15, d1 = r0 + 0.88; flat(d0, d1, L + 0.74, false, '#eceae4'); flat(d0, d1, L + 0.69, true, '#a7a49b'); hoop(d1, L + 0.69, L + 0.74, 1, '#dcd9d1'); hoop(d0, L + 0.69, L + 0.74, -1, '#8d7f74');
      for (const [a, b] of arcs(0, TAU, 30)) block([spot(r0, a), spot(r0, b), spot(d1, b), spot(d1, a)], L, 1.0);
      for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * TAU + 0.2; turned(0.5, 0.69, 0.05, a, r0 + 0.5, a, L + 0.345, '#8d9298'); }
      for (let k = 0; k < 20; k++) { const a = (k + 0.5) / 20 * TAU; if (byStair(i, a, 0.12)) continue; const [u, v] = spot(d1 + 0.33, a), busy = i === 0 && k === 14; office(u, v, a + Math.PI, L); if ((k * 7) % 5 < 2 || busy) laptop(...spot(d1 - 0.3, a), a + Math.PI, L + 0.745); put(new THREE.CylinderGeometry(0.045, 0.045, 0.006, 10).translate(...pol(r0 + 0.34, a + 0.07, L + 0.743)), '#1d1f22'); if (busy) readers.push([u, v, a + Math.PI, L]); else if (k % 3 === 0) seat(u, v, a + Math.PI, L); } }
    // felt along the wall, open at the bridge
    { const gap = i < 2 ? 0.17 : 0, y1 = L + 0.78, y2 = L + 1.95, a0 = Math.PI + gap, a1 = Math.PI * 3 - gap; hoop(INNER(y1) - 0.06, y1, y2, -1, '#8d8b88', 8, a0, a1, INNER(y2) - 0.06); flat(INNER(y2) - 0.07, INNER(y2) + 0.02, y2, false, '#a9a7a2', 0, { a0, a1 }); if (gap) for (const a of [a0, a1]) face([pol(INNER(y1) - 0.06, a, y1), pol(INNER(y1) + 0.02, a, y1), pol(INNER(y2) + 0.02, a, y2), pol(INNER(y2) - 0.06, a, y2)], [Math.sin(a) * (a === a0 ? 1 : -1), 0, -Math.cos(a) * (a === a0 ? 1 : -1)], '#77756f'); hoop(INNER(L) - 0.06, L, L + 0.1, -1, '#6f6b63', 0, a0, a1); flat(INNER(L) - 0.06, INNER(L) + 0.02, L + 0.1, false, '#7d7970', 0, { a0, a1 }); }
    // counters along the wall
    const R = INNER(L + 0.76) - 0.05; for (const [a0, a1] of COUNTERS[i]) { const m = Math.max(2, Math.round((a1 - a0) * R / 1.12)); flat(R - 0.62, R + 0.08, L + 0.74, false, '#eceae4', 0, { a0, a1 }); flat(R - 0.62, R + 0.08, L + 0.69, true, '#a7a49b', 0, { a0, a1 }); hoop(R - 0.62, L + 0.69, L + 0.74, -1, '#dcd9d1', 0, a0, a1);
      for (const [a, b] of arcs(a0, a1, m)) { const t = (a + b) / 2, [u, v] = spot(R - 0.98, t); office(u, v, t, L); block([spot(R - 1.28, a), spot(R - 1.28, b), spot(R + 0.12, b), spot(R + 0.12, a)], L, 0.75); const q = Math.round(t * 40) % 5; if (q < 2) laptop(...spot(R - 0.3, t), t, L + 0.745); if (q === 3) seat(u, v, t, L); }
      for (let k = 0; k <= m; k++) { const a = a0 + (a1 - a0) * k / m; if (k % 2 === 0) turned(0.46, 0.44, 0.035, a, R - 0.27, a, L + 0.96, '#d9a227'); if (k % 2 === 0 || k === m) turned(0.5, 0.69, 0.05, Math.min(a1 - 0.01, Math.max(a0 + 0.01, a)), R - 0.3, a, L + 0.345, '#8d9298'); } }
    // drop-shaped tables: beige, a red strip, grey-brown screens, a round lamp
    for (const [k, a] of DROPS[i].entries()) { const rr = DROPR[i], t = a + Math.PI / 2, y = L + 0.74, at = (x, z, h) => { const p = pol(rr, a, h); return [p[0] + Math.cos(t) * x + Math.cos(t + Math.PI / 2) * z, h, p[2] + Math.sin(t) * x + Math.sin(t + Math.PI / 2) * z]; }, out = Array.from({ length: 22 }, (_, j) => { const f = j / 22 * TAU; return [1.22 * Math.cos(f), 0.52 * Math.sin(f) * (1 + 0.22 * Math.cos(f))]; });
      for (let j = 0; j < 22; j++) { const [p, q] = [out[j], out[(j + 1) % 22]], c = at(0, 0, y); for (const [h, up1, hex] of [[y, 1, '#d8c39c'], [y - 0.045, -1, '#8f8064']]) { const A = at(...p, h), B = at(...q, h); S.push(tris([c[0], h, c[2], ...A, ...B], [0, up1, 0, 0, up1, 0, 0, up1, 0], Array(6).fill(0), hex)); } const A = at(...p, y), B = at(...q, y), o = at((p[0] + q[0]) / 2 * 2, (p[1] + q[1]) / 2 * 2, y), nn = [o[0] - c[0], 0, o[2] - c[2]], l = Math.hypot(nn[0], nn[2]); face([[A[0], y - 0.045, A[2]], [B[0], y - 0.045, B[2]], B, A], nn.map(e => e / l), '#c4ae86'); }
      for (const [x, z, w, h, d, yy, hex] of [[0, 0, 1.3, 0.008, 0.3, y + 0.004, '#c8463a'], [-0.42, 0.24, 0.035, 0.4, 0.42, y + 0.2, '#74665f'], [-0.42, -0.24, 0.035, 0.4, 0.42, y + 0.2, '#74665f'], [0.42, 0.25, 0.035, 0.4, 0.44, y + 0.2, '#74665f'], [0.42, -0.25, 0.035, 0.4, 0.44, y + 0.2, '#74665f'], [-0.6, 0, 0.06, 0.7, 0.5, L + 0.35, '#3a3d41'], [0.6, 0, 0.06, 0.7, 0.5, L + 0.35, '#3a3d41']]) turned(w, h, d, a, rr, t, yy, hex, 0, x, z);
      { const p = at(0, 0, 0); put(new THREE.CylinderGeometry(0.02, 0.05, 0.16, 8).translate(p[0], y + 0.08, p[2]), '#c9cdd0'); put(new THREE.SphereGeometry(0.1, 12, 8).translate(p[0], y + 0.24, p[2]), '#fff1d2', 6); }
      for (const z of [-1, 1]) for (const x of [-0.78, 0, 0.78]) { const p = at(x, z * 0.8, 0), f = t - z * Math.PI / 2, busy = i === 3 && k === 1 && z === 1 && x === 0; office(p[0], p[2], f, L); if ((k + x * 3 + z) % 2 === 0 || busy) laptop(...((q) => [q[0], q[2]])(at(x, z * 0.3, 0)), f, L + 0.745); if (busy) readers.push([p[0], p[2], f, L]); else if (x === 0 && (k + i) % 2 === 0) seat(p[0], p[2], f, L); }
      block([[-1.3, -1.12], [1.3, -1.12], [1.3, 1.12], [-1.3, 1.12]].map(q => { const p = at(...q, 0); return [p[0], p[2]]; }), L, 0.75); }
    // the name, written on the wall over the felt
    { const [word, am] = NAMES[i], w = script(word), size = 0.21, y = L + 2.2; for (const st of w.strokes) { const pts = st.map(([x, h]) => { const yy = y + h * size, rr = INNER(yy) - 0.035; return new THREE.Vector3(...pol(rr, am + x * size / rr, yy)); }); put(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, 0.021, 6), '#1d2a70'); for (const p of [pts[0], pts.at(-1)]) put(new THREE.SphereGeometry(0.021, 6, 4).translate(p.x, p.y, p.z), '#1d2a70'); } }
    // the wall of the cone; the lower two floors have a doorway to a bridge
    const rw = INNER(L + 1.8), g = i < 2 ? G(rw) : 0; for (const [a, b] of arcs(Math.PI + g, Math.PI * 3 - g, 28)) block([spot(rw, a), spot(rw, b), spot(rw + 0.45, b), spot(rw + 0.45, a)], L, 3.0);
  }
  // the stair itself: pale stone treads on two dark curved beams
  for (const s of SPIRAL) { const slope = a => { const t = a - s.a0, m = s.mid, k = m && t > m.after * s.step ? Math.max(m.after * s.step, t - m.arc) : t; return s.base + s.rise * (1 + k / s.step); };
    for (let k = 1; k < s.n; k++) { const a = s.at(k), b = s.at(k + 1), y = s.base + s.rise * k; wedge(s.r0 + 0.03, s.r1 - 0.03, a, Math.min(b + 0.004, s.end), y - 0.07, y, '#cbc8bd'); }
    const N = Math.round((s.end - s.a0) / s.step * 1.5); for (const r of [s.r0 + 0.45, s.r1 - 0.45]) for (const [a, b] of arcs(s.a0, s.end + 0.01, N)) bar(pol(r, a, Math.max(s.base + 0.06, slope(a) - s.rise - 0.13)), pol(r, b, Math.max(s.base + 0.06, slope(b) - s.rise - 0.13)), 0.13, 0.2, '#3b4650', [Math.cos(a), 0, Math.sin(a)]);
    for (const r of [s.r0 + 0.05, s.r1 - 0.05]) guard(r, s.a0 + 0.01, s.end, slope, { drop: 0.1 }); }
  // over the top floor: a ceiling of boards, and the well of light with its glass
  flat(4.4, INNER(SKY) + 0.06, SKY, true, '#b9743c', 3); hoop(4.4, SKY - 0.05, 20.95, -1, EDGEHEX); flat(4.4, 4.52, SKY - 0.05, true, EDGEHEX); hoop(4.52, SKY - 0.05, SKY, 1, EDGEHEX); flat(4.4, INNER(20.95) + 0.06, 20.95, false, '#d6d5cf');
  flat(0, CONE.r(CONE.top) - 0.2, CONE.top - 0.4, true, '#ffffff', 5); for (let k = 0; k < 12; k++) bar([cu, CONE.top - 0.5, cv], pol(CONE.r(CONE.top) - 0.3, k / 12 * TAU, CONE.top - 0.5), 0.08, 0.12, '#d9dad6', [0, 1, 0]); // the light at the top
  // a sign that asks for silence, a fire hose and plants on the top floor
  const hush = (r, a, L) => { const t = a, y = L + 0.06, p = (x, z, h) => { const q = pol(r, a, h); return [q[0] + Math.cos(t) * z - Math.sin(t) * x, h, q[2] + Math.sin(t) * z + Math.cos(t) * x]; }; turned(0.05, 1.3, 0.72, a, r, t, y + 0.65, '#a8203a'); put(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 24, 1, false, 0, Math.PI).rotateX(Math.PI / 2).rotateZ(Math.PI / 2).rotateY(Math.PI / 2 - t).translate(...pol(r, a, y + 1.3)), '#a8203a'); turned(0.42, 0.08, 0.76, a, r, t, L + 0.04, '#7d1629');
    for (const [text, h, yy] of [['Focus', 0.17, 1.36], ['area', 0.11, 1.2], ['Please', 0.13, 0.86], ['stay silent', 0.13, 0.7]]) for (const sd of [-1, 1]) { const m = label(text, h, { color: '#ffffff', weight: 700, font: 'Georgia, serif', glow: 0.3 }), q = p(0, sd * 0.03, y + yy); m.position.set(...q); m.rotation.y = Math.PI / 2 - t + (sd < 0 ? Math.PI : 0); group.add(m); } block(ring(...spot(r, a), 0.4, 8), L, 1.7); };
  hush(6.4, 3.35, RINGS[3]); hush(11.2, 2.45, RINGS[0]);
  { const L = RINGS[3], a = 6.85, y = L + 1.35, r = INNER(y) - 0.14; put(new THREE.CylinderGeometry(0.33, 0.33, 0.14, 22).rotateX(Math.PI / 2).rotateY(Math.PI / 2 - a).translate(...pol(r, a, y)), '#c2261f'); put(new THREE.CylinderGeometry(0.1, 0.1, 0.17, 14).rotateX(Math.PI / 2).rotateY(Math.PI / 2 - a).translate(...pol(r, a, y)), '#22252a'); turned(0.03, 0.22, 0.3, a, INNER(L + 2.35) - 0.04, a, L + 2.35, '#e23b30', 6); }
  for (const [r, a, k] of [[4.95, 6.35, 1.25], [5.0, 6.62, 1.1], [4.95, 8.45, 1.2], [5.0, 3.0, 1.15]]) plant(...spot(r, a), k, RINGS[3]);
  plant(...spot(10.9, 0.95), 1.2, RINGS[0]); plant(...spot(10.1, 2.2), 1.2, RINGS[1]);
  for (let k = 0; k < 10; k++) { const a = (k + 0.5) / 10 * 6.2832, A = new THREE.Vector3(...pol(13.9, a, F)), B = new THREE.Vector3(...pol(CONE.r(L1 - SLAB) - 0.3, a, L1 - SLAB + 0.05)); put(new THREE.CylinderGeometry(0.2, 0.2, A.distanceTo(B), 12).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize())).translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), '#9aa1a6'); put(new THREE.CylinderGeometry(0.34, 0.34, 0.04, 16).translate(A.x, F + 0.02, A.z), '#6c7276'); const q = pol(13.65, a, 0); block(ring(q[0], q[2], 0.34, 8), F, 2.4); }
  // the two bridges from the galleries to the rings
  for (let k = 0; k < 2; k++) { const [ya, yb] = BRIDGES[k], u1 = cu - CONE.r(RINGS[k]) + 0.3, mid = u => bridgeAt(u, k); bar([EDGE - 0.1, ya - 0.09, cv], [u1, yb - 0.09, cv], 0.18, DOOR * 2, '#7d858d', [0, 1, 0]);
    for (const v of BRIDGE) { bar([EDGE - 0.1, ya - 0.16, v], [u1, yb - 0.16, v], 0.32, 0.1, STEEL, [0, 1, 0]); const end = cu - CONE.r(RINGS[k]) - 0.04; rail([EDGE, ya, v], [end, mid(end), v]); }
    for (const u of [EDGE + 2.6, EDGE + 5.2]) for (const v of BRIDGE) bar([u, mid(u) - 0.2, v], [u, under(u) + 0.05, v], 0.03, 0.03, '#b9bec2', [0, 0, 1]); }

  // ================= the rooms on the south side: storeys of black framed glass, a floor between them, two galleries in front
  { const v = 6.02, cells = 18, w = 41.7 / cells, PITCH = 3.4, top = u => under(u) + 0.02; for (let c = 0; c < cells; c++) for (let f = 0; f < 4; f++) { const u = BACK + w * (c + 0.5), y = F + PITCH * f, H = Math.min(PITCH - 0.3, top(u + w / 2) - y); if (H < 0.4) continue; const r = Math.abs(Math.sin(c * 12.9 + f * 78.2) * 43758.5) % 1;
      box(u, y + H / 2, v - 0.02, w, H, 0.06, r < 0.25 ? '#a7683a' : r < 0.6 ? '#b9b7ae' : r < 0.8 ? '#8d8f8c' : '#d8d3c4'); if (H > 2) { box(u - w * 0.12, y + H - 0.35, v + 0.02, w * 0.5, 0.06, 0.02, '#fff0d4', 6); if (r < 0.6) { box(u, y + 0.75, v + 0.02, w * 0.6, 0.05, 0.03, '#77604a'); box(u, y + 0.37, v + 0.02, 0.06, 0.74, 0.03, '#77604a'); box(u + 0.3, y + 0.94, v + 0.02, 0.45, 0.34, 0.03, r < 0.4 ? '#9fc4dc' : '#2a2d30', r < 0.4 ? 6 : 0); } }
      for (const q of [u - w / 2, u]) box(q, y + H / 2, v + 0.08, 0.05, H, 0.08, DARK); for (const q of [0.03, 2.2, H - 0.03]) if (q < H) box(u, y + q, v + 0.08, w, 0.05, 0.08, DARK);
      if (top(u) > y + PITCH - 0.3) box(u, y + PITCH - 0.15, v + 0.05, w, 0.32, 0.16, '#b7b4ab'); } // the edge of the floor above
    face([[BACK, F, v + 0.13], [55, F, v + 0.13], [55, F + 0.12, v + 0.13], [BACK, F + 0.12, v + 0.13]], [0, 0, 1], '#4a4e52');
    Gl.push(tris([13.3, F, v + 0.1, 55, F, v + 0.1, 55, under(55), v + 0.1, 13.3, F, v + 0.1, 55, under(55), v + 0.1, 13.3, under(13.3), v + 0.1], Array(6).fill([0, 0, 1]).flat(), Array(12).fill(0), '#a9c4c6'));
    for (const [f, u1] of [[1, 54.6], [2, 36]]) { const y = F + PITCH * f, u0 = OUT + 0.2, m = (u0 + u1) / 2; box(m, y - 0.1, 6.65, u1 - u0, 0.24, 1.2, '#b7b4ab'); rail([u0, y, 7.2], [u1, y, 7.2], { open: true }); for (const u of [u0, u1]) rail([u, y, 6.1], [u, y, 7.2], { open: true }); for (let u = BACK + w * 3; u < u1 - 0.5; u += w * 2) bar([u, y - 0.85, v + 0.12], [u, y - 0.2, 7.1], 0.07, 0.09, DARK, [1, 0, 0]); } // struts, each on an upright of the glass front
    box(55, (F + under(55)) / 2, v + 0.02, 0.24, under(55) - F + 0.02, 0.3, WHITE); } // the corner

  // ================= furniture
  function chair(u, v, a, hex, y = F) { // a: the way you face
    const g = [[0, 0.45, 0, 0.42, 0.04, 0.42], [-0.2, 0.74, 0, 0.03, 0.34, 0.4], [-0.19, 0.4, 0.17, 0.025, 0.8, 0.025], [-0.19, 0.4, -0.17, 0.025, 0.8, 0.025], [0.17, 0.22, 0.17, 0.025, 0.44, 0.025], [0.17, 0.22, -0.17, 0.025, 0.44, 0.025]];
    for (const [i, [x, h, z, w, t, d]] of g.entries()) put(new THREE.BoxGeometry(w, t, d).translate(x, h, z).rotateY(-a).translate(u, y, v), i < 2 ? hex : '#9aa0a4');
  }
  function laptop(u, v, a, y) { const p = (x, h, w, t, d, hex, k, tilt = 0) => put(new THREE.BoxGeometry(w, t, d).rotateZ(tilt).translate(x, h, 0).rotateY(-a).translate(u, y, v), hex, k); p(0, 0.01, 0.22, 0.02, 0.32, '#3a3d42', 0); p(0.15, 0.12, 0.012, 0.22, 0.32, '#2a2c30', 0, -0.25); p(0.141, 0.12, 0.006, 0.19, 0.29, '#b9d3ea', 6, -0.25); }
  function screen(u, v, a, y) { const p = (x, h, z, w, t, d, hex, k = 0) => put(new THREE.BoxGeometry(w, t, d).translate(x, h, z).rotateY(-a).translate(u, y, v), hex, k); p(0.2, 0.01, 0, 0.2, 0.02, 0.24, '#26282b'); p(0.24, 0.15, 0, 0.04, 0.28, 0.05, '#26282b'); p(0.2, 0.37, 0, 0.04, 0.32, 0.5, '#1f2124'); p(0.177, 0.37, 0, 0.005, 0.28, 0.46, '#a8c8e6', 6); p(-0.08, 0.012, 0, 0.15, 0.02, 0.4, '#33363a'); }
  function seat(u, v, a, y = F) { const [x, z] = frame.at(u, v), [x1, z1] = frame.at(u + Math.cos(a), v + Math.sin(a)); seats.push({ x, z, y: y0 + y, yaw: Math.atan2(-(x1 - x), -(z1 - z)), out: -0.75, kind: 'study' }); }
  // a long table from (u, v0) to (u, v1), or along u when `turn` is set; n chairs a side. busy: which chairs are taken
  let tableNo = 0;
  function table(m, s0, s1, n, { turn = false, top = '#e2ded4', leg = '#a9aeb2', hex = '#3b3f45', pc = false, busy = [], w = 1.2 } = {}) {
    const P = (a, b) => (turn ? [b, a] : [a, b]), L = s1 - s0, mid = (s0 + s1) / 2, bx = (a, y, b, da, h, db, c, k = 0) => { const [u, v] = P(a, b), [du, dv] = P(da, db); box(u, F + y, v, du, h, dv, c, k); }, no = tableNo++;
    bx(m, 0.73, mid, w, 0.04, L, top); for (let s = s0 + 0.25; s < s1; s += (L - 0.5) / Math.max(1, Math.round(L / 2.4)) - 1e-6) { bx(m, 0.36, s, w * 0.7, 0.05, 0.05, leg); for (const q of [-1, 1]) bx(m + q * w * 0.36, 0.36, s, 0.05, 0.72, 0.05, leg); }
    if (pc) { bx(m, 0.98, mid, 0.03, 0.46, L - 0.1, '#eef0f0'); }
    for (let k = 0; k < n; k++) for (const q of [-1, 1]) { const s = s0 + L * (k + 0.5) / n, i = k * 2 + (q > 0 ? 1 : 0), a = turn ? (q > 0 ? -Math.PI / 2 : Math.PI / 2) : q > 0 ? Math.PI : 0, [u, v] = P(m + q * (w / 2 + 0.28), s), [lu, lv] = P(m + q * (w / 2 - 0.26), s), r = (i * 37 + no * 53) % 10, on = busy.includes(i);
      chair(u, v, a, hex); if (pc) screen(lu, lv, a, F + 0.75); else if (r < 4 || on) laptop(lu, lv, a, F + 0.75); else if (r < 6) { box(lu, F + 0.765, lv, 0.21, 0.03, 0.29, r < 5 ? '#f3f1ea' : '#2f5f9e'); }
      if (r === 3 || r === 8) box(...((x, y) => [x, F + 0.2, y])(...P(m + q * (w / 2 + 0.3), s + 0.42)), 0.24, 0.4, 0.28, ['#2b2d33', '#5a3a2a', '#2f4a6a'][no % 3]); // a bag on the floor
      if (on) readers.push([u, v, a, F]); else if (r % 3 === 0) seat(u, v, a); }
    const h = w / 2 + 0.45, [a0, b0] = P(m - h, s0), [a1, b1] = P(m + h, s1); block(rect(Math.min(a0, a1), Math.max(a0, a1), Math.min(b0, b1), Math.max(b0, b1)), F, 0.75);
  }
  table(22.6, 14.2, 19.9, 7, { busy: [5] }); table(22.4, 41.6, 50.6, 11, { busy: [4] }); table(29.6, 46.2, 53.4, 9, {});
  for (const [v, b] of [[26.4, []], [30.3, [3]], [34.2, []]]) table(v, 26.6, 33.4, 8, { turn: true, busy: b, top: '#d9c7a6' });
  for (const [u, a, b, q] of [[22.6, 66.6, 74.6, [6]], [30.7, 62.4, 70.2, []], [38.4, 58.6, 65.4, []]]) table(u, a, b, 7, { pc: true, hex: '#d2542a', busy: q });
  // red sofas and dark ones, a table and two big lamps between them
  for (const [k, u] of [22.7, 30.75, 38.8, 46.9].entries()) {
    for (const [v, hex, s] of [[9.0, '#b3161b', 1], [11.7, '#34343a', -1]]) { box(u, F + 0.24, v, 3.6, 0.44, 0.72, hex); box(u, F + 0.72, v - s * 0.4, 3.6, 1.36, 0.2, hex); for (const q of [-0.6, 0.6]) box(u + q * 1, F + 0.47, v + s * 0.02, 0.01, 0.02, 0.68, '#5d0d10'); block(rect(u - 1.8, u + 1.8, v - (s > 0 ? 0.52 : 0.36), v + (s > 0 ? 0.36 : 0.52)), F, 1.35);
      for (const q of [-1.1, 0.2, 1.3]) if ((k + Math.round(q * 3)) % 2) seat(u + q, v + s * 0.02, s * Math.PI / 2); }
    box(u, F + 0.73, 10.35, 3.2, 0.04, 0.7, '#e2ded4'); for (const q of [-1.2, 1.2]) box(u + q, F + 0.36, 10.35, 0.08, 0.72, 0.4, '#9aa0a4'); block(rect(u - 1.6, u + 1.6, 10.0, 10.7), F, 0.75);
    for (const q of [-1, 1]) { put(new THREE.CylinderGeometry(0.015, 0.015, 0.62, 6).translate(u + q, F + 1.05, 10.35), '#8f959a'); put(new THREE.CylinderGeometry(0.24, 0.26, 0.3, 18, 1).translate(u + q, F + 1.45, 10.35), '#f6dfa8', 6); laptop(u + q * 0.55, 10.55, -Math.PI / 2, F + 0.75); }
  }
  // the information desk under the cone: a blue bow with a white top
  { const du = 43, dv = 24.2, a0 = -1.9, a1 = 2.7, n = 26, P = (r, a) => [du + Math.cos(a) * r, dv + Math.sin(a) * r]; const quad = (q, nn, hex, k = 0) => face(q, nn, hex, k);
    for (let i = 0; i < n; i++) { const a = a0 + (a1 - a0) * i / n, b = a0 + (a1 - a0) * (i + 1) / n, m = (a + b) / 2, nn = [Math.cos(m), 0, Math.sin(m)], Q = (r, y1, y2) => { const [p, q] = [P(r, a), P(r, b)]; return [[p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y2, q[1]], [p[0], y2, p[1]]]; }, top = (r0, r1, y) => { const [p, q, s, t] = [P(r0, a), P(r1, a), P(r1, b), P(r0, b)]; return [[p[0], y, p[1]], [q[0], y, q[1]], [s[0], y, s[1]], [t[0], y, t[1]]]; };
      quad(Q(2.7, F + 0.12, F + 1.02), nn, '#1d2f86'); quad(Q(2.62, F, F + 0.12), nn, '#17181b'); quad(Q(2.72, F + 0.66, F + 0.72), nn, '#dfe8ff', 6); quad(Q(2.05, F, F + 1.02), nn.map(q => -q), '#8f9296'); quad(top(1.98, 2.8, F + 1.08), [0, 1, 0], '#f0efea'); quad(top(1.98, 2.8, F + 1.02), [0, -1, 0], '#d0cfca'); quad(Q(2.8, F + 1.02, F + 1.08), nn, '#f0efea');
      block([P(1.98, a), P(2.8, a), P(2.8, b), P(1.98, b)], F, 1.08); }
    for (const a of [a0, a1]) { const p = P(2.38, a); put(new THREE.BoxGeometry(0.72, 1.06, 0.06).rotateY(-a).translate(p[0], F + 0.53, p[1]), '#1d2f86'); }
    for (const a of [-0.9, 0.4, 1.7]) { const p = P(2.25, a); screen(p[0], p[1], a, F + 1.08); }
    const m = label('INFORMATION', 0.42, { color: '#ffffff', glow: 0.5, spacing: 0.08 }), p = P(3.2, 0.4); m.position.set(p[0] - 1.2, F + 2.75, p[1] - 0.5); m.rotation.y = -0.4 + Math.PI / 2; group.add(m);
    put(new THREE.BoxGeometry(0.06, 0.6, 2.9).rotateY(-0.4).translate(m.position.x - Math.cos(0.4) * 0.05, F + 2.75, m.position.z - Math.sin(0.4) * 0.05), '#1d2f86');
    for (const q of [-1.3, 1.3]) bar([m.position.x - Math.cos(0.4) * 0.05 - Math.sin(0.4) * q, F + 3.0, m.position.z - Math.sin(0.4) * 0.05 + Math.cos(0.4) * q], [m.position.x - Math.cos(0.4) * 0.05 - Math.sin(0.4) * q, L1 - SLAB + 0.02, m.position.z - Math.sin(0.4) * 0.05 + Math.cos(0.4) * q], 0.02, 0.02, STEEL, [1, 0, 0]);
    readers.push([du + 0.9, dv + 0.35, 0.4, F, 'desk']); }
  // low cases with books on the way in, lockers along the wall by the door, plants, bins
  for (const [v0, v1] of [[11.5, 16.9], [19.0, 24.4]]) { box(55.6, F + 0.62, (v0 + v1) / 2, 0.6, 1.24, v1 - v0, '#a9743c'); for (const s of [-1, 1]) face([[55.6 + s * 0.31, F + 0.1, v0 + 0.05], [55.6 + s * 0.31, F + 0.1, v1 - 0.05], [55.6 + s * 0.31, F + 1.2, v1 - 0.05], [55.6 + s * 0.31, F + 1.2, v0 + 0.05]], [s, 0, 0], WOOD, 4, F + 0.1); block(rect(55.25, 55.95, v0, v1), F, 1.25); }
  for (let k = 0; k < 11; k++) { const v = 14 + k * 1.0, u = 63.6 - (v + 1.3) / 35.3 * 2.4 - 0.32; for (let j = 0; j < 4; j++) { box(u, F + 0.25 + j * 0.47, v, 0.5, 0.45, 0.97, (k * 3 + j) % 5 ? '#d9dbdc' : '#2b6fb0'); box(u - 0.26, F + 0.25 + j * 0.47, v + 0.34, 0.02, 0.08, 0.03, DARK); } }
  block([[62.05, 13.4], [62.75, 13.4], [62.05, 24.6], [61.35, 24.6]], F, 1.9);
  function plant(u, v, s = 1, y = F) { put(new THREE.CylinderGeometry(0.27, 0.21, 0.5, 12).translate(u, y + 0.25, v), '#1d2f86'); for (let k = 0; k < 7; k++) { const a = k * 2.4, h = 0.5 + 0.17 * k * s; put(new THREE.IcosahedronGeometry(0.24, 0).scale(1, 1.3, 1).translate(u + Math.cos(a) * 0.17, y + h + 0.15, v + Math.sin(a) * 0.17), k % 2 ? '#4f7d3a' : '#3d6a31'); } block(ring(u, v, 0.3, 8), y, 1.6); }
  plant(56.6, 41.2); plant(59.6, 32.2, 1.1); plant(20.2, 36.6); plant(53.6, 8.1); plant(41.0, 54.5); plant(56.2, 0.6);
  for (const [u, v] of [[35.4, 45.4], [49.6, 23.6], [27.4, 60.4]]) { put(new THREE.CylinderGeometry(0.2, 0.18, 0.75, 14).translate(u, F + 0.375, v), '#2b2d30'); block(ring(u, v, 0.22, 8), F, 0.75); }
  // the wall by the entrance: boards of wood up to the height of a door, doors to the rooms behind it, prints in frames
  { const on = v => 63.2 - (v + 1.98) / 35.98 * 2, tilt = Math.atan2(2, 35.98), slab = (v, y, w, h, off, hex, k = 0) => put(new THREE.BoxGeometry(0.05, h, w).rotateY(-tilt).translate(on(v) - off, F + y, v), hex, k);
    slab(16.4, 1.35, 35, 2.7, 0.03, '#a9713c', 3); slab(16.4, 2.72, 35, 0.06, 0.06, '#7c4f28');
    for (const v of [3.2, 8.8, 27.0, 30.4]) { slab(v, 1.07, 1.02, 2.14, 0.07, '#23282c'); slab(v, 1.1, 0.8, 1.9, 0.09, '#7f97a3'); slab(v + 0.32, 1.05, 0.04, 0.3, 0.12, '#c9cdd0'); }
    for (const [v, hex] of [[1.0, '#1c25c4'], [5.6, '#d2542a'], [6.7, '#e8c34a'], [11.4, '#2f7f6a'], [28.7, '#b3161b']]) { slab(v, 1.65, 0.74, 1.04, 0.07, '#f2f0ea'); slab(v, 1.72, 0.58, 0.72, 0.08, hex); slab(v, 1.22, 0.5, 0.05, 0.08, '#6c6a65'); } }
  // round tables in the bay at the south window
  for (const [u, v] of [[58.4, 2.2], [59.8, 7.2], [58.2, 28.6]]) { put(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 20).translate(u, F + 0.73, v), '#e2ded4'); put(new THREE.CylinderGeometry(0.03, 0.03, 0.72, 8).translate(u, F + 0.36, v), '#8f959a'); put(new THREE.CylinderGeometry(0.24, 0.24, 0.03, 14).translate(u, F + 0.015, v), '#8f959a'); for (let k = 0; k < 3; k++) { const a = k * 2.094 + u; chair(u - Math.cos(a) * 0.78, v - Math.sin(a) * 0.78, a, '#b3161b'); if (k) seat(u - Math.cos(a) * 0.78, v - Math.sin(a) * 0.78, a); } block(ring(u, v, 0.95, 10), F, 0.75); }

  // ================= the glass between the hall and the study room at the north side, with two ways through
  { const a = [13.3, 66.7], b = [42, 52.2], L = Math.hypot(b[0] - a[0], b[1] - a[1]), P = s => [a[0] + (b[0] - a[0]) * s / L, a[1] + (b[1] - a[1]) * s / L], d = [(b[0] - a[0]) / L, 0, (b[1] - a[1]) / L], ways = [[4.2, 7.2], [20.6, 23.6]], H = 2.6; let s = 0;
    for (const [w0, w1] of [...ways, [L, L]]) { const n = Math.max(1, Math.round((w0 - s) / 1.6)), p = P(s), q = P(w0); for (let k = 0; k <= n; k++) { const m = P(s + (w0 - s) * k / n); bar([m[0], F, m[1]], [m[0], F + H, m[1]], 0.05, 0.1, DARK, d); } for (const y of [F + 0.04, F + H]) bar([p[0], y, p[1]], [q[0], y, q[1]], 0.06, 0.1, DARK, [0, 1, 0]);
      Gl.push(tris([p[0], F, p[1], q[0], F, q[1], q[0], F + H, q[1], p[0], F, p[1], q[0], F + H, q[1], p[0], F + H, p[1]], Array(6).fill([-d[2], 0, d[0]]).flat(), Array(12).fill(0), '#a9c4c6')); thin(p, q, F, H, 0.14); s = w1; } }

  // ================= put together
  const M = new THREE.Matrix4().makeBasis(new THREE.Vector3(frame.ux, 0, frame.uz), new THREE.Vector3(0, 1, 0), new THREE.Vector3(frame.vx, 0, frame.vz)).setPosition(frame.D[0], y0, frame.D[1]);
  const mesh = new THREE.Mesh(merge(S), hallMaterial()); mesh.layers.set(1); mesh.name = 'library-hall'; group.add(mesh, clearGlass(null, 0, 0, { list: Gl })); group.applyMatrix4(M);
  outerShell.applyMatrix4(M);
  U.uLib.value.set(frame.D[0], frame.D[1], frame.ux, frame.uz); U.uLibY.value = y0;

  const list = [], place = (x, z, y) => { // the floor under your feet, or null when this spot is not in the hall
    const [u, v] = frame.uv(x, z), r = Math.hypot(u - cu, v - cv), hh = roofAt(u);
    if (!(r < CONE.r(hh) - 0.1 ? y < y0 + CONE.top : y < y0 + hh - 1 && inside([walk], u, v))) return null;
    let best = F; for (const d of levels(u, v, list)) if (d <= y - y0 + STEP && d > best) best = d; return y0 + best;
  };
  const low = (x, z, y) => { // something overhead that is too low to walk under
    const [u, v] = frame.uv(x, z); if (u < BACK || u > CONE.u + 14 || place(x, z, y) === null) return false;
    for (const d of levels(u, v, list)) if (d > y - y0 + STEP && d - 0.2 < y - y0 + 1.7) return true; return false;
  };
  const solidAt = (x, z, y) => { // for the camera: in the skin of the cone, or in one of its floors
    const [u, v] = frame.uv(x, z), r = Math.hypot(u - cu, v - cv), h = y - y0; if (r > 13.2 || h < L1 - SLAB - 0.1 || h > CONE.top) return false;
    if (u < cu) for (const L of RINGS.slice(0, 2)) if (h > L && h < L + HEAD + 0.35 && u > cu - CONE.r(L) - 0.2 && u < cu - INNER(L + HEAD) + 0.2 && Math.abs(v - cv) < DOOR + 0.35 && (Math.abs(v - cv) > DOOR - 0.2 || h > L + HEAD - 0.2)) return true; // the frame of a doorway
    if (r > INNER(h) - 0.22 && r < CONE.r(h) + 0.22) return !(u < cu && Math.abs(v - cv) < DOOR - 0.1 && RINGS.slice(0, 2).some(L => h > L + 0.1 && h < L + HEAD - 0.1));
    const a = (Math.atan2(v - cv, u - cu) + TAU) % TAU; for (const [k, L] of RINGS.entries()) if (h > L - SLAB - 0.25 && h < L + 0.2 && r > VOID[k] - 0.1 && r < CONE.r(L) && !inSlot(k, r, a)) return true; return r > 4.3 && h > SKY - 0.25 && h < SKY + 0.3;
  };
  const people = (coarse ? readers.filter((_, i) => i % 3 === 0 || i === readers.length - 1) : readers).map(([u, v, a, y, what]) => { const [x, z] = frame.at(u, v), [x1, z1] = frame.at(u + Math.cos(a), v + Math.sin(a)); return { x, z, y: y0 + y, yaw: Math.atan2(-(x1 - x), -(z1 - z)), what }; });
  return { group, outerShell, solids, seats, people, place, low, solidAt, walk };
}
