// ground.js: paint land cover into one canvas texture that the terrain shader samples in world space.
//
// Order (later paints over earlier): base ground, lawns and parks, woods, pitches, paving, then water is CUT OUT
// (alpha 0, after a darker bank stroke) so the terrain shader can discard it and the water surface below shows
// through; then roads, cycle paths (Dutch red), footpaths and steps as round-capped strokes, which also bridge water.
//
// A coarse mask (1 px per metre) answers three questions for the rest of the game:
//   blocked(x, z)  no trees here (paths, roads, water, pitches, paving)
//   water(x, z)    open water (the player cannot walk in; ducks swim)
//   grass(x, z)    lawn or park (grass tufts, sitting on the grass, geese grazing)
import * as THREE from 'three';
import { palette } from './look.js';
import { toPts, rng } from './geom.js';
import { cornerFan } from './junctions.js';

const LAND = ['grass', 'park', 'wood', 'pitch', 'court', 'paving']; // court: a sports ground with its own surface (sports/courts.js)

function shapes(data) {
  const water = data.areas.filter(a => a.k === 'water').map(a => a.rings.map(toPts));
  return { water, ways: data.waterways || [], bridges: data.bridges || [] };
}

function paintAll(ctx, data, field, s, mode, crisp = false) {
  const { x0, z0 } = field, X = x => (x - x0) * s, Z = z => (z - z0) * s;
  const ring = r => { ctx.moveTo(X(r[0][0]), Z(r[0][1])); for (const p of r) ctx.lineTo(X(p[0]), Z(p[1])); ctx.closePath(); };
  const line = pts => { ctx.moveTo(X(pts[0][0]), Z(pts[0][1])); for (const q of pts) ctx.lineTo(X(q[0]), Z(q[1])); };
  const { water, ways, bridges } = shapes(data);
  ctx.lineCap = ctx.lineJoin = 'round';

  // land cover
  for (const k of LAND) {
    if (mode === 'mask' && !['pitch', 'court', 'paving'].includes(k)) continue;
    if (mode === 'grass' && !['grass', 'park', 'pitch'].includes(k)) continue;
    ctx.fillStyle = mode === 'color' ? palette[k] : mode === 'mask' ? '#f00' : '#fff';
    for (const a of data.areas) if (a.k === k) { ctx.beginPath(); a.rings.map(toPts).forEach(ring); ctx.fill('evenodd'); }
  }
  const tram = (data.tram || []).map(t => toPts(t.p));
  if (mode === 'grass') { // paths, tram tracks and water are not lawn
    ctx.fillStyle = ctx.strokeStyle = '#000';
    for (const a of data.areas) if (a.k === 'court' || a.k === 'paving') { ctx.beginPath(); a.rings.map(toPts).forEach(ring); ctx.fill('evenodd'); }
    for (const t of tram) { ctx.lineWidth = 4 * s; ctx.beginPath(); line(t); ctx.stroke(); }
    for (const a of water) { ctx.beginPath(); a.forEach(ring); ctx.fill('evenodd'); }
    for (const w of ways) { ctx.lineWidth = (w.w + 1) * s; ctx.beginPath(); line(toPts(w.p)); ctx.stroke(); }
    for (const p of data.paths) { ctx.lineWidth = (p.w + 0.6) * s; ctx.beginPath(); line(toPts(p.p)); ctx.stroke(); }
    for (const c of data.joints?.corners || []) { ctx.lineWidth = 0.6 * s; ctx.beginPath(); ring(cornerFan(c)); ctx.fill(); ctx.stroke(); }
    for (const p of data.platforms || []) { const r = toPts(p.rings[0]); ctx.lineWidth = 1 * s; ctx.beginPath(); ring(r); ctx.fill(); ctx.stroke(); } // tram platforms
    return;
  }

  // water: a bank stroke, then the cut
  if (mode === 'color') {
    ctx.strokeStyle = palette.bank;
    ctx.lineWidth = 1.6 * s;
    for (const a of water) { ctx.beginPath(); a.forEach(ring); ctx.stroke(); }
    for (const w of ways) { ctx.lineWidth = (w.w + 1.6) * s; ctx.beginPath(); line(toPts(w.p)); ctx.stroke(); }
    ctx.globalCompositeOperation = 'destination-out';
  }
  ctx.fillStyle = ctx.strokeStyle = mode === 'color' ? '#000' : '#0f0';
  for (const a of water) { ctx.beginPath(); a.forEach(ring); ctx.fill('evenodd'); }
  for (const w of ways) { ctx.lineWidth = w.w * s; ctx.beginPath(); line(toPts(w.p)); ctx.stroke(); }
  ctx.globalCompositeOperation = 'source-over';

  // bridges and paths (they overwrite water: a path across a canal is a bridge)
  // close up, surfaces.js draws every road and path sharply; under them the painted lawn just runs on (no smeared rim),
  // so here they only fill what the water was cut out of
  if (mode === 'color' && crisp) ctx.globalCompositeOperation = 'destination-over';
  ctx.fillStyle = mode === 'color' ? palette.paving : '#f00';
  for (const b of bridges) { ctx.beginPath(); b.map(toPts).forEach(ring); ctx.fill('evenodd'); }
  for (const a of data.areas) if (a.k === 'paving') { ctx.beginPath(); a.rings.map(toPts).forEach(ring); ctx.fill('evenodd'); } // a ditch runs on under a square
  for (const k of ['walk', 'road', 'path', 'cycle', 'steps']) {
    for (const p of data.paths) if (p.k === k) {
      const pts = toPts(p.p);
      if (mode === 'color' && k === 'road') { // a thin kerb under the road
        if (!crisp) { ctx.strokeStyle = '#a9a59c'; ctx.lineWidth = (p.w + 0.6) * s; ctx.beginPath(); line(pts); ctx.stroke(); }
      }
      ctx.strokeStyle = mode === 'color' ? palette[k] : '#f00';
      if (mode === 'mask') { // no trees within 0.75 m of a path; over water you can stand on the edge of the bridge, no further
        ctx.globalCompositeOperation = 'lighter'; ctx.lineWidth = (p.w + 1.5) * s; ctx.beginPath(); line(pts); ctx.stroke(); ctx.globalCompositeOperation = 'source-over';
      }
      ctx.lineWidth = (p.w + (mode === 'mask' ? 0.8 : 0)) * s;
      ctx.beginPath(); line(pts); ctx.stroke();
    }
  }
  if (mode === 'mask') { ctx.fillStyle = ctx.strokeStyle = '#f00'; ctx.lineWidth = 1.5; for (const c of data.joints?.corners || []) { ctx.beginPath(); ring(cornerFan(c)); ctx.fill(); ctx.stroke(); } }
  ctx.strokeStyle = mode === 'color' ? '#b3aea4' : '#f00'; // tram track beds
  ctx.globalCompositeOperation = 'source-over';
  for (const t of tram) { ctx.lineWidth = (mode === 'mask' ? 5 : crisp ? 2.4 : 3.6) * s; ctx.beginPath(); line(t); ctx.stroke(); }
}

export function paintGround(data, field, renderer, { max = 1e9, masks = true } = {}) {
  const maxTex = Math.min(max, renderer.capabilities.maxTextureSize, matchMedia('(pointer: coarse)').matches ? 4096 : 8192);
  const s = Math.min(2, maxTex / Math.max(field.W, field.D)); // pixels per metre
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(field.W * s); canvas.height = Math.ceil(field.D * s);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = palette.ground; ctx.fillRect(0, 0, canvas.width, canvas.height);
  // big soft colour patches under everything: lawns are never one flat fill
  const r = rng(1);
  for (let i = 0; i < canvas.width * canvas.height / 14000; i++) {
    const x = r() * canvas.width, y = r() * canvas.height, rad = (10 + r() * 40) * s;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, r() < 0.5 ? 'rgba(70,90,20,0.10)' : 'rgba(200,215,120,0.10)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  paintAll(ctx, data, field, s, 'color', masks);
  // the same soft patches over the lawns (paths keep theirs clean)
  ctx.globalCompositeOperation = 'source-atop';
  for (let i = 0; i < canvas.width * canvas.height / 16000; i++) {
    const x = r() * canvas.width, y = r() * canvas.height, rad = (6 + r() * 26) * s;
    const g = ctx.createRadialGradient(x, y, 0, x, y, rad);
    g.addColorStop(0, r() < 0.5 ? 'rgba(40,60,10,0.07)' : 'rgba(230,240,170,0.06)'); g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g; ctx.fillRect(x - rad, y - rad, rad * 2, rad * 2);
  }
  ctx.globalCompositeOperation = 'source-over';
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());

  if (!masks) return { texture: tex, canvas };

  // masks, 1 px per metre: R = no trees, G = water; a second canvas for lawn
  const W = Math.ceil(field.W), D = Math.ceil(field.D);
  const m = document.createElement('canvas'); m.width = W; m.height = D;
  const mc = m.getContext('2d', { willReadFrequently: true });
  paintAll(mc, data, field, 1, 'mask');
  const px = mc.getImageData(0, 0, W, D).data;
  const g = document.createElement('canvas'); g.width = W; g.height = D;
  const gc = g.getContext('2d', { willReadFrequently: true });
  gc.fillStyle = '#000'; gc.fillRect(0, 0, W, D);
  paintAll(gc, data, field, 1, 'grass');
  const gp = gc.getImageData(0, 0, W, D).data;
  const bits = new Uint8Array(W * D); // bit 0 no trees, bit 1 water, bit 2 lawn
  for (let i = 0; i < W * D; i++) bits[i] = (px[i * 4] > 127 ? 1 : 0) | (px[i * 4 + 1] > 127 ? 3 : 0) | (gp[i * 4] > 127 ? 4 : 0);
  const at = (x, z) => {
    const i = Math.floor(x - field.x0), j = Math.floor(z - field.z0);
    return i < 0 || j < 0 || i >= W || j >= D ? 1 : bits[j * W + i];
  };
  m.width = m.height = g.width = g.height = 1; // free the canvases
  return {
    texture: tex, canvas,
    blocked: (x, z) => (at(x, z) & 1) !== 0,
    water: (x, z) => (at(x, z) & 2) !== 0,
    grass: (x, z) => (at(x, z) & 4) !== 0,
  };
}
