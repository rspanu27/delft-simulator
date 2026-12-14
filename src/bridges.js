// bridges.js: the bridges over the canals and ponds (OSM highway=* with bridge=yes). The path itself is already
// painted over the water (ground.js), so it is walkable; this adds what makes it read as a bridge: a deck edge, a
// fascia down to the water, and railings on both sides, only where there is water beside it.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { solidMaterial, paint, prep } from './look.js';
import { toPts } from './geom.js';
import { WATER_Y } from './water.js';
import { TERRACES } from './overrides.js';

export function buildBridges({ data, ground }) {
  const parts = [], P = (g, c) => parts.push(paint(prep(g), c));
  let count = 0;
  for (const p of data.paths) {
    if (!p.br) continue;
    const pts = toPts(p.p), hw = p.w / 2 + 0.25;
    let any = false;
    for (let i = 0; i < pts.length - 1; i++) {
      const [ax, az] = pts[i], [bx, bz] = pts[i + 1], L = Math.hypot(bx - ax, bz - az); if (L < 0.3) continue;
      const ux = (bx - ax) / L, uz = (bz - az) / L, nx = -uz, nz = ux, yaw = Math.atan2(ux, uz);
      // only the stretches with water on at least one side
      const steps = Math.max(1, Math.ceil(L / 1.5));
      for (let k = 0; k < steps; k++) {
        const t0 = k / steps * L, t1 = (k + 1) / steps * L, tm = (t0 + t1) / 2, mx = ax + ux * tm, mz = az + uz * tm;
        const wet = ground.water(mx + nx * (hw + 1.2), mz + nz * (hw + 1.2)) || ground.water(mx - nx * (hw + 1.2), mz - nz * (hw + 1.2));
        if (!wet) continue;
        any = true;
        const len = t1 - t0 + 0.02;
        for (const sd of [-1, 1]) {
          const ex = mx + nx * hw * sd, ez = mz + nz * hw * sd;
          P(new THREE.BoxGeometry(0.3, 0.16 - WATER_Y, len).translate(0, (0.06 + WATER_Y - 0.1) / 2, 0).rotateY(yaw).translate(ex, 0, ez), '#b9b4aa'); // fascia
          P(new THREE.BoxGeometry(0.06, 0.06, len).translate(0, 1.02, 0).rotateY(yaw).translate(ex, 0, ez), '#3e4246');                // top rail
          P(new THREE.BoxGeometry(0.03, 0.03, len).translate(0, 0.55, 0).rotateY(yaw).translate(ex, 0, ez), '#3e4246');                // mid rail
          P(new THREE.BoxGeometry(0.05, 1.0, 0.05).translate(0, 0.55, 0).translate(ex + ux * (t0 - tm), 0, ez + uz * (t0 - tm)), '#3e4246'); // post
        }
        P(new THREE.BoxGeometry(hw * 2, 0.25, len).translate(0, WATER_Y + 0.35, 0).rotateY(yaw).translate(mx, 0, mz), '#8f8a80'); // deck underside
      }
    }
    if (any) count++;
    const end = TERRACES[p.id];
    if (end) { // four broad steps down to the water on both sides of the bridge's landing
      const [ex, ez] = end === 'a' ? pts[0] : pts[pts.length - 1], [ox, oz] = end === 'a' ? pts[1] : pts[pts.length - 2];
      const L = Math.hypot(ox - ex, oz - ez), ux = (ox - ex) / L, uz = (oz - ez) / L, nx = -uz, nz = ux, yaw = Math.atan2(ux, uz);
      for (const sd of [-1, 1]) for (let k = 0, side = hw + 0.4 + 5, c0 = (() => { // the steps start at the water's edge
        for (let t = 0; t < 25; t += 0.5) if (ground.water(ex + ux * t + nx * side * sd, ez + uz * t + nz * side * sd)) return t - 0.6;
        return 1; })(); k < 4; k++) {
        const top = -k * 0.14, c = c0 + 0.45 + k * 0.9;
        P(new THREE.BoxGeometry(10, top - WATER_Y + 0.3, 0.9).translate(0, (top + WATER_Y - 0.3) / 2, 0).rotateY(yaw).translate(ex + ux * c + nx * side * sd, 0, ez + uz * c + nz * side * sd), k % 2 ? '#c9c4b9' : '#d3cec3');
      }
    }
  }
  const group = new THREE.Group();
  if (parts.length) group.add(new THREE.Mesh(mergeGeometries(parts), solidMaterial({ glow: false })));
  return { group, stats: { bridges: count } };
}
