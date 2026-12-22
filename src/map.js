// map.js: the minimap and the full map. The whole campus is painted once into an offscreen canvas from the same
// data and palette as the ground; each frame the minimap only blits a rotated crop of it, plus markers.
import { palette } from './look.js';
import { toPts } from './geom.js';

export function createMap({ data, field, mini, big, edge = null }) {
  const ppm = matchMedia('(pointer: coarse)').matches ? 0.6 : 1.0; // pixels per metre in the base map
  const W = Math.ceil(field.W * ppm), D = Math.ceil(field.D * ppm);
  const base = document.createElement('canvas'); base.width = W; base.height = D;
  const c = base.getContext('2d');
  const X = x => (x - field.x0) * ppm, Z = z => (z - field.z0) * ppm;
  const ring = r => { c.moveTo(X(r[0][0]), Z(r[0][1])); for (const p of r) c.lineTo(X(p[0]), Z(p[1])); c.closePath(); };
  const line = pts => { c.moveTo(X(pts[0][0]), Z(pts[0][1])); for (const q of pts) c.lineTo(X(q[0]), Z(q[1])); };
  c.fillStyle = '#a9c08a'; c.fillRect(0, 0, W, D);
  const col = { grass: '#93bd6c', park: '#8fbb68', wood: '#6f9d55', pitch: '#86bf61', court: '#c98a63', paving: '#d7d1c4', water: '#6aa3b3' };
  for (const k of ['grass', 'park', 'wood', 'pitch', 'court', 'paving', 'water']) {
    for (const a of data.areas) if (a.k === k) { c.fillStyle = a.tone || col[k]; c.beginPath(); a.rings.map(toPts).forEach(ring); c.fill('evenodd'); }
  }
  c.lineCap = c.lineJoin = 'round';
  c.strokeStyle = col.water;
  for (const w of data.waterways || []) { c.lineWidth = w.w * ppm; c.beginPath(); line(toPts(w.p)); c.stroke(); }
  for (const k of ['walk', 'road', 'cycle', 'path', 'steps']) {
    c.strokeStyle = { walk: '#dcd6ca', road: '#f4f1ea', cycle: '#d98b7d', path: '#e9e4d8', steps: '#e9e4d8' }[k];
    for (const p of data.paths) if (p.k === k) { c.lineWidth = Math.max(1, p.w * ppm * (k === 'road' ? 1.1 : 1)); c.beginPath(); line(toPts(p.p)); c.stroke(); }
  }
  c.strokeStyle = '#6d6f73'; c.lineWidth = Math.max(1.5, 2.5 * ppm);
  for (const t of data.tram || []) { c.beginPath(); line(toPts(t.p)); c.stroke(); }
  c.fillStyle = '#b9b2a6'; c.strokeStyle = '#8f887c'; c.lineWidth = 1;
  for (const b of data.buildings) { c.beginPath(); b.rings.map(toPts).forEach(ring); c.fill('evenodd'); c.stroke(); }
  if (edge) { // beyond the edge of campus the map is faded
    c.fillStyle = 'rgba(236,238,228,.55)'; c.beginPath(); c.rect(0, 0, W, D); ring(edge); c.fill('evenodd');
    c.strokeStyle = 'rgba(12,35,64,.55)'; c.lineWidth = 2.5 * ppm; c.setLineDash([9 * ppm, 6 * ppm]); c.beginPath(); ring(edge); c.stroke(); c.setLineDash([]);
  }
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

  function drawMarker(ctx, m, k, room = 1e9) { // room: canvas pixels left to the right of the marker
    ctx.lineWidth = 2.5 * k;
    if (m.kind === 'landmark') {
      ctx.fillStyle = m.done ? '#00A6D6' : '#ffffff'; ctx.strokeStyle = '#0C2340';
      ctx.beginPath(); ctx.arc(0, 0, 8 * k, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      if (m.label) { ctx.font = `600 ${13 * k}px Segoe UI, Roboto, sans-serif`; ctx.fillStyle = '#0C2340'; ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 4 * k; const w = ctx.measureText(m.label).width, tx = 12 * k + w > room ? -12 * k - w : 12 * k; ctx.strokeText(m.label, tx, 5 * k); ctx.fillText(m.label, tx, 5 * k); }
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

  // street names for the big map: one label per named road, at the middle of its longest stretch
  const named = new Map();
  for (const p of data.paths) {
    if (!p.name || p.k !== 'road') continue;
    const pts = toPts(p.p); let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (L > 60 && (!named.has(p.name) || named.get(p.name).L < L)) named.set(p.name, { L, pts });
  }
  const labels = [...named].map(([name, { L, pts }]) => { // the point halfway along, and the direction there
    let d = L / 2;
    for (let i = 1; i < pts.length; i++) {
      const s = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (d <= s) { const f = d / s; return { name, x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, z: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f, a: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) }; }
      d -= s;
    }
    return null;
  }).filter(Boolean);
  // the nearest named street to a point (for the minimap)
  const streetNear = (x, z, max = 25) => {
    let best = null, bd = max;
    for (const p of data.paths) {
      if (!p.name) continue;
      const pts = toPts(p.p);
      for (let i = 1; i < pts.length; i++) {
        const [ax, az] = pts[i - 1], [bx, bz] = pts[i], dx = bx - ax, dz = bz - az, L2 = dx * dx + dz * dz || 1;
        const t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / L2)), d = Math.hypot(x - ax - dx * t, z - az - dz * t);
        if (d < bd) { bd = d; best = p.name; }
      }
    }
    return best;
  };

  const bc = big.getContext('2d');
  let view = null; // the big map's last transform, for clicks
  function drawBig(p, markers) {
    // portrait screens get a portrait map (Mekelpark running up the screen), landscape ones a landscape map
    const portrait = big.clientHeight > big.clientWidth * 1.05 || innerWidth < innerHeight * 0.9;
    const bw = big.width = portrait ? 1000 : 1600, bh = big.height = portrait ? 1500 : 1000;
    // never taller than the panel leaves room for (the legend sits below): keeps clicks mapped 1:1, no letterboxing
    big.style.width = `min(100%, ${Math.floor(Math.max(200, innerHeight * 0.86 - 140) * bw / bh)}px)`;
    // fit the campus to the canvas: from Architecture in the north to the reactor and the labs in the south, along
    // the line of the Mekelpark (centre in metres, length along that line, width across it)
    const core = { x: 92, z: 178, along: 2150, across: 960 };
    const rot = portrait ? 0.41 : -Math.PI / 2 + 0.41;   // turn so Mekelpark runs along the long side of the screen
    const k = Math.min(bw / ((portrait ? core.across : core.along) * ppm), bh / ((portrait ? core.along : core.across) * ppm));
    bc.fillStyle = '#a9c08a'; bc.fillRect(0, 0, bw, bh);
    bc.save();
    bc.translate(bw / 2, bh / 2); bc.rotate(rot);
    bc.scale(k, k);
    bc.translate(-X(core.x), -Z(core.z));
    view = bc.getTransform();
    bc.drawImage(base, 0, 0);
    // street names, upright, skipping any that would collide with one already drawn
    const placed = [];
    for (const l of labels) {
      const q = view.transformPoint(new DOMPoint(X(l.x), Z(l.z)));
      if (q.x < 40 || q.y < 30 || q.x > bw - 40 || q.y > bh - 30 || placed.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 110)) continue;
      placed.push(q);
      let ang = l.a + rot; while (ang > Math.PI / 2) ang -= Math.PI; while (ang < -Math.PI / 2) ang += Math.PI;
      bc.save(); bc.setTransform(1, 0, 0, 1, q.x, q.y); bc.rotate(ang);
      bc.font = '600 17px Segoe UI, Roboto, sans-serif'; bc.textAlign = 'center'; bc.textBaseline = 'middle';
      bc.lineWidth = 4; bc.strokeStyle = 'rgba(255,255,255,.9)'; bc.strokeText(l.name, 0, 0); bc.fillStyle = '#44494f'; bc.fillText(l.name, 0, 0);
      bc.restore();
    }
    for (const m of markers) { bc.save(); bc.translate(X(m.x), Z(m.z)); bc.rotate(-rot); drawMarker(bc, m, 1.6 / k, (bw - 8 - view.transformPoint(new DOMPoint(X(m.x), Z(m.z))).x) / k); bc.restore(); }
    bc.save(); bc.translate(X(p.x), Z(p.z)); bc.rotate(-p.yawPlayer); bc.scale(2 / k, 2 / k);
    bc.fillStyle = '#fff'; bc.strokeStyle = '#0C2340'; bc.lineWidth = 3;
    bc.beginPath(); bc.moveTo(0, -12); bc.lineTo(8, 9); bc.lineTo(0, 4); bc.lineTo(-8, 9); bc.closePath(); bc.stroke(); bc.fill();
    bc.restore();
    bc.restore();
    bc.fillStyle = 'rgba(12,35,64,.75)'; bc.font = '600 15px Segoe UI, Roboto, sans-serif';
    bc.fillText('N', 18, 30); bc.save(); bc.translate(24, 50); bc.rotate(rot); bc.fillRect(-1.5, -14, 3, 18); bc.restore();
  }
  // a click on the big map (CSS pixels within the canvas) to map metres, or null before it was drawn
  function bigToWorld(cssX, cssY) {
    if (!view) return null;
    const sx = big.width / big.clientWidth, sy = big.height / big.clientHeight;
    const q = view.inverse().transformPoint(new DOMPoint(cssX * sx, cssY * sy));
    return [q.x / ppm + field.x0, q.y / ppm + field.z0];
  }
  return { drawMini, drawBig, bigToWorld, streetNear, base };
}
