// outer.js: the city that goes on beyond the walkable map (data/outer.json, baked by tools/fetch_outer.py): streets,
// canals, fields and woods painted on a second, coarser ground texture, its buildings in a plain form, its woods as
// simple trees, and the two church towers everybody in Delft steers by. Only to look at: nobody can walk there.
import * as THREE from 'three';
import { paintGround } from './ground.js';
import { buildBuildings } from './buildings.js';
import { buildTrees } from './trees.js';
import { solidMaterial } from './look.js';
import { std, merge } from './landmarks/kit.js';
import { toPts, Grid } from './geom.js';

// Nieuwe Kerk (109 m, stone and dark stages under a spire) and the Oude Kerk (75 m, leaning, four corner turrets)
const CHURCH = { w227924236: { h: 14, roof: 27, tower: 'new' }, w239895200: { h: 13, roof: 24, tower: 'old' } };

// its ground: painted first, so the graphics card can take it in while everything else is being built
export function paintOuter({ outer, data, renderer, coarse = false }) {
  const [x0, z0, x1, z1] = outer.rect, field = { x0, z0, W: x1 - x0, D: z1 - z0 };
  const all = { areas: [...outer.areas, ...data.areas], paths: [...outer.paths, ...data.paths], waterways: [...data.waterways, ...outer.waterways], tram: data.tram, bridges: data.bridges };
  return paintGround(all, field, renderer, { max: coarse ? 2048 : 4096, masks: false }).texture;
}

export function buildOuter({ outer, texture, heightAt, coarse = false }) {
  const [x0, z0, x1, z1] = outer.rect, group = new THREE.Group();
  const houses = { ...outer, parts: [], paths: [], buildings: outer.buildings.filter(b => !CHURCH[b.id]) };
  if (coarse) houses.buildings = houses.buildings.filter((b, i) => b.h > 16 || i % 2 === 0 || b.rings[0].length > 16); // phones: thinned out, it is far away
  const b = buildBuildings(houses, heightAt, new Set(), { lite: true, chunk: 700 }); group.add(b.group);
  const open = { blocked: () => false, water: () => false }, trees = buildTrees({ areas: outer.areas.filter(a => a.k === 'wood'), trees: coarse ? [] : outer.trees }, heightAt, { grid: new Grid(64) }, open, { nearLod: 0, midLod: 0, step: coarse ? 24 : 13, cell: 700 });
  group.add(trees.group);

  const S = [];
  for (const c of outer.buildings) {
    const k = CHURCH[c.id]; if (!k) continue; const r = toPts(c.rings[0]); let best = null; // the long axis of the nave
    for (let i = 0; i < r.length; i++) { const a = r[i], q = r[(i + 1) % r.length], L = Math.hypot(q[0] - a[0], q[1] - a[1]); if (!best || L > best.L) best = { L, ux: (q[0] - a[0]) / L, uz: (q[1] - a[1]) / L }; }
    let { ux, uz } = best; if (ux < 0) { ux = -ux; uz = -uz; } // west to east
    const s = r.map(p => p[0] * ux + p[1] * uz), t = r.map(p => -p[0] * uz + p[1] * ux), s0 = Math.min(...s), s1 = Math.max(...s), t0 = Math.min(...t), t1 = Math.max(...t), yaw = Math.atan2(-uz, ux), y = heightAt(r[0][0], r[0][1]);
    const at = (g, sv, tv, yv) => g.rotateY(yaw).translate(ux * sv - uz * tv, y + yv, uz * sv + ux * tv), add = (g, sv, tv, yv, hex) => S.push(std(at(g, sv, tv, yv), hex)), tm = (t0 + t1) / 2, L = s1 - s0, W = Math.min(26, (t1 - t0) * 0.6);
    const roof = (len, w, rise, sv, tv, base, turn = 0) => { const g = new THREE.CylinderGeometry(0.001, w / 2 * Math.SQRT2, rise, 4, 1).rotateY(Math.PI / 4).scale(len / w, 1, 1); add(turn ? g.rotateY(Math.PI / 2) : g, sv, tv, base + rise / 2, '#4c535b'); };
    add(new THREE.BoxGeometry(L * 0.92, k.h, W), s0 + L * 0.54, tm, k.h / 2, '#a08a74'); roof(L * 0.92, W, k.roof - k.h, s0 + L * 0.54, tm, k.h); add(new THREE.BoxGeometry(W * 0.62, k.h, t1 - t0), s0 + L * 0.62, tm, k.h / 2, '#a08a74'); roof(t1 - t0, W * 0.62, k.roof - k.h - 2, s0 + L * 0.62, tm, k.h, 1);
    const T = [], tw = (g, h, hex) => T.push(std(g.translate(0, h, 0), hex));
    if (k.tower === 'new') { for (const [h0, h1, w, c1] of [[0, 34, 11.5, '#b7a48c'], [34, 50, 10, '#a8977f'], [50, 66, 8, '#5b5a58'], [66, 78, 6.2, '#4c4d4e']]) { tw(new THREE.BoxGeometry(w, h1 - h0, w), (h0 + h1) / 2, c1); tw(new THREE.BoxGeometry(w + 0.9, 0.9, w + 0.9), h1, '#cdbfa8'); for (const a of [-1, 1]) for (const b2 of [-1, 1]) tw(new THREE.ConeGeometry(0.7, 5, 4).translate(a * w / 2, 0, b2 * w / 2), h1 + 2.6, '#8c8375'); for (const a of [0, 1]) tw(new THREE.BoxGeometry(a ? w + 0.1 : 2, (h1 - h0) * 0.6, a ? 2 : w + 0.1), (h0 + h1) / 2 + 1, '#2e3135'); } tw(new THREE.ConeGeometry(4.2, 31, 8), 93.5, '#3b4147'); }
    else { tw(new THREE.BoxGeometry(12, 44, 12), 22, '#8d6f5c'); tw(new THREE.BoxGeometry(12.8, 1, 12.8), 44, '#b7a48c'); for (const a of [0, 1]) for (const o of [-2.4, 2.4]) tw(new THREE.BoxGeometry(a ? 12.1 : 1.8, 22, a ? 1.8 : 12.1).translate(a ? 0 : o, 0, a ? o : 0), 27, '#33302e'); tw(new THREE.ConeGeometry(6.2, 29, 8), 59, '#454c53'); for (const a of [-1, 1]) for (const b2 of [-1, 1]) tw(new THREE.ConeGeometry(2, 14, 8).translate(a * 4.8, 0, b2 * 4.8), 51, '#454c53'); }
    const lean = k.tower === 'old' ? 0.026 : 0; for (const g of T) S.push(at(lean ? g.rotateZ(lean) : g, s0 + (k.tower === 'new' ? 4 : 6), tm, 0));
  }
  if (S.length) group.add(new THREE.Mesh(merge(S), solidMaterial()));
  group.traverse(o => { if (o.isMesh && !o.isInstancedMesh) o.geometry.computeBoundingSphere(); o.castShadow = false; });
  return { group, texture, rect: [x0, z0, x1 - x0, z1 - z0], update: (cam, far) => trees.update(cam, far), stats: { buildings: b.stats, trees: trees.stats } };
}
