// bag.js: a quick way to build one big mesh out of thousands of small parts (chairs, seats, slats). kit.js makes a
// geometry for every part and joins them at the end; here the corners go straight into one growing list.
// Points are [u, y, v] in a building's own measures; geometry(frame, y0) turns them into world coordinates. Every corner
// carries a kind and a number (uv) that the material of the building reads.
import * as THREE from 'three';
import { tone } from '../look.js';
import { Floats } from '../geom.js';

const shades = new Map(), shade = hex => { let c = shades.get(hex); if (!c) { const t = tone(hex); shades.set(hex, c = [t.r, t.g, t.b]); } return c; };
const V2 = p => new THREE.Vector2(p[0], p[1]);
const area = r => { let a = 0; for (let i = 0; i < r.length; i++) { const p = r[i], q = r[(i + 1) % r.length]; a += p[0] * q[1] - q[0] * p[1]; } return a / 2; };

export class Bag {
  constructor() { this.P = new Floats(30000); this.N = new Floats(30000); this.C = new Floats(30000); this.K = new Floats(20000); }
  tri(a, b, c, n, hex, k = 0, w = 0) { // turned so that its front looks along n
    const x1 = b[0] - a[0], y1 = b[1] - a[1], z1 = b[2] - a[2], x2 = c[0] - a[0], y2 = c[1] - a[1], z2 = c[2] - a[2];
    if ((y1 * z2 - z1 * y2) * n[0] + (z1 * x2 - x1 * z2) * n[1] + (x1 * y2 - y1 * x2) * n[2] < 0) { const t = b; b = c; c = t; }
    const s = shade(hex); for (const p of [a, b, c]) { this.P.add3(p[0], p[1], p[2]); this.N.add3(n[0], n[1], n[2]); this.C.add3(s[0], s[1], s[2]); this.K.add2(k, w); }
  }
  quad(a, b, c, d, n, hex, k = 0, w = 0) { this.tri(a, b, c, n, hex, k, w); this.tri(a, c, d, n, hex, k, w); }
  // a box round its middle; a: the way its length du points, in the plan
  box(u, y, v, du, h, dv, hex, k = 0, w = 0, a = 0) {
    const c = Math.cos(a), s = Math.sin(a), X = [c * du / 2, s * du / 2], Z = [-s * dv / 2, c * dv / 2], lo = y - h / 2, hi = y + h / 2;
    const at = (i, j, q) => [u + X[0] * i + Z[0] * j, q, v + X[1] * i + Z[1] * j], A = at(-1, -1, lo), B = at(1, -1, lo), D = at(1, 1, lo), E = at(-1, 1, lo), F = at(-1, -1, hi), G = at(1, -1, hi), H = at(1, 1, hi), I = at(-1, 1, hi);
    this.quad(A, B, G, F, [s, 0, -c], hex, k, w); this.quad(E, D, H, I, [-s, 0, c], hex, k, w); this.quad(B, D, H, G, [c, 0, s], hex, k, w); this.quad(A, E, I, F, [-c, 0, -s], hex, k, w); this.quad(F, G, H, I, [0, 1, 0], hex, k, w); this.quad(A, B, D, E, [0, -1, 0], hex, k, w);
  }
  // a straight bar from A to B; w: its width along `side`, d: its depth across it
  bar(A, B, w, d, hex, side = [0, 1, 0], k = 0, q = 0) {
    const y = new THREE.Vector3(B[0] - A[0], B[1] - A[1], B[2] - A[2]).normalize(), x = new THREE.Vector3(...side), z = new THREE.Vector3().crossVectors(x, y).normalize(); x.crossVectors(y, z).normalize();
    const at = (p, i, j) => [p[0] + x.x * w / 2 * i + z.x * d / 2 * j, p[1] + x.y * w / 2 * i + z.y * d / 2 * j, p[2] + x.z * w / 2 * i + z.z * d / 2 * j], f = (i0, j0, i1, j1, n) => this.quad(at(A, i0, j0), at(A, i1, j1), at(B, i1, j1), at(B, i0, j0), n, hex, k, q);
    const X = [x.x, x.y, x.z], Z = [z.x, z.y, z.z], neg = p => p.map(t => -t); f(1, -1, 1, 1, X); f(-1, -1, -1, 1, neg(X)); f(-1, 1, 1, 1, Z); f(-1, -1, 1, -1, neg(Z));
    for (const [p, n] of [[A, neg([y.x, y.y, y.z])], [B, [y.x, y.y, y.z]]]) this.quad(at(p, -1, -1), at(p, 1, -1), at(p, 1, 1), at(p, -1, 1), n, hex, k, q);
  }
  // a wall between two spots of the plan, t thick
  wall(a, b, lo, hi, t, hex, k = 0, w = 0) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); if (L > 1e-3) this.box((a[0] + b[0]) / 2, (lo + hi) / 2, (a[1] + b[1]) / 2, L, hi - lo, t, hex, k, w, Math.atan2(b[1] - a[1], b[0] - a[0])); }
  // one side of a wall: a flat face from a to b that looks to the left of that direction (flip: to the right). lo and hi may differ at the ends
  face(a, b, lo, hi, hex, k = 0, w = 0, flip = false) { const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, s = flip ? -1 : 1, n = [-(b[1] - a[1]) / L * s, 0, (b[0] - a[0]) / L * s], [l0, l1] = [lo].flat().length > 1 ? lo : [lo, lo], [h0, h1] = [hi].flat().length > 1 ? hi : [hi, hi]; this.quad([a[0], l0, a[1]], [b[0], l1, b[1]], [b[0], h1, b[1]], [a[0], h0, a[1]], n, hex, k, w); }
  // a flat floor or ceiling over an outline with holes
  flat(ring, y, up, hex, k = 0, w = 0, holes = []) { const o = area(ring) > 0 ? ring : [...ring].reverse(), hs = holes.map(h => (area(h) > 0 ? [...h].reverse() : h)), all = [o, ...hs].flat(), n = [0, up ? 1 : -1, 0]; for (const f of THREE.ShapeUtils.triangulateShape(o.map(V2), hs.map(h => h.map(V2)))) { const [a, b, c] = f.map(i => [all[i][0], y, all[i][1]]); this.tri(a, b, c, n, hex, k, w); } }
  // the outside of a closed block: skin(i) gives the colour and kind of side i, or null to leave it out
  block(ring, lo, hi, skin, top = null) { const r = area(ring) > 0 ? ring : [...ring].reverse(); for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], s = typeof skin === 'function' ? skin(a, b, i) : skin; if (s) this.face(a, b, lo, hi, s[0], s[1] || 0, s[2] || 0, true); } if (top) this.flat(ring, hi, true, top); }
  cyl(u, v, lo, hi, r, hex, n = 10, k = 0, w = 0, r1 = r) { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, b = (i + 1) / n * Math.PI * 2, m = (a + b) / 2, p = (q, t, y) => [u + Math.cos(t) * q, y, v + Math.sin(t) * q]; this.quad(p(r, a, lo), p(r, b, lo), p(r1, b, hi), p(r1, a, hi), [Math.cos(m), 0, Math.sin(m)], hex, k, w); if (r1 > 0) this.tri([u, hi, v], p(r1, a, hi), p(r1, b, hi), [0, 1, 0], hex, k, w); if (r > 0) this.tri([u, lo, v], p(r, a, lo), p(r, b, lo), [0, -1, 0], hex, k, w); } }
  ball(u, y, v, r, hex, k = 0, w = 0) { const n = 7, m = 4, p = (i, j) => { const a = i / n * Math.PI * 2, b = (j / m - 0.5) * Math.PI; return [Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b)]; }; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const q = [p(i, j), p(i + 1, j), p(i + 1, j + 1), p(i, j + 1)], c = [0, 1, 2].map(t => q.reduce((s, x) => s + x[t], 0) / 4), at = x => [u + x[0] * r, y + x[1] * r, v + x[2] * r]; this.quad(at(q[0]), at(q[1]), at(q[2]), at(q[3]), c, hex, k, w); } }

  // the finished mesh data in the world. frame: { o: [x, z], u: [x, z], v: [x, z] }. outside: made for the shared material, with the number as its glow
  geometry(f, y0, outside = false) {
    const n = this.P.length / 3, P = this.P.a, N = this.N.a, C = this.C.a, K = this.K.a, p = new Float32Array(n * 3), wide = outside ? 3 : 4, m = outside ? new Float32Array(n * 3) : new Int8Array(n * 4), c = outside ? new Float32Array(n * 3) : new Uint16Array(n * 3), k = outside ? new Float32Array(n * 2) : new Uint8Array(n * 4), g = new Float32Array(outside ? n : 0), qn = outside ? 1 : 127, qc = outside ? 1 : 65535, turn = f.u[0] * f.v[1] - f.u[1] * f.v[0] < 0 ? [0, 2, 1] : [0, 1, 2]; // the plan is a mirror image of the world: turn the triangles round
    for (let i = 0; i < n; i++) {
      const j = i - i % 3 + turn[i % 3], a = j * 3, b = i * 3, w = i * wide, u = P[a], v = P[a + 2]; let nx = f.u[0] * N[a] + f.v[0] * N[a + 2], nz = f.u[1] * N[a] + f.v[1] * N[a + 2]; const L = Math.hypot(nx, N[a + 1], nz) || 1;
      p[b] = f.o[0] + f.u[0] * u + f.v[0] * v; p[b + 1] = y0 + P[a + 1]; p[b + 2] = f.o[1] + f.u[1] * u + f.v[1] * v; m[w] = nx / L * qn; m[w + 1] = N[a + 1] / L * qn; m[w + 2] = nz / L * qn; for (let q = 0; q < 3; q++) c[b + q] = Math.min(1, C[a + q]) * qc;
      if (outside) { k[i * 2] = k[i * 2 + 1] = -9999; g[i] = K[j * 2 + 1]; } else { k[i * 4] = K[j * 2]; k[i * 4 + 1] = K[j * 2 + 1]; }
    }
    const G = new THREE.BufferGeometry(); for (const [name, arr, size, unit] of [['position', p, 3], ['normal', m, wide, !outside], ['color', c, 3, !outside], ['uv', k, outside ? 2 : 4], ...(outside ? [['aGlow', g, 1]] : [])]) G.setAttribute(name, new THREE.BufferAttribute(arr, size, !!unit)); // inside a building: small numbers, a third less memory
    this.P = this.N = this.C = this.K = null; return G; // a bag is emptied once: the building's functions live on and would keep these lists, 20 to 40 MB each
  }
}
