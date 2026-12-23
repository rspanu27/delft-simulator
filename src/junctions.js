// junctions.js: what happens where roads, cycle paths and footpaths meet. The map gives lines and widths; drawn as bare
// strips they end in notches, cut each other's kerbs and markings off, and leave sharp corners. Here every place where
// ways meet is found (they often stop just short of each other), and from its arms follow:
//   corners   the rounded corner between two neighbouring arms: { k, u1, u2, C, t, R, c, w } (also asked by pathIndex, so
//             nothing stands on them, and painted into the masks, so no grass grows there)
//   discs     a round joint where strips of one kind meet at an angle
//   tapers    from a wide road to its narrower continuation
//   off       per way, the stretches where its centre line or an edge line stops: { s0, s1, bits } (1 centre, 2 left, 4 right)
//   over      per way, the stretches where a cycle path or a footpath is laid over a road's kerb or the whole side street
//   blocks    the white squares along a cycle crossing
//   flip      per way, which side of a footpath the dark border tiles run on, so that they stay on one side
import { toPts, inside, Grid, pathIndex } from './geom.js';

const CLASS = { road: 'road', cycle: 'cycle', path: 'path' }, RANK = { service: 0, living_street: 1, residential: 1, unclassified: 1, busway: 2, tertiary: 2, secondary: 3, trunk: 4, motorway: 5 };
export const rankOf = p => (p.k === 'road' ? RANK[p.c] ?? 0 : -1);
const boxOf = r => { let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity; for (const [x, z] of r) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); } return [x0, z0, x1, z1]; };

// a way as a polyline that can be asked for the point s metres along it
export function polyline(p) {
  const q = toPts(p).filter((c, i, a) => i === 0 || Math.hypot(c[0] - a[i - 1][0], c[1] - a[i - 1][1]) > 0.05), d = [0]; for (let i = 1; i < q.length; i++) d.push(d[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]));
  const at = s => { let i = 1; while (i < q.length - 1 && d[i] < s) i++; const t = (s - d[i - 1]) / (d[i] - d[i - 1] || 1); return [q[i - 1][0] + (q[i][0] - q[i - 1][0]) * t, q[i - 1][1] + (q[i][1] - q[i - 1][1]) * t]; };
  return { q, d, L: d.at(-1), at };
}

// one edge of an arm, from its place outward: side 1 is to the right of the way out, -1 to the left
function edgeOf(a, side) {
  const { w, s, g } = a, S = [s]; if (g > 0) { for (const d of w.d) if (d > s + 0.05 && d < s + 26) S.push(d); S.push(Math.min(w.L, s + 26)); } else { for (const d of [...w.d].reverse()) if (d < s - 0.05 && d > s - 26) S.push(d); S.push(Math.max(0, s - 26)); }
  const P = S.map(w.at).filter((c, i, l) => !i || Math.hypot(c[0] - l[i - 1][0], c[1] - l[i - 1][1]) > 0.04), N = P.slice(1).map((c, i) => { const x = c[0] - P[i][0], z = c[1] - P[i][1], l = Math.hypot(x, z) || 1; return [z / l, -x / l]; }); if (!N.length) return [];
  return P.map((c, i) => { const n = N[Math.max(0, i - 1)], m = N[Math.min(N.length - 1, i)], x = n[0] + m[0], z = n[1] + m[1], l = Math.hypot(x, z) || 1, k = side * w.h / Math.max(0.35, (x * m[0] + z * m[1]) / l) / l; return [c[0] + x * k, c[1] + z * k]; });
}
function cross(A, B) { // where they cross last, the ways they go on, and how far those are straight
  let best = null; for (let i = 1; i < A.length; i++) for (let j = 1; j < B.length; j++) { const a = A[i - 1], b = A[i], c = B[j - 1], d = B[j], x = b[0] - a[0], z = b[1] - a[1], ex = d[0] - c[0], ez = d[1] - c[1], den = x * ez - z * ex; if (Math.abs(den) < 1e-7) continue; const t = ((c[0] - a[0]) * ez - (c[1] - a[1]) * ex) / den, u = ((c[0] - a[0]) * z - (c[1] - a[1]) * x) / den; if (t < 0 || t > 1 || u < 0 || u > 1) continue; if (!best || i + t > best.k) best = { k: i + t, i, j, at: [a[0] + x * t, a[1] + z * t] }; }
  if (!best) return null; const run = (P, i) => { const [x, z] = best.at, m = i < P.length - 1 && Math.hypot(P[i][0] - x, P[i][1] - z) < 0.6 ? i + 1 : i, l = Math.hypot(P[m][0] - x, P[m][1] - z) || 1, u = [(P[m][0] - x) / l, (P[m][1] - z) / l]; let far = l; for (let k = m + 1; k < P.length; k++) { const o = (P[k][0] - x) * u[1] - (P[k][1] - z) * u[0]; if (Math.abs(o) > 0.12) break; far = (P[k][0] - x) * u[0] + (P[k][1] - z) * u[1]; } return [u, far]; };
  const [u1, far1] = run(A, best.i), [u2, far2] = run(B, best.j); return { at: best.at, u1, u2, far1, far2 };
}

export function findJunctions(data, box = null) { // box: only places inside [x0, z0, x1, z1]
  const ways = data.paths.filter(p => CLASS[p.k] || p.k === 'steps').map((p, i) => ({ i, p, id: p.id, k: p.k, cls: p.col === 'brick' ? 'brick' : CLASS[p.k] || 'steps', h: p.w / 2, rank: rankOf(p), ...polyline(p.p) })).filter(w => w.q.length > 1);
  const segs = new Grid(12), B = new Grid(16), W = new Grid(24);
  for (const w of ways) for (let i = 1; i < w.q.length; i++) { const [a, b] = [w.q[i - 1], w.q[i]]; segs.add({ w, i, a, b }, Math.min(a[0], b[0]) - 1, Math.min(a[1], b[1]) - 1, Math.max(a[0], b[0]) + 1, Math.max(a[1], b[1]) + 1); }
  for (const b of data.buildings) { const r = b.rings.map(toPts); B.add(r, ...boxOf(r[0])); } for (const a of data.areas) if (a.k === 'water') { const r = a.rings.map(toPts); W.add(r, ...boxOf(r[0])); }
  const built = (x, z) => B.at(x, z).some(r => inside(r, x, z)) || W.at(x, z).some(r => inside(r, x, z));

  // ---- the places: ends of ways on or near another way, and crossings
  const nodes = [], N = new Grid(6), node = (x, z) => { if (box && (x < box[0] || z < box[1] || x > box[2] || z > box[3])) return null; for (const n of N.at(x, z)) if (Math.hypot(n.x - x, n.z - z) < 0.9) return n; const n = { x, z }; nodes.push(n); N.add(n, x - 1, z - 1, x + 1, z + 1); return n; };
  const drop = (x, z, s) => { const dx = s.b[0] - s.a[0], dz = s.b[1] - s.a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - s.a[0]) * dx + (z - s.a[1]) * dz) / L2)); return [Math.hypot(s.a[0] + dx * t - x, s.a[1] + dz * t - z), t]; };
  for (const w of ways) for (const [x, z] of [w.q[0], w.q.at(-1)]) if (segs.at(x, z).some(s => s.w !== w && drop(x, z, s)[0] < 0.7)) node(x, z);
  for (const w of ways) for (let i = 1; i < w.q.length; i++) {
    const [a, b] = [w.q[i - 1], w.q[i]], dx = b[0] - a[0], dz = b[1] - a[1], seen = new Set(), n = Math.max(1, Math.ceil(Math.hypot(dx, dz) / 6));
    for (let k = 0; k <= n; k++) for (const s of segs.at(a[0] + dx * k / n, a[1] + dz * k / n)) {
      if (s.w.i <= w.i || seen.has(s) || !!s.w.p.br !== !!w.p.br) continue; seen.add(s); const ex = s.b[0] - s.a[0], ez = s.b[1] - s.a[1], den = dx * ez - dz * ex; if (Math.abs(den) < 1e-6) continue;
      const t = ((s.a[0] - a[0]) * ez - (s.a[1] - a[1]) * ex) / den, u = ((s.a[0] - a[0]) * dz - (s.a[1] - a[1]) * dx) / den; if (t >= -0.01 && t <= 1.01 && u >= -0.01 && u <= 1.01) node(a[0] + dx * t, a[1] + dz * t);
    } }

  // ---- the arms of each place
  const out = { corners: [], discs: [], tapers: [], quads: [], off: new Map(), over: new Map(), blocks: [], flip: new Map(), joined: new Set(), nodes: nodes.length, places: nodes }, put = (m, w, v) => { if (!m.has(w.p)) m.set(w.p, []); m.get(w.p).push(v); }, mates = new Map();
  for (const n of nodes) {
    const by = new Map(); for (const s of segs.at(n.x, n.z)) { const [d, t] = drop(n.x, n.z, s); if (d < 0.75 && (!by.has(s.w) || d < by.get(s.w)[0])) by.set(s.w, [d, s.w.d[s.i - 1] + t * (s.w.d[s.i] - s.w.d[s.i - 1])]); }
    const arms = []; for (const [w, [, s]] of by) for (const g of [1, -1]) { const room = g > 0 ? w.L - s : s; if (room < 0.8) { out.joined.add(`${w.i}:${g > 0 ? 1 : 0}`); continue; }
      const f = Math.min(room, 3), e = w.at(s + g * f), l = Math.hypot(e[0] - n.x, e[1] - n.z) || 1, u = [(e[0] - n.x) / l, (e[1] - n.z) / l]; let far = f; while (far < Math.min(room, 14)) { const c = w.at(s + g * Math.min(room, far + 1)), o = Math.abs((c[0] - n.x) * u[1] - (c[1] - n.z) * u[0]); if (o > 0.3) break; far += 1; }
      arms.push({ w, s, g, u, h: w.h, far: Math.min(far, room), a: Math.atan2(u[1], u[0]) }); }
    if (new Set(arms.map(a => a.w)).size < 2) continue;
    // which arm is the way's own continuation: the straightest of its kind
    const pairs = []; for (let i = 0; i < arms.length; i++) for (let j = i + 1; j < arms.length; j++) if (arms[i].w.cls === arms[j].w.cls) { const c = arms[i].u[0] * arms[j].u[0] + arms[i].u[1] * arms[j].u[1]; if (arms[i].w === arms[j].w) pairs.push([-2, i, j]); else if (c < -0.8) pairs.push([c, i, j]); }
    for (const [, i, j] of pairs.sort((p, q) => p[0] - q[0])) if (!arms[i].mate && !arms[j].mate) { arms[i].mate = arms[j]; arms[j].mate = arms[i]; if (arms[i].w !== arms[j].w) for (const [a, b] of [[arms[i], arms[j]], [arms[j], arms[i]]]) { if (!mates.has(a.w)) mates.set(a.w, []); mates.get(a.w).push([b.w, a.g === b.g ? -1 : 1]); } }

    // rounded corners, joints and tapers, for each kind of surface
    for (const cls of ['road', 'cycle', 'path']) {
      const A = arms.filter(a => a.w.cls === cls).sort((p, q) => p.a - q.a); if (A.length < 2) continue;
      { // a round joint, unless a way runs straight on here; and a taper where its width changes
        const M = A.filter(a => a.mate && a.a < a.mate.a), run = M.sort((p, q) => q.h + q.mate.h - p.h - p.mate.h)[0], [a, b] = run ? [run, run.mate] : [...A].sort((p, q) => q.h - p.h), [x, z] = a.w.at(a.s);
        if (!run || a.u[0] * b.u[0] + a.u[1] * b.u[1] > -0.995) out.discs.push({ k: cls, x, z, r: Math.min(a.h, b.h) });
        for (const m of M) if (Math.abs(m.h - m.mate.h) > 0.15) { const [w, s] = m.h > m.mate.h ? [m, m.mate] : [m.mate, m]; out.tapers.push({ k: cls, x: n.x, z: n.z, u: s.u, h0: w.h, h1: s.h, l: Math.min(s.far, 3 + 5 * (w.h - s.h)) }); }
      }
      if (A.length > 2) { const W = A.reduce((m, a) => (a.h > m.h ? a : m)), O = A.filter(a => a !== W && a.u[0] * W.u[0] + a.u[1] * W.u[1] < -0.8 && a.h < W.h - 0.3); // a wide road that divides in two
        if (O.length > 1) for (const sd of [-1, 1]) { const nor = [W.u[1] * sd, -W.u[0] * sd], o = O.reduce((m, a) => (a.u[0] * nor[0] + a.u[1] * nor[1] > m.u[0] * nor[0] + m.u[1] * nor[1] ? a : m)), l = Math.min(o.far, 12), on = [o.u[1], -o.u[0]], f = on[0] * nor[0] + on[1] * nor[1] > 0 ? 1 : -1; out.quads.push({ k: cls, x: n.x, z: n.z, nor, h0: W.h, u: o.u, on: [on[0] * f, on[1] * f], h1: o.h, l }); } }
      for (let i = 0; i < A.length; i++) {
        const p = A[i], q = A[(i + 1) % A.length]; let gap = q.a - p.a; if (gap <= 0) gap += Math.PI * 2; if (gap > 3.05) continue;
        // the corner is where the edges of the two strips cross, wherever that is along them; a strip may bend on the way there
        const e1 = p.L ||= edgeOf(p, -1), e2 = q.R ||= edgeOf(q, 1), X = cross(e1, e2); if (!X) continue; const C = X.at, u1 = X.u1, u2 = X.u2, th = Math.acos(Math.max(-1, Math.min(1, u1[0] * u2[0] + u1[1] * u2[1]))); if (th < 0.22 || th > 2.95 || u1[0] * u2[1] - u1[1] * u2[0] < 0) continue; const half = Math.tan(th / 2);
        let R = cls === 'road' ? (p.w.rank && q.w.rank ? 6 : 3.6) : cls === 'cycle' ? 2.2 : 1.5; R = Math.min(R, (Math.min(X.far1, X.far2, cls === 'road' ? 11 : 4) - 0.05) * half);
        for (let k = 0; k < 3 && R >= 0.35; k++) { const t = R / half, bx = u1[0] + u2[0], bz = u1[1] + u2[1], bl = Math.hypot(bx, bz) || 1, m = R / Math.sin(th / 2), c = [C[0] + bx / bl * m, C[1] + bz / bl * m], mid = [c[0] - bx / bl * R, c[1] - bz / bl * R];
          if ([mid, [C[0] + u1[0] * t, C[1] + u1[1] * t], [C[0] + u2[0] * t, C[1] + u2[1] * t]].some(e => built(...e))) { R *= 0.5; continue; }
          out.corners.push({ k: cls, u1, u2, C, t, R, c, th, w: Math.max(p.h, q.h) * 2, c1: p.w.p.c }); p.t2 = Math.max(p.t2 || 0, t); q.t1 = Math.max(q.t1 || 0, t); break; }
      }
    }
    // where markings stop, and what is laid over what
    for (const a of arms) { if (a.g < 0 && arms.some(b => b.w === a.w && b.g > 0)) continue; // once per way
      const w = a.w, dir = [a.u[0] * a.g, a.u[1] * a.g], nor = [-dir[1], dir[0]], mate = arms.find(b => b.w === w).mate, both = !!mate && (mate.w === w || w.i < mate.w.i), own = arms.filter(b => b.w === w);
      for (const b of arms) {
        if (b.w === w || own.some(o => o.mate === b)) continue; const c = b.u[0] * dir[0] + b.u[1] * dir[1], sn = b.u[0] * nor[0] + b.u[1] * nor[1], side = sn > 0 ? 4 : 2, S = Math.max(Math.abs(sn), 0.35), t = Math.max(b.t1 || 0, b.t2 || 0), mid = w.h * c / S, wide = b.h / S;
        if (w.cls === 'path' && !mate && b.w.cls === 'path') put(out.off, w, { s0: a.s - b.h * 1.05, s1: a.s + b.h * 1.05, bits: 6 });
        const same = b.w.cls === w.cls, hides = w.cls === 'road' ? same : w.cls === 'path' ? b.w.cls !== 'steps' && b.w.cls !== 'brick' : same || b.w.cls === 'road';
        if (hides) put(out.off, w, { s0: a.s + mid - wide - t * 0.8, s1: a.s + mid + wide + t * 0.8, bits: side });
        if (hides && (w.cls !== 'road' || b.w.rank >= w.rank)) put(out.off, w, { s0: a.s - wide - (w.cls === 'road' ? Math.min(t, 4) : 0), s1: a.s + wide + (w.cls === 'road' ? Math.min(t, 4) : 0), bits: 1 });
        // a cycle path or footpath over the kerb of a road; over the whole of a side street
        if ((w.cls === 'cycle' || w.cls === 'path') && b.w.cls === 'road' && !w.p.br && !b.w.p.br && Math.abs(sn) > 0.55 && !own.some(o => o.over === b.w) && (w.cls === 'cycle' || arms.filter(o => o.w.cls === 'road').length < 3)) {
          for (const o of own) o.over = b.w; const ct = w.h * Math.abs(c) / S, whole = w.cls === 'cycle' && !!mate; const rim = whole ? 99 : w.cls === 'cycle' ? 0.3 : 0.2;
          for (const o of own) { const s = o.s + o.g * (wide + ct + 0.05), e = whole ? o.s : o.s + o.g * Math.max(0, wide - ct - rim); if (o.far > wide * 0.6 || o.w.L > wide) put(out.over, w, { s0: Math.min(s, e), s1: Math.max(s, e), g: o.g, whole }); }
          if (w.cls === 'cycle' && both && b.w.rank > 0) for (const v of [-1, 1]) { const e = v * (w.h + 0.32), sl = e * c / (sn || 1) , z = b.h / S - 0.45; for (let q = -z + 0.25; q <= z - 0.2; q += 1) out.blocks.push([n.x + dir[0] * (sl + q) + nor[0] * e, n.z + dir[1] * (sl + q) + nor[1] * e, dir]); }
        }
      } }
  }
  // a crossing goes on as long as asphalt covers the cycle path (roads side by side, wide junctions); a bit of rim that would
  // lie in the middle of a road is dropped
  const R = pathIndex(ways.filter(w => w.cls === 'road' && !w.p.br).map(w => w.p), out.corners.filter(c => c.k === 'road')), under = (w, s) => !!R.on(...w.at(s), -0.3), whose = new Map(ways.map(w => [w.p, w]));
  for (const [p, L] of [...out.over]) { const w = whose.get(p); for (const o of L) {
    if (!o.whole) { if (under(w, Math.max(0, Math.min(w.L, o.g > 0 ? o.s1 + 0.5 : o.s0 - 0.5)))) o.drop = true; continue; }
    for (const g of [1, -1]) { let v = w, s = g > 0 ? o.s1 : o.s0, dir = g, left = 16; const from = s; if (s < 0.05 || s > w.L - 0.05) continue; while (left > 0 && under(v, s)) { s += dir * 0.4; left -= 0.4; if (s <= 0 || s >= v.L) break; } if (left > 0 && s !== from) { if (g > 0) o.s1 = s; else o.s0 = s; } } }
    out.over.set(p, L.filter(o => !o.drop)); }
  // dark border tiles: carried on along one side from way to way
  for (const w of ways) { if (out.flip.has(w.p)) continue; out.flip.set(w.p, 1); const todo = [w]; while (todo.length) { const v = todo.pop(); for (const [m, g] of mates.get(v) || []) if (!out.flip.has(m.p)) { out.flip.set(m.p, out.flip.get(v.p) * g); todo.push(m); } } }
  const here = ([x, z]) => !box || (x > box[0] && z > box[1] && x < box[2] && z < box[3]);
  out.ends = new Map(ways.map(w => [w.p, [!out.joined.has(`${w.i}:0`) && here(w.q[0]), !out.joined.has(`${w.i}:1`) && here(w.q.at(-1))]])); // free ends: nothing goes on there
  return out;
}

// the outline of a rounded corner, as a fan from its tip; `d` metres inside its edge
export function cornerFan(c, d = 0) {
  const R = c.R + d, bx = c.u1[0] + c.u2[0], bz = c.u1[1] + c.u2[1], l = Math.hypot(bx, bz) || 1, k = d / Math.sin(c.th / 2), tip = [c.C[0] - bx / l * k, c.C[1] - bz / l * k], t = R / Math.tan(c.th / 2), pts = [], n = Math.max(3, Math.ceil((Math.PI - c.th) * R / 0.7));
  const P = [tip[0] + c.u1[0] * t - c.c[0], tip[1] + c.u1[1] * t - c.c[1]], Q = [tip[0] + c.u2[0] * t - c.c[0], tip[1] + c.u2[1] * t - c.c[1]], a0 = Math.atan2(P[1], P[0]); let da = Math.atan2(Q[1], Q[0]) - a0; if (da > Math.PI) da -= Math.PI * 2; if (da < -Math.PI) da += Math.PI * 2;
  for (let i = 0; i <= n; i++) pts.push([c.c[0] + Math.cos(a0 + da * i / n) * R, c.c[1] + Math.sin(a0 + da * i / n) * R]); return [tip, ...pts];
}
