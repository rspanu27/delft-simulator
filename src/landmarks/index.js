// landmarks/index.js: the hand-built landmarks, keyed by the OSM id of the map building each one replaces. The
// extruded building with that id is skipped (buildings.js). A builder returns { object, rings?, solids?, surface? }:
//   rings    replaces the footprint used for collision (e.g. the Aula: you can walk under the overhang)
//   solids   extra collision blocks { rings, base, top } (the Library cone, the Aula's raised box)
//   hollow   the footprint itself stops nobody, only the solids do (on columns, or drawn part by part)
//   surface  (x, z) => height or null: walkable ground over the footprint (the Library's grass roof)
// and for a building you can walk into also: indoors(x, y, z) (is this spot inside?), update(camera, player or null, dt),
// seats and people (inside.js makes them).
import * as THREE from 'three';
import { solidMaterial } from '../look.js';
import { hollow } from '../geom.js';
import eemcs from './eemcs.js';
import library from './library.js';
import aula, { WALKWAY as AULA_WAY } from './aula.js';
import { at as aulaAt } from './aulaplan.js';
import echo, { at, WALKWAY } from './echo.js';
import x, { culture } from './x.js';
import ide from './ide.js';
import citg from './citg.js';
import skybridge, { aulaBridge, labBridge } from './skybridge.js';
import threeme from './threeme.js';
import bkcity, { at as inBK, eastHall, southHall, boilerHouse } from './bkcity.js';
import { WAYS } from './bkplan.js';
import pulse from './pulse.js';
import { at as inPulse, WALKWAY as PULSEWAY } from './pulseplan.js';
import appsci from './appsci.js';
import aerospace from './aerospace.js';
import { fellowship, hangar, simona, speedlab, catalysis, physicsSouth, reactor, proton, garage } from './south.js';
import sw2low from './sw2.js';
import { tpm, mining, greenhouses, roundTower, pleated, darkBlock, gridTower, flux, nanolab, bouwcampus, ridge } from './campus.js';

export const LANDMARKS = {
  w551121051: { key: 'eemcs', build: eemcs },
  w60302729: { key: 'library', build: library },
  w44383989: { key: 'aula', build: aula },
  w910108086: { key: 'appsci', build: aulaBridge, part: true },
  w404284711: { key: 'nanolab', build: labBridge, part: true },
  w886526035: { key: 'echo', build: echo },
  w779656995: { key: 'x', build: x },
  w44385979: { key: 'x', build: culture, part: true },
  w775124204: { key: 'ide', build: ide },
  w253721837: { key: 'citg', build: citg },
  w968533578: { key: 'citg', build: skybridge, part: true },
  w968533580: { key: 'citg', build: skybridge, part: true },
  r3400150: { key: 'threeme', build: threeme },
  w44383236: { key: 'bk', build: bkcity },
  w253723359: { key: 'bk', build: eastHall, part: true },
  w253724106: { key: 'bk', build: southHall, part: true },
  w44383240: { key: 'bk', build: boilerHouse, part: true },
  w385279659: { key: 'pulse', build: pulse },
  w720565367: { key: 'appsci', build: appsci },
  w531561222: { key: 'aerospace', build: aerospace },
  w68512537: { key: 'fellowship', build: fellowship },
  r7641905: { key: 'hangar', build: hangar },
  w158716548: { key: 'simona', build: simona },
  w417081438: { key: 'speedlab', build: speedlab },
  w417081436: { key: 'speedlab', build: speedlab, part: true },
  w580160026: { key: 'catalysis', build: catalysis },
  r17019962: { key: 'physicssouth', build: physicsSouth },
  r3399096: { key: 'reactor', build: reactor },
  w511756730: { key: 'proton', build: proton },
  w444296923: { key: 'garage', build: garage },
  w641671605: { key: 'tpm', build: tpm },
  r3400151: { key: 'mining', build: mining },
  w44383140: { key: 'garden', build: greenhouses },
  w44385418: { key: 'balpol1', build: roundTower },
  w44385420: { key: 'balpol2', build: roundTower },
  w238333092: { key: 'balpol3', build: pleated },
  w1239342451: { key: 'balpol4', build: darkBlock },
  w455235679: { key: 'sw2', build: gridTower },
  w478272029: { key: 'sw2', build: sw2low, part: true },
  w1147063317: { key: 'flux', build: flux },
  w124259673: { key: 'nanolab', build: nanolab },
  w253722355: { key: 'bouwcampus', build: bouwcampus },
  w44384223: { key: 'ridge', build: ridge },
};

// The ways through buildings you can walk into: students take them like any other path. Points lie more than 2.5 m apart
// (route.js skips one that is closer), with a straight run up to each door.
export const HALLWAYS = [
  { id: 'echo-hall', w: 3, line: WALKWAY.map(q => at(...q)) }, // Echo
  { id: 'aula-hall', w: 3, line: AULA_WAY.map(q => aulaAt(...q)) }, // the Aula: in under the auditorium, through the hall and the restaurant, out toward the Library
  { id: 'pulse-hall', w: 3, line: PULSEWAY.map(q => inPulse(...q)) }, // Pulse, from the square to the road behind it
  ...WAYS.map(w => ({ id: w.id, w: 2, line: w.line.map(q => inBK(...q)) })), // BK City: along its street, and through the model hall
];

export function buildLandmarks(records, heightAt, coarse = false) {
  const solidMat = solidMaterial(), group = new THREE.Group(), built = [], solids = [], surfaces = [], stairs = [], halls = [], byKey = {};
  for (const rec of records) {
    const L = LANDMARKS[rec.id];
    if (!L) continue;
    try {
      const res = L.build({ building: rec, heightAt, solidMat, coarse });
      res.object.name = `landmark:${L.key}`;
      res.object.traverse(o => { if (o.isMesh) o.geometry.computeBoundingSphere(); });
      group.add(res.object);
      if (res.rings) rec.rings = res.rings; if (res.hollow) hollow(rec);
      for (const s of res.solids || []) solids.push(s);
      if (res.surface) { rec.walkable = true; surfaces.push(res.surface); }
      if (res.steps) stairs.push(res.steps); // stairs up to a door: the building itself stays closed
      if (res.indoors) halls.push(res);
      if (!L.part) byKey[L.key] = { rec, res };
      built.push(L.key);
    } catch (e) { console.warn(`landmark ${L.key} (${rec.id}) failed to build:`, e); }
  }
  surfaces.push(...stairs);
  let triangles = 0, drawCalls = 0;
  group.traverse(o => { if (o.isMesh) { drawCalls++; const g = o.geometry; triangles += (g.index ? g.index.count : g.attributes.position.count) / 3; } });
  return { group, solids, surfaces, halls, byKey, stats: { landmarks: built, drawCalls, triangles: Math.round(triangles) } };
}
