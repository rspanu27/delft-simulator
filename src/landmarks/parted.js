// parted.js: landmarks drawn from their OSM building parts (building:part), each at its own height, with one facade
// style. Where the parts leave more than 15% of the footprint uncovered, the footprint is drawn too, at its own height.
import * as THREE from 'three';
import { walls, cap, band, merge, ccw, gridMaterial, passageParts } from './kit.js';
import { area } from '../geom.js';

export function partedParts(building) {
  const parts = (building.parts || []).filter(p => p.h).map(p => ({ ...p, ring: ccw(p.rings[0].map(q => [...q])) }));
  const cover = parts.reduce((s, p) => s + Math.abs(area(p.ring)), 0) / Math.max(1, Math.abs(area(building.rings[0])));
  return { parts, cover };
}

// style: { wall, roof, trim, cell, glass, frameHex, glassHex, lit, skip(part) }
export function makeParted(style) {
  return ({ building, solidMat }) => {
    const y0 = building.base, S = [], G = [];
    const { parts, cover } = partedParts(building);
    const body = (ring, h, mh = 0) => {
      G.push(walls(ring, y0 + mh, y0 + h, style.wall, { gridY: y0 + 0.5 }));
      S.push(cap([ring], y0 + h, style.roof));
      S.push(...band(ring, y0 + h - 0.2, y0 + h + 0.6, 0.12, style.trim));
      if (mh) S.push(cap([ring], y0 + mh, style.trim, true));
    };
    if (cover < 0.85) {
      const rings = building.rings.map(r => ccw(r.map(p => [...p])));
      for (const r of rings) G.push(walls(r, y0, y0 + building.h, style.wall, { gridY: y0 + 0.5, passages: { list: building.passages, base: y0 } }));
      S.push(cap(rings, y0 + building.h, style.roof));
      for (const r of rings) S.push(...band(r, y0 + building.h - 0.2, y0 + building.h + 0.6, 0.12, style.trim));
      S.push(...passageParts(rings, building.passages, y0 - 0.3, y0, style.trim));
    }
    for (const p of parts) if (!style.skip?.(p) && (cover >= 0.85 || p.h > building.h + 1 || p.mh)) body(p.ring, p.h, p.mh || 0);
    const mat = gridMaterial({ cell: style.cell, glass: style.glass, frameHex: style.frameHex, glassHex: style.glassHex, lit: style.lit ?? 0.4 });
    const group = new THREE.Group();
    group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), mat));
    return { object: group, S, G, group, parts };
  };
}
