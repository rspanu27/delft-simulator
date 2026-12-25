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
// The heights come from the architects' section (bkplan.js, FRONT). You can walk in: the walls, doors and windows with rooms
// behind them are in bkplan.js, the inside is in bkhall.js. From far away ordinary panes stand in for the glass.
// Footprint: OSM w44383236, halls w253723359 and w253724106, boiler house w44383240: all four are built here.
// Everything is drawn along the building's own axes: a runs north-east along the long front, b south-east.
import * as THREE from 'three';
import { NOGRID, merge, ccw, offset, gridMaterial, stick, std, boxGeo } from './kit.js';
import { edgeOf } from './detail.js';
import { tone } from '../look.js';
import { label } from '../label.js';
import * as K from './bkplan.js';
import { buildInside } from './bkhall.js';

const BRICK = '#563a30', BRICK_D = '#40291f', RELIEF = '#36231d', STONE = '#bdaf94', STONE_L = '#cbbfa5', SLATE = '#4a4e54', SLATE_L = '#51565c', LEAD = '#a3a9ac', COPPER = '#6fa893', COPPER_D = '#5a917d', ZINC = '#8b9499';
export const at = (a, b) => [-250 + 0.6402 * a + 0.7682 * b, -725 - 0.7682 * a + 0.6402 * b];
const toWorld = y => new THREE.Matrix4().set(0.6402, 0, 0.7682, -250, 0, 1, 0, y, -0.7682, 0, 0.6402, -725, 0, 0, 0, 1);
// heights above the ground: windows below and above, frieze, cornice, the strip of windows, the roof's edge
const { G0, G1, U0, U1, FRIEZE, CORNICE, STRIP, EAVE, RISE, PYRAMID } = K.FRONT, OUT = 0.32, { PANE, POST, ONE, span, MAIN, HALL, ROOF, HOUSE, SOUTH, EAST } = K;
const CELL = [PANE, 4.1], LIGHT = [1.02, 1.5];

// the outline of everything under the tall roofs
const RING = [[-26, -28.8], [-26, 4], [-3.2, 4], [12.9, 4], [36, 4], [36, -28.8], [48.7, -28.8], [48.7, -24.2], [128.1, -24.2], [128.1, -25.4], [141.5, -25.4], [141.5, -9], [128.1, -9], [128.1, -11.6], [95.1, -11.6], [95.1, 22.5], [81.8, 22.5], [81.8, -11.6],
  [48.7, -11.6], [48.7, 27.5], [76.7, 27.5], [76.7, 42.9], [48.7, 42.9], [48.7, 61], [36, 61], [36, 17.1], [12.9, 17.1], [-3.2, 17.1], [-26, 17.1], [-26, 74], [-38.9, 74], [-38.9, 63.4], [-81.4, 63.4], [-81.4, 69.9], [-93.6, 69.9], [-93.6, 36.9], [-81.4, 36.9], [-81.4, 51.2],
  [-38.9, 51.2], [-38.9, 28.6], [-38.9, 13.5], [-38.9, -12], [-45, -12], [-45, -6.6], [-57, -6.6], [-57, -10.9], [-78.7, -10.9], [-78.7, -5.5], [-91.8, -5.5], [-91.8, -25.3], [-78.7, -25.3], [-78.7, -24.1], [-38.9, -24.1], [-38.9, -28.8]];
// the roofs: [a0, a1, b0, b1, rise, first end, last end]: 1 slopes, 2 slopes under a pyramid, 0 runs into the roof next to it
const ROOFS = [[-38.9, -26, -28.8, 74, RISE, 2, 2], [36, 48.7, -28.8, 61, RISE, 2, 2], [-32.4, 42.3, 4, 17.1, RISE, 0, 0], [42.3, 141.5, -24.2, -11.6, RISE, 0, 2], [81.8, 95.1, -17.9, 22.5, RISE, 0, 1], [-91.8, -32.4, -24.1, -10.9, RISE, 2, 0],
  [-57, -32.4, -19.2, -6.6, RISE, 1, 0], [-87.5, -32.4, 51.2, 63.4, RISE, 0, 0], [-93.6, -81.4, 36.9, 69.9, RISE, 1, 1], [42.3, 76.7, 27.5, 42.9, RISE, 0, 1],
  // the pyramids on the ends of the wings
  [-38.9, -26, -28.8, -15.9, PYRAMID, 1, 1], [36, 48.7, -28.8, -16.1, PYRAMID, 1, 1], [128.1, 141.5, -25.4, -9, PYRAMID, 1, 1], [-91.8, -78.7, -25.3, -5.5, PYRAMID, 1, 1], [-38.9, -26, 61.1, 74, PYRAMID, 1, 1], [36, 48.7, 48.3, 61, PYRAMID, 1, 1]];
// lower parts with a flat roof: [a0, a1, b0, b1, height]
const LOW = [[101, 106.4, -11.6, -5.8, 12.2], [-57, -53.5, 7.8, 13.5, 4.6], [63.7, 67.3, 22.3, 27.5, 14], [-81.4, -66.9, 45.5, 51.2, 7.3]];
const BAY = K.BAY, TOP = K.FRONT.BAY; // the entrance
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
  // a wall with holes in it: [s0, s1, y0, y1]
  holed(e, s0, s1, y0, y1, t, hex, holes) {
    const list = holes.filter(h => h[0] < s1 && h[1] > s0 && h[2] < y1 && h[3] > y0), S = [...new Set([s0, s1, ...list.flatMap(h => [h[0], h[1]])])].filter(v => v >= s0 && v <= s1).sort((p, q) => p - q);
    for (let i = 1; i < S.length; i++) { const m = (S[i - 1] + S[i]) / 2; let y = y0; for (const h of list.filter(h => h[0] < m && h[1] > m).sort((p, q) => p[2] - q[2])) { this.wall(e, S[i - 1], S[i], y, h[2], t, hex); y = Math.max(y, h[3]); } this.wall(e, S[i - 1], S[i], y, y1, t, hex); }
  }
  // a band round a ring, `out` metres proud of it; its top and its underside run back to `inn`. cut(k): where side k leaves it out, [[s0, s1], ...] along the ring itself
  band(ring, y0, y1, out, hex, { inn = 0, top = true, bottom = true, cut = null } = {}) {
    const o = offset(ring, out), i = offset(ring, inn), d = out - inn;
    for (let k = 0; k < o.length; k++) {
      const j = (k + 1) % o.length, e = edgeOf(o[k], o[j]), L0 = Math.hypot(ring[j][0] - ring[k][0], ring[j][1] - ring[k][1]), shift = (ring[k][0] - o[k][0]) * e.u[0] + (ring[k][1] - o[k][1]) * e.u[1], gaps = cut?.(k) || [], parts = []; let s = 0;
      for (const [g0, g1] of [...gaps].sort((p, q) => p[0] - q[0])) { const a = g0 < 0.01 ? 0 : g0 + shift, b = g1 > L0 - 0.01 ? e.L : g1 + shift; if (a - s > 1e-3) parts.push([s, a]); s = Math.max(s, b); } if (e.L - s > 1e-3) parts.push([s, e.L]);
      for (const [a, b] of parts) {
        const A = a === 0 ? i[k] : e.at(a, -d), B = b === e.L ? i[j] : e.at(b, -d), P = e.at(a), Q = e.at(b); this.wall(e, a, b, y0, y1, 0, hex);
        for (const [y, up, on] of [[y1, 1, top], [y0, -1, bottom]]) if (on) this.quad([[A[0], y, A[1]], [P[0], y, P[1]], [Q[0], y, Q[1]], [B[0], y, B[1]]], [0, up, 0], hex);
        for (const [on, p, q, n] of [[a > 0, A, P, -1], [b < e.L, B, Q, 1]]) if (on) this.quad([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [n * e.u[0], 0, n * e.u[1]], hex);
      }
    }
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
let brickMat = null, stripMat = null, glassMat = null; const SHEET = [1.8, ROOF.top / 8]; // the panes of the glass halls
const materials = () => [brickMat ||= gridMaterial({ cell: CELL, glass: [0.96, 0.965], frameHex: '#e6e3da', glassHex: '#3a444c', lit: 0.45, bars: [2, 3], deep: 0.2, brick: true, slate: true }), stripMat ||= gridMaterial({ cell: LIGHT, glass: [0.88, 0.84], frameHex: '#6d7b83', glassHex: '#51626e', lit: 0.4, bars: [1, 1], deep: 0.07 }), glassMat ||= gridMaterial({ cell: SHEET, glass: [0.965, 0.96], frameHex: '#d2d8d9', glassHex: '#8ea7ad', lit: 1, room: [5.4, 5.1] })];
function finish(y0, solidMat, S, W, T, extra = [], H = []) { // S: plain parts, W: brick, windows and slates, T: the strip, H: the glass of the halls, seen from far away
  const M = toWorld(y0), g = new THREE.Group(), add = (parts, mat) => { const q = parts.filter(p => !(p instanceof Quads) || p.P.length).map(p => (p instanceof Quads ? p.geometry() : p)); if (q.length) g.add(new THREE.Mesh(merge(q).applyMatrix4(M), mat)); };
  const [brick, strip, glass] = materials(); add(S, solidMat); add(W, brick); add(T, strip); if (H.length) add(H, glass); for (const m of extra) g.add(m); return g;
}
const block = (id, a0, a1, b0, b1, base, h, more = {}) => ({ id, rings: [ccw([at(a0, b0), at(a1, b0), at(a1, b1), at(a0, b1)])], base, top: base + h, h, ...more });

// ---- where the windows go along a wall that has no plan of its own: [middle, how many side by side]
function openings(L, style) {
  if (style === 'none' || L < 2.6) return [];
  if (style === 'single') { const n = Math.floor((L - 1) / 2.85); return Array.from({ length: n }, (_, i) => [0.5 + (L - 1) * (i + 0.5) / n, 1]); }
  if (style === 'end') return [[L * 0.15, 1], [L / 2, 3], [L * 0.85, 1]];
  const w = span(3), n = Math.floor((L - 1.2 + 1.3) / (w + 1.3)); if (!n) return [[L / 2, 1]];
  const gap = (L - n * w) / (n + 1), out = []; for (let i = 0; i < n; i++) out.push([gap + w / 2 + i * (w + gap), 3]);
  if (gap > 3.4) for (let i = 0; i <= n; i++) out.push([gap / 2 + i * (w + gap), 1]);
  return out.sort((p, q) => p[0] - q[0]);
}
// what the plan says about the outside of an edge: the stretches where it has walls, and the openings in them, as metres along the edge
function planned(e) {
  const run = Math.abs(e.u[0]) > 0.5 ? 0 : 1, side = e.n[1 - run] > 0 ? 1 : 0, c = e.a[1 - run], to = v => (v - e.a[run]) * e.u[run], out = [];
  for (const w of K.WALLS) { if (w.look === 'curtain' || w.look[side] !== null || (w.axis === 'a') !== (run === 0) || Math.abs(w.at + (side ? 1 : -1) * w.t / 2 - c) > 0.08) continue; const [s0, s1] = [to(w.from), to(w.to)].sort((p, q) => p - q); if (s1 < 0.3 || s0 > e.L - 0.3) continue;
    out.push({ s0: Math.max(0, s0), s1: Math.min(e.L, s1), lo: w.lo, hi: w.hi, holes: w.holes.map(h => [...[to(h[0]), to(h[1])].sort((p, q) => p - q), h[2], h[3], h[4], h[5]]) }); }
  return out;
}
const SHUT = '#3a3f42'; // a door seen from far away
const inHall = (a, b) => [SOUTH, EAST].some(q => a > q[0] && a < q[1] && b > q[2] && b < q[3]);
let room = 0;
const paneOf = i => [(room * 3 + i) % 3000 * PANE, ((room * 3 + i) % 3000 + 1) * PANE];
// one wall of two storeys. Windows with a real room behind them are left open: the glass stands in the near view (bkhall.js), a painted pane in the far one (F)
function facade(S, W, F, e, style) {
  const walls = planned(e), ground = walls.filter(w => w.lo < 3), up = walls.filter(w => w.hi > 8), list = [], doors = ground.flatMap(w => w.holes.filter(h => h[4] === 'door').map(h => [h[0], h[1], h[2] - 0.02, h[3]]));
  const windows = (ws, y) => ws.flatMap(w => w.holes.filter(h => h[5] && Math.abs(h[2] - y) < 0.01)); for (const h of windows(ground, G0)) list.push({ m: (h[0] + h[1]) / 2, k: h[5], see: [h[4] === 'glass', windows(up, U0).some(q => q[4] === 'glass' && Math.abs(q[0] - h[0]) < 0.1)] });
  { let s = 0; for (const [a, b] of [...ground.map(w => [w.s0, w.s1]).sort((p, q) => p[0] - q[0]), [e.L, e.L]]) { for (const [m, k] of openings(a - s, style)) list.push({ m: s + m, k, see: [false, false] }); s = Math.max(s, b); } } list.sort((p, q) => p.m - q.m);
  for (const d of doors) if (!inHall(...e.at((d[0] + d[1]) / 2, 0.5))) F.wall(e, ...d, 0, SHUT);
  let from = 0, mask = 0;
  const pier = (s0, s1) => { // brick between the windows, its middle a little forward, a dark mask on it
    W.holed(e, s0, s1, 0, U1, 0, BRICK, doors); if (s1 - s0 < 1 || style === 'none') return; const way = doors.some(d => d[0] < s1 && d[1] > s0); W.slab(e, s0 + 0.24, s1 - 0.24, way ? U0 : G0, U1, 0, 0.07, BRICK, way ? 'FLRB' : 'FLR');
    if (style === 'single' || mask++ % 2 === 0) for (const y of style === 'single' ? [G0 + 2.2, U0 + 2.2] : [U0 + 2.2]) { if (way && y < U0) continue; const m = (s0 + s1) / 2; S.slab(e, m - 0.24, m + 0.24, y - 0.22, y + 0.22, 0.07, 0.2, '#2b2320', 'FLRTB'); S.slab(e, m - 0.14, m + 0.14, y - 0.34, y + 0.34, 0.07, 0.16, '#39302b', 'FLRTB'); }
  };
  for (const { m, k, see } of list) {
    const w = span(k), p = k > 1 ? PANE : ONE, s0 = m - w / 2, s1 = m + w / 2, hidden = inHall(...e.at(m, 0.5)); pier(from, s0); from = s1;
    W.wall(e, s0, s1, 0, G0, 0, BRICK); W.wall(e, s0, s1, G1, U0, 0, BRICK);
    for (const [q, y0, y1] of [[0, G0, G1], [1, U0, U1]]) {
      for (let i = 0; i < k; i++) { const s = s0 + i * (p + POST); if (!see[q] || !hidden) (see[q] ? F : W).wall(e, s, s + p, y0, y1, 0, BRICK, [...paneOf(i), q * CELL[1], (q + 1) * CELL[1]]); if (i) { S.slab(e, s - POST, s, y0, y1, 0, 0.1, STONE, q ? 'FLRT' : 'FLR'); S.slab(e, s - POST - 0.03, s + 0.03, y1 - 0.9, y1 - 0.5, 0, 0.15, STONE_L, 'FLRTB'); } } room++;
    }
    S.slab(e, s0 - 0.24, s1 + 0.24, G1, G1 + 0.36, 0, 0.09, STONE_L, 'FLRTB'); S.slab(e, s0 - 0.14, s1 + 0.14, U0 - 0.2, U0, 0, 0.15, STONE, 'FLRTB');
    for (let i = 0; i < k; i++) { const c = s0 + p / 2 + i * (p + POST), y = (G1 + 0.36 + U0 - 0.2) / 2, H = (U0 - 0.2 - G1 - 0.36) / 2 - 0.16; S.wall(e, c - p * 0.44, c + p * 0.44, y - H, y + H, 0.02, RELIEF); for (const [x, q, r] of [[0, 0, 0.19], [-0.3, 0.3, 0.1], [0.3, 0.3, 0.1], [-0.3, -0.3, 0.1], [0.3, -0.3, 0.1]]) S.wall(e, c + x - r, c + x + r, y + q - r, y + q + r, 0.045, BRICK); }
  }
  pier(from, e.L);
}
// everything that runs round the building above the windows, and the plinth below. gone(k): side k lies inside the building
function trims(S, T, ring, gone = () => false) {
  const E = sides(ring), all = k => (gone(k) ? [[0, E[k].L]] : []), low = k => (gone(k) ? all(k) : planned(E[k]).filter(w => w.lo < 3).flatMap(w => w.holes.filter(h => h[4] === 'door').map(h => [h[0] - 0.12, h[1] + 0.12])));
  S.band(ring, -0.6, G0 - 0.15, 0.13, '#46322b', { bottom: false, top: false, cut: low }); S.band(ring, G0 - 0.15, G0, 0.17, STONE, { cut: low });
  S.band(ring, U1, FRIEZE, 0.06, STONE, { top: false, cut: all }); S.band(ring, U1 + 0.36, U1 + 0.44, 0.13, STONE_L, { cut: all }); S.band(ring, FRIEZE - 0.08, FRIEZE + 0.03, 0.16, STONE_L, { cut: all });
  S.band(ring, FRIEZE + 0.27, CORNICE, 0.66, STONE, { inn: -0.35, cut: all }); S.band(ring, FRIEZE, FRIEZE + 0.27, 0.06, '#8d8068', { top: false, bottom: false, cut: all });
  for (const [k, e] of E.entries()) { if (gone(k)) continue; const n = Math.floor((e.L - 0.3) / 0.98); for (let i = 0; i < n; i++) { const m = e.L / 2 + (i - (n - 1) / 2) * 0.98; S.slab(e, m - 0.24, m + 0.24, FRIEZE + 0.03, FRIEZE + 0.27, 0.06, 0.48, STONE_L, 'FLRB'); } }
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

const KEEP_NEAR = 150;
export default function bkcity({ building, solidMat, coarse = false }) {
  const y0 = building.base, ring = ccw(RING), S = new Quads(), W = new Quads(), T = new Quads(), F = new Quads(), FS = new Quads(), H = new Quads(), N = new Quads(), sticks = [], caps = [], extra = [], M = toWorld(y0); room = 0; // F, FS, H: only from far away; N, sticks: only from near by
  const E = sides(ring), mids = E.map(e => e.at(e.L / 2)), gone = k => { const [a, b] = mids[k], e = E[k]; return (a > -3.2 && a < 12.9 && e.L > 16 && e.L < 16.3) || (Math.abs(a + 38.9) < 0.1 && b > 13.5 && b < 28.6 && e.L < 15.2); }; // the sides behind the entrance and behind the west foyer
  for (const [k, e] of E.entries()) {
    if (gone(k)) continue; const mid = mids[k], front = e.n[1] < -0.9, street = (front && (mid[0] > 48 || mid[0] < -38.9)) || (Math.abs(e.n[0]) > 0.9 && (mid[0] > 141 || mid[0] < -91));
    facade(S, W, F, e, street ? 'single' : front && mid[1] < -28 ? 'end' : 'triple');
  }
  trims(S, T, ring, gone);
  for (const r of ROOFS) roof(W, S, caps, r, EAVE); W.flat(-50.7, -32.4, -17.6, -12.9, EAVE + RISE - 0.03, SLATE);
  lectures(S, W, F, caps);
  for (const [a, b, long] of [[-32.4, -4, 0], [-32.4, 38, 0], [42.3, 12, 0], [42.3, -8, 0], [-12, 10.5, 1], [24, 10.5, 1], [70, -17.9, 1], [112, -17.9, 1], [-60, -17.5, 1], [-60, 57.3, 1], [88.4, 6, 0]]) caps.push(std(boxGeo(long ? 1.1 : 0.7, 0.7, long ? 0.7 : 1.1).translate(a, EAVE + RISE + 0.15, b), '#3b3f43')); // vents on the ridge
  for (const [a0, a1, b0, b1, h] of LOW) { // stairwells and extensions
    const r = rect(a0, a1, b0, b1); S.band(r, -0.6, G0 - 0.15, 0.13, '#46322b', { bottom: false }); S.band(r, h - 0.4, h, 0.14, STONE, { inn: -0.3 }); W.flat(a0, a1, b0, b1, h - 0.12, '#6b7075');
    for (const e of sides(r)) { const n = Math.max(e.L > 2.4 ? 1 : 0, Math.floor((e.L - 1) / 2.7)); W.wall(e, 0, e.L, 0, h, 0, BRICK); room++; for (let i = 0; i < n; i++) for (const [y, q] of h > 9 ? [[G0, 3.2], [U0, 3.2]] : [[Math.min(G0, h - 3.1), 2.3]]) { const m = 0.5 + (e.L - 1) * (i + 0.5) / n, p = PANE / 2; W.wall(e, m - p, m + p, y, y + q, 0.03, BRICK, [...paneOf(0), 0, CELL[1]]); S.slab(e, m - 0.82, m + 0.82, y - 0.16, y, 0, 0.12, STONE); S.slab(e, m - 0.9, m + 0.9, y + q, y + q + 0.28, 0, 0.1, STONE_L); } }
  }
  entrance(S, W, F, FS, caps, extra, y0);
  // the name the building got as a school, cut in the frieze on both sides of the entrance
  for (const [text, a, w] of [['TECHNISCHE', 24.4, 20.5], ['HOGESCHOOL', -14.6, 20.5]]) { const m = label(text, 0.62, { color: '#3a3028', weight: 500, font: 'Georgia, "Times New Roman", serif', spacing: 2.6 }), [x, z] = at(a, 4 - 0.09); m.position.set(x, y0 + (U1 + 0.44 + FRIEZE - 0.08) / 2, z); m.rotation.y = Math.atan2(-0.7682, -0.6402); m.scale.x = Math.min(1.4, w / m.geometry.parameters.width); extra.push(m); }
  tower(S, W, caps); halls(S, H, N, sticks); boilerHouse(S, W, F); outsideWays(S);

  const inside = buildInside({ y0, coarse }), object = finish(y0, solidMat, [S, ...caps], [W], [T], extra), far = finish(y0, solidMat, [FS], [F], [], [], [H]), near = new THREE.Group();
  near.add(inside.group, new THREE.Mesh(merge([N.geometry(), ...sticks]).applyMatrix4(M), solidMat)); far.visible = false; object.add(near, far);
  // the inside is drawn when you are near enough to look in
  const update = cam => { const [a, b] = inside.uv(cam.x, cam.z), on = Math.hypot(Math.max(-43 - a, 0, a - 97), Math.max(-16 - b, 0, b - 79)) < KEEP_NEAR; if (on !== near.visible) { near.visible = on; far.visible = !on; } };
  const surface = (x, z, y) => inside.place(x, z, y); surface.low = inside.low; surface.solidAt = inside.solidAt;
  // for everything that asks whether a spot is free (trees, bikes, students on their way): a building, but for the ways through it
  const passages = [...K.WAYS, { line: K.RAMP_W.path, hw: 0.7, narrow: new Set() }].flatMap(w => w.line.slice(1).map((p, i) => { const [ax, az] = at(...w.line[i]), [bx, bz] = at(...p); return { ax, az, bx, bz, hw: w.narrow.has(i) ? 0.55 : w.hw, clear: 3 }; }));
  const grow = (a0, a1, b0, b1) => rect(a0 - 0.6, a1 + 0.6, b0 - 0.6, b1 + 0.6), [r0, , r2] = K.RAMP_W.ramp, keep = [offset(ring, 0.6), grow(BAY[0], BAY[1], -1.2, BAY[3]), grow(...SOUTH), grow(...EAST), grow(-11.9, 22.6, 49.1, 79.1), grow(-66.3, -38.9, 13.5, 28.6), ...LOW.map(q => grow(...q.slice(0, 4))), grow(r0, -39, r2, 13.5), grow(...K.STEP_E)].map((r, i) => ({ id: `bk-keep-${i}`, rings: [ccw(r.map(p => at(...p)))], base: y0 - 2, top: y0 - 1, h: 1, passages }));
  return { object, surface, steps: inside.steps, update, rings: [ccw(ring.map(p => at(...p)))], seats: inside.seats, people: inside.people, at, uv: inside.uv, floor: y0 + MAIN, indoors: inside.indoors, solids: [...keep, ...inside.solids, block('bk-tower', TOWER[0] - 3, TOWER[0] + 3, TOWER[1] - 3, TOWER[1] + 3, y0, 49)] };
}
// the halls and the boiler house are buildings of their own on the map; all of BK City is built above
const part = () => ({ object: new THREE.Group(), surface: () => null });
export { part as eastHall, part as southHall, part as boilerHouse };

function entrance(S, W, F, FS, caps, extra, y0) {
  const [a0, a1, b0, b1] = BAY, L = a1 - a0, e = edgeOf([a0, b0], [a1, b0]), D = 3.2, FLOOR = MAIN, MID = [3.35, 8.05, 12.75], PIL = [0.95, 5.7, 10.4, 15.15], HALF = 1.45, SPRING = 3.85, BASE = 6.8;
  const out = (s, t) => at(a0 + s, b0 - t), plan = (at, y) => K.WALLS.find(w => w.axis === 'a' && w.at === at && w.lo <= y && w.hi > y).holes.map(h => [h[0] - a0, h[1] - a0, h[2], h[3], h[4]]);
  // ---- the porch: piers, stepped arches, floor, stairs
  const holes = MID.map(m => [m - HALF, m + HALF]), piers = [[0, holes[0][0]], [holes[0][1], holes[1][0]], [holes[1][1], holes[2][0]], [holes[2][1], L]];
  piers.forEach(([s0, s1], i) => S.slab(e, s0, s1, 0, 4.6, -(i % 3 ? 1.3 : D), 0, STONE, 'FLRK'));
  for (const [s0, s1] of holes) { for (let k = 1; k <= 3; k++) { const y = SPRING + (k - 1) * 0.25, w = 0.22 * k; S.slab(e, s0, s0 + w, y, y + 0.25, -1.3, 0, STONE_L, 'FKBR'); S.slab(e, s1 - w, s1, y, y + 0.25, -1.3, 0, STONE_L, 'FKBL'); } S.slab(e, s0 + 0.1, s1 - 0.1, 5.2, 6.1, 0, 0.08, STONE_L); }
  S.slab(e, 0, L, 4.6, BASE, -1.3, 0, STONE, 'FBK'); S.flat(a0, a1, b0 + 1.3, b0 + D, 4.7, '#a89a7e', -1); S.slab(e, -0.12, L + 0.12, BASE, BASE + 0.25, 0, 0.2, STONE_L);
  const inner = plan(4.25, 1); S.holed(e, holes[0][0], holes[2][1], FLOOR - 0.02, 4.7, -D, '#aea084', inner);
  S.slab(e, 0, L, 0, FLOOR, -D, 0.02, '#8f897d', 'FT'); for (let k = 1; k <= 5; k++) S.slab(e, 0.5, L - 0.5, 0, FLOOR - k * 0.15, (k - 1) * 0.36, k * 0.36, k % 2 ? '#99938a' : '#8f897f', 'FT');
  for (const [s0, s1] of [[-0.15, 0.5], [L - 0.5, L + 0.15]]) { S.slab(e, s0, s1, 0, 1.15, 0, 2.0, STONE); S.slab(e, s0 - 0.05, s1 + 0.05, 1.15, 1.3, 0, 2.05, STONE_L); }
  { // the oak doors in the middle (open when you are near, see bkhall.js), windows beside them and behind the other two arches
    const [d, ...looks] = [...inner].sort((p, q) => (p[4] === 'door' ? -1 : q[4] === 'door' ? 1 : 0)), m = (d[0] + d[1]) / 2, put = (Q, s0, s1, y1, y2, t0, t1, hex, glow = 0) => Q.slab(e, s0, s1, y1, y2, -D + t0, -D + t1, hex, 'FLRTB', glow);
    for (const k of [-1, 1]) { put(S, m + k * 1.06 - 0.06, m + k * 1.06 + 0.06, FLOOR, d[3] + 0.12, 0, 0.12, '#6d4221'); put(S, m + k * 1.24 - 0.12, m + k * 1.24 + 0.12, FLOOR, d[3] + 0.2, 0, 0.18, STONE_L); } put(S, d[0] - 0.12, d[1] + 0.12, d[3], d[3] + 0.14, 0, 0.12, '#6d4221');
    for (const k of [-1, 1]) { const c = m + k * 0.5; put(FS, c - 0.5, c + 0.5, FLOOR, d[3], 0, 0.05, '#96602c'); for (const x of [-0.2, 0.2]) for (let q = 0; q < 4; q++) put(FS, c + x - 0.13, c + x + 0.13, 1.75 + q * 0.43, 2.1 + q * 0.43, 0.05, 0.07, '#f3d9a0', 0.35); put(FS, m + k * 0.09 - 0.03, m + k * 0.09 + 0.03, 1.75, 2.15, 0.05, 0.12, '#d8b25a'); }
    for (const h of looks) { room++; for (let i = 0; i < 3; i++) { const w = (h[1] - h[0]) / 3; F.wall(e, h[0] + i * w + 0.03, h[0] + (i + 1) * w - 0.03, h[2], h[3], -D, BRICK, [...paneOf(i), 0, CELL[1]]); } put(S, h[0] - 0.1, h[1] + 0.1, h[2] - 0.18, h[2], 0, 0.12, STONE_L); put(S, h[0] - 0.1, h[1] + 0.1, h[3], h[3] + 0.2, 0, 0.1, STONE_L); }
    for (const c of MID) S.slab(e, c - 0.16, c + 0.16, 4.42, 4.7, -2.2, -1.9, '#ffe6b0', 'FLRBK', 1);
  }
  // ---- the storey above: brick, great windows of nine lights, a carved band, stripes, stone-capped pilasters
  const LW = 0.88, LH = 1.62, SILL = 8.1, HEAD = SILL + 3 * LH + 0.34; let from = 0;
  for (const m of MID) {
    const s0 = m - 1.5, s1 = m + 1.5; room++; W.wall(e, from, s0, BASE, TOP, 0, BRICK); from = s1; W.wall(e, s0, s1, BASE, SILL, 0, BRICK); W.wall(e, s0, s1, HEAD, TOP, 0, BRICK);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const s = s0 + i * (LW + 0.18), y = SILL + j * (LH + 0.17); F.wall(e, s, s + LW, y, y + LH, 0, BRICK, [...paneOf(i), (3 + j) * CELL[1], (4 + j) * CELL[1]]); }
    for (let i = 1; i < 3; i++) { const s = s0 + i * (LW + 0.18) - 0.18, y = SILL + i * (LH + 0.17) - 0.17; S.slab(e, s, s + 0.18, SILL, HEAD, -0.2, 0.09, STONE, 'FKLR'); S.slab(e, s0, s1, y, y + 0.17, -0.2, 0.07, STONE, 'FKTB'); }
    S.slab(e, s0 - 0.2, s1 + 0.2, HEAD, HEAD + 0.3, 0, 0.1, STONE_L); S.slab(e, s0 - 0.35, s1 + 0.35, SILL - 0.18, SILL, 0, 0.17, STONE);
    S.wall(e, m - 1.75, m + 1.75, 7.16, 7.86, 0.02, RELIEF); for (let k = 0; k < 7; k++) { const c = m - 1.5 + k * 0.5; S.wall(e, c - 0.18, c + 0.18, 7.32, 7.7, 0.045, '#6a4436'); S.wall(e, c - 0.09, c + 0.09, 7.41, 7.61, 0.06, RELIEF); }
  }
  W.wall(e, from, L, BASE, TOP, 0, BRICK);
  const body = rect(a0, a1, b0, b1); // its other sides, as far as they stand out from the building
  for (const f of sides(body)) {
    if (f.n[1] < -0.9) continue;
    if (Math.abs(f.n[0]) > 0.9) { const s = b => (b - f.a[1]) * f.u[1], part = (p, q) => [s(p), s(q)].sort((x, y) => x - y), [p, q] = part(b0, 4); W.wall(f, p, q, 0, TOP, 0, BRICK); W.wall(f, ...part(17.1, b1), 0, TOP, 0, BRICK); S.slab(f, p, q, 0, BASE, 0, 0.03, STONE, 'FLRT'); S.slab(f, p, q, BASE, BASE + 0.25, 0, 0.18, STONE_L); for (let k = 0; k < 4; k++) S.slab(f, p, q, 14.0 + k * 0.33, 14.16 + k * 0.33, 0, 0.08, STONE); continue; }
    // the back, in the model hall: doors on both sides of a wide window, a balcony, three tall windows between concrete posts
    const s = a => a1 - a, h = [...plan(17.98, 1), ...plan(17.98, 8)].map(q => [L - q[1], L - q[0], q[2], q[3], q[4]]); W.holed(f, 0, L, 0, TOP, 0, BRICK, h);
    for (const q of h) if (q[4] === 'door') { S.slab(f, q[0] - 0.4, q[1] + 0.4, q[3], q[3] + 0.55, 0, 0.12, STONE); for (const x of [q[0] - 0.14, q[1]]) S.slab(f, x, x + 0.14, MAIN, q[3], 0, 0.05, '#4d5154', 'FLR'); }
    S.slab(f, s(7.75), s(1.85), 5.9, 6.4, 0, 0.1, '#a39c8e'); S.slab(f, s(8.3), s(1.3), 6.55, 6.8, 0, 1.25, '#8e887c', 'FLRTB'); for (let k = 0; k < 6; k++) S.slab(f, s(7.9) + k * 1.22, s(7.9) + k * 1.22 + 0.18, 6.15, 6.55, 0, 1.05, '#8e887c', 'FLRB');
    for (const [x0, x1, t0, t1] of [[s(8.3), s(1.3), 1.2, 1.24], [s(8.3), s(8.3) + 0.04, 0, 1.2], [s(1.3) - 0.04, s(1.3), 0, 1.2]]) { for (const y of [6.95, 7.8]) S.slab(f, x0, x1, y, y + 0.04, t0, t1, '#7d8285', 'FKLRTB'); const n = Math.round((x1 - x0) / 0.16); for (let k = 0; k <= n && n > 2; k++) S.slab(f, x0 + (x1 - x0 - 0.02) * k / n, x0 + (x1 - x0 - 0.02) * k / n + 0.02, 6.8, 7.8, t0, t1, '#7d8285', 'FKLR'); }
    for (const a of [2.05, 3.875, 5.725, 7.55]) S.slab(f, s(a) - 0.2, s(a) + 0.2, 6.8, 12.6, 0, 0.3, '#a39c8e', 'FLRT'); for (const a of [2.95, 4.8, 6.65]) S.slab(f, s(a) - 0.72, s(a) + 0.72, 9.9, 10.5, -0.3, 0.06, '#8f9698', 'FKTB');
  }
  for (let k = 0; k < 4; k++) S.slab(e, 0, L, 14.0 + k * 0.33, 14.16 + k * 0.33, 0, 0.08, STONE);
  for (const p of PIL) { S.slab(e, p - 0.47, p + 0.47, 0, BASE, 0, 0.3, STONE, 'FLRT'); S.slab(e, p - 0.54, p + 0.54, 6.05, 6.5, 0, 0.36, STONE_L); W.slab(e, p - 0.47, p + 0.47, BASE + 0.25, 13.2, 0, 0.32, BRICK, 'FLR'); S.slab(e, p - 0.12, p + 0.12, 12.1, 13.3, 0.32, 0.4, STONE, 'FLRB'); S.slab(e, p - 0.52, p + 0.52, 13.2, TOP - 0.15, 0, 0.38, STONE, 'FLRTB'); S.slab(e, p - 0.36, p + 0.36, TOP - 0.15, TOP + 0.45, -0.1, 0.32, STONE_L, 'FLRTK'); }
  S.band(body, TOP, TOP + 0.14, 0.16, '#e4e2da', { inn: -0.6 });
  // ---- the slate pyramid, cut off under the cupola
  const r0 = [a0 + 0.25, a1 - 0.25, b0 + 0.25, b1 - 0.25], ca = (a0 + a1) / 2, cb = (b0 + b1) / 2, yb = 16.9, yt = K.FRONT.CUPOLA - 0.55, q = 1.5;
  for (const f of sides(rect(...r0))) W.wall(f, 0, f.L, TOP, yb, 0, SLATE);
  const B = [[r0[0], yb, r0[2]], [r0[1], yb, r0[2]], [r0[1], yb, r0[3]], [r0[0], yb, r0[3]]], U = [[ca - q, yt, cb - q], [ca + q, yt, cb - q], [ca + q, yt, cb + q], [ca - q, yt, cb + q]];
  for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; W.slope([B[i], B[j], U[j], U[i]], i % 2 ? SLATE_L : SLATE); caps.push(stick(B[i], U[i], 0.24, 0.1, LEAD, [U[i][2] - B[i][2], 0, B[i][0] - U[i][0]])); }
  const Y = yt - 23.7, cyl = (r1, r2, h, y, hex, n = 8, turn = Math.PI / 8) => caps.push(std(new THREE.CylinderGeometry(r1, r2, h, n).rotateY(turn).translate(ca, y + Y + h / 2, cb), hex));
  cyl(1.75, 1.85, 1.9, 22.7, SLATE); cyl(1.98, 1.98, 0.16, 24.6, COPPER); cyl(1.22, 1.22, 1.6, 24.7, '#2d2b27'); cyl(1.72, 1.72, 0.34, 26.3, COPPER);
  for (let i = 0; i < 8; i++) { const w = i * Math.PI / 4 + Math.PI / 8, x = Math.cos(w), z = Math.sin(w); caps.push(std(new THREE.CylinderGeometry(0.2, 0.2, 1.75, 7).translate(ca + x * 1.62, 25.6 + Y, cb + z * 1.62), COPPER_D), std(boxGeo(0.34, 0.26, 0.34).rotateY(-w).translate(ca + x * 1.82, 26.5 + Y, cb + z * 1.82), COPPER)); }
  caps.push(std(new THREE.SphereGeometry(1.58, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(ca, 26.6 + Y, cb), COPPER), std(new THREE.SphereGeometry(0.17, 8, 6).translate(ca, 28.3 + Y, cb), COPPER_D));
  // ---- ARCHITECTURE, standing on the edge of the roof
  const yaw = Math.atan2(-0.7682, -0.6402); for (const [t, hex] of [[0.02, '#7d858a'], [0.12, '#f4f4f1']]) { const m = label('ARCHITECTURE', 1.52, { color: hex, weight: 900, font: '"Arial Black", Arial, sans-serif', glow: hex === '#f4f4f1' ? 0.6 : 0 }), [x, z] = out(L / 2, t); m.position.set(x, y0 + TOP + 0.92, z); m.rotation.y = yaw; m.scale.x = 12.8 / m.geometry.parameters.width; extra.push(m); }
  for (let k = 0; k < 7; k++) S.slab(e, 1.75 + k * 2.1 - 0.03, 1.75 + k * 2.1 + 0.03, TOP + 0.1, TOP + 1.4, -0.12, -0.06, '#5c6368', 'FLRK'); S.slab(e, 1.6, L - 1.6, TOP + 0.3, TOP + 0.36, -0.12, 0, '#5c6368', 'FTBK');
}

// the lecture rooms beside the tower: a tall block with stripes like the entrance, and a lower one with its roof straight on
// the cornice, without the strip of windows. In the corner of the tall one is the west door
function lectures(S, W, F, caps) {
  const A = [-56.4, -38.9, 13.5, 28.6], B = [-66.3, -56.4, 13.8, 28.3], top = 16.2, ra = rect(...A), rb = rect(...B), ROW = 4.9, HI = G0 + 2 * ROW;
  for (const e of sides(ra)) {
    if (e.n[0] > 0.9) { W.wall(e, 0, e.L, STRIP, top, 0, BRICK); continue; }
    const long = Math.abs(e.n[1]) > 0.9, foyer = long ? planned(e)[0] : null, s0 = foyer && foyer.s0 < 1 ? foyer.s1 : 0, s1 = foyer && foyer.s0 > 1 ? foyer.s0 : e.L, n = long ? 3 : 0, w = (s1 - s0) / (n || 1); let from = s0; W.wall(e, s0, s1, 0, G0, 0, BRICK);
    for (let i = 0; i < n; i++) { const m = s0 + w * (i + 0.5); room++; W.wall(e, from, m - 1.5, G0, top, 0, BRICK); from = m + 1.5; W.wall(e, m - 1.5, m + 1.5, HI, top, 0, BRICK);
      for (let j = 0; j < 3; j++) for (let k = 0; k < 2; k++) { const s = m - 1.5 + j * 1.04, y = G0 + k * ROW; W.wall(e, s, s + 0.92, y, y + ROW - 0.2, 0, BRICK, [...paneOf(j), k * CELL[1], (k + 1) * CELL[1]]); if (j) S.slab(e, s - 0.12, s, G0, HI, 0, 0.14, STONE, 'FLR'); }
      S.slab(e, m - 1.5, m + 1.5, G0 + ROW - 0.2, G0 + ROW, 0, 0.1, STONE, 'FTB'); W.wall(e, m - 1.5, m + 1.5, HI - 0.2, HI, 0, BRICK); S.slab(e, m - 1.7, m + 1.7, HI - 0.05, HI + 0.3, 0, 0.12, STONE_L); }
    W.wall(e, from, s1, G0, top, 0, BRICK); for (const s of long ? [...Array.from({ length: n + 1 }, (_, i) => s0 + w * i), s0 ? 0 : e.L] : []) { const c = Math.min(e.L - 0.5, Math.max(0.5, s)), way = s === (s0 ? 0 : e.L) && foyer?.holes.find(h => h[4] === 'door'), lo = way ? way[3] + 0.4 : G0; S.slab(e, c - 0.42, c + 0.42, lo, top - 0.2, 0, 0.3, STONE, 'FLRTBK'); S.slab(e, c - 0.12, c + 0.12, lo, top - 0.8, 0.3, 0.4, STONE_L, 'FLRTB'); } // the one over the west door starts on its lintel
    if (foyer) { // the west door; at the back a window
      const p = foyer.s0, q = foyer.s1, hs = foyer.holes, m = (p + q) / 2, up = [m - span(2) / 2, m + span(2) / 2, U0, U1]; W.holed(e, p, q, 0, top, 0, BRICK, [...hs, up]); room++;
      for (const [a, b, lo, hi, kind, k] of [...hs, [...up, 'blind', 2]]) { if (kind === 'door') { S.slab(e, a - 0.3, b + 0.3, hi, hi + 0.4, 0, 0.42, STONE_L); for (const x of [a - 0.3, b]) S.slab(e, x, x + 0.3, MAIN, hi, 0, 0.12, STONE, 'FLR'); F.wall(e, a, b, lo, hi, 0, SHUT); continue; } for (let i = 0; i < k; i++) { const x = a + i * (PANE + POST); (kind === 'glass' ? F : W).wall(e, x, x + PANE, lo, hi, 0, BRICK, [...paneOf(i), 0, CELL[1]]); if (i) S.slab(e, x - POST, x, lo, hi, 0, 0.1, STONE, 'FLR'); } S.slab(e, a - 0.14, b + 0.14, lo - 0.2, lo, 0, 0.15, STONE); S.slab(e, a - 0.2, b + 0.2, hi, hi + 0.3, 0, 0.12, STONE_L); }
    }
    for (let k = 0; k < 4; k++) S.slab(e, 0, e.L, top - 1.7 + k * 0.33, top - 1.54 + k * 0.33, 0, 0.09, STONE);
  }
  const E = sides(ra), low = k => E[k].n[0] > 0.9 ? [[0, E[k].L]] : planned(E[k]).filter(w => w.lo < 3).flatMap(w => w.holes.filter(h => h[4] === 'door').map(h => [h[0] - 0.3, h[1] + 0.3]));
  S.band(ra, -0.6, G0, 0.13, '#46322b', { bottom: false, cut: low }); S.band(ra, top, top + 0.2, 0.3, STONE_L, { inn: -0.3 }); roof(W, S, caps, [A[0], A[1], A[2], A[3], 7.6, 1, 1], top + 0.2);
  for (const e of sides(rb)) if (e.n[0] < 0.9) facade(S, W, F, e, 'single'); trims(S, null, rb); roof(W, S, caps, [B[0], B[1], B[2], B[3], 5.2, 1, 1], CORNICE);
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

// ---- the glass halls in the courtyards: a steel roof with rooflights, walls of glass in a light frame, held by slim trusses.
// S: always there; H: the glass from far away; N and sticks: the real frame from near by (the panes are in bkhall.js)
function halls(S, H, N, sticks) {
  const TOPS = [[EAST, [EAST]], [SOUTH, [[SOUTH[0], BAY[0], 17.1, 18.3], [BAY[1], SOUTH[1], 17.1, 18.3], [SOUTH[0], SOUTH[1], 18.3, SOUTH[3]]]]], yr = ROOF.top - 0.3, FR = '#d3d8d9';
  for (const [[a0, a1, b0, b1], parts] of TOPS) {
    const grow = [a0 === EAST[0] ? 0.1 : 0, a0 === EAST[0] ? 0.1 : 0, 0.1]; // a little way into the brick walls beside them
    for (const [p0, p1, q0, q1] of parts) S.flat(p0 - grow[0], p1 + grow[1], q0 - (q0 === b0 ? grow[2] : 0), q1, yr, '#aeb3b4');
    for (const [a, b] of K.skylights([a0, a1, b0, b1])) { const k = rect(a - 1.35, a + 1.35, b - 0.9, b + 0.9); S.band(k, yr, yr + 0.35, 0, '#c9cdce', { bottom: false, top: false }); S.flat(a - 1.35, a + 1.35, b - 0.9, b + 0.9, yr + 0.35, '#8fa9b5'); }
  }
  for (const w of K.WALLS) if (w.look === 'curtain') {
    const out = w.axis === 'a' ? 1 : w.at > 0 ? 1 : -1, p = s => (w.axis === 'a' ? [s, w.at] : [w.at, s]), e = edgeOf(...[[w.from, w.to], [w.to, w.from]].map(q => q.map(p)).find(([a, b]) => { const f = edgeOf(a, b); return f.n[w.axis === 'a' ? 1 : 0] * out > 0; })), s = v => { const q = p(v); return (q[0] - e.a[0]) * e.u[0] + (q[1] - e.a[1]) * e.u[1]; };
    const lo = w.lo, hi = ROOF.deck, doors = w.holes.map(h => [s(h[0]), s(h[1])].sort((x, y) => x - y).concat(h[3])), inDoor = x => doors.some(d => x > d[0] - 0.05 && x < d[1] + 0.05), n = Math.round(e.L / SHEET[0]), step = e.L / n;
    S.slab(e, 0, e.L, hi, ROOF.top, -0.3, 0.07, '#c3c8c9', 'FKTBLR'); H.wall(e, 0, e.L, lo, hi, 0, '#a9c4c6', [0, n * SHEET[0], lo, hi]);
    for (let k = 0; k <= n; k++) { const x = Math.min(e.L - 0.035, Math.max(0.035, k * step)); N.slab(e, x - 0.03, x + 0.03, inDoor(x) ? doors.find(d => x > d[0] - 0.05 && x < d[1] + 0.05)[2] : lo, hi, -0.07, 0.07, FR, 'FLRK'); }
    for (let k = 0; k <= 8; k++) { const y = Math.max(lo + 0.04, Math.min(hi - 0.04, k * SHEET[1])); if (k * SHEET[1] < lo - 0.5) continue; let from = 0; for (const d of [...(y < 2.5 ? doors : []), [e.L, e.L]]) { if (d[0] - from > 0.1) N.slab(e, from, d[0], y - 0.035, y + 0.035, -0.06, 0.06, FR, 'FTBKLR'); from = d[1]; } }
    for (const [d0, d1, y] of doors) { N.slab(e, d0 - 0.06, d1 + 0.06, y, y + 0.12, -0.1, 0.1, FR, 'FKTB'); for (const x of [d0 - 0.06, d1 - 0.02]) N.slab(e, x, x + 0.08, 0, y, -0.1, 0.1, FR, 'FKLR'); N.slab(e, d0 - 0.3, d1 + 0.3, y + 0.35, y + 0.4, 0, 1.3, '#b9c4c7', 'FKLRTB'); }
    if (lo < 1) for (let x = step * 1.5; x < e.L - 1; x += step * 3) { if (inDoor(x)) continue; const P = (t, y) => { const [a, b] = e.at(x, -t); return [a, y, b]; }; sticks.push(stick(P(0.14, 0), P(0.14, hi), 0.08, 0.08, '#c6cbcc'), stick(P(0.72, 0), P(0.72, hi - 1.3), 0.08, 0.08, '#c6cbcc')); for (let k = 0; k < 9; k++) sticks.push(stick(P(k % 2 ? 0.72 : 0.14, k * 1.27), P(k % 2 ? 0.14 : 0.72, (k + 1) * 1.27), 0.04, 0.04, '#c6cbcc', [e.u[0], 0, e.u[1]])); }
  }
}

// ---- the old boiler house behind the model hall: the same brick, low, with a pale edge round its flat roofs. Now the restaurant
function boilerHouse(S, W, F) {
  const lo = HOUSE.low, hi = HOUSE.high, r = ccw([[-2, 49.1], [12.7, 49.1], [12.7, 53.1], [22.6, 53.1], [22.6, 79.1], [-11.9, 79.1], [-11.9, 53.1], [-2, 53.1]]), big = rect(-4.6, 15.1, 58.85, 79.1), E = sides(r), cut = k => planned(E[k]).flatMap(w => w.holes.filter(h => h[4] === 'door').map(h => [h[0] - 0.1, h[1] + 0.1]));
  S.band(r, -0.6, 0.7, 0.1, '#46322b', { bottom: false, cut }); S.band(r, lo - 0.35, lo, 0.22, '#dcd8cc', { inn: -0.3 }); S.band(big, hi - 0.4, hi, 0.24, '#dcd8cc', { inn: -0.3 }); W.flat(-4.6, 15.1, 58.85, 79.1, hi - 0.1, '#4a4e52'); for (const q of [[-2, 12.7, 49.1, 53.1], [-11.9, 22.6, 53.1, 58.85], [-11.9, -4.6, 58.85, 79.1], [15.1, 22.6, 58.85, 79.1]]) W.flat(...q, lo - 0.1, '#34373b'); // dark: these lie in the light of the restaurant (bkhall.js)
  for (const e of E) {
    const walls = planned(e), hs = walls.flatMap(w => w.holes), auto = walls.length || e.L < 5 ? [] : Array.from({ length: Math.floor((e.L - 1.2) / 3.1) }, (_, i, n = Math.floor((e.L - 1.2) / 3.1)) => { const m = 0.6 + (e.L - 1.2) * (i + 0.5) / n; return [m - 0.95, m + 0.95, 1.5, 3.7, 'blind', 1]; }); W.holed(e, 0, e.L, 0, lo, 0, BRICK, [...hs, ...auto]);
    for (const [a, b, y, q, kind, k] of [...hs, ...auto]) { S.slab(e, a - 0.15, b + 0.15, q, q + 0.25, 0, 0.09, STONE); if (kind === 'door') continue; if (kind === 'shut') { S.wall(e, a, b, y, q, -0.05, '#4c5154'); continue; } room++; const n = Math.max(1, k), p = (b - a) / n; for (let i = 0; i < n; i++) (kind === 'glass' ? F : W).wall(e, a + i * p, a + (i + 1) * p, y, q, 0, BRICK, [...paneOf(i), 0, CELL[1]]); S.slab(e, a - 0.1, b + 0.1, y - 0.14, y, 0, 0.12, STONE); }
  }
  for (const e of sides(big)) { W.wall(e, 0, e.L, lo - 0.1, hi, 0, BRICK); const n = Math.floor((e.L - 1.2) / 3.1); for (let i = 0; i < n; i++) { const m = 0.6 + (e.L - 1.2) * (i + 0.5) / n; room++; W.wall(e, m - 1, m + 1, 5.35, 6.4, 0.03, BRICK, [...paneOf(0), 0, CELL[1]]); S.slab(e, m - 1.05, m + 1.05, 5.22, 5.35, 0, 0.1, STONE); } }
  const d = E.find(e => e.n[1] > 0.9 && e.L > 20), s = (13.4 - d.a[0]) * d.u[0]; S.slab(d, s - 1.1, s + 1.1, 0, 2.7, 0, 0.08, '#a5322a', 'FLRT'); S.slab(d, s - 0.02, s + 0.02, 0, 2.7, 0, 0.1, '#5e1c18', 'F');
}

// ---- the ways up to the east and west doors: concrete, with rails of steel
function outsideWays(S) {
  const C = '#a7a49c', C2 = '#93908a', rail = (a, b, c, d, ya, yb = ya) => { const L = Math.hypot(c - a, d - b), n = Math.max(1, Math.round(L / 1.7)), e = edgeOf([a, b], [c, d]); for (let k = 0; k <= n; k++) { const y = ya + (yb - ya) * k / n, x = Math.min(L - 0.02, Math.max(0.02, L * k / n)); S.slab(e, x - 0.02, x + 0.02, y, y + 1, -0.02, 0.02, '#5b6165', 'FKLR'); } for (const h of [0.5, 1]) S.quad([[a, ya + h - 0.05, b], [c, yb + h - 0.05, d], [c, yb + h, d], [a, ya + h, b]], [e.n[0], 0, e.n[1]], '#5b6165'), S.quad([[a, ya + h - 0.05, b], [c, yb + h - 0.05, d], [c, yb + h, d], [a, ya + h, b]], [-e.n[0], 0, -e.n[1]], '#5b6165'); };
  const { ramp: [r0, r1, b0, b1], top: [, t1], way: [w0, w1, , w3] } = K.RAMP_W, y = MAIN;
  S.quad([[r0, 0.01, b0], [r1, y, b0], [r1, y, b1], [r0, 0.01, b1]], [-0.06, 1, 0], C); S.flat(r1, t1, b0, b1, y, C); S.flat(w0, w1, b1, w3 - 0.2, y, C);
  for (const b of [b0, b1]) S.quad([[r0, 0, b], [r1, 0, b], [r1, y, b], [r0, 0.01, b]], [0, 0, b === b0 ? -1 : 1], C2); S.quad([[r1, 0, b0], [t1, 0, b0], [t1, y, b0], [r1, y, b0]], [0, 0, -1], C2); S.quad([[r1, 0, b1], [w0, 0, b1], [w0, y, b1], [r1, y, b1]], [0, 0, 1], C2); S.quad([[w0, 0, b1], [w0, 0, w3 - 0.2], [w0, y, w3 - 0.2], [w0, y, b1]], [-1, 0, 0], C2);
  rail(r0, b0, r1, b0, 0, y); rail(r1, b0, t1, b0, y); rail(r0, b1, r1, b1, 0, y); rail(r1, b1, w0, b1, y); rail(w0, b1, w0, 13.35, y);
  const [e0, , f0, f1] = K.STEP_E, front = sides(rect(e0, e0 + 1, f0, f1)).find(q => q.n[0] > 0.9); S.slab(front, 0, front.L, 0, y, -1, 0, C, 'FLRT'); for (let k = 1; k <= 4; k++) S.slab(front, 0, front.L, 0, y - 0.18 * k, (k - 1) * 0.32, k * 0.32, k % 2 ? C2 : C, 'FLRT'); for (const f of [f0 + 0.05, f1 - 0.05]) { rail(e0, f, e0 + 1, f, y); rail(e0 + 1, f, e0 + 2.28, f, y, 0.18); } S.slab(front, 0, front.L, 3.9, 4.02, -1, 0.6, '#7d8488', 'FLRTB'); for (const x of [0.15, front.L - 0.15]) S.slab(front, x - 0.05, x + 0.05, y, 3.9, 0.3, 0.4, '#7d8488', 'FKLR');
}
