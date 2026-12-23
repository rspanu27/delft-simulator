// south.js: the university south of the Kruithuisweg, around Kluyverweg and the reactor.
// From photos (architects', facade makers' and Wikimedia Commons pages, looked at for reference only):
//   The Fellowship (Kluyverweg 5): three storeys in dark, horizontally ribbed metal with white-framed windows and pale
//     upright panels toward the south; a two-storey entrance cut into the west side, dark inside, with the name in blue
//     letters on a beam; a tall glass restaurant round the south-west corner, blue chairs on the terrace before it.
//   Aircraft hall and SIMONA: ribbed grey sheds, blank toward the path, low annexes, offices with white windows.
//   Applied Sciences South: a pale concrete grid, three storeys deep-set, a dark set-back top, thin stacks.
//   Reactor Institute: the panelled metal dome, a sky-blue box on its flank, low concrete wings, the tall chimney.
//   HollandPTC: a white frame over the water, strips of windows at one end, glass and brown slats at the other.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, offset, frame, placeIn, gridMaterial, clearGlass, mullions, stick } from './kit.js';
import { edgeOf, placer, table, shelf, pendant, planter, lit } from './detail.js';
import { partedParts } from './parted.js';
import { label } from '../label.js';

// one straight wall from a to b, facing the way an outline's wall does, with whole window cells
const wall = (a, b, y0, y1, hex, o = {}) => walls([a, b], y0, y1, hex, { ...o, skip: p => p === b });
const RIB = '#757b82', PALE = '#b3babf', ROOF = '#6d7072';
const boxAt = (S, x, y, z, sx, sy, sz, yaw, hex, glow = 0) => S.push(std(new THREE.BoxGeometry(sx, sy, sz).rotateY(yaw).translate(x, y, z), hex, glow));
const ribbed = o => gridMaterial({ cell: [3.3, 3.5], glass: [0.56, 0.42], frameHex: '#f0f1f0', glassHex: '#52646f', lit: 0.4, deep: 0.1, bars: [2, 1], boards: 0.17, ...o });
const flat = (S, ring, y, trim = '#8d9296') => { S.push(cap([ring], y, ROOF), ...band(ring, y - 0.15, y + 0.45, 0.08, trim)); };

export function fellowship({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [], D = [], V = [], H = 11.2, F = 3.5, solids = [], fel = [];
  // the long west side, from its north end; s runs south along it, t out from it
  const A = [208.3, 888.7], L = 98.14, u = [0.3964, 0.9181], n = [-0.9181, 0.3964], at = (s, t = 0) => [A[0] + u[0] * s + n[0] * t, A[1] + u[1] * s + n[1] * t], yaw = Math.atan2(n[0], n[1]);
  const west = (a, b) => Math.abs((a[0] - A[0]) * n[0] + (a[1] - A[1]) * n[1]) < 0.4 && Math.abs((b[0] - A[0]) * n[0] + (b[1] - A[1]) * n[1]) < 0.4;
  G.push(walls(ring, y0, y0 + H, RIB, { gridY: y0 + 0.15, cell: [3.3, F], margin: 1, blank: 5, skip: west })); flat(S, ring, y0 + H);
  const E0 = 54, E1 = 68, EH = 7.0, DEEP = 4.5, B0 = 78, OUT = 3.2, BH = 8.4;
  const seg = (list, a, b, ya, yb, hex, o = {}) => list.push(wall(at(b), at(a), y0 + ya, y0 + yb, hex, o));
  // north of the entrance: blank ribs below, one row of windows under the roof
  seg(G, 0, E0, 0, F * 2 + 0.15, RIB, { grid: false }); seg(G, 0, E0, F * 2 + 0.15, H, RIB, { gridY: y0 + F * 2 + 0.15, cell: [3.3, F], margin: 2 });
  seg(G, E0, E1, EH, F * 2 + 0.15, RIB, { grid: false }); seg(G, E0, E1, F * 2 + 0.15, H, RIB, { gridY: y0 + F * 2 + 0.15, cell: [3.3, F], margin: 0.3 });
  // pale upright panels from the entrance to the restaurant and on above its glass
  seg(V, E1, B0, 0, H, PALE, { gridY: y0 + 0.15, cell: [3.3, F], margin: 0.2 }); seg(V, B0, L, BH - 1.2, H, PALE, { gridY: y0 + F * 2 + 0.15, cell: [3.3, F], margin: 0.4 }); seg(S, B0, L, 0, BH - 1.2, '#d9dad6', { grid: false });
  // the entrance: two storeys of dark glass at the back, a slim column, the beam with the name
  for (const [a, b] of [[at(E1, -DEEP), at(E0, -DEEP)]]) D.push(wall(a, b, y0, y0 + EH, '#25292d', { gridY: y0 }));
  S.push(wall(at(E0, -DEEP), at(E0), y0, y0 + EH, '#4a4e53', { grid: false }), wall(at(E1), at(E1, -DEEP), y0, y0 + EH, '#4a4e53', { grid: false }));
  S.push(cap([[at(E0), at(E1), at(E1, -DEEP), at(E0, -DEEP)]], y0 + EH, '#33373b', true), cap([[at(E0), at(E1), at(E1, -DEEP), at(E0, -DEEP)]], y0 + 0.03, '#a5a39c'));
  { const [x, z] = at((E0 + E1) / 2, -0.5); boxAt(S, x, y0 + 3.55, z, E1 - E0, 0.42, 0.3, yaw, '#23272a'); for (const s of [58.7, 63.3]) { const [cx, cz] = at(s, -0.5); boxAt(S, cx, y0 + EH / 2, cz, 0.2, EH, 0.2, yaw, '#23272a'); } }
  { const [x, z] = at((E0 + E1) / 2 + 1, -DEEP + 1.1); S.push(std(new THREE.CylinderGeometry(1.35, 1.35, 2.7, 20, 1, true).translate(x, y0 + 1.35, z), '#3d4348'), std(new THREE.CylinderGeometry(1.42, 1.42, 0.25, 20).translate(x, y0 + 2.82, z), '#202427')); }
  const name = label('The Fellowship', 0.95, { color: '#56a9ea', glow: 0.5, weight: 700 }); { const [x, z] = at((E0 + E1) / 2 + 2.2, -0.28); name.position.set(x, y0 + 4.3, z); name.rotation.y = yaw; }
  // the restaurant: a glass box round the corner, standing out from both sides, white frames, lamps inside
  const c = at(L), e = ring.reduce((m, p) => (Math.hypot(p[0] - 260.3, p[1] - 973.1) < Math.hypot(m[0] - 260.3, m[1] - 973.1) ? p : m)), sl = Math.hypot(e[0] - c[0], e[1] - c[1]), w = [(e[0] - c[0]) / sl, (e[1] - c[1]) / sl];
  const so = [u[0], u[1]], SW = 8.5, p1 = at(B0, OUT), p2 = [c[0] + n[0] * OUT + so[0] * OUT, c[1] + n[1] * OUT + so[1] * OUT], p3 = [c[0] + w[0] * SW + so[0] * OUT, c[1] + w[1] * SW + so[1] * OUT], p4 = [c[0] + w[0] * SW, c[1] + w[1] * SW], bx = ccw([at(B0), p1, p2, p3, p4, c]);
  const back = (a, b) => [a, b].every(p => [at(B0), c, p4].includes(p)), pane = clearGlass(null, 0, 0, { list: [walls(bx, y0 + 0.14, y0 + BH - 0.3, '#a9c4c6', { grid: false, skip: back })] });
  S.push(...mullions(bx, y0 + 0.1, y0 + BH - 0.3, 1.45, '#e6e9e9', { w: 0.09, d: 0.16, rails: [y0 + 0.2, y0 + 4.1, y0 + BH - 0.36], skip: back }), cap([bx], y0 + 0.12, '#cfc9bc'), cap([bx], y0 + BH - 0.32, '#e9e8e3', true));
  { // inside (photo, tudelftcampus.nl): a white gallery along the back, under it dark walls with shelves and counters clad in upright slats of
    // wood, a row of grey pendant lamps, big round lights in the ceiling, long tables and benches by the glass
    const e = edgeOf(at(L + 0.2), at(B0 + 0.2)), put = placer(S, e, y0), W = e.L, wood = ['#b98d5c', '#a97c4c', '#c59c6c']; put(W / 2, 0.6, 3.95, W, 0.36, 1.2, '#f3f2ed'); put(W / 2, 1.2, 4.6, W, 0.95, 0.06, '#f4f3ee'); put(W / 2, 0.06, 2.0, W, 3.7, 0.1, '#2c2724');
    for (const [s, w, name] of [[3.3, 5.4, 'Grill'], [10, 5.4, 'Soup'], [16.7, 5.4, 'Coffee']]) { if (s + w / 2 > W) continue; put(s, 0.95, 0.6, w, 1.0, 0.7, '#6f5136'); for (let q = -w / 2 + 0.07; q < w / 2; q += 0.14) put(s + q, 1.32, 0.6, 0.1, 1.0, 0.04, wood[Math.abs(Math.round(q * 7)) % 3]); put(s, 0.98, 1.14, w + 0.1, 0.06, 0.86, '#e9e4da'); shelf(S, e, s - w / 2 + 0.2, s + w / 2 - 0.2, 0.3, y0 + 1.5, { levels: 3, h: 1.5, d: 0.3, frame: '#4a3a2c', glow: 0.3 }); put(s, 1.22, 3.35, 2.6, 0.46, 0.05, '#26221f'); fel.push(lit(name, 0.32, e, s, 1.26, y0 + 3.35, { color: '#ffe2ac', weight: 600, glow: 1 })); for (let q = 0; q < 5; q++) { pendant(S, e, s - 2 + q, 1.0, y0, 3.77, 2.35, '#8b9194', 0.17); } const [x, z] = e.at(s + w / 2 - 0.7, 0.95); boxAt(S, x, y0 + 1.4, z, 0.6, 0.44, 0.45, yaw, '#b9bdbf'); }
    for (let k = 0; k < 5; k++) { const s = 2.2 + k * 4; if (s > W - 1) break; put(s, 2.75, 0.86, 2.6, 0.05, 0.6, '#c9a26a'); for (const q of [-1.1, 1.1]) put(s + q, 2.75, 0.45, 0.06, 0.8, 0.5, '#33373a'); for (const q of [-0.9, -0.3, 0.3, 0.9]) { put(s + q, 2.28, 0.6, 0.34, 0.05, 0.34, k % 2 ? '#2f8fd0' : '#2a2d30'); put(s + q, 2.28, 0.32, 0.05, 0.55, 0.05, '#33373a'); } } }
  S.push(cap([bx], y0 + BH, '#5c6164'), ...band(bx, y0 + BH - 0.3, y0 + BH, 0.06, '#e4e6e6'), ...band(bx, y0, y0 + 0.14, 0.05, '#8d8f8e'));
  for (let s = B0 + 3; s < L + 2; s += 4.2) { const [x, z] = at(s, 1.2); S.push(std(new THREE.CylinderGeometry(0.55, 0.55, 0.12, 16).translate(x, y0 + 5.4, z), '#f6efe0', 1.2)); }
  // the terrace: blue chairs round small tables, white parasols and strings of lamps, between the mapped picnic tables; all of it
  // on this side of the cycle path
  { const e = edgeOf(at(L), at(0)), spot = (s, t) => [L - s, t]; for (const [k, [s, t]] of [[79, 5.9], [83.4, 6.5], [93.2, 6.5], [101, 6.7], [73.4, 7.7], [76.4, 8.4], [85.6, 8.3], [81, 8.7], [88.6, 8.7], [95.4, 8.7], [98.4, 8.7], [103.4, 8.7]].entries()) solids.push(table(S, e, ...spot(s, t), y0, { chair: '#2f8fd0', top: '#2f8fd0', shade: k % 3 === 1 ? '#f3f1ea' : null, k }));
    const P = [[72, 4.2], [79.5, 9.6], [87, 4.4], [94.5, 9.6], [102, 5.0]].map(([s, t]) => at(s, t)); for (const [k, [x, z]] of P.entries()) { S.push(std(new THREE.CylinderGeometry(0.045, 0.06, 3.9, 8).translate(x, y0 + 1.95, z), '#e6e9e9')); solids.push({ id: `fel-pole-${k}`, rings: [ccw([[x - 0.1, z - 0.1], [x + 0.1, z - 0.1], [x + 0.1, z + 0.1], [x - 0.1, z + 0.1]])], base: y0, top: y0 + 3.9, h: 3.9 }); if (!k) continue; let q = null; for (let j = 0; j <= 14; j++) { const f = j / 14, c = [P[k - 1][0] + (x - P[k - 1][0]) * f, y0 + 3.8 - Math.sin(f * Math.PI) * 0.7, P[k - 1][1] + (z - P[k - 1][1]) * f]; if (q) S.push(stick(q, c, 0.015, 0.015, '#2a2d30')); if (j % 2) S.push(std(new THREE.SphereGeometry(0.07, 8, 6).translate(c[0], c[1] - 0.08, c[2]), '#ffe2ac', 1)); q = c; } }
    planter(S, e, ...spot(70.2, 5.2), y0, 2.4, { hex: '#d9dad6', h: 0.6, d: 0.6 }); planter(S, e, ...spot(105, 5.2), y0, 2.0, { hex: '#d9dad6', h: 0.6, d: 0.6 }); for (const [id, s, w] of [['a', 70.2, 1.2], ['b', 105, 1.0]]) solids.push({ id: `fel-planter-${id}`, rings: [ccw([at(s - w, 4.9), at(s + w, 4.9), at(s + w, 5.5), at(s - w, 5.5)])], base: y0, top: y0 + 0.9, h: 0.9 }); }
  // roof: two plant rooms and ducts
  const R = frame(ring); for (const [s, t, l, d] of [[-22, 1, 10, 5], [14, 0, 7, 4]]) S.push(placeIn(R, std(new THREE.BoxGeometry(l, 2.4, d).translate(0, 1.2, 0), '#9aa0a4'), s, t, y0 + H));
  const g = new THREE.Group(); g.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), ribbed()), new THREE.Mesh(merge(V), ribbed({ boards: 0 })), new THREE.Mesh(merge(D), gridMaterial({ cell: [1.55, 3.5], glass: [0.93, 0.93], frameHex: '#1d2023', glassHex: '#3b4a52', lit: 0.85 })), pane, name, ...fel);
  // what stops you: the outline with the entrance cut in and the restaurant added
  const i = ring.findIndex((p, k) => west(p, ring[(k + 1) % ring.length])), out = [];
  ring.forEach((p, k) => { out.push(p); if (k === i) { const fwd = (p[0] - A[0]) * u[0] + (p[1] - A[1]) * u[1] < 10; const cut = [at(E0), at(E0, -DEEP), at(E1, -DEEP), at(E1)]; out.push(...(fwd ? cut : cut.reverse())); } }); 
  solids.push({ id: 'fel-glass', rings: [bx], base: y0, top: y0 + BH, h: BH });
  return { object: g, rings: [out], solids };
}

// a building drawn part by part: kinds: { id: [height, colour, windows ('all', 'top', 'none')] }, the rest by default
function sheds({ building, solidMat }, { kinds = {}, wall: hex = RIB, h = null, win = 'all', mat = {}, extra = null, trim }) {
  const y0 = building.base, S = [], G = [], { parts, cover } = partedParts(building);
  const put = (rings, H, col, w) => { const F = 3.5, top = Math.floor((H - 0.5) / F) - 1;
    rings.forEach((r, i) => { const o = { hole: i > 0, cell: [3.3, F], margin: 1, blank: 5, passages: { list: building.passages, base: y0 } };
      if (w === 'none') G.push(walls(r, y0, y0 + H, col, { ...o, grid: false })); else if (w === 'top' && top > 0) G.push(walls(r, y0, y0 + top * F + 0.15, col, { ...o, grid: false }), walls(r, y0 + top * F + 0.15, y0 + H, col, { ...o, gridY: y0 + top * F + 0.15, passages: null })); else G.push(walls(r, y0, y0 + H, col, { ...o, gridY: y0 + 0.15 })); });
    S.push(cap(rings, y0 + H, ROOF)); for (const r of rings) S.push(...band(r, y0 + H - 0.15, y0 + H + 0.45, 0.08, trim || '#8d9296')); };
  if (cover > 0.8) for (const p of parts) { const k = kinds[p.id] || []; put([p.ring], k[0] || p.h, k[1] || hex, k[2] || win); }
  else put(building.rings.map(r => ccw(r.map(p => [...p]))), h || building.h, hex, win);
  extra?.(S, y0);
  const g = new THREE.Group(); g.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), ribbed(mat))); return { object: g };
}
export const hangar = a => sheds(a, { win: 'none', kinds: { w158689254: [13, '#6a7077', 'none'], w158746157: [12, '#8f979e', 'all'], w158746158: [8, '#8f979e', 'all'], w158746153: [4, '#7a8087', 'none'], w158746156: [4, '#7a8087', 'all'] },
  extra: (S, y0) => { // the big sliding doors on the south gable of the hall, a yellow stripe over them
    const p = [208.6, 976.5], q = [184.6, 987.1], L = Math.hypot(q[0] - p[0], q[1] - p[1]), ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L;
    const r = Math.atan2(-uz, ux); for (let k = 0; k < 6; k++) { const s = L * (k + 0.5) / 6; boxAt(S, p[0] + ux * s + uz * 0.12, y0 + 10.4, p[1] + uz * s - ux * 0.12, L / 6 - 0.12, 4.2, 0.12, r, k % 2 ? '#8a9198' : '#7d848b'); } } });
export const simona = a => sheds(a, { h: 12, wall: '#8d959b', win: 'top', kinds: { w1467076981: [12, '#8d959b', 'top'], w1467076980: [4, '#5d6268', 'none'] } });
export const speedlab = a => sheds(a, { h: 8.2, wall: '#8a5a45', mat: { boards: 0, brick: true, glass: [0.7, 0.45], frameHex: '#e8e6df' }, trim: '#c9c5ba' });
export const catalysis = a => sheds(a, { h: 8, wall: '#7f878d', win: 'top' });

export function physicsSouth({ building, solidMat }) { // Applied Sciences South
  const y0 = building.base, rings = building.rings.map(r => ccw(r.map(p => [...p]))), S = [], G = [], B = 3.6, F = 3.85, H = F * 3 + 0.7, CON = '#d3d0c8';
  rings.forEach((r, i) => { const hole = i > 0; G.push(walls(r, y0, y0 + H, CON, { hole, gridY: y0 + 0.3, cell: [B, F], margin: 0.35 })); if (hole) return;
    for (let k = 0; k <= 3; k++) S.push(...band(r, y0 + 0.3 + k * F - (k ? 0.28 : 0.3), y0 + 0.3 + k * F + (k === 3 ? 0.55 : 0.12), 0.34, CON));
    for (let j = 0; j < r.length; j++) { const a = r[j], b = r[(j + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.floor((L - 0.7) / B); if (n < 2) continue; const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, o = (L - n * B) / 2; for (let k = 0; k <= n; k++) { const s = o + k * B; boxAt(S, a[0] + ux * s + uz * 0.17, y0 + H / 2, a[1] + uz * s - ux * 0.17, 0.36, H - 0.4, 0.34, Math.atan2(-uz, ux), CON); } } });
  S.push(cap(rings, y0 + H, '#83857f')); const top = offset(rings[0], -5.5); S.push(walls(top, y0 + H, y0 + H + 3.6, '#55595d', { grid: false }), cap([top], y0 + H + 3.6, '#5f6366'), ...band(top, y0 + H + 3.3, y0 + H + 3.75, 0.25, '#7c8084'));
  const f = frame(rings[0]); for (const [s, t] of [[-30, 6], [-26, 6], [22, -8], [26, -8]]) S.push(placeIn(f, std(new THREE.CylinderGeometry(0.35, 0.4, 9, 10).translate(0, 4.5, 0), '#aeb3b6'), s, t, y0 + H + 3.4));
  const g = new THREE.Group(); g.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), gridMaterial({ cell: [B, F], glass: [0.88, 0.8], frameHex: '#5a5f63', glassHex: '#4a606d', variety: 0.22, varietyHex: '#a89a4e', lit: 0.5, deep: 0.25, bars: [3, 1] })));
  return { object: g };
}

export function reactor({ building, solidMat }) {
  const y0 = building.base, rings = building.rings.map(r => ccw(r.map(p => [...p]))), S = [], G = [], H = 8.4, cx = 522.2, cz = 892.7, R = 14.4;
  rings.forEach((r, i) => G.push(walls(r, y0, y0 + H, '#8b857a', { hole: i > 0, gridY: y0 + 0.4, cell: [2.4, 3.8], margin: 1.2, blank: 6 }))); S.push(cap(rings, y0 + H, '#6f706c')); for (const r of rings) S.push(...band(r, y0 + H - 0.2, y0 + H + 0.6, 0.12, '#a7a196'));
  // the dome: upright below, then a slightly pointed round top, in riveted metal panels
  const N = 40, prof = []; for (let k = 0; k <= 6; k++) prof.push([R, k * 2.4]); for (let k = 1; k <= 12; k++) { const a = k / 12 * Math.PI / 2; prof.push([R * Math.cos(a) ** 0.92, 14.4 + 14.2 * Math.sin(a)]); }
  const P = [], C = [], Nn = [], tone = (i, j) => 0.93 + 0.12 * (Math.sin(i * 12.98 + j * 78.2) * 43758.5 % 1) ** 2, base = new THREE.Color('#a5a39b');
  for (let j = 0; j < prof.length - 1; j++) for (let i = 0; i < N; i++) {
    const a0 = i / N * Math.PI * 2, a1 = (i + 1) / N * Math.PI * 2, [r0, h0] = prof[j], [r1, h1] = prof[j + 1], p = (r, h, a) => [cx + Math.cos(a) * r, y0 + h, cz + Math.sin(a) * r], sl = Math.hypot(h1 - h0, r0 - r1) || 1;
    const nn = a => [Math.cos(a) * (h1 - h0) / sl, (r0 - r1) / sl, Math.sin(a) * (h1 - h0) / sl], q = [[p(r0, h0, a0), nn(a0)], [p(r0, h0, a1), nn(a1)], [p(r1, h1, a1), nn(a1)], [p(r1, h1, a0), nn(a0)]], t = tone(i, j);
    for (const k of [0, 2, 1, 0, 3, 2]) { P.push(...q[k][0]); Nn.push(...q[k][1]); C.push(base.r * t, base.g * t, base.b * t); } }
  const dome = new THREE.BufferGeometry(); dome.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); dome.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); std(dome, '#ffffff'); dome.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); S.push(dome);
  for (let j = 1; j < prof.length - 1; j++) S.push(std(new THREE.TorusGeometry(prof[j][0] + 0.02, 0.05, 3, N).rotateX(Math.PI / 2).translate(cx, y0 + prof[j][1], cz), '#7d7b74'));
  for (let i = 0; i < N; i++) { const a = i / N * Math.PI * 2; boxAt(S, cx + Math.cos(a) * (R + 0.01), y0 + 7.2, cz + Math.sin(a) * (R + 0.01), 0.09, 14.4, 0.08, -a + Math.PI / 2, '#7d7b74'); }
  // the sky-blue box on its flank, with slit windows, on a pale foot
  { const yaw = Math.atan2(cx - 541, cz - 900), x = 536.5, z = 899; boxAt(S, x, y0 + 12.6, z, 8, 5, 13, yaw + Math.PI / 2, '#5fb4e2'); boxAt(S, x, y0 + 9.3, z, 7, 2, 11.5, yaw + Math.PI / 2, '#c3c8ca'); for (const s of [-1, 1]) for (let k = 0; k < 8; k++) { const d = -4.6 + k * 1.05, c = Math.cos(yaw + Math.PI / 2), q = Math.sin(yaw + Math.PI / 2); boxAt(S, x + c * 4.03 * s + q * d, y0 + 13, z - q * 4.03 * s + c * d, 0.06, 1.7, 0.42, yaw + Math.PI / 2, '#22323c'); } }
  S.push(std(new THREE.CylinderGeometry(1.0, 1.7, 52, 20).translate(556, y0 + H + 26, 893), '#a79c8c'), std(new THREE.CylinderGeometry(1.12, 1.12, 1.4, 20).translate(556, y0 + H + 51, 893), '#7f776b'));
  const g = new THREE.Group(); g.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), gridMaterial({ cell: [2.4, 3.8], glass: [0.9, 0.52], frameHex: '#3a3f42', glassHex: '#4b5f69', lit: 0.4, bars: [2, 1] })));
  return { object: g };
}

export function proton({ building, solidMat }) { // HollandPTC
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [], D = [], W = '#e7e7e3', H = 10.2, A = [681.5, 920.7], B = [699.8, 962.8];
  const front = (a, b) => (Math.hypot(a[0] - A[0], a[1] - A[1]) < 0.3 && Math.hypot(b[0] - B[0], b[1] - B[1]) < 0.3) || (Math.hypot(b[0] - A[0], b[1] - A[1]) < 0.3 && Math.hypot(a[0] - B[0], a[1] - B[1]) < 0.3);
  G.push(walls(ring, y0, y0 + H, W, { gridY: y0 + 0.9, cell: [3.0, 3.7], margin: 1.4, blank: 6, skip: front })); S.push(cap([ring], y0 + H, '#7d8a5e'), ...band(ring, y0 + H - 1.5, y0 + H + 0.5, 0.18, W));
  const at = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t], L = Math.hypot(B[0] - A[0], B[1] - A[1]), nx = (B[1] - A[1]) / L, nz = -(B[0] - A[0]) / L, face = (l, t0, t1, ya, yb, hex, o) => l.push(wall(at(t0), at(t1), y0 + ya, y0 + yb, hex, o), wall(at(t1), at(t0), y0 + ya, y0 + yb, hex, o));
  face(G, 0.55, 1, 0, H - 1.5, W, { gridY: y0 + 0.9, cell: [3.0, 3.7], margin: 0.5 }); face(D, 0, 0.55, 0, H - 1.5, '#2c3134', { gridY: y0 });
  const yaw = Math.atan2(nx, nz); for (let k = 0; k < 20; k++) { const t = 0.02 + k * 0.0105, [x, z] = at(t); boxAt(S, x + nx * 0.2, y0 + 4.3, z + nz * 0.2, 0.14, 8.4, 0.22, yaw, '#7a4e35'); }
  const t = label('HollandPTC', 1.3, { color: '#2b4fa0', weight: 700 }); { const [x, z] = at(0.2); t.position.set(x + nx * 0.24, y0 + H - 0.5, z + nz * 0.24); t.rotation.y = yaw; }
  { const [x, z] = at(0.06); for (let k = 0; k < 4; k++) S.push(std(new THREE.CylinderGeometry(1.25 - k * 0.1, 1.25 - k * 0.1, 0.1, 6).rotateX(Math.PI / 2).rotateY(yaw).translate(x + nx * (0.3 + k * 0.12), y0 + H - 0.3 + k * 0.1, z + nz * (0.3 + k * 0.12)), k % 2 ? '#2f86cf' : '#1f6fb8')); }
  const f = frame(ring); S.push(placeIn(f, std(new THREE.BoxGeometry(24, 4.5, 26).translate(0, 2.25, 0), '#dcdcd7'), -14, 0, y0 + H));
  const g = new THREE.Group(); g.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), gridMaterial({ cell: [3.0, 3.7], glass: [0.9, 0.44], frameHex: '#565c60', glassHex: '#4d626e', lit: 0.4, bars: [4, 1] })), new THREE.Mesh(merge(D), gridMaterial({ cell: [1.5, 4.35], glass: [0.94, 0.95], frameHex: '#2a2e31', glassHex: '#4a6672', lit: 0.8 })), t);
  return { object: g };
}

export function garage({ building, solidMat }) { // P3: open parking decks behind upright slats
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], n = 4, F = 3;
  S.push(walls(offset(ring, -1.6), y0, y0 + n * F, '#2b2e31', { grid: false }), walls(offset(ring, -0.1), y0, y0 + 0.4, '#8b8d8c', { grid: false }));
  for (let k = 1; k <= n; k++) { S.push(...band(ring, y0 + k * F - 0.45, y0 + k * F + (k === n ? 1.0 : 0.75), 0.05, '#b9bab6'), cap([ring], y0 + k * F - 0.45, '#8c8d8a', true), cap([ring], y0 + k * F, '#7d7e7c')); }
  for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L; for (let s = 0.4; s < L; s += 0.8) boxAt(S, a[0] + ux * s + uz * 0.12, y0 + n * F / 2 + 0.6, a[1] + uz * s - ux * 0.12, 0.1, n * F - 0.4, 0.18, Math.atan2(-uz, ux), s % 4 < 2 ? '#8fa4a0' : '#a9b8b2'); }

  const g = new THREE.Group(); g.add(new THREE.Mesh(merge(S), solidMat)); return { object: g };
}
