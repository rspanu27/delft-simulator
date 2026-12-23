// Mechanical Engineering (3mE, Mekelweg 2, 1957; Rijksmonument).
// From photos (Wikimedia Commons "Mekelweg 2", 28 files viewed, incl. the RCE monument photos): pale sandy blocks of
// five storeys with deep-set windows in a strict grid, reaching out over the long pond; at the pond end of each block
// a slender glass cylinder holding the staircase, capped white with a thin mast; a long low spine and big lab halls
// behind; the main entrance under a curved concrete band lettered "Werktuigbouwkunde & Scheepsbouwkunde", with
// statues standing on the roof edge above it.
// Footprint: OSM r3400150; the five-storey wings from its building parts (20 m), labs and halls at 11 m.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, frame, offset, placeIn, gridMaterial, passageParts } from './kit.js';
import { edges, edgeOf, placer, front, room, table, shelf, awning, railing, lit, pendant, box } from './detail.js';
import { clearGlass, stick } from './kit.js';

const SAND = '#d8ccb2', SAND_D = '#c4b89e', WHITE = '#efece5';
const CELL = [2.9, 3.5];
const ENTRANCE = [-140, -204];

export default function threeme({ building, solidMat }) {
  const y0 = building.base, rings = building.rings.map(r => ccw(r.map(p => [...p]))), S = [], G = [], GL = [], LOW = [], M = [], solids = [];
  // the glass hall between the two southern wings, along the pond (photos: a dark steel front, amber letters on its eaves)
  const HALL = [[-122.9, -168.5], [-101.7, -119.8]], isHall = (a, b) => Math.hypot((a[0] + b[0]) / 2 + 112.3, (a[1] + b[1]) / 2 + 144.1) < 9 && Math.hypot(b[0] - a[0], b[1] - a[1]) > 20;
  const pass = { list: building.passages, base: y0 };
  // labs and halls: the whole outline at 11 m
  // (not where the outline runs along a tall wing or round its stair tower: those are drawn below)
  const tall = (building.parts || []).filter(p => (p.h || 0) >= 15).map(p => frame(ccw(p.rings[0].map(q => [...q]))));
  const east = F => (F.world(F.L / 2, 0)[0] > F.world(-F.L / 2, 0)[0] ? 1 : -1); // the water end, where the stair tower stands
  const skip = (a, b) => isHall(a, b) || tall.some(F => {
    const [s0, t0] = F.local(...a), [s1, t1] = F.local(...b), s = (s0 + s1) / 2, t = (t0 + t1) / 2, across = Math.abs(t1 - t0) > Math.abs(s1 - s0);
    return Math.abs(t) < F.W / 2 + (across ? 0.05 : 0.9) && Math.abs(s) < F.L / 2 + (across ? 0.9 : 0.05) || Math.abs(t) < 3.2 && s * east(F) > 0 && Math.abs(s) < F.L / 2 + 5; });
  // cut the outline where a wing begins, so that only the stretch behind the wing is left out
  for (const [q, r] of rings.entries()) rings[q] = r.flatMap((a, i) => {
    const b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), cuts = [];
    for (const F of tall) {
      const [s0, t0] = F.local(...a), [s1, t1] = F.local(...b), W = F.W / 2, H = F.L / 2;
      for (const [u0, u1, v0, v1, lim, far] of [[t0, t1, s0, s1, W, H], [s0, s1, t0, t1, H, W]]) for (const e of [-lim, lim]) {
        const k = (e - u0) / (u1 - u0); if (k * L > 0.3 && (1 - k) * L > 0.3 && Math.abs(v0 + (v1 - v0) * k) < far + 0.9) cuts.push(k);
      }
    }
    return [a, ...cuts.sort((x, y) => x - y).filter((k, n, all) => !n || (k - all[n - 1]) * L > 0.05).map(k => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k])];
  });
  for (const [i, r] of rings.entries()) G.push(walls(r, y0, y0 + 11, SAND, { gridY: y0 + 0.1, passages: pass, cell: CELL, margin: 0.8, blank: 5, hole: i > 0, skip }));
  S.push(cap(rings, y0 + 11, '#8d8b86'));
  for (const [i, r] of rings.entries()) S.push(walls(i ? r : offset(r, 0.15), y0 + (i ? 11 : 10.6), y0 + 11.6, WHITE, { grid: false, hole: i > 0, skip }), walls(i ? r : offset(r, -0.2), y0 + 11, y0 + 11.6, WHITE, { grid: false, hole: i === 0, skip }));
  S.push(...passageParts(rings, building.passages, y0 - 0.3, y0, SAND_D));
  // the five-storey wings over the pond, each with its glass stair tower at the water end
  for (const pt of building.parts || []) {
    if ((pt.h || 0) < 15) continue;
    const r = ccw(pt.rings[0].map(p => [...p])), h = pt.h;
    // a tall glazed ground floor between slim piers, four floors of divided windows above it, blank gable ends
    const GF = 5.0, F = frame(r), up = { gridY: y0 + GF, cell: CELL, margin: 3.2, blank: 20 };
    G.push(walls(r, y0 + GF, y0 + h, SAND, up)); LOW.push(walls(offset(r, -0.7), y0, y0 + GF, '#2c3439', { gridY: y0 })); S.push(cap([r], y0 + GF, SAND_D, true));
    const put = (g, s, t, y, c) => S.push(placeIn(F, std(g, c), s, t, y0 + y));
    for (const k of [-1, 1]) {
      const t = k * (F.W / 2 - 0.3), n = Math.round((F.L - 6.4) / 2.9);
      for (const e of [-1, 1]) put(new THREE.BoxGeometry(3.2, GF, 0.6), e * (F.L / 2 - 1.6), t, GF / 2, SAND);
      for (let i = 1; i < n; i++) put(new THREE.BoxGeometry(0.42, GF, 0.5), -F.L / 2 + 3.2 + i * (F.L - 6.4) / n, t, GF / 2, WHITE);
      for (let i = 0; i < n; i++) put(new THREE.BoxGeometry(0.07, GF, 0.06), -F.L / 2 + 3.2 + (i + 0.5) * (F.L - 6.4) / n, k * (F.W / 2 - 0.66), GF / 2, '#cfd4d4');
      for (let q = 0; q < 4; q++) for (const e of [-1, 1]) { // a round window at the end of each floor
        const y = GF + (q + 0.52) * 3.5, s = e * (F.L / 2 - 1.6);
        put(new THREE.CylinderGeometry(0.62, 0.62, 0.1, 16).rotateX(Math.PI / 2), s, k * (F.W / 2 + 0.02), y, WHITE);
        put(new THREE.CylinderGeometry(0.46, 0.46, 0.12, 16).rotateX(Math.PI / 2), s, k * (F.W / 2 + 0.03), y, '#34404a');
      }
      // the gable ends: blank, with small square windows stepping from floor to floor
      put(new THREE.BoxGeometry(0.6, GF, F.W - 0.1), k * (F.L / 2 - 0.35), 0, GF / 2, SAND);
      for (let q = 0; q < 6; q++) for (let c = 0; c < 2; c++) {
        const y = 4.2 + q * 2.55 + c * 0.0, t2 = (q % 2 ? -1 : 1) * 1.1 + (c ? 2.6 : -2.6); if (y > h - 1.6) continue;
        put(new THREE.BoxGeometry(0.1, 1.15, 0.95), k * (F.L / 2 + 0.01), t2, y, WHITE); put(new THREE.BoxGeometry(0.12, 0.95, 0.75), k * (F.L / 2 + 0.02), t2, y, '#34404a');
      }
    }
    S.push(cap([r], y0 + h, '#8d8b86'));
    S.push(...band(r, y0 + h - 0.4, y0 + h + 0.6, 0.25, WHITE));
    const [cx, cz] = F.world(east(F) * (F.L / 2 + 1.6), 0), R = 2.3, H = h + 3.0;
    // you can see the stairs wind up through the glass, with a light on every landing
    GL.push(std(new THREE.CylinderGeometry(R, R, H, 20, 1, true).translate(cx, y0 + H / 2, cz), '#a9c4c6')); S.push(std(new THREE.CylinderGeometry(0.22, 0.22, H, 10).translate(cx, y0 + H / 2, cz), '#c9cccb'));
    for (let k = 0, n = Math.floor((H - 1) / 0.2); k < n; k++) { const a = k * 0.42; S.push(std(new THREE.BoxGeometry(1.75, 0.05, 0.5).translate(1.05, 0, 0).rotateY(-a).translate(cx, y0 + 0.3 + k * 0.2, cz), '#8f979b')); if (k % 3 === 0) S.push(std(new THREE.BoxGeometry(0.03, 0.95, 0.03).translate(1.9, 0.48, 0).rotateY(-a).translate(cx, y0 + 0.3 + k * 0.2, cz), '#4b5256')); }
    for (let y = 3.3; y < H; y += 3.6) S.push(std(new THREE.CylinderGeometry(0.5, 0.5, 0.07, 12).translate(cx, y0 + y, cz), '#fff0cf', 1));
    // canvas blinds on the sunny side, a railing round the roof and the plant on it
    for (const e of edges(r)) if (e.L > 20 && e.n[1] > 0.5) { const n = Math.floor((e.L - 6.4) / CELL[0]), g0 = (e.L - n * CELL[0]) / 2; for (let c = 0; c < n; c++) for (let q = 0; q < 4; q++) if ((c * 7 + q * 5 + Math.round(cx)) % 9 < 5) awning(S, e, g0 + (c + 0.5) * CELL[0], y0 + GF + q * 3.5 + 2.62, 2.35); }
    for (const e of edges(offset(r, -0.5))) railing(S, e, 0, e.L, 0, y0 + h + 0.6, { h: 0.7, step: 3, bars: 2, hex: '#6a7074' });
    for (const [s, t, w, d, hh] of [[-6, 1.2, 7, 3.4, 2.2], [4, -1.6, 2.6, 2, 1.5], [9.5, 1.8, 1.8, 1.8, 1.1]]) put(new THREE.BoxGeometry(w, hh, d), s, t, h + hh / 2, '#a9acaa');
    for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; S.push(std(new THREE.BoxGeometry(0.08, H, 0.08).translate(cx + Math.cos(a) * (R + 0.03), y0 + H / 2, cz + Math.sin(a) * (R + 0.03)), '#e8e8e4')); }
    for (let y = 3.6; y < H; y += 3.6) S.push(std(new THREE.TorusGeometry(R + 0.02, 0.05, 3, 20).rotateX(Math.PI / 2).translate(cx, y0 + y, cz), '#e8e8e4'));
    S.push(std(new THREE.CylinderGeometry(R + 0.3, R + 0.3, 0.6, 20).translate(cx, y0 + H + 0.3, cz), WHITE));
    S.push(std(new THREE.CylinderGeometry(0.08, 0.12, 5, 6).translate(cx, y0 + H + 3.1, cz), '#d9d9d6'));
  }
  // the main entrance (from a street-level photo across the brick causeway): a row of tall doors under a flat
  // canopy in the middle of the low front block, four statues standing on its roof edge, and the slender white
  // tower with a lantern rising behind
  {
    const [ex, ez] = ENTRANCE, fx = 0.918, fz = -0.396, sx = -fz, sz = fx, yaw = Math.atan2(fx, fz); // front, along
    const at = (g, f, s, y, c) => S.push(std(g.rotateY(yaw).translate(ex + fx * f + sx * s, y0 + y, ez + fz * f + sz * s), c));
    at(new THREE.BoxGeometry(12, 0.35, 2.4), 2.7, 0, 3.6, WHITE);                                   // canopy
    for (const k of [-2, -1, 0, 1, 2]) at(new THREE.BoxGeometry(1.8, 3.0, 0.16), 1.66, k * 2.2, 1.5, '#3a4148'); // doors
    for (const k of [-1.5, -0.5, 0.5, 1.5]) {                                                   // statues
      at(new THREE.BoxGeometry(0.8, 0.5, 0.8), -0.5, k * 5, 11.25, WHITE);
      at(new THREE.CylinderGeometry(0.26, 0.36, 1.8, 8), -0.5, k * 5, 12.4, '#e4e0d5');
      at(new THREE.SphereGeometry(0.22, 8, 6), -0.5, k * 5, 13.5, '#e4e0d5');
    }
    const tf = -16, ts = -6;                                                                     // the tower
    at(new THREE.BoxGeometry(5, 24, 5), tf, ts, 12, '#ece8de');
    for (const y of [6, 10, 14, 18]) at(new THREE.BoxGeometry(0.9, 1.6, 0.1), tf + 2.55, ts, y, '#3b464e');
    at(new THREE.BoxGeometry(4.2, 3.2, 4.2), tf, ts, 25.6, '#d9d5cb');
    for (const [a, b] of [[-1.7, -1.7], [-1.7, 1.7], [1.7, -1.7], [1.7, 1.7]]) at(new THREE.BoxGeometry(0.5, 3.2, 0.5), tf + a, ts + b, 25.6, WHITE);
    at(new THREE.BoxGeometry(4.6, 0.4, 4.6), tf, ts, 27.4, WHITE);
    at(new THREE.CylinderGeometry(0.06, 0.08, 6, 6), tf, ts, 30.6, '#d9d9d6');
  }
  { // the hall itself: a lobby two storeys high, seen through the front
    const e = edgeOf(...HALL), put = placer(S, e, y0), L = e.L, TOP = 9.3;
    put(L / 2, 0, 0.1, L, 0.7, 0.5, '#8d8a83'); front(S, GL, e, 0.1, L - 0.1, y0, 0.45, TOP, { step: 1.9, rails: [3.3, 6.3] }); room(S, e, 0.1, L - 0.1, 7.6, y0, 0.45, TOP, { floor: '#77736b', wall: '#83817b', back: '#8a6848', ceil: '#2f3336', lamps: 14, rows: 2 });
    put(L / 2, 0.95, TOP + 0.15, L + 0.6, 0.3, 3.4, '#262b2f'); put(L / 2, 0.02, TOP + 1.3, L, 2.05, 0.16, '#2d3337'); put(L / 2, -0.4, 11.55, L, 0.2, 1.1, '#3a4146'); for (let s = 2; s < L; s += 3.4) put(s, 1.7, TOP - 0.02, 0.4, 0.05, 0.4, '#ffe6b8', 1);
    { const o = { color: '#f0b94a', weight: 700, glow: 1 }, words = ['Mechanical,', 'Maritime and', 'Materials', 'Engineering'].map(t => lit(t, 1.15, e, 0, 0.12, y0 + TOP + 1.42, o)), w = words.map(m => m.geometry.parameters.width + 0.12); let s = (L - w.reduce((p, q) => p + q, 0)) / 2; const rev = 1; // in pieces: one long canvas would be too wide
      words.forEach((m, i) => { const [x, z] = e.at(rev ? L - s - w[i] / 2 : s + w[i] / 2, 0.12); m.position.x = x; m.position.z = z; s += w[i]; M.push(m); }); }
    // the gallery along the back, its stairs, doors under it, and people's things: tables, a coffee bar, a show case with a propeller
    put(L / 2, -6.1, 4.55, L - 0.4, 0.22, 3, '#c9c6be'); railing(S, e, 0.4, L - 0.4, -4.65, y0 + 4.66, { h: 1.0, step: 1.9 }); for (let s = 3; s < L; s += 6.3) put(s, -4.8, 2.5, 0.22, 4.1, 0.22, '#d8d6d0'); for (let s = 1.6; s < L; s += 4) put(s, -6.0, 4.38, 1.4, 0.05, 0.2, '#ffe9c4', 1);
    for (let s = 5.2; s < L; s += 7.4) { put(s, -7.5, 1.55, 1.9, 2.2, 0.08, '#30363a'); put(s, -7.5, 6.0, 2.6, 2.1, 0.08, '#f3dfb6', 0.55); }
    { const st = (s, t, y) => { const [x, z] = e.at(s, t); return [x, y0 + y, z]; }; for (const t of [-3.4, -4.5]) S.push(stick(st(27, t, 0.5), st(34.4, t, 4.6), 0.1, 0.3, '#34393d', [e.n[0], 0, e.n[1]])); for (let k = 0; k < 24; k++) put(27.2 + k * 0.3, -3.95, 0.6 + k * 0.17, 0.32, 0.05, 1.1, '#b98d5c'); }
    for (const [k, s] of [3.4, 7.2, 11, 14.8, 18.6, 38.5, 42.3, 46.1, 49.9].entries()) { table(S, e, s, -2.3, y0 + 0.45, { chair: k % 2 ? '#b5322c' : '#d8d5cd', k }); pendant(S, e, s, -2.3, y0, TOP, 5.4, '#23282b', 0.26); }
    put(22.6, -4.1, 1.0, 5, 1.1, 0.8, '#34393d'); put(22.6, -4.1, 1.58, 5.2, 0.06, 0.95, '#c59a63'); put(22.6, -5.2, 2.7, 4.6, 0.8, 0.06, '#20262a'); M.push(lit('Coffee', 0.42, e, 22.6, -5.14, y0 + 2.7, { color: '#ffe27a', glow: 1 })); for (const s of [21, 22.6, 24.2]) pendant(S, e, s, -4.1, y0, 4.4, 2.6, '#c98f3a', 0.14); shelf(S, e, 20.6, 24.6, -6.9, y0 + 0.45, { h: 1.7, levels: 4 });
    { const [x, z] = e.at(35.8, -2.2); S.push(std(new THREE.CylinderGeometry(0.75, 0.85, 0.5, 16).translate(x, y0 + 0.7, z), '#dcdad4')); for (let k = 0; k < 5; k++) S.push(std(new THREE.SphereGeometry(0.5, 10, 8).scale(0.55, 1.25, 0.12).rotateX(0.5).translate(0, 0.68, 0).rotateZ(k * Math.PI * 0.4).rotateY(e.yaw).translate(x, y0 + 2.3, z), '#c79345', 0.12)); S.push(std(new THREE.SphereGeometry(0.24, 12, 8).translate(x, y0 + 2.3, z), '#a97a35')); }
  }
  { // light at the old front door: under the canopy, on the wall beside it, at the statues' feet, and in the lantern of the tower
    const [ex, ez] = ENTRANCE, fx = 0.918, fz = -0.396, yaw = Math.atan2(fx, fz), at = (f, s, y, w, h, d, c, g) => box(S, ex + fx * f - fz * s, y0 + y, ez + fz * f + fx * s, w, h, d, yaw, c, g);
    for (const k of [-2, -1, 0, 1, 2]) { at(2.9, k * 2.2, 3.41, 0.5, 0.04, 0.5, '#fff0cf', 1); at(1.76, k * 2.2, 1.6, 0.05, 2.7, 0.03, '#c9a25a'); at(1.76, k * 2.2, 1.95, 1.5, 1.9, 0.02, '#ffdf9e', 0.45); at(1.8, k * 2.2 + 0.18, 1.35, 0.04, 0.5, 0.06, '#d9b25c'); }
    at(0.9, 0, 1.7, 11.4, 3.4, 1.62, '#8f8878'); const q = (f, s) => [ex + fx * f - fz * s, ez + fz * f + fx * s], stop = (id, f0, f1, s0, s1, h) => solids.push({ id, rings: [ccw([q(f0, s0), q(f1, s0), q(f1, s1), q(f0, s1)])], base: y0, top: y0 + h, h }); stop('3me-doors', 0, 1.85, -5.8, 5.8, 3.4);
    for (const k of [-6.6, 6.6]) { at(1.75, k, 2.6, 0.3, 0.6, 0.2, '#3a3e41'); at(1.88, k, 2.6, 0.2, 0.44, 0.08, '#ffe3ad', 1); at(5.2, k, 0.28, 1.2, 0.56, 1.2, '#cfcbc0'); at(5.2, k, 0.57, 1.04, 0.04, 1.04, '#5a4a38'); const [px, pz] = q(5.2, k); for (let j = 0; j < 5; j++) S.push(std(new THREE.IcosahedronGeometry(0.3 + (j % 3) * 0.05, 1).translate(px + Math.cos(j * 1.9) * 0.26, y0 + 0.8 + (j % 2) * 0.16, pz + Math.sin(j * 1.9) * 0.26), j % 2 ? '#5f7f3a' : '#7a9a4a')); stop(`3me-tub${k}`, 4.6, 5.8, k - 0.6, k + 0.6, 1.1); }
    for (const k of [-1.5, -0.5, 0.5, 1.5]) at(0.25, k * 5, 11.72, 0.5, 0.08, 0.2, '#ffe9bf', 1);
    for (const y of [6, 10, 14, 18]) at(-16 + 2.62, -6, y, 0.72, 1.4, 0.02, '#ffe2a6', 0.6); for (const [a, b, w, d] of [[2.13, 0, 2.6, 0.04], [-2.13, 0, 2.6, 0.04], [0, 2.13, 0.04, 2.6], [0, -2.13, 0.04, 2.6]]) at(-16 + a, -6 + b, 25.7, w, 2.3, d, '#ffd993', 0.85);
  }
  const lowMat = gridMaterial({ cell: [2.9, 5.0], glass: [0.97, 0.94], frameHex: '#cfd4d4', glassHex: '#4a5b64', lit: 0.8, bars: [2, 3], deep: 0.08 });
  const glassMat = gridMaterial({ cell: CELL, glass: [0.8, 0.62], frameHex: '#eeeae0', glassHex: '#46535c', lit: 0.5, bars: [4, 3], deep: 0.2 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat), new THREE.Mesh(merge(LOW), lowMat), clearGlass(null, 0, 0, { list: GL }), ...M);
  return { object: group, solids };
}
