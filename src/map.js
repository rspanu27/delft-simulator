// map.js: the minimap and the full map. The whole campus is painted once into an offscreen canvas from the same
// data and palette as the ground; each frame the minimap only blits a rotated crop of it, plus markers.
import { palette } from './look.js';
import { toPts } from './geom.js';

export function createMap({ data, field, mini, big }) {
  const ppm = matchMedia('(pointer: coarse)').matches ? 0.6 : 1.0; // pixels per metre in the base map
  const W = Math.ceil(field.W * ppm), D = Math.ceil(field.D * ppm);
  const base = document.createElement('canvas'); base.width = W; base.height = D;
  const c = base.getContext('2d');
  const X = x => (x - field.x0) * ppm, Z = z => (z - field.z0) * ppm;
  const ring = r => { c.moveTo(X(r[0][0]), Z(r[0][1])); for (const p of r) c.lineTo(X(p[0]), Z(p[1])); c.closePath(); };
  const line = pts => { c.moveTo(X(pts[0][0]), Z(pts[0][1])); for (const q of pts) c.lineTo(X(q[0]), Z(q[1])); };
  c.fillStyle = '#a9c08a'; c.fillRect(0, 0, W, D);
  const col = { grass: '#93bd6c', park: '#8fbb68', wood: '#6f9d55', pitch: '#86bf61', paving: '#d7d1c4', water: '#6aa3b3' };
  for (const k of ['grass', 'park', 'wood', 'pitch', 'paving', 'water']) {
    c.fillStyle = col[k];
    for (const a of data.areas) if (a.k === k) { c.beginPath(); a.rings.map(toPts).forEach(ring); c.fill('evenodd'); }
  }
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = col.water;
  for (const w of data.waterways || []) { c.lineWidth = w.w * ppm; c.beginPath(); line(toPts(w.p)); c.stroke(); }
  for (const k of ['road', 'cycle', 'path', 'steps']) {
    c.strokeStyle = { road: '#f4f1ea', cycle: '#d98b7d', path: '#e9e4d8', steps: '#e9e4d8' }[k];
    for (const p of data.paths) if (p.k === k) { c.lineWidth = Math.max(1, p.w * ppm * (k === 'road' ? 1.1 : 1)); c.beginPath(); line(toPts(p.p)); c.stroke(); }
  }
  c.strokeStyle = '#6d6f73'; c.lineWidth = Math.max(1.5, 2.5 * ppm);
  for (const t of data.tram || []) { c.beginPath(); line(toPts(t.p)); c.stroke(); }
  c.fillStyle = '#b9b2a6'; c.strokeStyle = '#8f887c'; c.lineWidth = 1;
  for (const b of data.buildings) { c.beginPath(); b.rings.map(toPts).forEach(ring); c.fill('evenodd'); c.stroke(); }
  void palette;

  const mc = mini.getContext('2d'), S = mini.width;
  function drawMini(p, yaw, markers) {
    const zoom = 1.25 / ppm; // canvas px per base px
    mc.save();
    mc.fillStyle = '#a9c08a'; mc.fillRect(0, 0, S, S);
    mc.translate(S / 2, S / 2);
    mc.rotate(yaw);
    mc.scale(zoom, zoom);
    mc.translate(-X(p.x), -Z(p.z));
    mc.drawImage(base, 0, 0);
    for (const m of markers) {
      mc.save(); mc.translate(X(m.x), Z(m.z)); mc.rotate(-yaw); mc.scale(1 / zoom, 1 / zoom);
      drawMarker(mc, m, 1);
      mc.restore();
    }
    mc.restore();
    // the player: an arrow pointing up (the map turns with the camera)
    mc.save(); mc.translate(S / 2, S / 2); mc.rotate(yaw - p.yawPlayer);
    mc.fillStyle = '#fff'; mc.strokeStyle = '#0C2340'; mc.lineWidth = 3;
    mc.beginPath(); mc.moveTo(0, -13); mc.lineTo(9, 10); mc.lineTo(0, 5); mc.lineTo(-9, 10); mc.closePath(); mc.stroke(); mc.fill();
    mc.restore();
  }

  function drawMarker(ctx, m, k) {
    ctx.lineWidth = 2.5 * k;
    if (m.kind === 'landmark') {
      ctx.fillStyle = m.done ? '#00A6D6' : '#ffffff'; ctx.strokeStyle = '#0C2340';
      ctx.beginPath(); ctx.arc(0, 0, 8 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (m.label) { ctx.font = `600 ${13 * k}px Segoe UI, Roboto, sans-serif`; ctx.fillStyle = '#0C2340'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4 * k; ctx.strokeText(m.label, 12 * k, 5 * k); ctx.fillText(m.label, 12 * k, 5 * k); }
    } else if (m.kind === 'sign') {
      ctx.fillStyle = '#0C2340'; ctx.fillRect(-7 * k, -5 * k, 14 * k, 10 * k); ctx.fillStyle = '#00A6D6'; ctx.fillRect(-2 * k, -5 * k, 4 * k, 10 * k);
    } else if (m.kind === 'peer') {
      ctx.fillStyle = '#00A6D6'; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.arc(0, 0, 6 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    } else if (m.kind === 'target' || m.kind === 'trial') {
      ctx.strokeStyle = m.kind === 'target' ? '#ffd24a' : '#00A6D6'; ctx.lineWidth = 4 * k;
      ctx.beginPath(); ctx.arc(0, 0, 9 * k, 0, Math.PI * 2); ctx.stroke();
    } else if (m.kind === 'duck') {
      ctx.fillStyle = '#ffd24a'; ctx.strokeStyle = '#7a5a00'; ctx.beginPath(); ctx.arc(0, 0, 5 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
    }
  }

  const bc = big.getContext('2d');
  function drawBig(p, markers) {
    const bw = big.width, bh = big.height;
    // fit the core campus (not the whole baked area) to the canvas
    const core = { x0: -430, z0: -520, x1: 420, z1: 560 };
    const k = Math.min(bw / ((core.x1 - core.x0) * ppm), bh / ((core.z1 - core.z0) * ppm));
    bc.fillStyle = '#a9c08a'; bc.fillRect(0, 0, bw, bh);
    bc.save();
    bc.translate(bw / 2, bh / 2); bc.rotate(-Math.PI / 2 + 0.41); // turn so Mekelpark runs left-right across the screen
    bc.scale(k, k);
    bc.translate(-X((core.x0 + core.x1) / 2), -Z((core.z0 + core.z1) / 2));
    bc.drawImage(base, 0, 0);
    for (const m of markers) { bc.save(); bc.translate(X(m.x), Z(m.z)); bc.rotate(Math.PI / 2 - 0.41); drawMarker(bc, m, 1.6 / k); bc.restore(); }
    bc.save(); bc.translate(X(p.x), Z(p.z)); bc.rotate(-p.yawPlayer); bc.scale(2 / k, 2 / k);
    bc.fillStyle = '#fff'; bc.strokeStyle = '#0C2340'; bc.lineWidth = 3;
    bc.beginPath(); bc.moveTo(0, -12); bc.lineTo(8, 9); bc.lineTo(0, 4); bc.lineTo(-8, 9); bc.closePath(); bc.stroke(); bc.fill();
    bc.restore();
    bc.restore();
    bc.fillStyle = 'rgba(12,35,64,.75)'; bc.font = '600 15px Segoe UI, Roboto, sans-serif';
    bc.fillText('N', 18, 30); bc.save(); bc.translate(24, 50); bc.rotate(-Math.PI / 2 + 0.41); bc.fillRect(-1.5, -14, 3, 18); bc.restore();
  }
  return { drawMini, drawBig, base };
}
