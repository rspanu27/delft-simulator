// Mechanical Engineering (3mE, Mekelweg 2, 1957; Rijksmonument).
// From photos (Wikimedia Commons "Mekelweg 2", 28 files viewed, incl. the RCE monument photos): pale sandy blocks of
// five storeys with deep-set windows in a strict grid, reaching out over the long pond; at the pond end of each block
// a slender glass cylinder holding the staircase, capped white with a thin mast; a long low spine and big lab halls
// behind; the main entrance under a curved concrete band lettered "Werktuigbouwkunde & Scheepsbouwkunde", with
// statues standing on the roof edge above it.
// Footprint: OSM r3400150; the five-storey wings from its building parts (20 m), labs and halls at 11 m.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, frame, gridMaterial, passageParts } from './kit.js';

const SAND = '#d8ccb2', SAND_D = '#c4b89e', WHITE = '#efece5';
const ENTRANCE = [-140, -204];

export default function threeme({ building, solidMat }) {
  const y0 = building.base, rings = building.rings.map(r => ccw(r.map(p => [...p]))), S = [], G = [];
  const pass = { list: building.passages, base: y0 };
  // labs and halls: the whole outline at 11 m
  for (const r of rings) G.push(walls(r, y0, y0 + 11, SAND, { gridY: y0 + 0.5, passages: pass }));
  S.push(cap(rings, y0 + 11, '#8d8b86'));
  for (const r of rings) S.push(...band(r, y0 + 10.6, y0 + 11.6, 0.15, WHITE));
  S.push(...passageParts(rings, building.passages, y0 - 0.3, y0, SAND_D));
  // the five-storey wings over the pond, each with its glass stair tower at the water end
  for (const pt of building.parts || []) {
    if ((pt.h || 0) < 15) continue;
    const r = ccw(pt.rings[0].map(p => [...p])), h = pt.h;
    G.push(walls(r, y0, y0 + h, SAND, { gridY: y0 + 0.5 }));
    S.push(cap([r], y0 + h, '#8d8b86'));
    S.push(...band(r, y0 + h - 0.4, y0 + h + 0.6, 0.25, WHITE));
    S.push(...band(r, y0, y0 + 0.9, 0.08, SAND_D));
    const F = frame(r), east = F.world(F.L / 2, 0)[0] > F.world(-F.L / 2, 0)[0] ? 1 : -1;
    const [cx, cz] = F.world(east * (F.L / 2 + 1.6), 0), R = 2.0, H = h + 3.0;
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
    at(new THREE.BoxGeometry(12, 0.35, 2.4), 1.2, 0, 3.6, WHITE);                                   // canopy
    for (const k of [-2, -1, 0, 1, 2]) at(new THREE.BoxGeometry(1.8, 3.0, 0.12), 0.08, k * 2.2, 1.5, '#3a4148'); // doors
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
  const glassMat = gridMaterial({ cell: [1.9, 3.7], glass: [0.62, 0.56], frameHex: '#e4ddcd', glassHex: '#3b464e', lit: 0.4 });
  const group = new THREE.Group();
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat));
  return { object: group };
}
