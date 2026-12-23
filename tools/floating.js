// tools/floating.js: pieces that hang in the air. Every landmark is cut into its connected pieces, the pieces are filled into
// small cells, and pieces that share a cell or lie in neighbouring cells hold each other. What is not held, step by step,
// by something that reaches the ground is listed.
//   const F = await import('/tools/floating.js'); F.look('aula'); F.look(null, { k: 0, n: 3 })   one landmark, or a third of all
export function look(only = null, { k = 0, n = 1, c = 0.12, min = 0.3 } = {}) {
  const T = window.toolkit, V = T.camera.position.constructor, out = {}, t0 = performance.now(), a = new V(), b = new V(), d = new V(); T.scene.updateMatrixWorld(true);
  const groups = new Map(); for (const g of T.landmarks.group.children) { const key = g.name.replace('landmark:', ''); if (!groups.has(key)) groups.set(key, []); groups.get(key).push(g); }
  [...groups.keys()].forEach((key, gi) => { if (only ? key !== only : gi % n !== k) return;
    const par = [], at = new Map(), find = i => { while (par[i] !== i) i = par[i] = par[par[i]]; return i; }, id = (x, y, z) => { const s = `${Math.round(x * 100)},${Math.round(y * 100)},${Math.round(z * 100)}`; let i = at.get(s); if (i === undefined) { at.set(s, i = par.length); par.push(i); } return i; }, tris = [];
    for (const g of groups.get(key)) g.traverse(o => { if (!o.isMesh || o.isInstancedMesh) return; const p = o.geometry.attributes.position, I = o.geometry.index, N = I ? I.count : p.count, m = o.matrixWorld; for (let i = 0; i < N; i += 3) { const q = [0, 1, 2].map(j => new V().fromBufferAttribute(p, I ? I.getX(i + j) : i + j).applyMatrix4(m)), v = q.map(e => id(e.x, e.y, e.z)); par[find(v[1])] = find(v[0]); par[find(v[2])] = find(v[0]); tris.push([q, v[0]]); } });
    const comp = new Map(), cells = new Map();
    for (const [q, v] of tris) { const r = find(v); let e = comp.get(r); if (!e) comp.set(r, e = { r, lo: 1e9, hi: -1e9, box: [1e9, 1e9, -1e9, -1e9], tris: 0, held: false, mates: new Set() }); e.tris++;
      for (const w of q) { const y = w.y - T.heightAt(w.x, w.z); e.lo = Math.min(e.lo, y); e.hi = Math.max(e.hi, y); e.box = [Math.min(e.box[0], w.x), Math.min(e.box[1], w.z), Math.max(e.box[2], w.x), Math.max(e.box[3], w.z)]; }
      a.subVectors(q[1], q[0]); b.subVectors(q[2], q[0]); const m = Math.max(1, Math.ceil(Math.max(a.length(), b.length(), d.subVectors(q[2], q[1]).length()) / c)); if (m > 900) continue;
      for (let i = 0; i <= m; i++) for (let j = 0; j <= m - i; j++) { const x = Math.floor((q[0].x + a.x * i / m + b.x * j / m) / c), y = Math.floor((q[0].y + a.y * i / m + b.y * j / m) / c), z = Math.floor((q[0].z + a.z * i / m + b.z * j / m) / c), s = ((x + 20000) * 40000 + (z + 20000)) * 1000 + y + 20; let l = cells.get(s); if (l === undefined) cells.set(s, r); else if (l !== r) { if (typeof l === 'number') cells.set(s, l = new Set([l])); l.add(r); } } }
    const each = (l, f) => { if (typeof l === 'number') f(l); else l?.forEach(f); };
    for (const [s, l] of cells) for (const [dx, dy, dz] of [[0, 0, 0], [1, 0, 0], [0, 1, 0], [0, 0, 1], [1, 1, 0], [0, 1, 1], [1, 0, 1], [1, -1, 0], [0, -1, 1], [1, 0, -1]]) { const o = cells.get(s + (dx * 40000 + dz) * 1000 + dy); if (o === undefined || (o === l && typeof l === 'number')) continue; each(l, i => each(o, j => { if (i !== j) { comp.get(i).mates.add(j); comp.get(j).mates.add(i); } })); }
    const todo = [...comp.values()].filter(e => e.lo < 0.35); todo.forEach(e => { e.held = true; }); while (todo.length) for (const j of todo.pop().mates) { const e = comp.get(j); if (!e.held) { e.held = true; todo.push(e); } }
    // the pieces that hang together make one group
    const seen = new Set(), L = []; for (const e of comp.values()) { if (e.held || seen.has(e.r)) continue; const g = { n: 0, lo: 1e9, hi: -1e9, box: [1e9, 1e9, -1e9, -1e9] }, q = [e]; seen.add(e.r); while (q.length) { const f = q.pop(); g.n++; g.lo = Math.min(g.lo, f.lo); g.hi = Math.max(g.hi, f.hi); g.box = [Math.min(g.box[0], f.box[0]), Math.min(g.box[1], f.box[1]), Math.max(g.box[2], f.box[2]), Math.max(g.box[3], f.box[3])]; for (const j of f.mates) if (!seen.has(j)) { seen.add(j); q.push(comp.get(j)); } } const size = Math.max(g.box[2] - g.box[0], g.box[3] - g.box[1], g.hi - g.lo); if (size >= min) L.push({ at: [(g.box[0] + g.box[2]) / 2, (g.lo + g.hi) / 2, (g.box[1] + g.box[3]) / 2].map(v => +v.toFixed(1)), size: +size.toFixed(1), y: [+g.lo.toFixed(2), +g.hi.toFixed(2)], pieces: g.n }); }
    out[key] = L.sort((x, y) => y.size - x.size); });
  return { ms: Math.round(performance.now() - t0), out };
}
