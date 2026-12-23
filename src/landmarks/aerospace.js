// Aerospace Engineering (Kluyverweg 1).
// From photos (Wikimedia Commons "Kluyverweg 1, Delft" and "TU Delft Faculty of Aerospace Engineering", 6 files):
// a tall white slab of thirteen storeys with continuous blue ribbon windows and a dark plant floor on top, standing on
// columns beside low wings and a glazed blue entrance hall, set back from Kluyverweg behind trees.
// Footprint: OSM w531561222; the slab is its 53 m part (w155200359), the low wings its 4 to 12 m parts.
import * as THREE from 'three';
import { walls, cap, band, merge, ccw, frame, offset, placeIn, gridMaterial, std } from './kit.js';
import { makeParted } from './parted.js';
import { post } from '../geom.js';

const TOWER = 'w155200359', HALL = 'w158746161', WHITE = '#e9f0f2', BLUE = '#2f6fae';
const low = makeParted({
  wall: '#b3b4b0', roof: '#6d6f70', trim: '#c4c5c1', plinth: [0.7, '#57504b'],
  cell: [2.0, 3.6], glass: [0.92, 0.55], frameHex: '#4a5055', glassHex: '#3f4b54', lit: 0.4, margin: 0.8,
  skip: p => p.id === TOWER || p.id === HALL,
});

export default function aerospace(args) {
  const res = low(args), y0 = args.building.base, S = [], G = [], solids = [...res.solids];
  const tp = (args.building.parts || []).find(p => p.id === TOWER);
  if (tp) {
    const r = ccw(tp.rings[0].map(q => [...q])), H = tp.h, LEGS = 5.4, F = frame(r), top = H - 1.1;
    // the slab stands on columns: a set-back blue glazed ground floor under a white underside
    G.push(walls(offset(r, -2.4), y0, y0 + LEGS, BLUE, { gridY: y0 + 1.6 }));
    solids.push({ id: 'aero-foot', rings: [offset(r, -2.4)], base: y0, top: y0 + LEGS, h: LEGS, passages: args.building.passages }, { id: 'aero-slab', rings: [r], base: y0 + LEGS, minY: y0 + LEGS, mh: LEGS, top: y0 + H, h: H - LEGS });
    S.push(cap([r], y0 + LEGS, '#c9d2d6', true));
    for (let s = -F.L / 2 + 1; s <= F.L / 2 - 0.9; s += (F.L - 2) / 8) for (const t of [-F.W / 2 + 0.8, F.W / 2 - 0.8]) { S.push(placeIn(F, std(new THREE.BoxGeometry(0.55, LEGS, 0.55).translate(0, LEGS / 2, 0), BLUE), s, t, y0)); solids.push(post('aero-leg', ...F.world(s, t), 0.28, y0, LEGS)); }
    // thirteen storeys: strips of blue glass between white bands that stand proud, stopping short of the white corners
    const ch = 3.55;
    G.push(walls(r, y0 + LEGS, y0 + top, WHITE, { gridY: y0 + LEGS, cell: [2.4, 3.55], margin: 1.5 }));
    for (let k = 0; k <= 13; k++) S.push(...band(r, y0 + LEGS + k * ch - (k ? 0.75 : 0), y0 + LEGS + k * ch + 0.75, 0.14, WHITE));
    S.push(...band(r, y0 + top, y0 + H, 0.14, WHITE), cap([r], y0 + H - 0.6, '#5b5f63'));
    const inner = offset(r, -3.2); S.push(walls(inner, y0 + H - 0.6, y0 + H + 2.6, '#8f979c', { grid: false }), cap([inner], y0 + H + 2.6, '#6d7276'));
  }
  // the entrance hall between the slab and the low wings: blue-framed glass under a thin white roof
  const hp = (args.building.parts || []).find(p => p.id === HALL);
  if (hp) {
    const r = ccw(hp.rings[0].map(q => [...q])), h = hp.h - 1.5; solids.push({ id: 'aero-hall', rings: [r], base: y0, top: y0 + h, h, passages: args.building.passages });
    G.push(walls(r, y0, y0 + h, BLUE, { gridY: y0 + 0.2, cell: [2.4, 3.55], margin: 0.2 }));
    S.push(cap([r], y0 + h, '#3e444a'), ...band(r, y0 + h - 0.5, y0 + h + 0.15, 0.7, BLUE), cap([offset(r, 0.7)], y0 + h - 0.5, '#c9d2d6', true));
  }
  const mat = gridMaterial({ cell: [2.4, 3.55], glass: [0.98, 0.62], frameHex: '#d7e2e6', glassHex: '#35608a', lit: 0.45 });
  res.object.add(new THREE.Mesh(merge(S), args.solidMat), new THREE.Mesh(merge(G), mat));
  return { object: res.object, solids, hollow: true };
}
