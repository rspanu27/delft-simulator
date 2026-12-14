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
import { U, LIGHT, FOG, palette } from './look.js';
import { toPts, hash, area, Grid, clipConvex, corridorQuad, passageInteriors, findPassages, inside as insideRings } from './geom.js';

const CHUNK = 250;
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
// aStyle (floor height, window width, bay width, span of whole bays). kind 0 = roof, 1 = facade, 2 = plain wall.
class Batch {
  constructor() { this.P = []; this.N = []; this.C = []; this.F = []; this.S = []; }
  tri(verts, n, col, fac = [], style = NO_STYLE) { // verts: [[x, y, z], [u, v]?]
    for (const [p, uv] of verts) {
      this.P.push(...p); this.N.push(...n); this.C.push(...col);
      this.F.push(uv ? uv[0] : 0, uv ? uv[1] : 0, fac[0] ?? 0, fac[1] ?? 0); this.S.push(...style);
    }
  }
  quad(a, b, c, d, n, col, fac, style) { this.tri([a, b, c, a, c, d], n, col, fac, style); }
  mesh(material) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.P, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(this.N, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(this.C, 3));
    g.setAttribute('aFac', new THREE.Float32BufferAttribute(this.F, 4));
    g.setAttribute('aStyle', new THREE.Float32BufferAttribute(this.S, 4));
    g.computeBoundingSphere();
    return new THREE.Mesh(g, material);
  }
}
const NO_STYLE = [3.6, 0, 1, 0];
const rgb = (hex, k = 1) => { const c = new THREE.Color(hex); return [c.r * k, c.g * k, c.b * k]; };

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
        outward(a, b), col, [top, kind], st);
    }
  }
}

// The inside of each passage: two side walls and a ceiling at the headroom.
function passages(B, rings, list, foot, base, col) {
  const dark = col.map(c => c * 0.72);
  for (const p of passageInteriors(rings, list)) {
    const yc = base + p.clear;
    for (const s of p.sides) { // face into the corridor: walls() faces (dz, -dx) of a->b, so draw both ways
      walls(B, [s.a, s.b], foot, yc, base, 0, dark, 2, NO_STYLE);
    }
    for (const q of p.ceil) B.quad([[q[0][0], yc, q[0][1]]], [[q[1][0], yc, q[1][1]]], [[q[2][0], yc, q[2][1]]], [[q[3][0], yc, q[3][1]]], [0, -1, 0], dark.map(c => c * 0.8));
  }
}

function cap(B, rings, y, col) {
  const V = THREE.Vector2, contour = rings[0].map(p => new V(p[0], p[1])), holes = rings.slice(1).map(r => r.map(p => new V(p[0], p[1])));
  const all = [contour, ...holes].flat();
  for (const f of THREE.ShapeUtils.triangulateShape(contour, holes)) B.tri(f.map(i => [[all[i].x, y, all[i].y]]), [0, 1, 0], col);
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
function pitchedRoof(B, box, shape, eave, rise, wallCol, roofCol, base) {
  const [cx, cz, ux, uz, L0, W0] = box, ov = 0.4, L = L0 / 2 + ov, W = W0 / 2 + ov;
  const at = (s, t, y) => [cx + ux * s - uz * t, eave + y, cz + uz * s + ux * t];
  const half = shape === 'gabled' ? L : shape === 'pyramidal' ? 0 : Math.max(0, L - W);
  const ridge = rise * (W / (W0 / 2)); // the overhang continues the slope down past the eave line
  const yE = rise - ridge;
  const face = (a, b, c, d) => { // planar quad (or triangle when c == d), normal from its corners
    const e1 = new THREE.Vector3(...b).sub(new THREE.Vector3(...a)), e2 = new THREE.Vector3(...c).sub(new THREE.Vector3(...a));
    let n = e1.cross(e2).normalize(); if (n.y < 0) n.negate();
    B.tri([[a], [b], [c]], n.toArray(), roofCol);
    if (c !== d) B.tri([[a], [c], [d]], n.toArray(), roofCol);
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

// One prism: walls with the facade grammar, then a pitched roof, a flat roof with a parapet, or a plain flat top.
function extrude(B, rings, base, foot, top, h, wall, style, roof, small, P, j, id) {
  const outer = rings[0];
  const box = roof && ROOF_OK.has(roof) ? obb(outer) : null;
  const pitched = box && rings.length === 1 && area(outer) / box[6] > 0.72;
  if (pitched) {
    const shape = roof === 'gabled' || roof === 'hipped' || roof === 'pyramidal' ? roof : 'hipped';
    const rise = Math.min(box[5] / 2 * Math.tan(THREE.MathUtils.degToRad(small ? 35 : 28)), h * 0.45), eave = top - rise;
    for (const r of rings) walls(B, r, foot, eave, base, eave - base, wall, 1, style, P);
    pitchedRoof(B, box, shape, eave, rise, wall, rgb(hash(id + 'r') < 0.55 ? palette.roofPitched : palette.roofTile, 0.88 + j * 0.2), base);
  } else if (Math.abs(area(outer)) > 80) { // flat roof with a 0.7 m parapet
    const par = top + 0.7, trim = rgb(palette.trim), ins = rings.map(r => inset(r, 0.3));
    for (const r of rings) walls(B, r, foot, par, base, par - base, wall, 1, style, P);
    for (const r of ins) walls(B, [...r].reverse(), top, par, base, 0, trim, 2, NO_STYLE);
    rings.forEach((r, k) => { const s = ins[k];
      for (let i = 0; i < r.length; i++) { const n = (i + 1) % r.length;
        B.quad([[r[i][0], par, r[i][1]]], [[r[n][0], par, r[n][1]]], [[s[n][0], par, s[n][1]]], [[s[i][0], par, s[i][1]]], [0, 1, 0], trim); } });
    cap(B, ins, top, rgb(palette.roof, 0.94 + j * 0.12));
  } else {
    for (const r of rings) walls(B, r, foot, top, base, top - base, wall, 1, style, P);
    cap(B, rings, top, rgb(palette.roof));
  }
}
const ROOF_OK = new Set(['gabled', 'hipped', 'pyramidal', 'half-hipped', 'mansard', 'gambrel', 'saltbox', 'skillion', 'side_hipped']);

export function buildBuildings(data, heightAt, skip = new Set()) {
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

  // pass 2: geometry
  for (const rec of records) {
    const b = rec.src, base = rec.base, P = rec.passages;
    if (skip.has(b.id)) continue;
    extruded++;
    const [x0, z0, x1, z1] = rec.box;
    const key = `${Math.floor((x0 + x1) / 2 / CHUNK)},${Math.floor((z0 + z1) / 2 / CHUNK)}`;
    if (!chunks.has(key)) chunks.set(key, new Batch());
    const B = chunks.get(key), j = hash(b.id);
    const arch = HOMES.has(b.kind) ? 'home' : SHEDS.has(b.kind) ? 'shed' : 'campus', set = WALLS[arch];
    const wc = new THREE.Color(set[Math.floor(hash(b.id + 'c') * set.length)]), hsl = {};
    wc.getHSL(hsl);
    const wall = new THREE.Color().setHSL(hsl.h, hsl.s, hsl.l + (j - 0.5) * 2 * palette.wallJitter).toArray();
    if (!b.roof && HOUSE.has(b.kind)) b.roof = 'gabled';
    const small = SMALL.has(b.kind);
    const styleFor = (h, lv, id) => {
      const fh = lv ? Math.min(5, Math.max(2.8, (h - 1.5) / lv)) : small ? 2.9 : 3.6;
      const ww = small ? 1.0 : 1.2 + hash(id + 'w') * 0.8;
      return [fh, ww, ww + (small ? 1.8 : 1.1 + hash(id + 'b') * 1.4), 0];
    };
    const parts = rec.parts || [];
    const cover = parts.reduce((s, p) => s + p.area, 0) / Math.max(1, Math.abs(area(rec.rings[0])));
    const replace = parts.length && cover > 0.85;
    if (!replace) {
      const foot = rec.mh ? base + rec.mh : rec.foot;
      extrude(B, rec.rings, base, foot, rec.top, b.h, wall, styleFor(b.h - (rec.mh || 0), b.lv, b.id), b.roof, small, P, j, b.id);
      if (rec.mh) cap(B, rec.rings, foot, wall.map(c => c * 0.7));
    }
    for (const pt of parts) {
      const h = pt.h ?? b.h;
      if (!replace && !(h > b.h + 1 || pt.mh)) continue;
      const foot = pt.mh ? base + pt.mh : rec.foot, pw = pt.col ? new THREE.Color(pt.col).toArray() : wall;
      extrude(B, pt.rings, base, foot, base + h, h, pw, styleFor(h - (pt.mh || 0), null, pt.id), pt.roof, small, P, hash(pt.id), pt.id);
      if (pt.mh) cap(B, pt.rings, foot, pw.map(c => c * 0.7));
    }
    if (P) passages(B, rec.rings, P, rec.foot, base, wall);
  }

  const material = buildingMaterial(), group = new THREE.Group();
  let triangles = 0;
  for (const B of chunks.values()) { const m = B.mesh(material); triangles += B.P.length / 9; group.add(m); }
  return { group, grid, records, material, stats: { buildings: extruded, chunks: chunks.size, drawCalls: chunks.size, triangles } };
}

// The ONE material for every extruded building. Restyle the facade here (window shapes, bands, glass) or add more
// window types keyed on an extra attribute; keep it a single shared material.
function buildingMaterial() {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    vertexColors: true,
    uniforms: { ...U, uTrim: { value: new THREE.Color(palette.trim) }, uBase: { value: new THREE.Color(palette.base) }, uGlass: { value: new THREE.Color(palette.glass) } },
    vertexShader: /* glsl */`
      attribute vec4 aFac, aStyle;
      varying vec3 vWorld, vN, vCol; varying vec4 vFac, vStyle;
      void main() {
        vWorld = position; vN = normal; vCol = color; vFac = aFac; vStyle = aStyle;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uTrim, uBase, uGlass, uSkyMid;
      varying vec3 vWorld, vN, vCol; varying vec4 vFac, vStyle;
      void main() {
        vec3 n = normalize(vN), col = vCol, emis = vec3(0.0);
        float u = vFac.x, v = vFac.y, top = vFac.z, kind = vFac.w;
        if (kind > 0.5) {
          float fw = max(fwidth(u), fwidth(v)) + 1e-4;
          float detail = 1.0 - smoothstep(0.12, 0.5, fw);                 // fade fine lines out with distance
          // the wall itself: grain, and brick courses on reddish walls, both only up close
          float gr = texture2D(uNoise, vec2(u, v) * 0.7).a, gr2 = texture2D(uNoise, vec2(u * 3.1, v * 3.1)).r;
          col *= 0.95 + 0.1 * gr * detail + 0.05 * (gr2 - 0.5) * detail;
          float brick = smoothstep(0.08, 0.16, col.r - col.b);
          vec2 bp = vec2(u + mod(floor(v / 0.075), 2.0) * 0.105, v);
          vec2 bf = abs(fract(bp / vec2(0.21, 0.075)) - 0.5) * vec2(0.21, 0.075), bfw = fwidth(bp);
          float mortar = 1.0 - (1.0 - smoothstep(0.1 - bfw.x, 0.1, bf.x)) * (1.0 - smoothstep(0.0325 - bfw.y, 0.0325, bf.y));
          col = mix(col, col * 1.25 + 0.04, mortar * brick * (1.0 - smoothstep(0.02, 0.06, max(bfw.x, bfw.y))) * 0.6);
          col = mix(col, uBase, 1.0 - smoothstep(0.55 - fw, 0.55 + fw, v)); // base course
          if (kind < 1.5) {
            col = mix(col, uTrim, smoothstep(top - 0.5 - fw, top - 0.5 + fw, v)); // cornice band
            float fh = vStyle.x, ww = vStyle.y, bay = vStyle.z, span = vStyle.w;
            float fl = floor(v / fh), fy = v - fl * fh;
            col *= 1.0 - 0.08 * detail * step(0.5, fl) * (1.0 - smoothstep(0.05, 0.05 + fw, abs(fy - 0.06))); // floor lines
            float wh = fh * 0.52, cx = (fract(u / bay) - 0.5) * bay;
            vec2 q = abs(vec2(cx, fy - fh * 0.3 - wh * 0.5)) - vec2(ww, wh) * 0.5;
            float d = max(q.x, q.y), on = step(0.0, u) * step(u, span) * step(0.6, v) * step(v, top - 0.9);
            float glass = (1.0 - smoothstep(-fw, fw, d)) * on, frame = (1.0 - smoothstep(-fw, fw, d - 0.1)) * on - glass;
            float cell0 = floor(u / bay) * 7.0 + fl * 13.0 + floor(vCol.r * 997.0 + vCol.g * 331.0);
            float wr = fract(sin(cell0 * 78.233) * 43758.5453);                        // one random number per window
            // glass: sky reflected more on upper floors and at grazing angles, a little room darkness behind
            float fres = pow(1.0 - abs(dot(n, normalize(cameraPosition - vWorld))), 2.0);
            vec3 g = mix(uGlass * (0.8 + 0.4 * wr), uSkyMid, clamp(0.18 + 0.45 * fres + 0.02 * fl, 0.0, 0.8));
            g = mix(g, uTrim * 0.92, step(0.72, wr) * step(fh * 0.3 + wh * (0.55 + 0.3 * fract(wr * 7.0)), fy)); // blinds
            float wx = cx + ww * 0.5, wy = fy - fh * 0.3;                                // window-local, from bottom left
            float mull = (1.0 - smoothstep(0.03 - fw, 0.03 + fw, abs(cx))) * step(1.4, ww);
            float reveal = (1.0 - smoothstep(0.0, 0.14, wh - wy)) + (1.0 - smoothstep(0.0, 0.1, wx)) * 0.6; // inset shadow
            g = mix(g, uTrim, mull) * (1.0 - 0.35 * clamp(reveal, 0.0, 1.0));
            vec2 sq = abs(vec2(cx, fy - fh * 0.3 + 0.05)) - vec2(ww * 0.5 + 0.08, 0.05);    // sill under each window
            float sill = (1.0 - smoothstep(-fw, fw, max(sq.x, sq.y))) * on * (1.0 - glass);
            vec3 near = mix(mix(mix(col, uTrim, frame), uTrim * 1.05, sill), g, glass);
            vec3 far = mix(col, uGlass, on * ww * wh / (bay * fh) * 0.8);  // the average a distant facade reads as
            col = mix(far, near, detail);
            // at night some windows are lit: one random choice per window, keyed by bay, floor and building
            float cell = floor(u / bay) + fl * 17.0 + floor(vCol.r * 997.0 + vCol.g * 331.0 + vCol.b * 131.0);
            float lit = step(0.6, fract(sin(cell * 12.9898) * 43758.5453));
            emis = vec3(1.0, 0.78, 0.48) * lit * mix(on * ww * wh / (bay * fh), glass, detail) * uNight * 1.3;
          }
        }
        gl_FragColor = vec4(fog(twoTone(col, n, sunShadow(vWorld, n)), vWorld) + emis, 1.0);
        #include <colorspace_fragment>
      }`,
  });
}
