// BK City, the Faculty of Architecture and the Built Environment (Julianalaan 134; built 1918-1923 as the chemistry
// building, the "Rode Scheikunde", architect G. van Drecht).
// From photos (Wikimedia Commons "Julianalaan 134, Delft": the monument photos of 2005 and one of December 2024;
// octatube.nl for the glass halls):
//   - dark brown brick; tall windows in threes with stone posts between them, single ones along the streets; a stone beam
//     over the lower windows, brick reliefs between the two storeys, small dark masks on the piers;
//   - a stone frieze with letters, blocks under the cornice, and above it one long strip of windows (the bright frames of
//     2009 have been grey-blue again since the last renovation) right under steep slate roofs with pale lead ridges;
//   - the entrance bay: stairs, three stepped stone arches, great windows of nine lights, stone and brick stripes, a tall
//     slate pyramid with a copper cupola, and ARCHITECTURE in white letters in front of it;
//   - two glass halls in the courtyards (2009), the orange grandstand in the eastern one;
//   - a ribbed brick tower with a green dome, some 50 m high, in the corner behind the western front wing. It is not on the
//     map: its place and height were worked out from the lines of sight in three photos.
// Footprint: OSM w44383236, halls w253723359 and w253724106, boiler house w44383240.
// Everything is drawn along the building's own axes: a runs north-east along the long front, b south-east.
import * as THREE from 'three';
import { NOGRID, merge, ccw, offset, gridMaterial, clearGlass, stick, std, boxGeo } from './kit.js';
import { edgeOf } from './detail.js';
import { tone } from '../look.js';
import { label } from '../label.js';

const BRICK = '#563a30', BRICK_D = '#40291f', RELIEF = '#36231d', STONE = '#bdaf94', STONE_L = '#cbbfa5', SLATE = '#4a4e54', SLATE_L = '#51565c', LEAD = '#a3a9ac', COPPER = '#6fa893', COPPER_D = '#5a917d', ZINC = '#8b9499', ORANGE = '#e8622a';
const at = (a, b) => [-250 + 0.6402 * a + 0.7682 * b, -725 - 0.7682 * a + 0.6402 * b];
const toWorld = y => new THREE.Matrix4().set(0.6402, 0, 0.7682, -250, 0, 1, 0, y, -0.7682, 0, 0.6402, -725, 0, 0, 0, 1);
// heights above the ground: windows below and above, frieze, cornice, the strip of windows, the roof's edge
const G0 = 1.3, G1 = 5.0, U0 = 6.7, U1 = 10.6, FRIEZE = 11.85, CORNICE = 12.45, STRIP = 13.75, EAVE = 13.92, RISE = 6.3, OUT = 0.32;
const PANE = 1.36, POST = 0.34, CELL = [PANE, 3.9], LIGHT = [1.02, 1.3];

// the outline of everything under the tall roofs
const RING = [[-26, -28.8], [-26, 4], [-3.2, 4], [12.9, 4], [36, 4], [36, -28.8], [48.7, -28.8], [48.7, -24.2], [128.1, -24.2], [128.1, -25.4], [141.5, -25.4], [141.5, -9], [128.1, -9], [128.1, -11.6], [95.1, -11.6], [95.1, 22.5], [81.8, 22.5], [81.8, -11.6],
  [48.7, -11.6], [48.7, 27.5], [76.7, 27.5], [76.7, 42.9], [48.7, 42.9], [48.7, 61], [36, 61], [36, 17.1], [13, 17.1], [-3.2, 17.1], [-26, 17.1], [-26, 74], [-38.9, 74], [-38.9, 63.4], [-81.4, 63.4], [-81.4, 69.9], [-93.6, 69.9], [-93.6, 36.9], [-81.4, 36.9], [-81.4, 51.2],
  [-38.9, 51.2], [-38.9, 28.6], [-38.9, 13.5], [-38.9, -12], [-45, -12], [-45, -6.6], [-57, -6.6], [-57, -10.9], [-78.7, -10.9], [-78.7, -5.5], [-91.8, -5.5], [-91.8, -25.3], [-78.7, -25.3], [-78.7, -24.1], [-38.9, -24.1], [-38.9, -28.8]];
// the roofs: [a0, a1, b0, b1, rise, first end, last end]: 1 slopes, 2 slopes under a pyramid, 0 runs into the roof next to it
const ROOFS = [[-38.9, -26, -28.8, 74, RISE, 2, 2], [36, 48.7, -28.8, 61, RISE, 2, 2], [-32.4, 42.3, 4, 17.1, RISE, 0, 0], [42.3, 141.5, -24.2, -11.6, RISE, 0, 2], [81.8, 95.1, -17.9, 22.5, RISE, 0, 1], [-91.8, -32.4, -24.1, -10.9, RISE, 2, 0],
  [-57, -32.4, -19.2, -6.6, RISE, 1, 0], [-87.5, -32.4, 51.2, 63.4, RISE, 0, 0], [-93.6, -81.4, 36.9, 69.9, RISE, 1, 1], [42.3, 76.7, 27.5, 42.9, RISE, 0, 1],
  // the pyramids on the ends of the wings
  [-38.9, -26, -28.8, -15.9, 8.4, 1, 1], [36, 48.7, -28.8, -16.1, 8.4, 1, 1], [128.1, 141.5, -25.4, -9, 8.6, 1, 1], [-91.8, -78.7, -25.3, -5.5, 8.4, 1, 1], [-38.9, -26, 61.1, 74, 8.4, 1, 1], [36, 48.7, 48.3, 61, 8.4, 1, 1]];
// lower parts with a flat roof: [a0, a1, b0, b1, height]
const LOW = [[101, 106.4, -11.6, -5.8, 10.3], [-57, -53.5, 7.8, 13.5, 3.8], [63.7, 67.3, 22.3, 27.5, 12.1], [-81.4, -66.9, 45.5, 51.2, 6.2]];
const BAY = [-3.2, 12.9, 0.8, 18.3], TOP = 13.5; // the entrance
const TOWER = [-41.95, -8.9];

// ---- a list of quads that becomes one geometry
const TRI = [0, 1, 2], TRI_ = [0, 2, 1], QUAD = [0, 1, 2, 0, 2, 3], QUAD_ = [0, 2, 1, 0, 3, 2], UP = [0, 1, 0], DOWN = [0, -1, 0];
class Quads {
  constructor() { this.P = []; this.N = []; this.C = []; this.U = []; this.G = []; }
  quad(q, n, hex, uv = null, glow = 0) { // four corners in order, and the way it faces
    const [a, b, c] = q, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
    const ok = (uy * vz - uz * vy) * n[0] + (uz * vx - ux * vz) * n[1] + (ux * vy - uy * vx) * n[2] > 0, t = tone(hex);
    for (const k of q.length === 3 ? (ok ? TRI : TRI_) : ok ? QUAD : QUAD_) { const p = q[k]; this.P.push(p[0], p[1], p[2]); this.N.push(n[0], n[1], n[2]); this.C.push(t.r, t.g, t.b); this.U.push(uv ? uv[k][0] : NOGRID, uv ? uv[k][1] : NOGRID); this.G.push(glow); }
  }
  // a plane facing up or outward: its normal follows from its corners
  slope(q, hex, down = false) { const [a, b, c] = q.map(p => new THREE.Vector3(...p)), n = b.sub(a).cross(c.sub(a)).normalize(); if ((n.y < 0) !== down) n.negate(); this.quad(q, [n.x, n.y, n.z], hex); }
  // part of a wall: along an edge from s0 to s1, y0 to y1 high, t metres out. uv: draw windows in it
  wall(e, s0, s1, y0, y1, t, hex, uv = null) { if (s1 - s0 < 1e-3 || y1 - y0 < 1e-3) return; const [x0, z0] = e.at(s0, t), [x1, z1] = e.at(s1, t); this.quad([[x0, y0, z0], [x1, y0, z1], [x1, y1, z1], [x0, y1, z0]], [e.n[0], 0, e.n[1]], hex, uv && [[uv[0], uv[2]], [uv[1], uv[2]], [uv[1], uv[3]], [uv[0], uv[3]]]); }
  // a block on a wall, from t0 to t1 out. faces: Front, Left, Right, Top, Bottom, bacK
  slab(e, s0, s1, y0, y1, t0, t1, hex, faces = 'FLRTB', glow = 0) {
    const [ax, az] = e.at(s0, t0), [bx, bz] = e.at(s1, t0), [cx, cz] = e.at(s1, t1), [dx, dz] = e.at(s0, t1), [n0, n1] = e.n, [u0, u1] = e.u; // the four corners on the ground: back left, back right, front right, front left
    const side = (x, z, q, w, n) => this.quad([[x, y0, z], [q, y0, w], [q, y1, w], [x, y1, z]], n, hex, null, glow), lid = (y, n) => this.quad([[ax, y, az], [bx, y, bz], [cx, y, cz], [dx, y, dz]], n, hex, null, glow);
    for (const f of faces) if (f === 'F') side(dx, dz, cx, cz, [n0, 0, n1]); else if (f === 'K') side(ax, az, bx, bz, [-n0, 0, -n1]); else if (f === 'L') side(ax, az, dx, dz, [-u0, 0, -u1]); else if (f === 'R') side(bx, bz, cx, cz, [u0, 0, u1]); else if (f === 'T') lid(y1, UP); else lid(y0, DOWN);
  }
  // a band round a ring, `out` metres proud of it; its top and its underside run back to `inn`
  band(ring, y0, y1, out, hex, { inn = 0, top = true, bottom = true } = {}) {
    const o = offset(ring, out), i = offset(ring, inn);
    for (let k = 0; k < o.length; k++) { const j = (k + 1) % o.length, e = edgeOf(o[k], o[j]); this.wall(e, 0, e.L, y0, y1, 0, hex); for (const [y, up, on] of [[y1, 1, top], [y0, -1, bottom]]) if (on) this.quad([[i[k][0], y, i[k][1]], [o[k][0], y, o[k][1]], [o[j][0], y, o[j][1]], [i[j][0], y, i[j][1]]], [0, up, 0], hex); }
  }
  flat(a0, a1, b0, b1, y, hex, up = 1, glow = 0) { this.quad([[a0, y, b0], [a1, y, b0], [a1, y, b1], [a0, y, b1]], [0, up, 0], hex, null, glow); }
  geometry() {
    const g = new THREE.BufferGeometry(), f = (k, a, n) => g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
    f('position', this.P, 3); f('normal', this.N, 3); f('uv', this.U, 2); f('color', this.C, 3); f('aGlow', this.G, 1); return g;
  }
}
const rect = (a0, a1, b0, b1) => ccw([[a0, b0], [a1, b0], [a1, b1], [a0, b1]]);
const sides = r => r.map((p, i) => edgeOf(p, r[(i + 1) % r.length]));

// one material for all the brick with its white windows, one for the strip under the roofs
let brickMat = null, stripMat = null;
const materials = () => [brickMat ||= gridMaterial({ cell: CELL, glass: [0.96, 0.965], frameHex: '#e6e3da', glassHex: '#3a444c', lit: 0.45, bars: [2, 4], deep: 0.2, brick: true, slate: true }), stripMat ||= gridMaterial({ cell: LIGHT, glass: [0.88, 0.84], frameHex: '#6d7b83', glassHex: '#51626e', lit: 0.4, bars: [1, 1], deep: 0.07 })];
function finish(y0, solidMat, S, W, T, extra = []) { // S: plain parts, W: brick, windows and slates, T: the strip
  const M = toWorld(y0), g = new THREE.Group(), add = (parts, mat) => { const q = parts.filter(p => !(p instanceof Quads) || p.P.length).map(p => (p instanceof Quads ? p.geometry() : p)); if (q.length) g.add(new THREE.Mesh(merge(q).applyMatrix4(M), mat)); };
  const [brick, strip] = materials(); add(S, solidMat); add(W, brick); add(T, strip); for (const m of extra) g.add(m); return g;
}
const block = (id, a0, a1, b0, b1, base, h, more = {}) => ({ id, rings: [ccw([at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)])], base, top: base + h, h, ...more });

// ---- where the windows go along a wall: [middle, how many side by side]
function openings(L, style) {
  if (Array.isArray(style)) return style; if (style === 'none' || L < 2.6) return [];
  if (style === 'single') { const n = Math.floor((L - 1) / 2.85); return Array.from({ length: n }, (_, i) => [0.5 + (L - 1) * (i + 0.5) / n, 1]); }
  if (style === 'end') return [[L * 0.15, 1], [L / 2, 3], [L * 0.85, 1]];
  const w = 3 * PANE + 2 * POST, n = Math.floor((L - 1.2 + 1.3) / (w + 1.3)); if (!n) return [[L / 2, 1]];
  const gap = (L - n * w) / (n + 1), out = []; for (let i = 0; i < n; i++) out.push([gap + w / 2 + i * (w + gap), 3]);
  if (gap > 3.4) for (let i = 0; i <= n; i++) out.push([gap / 2 + i * (w + gap), 1]);
  return out.sort((p, q) => p[0] - q[0]);
}
let room = 0;
function facade(S, W, e, style) {
  const list = openings(e.L, style); let from = 0, mask = 0;
  const pier = (s0, s1) => { // brick between the windows, its middle a little forward, a dark mask on it
    W.wall(e, s0, s1, 0, U1, 0, BRICK); if (s1 - s0 < 1 || style === 'none') return; W.slab(e, s0 + 0.24, s1 - 0.24, G0, U1, 0, 0.07, BRICK, 'FLR');
    if (style === 'single' || mask++ % 2 === 0) for (const y of style === 'single' ? [3.5, 8.9] : [8.9]) { const m = (s0 + s1) / 2; S.slab(e, m - 0.24, m + 0.24, y - 0.22, y + 0.22, 0.07, 0.2, '#2b2320', 'FLRTB'); S.slab(e, m - 0.14, m + 0.14, y - 0.34, y + 0.34, 0.07, 0.16, '#39302b', 'FLRTB'); }
  };
  for (const [m, k] of list) {
    const w = k * PANE + (k - 1) * POST, s0 = m - w / 2, s1 = m + w / 2; pier(from, s0); from = s1;
    W.wall(e, s0, s1, 0, G0, 0, BRICK); W.wall(e, s0, s1, G1, U0, 0, BRICK);
    for (const [y0, y1] of [[G0, G1], [U0, U1]]) {
      const id = 3 * room++; for (let i = 0; i < k; i++) { const s = s0 + i * (PANE + POST); W.wall(e, s, s + PANE, y0, y1, 0, BRICK, [(id + i) * PANE, (id + i + 1) * PANE, y0 === G0 ? 0 : CELL[1], y0 === G0 ? CELL[1] : 2 * CELL[1]]); if (i) { S.slab(e, s - POST, s, y0, y1, 0, 0.1, STONE, 'FLR'); S.slab(e, s - POST - 0.03, s + 0.03, y1 - 0.9, y1 - 0.5, 0, 0.15, STONE_L, 'FLRTB'); } }
    }
    S.slab(e, s0 - 0.24, s1 + 0.24, G1, G1 + 0.36, 0, 0.09, STONE_L, 'FLRTB'); S.slab(e, s0 - 0.14, s1 + 0.14, U0 - 0.2, U0, 0, 0.15, STONE, 'FLRTB');
    for (let i = 0; i < k; i++) { const c = s0 + PANE / 2 + i * (PANE + POST), y = (G1 + 0.36 + U0 - 0.2) / 2; S.wall(e, c - 0.52, c + 0.52, y - 0.42, y + 0.42, 0.02, RELIEF); for (const [x, q, r] of [[0, 0, 0.17], [-0.32, 0.2, 0.1], [0.32, 0.2, 0.1], [-0.32, -0.2, 0.1], [0.32, -0.2, 0.1]]) S.wall(e, c + x - r, c + x + r, y + q - r, y + q + r, 0.045, BRICK); }
  }
  pier(from, e.L);
}
// everything that runs round the building above the windows, and the plinth below
function trims(S, T, ring) {
  S.band(ring, -0.6, G0 - 0.15, 0.13, '#46322b', { bottom: false, top: false }); S.band(ring, G0 - 0.15, G0, 0.17, STONE, {});
  S.band(ring, U1, FRIEZE, 0.06, STONE, { top: false }); S.band(ring, U1 + 0.36, U1 + 0.44, 0.13, STONE_L); S.band(ring, FRIEZE - 0.08, FRIEZE + 0.03, 0.16, STONE_L);
  S.band(ring, FRIEZE + 0.27, CORNICE, 0.66, STONE, { inn: -0.35 }); S.band(ring, FRIEZE, FRIEZE + 0.27, 0.06, '#8d8068', { top: false, bottom: false });
  for (const e of sides(ring)) { const n = Math.floor((e.L - 0.3) / 0.98); for (let i = 0; i < n; i++) { const m = e.L / 2 + (i - (n - 1) / 2) * 0.98; S.slab(e, m - 0.24, m + 0.24, FRIEZE + 0.03, FRIEZE + 0.27, 0.06, 0.48, STONE_L, 'FLRB'); } }
  if (!T) return; const inner = offset(ring, -0.3); for (const e of sides(inner)) { const n = Math.max(1, Math.round(e.L / LIGHT[0])); T.wall(e, 0, e.L, CORNICE, STRIP, 0, '#5d6a72', [0, n * LIGHT[0], 0, LIGHT[1]]); }
  S.band(ring, STRIP, EAVE, OUT, ZINC, { inn: -0.3 });
}
// a hipped roof over a rectangle: closed from below, with pale lead along its ridge and hips
function roof(W, S, caps, [a0, a1, b0, b1, rise, h0, h1], y) {
  const long = a1 - a0 >= b1 - b0, d0 = h0 ? OUT : 0, d1 = h1 ? OUT : 0; a0 -= long ? d0 : OUT; a1 += long ? d1 : OUT; b0 -= long ? OUT : d0; b1 += long ? OUT : d1;
  const P = (s, t, h) => (long ? [s, y + h, t] : [t, y + h, s]), [s0, s1, t0, t1] = long ? [a0, a1, b0, b1] : [b0, b1, a0, a1], w = Math.min((t1 - t0) / 2, (s1 - s0) / 2), m = (t0 + t1) / 2, r0 = P(s0 + (h0 ? w : 0), m, rise), r1 = P(s1 - (h1 ? w : 0), m, rise);
  const c = [P(s0, t0, 0), P(s1, t0, 0), P(s1, t1, 0), P(s0, t1, 0)];
  W.slope([c[0], c[1], r1, r0], SLATE); W.slope([c[3], c[2], r1, r0], SLATE_L);
  const end = (p, q, r, hip, d) => { if (hip) W.slope([p, q, r], SLATE_L); else { const n = P(d, 0, 0), o = P(0, 0, 0); W.quad([p, q, r], [n[0] - o[0], 0, n[2] - o[2]], SLATE); } }; end(c[0], c[3], r0, h0, -1); end(c[1], c[2], r1, h1, 1);
  W.quad(c, [0, -1, 0], '#6b7075');
  const lead = (p, q) => caps.push(stick(p, q, 0.24, 0.1, LEAD, [q[2] - p[2], 0, p[0] - q[0]]));
  if (Math.hypot(r1[0] - r0[0], r1[2] - r0[2]) > 0.3) lead(r0, r1); if (h0 === 1) { lead(c[0], r0); lead(c[3], r0); } if (h1 === 1) { lead(c[1], r1); lead(c[2], r1); }
}

export default function bkcity({ building, solidMat }) {
  const y0 = building.base, ring = ccw(RING), S = new Quads(), W = new Quads(), T = new Quads(), caps = [], extra = [], solids = []; room = 0;
  for (const e of sides(ring)) {
    const mid = [(e.a[0] + e.b[0]) / 2, (e.a[1] + e.b[1]) / 2], front = e.n[1] < -0.9, street = (front && (mid[0] > 48 || mid[0] < -38.9)) || (Math.abs(e.n[0]) > 0.9 && (mid[0] > 141 || mid[0] < -91));
    facade(S, W, e, (mid[0] > -3.2 && mid[0] < 13 && e.L > 16 && e.L < 16.3) || (mid[0] === -38.9 && mid[1] > 13.5 && mid[1] < 28.6) ? 'none' : street ? 'single' : front && mid[1] < -28 ? 'end' : 'triple');
  }
  trims(S, T, ring);
  for (const r of ROOFS) roof(W, S, caps, r, EAVE); W.flat(-50.7, -32.4, -17.6, -12.9, EAVE + RISE - 0.03, SLATE);
  lectures(S, W, caps, solids, y0);
  for (const [a, b, long] of [[-32.4, -4, 0], [-32.4, 38, 0], [42.3, 12, 0], [42.3, -8, 0], [-12, 10.5, 1], [24, 10.5, 1], [70, -17.9, 1], [112, -17.9, 1], [-60, -17.5, 1], [-60, 57.3, 1], [88.4, 6, 0]]) caps.push(std(boxGeo(long ? 1.1 : 0.7, 0.7, long ? 0.7 : 1.1).translate(a, EAVE + RISE + 0.15, b), '#3b3f43')); // vents on the ridge
  for (const [a0, a1, b0, b1, h] of LOW) { // stairwells and extensions
    const r = rect(a0, a1, b0, b1); S.band(r, -0.6, G0 - 0.15, 0.13, '#46322b', { bottom: false }); S.band(r, h - 0.4, h, 0.14, STONE, { inn: -0.3 }); W.flat(a0, a1, b0, b1, h - 0.12, '#6b7075');
    for (const e of sides(r)) { const n = Math.max(e.L > 2.4 ? 1 : 0, Math.floor((e.L - 1) / 2.7)), id = 3 * room++; W.wall(e, 0, e.L, 0, h, 0, BRICK); for (let i = 0; i < n; i++) for (const [y, H] of h > 7 ? [[1.3, 3.2], [6.2, 3.2]] : [[1.3, 3.2]]) { const m = 0.5 + (e.L - 1) * (i + 0.5) / n; W.wall(e, m - PANE / 2, m + PANE / 2, y, y + H, 0.03, BRICK, [id * PANE, (id + 1) * PANE, 0, CELL[1]]); S.slab(e, m - 0.82, m + 0.82, y - 0.16, y, 0, 0.12, STONE); S.slab(e, m - 0.9, m + 0.9, y + H, y + H + 0.28, 0, 0.1, STONE_L); } }
    solids.push(block(`bk-low${a0}`, a0, a1, b0, b1, y0, h));
  }
  entrance(S, W, caps, extra, solids, y0);
  // the name the building got as a school, cut in the frieze on both sides of the entrance
  for (const [text, a, w] of [['TECHNISCHE', 24.4, 20.5], ['HOGESCHOOL', -14.6, 20.5]]) { const m = label(text, 0.62, { color: '#3a3028', weight: 500, font: 'Georgia, "Times New Roman", serif', spacing: 2.6 }), [x, z] = at(a, 4 - 0.09); m.position.set(x, y0 + (U1 + 0.44 + FRIEZE - 0.08) / 2, z); m.rotation.y = Math.atan2(-0.7682, -0.6402); m.scale.x = Math.min(1.4, w / m.geometry.parameters.width); extra.push(m); }
  tower(S, W, caps);
  solids.push(block('bk-tower', TOWER[0] - 3, TOWER[0] + 3, TOWER[1] - 3, TOWER[1] + 3, y0, 49));
  // you can walk up the stairs to the doors: the wall you meet stands behind the arches
  const steps = (x, z) => { const u = x + 250, v = z + 725, a = 0.6402 * u - 0.7682 * v, b = 0.7682 * u + 0.6402 * v; return a < BAY[0] || a > BAY[1] || b > BAY[2] + 3.2 || b < BAY[2] - 1.8 ? null : y0 + 0.9 - 0.15 * Math.max(0, Math.ceil((BAY[2] - b) / 0.36)); };
  return { steps, object: finish(y0, solidMat, [S, ...caps], [W], [T], extra), rings: [ccw(ring.map(p => at(...p)))], solids };
}

function entrance(S, W, caps, extra, solids, y0) {
  const [a0, a1, b0, b1] = BAY, L = a1 - a0, e = edgeOf([a0, b0], [a1, b0]), D = 3.2, FLOOR = 0.9, MID = [3.35, 8.05, 12.75], PIL = [0.95, 5.7, 10.4, 15.15], HALF = 1.45, SPRING = 3.85;
  const out = (s, t) => at(a0 + s, b0 - t);
  // ---- the porch: piers, stepped arches, floor, stairs
  const holes = MID.map(m => [m - HALF, m + HALF]), piers = [[0, holes[0][0]], [holes[0][1], holes[1][0]], [holes[1][1], holes[2][0]], [holes[2][1], L]];
  piers.forEach(([s0, s1], i) => { const d = i % 3 ? 1.3 : D; S.slab(e, s0, s1, 0, 4.6, -d, 0, STONE, 'FLRK'); solids.push(block(`bk-pier${i}`, a0 + s0, a0 + s1, b0, b0 + d, y0, 4.6)); });
  for (const [s0, s1] of holes) { for (let k = 1; k <= 3; k++) { const y = SPRING + (k - 1) * 0.25, w = 0.22 * k; S.slab(e, s0, s0 + w, y, y + 0.25, -1.3, 0, STONE_L, 'FKBR'); S.slab(e, s1 - w, s1, y, y + 0.25, -1.3, 0, STONE_L, 'FKBL'); } S.slab(e, s0 + 0.1, s1 - 0.1, 5.05, 5.75, 0, 0.08, STONE_L); }
  S.slab(e, 0, L, 4.6, 6.2, -1.3, 0, STONE, 'FBK'); S.flat(a0, a1, b0 + 1.3, b0 + D, 4.7, '#a89a7e', -1); S.slab(e, -0.12, L + 0.12, 6.2, 6.45, 0, 0.2, STONE_L);
  S.wall(e, holes[0][0], holes[2][1], FLOOR, 4.7, -D + 0.24, '#aea084'); // clear of the plinth behind it
  S.slab(e, 0, L, 0, FLOOR, -D, 0.02, '#8f897d', 'FT'); for (let k = 1; k <= 5; k++) S.slab(e, 0.5, L - 0.5, 0, FLOOR - k * 0.15, (k - 1) * 0.36, k * 0.36, k % 2 ? '#99938a' : '#8f897f', 'FT');
  for (const [s0, s1] of [[-0.15, 0.5], [L - 0.5, L + 0.15]]) { S.slab(e, s0, s1, 0, 1.15, 0, 2.0, STONE); S.slab(e, s0 - 0.05, s1 + 0.05, 1.15, 1.3, 0, 2.05, STONE_L); solids.push(block(`bk-cheek${s0}`, a0 + s0, a0 + s1, b0 - 2, b0, y0, 1.3)); }
  solids.push({ ...block('bk-over', a0, a1, b0, b0 + D, y0, TOP), minY: y0 + 4.6 });
  { // the oak doors in the middle, windows beside them and behind the other two arches
    const t = -D + 0.25, m = MID[1], put = (s0, s1, y1, y2, d, hex, glow = 0) => S.slab(e, s0, s1, y1, y2, t, t + d, hex, 'FLRTB', glow);
    put(m - 1.12, m + 1.12, FLOOR, 3.75, 0.1, '#6d4221'); for (const k of [-1, 1]) { const c = m + k * 0.5; put(c - 0.46, c + 0.46, FLOOR + 0.05, 3.55, 0.15, '#96602c'); for (const x of [-0.2, 0.2]) for (let q = 0; q < 4; q++) put(c + x - 0.13, c + x + 0.13, 1.75 + q * 0.43, 2.1 + q * 0.43, 0.17, '#f3d9a0', 0.35); put(m + k * 0.09 - 0.03, m + k * 0.09 + 0.03, 1.75, 2.15, 0.24, '#d8b25a'); put(m + k * 1.16 - 0.03, m + k * 1.32, FLOOR, 3.75, 0.2, STONE_L); }
    const pane = (s, w, y, h) => { const id = 3 * room++; W.wall(e, s - w / 2, s + w / 2, y, y + h, t + 0.03, BRICK, [id * PANE, (id + 1) * PANE, 0, CELL[1]]); };
    for (const c of [MID[0], MID[2]]) { for (const x of [-0.86, 0, 0.86]) pane(c + x, 0.74, 2.0, 1.75); put(c - 1.35, c + 1.35, 1.82, 2.0, 0.12, STONE_L); put(c - 1.35, c + 1.35, 3.75, 3.95, 0.1, STONE_L); }
    for (const c of MID) S.slab(e, c - 0.16, c + 0.16, 4.42, 4.7, -2.2, -1.9, '#ffe6b0', 'FLRBK', 1);
    solids.push(block('bk-doors', a0, a1, b0 + D - 0.25, b0 + D + 1, y0, TOP));
  }
  // ---- the storey above: brick, great windows of nine lights, a carved band, stripes, stone-capped pilasters
  const LW = 0.88, LH = 1.38, SILL = 7.35, HEAD = SILL + 3 * LH + 0.34; let from = 0;
  for (const m of MID) {
    const s0 = m - 1.5, s1 = m + 1.5, id = 3 * room++; W.wall(e, from, s0, 6.2, TOP, 0, BRICK); from = s1; W.wall(e, s0, s1, 6.2, SILL, 0, BRICK); W.wall(e, s0, s1, HEAD, TOP, 0, BRICK);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const s = s0 + i * (LW + 0.18), y = SILL + j * (LH + 0.17); W.wall(e, s, s + LW, y, y + LH, 0, BRICK, [(id + i) * PANE, (id + i + 1) * PANE, (3 + j) * CELL[1], (4 + j) * CELL[1]]); }
    for (let i = 1; i < 3; i++) { const s = s0 + i * (LW + 0.18) - 0.18, y = SILL + i * (LH + 0.17) - 0.17; S.slab(e, s, s + 0.18, SILL, HEAD, 0, 0.09, STONE, 'FLR'); S.slab(e, s0, s1, y, y + 0.17, 0, 0.07, STONE, 'FTB'); }
    S.slab(e, s0 - 0.2, s1 + 0.2, HEAD, HEAD + 0.3, 0, 0.1, STONE_L); S.slab(e, s0 - 0.35, s1 + 0.35, SILL - 0.18, SILL, 0, 0.17, STONE);
    S.wall(e, m - 1.75, m + 1.75, 6.5, 7.12, 0.02, RELIEF); for (let k = 0; k < 7; k++) { const c = m - 1.5 + k * 0.5; S.wall(e, c - 0.18, c + 0.18, 6.62, 7.0, 0.045, '#6a4436'); S.wall(e, c - 0.09, c + 0.09, 6.71, 6.91, 0.06, RELIEF); }
  }
  W.wall(e, from, L, 6.2, TOP, 0, BRICK);
  const body = rect(a0, a1, b0, b1); // its other sides
  for (const f of sides(body)) { if (f.n[1] < -0.9) continue; const front = Math.abs(f.n[0]) > 0.9; W.wall(f, 0, f.L, front ? 0 : U1, TOP, 0, BRICK); if (!front) facade(S, W, f, [[2.8, 2], [L / 2, 3], [L - 2.8, 2]]); if (front) { const s = f.n[0] < 0 ? f.L - (4 - b0) : 0; S.slab(f, s, s + 4 - b0, 0, 6.2, 0, 0.03, STONE, 'FLRT'); S.slab(f, s, s + 4 - b0, 6.2, 6.45, 0, 0.18, STONE_L); for (let k = 0; k < 4; k++) S.slab(f, s, s + 4 - b0, 12.3 + k * 0.3, 12.45 + k * 0.3, 0, 0.08, STONE); } }
  for (let k = 0; k < 4; k++) S.slab(e, 0, L, 12.3 + k * 0.3, 12.45 + k * 0.3, 0, 0.08, STONE);
  for (const p of PIL) { S.slab(e, p - 0.47, p + 0.47, 0, 6.2, 0, 0.3, STONE, 'FLRT'); S.slab(e, p - 0.54, p + 0.54, 5.5, 5.95, 0, 0.36, STONE_L); W.slab(e, p - 0.47, p + 0.47, 6.45, 11.5, 0, 0.32, BRICK, 'FLR'); S.slab(e, p - 0.12, p + 0.12, 10.4, 11.6, 0.32, 0.4, STONE, 'FLRB'); S.slab(e, p - 0.52, p + 0.52, 11.5, 13.35, 0, 0.38, STONE, 'FLRTB'); S.slab(e, p - 0.36, p + 0.36, 13.35, 13.95, -0.1, 0.32, STONE_L, 'FLRTK'); }
  S.band(body, TOP, TOP + 0.14, 0.16, '#e4e2da', { inn: -0.6 });
  // ---- the slate pyramid, cut off under the cupola
  const r0 = [a0 + 0.25, a1 - 0.25, b0 + 0.25, b1 - 0.25], ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, yb = 14.5, yt = 23.7, q = 1.5;
  for (const f of sides(rect(...r0))) W.wall(f, 0, f.L, TOP, yb, 0, SLATE);
  const B = [[r0[0], yb, r0[2]], [r0[1], yb, r0[2]], [r0[1], yb, r0[3]], [r0[0], yb, r0[3]]], U = [[ca - q, yt, cb - q], [ca + q, yt, cb - q], [ca + q, yt, cb + q], [ca - q, yt, cb + q]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; W.slope([B[i], B[j], U[j], U[i]], i % 2 ? SLATE_L : SLATE); caps.push(stick(B[i], U[i], 0.24, 0.1, LEAD, [U[i][2] - B[i][2], 0, B[i][0] - U[i][0]])); }
  const cyl = (r1, r2, h, y, hex, n = 8, turn = Math.PI / 8) => caps.push(std(new THREE.CylinderGeometry(r1, r2, h, n).rotateY(turn).translate(ca, y + h / 2, cb), hex));
  cyl(1.75, 1.85, 1.9, 22.7, SLATE); cyl(1.98, 1.98, 0.16, 24.6, COPPER); cyl(1.22, 1.22, 1.6, 24.7, '#2d2b27'); cyl(1.72, 1.72, 0.34, 26.3, COPPER);
  for (let i = 0; i < 8; i++) { const w = i * Math.PI / 4 + Math.PI / 8, x = Math.cos(w), z = Math.sin(w); caps.push(std(new THREE.CylinderGeometry(0.2, 0.2, 1.75, 7).translate(ca + x * 1.62, 25.6, cb + z * 1.62), COPPER_D), std(boxGeo(0.34, 0.26, 0.34).rotateY(-w).translate(ca + x * 1.82, 26.5, cb + z * 1.82), COPPER)); }
  caps.push(std(new THREE.SphereGeometry(1.58, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(ca, 26.6, cb), COPPER), std(new THREE.SphereGeometry(0.17, 8, 6).translate(ca, 28.3, cb), COPPER_D));
  // ---- ARCHITECTURE, standing on the edge of the roof
  const yaw = Math.atan2(-0.7682, -0.6402); for (const [t, hex] of [[0.02, '#7d858a'], [0.12, '#f4f4f1']]) { const m = label('ARCHITECTURE', 1.52, { color: hex, weight: 900, font: '"Arial Black", Arial, sans-serif', glow: hex === '#f4f4f1' ? 0.6 : 0 }), [x, z] = out(L / 2, t); m.position.set(x, y0 + 14.42, z); m.rotation.y = yaw; m.scale.x = 12.8 / m.geometry.parameters.width; extra.push(m); }
  for (let k = 0; k < 7; k++) S.slab(e, 1.75 + k * 2.1 - 0.03, 1.75 + k * 2.1 + 0.03, TOP + 0.1, 14.9, -0.12, -0.06, '#5c6368', 'FLRK'); S.slab(e, 1.6, L - 1.6, 13.8, 13.86, -0.12, 0, '#5c6368', 'FTBK');
}

// the lecture rooms beside the tower: a tall block with stripes like the entrance, and a lower one with its roof straight on
// the cornice, without the strip of windows
function lectures(S, W, caps, solids, y0) {
  const A = [-56.4, -38.9, 13.5, 28.6], B = [-66.3, -56.4, 13.8, 28.3], top = 14.4, ra = rect(...A), rb = rect(...B);
  for (const e of sides(ra)) {
    if (e.n[0] > 0.9) { W.wall(e, 0, e.L, STRIP, top, 0, BRICK); continue; }
    W.wall(e, 0, e.L, 0, G0, 0, BRICK); const long = Math.abs(e.n[1]) > 0.9, n = long ? 4 : 0, w = e.L / (n || 1); let from = 0;
    for (let i = 0; i < n; i++) { const m = w * (i + 0.5), id = 3 * room++; W.wall(e, from, m - 1.5, G0, top, 0, BRICK); from = m + 1.5; W.wall(e, m - 1.5, m + 1.5, 11, top, 0, BRICK);
      for (let j = 0; j < 3; j++) for (let k = 0; k < 2; k++) { const s = m - 1.5 + j * 1.04, y = G0 + k * 4.95; W.wall(e, s, s + 0.92, y, y + 4.75, 0, BRICK, [(id + j) * PANE, (id + j + 1) * PANE, k * CELL[1], (k + 1) * CELL[1]]); if (j) S.slab(e, s - 0.12, s, G0, 11, 0, 0.14, STONE, 'FLR'); }
      S.slab(e, m - 1.5, m + 1.5, G0 + 4.75, G0 + 4.95, 0, 0.1, STONE, 'FTB'); S.slab(e, m - 1.7, m + 1.7, 11, 11.35, 0, 0.12, STONE_L); }
    W.wall(e, from, e.L, G0, top, 0, BRICK); for (let i = 0; i <= n; i++) if (n) { const s = Math.min(e.L - 0.5, Math.max(0.5, w * i)); S.slab(e, s - 0.42, s + 0.42, G0, top - 0.2, 0, 0.3, STONE, 'FLRT'); S.slab(e, s - 0.12, s + 0.12, G0, top - 0.8, 0.3, 0.4, STONE_L, 'FLRT'); }
    for (let k = 0; k < 4; k++) S.slab(e, 0, e.L, 12.7 + k * 0.33, 12.86 + k * 0.33, 0, 0.09, STONE);
  }
  S.band(ra, -0.6, G0, 0.13, '#46322b', { bottom: false }); S.band(ra, top, top + 0.2, 0.3, STONE_L, { inn: -0.3 }); roof(W, S, caps, [A[0], A[1], A[2], A[3], 7.6, 1, 1], top + 0.2);
  for (const e of sides(rb)) if (e.n[0] < 0.9) facade(S, W, e, 'single'); trims(S, null, rb); roof(W, S, caps, [B[0], B[1], B[2], B[3], 5.2, 1, 1], CORNICE);
  solids.push(block('bk-lectures', ...A, y0, 20), block('bk-lectures2', ...B, y0, 17));
}

// the tower: ribs from top to bottom, stone tips, an eight-sided crown and a copper dome
function tower(S, W, caps) {
  const c = TOWER, sq = r => rect(c[0] - r, c[0] + r, c[1] - r, c[1] + r), H = 41.5;
  for (const e of sides(sq(2.7))) W.wall(e, 0, e.L, 0, H + 1, 0, BRICK_D); W.flat(c[0] - 2.7, c[0] + 2.7, c[1] - 2.7, c[1] + 2.7, H + 1, '#7c6a56');
  S.band(sq(3.0), -0.6, G0, 0.06, '#46322b', { inn: -0.4 });
  for (const e of sides(sq(2.7))) {
    for (let i = 0; i < 4; i++) { const s = 2.7 + (i - 1.5) * 0.88, top = H - 1.6 + (i % 3 ? 0.9 : 0); W.slab(e, s - 0.27, s + 0.27, G0, top - 3, 0, 0.34, '#4a2e25', 'FLR'); S.slab(e, s - 0.3, s + 0.3, top - 3, top - 2.7, 0, 0.42, STONE); W.slab(e, s - 0.27, s + 0.27, top - 2.7, top, 0, 0.34, '#4a2e25', 'FLR'); S.slab(e, s - 0.27, s + 0.27, top, top + 1.5, 0, 0.36, '#9c8b6b', 'FLRT'); }
    for (let i = 0; i < 3; i++) for (let k = 0; k < 6; k++) { const s = 2.7 + (i - 1) * 0.88, y = 2.6 + k * 6 + i * 1.3; S.wall(e, s - 0.17, s + 0.17, y, y + 1.9, 0.02, '#1f1d1c'); S.slab(e, s - 0.21, s + 0.21, y - 0.22, y, 0, 0.1, STONE, 'FT'); }
  }
  for (const x of [-1, 1]) for (const z of [-1, 1]) { const r = rect(c[0] + x * 2.5 - 0.5, c[0] + x * 2.5 + 0.5, c[1] + z * 2.5 - 0.5, c[1] + z * 2.5 + 0.5); for (const e of sides(r)) { W.wall(e, 0, e.L, G0, H, 0, '#4a2e25'); S.slab(e, 0.32, 0.68, 24, H - 2, 0, 0.09, '#5e3d31', 'FLR'); } S.band(r, H - 3.2, H - 2.9, 0.09, STONE); S.band(r, H, H + 1.2, 0.06, '#9c8b6b', { inn: -0.45 }); S.band(r, H + 1.2, H + 1.9, -0.12, STONE, { inn: -0.49 }); }
  const cyl = (r1, r2, h, y, hex, n = 8) => caps.push(std(new THREE.CylinderGeometry(r1, r2, h, n).rotateY(Math.PI / 8).translate(c[0], y + h / 2, c[1]), hex));
  cyl(2.75, 2.9, 1.5, H + 0.8, '#4a2e25'); cyl(2.95, 2.95, 0.3, H + 2.3, STONE); cyl(2.3, 2.3, 1.7, H + 2.5, '#262322'); cyl(2.85, 2.85, 0.45, H + 4.1, '#9c8b6b');
  for (let i = 0; i < 8; i++) { const w = i * Math.PI / 4 + Math.PI / 8; caps.push(std(boxGeo(0.7, 1.8, 0.8).rotateY(-w).translate(c[0] + Math.cos(w) * 2.4, H + 3.4, c[1] + Math.sin(w) * 2.4), '#8a795c')); }
  caps.push(std(new THREE.LatheGeometry([[2.95, 0], [3.0, 0.35], [2.8, 1.1], [2.3, 1.95], [1.45, 2.6], [0.5, 2.95], [0, 3]].map(p => new THREE.Vector2(...p)), 8).rotateY(Math.PI / 8).translate(c[0], H + 4.5, c[1]), COPPER), std(new THREE.SphereGeometry(0.42, 10, 8).translate(c[0], H + 7.75, c[1]), COPPER));
}

// ---- a glass hall in a courtyard: a steel roof with rooflights on tree-like columns, walls of glass in a light frame
function hall(y0, solidMat, [a0, a1, b0, b1], glassSides, inside) {
  const S = new Quads(), W = new Quads(), T = new Quads(), sticks = [], panes = [], H = 11.1, r = rect(a0, a1, b0, b1), M = toWorld(y0);
  S.flat(a0, a1, b0, b1, 0.06, '#a5a39d'); S.flat(a0, a1, b0, b1, H, '#75797b', -1); S.flat(a0, a1, b0, b1, H + 0.6, '#aeb3b4'); S.band(r, H, H + 0.62, 0.05, '#c3c8c9', { inn: -0.1, bottom: false });
  for (let a = a0 + 4; a < a1 - 3; a += 5.4) for (let b = b0 + 3.4; b < b1 - 3; b += 5.4) { S.flat(a - 1.3, a + 1.3, b - 0.9, b + 0.9, H - 0.02, '#eef3f5', -1, 0.12); const k = rect(a - 1.4, a + 1.4, b - 1, b + 1); S.band(k, H + 0.6, H + 0.95, 0, '#c9cdce', { bottom: false, top: false }); S.flat(a - 1.4, a + 1.4, b - 1, b + 1, H + 0.95, '#8fa9b5'); }
  for (let a = a0 + 8; a < a1 - 5; a += 11) for (let b = b0 + 7; b < b1 - 4; b += 11) { sticks.push(std(new THREE.CylinderGeometry(0.16, 0.16, H - 2.2, 8).translate(a, (H - 2.2) / 2, b), '#a9afb2')); for (const [x, z] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) sticks.push(stick([a, H - 2.3, b], [a + x * 1.9, H, b + z * 1.9], 0.1, 0.1, '#a9afb2', [z, 0, -x])); }
  for (const e of sides(r)) {
    if (!glassSides(e)) continue; const n = Math.round(e.L / 2), h = 7; const G = new Quads(); G.wall(e, 0, e.L, 0, H, 0, '#a9c4c6'); panes.push(G.geometry().applyMatrix4(M));
    for (let k = 0; k <= n; k++) S.slab(e, e.L * k / n - 0.035, e.L * k / n + 0.035, 0, H, -0.07, 0.07, '#d9dddd', 'FLRK'); for (let k = 0; k <= h; k++) S.slab(e, 0, e.L, Math.max(0, H * k / h - 0.04), H * k / h + 0.04, -0.06, 0.06, '#d9dddd', 'FTBK');
  }
  inside(S, sticks);
  const g = finish(y0, solidMat, [S, ...sticks], [W], [T]); g.add(clearGlass(null, 0, 0, { list: panes })); return g;
}
export function eastHall({ building, solidMat }) { // with the orange grandstand
  const box = [48.75, 81.75, -11.55, 16.8];
  return { object: hall(building.base, solidMat, box, e => e.n[1] > 0.9, S => {
    const e = edgeOf([57, 9], [75.4, 9]), n = 13, w = 15, X = i => 5.6 + i * 0.98; // seen from the glass: high on the left, down to the right
    S.slab(e, 0, 5.6, 0, 8.45, 0, w, ORANGE, 'FLRTK'); S.slab(e, 0.8, 4.6, 5.2, 7.6, -0.03, 0, '#f6efe2', 'K', 0.5); S.slab(e, 0.8, 4.6, 0.3, 2.9, -0.03, 0, '#f6efe2', 'K', 0.5);
    for (let i = 0; i < n; i++) { const y = 7.8 - i * 0.6; S.slab(e, X(i), X(i + 1), 0, y, 0, w, i % 2 ? '#e35d26' : ORANGE, 'FRTK'); for (const t of [0, w]) S.slab(e, X(i), X(i + 1), y, y + 0.95, t - 0.03, t + 0.03, '#f0813f', 'FKTR'); }
    for (const t of [0, w]) S.slab(e, 0, 5.6, 8.45, 9.4, t - 0.03, t + 0.03, '#f0813f', 'FKT'); S.flat(56, 79, 9.4, 14, 0.09, '#d9622f');
    for (const [a, b] of [[62, 12], [67, 12.4], [72, 11.8], [77, 12.6], [77.5, 6], [77.5, 0]]) table(S, a, b, 2.4);
  }) };
}
export function southHall({ building, solidMat }) { // the model hall: long tables, a deck half way up, big lamps
  const box = [-19.4, 29.8, 17.15, 49.7];
  return { object: hall(building.base, solidMat, box, e => e.n[1] > -0.9, (S, sticks) => {
    const deck = rect(-15, 25.5, 30.5, 43); S.band(deck, 3.9, 4.25, 0, '#8a9093', { inn: -30, top: false, bottom: false }); S.flat(-15, 25.5, 30.5, 43, 4.25, '#9a9c98'); S.flat(-15, 25.5, 30.5, 43, 3.9, '#6f7476', -1);
    for (const e of sides(deck)) { S.slab(e, 0, e.L, 5.2, 5.26, -0.03, 0.03, '#c9cdce', 'FKT'); for (let s = 0; s <= e.L; s += 2.25) S.slab(e, s - 0.02, s + 0.02, 4.25, 5.2, -0.02, 0.02, '#c9cdce', 'FKLR'); }
    for (let a = -14; a < 26; a += 5.2) { for (const b of [21, 24.5, 34, 38, 46.4]) table(S, a, b, 3.6); for (const b of [33, 40]) table(S, a, b, 3.6, 4.25); }
    for (let a = -12; a < 27; a += 9.5) for (const b of [22, 46.5]) { sticks.push(std(new THREE.CylinderGeometry(0.2, 0.62, 0.7, 10).translate(a, 7.2, b), '#c4c9cb'), std(new THREE.CylinderGeometry(0.02, 0.02, 3.6, 4).translate(a, 9.3, b), '#3a3d3f'), std(new THREE.SphereGeometry(0.3, 8, 6).translate(a, 6.95, b), '#ffe9bf', 1)); }
  }) };
}
let model = 0;
function table(S, a, b, w, y = 0) { // a work table with a white model or two on it
  const e = edgeOf([a, b], [a + w, b]); S.slab(e, 0, w, y + 0.7, y + 0.76, -0.5, 0.5, '#e3dfd3', 'FKLRTB'); for (const s of [0.1, w - 0.1]) S.slab(e, s - 0.03, s + 0.03, y, y + 0.7, -0.4, 0.4, '#6c7276', 'FKLR');
  const k = model++ % 3, h = [0.35, 0.18, 0.5][k]; S.slab(e, w * 0.25, w * 0.25 + 0.5, y + 0.76, y + 0.76 + h, -0.25, 0.2, '#f4f2ea', 'FKLRT'); if (k) S.slab(e, w * 0.6, w * 0.6 + 0.4, y + 0.76, y + 0.9, -0.2, 0.25, '#cdb58c', 'FKLRT');
}

// the boiler house in the yard: the same brick, low, with a pale edge round its flat roofs
export function boilerHouse({ building, solidMat }) {
  const S = new Quads(), W = new Quads(), T = new Quads(), H = 7;
  const parts = [[-11.9, 22.6, 53, 79.1, 5.2], [-2, 12.7, 49.7, 77.5, H]];
  for (const [a0, a1, b0, b1, h] of parts) {
    const r = rect(a0, a1, b0, b1); S.band(r, -0.6, 0.7, 0.1, '#46322b', { bottom: false }); S.band(r, h - 0.35, h, 0.22, '#dcd8cc', { inn: -0.3 }); W.flat(a0, a1, b0, b1, h - 0.1, '#6d7174');
    for (const e of sides(r)) { W.wall(e, 0, e.L, 0, h, 0, BRICK); const n = Math.floor((e.L - 1.2) / 3.1); for (let i = 0; i < n; i++) { const m = 0.6 + (e.L - 1.2) * (i + 0.5) / n, id = 3 * room++; if (h === H && Math.abs(e.n[0]) > 0.9) { S.slab(e, m - 0.9, m + 0.9, 5.6, 6.3, 0, 0.03, '#2f3539', 'F'); continue; } W.wall(e, m - 0.95, m + 0.95, 1.5, 3.9, 0.03, BRICK, [id * PANE, (id + 1) * PANE, 0, CELL[1]]); S.slab(e, m - 1.1, m + 1.1, 3.9, 4.15, 0, 0.09, STONE); S.slab(e, m - 1.05, m + 1.05, 1.36, 1.5, 0, 0.12, STONE); } }
  }
  const d = edgeOf([12.7, 77.5], [-2, 77.5]); S.slab(d, 6.2, 8.4, 0, 2.7, 0, 0.08, '#a5322a', 'FLRT'); S.slab(d, 7.28, 7.32, 0, 2.7, 0, 0.1, '#5e1c18', 'F');
  return { object: finish(building.base, solidMat, [S], [W], [T]) };
}
