// Applied Sciences (Building 22, Lorentzweg 1; the old physics building of the 1950s-60s, now Applied Sciences).
// From photos (Wikimedia Commons "Applied Sciences Building (Delft University of Technology)" and "TU Delft Faculty
// of Applied Sciences", 14 files): long wings of pale grey concrete panels in a comb off a spine, a strict rhythm of
// tall narrow windows over grey infill panels, white blinds half down in some, blank ends, a dark brick plinth and a dark
// set-back top storey; the F wing and its tower stand taller. Toward the park the spine steps back between its blocks:
// there a stair climbs to the doors under a concrete canopy with a row of lamps. On the lawn a bronze figure on a plinth.
// Footprint: OSM w720565367, heights from its building parts (12 to 22 m).
import * as THREE from 'three';
import { makeParted } from './parted.js';
import { ccw, clearGlass, merge, std, stick, frame } from './kit.js';
import { edgeOf, placer, front, railing, lit, totem, box, pole } from './detail.js';

const base = makeParted({
  wall: '#a9a69e', roof: '#7f7e7a', trim: '#b4b1a9', plinth: [1.1, '#4a4543'], attic: [3.0, '#43474b'],
  cell: [1.95, 3.5], glass: [0.7, 0.82], frameHex: '#4e5356', glassHex: '#4a555d', lit: 0.5, variety: 0.2, varietyHex: '#cfcfc9',
  // the front toward the park: four blocks standing 3 m out from recesses with the stairs (in the outline, not among the parts)
  more: [{ id: 'tnw-front', h: 18.6, ring: [[33.2, -118.7], [28.6, -116.8], [14.6, -149.4], [17.4, -151.3], [15.4, -156.1], [12.0, -155.5], [-1.3, -186.3], [1.7, -188.2], [-0.5, -193.1], [-3.9, -192.3], [-16.5, -221.7], [-13.7, -223.7], [-15.7, -228.5], [-19.2, -227.8], [-33.5, -261.1], [-29.5, -262.8], [-23.1, -265.6], [35.0, -119.6]] }],
  margin: 1.6, blank: 14.5, infill: 0.3, infillHex: '#84827c', bars: [1, 2], deep: 0.24, // gable ends are blank concrete
});
// the recesses in the west front, from their right end to their left end seen from the park; the first is the main way in
const DOORS = [[[-13.7, -223.7], [-15.7, -228.5], true], [[1.7, -188.2], [-0.5, -193.1], false], [[17.4, -151.3], [15.4, -156.1], false]];

export default function appsci(ctx) {
  const res = base(ctx), y0 = ctx.building.base, S = [], G = [], M = [], solids = [], sq = (id, x, z, r, h) => solids.push({ id, rings: [ccw([[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]])], base: y0, top: y0 + h, h });
  for (const [i, [a, b, main]] of DOORS.entries()) {
    let e = edgeOf(a, b); if (e.n[0] > 0) e = edgeOf(b, a); const put = placer(S, e, y0), L = e.L, m = L / 2, F = 1.1, run = main ? 9.5 : 5.2; // F: the floor of the hall
    front(S, G, e, 0.1, L - 0.1, y0, F, main ? 9.2 : 4.3, { t: 0.5, step: L / 4, rails: main ? [3.4, 6.2] : [3.4], frame: '#2d3235' }); put(m, 0.25, F / 2, L, F, 0.6, '#4a4543'); put(m, 0.06, main ? 5.2 : 2.8, L - 0.1, main ? 8 : 3.2, 0.06, '#e6dcc4', 0.55); if (main) for (const y of [4.4, 7.2]) { put(m, 0.3, y, L, 0.2, 0.45, '#8d8a83'); railing(S, e, 0.2, L - 0.2, 0.4, y0 + y + 0.1, { h: 0.9, step: 1.2, bars: 2 }); }
    for (const s of [m - 0.62, m + 0.62]) { put(s, 0.6, F + 1.15, 1.12, 2.25, 0.05, '#26313a'); put(s, 0.64, F + 1.2, 0.86, 1.8, 0.03, '#ffe2ac', 0.45); put(s + (s < m ? 0.42 : -0.42), 0.68, F + 1.1, 0.04, 0.8, 0.05, '#d9dcdd'); }
    // the canopy: a flat slab on two slim columns, bulbs along its edge; the landing and the stair down to the lawn
    const cw = main ? run : L - 0.3, cd = main ? 4.4 : 2.2, y = main ? 4.1 : 4.0; put(m, 0.5 + cd / 2, y, cw, 0.28, cd, '#bdb9b0'); put(m, 0.5 + cd, y, cw + 0.1, 0.36, 0.1, '#8d8a83'); for (let s = m - cw / 2 + 0.5; s < m + cw / 2; s += 0.9) { const [x, z] = e.at(s, 0.35 + cd); S.push(std(new THREE.SphereGeometry(0.075, 8, 6).translate(x, y0 + y - 0.2, z), '#fff0cf', 1)); }
    const w = main ? 7.4 : L - 0.6, land = main ? 4.2 : 2.2; put(m, 0.5 + land / 2, F / 2, w, F, land, '#aaa69c'); for (let k = 0; k < 6; k++) put(m, 0.5 + land + 0.17 + k * 0.34, (F - 0.183 * (k + 1)) / 2, w, F - 0.183 * (k + 1), 0.34, k % 2 ? '#b5b1a7' : '#aca89e');
    for (const s of [m - w / 2 + 0.1, m + w / 2 - 0.1]) { railing(S, e, s - 0.02, s + 0.02, 0.6 + land * 0.98, y0 + F, { h: 0.95, step: 1, bars: 1 }); const p = (t, h) => { const [x, z] = e.at(s, t); return [x, y0 + h, z]; }; S.push(stick(p(0.6, F + 0.95), p(0.5 + land, F + 0.95), 0.05, 0.05, '#4b5054', [e.u[0], 0, e.u[1]]), stick(p(0.5 + land, F + 0.95), p(2.5 + land, 0.95), 0.05, 0.05, '#4b5054', [e.u[0], 0, e.u[1]])); put(s, 2.45 + land, 0.47, 0.05, 0.95, 0.05, '#4b5054'); if (main) { const [x, z] = e.at(s, 0.1 + land); pole(S, x, y0 + F, y0 + y - 0.1, z, 0.09, '#d6d3cb'); } }
    solids.push({ id: `tnw-stair-${i}`, rings: [ccw([e.at(m - w / 2, 0.2), e.at(m + w / 2, 0.2), e.at(m + w / 2, 0.5 + land + 2.04), e.at(m - w / 2, 0.5 + land + 2.04)])], base: y0, top: y0 + F, h: F });
    if (main) { M.push(lit('Applied Sciences', 0.62, e, m, 0.5 + cd + 0.08, y0 + y + 0.62, { color: '#f4f2ea', weight: 700, glow: 0.9 })); put(m, 0.5 + cd - 0.02, y + 0.62, 6.6, 0.85, 0.1, '#3a3e41'); { const [x, z] = e.at(m + 6.2, 7.6); totem(S, M, x, z, y0, Math.atan2(e.n[0], e.n[1]), 22, ['TU Delft', 'Applied', 'Sciences']); sq('tnw-totem', x, z, 0.35, 3.5); } }
  }
  { // the bronze figure: arms up, on a square plinth in the grass
    const [x, z] = STATUE, at = (g, y, c, dx = 0, dz = 0) => S.push(std(g.translate(x + dx, y0 + y, z + dz), c)), B = '#4f4a35', limb = (p, q, r) => { const a = new THREE.Vector3(...p), b = new THREE.Vector3(...q), g = new THREE.CylinderGeometry(r * 0.75, r, a.distanceTo(b), 8); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize())); S.push(std(g.translate(x + (p[0] + q[0]) / 2, y0 + (p[1] + q[1]) / 2, z + (p[2] + q[2]) / 2), B)); };
    at(new THREE.BoxGeometry(1.1, 1.3, 1.1), 0.65, '#6f5f4c'); at(new THREE.BoxGeometry(1.5, 0.12, 1.5), 0.06, '#8d8779'); limb([0.12, 1.3, 0], [0.13, 2.15, 0.04], 0.12); limb([-0.12, 1.3, 0.12], [-0.1, 2.15, 0], 0.12); limb([0, 2.05, 0], [0, 2.85, 0.03], 0.24); at(new THREE.SphereGeometry(0.15, 12, 9).scale(0.9, 1.15, 1), 3.12, B); limb([0, 2.8, 0.02], [0, 3.05, 0.02], 0.08); for (const k of [1, -1]) { limb([0.2 * k, 2.8, 0], [0.42 * k, 3.2, -0.06], 0.08); limb([0.42 * k, 3.18, -0.06], [0.24 * k, 3.72, -0.02], 0.065); } sq('tnw-statue', x, z, 0.62, 1.4);
  }
  for (const p of res.parts) if (p.h > 10 && !p.mh) { const F = frame(p.ring); if (F.L < 16) continue; for (let k = 0, s = -F.L / 2 + 7; s < F.L / 2 - 6; s += 9.5, k++) { const [x, z] = F.world(s, (k % 3 - 1) * F.W * 0.14), t = y0 + p.h + 3; if (k % 3 === 2) { pole(S, x, t, t + 1.5, z, 0.28, '#b9bdbf', 12); pole(S, x, t + 1.5, t + 1.7, z, 0.36, '#8f9598', 12); } else { box(S, x, t + 0.65, z, 1.7, 1.3, 2.6, F.yaw, k % 2 ? '#a9adaf' : '#979c9f'); box(S, x, t + 1.34, z, 1.3, 0.08, 2.0, F.yaw, '#5d6265'); } } } // ventilation: a laboratory breathes a lot
  res.group.add(new THREE.Mesh(merge(S), ctx.solidMat), clearGlass(null, 0, 0, { list: G }), ...M);
  return { object: res.object, solids: [...res.solids, ...solids], hollow: true };
}
const STATUE = [-33, -221];
