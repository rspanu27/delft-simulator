// parted.js: landmarks drawn from their OSM building parts (building:part), each at its own height, with one facade
// style. Where the parts leave more than 15% of the footprint uncovered, the footprint is drawn too, at its own height.
import * as THREE from 'three';
import { walls, cap, band, merge, ccw, offset, gridMaterial, passageParts } from './kit.js';
import { area } from '../geom.js';

export function partedParts(building) {
  const parts = (building.parts || []).filter(p => p.h).map(p => ({ ...p, ring: ccw(p.rings[0].map(q => [...q])) }));
  const cover = parts.reduce((s, p) => s + Math.abs(area(p.ring)), 0) / Math.max(1, Math.abs(area(building.rings[0])));
  return { parts, cover };
}

// style: { wall, roof, trim, cell, glass, frameHex, glassHex, lit, skip(part) }, and optionally: margin, blank (see walls()
// in kit.js), plinth: [height, colour] of a base course, attic: [height, colour] of a set-back top storey on parts over
// 10 m, and anything else gridMaterial() takes
export function makeParted(style) {
  return ({ building, solidMat }) => {
    const y0 = building.base, S = [], G = [], solids = [], solid = (id, rings, h, mh = 0) => solids.push({ id, rings, base: y0, top: y0 + h, h, passages: building.passages, ...(mh ? { mh, minY: y0 + mh } : {}) });
    const { parts, cover } = partedParts(building);
    const floor0 = style.plinth?.[0] ?? 0.5, grid = { gridY: y0 + floor0, cell: style.cell, margin: style.margin, blank: style.blank };
    const extras = (ring, h, mh = 0, attic = true) => {
      if (style.plinth && !mh) S.push(walls(offset(ring, 0.05), y0, y0 + style.plinth[0], style.plinth[1], { grid: false, passages: { list: building.passages, base: y0 } }));
      if (style.attic && attic && h > 10) { // a dark set-back storey with a railing round the roof edge
        const r = offset(ring, -2.6), b = y0 + h, t = b + style.attic[0];
        S.push(walls(r, b, t, style.attic[1], { grid: false }), cap([r], t, style.roof), ...band(r, t - 0.25, t, 0.35, '#54575a'));
        const e = offset(ring, -0.5); for (const y of [0.95, 1.35]) S.push(walls(e, b + y, b + y + 0.05, '#3a3d40', { grid: false }));
      }
    };
    const body = (ring, h, mh = 0, attic = true, id = 'part') => {
      G.push(walls(ring, y0 + mh, y0 + h, style.wall, grid)); extras(ring, h, mh, attic); solid(id, [ring], h, mh);
      S.push(cap([ring], y0 + h, style.roof));
      S.push(...band(ring, y0 + h - 0.2, y0 + h + 0.6, 0.12, style.trim));
      if (mh) S.push(cap([ring], y0 + mh, style.trim, true));
    };
    if (cover < 0.85) {
      const rings = building.rings.map(r => ccw(r.map(p => [...p]))); solid(building.id, rings, building.h);
      for (const [i, r] of rings.entries()) G.push(walls(r, y0, y0 + building.h, style.wall, { ...grid, hole: i > 0, passages: { list: building.passages, base: y0 } }));
      S.push(cap(rings, y0 + building.h, style.roof));
      for (const r of rings) S.push(...band(r, y0 + building.h - 0.2, y0 + building.h + 0.6, 0.12, style.trim));
      S.push(...passageParts(rings, building.passages, y0 - 0.3, y0, style.trim));
    }
    for (const p of parts) if (!style.skip?.(p) && (cover >= 0.85 || p.h > building.h + 1 || p.mh)) body(p.ring, p.h, p.mh || 0, true, p.id);
    for (const p of style.more || []) body(ccw(p.ring.map(q => [...q])), p.h, 0, false, p.id); // pieces the map's parts leave out
    const mat = gridMaterial({ ...style, lit: style.lit ?? 0.4 });
    const group = new THREE.Group();
    group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), mat));
    return { object: group, S, G, group, parts, solids, hollow: true };
  };
}
