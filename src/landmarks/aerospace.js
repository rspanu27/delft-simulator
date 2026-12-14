// Aerospace Engineering (Kluyverweg 1).
// From photos (Wikimedia Commons "Kluyverweg 1, Delft" and "TU Delft Faculty of Aerospace Engineering", 6 files):
// a tall white slab of thirteen storeys with continuous blue ribbon windows and a dark plant floor on top, standing on
// low wings and a glazed blue entrance hall with an angled roof, set back from Kluyverweg behind trees.
// Footprint: OSM w531561222; the slab is its 53 m part (w155200359), the low wings its 4 to 12 m parts.
import * as THREE from 'three';
import { walls, cap, band, merge, ccw, frame, gridMaterial, std } from './kit.js';
import { makeParted } from './parted.js';

const TOWER = 'w155200359';
const low = makeParted({
  wall: '#dfe3e6', roof: '#86898c', trim: '#f2f3f3',
  cell: [1.8, 3.6], glass: [0.9, 0.6], frameHex: '#e8ecee', glassHex: '#2f5f8f', lit: 0.4,
  skip: p => p.id === TOWER,
});

export default function aerospace(args) {
  const res = low(args), y0 = args.building.base, S = [], G = [];
  const tp = (args.building.parts || []).find(p => p.id === TOWER);
  if (tp) {
    const r = ccw(tp.rings[0].map(q => [...q])), H = tp.h, plant = H - 4;
    G.push(walls(r, y0, y0 + plant, '#f1f2f0', { gridY: y0 + 0.4 }));   // ribbon windows: wide panes, white spandrels
    S.push(...band(r, y0 + plant, y0 + H, 0.0, '#3b4148'));
    S.push(cap([r], y0 + H, '#5b5f63'));
    S.push(...band(r, y0 + H - 0.1, y0 + H + 0.5, 0.1, '#f1f2f0'));
    // the glazed entrance hall at the slab's foot: a blue glass box with a roof sloping up to the slab
    const F = frame(r), [cx, cz] = F.world(-F.L / 2 + 9, F.W / 2 + 6), yaw = Math.atan2(F.ux, F.uz);
    const hall = new THREE.Shape([new THREE.Vector2(-8, 0), new THREE.Vector2(8, 0), new THREE.Vector2(8, 9), new THREE.Vector2(-8, 6)]);
    const g = new THREE.ExtrudeGeometry(hall, { depth: 12, bevelEnabled: false }).translate(0, 0, -6).rotateY(yaw + Math.PI / 2).translate(cx, y0, cz);
    S.push(std(g, '#3f78ad'));
  }
  const mat = gridMaterial({ cell: [2.4, 3.6], glass: [0.98, 0.5], frameHex: '#f1f2f0', glassHex: '#2d5d8c', lit: 0.45 });
  res.object.add(new THREE.Mesh(merge(S), args.solidMat), new THREE.Mesh(merge(G), mat));
  return { object: res.object };
}
