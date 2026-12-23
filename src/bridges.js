// bridges.js: what you see where a road, a path, a tram track or paving crosses water. The way itself is painted by
// ground.js and surfaces.js; this gives it an edge and something to rest on, along every side that looks out over water:
//   a ditch     goes through a pipe: a concrete head wall with a light coping, a dark opening, bedded in both banks
//   a bridge    (bridge=yes on the map) a deck with a light edge beam, shade underneath, abutments in the banks, piers
//               when it is long, and a railing that holds you
//   a quay      paving that ends just over the water, or a causeway longer than PIPE: the wall and coping only
// Where the water is and what covers it comes from cover.js. Two bridges have sides of their own (overrides.js).
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, paint, prep } from './look.js';
import { toPts, closest } from './geom.js';
import { along, stretch } from './cover.js';
import { tris } from './landmarks/kit.js';
import { WATER_Y } from './water.js';
import { TERRACES, BRIDGE_EDGE } from './overrides.js';

const PIPE = 12, INTO = 0.55; // no pipe under anything longer; how far the ends go into the bank
const COPING = '#c6c3ba', WALL = '#a5a298', WET = '#7c7b70', BEAM = '#b9b5ab', SHADE = '#2a302f', HOLE = '#15191a', RIM = '#b4b1a7', RAIL = '#3e4246';

export function buildBridges({ data, ground, cover, heightAt, crowd = null, built = () => false }) {
  const parts = [], P = (g, c) => parts.push(paint(prep(g), c)), runs = [];
  const own = data.paths.filter(p => BRIDGE_EDGE[p.id]).map(p => ({ pts: toPts(p.p), d: (p.w / 2 + 0.7) ** 2 })), hasOwn = (x, z) => own.some(({ pts, d }) => pts.some((p, i) => i && closest(x, z, ...pts[i - 1], ...p)[2] < d));
  for (const c of cover.chains) {
    if (BRIDGE_EDGE[c.id]) continue;
    // which side is open water: 1 or -1 (the side of the normal), 0 none
    const side = (x, z, nx, nz) => { const a = cover.over(x + nx * 0.12, z + nz * 0.12), b = cover.over(x - nx * 0.12, z - nz * 0.12); if (a === b) return 0; const s = a ? -1 : 1; return cover.water(x + nx * 0.12 * s, z + nz * 0.12 * s) && !built(x + nx * 0.4 * s, z + nz * 0.4 * s) && !hasOwn(x, z) ? s : 0; };
    const walk = along(c.pts, side, 0.5, (x, z) => !cover.nearWater(x, z)), list = []; for (const r of walk.runs) { const p = list.at(-1); if (p && p[2] === r[2] && r[0] - p[1] < 0.4) p[1] = r[1]; else list.push([...r]); }
    for (const [a, b, s] of list) { if (b - a < 0.25) continue; const Q = stretch(c.pts, walk, a, b, 4); for (const q of Q) { q.nx *= s; q.nz *= s; }
      let deep = 0; for (const q of Q) if (cover.water(q.x - q.nx * Math.min(1.2, c.hw), q.z - q.nz * Math.min(1.2, c.hw))) deep++;
      runs.push({ Q, br: !!c.br, deep: deep / Q.length }); }
  }
  // a crossing is often cut into several ways on the map: join what continues
  const D = (p, q) => Math.hypot(p.x - q.x, p.z - q.z), same = (p, q) => D(p, q) < 0.6 && p.nx * q.nx + p.nz * q.nz > 0.5;
  for (let i = 0; i < runs.length; i++) for (let j = i + 1; j < runs.length; j++) {
    const A = runs[i].Q, B = runs[j].Q; if (Math.abs(A[0].x - B[0].x) > 150) continue; let q = null;
    if (same(A.at(-1), B[0])) q = [...A, ...B.slice(1)]; else if (same(B.at(-1), A[0])) q = [...B, ...A.slice(1)]; else if (same(A.at(-1), B.at(-1))) q = [...A, ...[...B].reverse().slice(1)]; else if (same(A[0], B[0])) q = [...[...B].reverse(), ...A.slice(1)];
    if (q) { runs[i] = { Q: q, br: runs[i].br || runs[j].br, deep: Math.max(runs[i].deep, runs[j].deep) }; runs.splice(j, 1); j = i; }
  }

  const bag = new Map(), quad = (a, b, c, d, n, hex) => { let g = bag.get(hex); if (!g) bag.set(hex, g = { P: [], N: [] }); for (const p of [a, b, c, a, c, d]) { g.P.push(...p); g.N.push(...n); } };
  const pt = (q, o, y) => [q.x + q.nx * o, y, q.z + q.nz * o], unit = (x, z) => { const l = Math.hypot(x, z) || 1; return [x / l, 0, z / l]; };
  // a beam along Q from o0 to o1 metres outside the edge; top and bottom: heights over the ground there, or `wet` below
  const beam = (Q, o0, o1, top, bot, hex, { faces = 'tfbde' } = {}) => {
    const y = (q, v) => (v === null ? WATER_Y - 0.45 : q.y + v);
    for (let i = 1; i < Q.length; i++) { const a = Q[i - 1], b = Q[i], n = unit(-(b.z - a.z), b.x - a.x), s = n[0] * a.nx + n[2] * a.nz < 0 ? -1 : 1, out = [n[0] * s, 0, n[2] * s], back = [-out[0], 0, -out[2]];
      if (faces.includes('t')) quad(pt(a, o0, y(a, top)), pt(b, o0, y(b, top)), pt(b, o1, y(b, top)), pt(a, o1, y(a, top)), [0, 1, 0], hex);
      if (faces.includes('f')) quad(pt(a, o1, y(a, top)), pt(b, o1, y(b, top)), pt(b, o1, y(b, bot)), pt(a, o1, y(a, bot)), out, hex);
      if (faces.includes('b')) quad(pt(a, o0, y(a, top)), pt(b, o0, y(b, top)), pt(b, o0, y(b, bot)), pt(a, o0, y(a, bot)), back, hex);
      if (faces.includes('d')) quad(pt(a, o0, y(a, bot)), pt(b, o0, y(b, bot)), pt(b, o1, y(b, bot)), pt(a, o1, y(a, bot)), [0, -1, 0], hex); }
    if (faces.includes('e')) for (const [a, b] of [[Q[0], Q[1]], [Q.at(-1), Q.at(-2)]]) quad(pt(a, o0, y(a, top)), pt(a, o1, y(a, top)), pt(a, o1, y(a, bot)), pt(a, o0, y(a, bot)), unit(a.x - b.x, a.z - b.z), hex);
  };
  const lengths = Q => { const l = [0]; for (let i = 1; i < Q.length; i++) l.push(l[i - 1] + D(Q[i - 1], Q[i])); return l; };
  const cut = (Q, l, a, b) => { // the piece of Q from a to b metres along it
    const at = t => { let i = 1; while (i < Q.length - 1 && l[i] < t) i++; const p = Q[i - 1], q = Q[i], k = (t - l[i - 1]) / (l[i] - l[i - 1] || 1), m = (u, v) => u + (v - u) * k; return { x: m(p.x, q.x), y: m(p.y, q.y), z: m(p.z, q.z), nx: m(p.nx, q.nx), nz: m(p.nz, q.nz) }; };
    return [at(a), ...Q.filter((q, i) => l[i] > a + 0.02 && l[i] < b - 0.02), at(b)];
  };
  const stats = { bridges: 0, pipes: 0, quays: 0, rails: 0 };
  function railing(T, o) {
    const tl = lengths(T), TL = tl.at(-1), m = Math.max(1, Math.round(TL / 1.45)); stats.rails++;
    beam(T, o - 0.035, o + 0.035, 1.08, 1.035, RAIL); for (const h of [0.72, 0.38]) beam(T, o - 0.012, o + 0.012, h + 0.012, h - 0.012, RAIL);
    for (let j = 0; j <= m; j++) { const t = Math.max(0.03, Math.min(TL - 0.03, TL * j / m)); beam(cut(T, tl, t - 0.025, t + 0.025), o - 0.025, o + 0.025, 1.04, 0.05, RAIL, { faces: 'fbe' }); }
    if (crowd) for (let i = 1; i < T.length; i++) { const p = T[i - 1], q = T[i]; crowd.solid({ ax: p.x + p.nx * o, az: p.z + p.nz * o, bx: q.x + q.nx * o, bz: q.z + q.nz * o, r: 0.04, h: 1.08, y: Math.min(p.y, q.y) }); }
  }
  for (const { Q: R, br, deep } of runs) {
    let len = lengths(R).at(-1); if (len < 0.5) continue;
    // go on into both banks, unless another way lies there
    const on = (p, q) => { const l = D(p, q) || 1, e = { ...p, x: p.x + (p.x - q.x) / l * INTO, z: p.z + (p.z - q.z) / l * INTO }; return cover.over(e.x + p.nx * 0.2, e.z + p.nz * 0.2) || built(e.x, e.z) ? null : e; };
    const e0 = on(R[0], R[1]), e1 = on(R.at(-1), R.at(-2)), Q = [...(e0 ? [e0] : []), ...R, ...(e1 ? [e1] : [])]; for (const q of Q) q.y = heightAt(q.x, q.z);
    const l = lengths(Q), L = l.at(-1), a = e0 ? INTO : 0, b = L - (e1 ? INTO : 0), mid = cut(Q, l, L / 2 - 0.01, L / 2 + 0.01)[0], tight = cover.over(mid.x + mid.nx * 0.9, mid.z + mid.nz * 0.9) ? 0.5 : 1; // tight: the next way is right beside it
    const quay = !br && (deep < 0.5 || len > PIPE);
    if (!br) {
      const w = 0.3 * tight; beam(Q, -0.03, w + 0.07 * tight, 0.06, -0.08, COPING); beam(Q, -0.03, w, -0.08, null, WALL, { faces: 'fe' });
      for (let i = 1; i < Q.length; i++) { const p = Q[i - 1], q = Q[i], n = unit(p.nx + q.nx, p.nz + q.nz); quad(pt(p, w + 0.004, WATER_Y + 0.09), pt(q, w + 0.004, WATER_Y + 0.09), pt(q, w + 0.004, WATER_Y - 0.4), pt(p, w + 0.004, WATER_Y - 0.4), n, WET); } // dark where the water licks it
      if (quay) { stats.quays++; continue; } stats.pipes++;
      let i = 1; while (i < Q.length - 1 && l[i] < L / 2) i++; const p = Q[i - 1], q = Q[i], room = l[i] - l[i - 1], c = room > 1.2 ? Math.max(l[i - 1] + 0.6, Math.min(l[i] - 0.6, L / 2)) : (l[i] + l[i - 1]) / 2, k = (c - l[i - 1]) / room, ux = (q.x - p.x) / room, uz = (q.z - p.z) / room; // the opening, on the straight piece nearest the middle
      const cx = p.x + (q.x - p.x) * k, cz = p.z + (q.z - p.z) * k, n = unit(p.nx + q.nx, p.nz + q.nz), cy = p.y + (q.y - p.y) * k, rx = Math.min(0.8, room * 0.36, len * 0.3), ry = Math.max(0.18, Math.min(0.55, cy - 0.19 - WATER_Y)), S = 14;
      const arc = (r, h, o) => Array.from({ length: S + 1 }, (_, j) => { const t = Math.PI * j / S; return [cx + ux * Math.cos(t) * r + n[0] * o, WATER_Y + Math.sin(t) * h, cz + uz * Math.cos(t) * r + n[2] * o]; }), I = arc(rx, ry, w + 0.014), O = arc(rx + 0.09, ry + 0.08, w + 0.01), o = [cx + n[0] * (w + 0.014), WATER_Y - 0.02, cz + n[2] * (w + 0.014)];
      for (let j = 0; j < S; j++) { quad(o, I[j], I[j + 1], o, n, HOLE); quad(I[j], O[j], O[j + 1], I[j + 1], n, RIM); }
      continue;
    }
    stats.bridges++; const w = 0.32 * tight;
    beam(Q, -0.03, w, 0.06, -0.27, BEAM); beam(Q, -0.03, w + 0.03, 0.075, 0.02, COPING);
    beam(Q, -0.5, -0.12, -0.2, null, SHADE, { faces: 'f' });
    const foot = (s, t) => beam(cut(Q, l, Math.max(0, s), Math.min(L, t)), -0.4, w - 0.07, -0.2, null, WALL, { faces: 'fe' }); foot(0, a + 0.4); foot(b - 0.4, L); // abutments
    if (len > 9) { const m = Math.ceil(len / 6.5); for (let j = 1; j < m; j++) foot(a + len * j / m - 0.18, a + len * j / m + 0.18); }
    if (tight < 1) continue;
    // the railing: posts on the beam, a flat handrail, two rods; not where another road or path comes in right beside it
    const o = 0.2, from = Math.max(0, a - 0.35), to = Math.min(L, b + 0.35), free = t => { const p = cut(Q, l, t, t + 0.01)[0], x = p.x + p.nx * o, z = p.z + p.nz * o; return !cover.over(x, z) && ![0, 1, 2, 3, 4, 5, 6, 7].some(k => cover.over(x + Math.cos(k * Math.PI / 4) * 0.17, z + Math.sin(k * Math.PI / 4) * 0.17)); };
    const pieces = []; for (let t = from, s = null; ; t = Math.min(to, t + 0.15)) { const ok = free(t); if (ok && s === null) s = t; if (s !== null && (!ok || t >= to)) { pieces.push([s, ok ? t : t - 0.15]); s = null; } if (t >= to) break; }
    const whole = []; for (const p of pieces) { const q = whole.at(-1); if (q && p[0] - q[1] < 0.35) q[1] = p[1]; else whole.push(p); } // a corner that only just touches is no gap
    for (const [s, e] of whole) if (e - s > Math.min(1.6, (to - from) * 0.6)) railing(cut(Q, l, s, e), o);
  }
  for (const [hex, g] of bag) P(tris(g.P, g.N, Array(g.P.length / 3 * 2).fill(0), hex), hex);

  // the walkway to Industrial Design (a low concrete edge) and the causeway to 3mE (a yellow-brick wall with benches)
  for (const p of data.paths) {
    const edge = BRIDGE_EDGE[p.id]; if (!edge) continue;
    const pts = toPts(p.p), hw = p.w / 2 + 0.1;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.3) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux, yaw = Math.atan2(ux, uz);
      // only the stretches with water on at least one side
      const steps = Math.max(1, Math.ceil(L / 1.5));
      for (let k = 0; k < steps; k++) {
        const t0 = k / steps * L, t1 = (k + 1) / steps * L, tm = (t0 + t1) / 2, mx = ax + ux * tm, mz = az + uz * tm;
        const wetSide = sd => ground.water(mx + nx * (hw + 1.2) * sd, mz + nz * (hw + 1.2) * sd);
        if (!wetSide(1) && !wetSide(-1)) continue;
        const len = t1 - t0 + 0.02, at = (g, x, z, c) => P(g.rotateY(yaw).translate(x, 0, z), c);
        for (const sd of [-1, 1]) {
          if (!wetSide(sd)) continue;
          const ex = mx + nx * hw * sd, ez = mz + nz * hw * sd;
          if (edge === 'parapet') { // yellow-brick wall from the water up to 0.75 m, a pale stone coping on top
            at(new THREE.BoxGeometry(0.45, 0.75 - WATER_Y, len).translate(0, (0.75 + WATER_Y) / 2, 0), ex, ez, '#c9b88f');
            at(new THREE.BoxGeometry(0.55, 0.08, len).translate(0, 0.79, 0), ex, ez, '#d9d6ce');
            crowd?.solid({ ax: ex - ux * len / 2, az: ez - uz * len / 2, bx: ex + ux * len / 2, bz: ez + uz * len / 2, r: 0.22, h: 0.95, edge: true });
          } else { // a low concrete edge, the fascia below it
            at(new THREE.BoxGeometry(0.3, 0.16 - WATER_Y, len).translate(0, (0.16 + WATER_Y) / 2, 0), ex, ez, '#b4b1aa');
          }
        }
        if (edge === 'parapet' && k % 5 === 2) for (const sd of [-1, 1]) if (wetSide(sd)) { // benches along the walls, facing in
          const bx = mx + nx * (hw - 0.9) * sd, bz = mz + nz * (hw - 0.9) * sd;
          at(new THREE.BoxGeometry(0.5, 0.08, 1.9).translate(0, 0.45, 0), bx, bz, '#8a6a4a'); crowd?.solid({ ax: bx - ux * 0.75, az: bz - uz * 0.75, bx: bx + ux * 0.75, bz: bz + uz * 0.75, r: 0.22, h: 0.5, edge: true });
          for (const e of [-0.7, 0.7]) at(new THREE.BoxGeometry(0.4, 0.42, 0.12).translate(0, 0.21, e), bx, bz, '#9a978f');
        }
        P(new THREE.BoxGeometry(hw * 2, 0.25, len).translate(0, WATER_Y + 0.35, 0).rotateY(yaw).translate(mx, 0, mz), '#8f8a80'); // deck underside
      }
    }
    const end = TERRACES[p.id];
    if (end) { // five broad concrete steps down to the water on both sides of the bridge's landing
      const [ex, ez] = end === 'a' ? pts[0] : pts[pts.length - 1], [ox, oz] = end === 'a' ? pts[1] : pts[pts.length - 2];
      const L = Math.hypot(ox - ex, oz - ez), ux = (ox - ex) / L, uz = (oz - ez) / L, nx = -uz, nz = ux, yaw = Math.atan2(ux, uz);
      for (const sd of [-1, 1]) for (let k = 0, side = hw + 0.2 + 8, c0 = (() => { // the steps start at the water's edge
        for (let t = 0; t < 25; t += 0.5) if (ground.water(ex + ux * t + nx * side * sd, ez + uz * t + nz * side * sd)) return t - 0.6;
        return 1; })(); k < 5; k++) {
        const top = -k * 0.11, c = c0 + 0.4 + k * 0.8;
        P(new THREE.BoxGeometry(16, top - WATER_Y + 0.3, 0.8).translate(0, (top + WATER_Y - 0.3) / 2, 0).rotateY(yaw).translate(ex + ux * c + nx * side * sd, 0, ez + uz * c + nz * side * sd), k % 2 ? '#b7b3ab' : '#c2beb6');
      }
    }
  }
  const group = new THREE.Group();
  if (parts.length) group.add(new THREE.Mesh(mergeGeometries(parts), solidMaterial({ glow: false })));
  return { group, stats, runs };
}
