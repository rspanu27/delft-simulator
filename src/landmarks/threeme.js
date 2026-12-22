// Mechanical Engineering (3mE, Mekelweg 2, 1957; Rijksmonument).
// From photos (Wikimedia Commons "Mekelweg 2", 28 files viewed, incl. the RCE monument photos): pale sandy blocks of
// five storeys with deep-set windows in a strict grid, reaching out over the long pond; at the pond end of each block
// a slender glass cylinder holding the staircase, capped white with a thin mast; a long low spine and big lab halls
// behind; the main entrance under a curved concrete band lettered "Werktuigbouwkunde & Scheepsbouwkunde", with
// statues standing on the roof edge above it.
// Footprint: OSM r3400150; the five-storey wings from its building parts (20 m), labs and halls at 11 m.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, frame, offset, placeIn, gridMaterial, passageParts } from './kit.js';

const SAND = '#d8ccb2', SAND_D = '#c4b89e', WHITE = '#efece5';
const CELL = [2.9, 3.5];
const ENTRANCE = [-140, -204];

export default function threeme({ building, solidMat }) {
  const y0 = building.base, rings = building.rings.map(r => ccw(r.map(p => [...p]))), S = [], G = [];
  const pass = { list: building.passages, base: y0 };
  // labs and halls: the whole outline at 11 m
  // (not where the outline runs along a tall wing or round its stair tower: those are drawn below)
  const tall = (building.parts || []).filter(p => (p.h || 0) >= 15).map(p => frame(ccw(p.rings[0].map(q => [...q]))));
  const east = F => (F.world(F.L / 2, 0)[0] > F.world(-F.L / 2, 0)[0] ? 1 : -1); // the water end, where the stair tower stands
  const skip = (a, b) => tall.some(F => {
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
    G.push(walls(r, y0 + GF, y0 + h, SAND, up)); S.push(walls(offset(r, -0.7), y0, y0 + GF, '#3a444b', { grid: false }), cap([r], y0 + GF, SAND_D, true));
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
    S.push(std(new THREE.CylinderGeometry(R, R, H, 20, 1, true).translate(cx, y0 + H / 2, cz), '#8fa3ab'));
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
  const glassMat = gridMaterial({ cell: CELL, glass: [0.8, 0.62], frameHex: '#eeeae0', glassHex: '#46535c', lit: 0.4, bars: [4, 3], deep: 0.2 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  return { object: group };
}
