// buildings.js: every ordinary building, extruded from its OSM footprint.
//
// - Each building stands on a level pad: the median ground height along its outline. Walls start below the lowest
//   ground point so nothing floats on a slope; facade details are measured from the pad so doors and floors line up.
// - Flat roofs get a parapet. roof:shape gabled / hipped / pyramidal get a simple pitched roof over the footprint's
//   minimum-area rectangle (only when the footprint is close to that rectangle; otherwise flat).
// - Everything is batched into ~250 m chunks: one merged geometry and one draw call per chunk, all sharing ONE
//   ShaderMaterial. The shader draws windows, floor lines, a base course and a cornice band from per-vertex attributes
//   (no textures, no extra geometry), and fades the detail out with distance before it can shimmer.
// - Landmark ids (src/landmarks/) are skipped here; they still collide via their footprint.
import * as THREE from 'three';
import { U, LIGHT, FOG, GLASS, palette, tone } from './look.js';
import { toPts, hash, area, Grid, Floats, clipConvex, corridorQuad, passageInteriors, findPassages, hollow, inside as insideRings } from './geom.js';

const CHUNK = 250;
let lite = false; // the city beyond the map: plain roofs, no chimneys, dormers or plant rooms
const SMALL = new Set(['house', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'shed', 'garage', 'hut', 'cabin']);
const HOUSE = new Set(['house', 'detached', 'semidetached_house', 'terrace', 'bungalow']);
const HOMES = new Set([...HOUSE, 'apartments', 'residential', 'dormitory']);
const SHEDS = new Set(['industrial', 'warehouse', 'retail', 'commercial', 'service', 'shed', 'garage', 'garages', 'parking', 'hangar']);
// Wall colours by archetype, researched from photos of the campus and the Wippolder streets around it:
// red-brown Dutch brick for homes, warm concrete and white render for faculty buildings, grey metal for sheds.
const WALLS = {
  home: [palette.brick, palette.brickDark, '#a8735a', '#8d5a48', palette.yellowBrick, '#b98a6a'],
  campus: [palette.concrete, palette.concreteLight, palette.render, '#c9c2b2', '#b0aca4', '#d9d4c8', '#a9a59b'],
  shed: [palette.metal, '#9ba3a8', '#7d878e', '#a9a49a', '#c2c4c0'],
};

// Per vertex: position, normal, color, aFac (u along the wall, v above the pad, wall top above the pad, kind),
// aStyle (floor height, window width, bay width, span of whole bays). kind 0 = roof, 1 to 1.45 = facade (the fraction is
// the window height: kind - 0.55 of a floor), 2 = plain wall.
class Batch {
  constructor() { this.P = new Floats(); this.N = new Floats(); this.C = new Floats(); this.F = new Floats(); this.S = new Floats(); }
  tri(verts, n, col, fac, style) { for (let i = 0; i < verts.length; i += 3) this.one(verts[i], verts[i + 1], verts[i + 2], n, col, fac, style); }
  quad(a, b, c, d, n, col, fac, style) { this.one(a, b, c, n, col, fac, style); this.one(a, c, d, n, col, fac, style); }
  one(p, q, r, n, col, fac = NO_FAC, style = NO_STYLE) { // each corner: [[x, y, z], [u, v]?]
    // wound so that its front face agrees with the normal (the material draws front faces only)
    const a = p[0], b = q[0], c = r[0], ex = b[0] - a[0], ey = b[1] - a[1], ez = b[2] - a[2], fx = c[0] - a[0], fy = c[1] - a[1], fz = c[2] - a[2];
    const back = (ey * fz - ez * fy) * n[0] + (ez * fx - ex * fz) * n[1] + (ex * fy - ey * fx) * n[2] < 0;
    this.corner(p, n, col, fac, style); this.corner(back ? r : q, n, col, fac, style); this.corner(back ? q : r, n, col, fac, style);
  }
  corner(v, n, col, fac, style) {
    const p = v[0], uv = v[1]; this.P.add3(p[0], p[1], p[2]); this.N.add3(n[0], n[1], n[2]); this.C.add3(col[0], col[1], col[2]);
    this.F.add4(uv ? uv[0] : 0, uv ? uv[1] : 0, fac[0] ?? 0, fac[1] ?? 0); this.S.add4(style[0], style[1], style[2], style[3]);
  }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(this.P.done(), 3));
    g.setAttribute('normal', new THREE.BufferAttribute(this.N.done(), 3));
    g.setAttribute('color', new THREE.BufferAttribute(this.C.done(), 3));
    g.setAttribute('aFac', new THREE.BufferAttribute(this.F.done(), 4));
    g.setAttribute('aStyle', new THREE.BufferAttribute(this.S.done(), 4));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, material);
  }
}
const NO_STYLE = [3.6, 0, 1, 0], NO_FAC = [];
const rgb = (hex, k = 1) => { const c = tone(hex); return [c.r * k, c.g * k, c.b * k]; };

// Outward wall normal of edge a->b (outer rings are counter-clockwise in x/z, holes the other way; fetch_campus.py
// orients them), so this points away from the solid for both.
const outward = (a, b) => { const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; return [dz / L, 0, -dx / L]; };

// Miter-offset a ring by d metres toward its solid side.
function inset(r, d) {
  return r.map((p, i) => {
    const n1 = outward(r[(i - 1 + r.length) % r.length], p), n2 = outward(p, r[(i + 1) % r.length]);
    let mx = n1[0] + n2[0], mz = n1[2] + n2[2]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
    const k = d / Math.max(0.5, mx * n1[0] + mz * n1[2]);
    return [p[0] - mx * k, p[1] - mz * k];
  });
}

// Walls of one ring from y0 to y1. Window bays are centred on each wall, so corners never cut a window in half.
// Where a passage runs through the building, that stretch of wall starts at the passage's headroom instead.
function walls(B, r, y0, y1, base, top, col, kind, style, passages = null) {
  const bay = style[2];
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.05) continue;
    const count = Math.max(0, Math.floor((L - 1) / bay)), o = (L - count * bay) / 2, st = [style[0], style[1], bay, count * bay];
    const cuts = [];
    for (const p of passages || []) { const c = clipConvex(a[0], a[1], b[0], b[1], corridorQuad(p)); if (c && c[1] - c[0] > 1e-4) cuts.push([...c, base + p.clear]); }
    cuts.sort((x, y) => x[0] - y[0]);
    const pieces = []; let t = 0;
    for (const [c0, c1, yc] of cuts) { if (c0 > t) pieces.push([t, c0, y0]); pieces.push([Math.max(t, c0), c1, Math.max(y0, yc)]); t = Math.max(t, c1); }
    if (t < 1) pieces.push([t, 1, y0]);
    for (const [t0, t1, ys] of pieces) {
      if (ys >= y1 - 0.01 || t1 - t0 < 1e-4) continue;
      const pa = [a[0] + (b[0] - a[0]) * t0, a[1] + (b[1] - a[1]) * t0], pb = [a[0] + (b[0] - a[0]) * t1, a[1] + (b[1] - a[1]) * t1];
      const u0 = L * t0 - o, u1 = L * t1 - o, v0 = ys - base, v1 = y1 - base;
      B.quad([[pa[0], ys, pa[1]], [u0, v0]], [[pb[0], ys, pb[1]], [u1, v0]], [[pb[0], y1, pb[1]], [u1, v1]], [[pa[0], y1, pa[1]], [u0, v1]],
        outward(a, b), col, [top, kind === 1 ? 1 + (style[4] ?? 0.52) - 0.45 : kind], st);
    }
  }
}

// The inside of each passage: its walls and a ceiling at the headroom.
function passages(B, rings, list, foot, base, col) {
  const dark = col.map(c => c * 0.72), V = THREE.Vector2, R = rings.map(r => r.map(p => new V(p[0], p[1]))), all = R.flat();
  const triangles = THREE.ShapeUtils.triangulateShape(R[0], R.slice(1)).map(f => f.map(i => [all[i].x, all[i].y]));
  for (const p of passageInteriors(rings, list, triangles)) {
    const yc = base + p.clear;
    for (const { a, b } of p.sides) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); B.quad([[a[0], foot, a[1]], [0, foot - base]], [[b[0], foot, b[1]], [L, foot - base]], [[b[0], yc, b[1]], [L, yc - base]], [[a[0], yc, a[1]], [0, yc - base]], outward(a, b), dark, [0, 2], NO_STYLE); }
    for (const c of p.ceil) for (let i = 2; i < c.length; i++) B.tri([c[0], c[i - 1], c[i]].map(q => [[q[0], yc, q[1]]]), [0, -1, 0], dark.map(v => v * 0.8));
  }
}

function cap(B, rings, y, col, up = 1) {
  const V = THREE.Vector2, contour = rings[0].map(p => new V(p[0], p[1])), holes = rings.slice(1).map(r => r.map(p => new V(p[0], p[1])));
  const all = [contour, ...holes].flat();
  for (const f of THREE.ShapeUtils.triangulateShape(contour, holes)) B.tri(f.map(i => [[all[i].x, y, all[i].y]]), [0, up, 0], col);
}

// Minimum-area rectangle over the convex hull edges: [cx, cz, ux, uz (long axis), L, W].
function obb(r) {
  let best = null;
  for (let i = 0; i < r.length; i++) {
    const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    if (L < 0.5) continue;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
    let s0 = Infinity, s1 = -Infinity, t0 = Infinity, t1 = -Infinity;
    for (const p of r) { const s = p[0] * ux + p[1] * uz, t = -p[0] * uz + p[1] * ux; s0 = Math.min(s0, s); s1 = Math.max(s1, s); t0 = Math.min(t0, t); t1 = Math.max(t1, t); }
    if (!best || (s1 - s0) * (t1 - t0) < best.A) best = { A: (s1 - s0) * (t1 - t0), ux, uz, s: (s0 + s1) / 2, t: (t0 + t1) / 2, L: s1 - s0, W: t1 - t0 };
  }
  const { ux, uz, s, t } = best, cx = s * ux - t * uz, cz = s * uz + t * ux;
  return best.L >= best.W ? [cx, cz, ux, uz, best.L, best.W, best.A] : [cx, cz, -uz, ux, best.W, best.L, best.A];
}

// Gabled, hipped or pyramidal roof over the rectangle, ridge along the long axis, 0.4 m overhang.
function pitchedRoof(B, box, shape, eave, rise, wallCol, roofCol, base, ends = 0.4) { // ends: overhang past the gables
  const [cx, cz, ux, uz, L0, W0] = box, ov = 0.4, L = L0 / 2 + ends, W = W0 / 2 + ov;
  const at = (s, t, y) => [cx + ux * s - uz * t, eave + y, cz + uz * s + ux * t];
  const half = shape === 'gabled' ? L : shape === 'pyramidal' ? 0 : Math.max(0, L - W);
  const ridge = rise * (W / (W0 / 2)); // the overhang continues the slope down past the eave line
  const yE = rise - ridge, board = rgb(palette.trim, 0.8);
  const face = (a, b, c, d) => { // planar quad (or triangle when c == d), normal from its corners
    const e1 = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), e2 = new THREE.Vector3(...c).sub(new THREE.Vector3(...a));
    let n = e1.cross(e2).normalize(); if (n.y < 0) n.negate();
    B.tri([[a], [b], [c]], n.toArray(), roofCol);
    if (c !== d) B.tri([[a], [c], [d]], n.toArray(), roofCol);
    if (lite) return;
    // the roof is a slab: the same plane again 16 cm lower, looking down, and a board along the edge
    const low = p => [p[0], p[1] - 0.16, p[2]], under = n.clone().negate().toArray();
    B.tri([[low(a)], [low(b)], [low(c)]], under, board); if (c !== d) B.tri([[low(a)], [low(c)], [low(d)]], under, board);
    const edge = (p, q, m) => B.quad([low(p)], [low(q)], [q], [p], m, board), out = new THREE.Vector3(n.x, 0, n.z).normalize(), dx = b[0] - a[0], dz = b[2] - a[2], len = Math.hypot(dx, dz) || 1;
    edge(a, b, out.toArray());
    if (shape === 'gabled' && ends > 0) { edge(a, d, [-dx / len, 0, -dz / len]); edge(b, c, [dx / len, 0, dz / len]); }
  };
  const r0 = at(-half, 0, rise), r1 = at(half, 0, rise);
  face(at(-L, -W, yE), at(L, -W, yE), r1, r0);
  face(at(L, W, yE), at(-L, W, yE), r0, r1);
  if (shape === 'gabled') { // gable end walls, on the wall plane
    for (const sgn of [-1, 1]) {
      const a = at(sgn * L0 / 2, -W0 / 2, 0), b = at(sgn * L0 / 2, W0 / 2, 0), c = at(sgn * L0 / 2, 0, rise);
      B.tri([[a, [0, a[1] - base]], [b, [0, b[1] - base]], [c, [0, c[1] - base]]], [ux * sgn, 0, uz * sgn], wallCol, [0, 2]);
    }
  } else {
    face(at(L, -W, yE), at(L, W, yE), r1, r1);
    face(at(-L, W, yE), at(-L, -W, yE), r0, r0);
  }
}

// The same roof over a footprint that is not a rectangle (an L, a house with an extension): the roof planes of the whole
// rectangle, but only above the footprint and its overhang, and walls that rise to meet them.
function fittedRoof(B, ring, box, shape, eave, rise, wallCol, roofCol, base, ends = 0.4) {
  const [cx, cz, ux, uz, L0, W0] = box, W = W0 / 2, L = L0 / 2, board = rgb(palette.trim, 0.8), run = shape === 'pyramidal' ? L : Math.min(W, L);
  const local = p => [(p[0] - cx) * ux + (p[1] - cz) * uz, -(p[0] - cx) * uz + (p[1] - cz) * ux];
  // each plane: height = k - a s - b t (s along the ridge, t across)
  const planes = [[rise, 0, rise / W], [rise, 0, -rise / W]]; if (shape !== 'gabled') planes.push([rise * L / run, rise / run, 0], [rise * L / run, -rise / run, 0]);
  const of = (q, p) => { const [s, t] = local(p); return q[0] - q[1] * s - q[2] * t; }, top = p => Math.min(...planes.map(q => of(q, p)));
  const split = (a, b) => { // where the lowest plane changes along a -> b
    const ts = [0, 1]; for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) { const d0 = of(planes[i], a) - of(planes[j], a), d1 = of(planes[i], b) - of(planes[j], b); if (d0 * d1 < 0) ts.push(d0 / (d0 - d1)); }
    return ts.sort((x, y) => x - y).map(t => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); };
  const n = ring.length, line = ring.map((a, i) => { const b = ring[(i + 1) % n], o = outward(a, b), along = Math.abs(o[0] * ux + o[2] * uz) > 0.7, d = along ? ends : 0.4; return { x: a[0] + o[0] * d, z: a[1] + o[2] * d, dx: b[0] - a[0], dz: b[1] - a[1], o }; });
  const wide = line.map((q, i) => { // the overhanging outline: neighbouring edges, moved out, meet again
    const p = line[(i - 1 + n) % n], den = p.dx * q.dz - p.dz * q.dx, lp = Math.hypot(p.dx, p.dz), lq = Math.hypot(q.dx, q.dz); if (Math.abs(den) < 0.15 * lp * lq) return [q.x, q.z];
    const t = ((q.x - p.x) * q.dz - (q.z - p.z) * q.dx) / den; return [p.x + p.dx * t, p.z + p.dz * t]; });
  for (let i = 0; i < n; i++) {
    const w = split(ring[i], ring[(i + 1) % n]), o = outward(ring[i], ring[(i + 1) % n]);
    for (let k = 1; k < w.length; k++) { const [a, b] = [w[k - 1], w[k]], ya = Math.max(eave, eave + top(a)), yb = Math.max(eave, eave + top(b)); if (ya - eave < 0.02 && yb - eave < 0.02) continue; B.quad([[a[0], eave, a[1]], [0, eave - base]], [[b[0], eave, b[1]], [0, eave - base]], [[b[0], yb, b[1]], [0, yb - base]], [[a[0], ya, a[1]], [0, ya - base]], o, wallCol, [0, 2]); }
    const e = split(wide[i], wide[(i + 1) % n]);
    for (let k = 1; k < e.length; k++) { const [a, b] = [e[k - 1], e[k]], ya = eave + top(a), yb = eave + top(b); B.quad([[a[0], ya - 0.16, a[1]]], [[b[0], yb - 0.16, b[1]]], [[b[0], yb, b[1]]], [[a[0], ya, a[1]]], o, board); }
  }
  const V = THREE.Vector2, tri = THREE.ShapeUtils.triangulateShape(wide.map(p => new V(p[0], p[1])), []);
  for (const f of tri) for (const q of planes) {
    let c = f.map(i => wide[i]);
    for (const r of planes) if (r !== q) { const out = []; for (let k = 0; k < c.length; k++) { const a = c[k], b = c[(k + 1) % c.length], da = of(r, a) - of(q, a), db = of(r, b) - of(q, b); if (da >= 0) out.push(a); if (da * db < 0) { const t = da / (da - db); out.push([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]); } } c = out; }
    const nx = q[1] * ux - q[2] * uz, nz = q[1] * uz + q[2] * ux, l = Math.hypot(nx, 1, nz), up = [nx / l, 1 / l, nz / l], v = (p, d) => [[p[0], eave + of(q, p) - d, p[1]]];
    for (let k = 2; k < c.length; k++) { B.tri([v(c[0], 0), v(c[k - 1], 0), v(c[k], 0)], up, roofCol); B.tri([v(c[0], 0.16), v(c[k - 1], 0.16), v(c[k], 0.16)], up.map(m => -m), board); }
  }
}

// an upright box: centre, long axis, half sizes, from y0 to y1
function block(B, cx, cz, ux, uz, hl, hw, y0, y1, col, topCol) {
  const r = [[-hl, -hw], [hl, -hw], [hl, hw], [-hl, hw]].map(([s, t]) => [cx + ux * s - uz * t, cz + uz * s + ux * t]);
  walls(B, r, y0, y1, y0, 0, col, 2, NO_STYLE); cap(B, [r], y1, topCol);
}

// Plant rooms, ducts and skylights on a big flat roof, lined up with the building and kept well inside its edge.
function rooftop(B, rings, top, id) {
  const outer = rings[0], [cx, cz, ux, uz, L, W] = obb(outer), n = Math.min(6, 1 + Math.floor(Math.abs(area(outer)) / 1100));
  for (let k = 0; k < n; k++) {
    const h = q => hash(id + 'p' + k + q), s = ((k + 0.25 + h('s') * 0.5) / n - 0.5) * L, t = (h('t') - 0.5) * W * 0.5;
    const flat = h('f') < 0.4, hl = flat ? 1 + h('l') * 5 : 2 + h('l') * 4, hw = flat ? 0.9 : 1.6 + h('w') * 1.8;
    const x = cx + ux * s - uz * t, z = cz + uz * s + ux * t;
    const clear = [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, 0]].every(([a, b]) => insideRings(rings, x + (ux * a * (hl + 2)) - uz * b * (hw + 2), z + (uz * a * (hl + 2)) + ux * b * (hw + 2)));
    if (clear) block(B, x, z, ux, uz, hl, hw, top, top + (flat ? 0.5 : 1.8 + h('h') * 1.4), rgb(flat ? '#c9cdd0' : ['#a7abad', '#8f9598', '#b7b3a9'][k % 3]), rgb(flat ? '#7f94a3' : '#8c8f90'));
  }
}

// One prism: walls with the facade grammar, then a pitched roof, a flat roof with a parapet, or a plain flat top.
function extrude(B, rings, base, foot, top, h, wall, style, roof, small, P, j, id, house = null) {
  const outer = rings[0];
  const box = roof && ROOF_OK.has(roof) ? obb(outer) : null;
  const pitched = box && rings.length === 1 && area(outer) / box[6] > (house?.row ? 0.55 : 0.72);
  const inRow = pitched && house?.party?.[2] > 0;
  if (inRow && Math.cos(2 * Math.atan2(box[3], box[2])) * house.party[0] + Math.sin(2 * Math.atan2(box[3], box[2])) * house.party[1] > 0) { // the ridge runs across the shared walls
    const [cx, cz, ux, uz, L, W, A] = box; box.splice(0, 7, cx, cz, -uz, ux, W, L, A);
  }
  if (pitched) {
    const shape = roof === 'gabled' || roof === 'hipped' || roof === 'pyramidal' ? roof : 'hipped';
    const rise = house?.row ? Math.min(3.6, box[5] / 2 * Math.tan(THREE.MathUtils.degToRad(38))) : Math.min(box[5] / 2 * Math.tan(THREE.MathUtils.degToRad(small ? 35 : 28)), h * 0.45);
    const eave = house?.row ? base + house.eave : top - rise, seed = house?.row || id;
    if (house?.row) { top = eave + rise; house.top = top; house.h = top - base; }
    for (const r of rings) walls(B, r, foot, eave, base, eave - base, wall, 1, style, P);
    if (!lite && small && hash(id + 'ch') < 0.6 && shape !== 'pyramidal') { // a brick chimney through the ridge
      const [cx, cz, ux, uz, L] = box, s = (shape === 'gabled' ? L * 0.36 : Math.max(0, (L - box[5]) * 0.4)) * (hash((house?.row || id) + 'cs') < 0.5 ? -1 : 1);
      if (insideRings(rings, cx + ux * s, cz + uz * s)) block(B, cx + ux * s, cz + uz * s, ux, uz, 0.35, 0.28, top - 0.6, top + 0.9, rgb('#8d5a48', 0.85 + j * 0.2), rgb('#5c5650'));
    }
    if (!lite && house?.row && hash(id + 'd') < 0.4 && box[4] > 4 && area(outer) / box[6] > 0.9) { // a flat-roofed dormer, on the street or the garden side
      const [cx, cz, ux, uz, , W] = box, g = hash(id + 'ds') < 0.5 ? -1 : 1, t = g * W * 0.27, y = top - rise * 0.86, w = 0.9 + hash(id + 'dw') * 0.5;
      const x = cx - uz * t, z = cz + ux * t; block(B, x, z, ux, uz, w, W * 0.12, y, top - rise * 0.22, rgb(palette.trim, 0.96), rgb(palette.roof));
      const p = (s, yy) => [x + ux * s - uz * g * (W * 0.12 + 0.03), yy, z + uz * s + ux * g * (W * 0.12 + 0.03)], y0 = y + rise * 0.3, y1 = top - rise * 0.29, n = [-uz * g, 0, ux * g];
      for (const [a, b] of [[-w + 0.12, -0.05], [0.05, w - 0.12]]) B.quad([p(a, y0)], [p(b, y0)], [p(b, y1)], [p(a, y1)], n, rgb('#39434c'));
    }
    const fit = !lite && area(outer) / box[6] < 0.97;
    if (fit) fittedRoof(B, outer, box, shape, eave, rise, wall, rgb(hash(seed + 'r') < 0.55 ? palette.roofPitched : palette.roofTile, 0.88 + (house?.row ? hash(seed) : j) * 0.2), base, inRow ? 0 : 0.4);
    else pitchedRoof(B, box, shape, eave, rise, wall, rgb(hash(seed + 'r') < 0.55 ? palette.roofPitched : palette.roofTile, 0.88 + (house?.row ? hash(seed) : j) * 0.2), base, inRow ? 0 : 0.4);
  } else if (!lite && Math.abs(area(outer)) > 80) { // flat roof with a 0.7 m parapet
    const par = top + 0.7, trim = rgb(palette.trim), ins = rings.map(r => inset(r, 0.3));
    for (const r of rings) walls(B, r, foot, par, base, par - base, wall, 1, style, P);
    for (const r of ins) walls(B, [...r].reverse(), top, par, base, 0, trim, 2, NO_STYLE);
    rings.forEach((r, k) => { const s = ins[k];
      for (let i = 0; i < r.length; i++) { const n = (i + 1) % r.length;
        B.quad([[r[i][0], par, r[i][1]]], [[r[n][0], par, r[n][1]]], [[s[n][0], par, s[n][1]]], [[s[i][0], par, s[i][1]]], [0, 1, 0], trim); } });
    cap(B, ins, top, rgb(palette.roof, 0.94 + j * 0.12));
    if (Math.abs(area(outer)) > 500) rooftop(B, rings, top, id);
  } else {
    for (const r of rings) walls(B, r, foot, top, base, top - base, wall, 1, style, P);
    cap(B, rings, top, rgb(palette.roof));
  }
}
const ROOF_OK = new Set(['gabled', 'hipped', 'pyramidal', 'half-hipped', 'mansard', 'gambrel', 'saltbox', 'skillion', 'side_hipped']);

export function buildBuildings(data, heightAt, skip = new Set(), opts = {}) {
  lite = !!opts.lite; const size = opts.chunk || CHUNK;
  const chunks = new Map(), grid = new Grid(16), records = [];
  let extruded = 0;
  // pass 1: records (footprint, level pad, height); then find the roads and paths that run through them
  for (const b of data.buildings) {
    const rings = b.rings.map(toPts), outer = rings[0];
    const g = []; // level pad: median ground along the outline (sampled every ~4 m)
    for (let i = 0; i < outer.length; i++) {
      const p = outer[i], q = outer[(i + 1) % outer.length], n = Math.max(1, Math.ceil(Math.hypot(q[0] - p[0], q[1] - p[1]) / 4));
      for (let k = 0; k < n; k++) g.push(heightAt(p[0] + (q[0] - p[0]) * k / n, p[1] + (q[1] - p[1]) * k / n));
    }
    g.sort((x, y) => x - y);
    const base = g[g.length >> 1], top = base + b.h;
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of outer) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    const rec = { id: b.id, name: b.name, rings, base, top, h: b.h, box: [x0, z0, x1, z1], foot: g[0] - 0.6, src: b };
    if (b.mh) { rec.mh = b.mh; rec.minY = base + b.mh; } // raised: a skybridge or walkway you can pass under
    records.push(rec);
    grid.add(rec, x0, z0, x1, z1);
  }
  findPassages(records, data.paths, r => Math.min(5.2, Math.max(3.3, r.h * 0.3)));

  // Houses that share a wall form a row: one brick, one roof colour, the same height, ridges in line along the street.
  const row = new Map(), rootOf = r => { while (row.get(r) !== r) r = row.get(r); return r; };
  const homes = records.filter(r => HOUSE.has(r.src.kind)); for (const r of homes) row.set(r, r);
  for (const r of homes) {
    const o = r.rings[0]; r.party = [0, 0, 0]; // summed direction of the shared walls (as a doubled angle), and their length
    for (let i = 0; i < o.length; i++) {
      const a = o[i], b = o[(i + 1) % o.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L < 1.5) continue;
      const n = outward(a, b), x = (a[0] + b[0]) / 2 + n[0] * 0.4, z = (a[1] + b[1]) / 2 + n[2] * 0.4;
      const next = grid.at(x, z).find(q => q !== r && row.has(q) && insideRings(q.rings, x, z)); if (!next) continue;
      const t = 2 * Math.atan2(b[1] - a[1], b[0] - a[0]); r.party[0] += Math.cos(t) * L; r.party[1] += Math.sin(t) * L; r.party[2] += L;
      const p = rootOf(r), q = rootOf(next); if (p !== q) row.set(q, p);
    }
  }
  for (const r of homes) { // eaves by number of floors (two when the map does not say), the ridge above them
    const key = rootOf(r), lv = Math.min(4, key.src.lv || 2);
    r.row = key.id; r.eave = 0.35 + lv * 2.75; r.top = r.base + r.eave + 2.8; r.h = r.eave + 2.8;
  }

  // building parts (OSM building:part): attach each to the building it stands in. When the parts cover most of the
  // footprint they replace it (each at its own height, raised ones lifted off the ground); otherwise the building is
  // drawn as usual and only parts taller than it (towers) or raised (walkways) are added.
  for (const pt of data.parts || []) {
    const rings = pt.rings.map(toPts), r0 = rings[0];
    let cx = 0, cz = 0; for (const [x, z] of r0) { cx += x; cz += z; } cx /= r0.length; cz /= r0.length;
    const host = grid.at(cx, cz).find(r => !r.mh && insideRings(r.rings, cx, cz));
    if (!host) continue;
    (host.parts ||= []).push({ ...pt, rings, area: Math.abs(area(r0)) });
  }

  // a building that is raised in all its parts (a footbridge between two others) stands nowhere on the ground: it does not
  // stop anybody there, and has no passage through it
  for (const r of records) if (!r.mh && r.parts?.length && r.parts.every(p => p.mh) && r.parts.reduce((s, p) => s + p.area, 0) > 0.85 * Math.abs(area(r.rings[0]))) { r.mh = Math.min(...r.parts.map(p => p.mh)); r.minY = r.base + r.mh; delete r.passages; }

  // pass 2: geometry
  for (const rec of records) {
    const b = rec.src, base = rec.base, P = rec.passages;
    if (skip.has(b.id)) continue;
    extruded++;
    const [x0, z0, x1, z1] = rec.box;
    const key = `${Math.floor((x0 + x1) / 2 / size)},${Math.floor((z0 + z1) / 2 / size)}`;
    if (!chunks.has(key)) chunks.set(key, new Batch());
    const B = chunks.get(key), j = hash(b.id);
    const arch = HOMES.has(b.kind) ? 'home' : SHEDS.has(b.kind) ? 'shed' : 'campus', set = WALLS[arch];
    const wc = new THREE.Color(set[Math.floor(hash((rec.row || b.id) + 'c') * set.length)]), hsl = {};
    wc.getHSL(hsl);
    const wall = new THREE.Color().setHSL(hsl.h, hsl.s, hsl.l + (rec.row ? (hash(rec.row) - 0.5) * 2 * palette.wallJitter + (j - 0.5) * 0.012 : (j - 0.5) * 2 * palette.wallJitter)).toArray();
    if (!b.roof && HOUSE.has(b.kind)) b.roof = 'gabled';
    const small = SMALL.has(b.kind);
    const styleFor = (h, lv, id) => {
      const fh = lv ? Math.min(5, Math.max(2.8, (h - 1.5) / lv)) : small ? 2.9 : 3.6;
      if (rec.row) return [2.75, 1.3, 2.15, 0, 0.5];
      if (small) return [fh, 1.0, 2.8, 0, 0.5];
      // three kinds of facade: strips of glass with slim posts, tall windows close together, or single windows in a wall
      const kind = arch === 'home' ? 1 : hash(id + 'k'), w = hash(id + 'w'), gap = hash(id + 'b');
      if (kind < 0.4) { const bay = 1.5 + w * 0.9; return [fh, bay - 0.24, bay, 0, 0.46 + gap * 0.12]; }
      if (kind < 0.62) return [fh, 1.15 + w * 0.3, 1.75 + gap * 0.5, 0, 0.66 + gap * 0.08];
      const ww = 1.2 + w * 0.8; return [fh, ww, ww + 1.1 + gap * 1.4, 0, 0.51 + gap * 0.05];
    };
    const parts = rec.parts || [];
    const cover = parts.reduce((s, p) => s + p.area, 0) / Math.max(1, Math.abs(area(rec.rings[0])));
    const replace = parts.length && cover > 0.85;
    if (!replace) {
      const foot = rec.mh ? base + rec.mh : rec.foot;
      extrude(B, rec.rings, base, foot, rec.top, rec.h, wall, styleFor(b.h - (rec.mh || 0), b.lv, b.id), b.roof, small, P, j, b.id, rec);
      if (rec.mh) cap(B, rec.rings, foot, wall.map(c => c * 0.7), -1);
    }
    if (replace && !rec.mh) { // the parts are what stands there
      for (const pt of parts) { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of pt.rings[0]) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } const h = pt.h ?? b.h; grid.add({ id: pt.id, rings: pt.rings, base, top: base + h, h, passages: P, ...(pt.mh ? { mh: pt.mh, minY: base + pt.mh } : {}) }, x0, z0, x1, z1); }
      hollow(rec);
    }
    for (const pt of parts) {
      const h = pt.h ?? b.h;
      if (!replace && !(h > b.h + 1 || pt.mh)) continue;
      const foot = pt.mh ? base + pt.mh : rec.foot, pw = pt.col ? new THREE.Color(pt.col).toArray() : wall;
      extrude(B, pt.rings, base, foot, base + h, h, pw, styleFor(h - (pt.mh || 0), null, pt.id), pt.roof, small, P, hash(pt.id), pt.id);
      if (pt.mh) cap(B, pt.rings, foot, pw.map(c => c * 0.7), -1);
    }
    if (P) passages(B, rec.rings, P, rec.foot, base, wall);
  }

  const material = sharedMat ||= buildingMaterial(), group = new THREE.Group();
  let triangles = 0;
  for (const B of chunks.values()) { const m = B.mesh(material); triangles += B.P.length / 9; group.add(m); }
  return { group, grid, records, material, stats: { buildings: extruded, chunks: chunks.size, drawCalls: chunks.size, triangles } };
}

let sharedMat = null;
// The ONE material for every extruded building. Restyle the facade here (window shapes, bands, glass) or add more
// window types keyed on an extra attribute; keep it a single shared material.
function buildingMaterial() {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    uniforms: { ...U, uTrim: { value: new THREE.Color(palette.trim) }, uBase: { value: new THREE.Color(palette.base) }, uGlass: { value: new THREE.Color(palette.glass) } },
    vertexShader: /* glsl */`
      attribute vec4 aFac, aStyle;
      varying vec3 vWorld, vN, vCol; varying vec4 vFac, vStyle;
      void main() {
        vWorld = position; vN = normal; vCol = color; vFac = aFac; vStyle = aStyle;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`${LIGHT}uniform vec3 uSkyMid;
${FOG}${GLASS}
      uniform vec3 uTrim, uBase, uGlass;
      varying vec3 vWorld, vN, vCol; varying vec4 vFac, vStyle;
      void main() {
        vec3 n = normalize(vN), col = vCol, emis = vec3(0.0); float shine = 0.0;
        float u = vFac.x, v = vFac.y, top = vFac.z, kind = vFac.w;
        if (kind > 0.5) {
          float fw = max(fwidth(u), fwidth(v)) + 1e-4;
          float detail = 1.0 - smoothstep(0.12, 0.5, fw);                 // fade fine lines out with distance
          // the wall itself: grain, and brick courses on reddish walls, both only up close
          float gr = texture2D(uNoise, vec2(u, v) * 0.7).a, gr2 = texture2D(uNoise, vec2(u * 3.1, v * 3.1)).r;
          col *= 0.95 + 0.1 * gr * detail + 0.05 * (gr2 - 0.5) * detail;
          float brick = smoothstep(0.15, 0.2, vCol.r - vCol.b);
          vec2 bp = vec2(u + mod(floor(v / 0.075), 2.0) * 0.105, v);
          vec2 bf = abs(fract(bp / vec2(0.21, 0.075)) - 0.5) * vec2(0.21, 0.075), bfw = fwidth(bp);
          float mortar = 1.0 - (1.0 - smoothstep(0.1 - bfw.x, 0.1, bf.x)) * (1.0 - smoothstep(0.0325 - bfw.y, 0.0325, bf.y));
          col = mix(col, col * 1.25 + 0.04, mortar * brick * (1.0 - smoothstep(0.02, 0.06, max(bfw.x, bfw.y))) * 0.6);
          // rain streaks and patches on render and concrete
          float streak = texture2D(uNoise, vec2(u * 0.06, v * 0.006)).a * 0.6 + texture2D(uNoise, vec2(u * 0.23, v * 0.014)).g * 0.4;
          col *= 1.0 - 0.12 * smoothstep(0.5, 0.78, streak) * (1.0 - 0.6 * brick) - 0.06 * (texture2D(uNoise, vec2(u, v) * 0.03).r - 0.5);
          col = mix(col, uBase, 1.0 - smoothstep(0.55 - fw, 0.55 + fw, v)); // base course
          if (kind < 1.5) {
            col = mix(col, uTrim, smoothstep(top - 0.5 - fw, top - 0.5 + fw, v)); // cornice band
            float fh = vStyle.x, ww = vStyle.y, bay = vStyle.z, span = vStyle.w;
            float fl = floor(v / fh), fy = v - fl * fh;
            col *= 1.0 - 0.08 * detail * step(0.5, fl) * (1.0 - smoothstep(0.05, 0.05 + fw, abs(fy - 0.06))); // floor lines
            float share = kind - 0.55, home = step(abs(share - 0.5), 0.004), bayId = floor(u / bay), who = floor(vCol.r * 997.0 + vCol.g * 331.0);
            float wr = hash11(bayId * 7.0 + fl * 13.0 + who);                          // one random number per window
            float narrow = step(span, bay * 2.5), door = home * step(fl, 0.5) * mix(step(0.8, wr), step(bayId, 0.5), narrow); // a front door: the first bay of a narrow front
            float wh = mix(fh * share, 2.15, door), y0 = mix(fh * (0.82 - share), 0.08, door), cx = (fract(u / bay) - 0.5) * bay; ww = mix(ww, 1.02, door);
            vec2 q = abs(vec2(cx, fy - y0 - wh * 0.5)) - vec2(ww, wh) * 0.5;
            float on = step(0.0, u) * step(u, span) * step(0.0, fl) * step(fl * fh + y0 + wh, top - 0.6); // whole windows only
            float d = max(q.x, q.y);
            float hole = (1.0 - smoothstep(-fw, fw, d)) * on;
            vec3 far = mix(col, uGlass, on * ww * wh / (bay * fh) * 0.8), near = far;    // far: the average a distant facade reads as
            // lit rooms: brightness and warmth differ from room to room
            float r2 = hash11(wr * 91.0 + 5.0), lit = step(0.58, hash11(bayId + fl * 17.0 + who + floor(vCol.b * 131.0))) * (1.0 - door);
            vec3 lamp = mix(vec3(1.0, 0.72, 0.42), vec3(1.0, 0.88, 0.68), r2 * (1.0 - 0.6 * home)) * lit * (0.35 + 0.75 * r2);
            if (detail > 0.001) {
              // the pane sits 14 cm back in the wall, so the sides of the opening show at an angle
              vec3 ray = normalize(vWorld - cameraPosition), tn = vec3(-n.z, 0.0, n.x);
              vec3 dv = vec3(dot(ray, tn), ray.y, max(-dot(ray, n), 0.05));
              vec2 at = vec2(cx, fy - y0) + dv.xy / max(dv.z, 0.2) * 0.14;
              vec2 q2 = abs(at - vec2(0.0, wh * 0.5)) - vec2(ww, wh) * 0.5; float d2 = max(q2.x, q2.y);
              float pane = 1.0 - smoothstep(-fw, fw, d2);
              float bar = (1.0 - smoothstep(0.03 - fw, 0.03 + fw, abs(at.x))) * step(1.4, ww)              // a post in wide windows
                + (1.0 - smoothstep(0.025 - fw, 0.025 + fw, abs(at.y - wh * 0.7))) * step(0.6, share);      // a transom in tall ones
              float edge = clamp(1.0 - smoothstep(0.055 - fw, 0.055 + fw, -d2) + bar, 0.0, 1.0);
              vec3 inside = room(vec2(at.x + bay * 0.5, at.y + y0), vec2(bay, fh), dv, wr * 57.0);
              float blind = step(0.72, wr) * step(wh * (0.35 + 0.55 * fract(wr * 7.0)), at.y);
              vec3 cloth = uTrim * (0.86 + 0.08 * step(0.5, fract(at.y / 0.09)));
              vec3 g = mix(mix(uGlass * 0.55, inside * 0.42, 0.55), cloth, blind);
              vec3 wood = mix(vec3(0.16, 0.2, 0.17), mix(vec3(0.34, 0.12, 0.1), vec3(0.14, 0.2, 0.32), step(0.5, r2)), step(0.33, fract(wr * 31.0)));
              wood *= 1.0 - 0.25 * step(0.3, abs(at.x)) * step(0.2, at.y) - 0.2 * step(abs(at.y - 1.05), 0.03);
              g = mix(g, wood, door * (1.0 - step(1.5, at.y) * step(at.y, 1.95) * step(abs(at.x), 0.3)));
              vec3 frameCol = mix(uTrim, uTrim * 0.32, step(0.5, hash11(who + 2.0)) * (1.0 - home));
              g = mix(g, frameCol, edge);
              g *= 1.0 - 0.45 * (1.0 - smoothstep(0.0, 0.22, wh - at.y));                               // the lintel's shadow
              vec3 reveal = col * (at.y > wh ? 0.5 : at.y < 0.0 ? 1.05 : 0.72);
              g = mix(reveal, g, pane);
              vec2 sq = abs(vec2(cx, fy - y0 + 0.045)) - vec2(ww * 0.5 + 0.07, 0.045);                     // sill under each window
              float sill = (1.0 - smoothstep(-fw, fw, max(sq.x, sq.y))) * on * (1.0 - hole) * (1.0 - door);
              float under = (1.0 - smoothstep(0.0, 0.16, -(fy - y0 + 0.09))) * step(fy - y0, -0.09) * step(abs(cx), ww * 0.5 + 0.07) * on * (1.0 - door);
              near = mix(mix(col * (1.0 - 0.18 * under), uTrim * 1.05, sill), g, hole);
              float clearPane = hole * pane * (1.0 - edge) * (1.0 - door);
              shine = clearPane * detail * (0.1 + 0.62 * pow(1.0 - clamp(dv.z, 0.0, 1.0), 3.0)) * (1.0 - 0.6 * blind);
              emis = lamp * mix(inside * 1.25, vec3(0.75), blind) * clearPane;
            }
            col = mix(far, near, detail);
            emis = mix(lamp * on * ww * wh / (bay * fh) * 0.8, emis, detail) * uNight * 1.25;
          }
        }
        vec3 c = lightAt(col, n, vWorld) + emis;
        if (shine > 0.001) c = mix(c, mirror(n, vWorld), shine);
        gl_FragColor = vec4(fog(c, vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
