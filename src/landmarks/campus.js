// campus.js: more of the campus, from photos (faculty, architects', housing and Wikimedia Commons pages, looked at for
// reference only).
//   Technology, Policy & Management: grey concrete block over a recessed ground floor on slanted white columns, window
//     strips in orange wood, a glass storey set back on the roof, wide steps to the doors.
//   Mining building (Science Centre): dark brown brick of 1912, white windows, stone bands, steep slate roofs, a middle
//     block with a curved gable, a stone bay and a lantern on the ridge; glass roofs over the two courts.
//   Botanical garden: white-framed greenhouses side by side on low brick walls, one of them much taller.
//   Balthasar van der Polweg: two round grey towers with balconies on columns over an orange ground floor, the white tower
//     with its pleated front on columns in the water, the low dark block.
//   SW2: a white grid of square windows, 22 storeys, some panes black. Flux: a black steel box with crossed braces, a
//     glass front and climbing plants. Van Leeuwenhoek Laboratory: ribbed metal over a concrete plinth, five chimneys.
//   Bouwcampus: long window strips between brick ends, and the pale brick tower behind.
//   The Ridge: no photo found; six storeys of brick with French balconies is a guess.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, offset, stick, skirt, clearGlass, gridMaterial, passageParts } from './kit.js';
import { inside, closest, passageAt, post } from '../geom.js';
import { shop } from './sw2.js';
import { front, room, table, shelf, planter, pendant, railing, placer, lit, totem } from './detail.js';
import { label } from '../label.js';

const block = (id, ring, y, h, b = null) => ({ id, rings: [ring], base: y, top: y + h, h, ...(b?.passages ? { passages: b.passages } : {}) });
const ROOF = '#66696b', ring0 = b => ccw(b.rings[0].map(p => [...p])), one = (a, b, y0, y1, hex, o = {}) => walls([a, b], y0, y1, hex, { ...o, skip: p => p === b });
const box = (S, x, y, z, sx, sy, sz, yaw, hex, glow = 0) => S.push(std(new THREE.BoxGeometry(sx, sy, sz).rotateY(yaw).translate(x, y, z), hex, glow));
const pole = (S, x, y0, y1, z, r, hex, n = 12) => S.push(std(new THREE.CylinderGeometry(r, r, y1 - y0, n).translate(x, (y0 + y1) / 2, z), hex));
const edges = r => r.map((a, i) => { const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1e-6, u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { a, b, L, u, n: [u[1], -u[0]], yaw: Math.atan2(-u[1], u[0]), at: (s, t = 0) => [a[0] + u[0] * s + u[1] * t, a[1] + u[1] * s - u[0] * t] }; });
const done = (S, solidMat, ...more) => { const g = new THREE.Group(); g.add(new THREE.Mesh(merge(S), solidMat)); for (const m of more) if (m) g.add(Array.isArray(m) ? new THREE.Mesh(merge(m[0]), m[1]) : m); return g; };
const sign = (text, h, e, s, t, y, o = {}) => { const m = label(text, h, o), [x, z] = e.at(s, t); m.position.set(x, y, z); m.rotation.y = Math.atan2(e.n[0], e.n[1]); return m; };
const along = (r, step, f) => { for (const e of edges(r)) { if (e.L < step * 0.6) continue; const n = Math.max(1, Math.round(e.L / step)); for (let k = 0; k < n; k++) f(...e.at(e.L * (k + 0.5) / n), e); } };
const near = (r, x, z) => edges(r).reduce((m, e) => { const [px, pz] = e.at(e.L / 2), d = Math.hypot(px - x, pz - z); return !m || d < m.d ? { d, e } : m; }, null).e;

export function tpm({ building, solidMat }) {
  const y = building.base, S = [], W = [], G = [], P = ['w641737781', 'w641737782'].map(id => building.parts.find(p => p.id === id)).map(p => ccw(p.rings[0].map(q => [...q]))), mid = ccw(building.parts.find(p => p.id === 'w641737780').rings[0].map(q => [...q])), BLOCK = '#b3b1aa', H = 3.75 + 3.4 * 4 + 0.6;
  const stand = [block('tpm-hall', mid, y, 8.2)];
  P.forEach((r, i) => {
    const inn = offset(r, -1.7); stand.push(block(`tpm-foot${i}`, inn, y, 3.4)); G.push(walls(inn, y, y + 3.4, '#2c3236', { gridY: y })); S.push(cap([r], y + 3.4, '#d9d7d0', true), cap([r], y + H, ROOF), ...band(r, y + H - 0.1, y + H + 0.35, 0.1, '#8d9194'), ...band(r, y + 3.4, y + 3.75, 0.05, '#8f8d87'));
    W.push(walls(r, y + 3.4, y + H, BLOCK, { gridY: y + 3.75, cell: [5.4, 3.4], margin: 0.8, blank: 6 })); for (let k = 0; k < 4; k++) S.push(...band(r, y + 3.75 + k * 3.4 + 2.86, y + 3.75 + k * 3.4 + 2.95, 0.035, '#eeece5')); // thin white lines over the windows (photos)
    along(offset(r, -0.55), 5.4, (x, z, e) => { stand.push(post('tpm-column', x + e.n[0] * 0.15, z + e.n[1] * 0.15, 0.27, y, 3.4)); const [bx, bz] = [x - e.n[0] * 0.35, z - e.n[1] * 0.35]; S.push(stick([x + e.n[0] * 0.25, y, z + e.n[1] * 0.25], [bx, y + 3.45, bz], 0.5, 0.38, '#efede6', [e.u[0], 0, e.u[1]])); });
    const up = offset(r, i ? -3.4 : -3.0); G.push(walls(up, y + H, y + H + 3.0, '#5b666c', { gridY: y + H })); S.push(cap([up], y + H + 3.0, ROOF), ...band(up, y + H + 2.85, y + H + 3.15, 0.5, '#c9ccce'));
  });
  const face = near(mid, -225.6, -391.5), GL = [], M = [], solids = []; G.push(walls(mid, y, y + 8.2, '#5b666c', { gridY: y, skip: p => p === face.a })); S.push(cap([mid], y + 8.2, ROOF), ...band(mid, y + 7.9, y + 8.5, 0.12, '#c9ccce'));
  // the way in, toward Jaffalaan: broad steps, a canopy on two columns, the name over the doors
  const e = near(mid, -225.6, -391.5), m = e.L / 2; for (let k = 0; k < 3; k++) { const [x, z] = e.at(m, 0.6 + (2 - k) * 0.38); box(S, x, y + 0.08 + k * 0.15, z, 9, 0.16 + k * 0.001, 1.3 + (2 - k) * 0.76, e.yaw, '#b9b5ab'); }
  { const [x, z] = e.at(m, 1.2); box(S, x, y + 4.3, z, 11, 1.0, 2.6, e.yaw, BLOCK); for (const s of [-4.8, 4.8]) { const [px, pz] = e.at(m + s, 2.1); box(S, px, y + 1.9, pz, 0.5, 3.8, 0.5, e.yaw, '#efede6'); } }
  { // the hall: two storeys high, a gallery along the back, the cafe under it, tables toward the light (free drawing inside)
    const p = placer(S, e, y), L = e.L, H = 7.9, D = 9; front(S, GL, e, 0.15, L - 0.15, y, 0.08, H, { step: 2.1, rails: [2.75, 5.3], frame: '#30363a' }); room(S, e, 0.15, L - 0.15, D, y, 0.08, H, { floor: '#8f8b82', wall: '#dcd8ce', back: '#c9c2b2', ceil: '#e6e3da', lamps: 7, rows: 3 });
    p(L / 2, -D + 1.6, 4.0, L - 0.4, 0.26, 3.1, '#e9e6de'); railing(S, e, 0.4, L - 0.4, -D + 3.1, y + 4.13, { h: 1.05, step: 2.1, hex: '#b8703a' }); for (let s = 3.2; s < L; s += 5.8) { const [x, z] = e.at(s, -D + 2.9); pole(S, x, y, y + 3.9, z, 0.14, '#efede6'); } for (let s = 2.4; s < L - 1; s += 4.1) { p(s, -D + 0.08, 5.35, 1.5, 2.2, 0.08, '#b8703a'); p(s, -D + 0.14, 5.5, 1.1, 1.3, 0.04, '#f3dfb6', 0.5); }
    // the cafe on the left, the service desk on the right
    p(6.4, -5.0, 0.62, 6.4, 1.08, 0.8, '#b8703a'); p(6.4, -5.0, 1.2, 6.6, 0.07, 1.0, '#f1ede2'); shelf(S, e, 3.4, 9.4, -D + 0.5, y + 0.1, { levels: 5, h: 2.4, frame: '#5a4632', glow: 0.25 }); p(6.4, -4.5, 3.2, 6.2, 0.62, 0.08, '#30363a'); M.push(lit('Café', 0.5, e, 6.4, -4.44, y + 3.2, { color: '#ffd9a0', weight: 700, glow: 1 })); for (let k = 0; k < 6; k++) { pendant(S, e, 3.9 + k, -5.0, y, 3.87, 2.45, '#b8703a', 0.16); const [x, z] = e.at(3.9 + k, -4.15); pole(S, x, y + 0.08, y + 0.76, z, 0.03, '#3a3e41', 6); S.push(std(new THREE.CylinderGeometry(0.18, 0.18, 0.06, 12).translate(x, y + 0.78, z), '#30363a')); } { const [x, z] = e.at(4.4, -5.1); box(S, x, y + 1.45, z, 0.8, 0.46, 0.5, e.yaw, '#b9bdbf'); }
    p(L - 5.6, -5.4, 0.6, 5, 1.04, 0.9, '#dfe6e8'); p(L - 5.6, -5.4, 1.15, 5.2, 0.06, 1.05, '#30363a'); p(L - 5.6, -4.92, 0.6, 4.6, 0.5, 0.04, '#7fb4c4', 0.4); M.push(lit('Service desk', 0.34, e, L - 5.6, -4.5, y + 3.2, { color: '#ffffff', glow: 1 })); p(L - 5.6, -4.55, 3.2, 3.6, 0.55, 0.06, '#30363a');
    for (const [k, [s, t]] of [[2.6, -2.1], [5.6, -2.5], [8.6, -2.0], [L - 8.4, -2.2], [L - 5.4, -2.5], [L - 2.6, -2.0]].entries()) { table(S, e, s, t, y + 0.08, { chair: k % 2 ? '#b8703a' : '#4c5b66', top: '#e9e4d8', k }); pendant(S, e, s, t, y, H, 4.4, '#30363a', 0.26); }
    // on the forecourt: tables, long benches with grasses behind them, racks of light in the canopy, the number of the building
    for (const [k, s, t] of [[0, 3.2, 3.4], [1, 6.6, 3.9], [2, 4.8, 7.0], [3, L - 3.4, 3.5], [4, L - 6.6, 4.0], [5, L - 5.0, 7.1]]) solids.push(table(S, e, s, t, y, { chair: k % 2 ? '#b8703a' : '#4c5b66', top: '#d9d4c8', shade: k % 3 === 2 ? '#ece6d8' : null, k }));
    for (const [i, s] of [m - 6.4, m + 6.4].entries()) for (const t of [12, 18.5]) { planter(S, e, s, t, y, 0.9, { hex: '#b9b5ab', h: 0.5, d: 4.2, green: '#8a9a52' }); for (let j = 0; j < 7; j++) { const [x, z] = e.at(s, t - 1.7 + j * 0.56); S.push(std(new THREE.ConeGeometry(0.2, 0.9, 5).translate(x, y + 0.95, z), j % 2 ? '#a3a860' : '#7d9148')); } const q = s + (i ? -0.85 : 0.85); p(q, t, 0.44, 0.5, 0.08, 4.0, '#a8743f'); for (const d of [-1.6, 0, 1.6]) p(q, t + d, 0.2, 0.4, 0.4, 0.12, '#8d8a83'); solids.push({ id: `tpm-bench-${i}-${t}`, rings: [ccw([[Math.min(s, q) - 0.4, t - 2.1], [Math.max(s, q) + 0.4, t - 2.1], [Math.max(s, q) + 0.4, t + 2.1], [Math.min(s, q) - 0.4, t + 2.1]].map(c => e.at(...c)))], base: y, top: y + 0.8, h: 0.8 }); }
    for (const s of [-3.6, -1.2, 1.2, 3.6]) p(m + s, 1.2, 3.78, 0.5, 0.05, 0.5, '#fff0cf', 1); { const [x, z] = e.at(m + 5.6, 24.5); totem(S, M, x, z, y, Math.atan2(e.n[0], e.n[1]), 31, ['TU Delft', 'Technology,', 'Policy and', 'Management']); solids.push({ id: 'tpm-totem', rings: [ccw([[x - 0.35, z - 0.35], [x + 0.35, z - 0.35], [x + 0.35, z + 0.35], [x - 0.35, z + 0.35]])], base: y, top: y + 3.5, h: 3.5 }); }
  }
  const g = done(S, solidMat, clearGlass(null, 0, 0, { list: GL }), ...M, [W, gridMaterial({ cell: [5.4, 3.4], glass: [0.76, 0.46], frameHex: '#b8703a', glassHex: '#4c5b66', bars: [3, 1], brick: true, deep: 0.25 })], [G, gridMaterial({ cell: [1.8, 3.4], glass: [0.94, 0.94], frameHex: '#30363a', glassHex: '#4f6470', lit: 0.6, deep: 0.05 })], sign('Technology, Policy and Management', 0.62, e, m, 2.53, y + 4.35, { color: '#22262a', weight: 600 }));
  return { object: g, solids: [...solids, ...stand], hollow: true };
}

export function mining({ building, solidMat }) {
  const y = building.base, S = [], W = [], outer = ring0(building), courts = building.rings.slice(1).map(r => ccw(r.map(p => [...p]))), BRICK = '#6b5147', STONE = '#c4b79f', SLATE = '#474f58', EAVE = 11.2, TOP = 16.2;
  const o = { gridY: y + 1.3, cell: [2.7, 4.7], margin: 0.7, blank: 3.6 };
  W.push(walls(outer, y, y + EAVE, BRICK, o)); courts.forEach(r => W.push(walls(r, y, y + EAVE, BRICK, { ...o, hole: true })));
  S.push(...band(outer, y, y + 0.9, 0.08, '#4b4441'), ...band(outer, y + 5.75, y + 5.98, 0.05, STONE), ...band(outer, y + EAVE - 0.35, y + EAVE + 0.1, 0.4, STONE));
  // slate slopes from the eaves to a flat top; the outline without its small steps, so the slopes stay clean
  const plain = (r, eps) => { const keep = (a, b) => { let best = 0, k = -1; for (let i = a + 1; i < b; i++) { const p = r[i], A = r[a], B = r[b % r.length], L = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, d = Math.abs((B[0] - A[0]) * (p[1] - A[1]) - (B[1] - A[1]) * (p[0] - A[0])) / L; if (d > best) { best = d; k = i; } } return best > eps ? [...keep(a, k), ...keep(k, b)] : [r[a]]; }; let far = 0; r.forEach((p, i) => { if (Math.hypot(p[0] - r[0][0], p[1] - r[0][1]) > Math.hypot(r[far][0] - r[0][0], r[far][1] - r[0][1])) far = i; }); return [...keep(0, far), ...keep(far, r.length)]; };
  const inset = (r, d) => offset(r, -d).map((q, i) => { // where the outline is too narrow for that, stop in the middle: the flat top must not reach past the eaves
    let best = 0, f = 0; for (let k = 1; k <= 20; k++) { const x = r[i][0] + (q[0] - r[i][0]) * k / 20, z = r[i][1] + (q[1] - r[i][1]) * k / 20; if (!inside([r], x, z)) break; const c = Math.min(...r.map((p, j) => closest(x, z, ...p, ...r[(j + 1) % r.length])[2])); if (c > best + 1e-6) { best = c; f = k / 20; } }
    return [r[i][0] + (q[0] - r[i][0]) * f, r[i][1] + (q[1] - r[i][1]) * f]; });
  const O = plain(outer, 1.2), top = inset(O, 4.6), C = courts.map(r => plain(r, 3.5)), ctop = C.map(r => offset(r, 3.2));
  S.push(cap([outer, ...courts], y + EAVE + 0.02, SLATE), cap([offset(O, -0.2), ...courts], y + EAVE + 0.04, '#b5a993', true), skirt(top, y + TOP, offset(O, -0.2), y + EAVE + 0.06, SLATE, false), cap([top, ...ctop], y + TOP, '#5b6066')); C.forEach((r, i) => S.push(skirt(offset(r, 0.2), y + EAVE + 0.06, ctop[i], y + TOP, SLATE, false)));
  // glass over the two courts
  const glass = clearGlass(null, 0, 0, { list: courts.map(r => cap([offset(r, 0.3)], y + EAVE - 0.6, '#a9c4c6')) }); for (const r of courts) for (const e of edges(r)) if (e.L > 8) for (let s = 1.5; s < e.L; s += 3) { const [x, z] = e.at(s, -0.6), [x2, z2] = e.at(s, -5); S.push(stick([x, y + EAVE - 0.5, z], [x2, y + EAVE - 0.5, z2], 0.08, 0.14, '#e6e8e6', [e.u[0], 0, e.u[1]])); } courts.forEach(r => S.push(cap([r], y + 0.05, '#b9b3a7')));
  // the middle of the street front
  const a = [-292.9, -871.7], b = [-315.4, -861.5], L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / L, (b[1] - a[1]) / L], n = [u[1], -u[0]], F = (s, t) => [a[0] + u[0] * s + n[0] * t, a[1] + u[1] * s + n[1] * t], yaw = Math.atan2(n[0], n[1]), H = 15.4;
  const blk = ccw([F(0, 0.5), F(L, 0.5), F(L, -11), F(0, -11)]); W.push(walls(blk, y, y + H, BRICK, { ...o, blank: 12 })); S.push(...band(blk, y, y + 0.9, 0.08, '#4b4441'), ...band(blk, y + 5.75, y + 5.98, 0.05, STONE), ...band(blk, y + H - 0.35, y + H + 0.1, 0.4, STONE), skirt(offset(blk, -4.6), y + H + 5.4, offset(blk, -0.1), y + H + 0.05, SLATE, false), cap([offset(blk, -4.6)], y + H + 5.4, SLATE));
  { // the curved gable, a stone bay under it, the arched door
    const sh = new THREE.Shape(); sh.moveTo(-5.2, 0); sh.lineTo(-5.2, 2.0); sh.quadraticCurveTo(-4.9, 3.3, -3.6, 3.4); sh.quadraticCurveTo(-3.2, 5.6, -1.9, 6.0); sh.lineTo(-1.9, 6.7); sh.quadraticCurveTo(0, 8.2, 1.9, 6.7); sh.lineTo(1.9, 6.0); sh.quadraticCurveTo(3.2, 5.6, 3.6, 3.4); sh.quadraticCurveTo(4.9, 3.3, 5.2, 2.0); sh.lineTo(5.2, 0); sh.closePath();
    const put = (g, s, t, h, hex, glow = 0) => { const [x, z] = F(s, t); S.push(std(g.rotateY(yaw).translate(x, y + h, z), hex, glow)); }, bx = (s, t, h, w, hh, d, hex, glow) => put(new THREE.BoxGeometry(w, hh, d), s, t, h, hex, glow), m = L / 2;
    put(new THREE.ExtrudeGeometry(sh, { depth: 0.7, bevelEnabled: false }), m, 0.5, H - 2.2, BRICK); const rim = sh.clone(); put(new THREE.ExtrudeGeometry(rim, { depth: 0.18, bevelEnabled: false }).scale(1.05, 1.035, 1), m, 0.62, H - 2.25, STONE); put(new THREE.ExtrudeGeometry(sh, { depth: 0.12, bevelEnabled: false }), m, 1.14, H - 2.2, BRICK);
    for (const s of [-1.05, 1.05]) { bx(m + s, 1.24, H + 0.9, 1.35, 2.3, 0.1, '#efece4'); bx(m + s, 1.3, H + 0.9, 1.1, 2.05, 0.06, '#3c4852', 0.3); } put(new THREE.SphereGeometry(0.42, 10, 8), m, 0.9, H + 6.2, STONE); bx(m, 0.95, H + 5.5, 0.7, 0.8, 0.6, STONE);
    bx(m, 1.0, 8.4, 4.4, 4.6, 1.4, STONE); for (const s of [-1.35, 0, 1.35]) { bx(m + s, 1.72, 8.6, 1.12, 3.1, 0.08, '#efece4'); bx(m + s, 1.77, 8.6, 0.92, 2.9, 0.06, '#3c4852', 0.4); } bx(m, 1.05, 10.85, 4.9, 0.3, 1.8, STONE); bx(m, 0.95, 5.9, 4.9, 0.35, 1.6, STONE);
    bx(m, 0.75, 2.1, 4.6, 4.2, 0.5, STONE); put(new THREE.CylinderGeometry(1.5, 1.5, 0.2, 28).rotateX(Math.PI / 2), m, 1.02, 2.6, '#26221f'); bx(m, 1.02, 1.35, 3.0, 2.5, 0.2, '#26221f'); bx(m, 1.14, 1.25, 1.9, 2.2, 0.06, '#5d4433'); for (let k = 0; k < 3; k++) bx(m, 1.6 + (2 - k) * 0.2, 0.08 + k * 0.14, 5.4, 0.15, 1.2 + (2 - k) * 0.4, '#a9a396');
    // the lantern on the ridge
    const lan = (r0, r1, h0, h1, hex, k = 8) => put(new THREE.CylinderGeometry(r1, r0, h1 - h0, k), m, -5.2, (h0 + h1) / 2, hex), R = H + 5.2; lan(1.7, 1.5, R, R + 1.2, SLATE); lan(1.25, 1.25, R + 1.2, R + 3.2, '#dcd6c6'); lan(1.75, 1.35, R + 3.2, R + 3.6, SLATE); lan(1.35, 0.75, R + 3.6, R + 4.8, SLATE); lan(0.62, 0.62, R + 4.8, R + 6.0, '#dcd6c6'); lan(1.0, 0.7, R + 6.0, R + 6.3, SLATE); lan(0.7, 0.05, R + 6.3, R + 8.6, SLATE); lan(0.05, 0.03, R + 8.6, R + 10.6, '#3a3d40', 5);
  }
  // dormers with white fronts along the slopes
  for (const e of edges(O)) { if (e.L < 14) continue; for (let s = 5; s < e.L - 4; s += 7.2) { const [x, z] = e.at(s, -1.5); if (Math.hypot(x - F(L / 2, -5)[0], z - F(L / 2, -5)[1]) < 15) continue; box(S, x, y + EAVE + 1.5, z, 1.9, 2.0, 2.4, e.yaw, SLATE); const [fx, fz] = e.at(s, -0.28); box(S, fx, y + EAVE + 1.45, fz, 1.6, 1.6, 0.08, e.yaw, '#efece4'); const [gx, gz] = e.at(s, -0.22); box(S, gx, y + EAVE + 1.45, gz, 1.3, 1.3, 0.06, e.yaw, '#3c4852', 0.3); const [rx, rz] = e.at(s, -1.3); box(S, rx, y + EAVE + 2.58, rz, 2.2, 0.16, 2.8, e.yaw, '#5c646c'); } }
  const front = (id, s0, s1, t, h) => block(id, ccw([F(s0, -1), F(s1, -1), F(s1, t), F(s0, t)]), y, h);
  return { solids: [front('mining-front', 0, L, 0.5, H), front('mining-door', L / 2 - 2.3, L / 2 + 2.3, 1.2, 11)], object: done(S, solidMat, [W, gridMaterial({ cell: [2.7, 4.7], glass: [0.56, 0.72], frameHex: '#efece4', glassHex: '#465560', bars: [2, 3], brick: true, deep: 0.2 })], glass) };
}

export function greenhouses({ building, solidMat }) { // the Van Iterson greenhouses of the botanical garden
  const y = building.base, S = [], G = [], WHITE = '#eef0ec';
  const pane = (...q) => { const g = new THREE.BufferGeometry(), t = q.length === 3 ? [0, 1, 2] : [0, 1, 2, 0, 2, 3]; g.setAttribute('position', new THREE.Float32BufferAttribute(t.flatMap(i => q[i]), 3)); g.computeVertexNormals(); G.push(std(g, '#b9d0cd')); };
  const house = (p, q, w, eave, ridge, shut = false) => { // from p to q along its ridge, w wide
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]), u = [(q[0] - p[0]) / L, (q[1] - p[1]) / L], v = [-u[1], u[0]], at = (s, t, h) => [p[0] + u[0] * s + v[0] * t, y + h, p[1] + u[1] * s + v[1] * t], h = w / 2;
    const flat = [[0, -h], [L, -h], [L, h], [0, h]].map(([s, t]) => { const c = at(s, t, 0); return [c[0], c[2]]; }); S.push(walls(ccw(flat), y, y + 0.85, '#8a5a48', { grid: false })); if (shut) S.push(walls(ccw(flat), y + 0.85, y + eave, WHITE, { grid: false }));
    for (const s of [-1, 1]) { if (!shut) pane(at(0, h * s, 0.85), at(L, h * s, 0.85), at(L, h * s, eave), at(0, h * s, eave)); pane(at(0, h * s, eave), at(L, h * s, eave), at(L, 0, ridge), at(0, 0, ridge)); for (const e of [0.85, eave]) S.push(stick(at(0, h * s, e), at(L, h * s, e), 0.1, 0.12, WHITE)); }
    for (const e of [0, L]) { if (!shut) pane(at(e, -h, 0.85), at(e, h, 0.85), at(e, h, eave), at(e, -h, eave)); pane(at(e, -h, eave), at(e, h, eave), at(e, 0, ridge)); }
    S.push(stick(at(0, 0, ridge), at(L, 0, ridge), 0.14, 0.16, WHITE)); const n = Math.max(2, Math.round(L / 1.5)), side = [u[0], 0, u[1]]; for (let k = 0; k <= n; k++) for (const s of [-1, 1]) { const d = L * k / n; if (!shut) S.push(stick(at(d, h * s, 0.85), at(d, h * s, eave), 0.07, 0.09, WHITE, side)); S.push(stick(at(d, h * s, eave), at(d, 0, ridge), 0.07, 0.09, WHITE, side)); }
    for (const e of [0, L]) for (let t = -h + 0.9; t < h - 0.3; t += 0.9) S.push(stick(at(e, t, shut ? eave : 0.85), at(e, t, eave + (ridge - eave) * (1 - Math.abs(t) / h)), 0.06, 0.08, WHITE, [v[0], 0, v[1]]));
    if (!shut) for (let s = 1; s < L - 0.6; s += 1.15) for (const t of [-0.55, 0.55]) { const r = 0.45 + 0.4 * Math.abs(Math.sin(s * 5.1 + t * 9)), c = at(s, t * h, 0.7 + r); S.push(std(new THREE.IcosahedronGeometry(r, 1).scale(1, 1.25, 1).translate(...c), ['#4f7a37', '#6a9440', '#3f6b3a', '#7ea24c'][Math.floor(Math.abs(Math.sin(s * 3.3 + t)) * 3.99)])); }
  };
  house([-255.7, -1045.7], [-254.3, -1025.6], 4.4, 2.3, 3.6); house([-263.6, -1045.2], [-262.1, -1023.0], 7.4, 2.6, 5.0); house([-272.6, -1044.6], [-270.9, -1019.9], 6.5, 2.6, 4.7); house([-280.4, -1048.3], [-279.1, -1026.1], 4.6, 2.3, 3.7);
  house([-281, -1049.3], [-252.5, -1050.4], 7.6, 3.2, 5.6); house([-268.5, -1049.8], [-256, -1050.3], 7.0, 6.6, 9.4, true); house([-252.6, -1048.7], [-245.1, -1049.0], 4.6, 2.5, 3.9);
  { const [x, z] = [-275, -1051.5]; box(S, x, y + 5, z, 1.5, 10, 1.5, 0, '#7a4b3c'); box(S, x, y + 10.1, z, 1.8, 0.3, 1.8, 0, '#5d3a30'); }
  return { object: done(S, solidMat, clearGlass(null, 0, 0, { list: G })) };
}

export function roundTower({ building, solidMat }) { // Balthasar van der Polweg 1 and 2
  const y = building.base, r = ring0(building), S = [], W = [], D = [], B = 5.4, F = 2.95, H = B + F * 10 + 0.8, ALU = '#a6a9ab', core = offset(r, -5.5), E = edges(r), long = E.reduce((m, e) => (e.L > m.L ? e : m));
  S.push(walls(core, y, y + B, '#dd8a2c', { grid: false }), cap([r], y + B, '#c9c9c4', true), cap([r], y + H, ROOF), ...band(r, y + H - 0.1, y + H + 0.9, 0.1, ALU), ...band(r, y + B, y + B + 0.4, 0.08, '#8e9193'));
  const stand = [block('tower-core', core, y, B)]; along(offset(r, -1.5), 5, (x, z) => stand.push(post('tower-column', x, z, 0.34, y, B)) && pole(S, x, y - 0.5, y + B, z, 0.36, '#e9e8e3'));
  E.forEach((e, i) => { const open = e !== long && e.L > 3 && i % 3 !== 0, list = open ? D : W; list.push(one(e.a, e.b, y + B, y + H, open ? '#3b444a' : ALU, { gridY: y + B + 0.4, cell: open ? [Math.max(1.2, e.L / Math.max(1, Math.round(e.L / 1.6))) - 0.001, F] : [2.7, F], margin: open ? 0 : 0.5 }));
    if (open) for (let k = 0; k < 10; k++) { const h = y + B + 0.4 + k * F, [x, z] = e.at(e.L / 2, 0.75); box(S, x, h, z, e.L + 0.35, 0.18, 1.5, e.yaw, '#dcdcd7'); const [rx, rz] = e.at(e.L / 2, 1.46); box(S, rx, h + 0.62, rz, e.L + 0.35, 0.85, 0.05, e.yaw, '#c3c6c7'); box(S, rx, h + 1.1, rz, e.L + 0.4, 0.05, 0.09, e.yaw, '#7d8184'); } });
  S.push(...band(offset(r, -3.5), y + H, y + H + 2.6, 0, '#8e9193'), cap([offset(r, -3.5)], y + H + 2.6, ROOF));
  return { hollow: true, solids: stand, object: done(S, solidMat, [W, gridMaterial({ cell: [2.7, F], glass: [0.4, 0.5], frameHex: '#3a3e41', glassHex: '#475560', bars: [2, 1], deep: 0.15 })], [D, gridMaterial({ cell: [1.6, F], glass: [0.9, 0.82], frameHex: '#d5d7d6', glassHex: '#4c5a63', lit: 0.5, deep: 0.06 })]) };
}

export function pleated({ building, solidMat }) { // Balthasar van der Polweg 3: the white tower
  const y = building.base, part = building.parts?.find(p => p.id === 'w1461280872'), r = ccw((part?.rings[0] || building.rings[0]).map(p => [...p])), S = [], W = [], B = 7, F = 3.02, H = B + F * 15 + 0.9, WHITE = '#f0f0ee', E = edges(r);
  S.push(cap([r], y + B, '#dddcd8', true), cap([r], y + H, ROOF), ...band(r, y + H - 0.1, y + H + 0.5, 0.06, WHITE)); W.push(walls(r, y + B, y + H, WHITE, { gridY: y + B + 0.3, cell: [2.55, F], margin: 0.05, blank: 2.2 }));
  // the pleats: a slanted white hood under and beside every window on the broken fronts
  for (const e of E) if (e.L > 2.2 && e.L < 4) for (let k = 0; k < 15; k++) { const h = y + B + 0.3 + k * F, p = (s, t, d) => { const [x, z] = e.at(s, d); return [x, h + t, z]; }, q = [p(0.1, 0.0, 0.01), p(e.L - 0.1, 0.0, 0.01), p(e.L - 0.5, 0.72, 0.34), p(0.5, 0.72, 0.34)], t = [p(0.5, 0.72, 0.34), p(e.L - 0.5, 0.72, 0.34), p(e.L - 0.42, 0.8, 0.01), p(0.42, 0.8, 0.01)]; for (const f of [q, t]) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([2, 1, 0, 3, 2, 0].flatMap(i => f[i]), 3)); g.computeVertexNormals(); const nn = g.attributes.normal; if (nn.getX(0) * e.n[0] + nn.getZ(0) * e.n[1] < 0 && f === q) { g.setAttribute('position', new THREE.Float32BufferAttribute([0, 1, 2, 0, 2, 3].flatMap(i => f[i]), 3)); g.computeVertexNormals(); } S.push(std(g, WHITE)); } }
  const c = r.reduce((m, p) => [m[0] + p[0] / r.length, m[1] + p[1] / r.length], [0, 0]), ax = [0.3965, 0.918], q = (s, t) => [c[0] + ax[0] * s - ax[1] * t, c[1] + ax[1] * s + ax[0] * t], inn = ccw([q(-9, -4.5), q(9, -4.5), q(9, 4.5), q(-9, 4.5)]); S.push(walls(inn, y - 1, y + B, '#d98f3a', { grid: false })); // stairs and lifts; the rest stands open on its columns
  const stand = [block('white-core', inn, y, B)]; along(offset(r, -1.6), 6.5, (x, z) => stand.push(post('white-column', x, z, 0.4, y, B)) && pole(S, x, y - 1, y + B, z, 0.42, '#d8d7d2'));
  const top = offset(r, -2.6); S.push(walls(top, y + H, y + H + 2.8, '#cfd1d1', { grid: false }), cap([top], y + H + 2.8, ROOF));
  // the low wing beside it
  const wing = ccw([[-120.7, 350.8], [-101.7, 342.8], [-100.2, 351.1], [-97.5, 355.2], [-115.4, 362.9]]); stand.push(block('white-wing', wing, y, 4.6)); const D = [walls(wing, y, y + 4.6, '#4a5258', { gridY: y + 0.2, cell: [2.4, 4] })]; S.push(cap([wing], y + 4.6, ROOF), ...band(wing, y + 4.3, y + 5.0, 0.15, '#dcdcd8'));
  return { hollow: true, solids: stand, object: done(S, solidMat, [W, gridMaterial({ cell: [2.55, F], glass: [0.6, 0.62], frameHex: '#26323a', glassHex: '#3c5563', lit: 0.45, deep: 0.3 })], [D, gridMaterial({ cell: [2.4, 4], glass: [0.92, 0.86], frameHex: '#2a2f33', glassHex: '#56707c', lit: 0.6, deep: 0.05 })]) };
}

export function darkBlock({ building, solidMat }) { // Balthasar van der Polweg 4
  const y = building.base, r = ring0(building), S = [], W = [], D = [], B = 4.1, F = 3.0, H = B + F * 4 + 0.9, inn = offset(r, -1.8);
  for (const p of building.passages || []) p.clear = B - 0.12; D.push(walls(inn, y, y + B, '#3a4146', { gridY: y, passages: { list: building.passages, base: y } })); S.push(...passageParts([inn], building.passages, y - 0.3, y, '#d5d3cc')); S.push(cap([r], y + B, '#e2e1dc', true), cap([r], y + H, ROOF), ...band(r, y + H - 0.05, y + H + 0.3, 0.06, '#2f3236')); W.push(walls(r, y + B, y + H, '#474a4f', { gridY: y + B + 0.35, cell: [2.15, F], margin: 0.5 }));
  const stand = [block('block-foot', inn, y, B, building)]; along(offset(r, -0.5), 6.4, (x, z) => { if (!passageAt(building, x, z)) { pole(S, x, y, y + B, z, 0.24, '#eceae5'); stand.push(post('block-column', x, z, 0.22, y, B)); } });
  return { hollow: true, solids: stand, object: done(S, solidMat, [W, gridMaterial({ cell: [2.15, F], glass: [0.5, 0.6], frameHex: '#2c2f33', glassHex: '#52616b', variety: 0.08, varietyHex: '#c9584a', boards: 0.6, deep: 0.12 })], [D, gridMaterial({ cell: [2, B], glass: [0.94, 0.94], frameHex: '#26292c', glassHex: '#5a7480', lit: 0.7, deep: 0.05 })]) };
}

export function gridTower({ building, solidMat }) { // SW2
  const y = building.base, r = ring0(building), S = [], W = [], D = [], F = 2.78, B = 4.2, H = B + F * 21 + 0.6, WHITE = '#efeeea';
  const G = [], M = [], solids = [], inn = offset(r, -0.7), sq = near(inn, 176.6, -132), sa = sq.L / 2 - 7, sb = sq.L / 2 + 7; // the side on the square: the shop between the columns
  for (const q of edges(inn)) if (q.a !== sq.a) D.push(one(q.a, q.b, y, y + B, '#24282b', { gridY: y })); D.push(one(sq.a, sq.at(sa), y, y + B, '#24282b', { gridY: y }), one(sq.at(sb), sq.b, y, y + B, '#24282b', { gridY: y })); shop(S, G, M, solids, sq, sa, sb, y);
  S.push(cap([r], y + B, WHITE, true), cap([offset(r, -1)], y + H - 1.2, ROOF), walls(offset(r, -0.45), y + H - 1.2, y + H + 1.6, WHITE, { grid: false, hole: true }), cap([r, offset(r, -0.45)], y + H + 1.6, WHITE)); W.push(walls(r, y + B, y + H + 1.6, WHITE, { gridY: y + B, cell: [F, F], margin: 0.05, blank: 2.2 }));
  along(offset(r, -0.3), 5.5, (x, z, e) => { const s = (x - sq.a[0]) * sq.u[0] + (z - sq.a[1]) * sq.u[1]; if (e.n[0] * sq.n[0] + e.n[1] * sq.n[1] < 0.9 || s < sa - 0.2 || s > sb + 0.2) box(S, x, y + B / 2, z, 0.7, B, 0.6, e.yaw, WHITE); }); { const c = r.reduce((m, p) => [m[0] + p[0] / r.length, m[1] + p[1] / r.length], [0, 0]), e = edges(r).reduce((m, q) => (q.L > m.L ? q : m)); box(S, c[0], y + H, c[1], 12, 2.4, 7, e.yaw, '#8b8f92'); }
  return { object: done(S, solidMat, [W, gridMaterial({ cell: [F, F], glass: [0.7, 0.72], frameHex: '#33383c', glassHex: '#56656f', variety: 0.17, varietyHex: '#15181b', bars: [2, 1], lit: 0.45, deep: 0.28 })], [D, gridMaterial({ cell: [1.9, B], glass: [0.94, 0.94], frameHex: '#1f2225', glassHex: '#4d616c', lit: 0.8, deep: 0.05 })], clearGlass(null, 0, 0, { list: G }), ...M, sign('SW2', 0.72, sq, sq.L - 1.25, 0.08, y + 2.7, { color: '#ffffff', glow: 0.8 })), solids };
}

export function flux({ building, solidMat }) {
  const y = building.base, r = ring0(building), S = [], W = [], G = [], H = 9.6, BLACK = '#1f2225', E = edges(r), corner = [-184.8, 73.3], isC = p => Math.hypot(p[0] - corner[0], p[1] - corner[1]) < 0.3, front = E.find(e => (isC(e.a) || isC(e.b)) && Math.abs(e.n[1]) > Math.abs(e.n[0])), green = E.find(e => (isC(e.a) || isC(e.b)) && e !== front);
  S.push(cap([r], y + H - 0.4, '#3a3d40'), ...band(r, y + H - 0.55, y + H, 0.32, '#2b2e31'));
  for (const e of E) { if (e === front) { G.push(one(e.a, e.b, y, y + 6.4, '#2a2e31', { gridY: y })); W.push(one(e.a, e.b, y + 6.4, y + H - 0.4, BLACK, { grid: false })); } else if (e === green) W.push(one(e.a, e.b, y, y + H - 0.4, BLACK, { grid: false })); else W.push(one(e.a, e.b, y, y + H - 0.4, BLACK, { gridY: y + 0.3, cell: [2.4, 8.4], margin: 1.2 }));
    // the frame outside: columns, and crossed braces in every other bay of the short sides
    const n = Math.max(1, Math.round(e.L / 7)); for (let k = 0; k <= n; k++) { const [x, z] = e.at(e.L * k / n, 0.3); box(S, x, y + H / 2, z, 0.3, H, 0.3, e.yaw, '#2b2e31'); } if (e !== front && e !== green) for (let k = 0; k < n; k += 3) { const p = (s, h) => { const [x, z] = e.at(e.L * s / n, 0.32); return [x, y + h, z]; }, sd = [e.n[0], 0, e.n[1]]; S.push(stick(p(k, 0.3), p(k + 1, H - 0.6), 0.14, 0.2, '#2b2e31', sd), stick(p(k + 1, 0.3), p(k, H - 0.6), 0.14, 0.2, '#2b2e31', sd)); } }
  // climbing plants on the wall beside the entrance, a white table and steps before it
  for (const c of [0.14, 0.4, 0.62, 0.86]) for (let k = 0; k < 11; k++) { const h = 0.4 + k * 0.62 * (0.8 + c * 0.35), [x, z] = green.at(green.L * c + Math.sin(k * 2.3 + c * 9) * 0.42, 0.24); if (h < H - 1.2) S.push(std(new THREE.IcosahedronGeometry(0.52 - k * 0.02, 1).scale(1, 1, 0.45).rotateY(green.yaw).translate(x, y + h, z), ['#4f7d33', '#5f8f3b', '#456f30'][k % 3])); }
  { const [x, z] = front.at(front.L / 2, 1.9); box(S, x, y + 0.08, z, front.L - 0.4, 0.16, 3.4, front.yaw, '#a7a49c'); const [x2, z2] = front.at(front.L * 0.68, 2.2); box(S, x2, y + 0.92, z2, 2.6, 0.06, 0.8, front.yaw, '#f1f0eb'); for (const s of [-1.1, 1.1]) { const [lx, lz] = front.at(front.L * 0.68 + s, 2.2); box(S, lx, y + 0.52, lz, 0.07, 0.75, 0.6, front.yaw, '#f1f0eb'); } }
  return { object: done(S, solidMat, [W, gridMaterial({ cell: [2.4, 8.4], glass: [0.36, 0.86], frameHex: '#15181a', glassHex: '#5f7580', bars: [1, 4], boards: 0.3, lit: 0.55, deep: 0.12, room: [2.4, 4.2] })], [G, gridMaterial({ cell: [1.3, 2.13], glass: [0.93, 0.94], frameHex: '#1c1f22', glassHex: '#7c8f94', lit: 0.95, deep: 0.04 })], sign('FLUX', 1.0, front, front.L / 2, 0.2, y + 3.4, { color: '#f4f3ee', glow: 0.7, spacing: 0.3 })) };
}

export function nanolab({ building, solidMat }) { // Van Leeuwenhoek Laboratory
  const y = building.base, r = ring0({ rings: [building.rings[0].filter(([x, z]) => Math.hypot(x - 102.8, z + 189.3) > 0.5 && Math.hypot(x - 101.5, z + 192.1) > 0.5)] }), S = [], W = [], G = [], B = 3.9, H = 14.2, METAL = '#a4aaae', CON = '#c6c3bb';
  // the outline reaches over Van der Waalsweg, but only a footbridge does (skybridge.js): that piece is left off, and its passage
  // with it. A driveway does run through under the building: the glass stops beside it, and no column stands in it
  building.passages = building.passages?.filter(p => p.ax > 150);
  for (const p of building.passages || []) p.clear = B - 0.12; const inn = offset(r, -1.1), way = { list: building.passages, base: y };
  G.push(walls(inn, y, y + B, '#363c40', { gridY: y, passages: way })); S.push(...passageParts([inn], building.passages, y - 0.3, y, '#b9b6ae')); S.push(cap([r], y + B, CON, true), ...band(r, y + B - 0.1, y + B + 0.35, 0.12, CON), cap([r], y + H, ROOF), ...band(r, y + H - 0.1, y + H + 0.45, 0.06, '#8c9296'));
  const stand = [block('lab-foot', inn, y, B, building)]; along(offset(r, -0.25), 4.2, (x, z, e) => { if (![-0.7, 0, 0.7].some(k => passageAt(building, x + e.u[0] * k, z + e.u[1] * k)) && closest(x, z, 184, -225, 166, -217.5)[2] > 9) { box(S, x, y + B / 2, z, 0.45, B, 0.95, e.yaw, CON); stand.push(post('lab-column', x, z, 0.36, y, B)); } });
  for (const e of edges(r)) { if (e.L < 0.4) continue; const cuts = e.L > 24 ? [0.12, 0.47, 0.86].map(c => [e.L * c - 1.1, e.L * c + 1.1]) : e.L > 12 ? [[e.L * 0.5 - 1.1, e.L * 0.5 + 1.1]] : []; let s = 0; for (const [a, b] of [...cuts, [e.L, e.L]]) { if (a > s) W.push(one(e.at(s), e.at(a), y + B, y + H, METAL, { gridY: y + B + 4.2, cell: [5.2, 5.2], margin: 1.4, blank: 9 })); if (b > a) G.push(one(e.at(a), e.at(b), y + B, y + H, '#4a555c', { gridY: y + B })); s = b; } }
  // the plant floor with its five chimneys
  const c = [148, -226], yaw = Math.atan2(22.6, 53.3); box(S, c[0], y + H + 1.7, c[1], 34, 3.4, 13, yaw, '#8f969a'); for (let k = 0; k < 5; k++) { const d = (k - 2) * 3, x = c[0] + Math.cos(yaw) * d, z = c[1] - Math.sin(yaw) * d; pole(S, x, y + H + 3.4, y + H + 8.6, z, 0.62, '#c9cdd0', 16); pole(S, x, y + H + 8.5, y + H + 8.8, z, 0.72, '#8f969a', 16); }
  return { hollow: true, solids: stand, object: done(S, solidMat, [W, gridMaterial({ cell: [5.2, 5.2], glass: [0.42, 0.2], frameHex: '#3c4246', glassHex: '#4f5e68', boards: 0.42, lit: 0.3, deep: 0.1 })], [G, gridMaterial({ cell: [1.1, 3.9], glass: [0.94, 0.95], frameHex: '#5d6569', glassHex: '#587080', lit: 0.6, deep: 0.04 })]) };
}

export function bouwcampus({ building, solidMat }) {
  const y = building.base, r = ring0(building), tw = ccw(building.parts.find(p => p.id === 'w455097918').rings[0].map(p => [...p])), S = [], W = [], T = [], G = [], B = 3.6, F = 3.55, H = B + F * 2 + 0.9, GREY = '#b4afa3';
  const E = edges(r); G.push(walls(offset(r, -1.3), y, y + B, '#343b40', { gridY: y })); S.push(cap([r], y + B, '#c8c5bd', true), cap([r], y + H, ROOF), ...band(r, y + H - 0.1, y + H + 0.5, 0.12, '#c5c8c8'), ...band(r, y + B - 0.05, y + B + 0.35, 0.1, '#cfccc4'));
  for (const e of E) { const strip = e.L > 25; (strip ? G : W).push(one(e.a, e.b, y + B, y + H, strip ? '#c3c8c8' : GREY, { gridY: y + B + 0.35, cell: strip ? [1.7, F] : null, margin: 0.8, grid: strip })); }
  for (const e of edges(offset(r, -1.25))) if (e.L < 23) S.push(one(e.a, e.b, y, y + B, GREY, { grid: false })); // the short sides are closed
  const stand = [block('bouw-foot', offset(r, -1.25), y, B, building), block('bouw-tower', tw, y, 33)]; along(offset(r, -0.5), 5.1, (x, z) => !passageAt(building, x, z) && stand.push(post('bouw-column', x, z, 0.22, y, B)) && pole(S, x, y, y + B, z, 0.24, '#a9a69e'));
  T.push(walls(tw, y, y + 33.6, '#c9b896', { gridY: y + 3.6, cell: [2.45, 2.92], margin: 0.9 })); const up = offset(tw, -1.8); S.push(cap([tw], y + 33.6, ROOF), ...band(tw, y + 33.4, y + 34.2, 0.12, '#dbcfb4'), walls(up, y + 33.6, y + 36.6, '#d6d3ca', { grid: false }), cap([up], y + 36.6, ROOF)); for (let k = 1; k < 10; k++) S.push(...band(tw, y + 3.5 + k * 2.92, y + 3.62 + k * 2.92, 0.03, '#ddd2ba', false));
  { const c = tw.reduce((m, p) => [m[0] + p[0] / tw.length, m[1] + p[1] / tw.length], [0, 0]); pole(S, c[0], y + 36.6, y + 44, c[1], 0.07, '#8d9194', 6); pole(S, c[0] + 3, y + 36.6, y + 40.5, c[1] + 1, 0.05, '#8d9194', 6); }
  return { hollow: true, solids: stand, object: done(S, solidMat, [W, gridMaterial({ brick: true })], [G, gridMaterial({ cell: [1.7, F], glass: [0.95, 0.62], frameHex: '#aeb4b5', glassHex: '#4c6470', lit: 0.5, deep: 0.1 })], [T, gridMaterial({ cell: [2.45, 2.92], glass: [0.5, 0.52], frameHex: '#e6dfcd', glassHex: '#4a5862', bars: [2, 1], brick: true, deep: 0.16 })]) };
}

export function ridge({ building, solidMat }) {
  const y = building.base, r = ring0(building), S = [], W = [], D = [], F = 3.1, H = F * 5 + 1.0; const T = ['#a8876b', '#b59c80', '#8d7360'];
  edges(r).forEach((e, i) => W.push(one(e.a, e.b, y, y + H, e.L > 20 ? T[i % 3] : T[1], { gridY: y + 0.5, cell: [3.0, F], margin: 0.6, blank: 3.6 }))); S.push(cap([r], y + H, ROOF), ...band(r, y + H - 0.2, y + H + 0.5, 0.08, '#d8cfbf'), ...band(r, y, y + 0.45, 0.06, '#5f564e'));
  for (const e of edges(r)) if (e.L > 20) { const n = Math.floor((e.L - 1.2) / 3), g0 = (e.L - n * 3) / 2; for (let k = 0; k < n; k++) for (let f = 1; f < 5; f++) { if ((k + f) % 2) continue; const [x, z] = e.at(g0 + (k + 0.5) * 3, 0.16); box(S, x, y + 0.5 + f * F + 0.95, z, 1.9, 0.05, 0.06, e.yaw, '#2d3033'); box(S, x, y + 0.5 + f * F + 0.55, z, 1.9, 0.75, 0.02, e.yaw, '#4a4f53'); } }
  const up = offset(r, -2.4); D.push(walls(up, y + H, y + H + 3.0, '#5a5f62', { gridY: y + H + 0.05, cell: [3.0, 2.9], margin: 0.6, blank: 5 })); S.push(cap([up], y + H + 3.0, ROOF), ...band(up, y + H + 2.8, y + H + 3.15, 0.35, '#3d4144'));
  const mat = o => gridMaterial({ cell: [3.0, F], glass: [0.58, 0.74], frameHex: '#2d3033', glassHex: '#4d5b65', bars: [2, 1], deep: 0.2, ...o }); return { object: done(S, solidMat, [W, mat({ brick: true })], [D, mat({ cell: [3.0, 2.9], glass: [0.8, 0.8] })]) };
}

