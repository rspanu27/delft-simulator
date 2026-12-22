// Pulse (2018), the energy-neutral teaching building between Industrial Design and Mechanical Engineering.
// From photos (Wikimedia Commons "Delft University of Technology Pulse building", from the square): a long box in warm
// grey metal lying on a glass ground floor and jutting out over the square, with one huge window beside the white
// "TU Delft" letters; the long west side carries two framed screens of fine mesh with a strip of windows between; at
// their foot a low glass wing with a roof terrace, blue chairs before it, and the food market inside.
// Footprint: OSM w385279659.
import * as THREE from 'three';
import { std, walls, cap, band, merge, ccw, offset, gridMaterial, withUV } from './kit.js';
import { wordmark } from '../sign.js';
import { edges, edgeOf, placer, front, room, table, railing, lit, pendant, group, box, pole } from './detail.js';

export default function pulse({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p])), S = [], G = [], UP = [], LOW = [], M = [], solids = [];
  const GF = 5.2, H = 14.2, METAL = '#a0988c', DARK = '#23272a', N0 = [-228.6, -277.4], N1 = [-200, -289.6];
  const top = ccw([N0, N1, [-179.6, -242.3], [-208.2, -230]]), is = (p, q) => Math.hypot(p[0] - q[0], p[1] - q[1]) < 0.6;
  // the ground floor steps back 5 m under the box on the side of the square: you can walk there
  const back = p => [p[0] + 1.96, p[1] + 4.6], ground = ring.map(p => (is(p, N0) || is(p, N1) ? back(p) : p));
  const E = edges(ground), westN = E.find(e => is(e.a, [-239.2, -261]) || is(e.b, [-239.2, -261]) && Math.abs(e.n[1]) > 0.7), wing = E.filter(e => [e.a, e.b].some(p => is(p, [-239.2, -261])));
  for (const e of E) if (!wing.includes(e) && e.L > 0.4) LOW.push(walls([e.a, e.b], y0, y0 + GF, '#343a3d', { gridY: y0, skip: p => p === e.b }));
  S.push(cap([ground], y0 + GF, '#8f8c86'), cap([top], y0 + GF, '#2b2e30', true), cap([top], y0 + H, '#7d7f80'), ...band(ground, y0 + GF - 0.35, y0 + GF + 0.12, 0.05, DARK));
  // the box: upright metal panels
  for (const e of edges(top)) {
    const put = placer(S, e, y0), n = Math.round(e.L / 2.6), north = e.n[1] < -0.7, west = e.n[0] < -0.7, L = e.L;
    if (north) { // one great window; its left part is a recessed metal panel with the letters
      const w0 = e.a[0] < e.b[0] ? [L * 0.17, L * 0.58] : [L * 0.42, L * 0.83], p0 = [Math.min(w0[0], L * 0.17), Math.max(w0[1], L * 0.83)];
      put(L / 2, -0.12, GF + 0.95, L, 1.9, 0.24, METAL); put(L / 2, -0.12, H - 0.8, L, 1.6, 0.24, METAL); for (const [a, b] of [[0, p0[0]], [p0[1], L]]) put((a + b) / 2, -0.12, (GF + H) / 2, b - a, H - GF, 0.24, METAL);
      const pn = w0[0] - p0[0] > 1 ? [p0[0], w0[0]] : [w0[1], p0[1]]; put((pn[0] + pn[1]) / 2, -0.45, (GF + H) / 2, pn[1] - pn[0], H - GF, 0.2, '#8d867b');
      front(S, G, e, w0[0], w0[1], y0, GF + 1.9, H - 1.6, { t: -0.3, step: 2.5 }); room(S, e, w0[0], w0[1], 7, y0, GF + 1.9, H - 1.6, { floor: '#b9935f', wall: '#d9d5cb', back: '#c7a271', ceil: '#e2dfd7', lamps: 5, rows: 3 });
      for (let k = 0; k < 6; k++) { const s = w0[0] + (w0[1] - w0[0]) * (k + 0.5) / 6; put(s, -1.6, GF + 2.65, 1.5, 0.05, 0.6, '#e9e6df'); put(s, -1.6, GF + 2.3, 0.06, 0.7, 0.5, '#4a4f52'); put(s, -2.3, GF + 2.45, 0.44, 0.9, 0.42, ['#2f8fd0', '#d8d5cd'][k % 2]); }
      const wm = wordmark({ ink: '#f6f6f3', accent: '#f6f6f3', depth: 0.12, y0: 0 }), sc = 0.42, g = merge(wm.parts.map(withUV)).translate(-wm.total / 2, 0, 0).scale(sc, sc, sc), a = g.attributes.aGlow; a.array.fill(0.5);
      const [x, z] = e.at((pn[0] + pn[1]) / 2, -0.3); g.applyMatrix4(new THREE.Matrix4().makeBasis(new THREE.Vector3(e.n[1], 0, -e.n[0]), new THREE.Vector3(0, 1, 0), new THREE.Vector3(e.n[0], 0, e.n[1])).setPosition(x, y0 + GF + 2.2, z)); S.push(g);
    } else UP.push(walls([e.a, e.b], y0 + GF, y0 + H, west ? '#c9c4b8' : METAL, { gridY: y0 + GF + 0.4, skip: p => p === e.b, grid: west || !north }));
    for (let k = 0; k <= n && north; k++) put(L * k / n, 0.02, H - 0.8, 0.03, 1.6, 0.03, '#857e73'), put(L * k / n, 0.02, GF + 0.95, 0.03, 1.9, 0.03, '#857e73');
    if (west || (!north && Math.abs(e.n[0]) > 0.7)) for (const [a, b] of [[0.02, 0.47], [0.55, 0.98]]) { // the mesh screens, hung 60 cm out in dark frames
      const s0 = L * a, s1 = L * b, m = (s0 + s1) / 2, w = s1 - s0;
      for (const [lo, hi] of [[GF + 1.5, GF + 4.0], [GF + 5.0, H - 0.5]]) { put(m, 0.62, (lo + hi) / 2, w, hi - lo, 0.05, '#8b7f6e'); for (let s = s0 + 0.35; s < s1; s += 0.7) put(s, 0.68, (lo + hi) / 2, 0.05, hi - lo, 0.09, '#a3947e'); for (const y of [lo, hi]) put(m, 0.62, y, w + 0.1, 0.12, 0.2, DARK); }
      for (const s of [s0, s1]) put(s, 0.45, (GF + 1.5 + H - 0.5) / 2, 0.14, H - GF - 2, 0.6, DARK);
    }
  }
  S.push(...band(top, y0 + H - 0.05, y0 + H + 0.25, 0.06, '#8a8378')); for (const [s, t] of [[-6, -14], [7, -4], [-3, 9], [8, 18]]) { const x = -204.1 + 0.918 * s - 0.396 * t, z = -259.8 - 0.396 * s - 0.918 * t; box(S, x, y0 + H + 0.8, z, 4.2, 1.5, 2.4, 0.407, '#9a9d9e'); pole(S, x + 3, y0 + H, y0 + H + 3.4, z, 0.03, '#c9cccd', 5); }
  for (let k = 0; k < 7; k++) for (let q = 0; q < 12; q++) { const s = -11 + k * 3.6, t = -20 + q * 3.4, x = -204.1 + 0.918 * s - 0.396 * t, z = -259.8 - 0.396 * s - 0.918 * t; if ((k + q) % 5) S.push(std(new THREE.BoxGeometry(3.0, 0.05, 1.7).rotateX(0.2).rotateY(0.407).translate(x, y0 + H + 0.4, z), '#1c2a44')); } // it makes its own electricity
  // spots under the overhang
  { const e = edgeOf(N0, N1); for (let s = 2; s < e.L; s += 3.8) for (const t of [-1.4, -3.6]) { const [x, z] = e.at(s, t * (e.n[1] < 0 ? 1 : -1)); S.push(std(new THREE.CylinderGeometry(0.14, 0.14, 0.05, 10).translate(x, y0 + GF - 0.03, z), '#fff0cf', 1)); } }
  // the low glass wing: the food market inside, chairs outside, a terrace on the roof
  for (const e of wing) {
    front(S, G, e, 0, e.L, y0, 0.08, GF - 0.35, { step: 2.45, rails: [2.7] }); railing(S, e, 0.3, e.L - 0.3, -0.5, y0 + GF, { h: 1.05, step: 2 });
    const long = e.L > 17.5, put = placer(S, e, y0); for (let s = 1.5; s < e.L; s += 3) for (const t of [-2, -5]) pendant(S, e, s, t, y0, GF - 0.2, 3.0, DARK, 0.2);
    for (let s = 2.2, k = 0; s < e.L - 1; s += 3.4, k++) table(S, e, s, -2.6, y0 + 0.08, { chair: k % 2 ? '#2f8fd0' : '#d8d5cd', k });
    if (long) [['Nomnom', '#d8432e'], ['Sapori di Casa', '#3f7d3a'], ['Chicken Curry & Chips', '#e0a21f']].forEach(([name, c], k) => { const s = e.L * (k + 0.5) / 3; put(s, -7.2, 0.62, 5.2, 1.1, 0.7, c); put(s, -7.2, 1.2, 5.4, 0.06, 0.9, '#e6e2d8'); put(s, -9.6, 1.6, 5.8, 3.1, 0.1, '#3a3d3f'); put(s, -7.0, 3.35, 5.4, 0.62, 0.1, DARK); for (const q of [-1.7, 0, 1.7]) put(s + q, -9.5, 2.45, 1.5, 0.85, 0.05, '#fff3d6', 0.9); const m = lit(name, 0.44, e, s, -6.93, y0 + 3.35, { color: '#ffffff', glow: 1 }); M.push(m); });
    for (let k = 0, s = 2; s < e.L - 0.8; s += 2.7, k++) for (const t of long ? [2, 4.7] : [2.2, 5]) solids.push(table(S, e, s + (t > 3 ? 1.2 : 0), t, y0, { chair: '#2077c4', top: '#2077c4', shade: null, k: k + t })); if (long) for (const s of [4, 10, 16]) { const [x, z] = e.at(s, 3.3); pole(S, x, y0, y0 + 3.4, z, 0.04, '#7d8184', 6); S.push(std(new THREE.CylinderGeometry(0.1, 0.24, 2.2, 8).translate(x, y0 + 2.4, z), '#8d8a86')); solids.push({ id: `pulse-shade-${s}`, rings: [ccw([[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]])], base: y0, top: y0 + 3, h: 3 }); }
  }
  S.push(cap([offset(ground, -0.1)], y0 + 0.07, '#8b867d'), cap([offset(ground, -0.1)], y0 + GF - 0.1, '#33383b', true)); { const w = edgeOf([-224.3, -267.4], [-212, -238.9]); const [x, z] = w.at(w.L / 2, 0); box(S, x, y0 + GF / 2, z, w.L, GF - 0.2, 0.12, w.yaw, '#6d5b48', 0.06); }
  void westN;
  const lowMat = gridMaterial({ cell: [2.45, 2.6], glass: [0.97, 0.96], frameHex: '#202427', glassHex: '#4d5c62', lit: 0.8, room: [2.45, 5.2], deep: 0.05 }), upMat = gridMaterial({ cell: [1.25, 4.4], glass: [0.93, 0.34], frameHex: '#57534c', glassHex: '#5b6b73', lit: 0.7, deep: 0.1 });
  const g = group(S, solidMat, G, M); g.add(new THREE.Mesh(merge(LOW), lowMat), new THREE.Mesh(merge(UP), upMat));
  solids.push({ id: 'pulse-box', rings: [top], base: y0 + GF, top: y0 + H, h: H - GF });
  return { object: g, rings: [ground], solids };
}
