// map.js: the minimap and the full map. The whole campus is painted once into an offscreen canvas from the same
// data and palette as the ground; each frame the minimap only blits a rotated crop of it, plus markers.
// The full map shows the whole walkable campus. Players zoom in on it (wheel, pinch, buttons) and drag it around; that
// changes nothing but this map. Zoomed in, what is in view is painted once more, in the detail the screen can show.
import { palette } from './look.js';
import { toPts } from './geom.js';

export function createMap({ data, field, mini, big, edge = null }) {
  const ppm = matchMedia('(pointer: coarse)').matches ? 0.6 : 1.0; // pixels per metre in the base map
  const W = Math.ceil(field.W * ppm), D = Math.ceil(field.D * ppm);
  const base = document.createElement('canvas'); base.width = W; base.height = D;
  const X = x => (x - field.x0) * ppm, Z = z => (z - field.z0) * ppm;
  const col = { grass: '#93bd6c', park: '#8fbb68', wood: '#6f9d55', pitch: '#86bf61', court: '#c98a63', paving: '#d7d1c4', water: '#6aa3b3' };
  // paint the campus at s pixels to the metre. X, Z: metres to pixels; all: a box around the whole picture, in pixels;
  // see(points): is this in the picture? thin: how wide the finest lines are
  function paint(c, s, X, Z, all, see = () => true, thin = 1) {
    const ring = r => { c.moveTo(X(r[0][0]), Z(r[0][1])); for (const p of r) c.lineTo(X(p[0]), Z(p[1])); c.closePath(); };
    const line = pts => { c.moveTo(X(pts[0][0]), Z(pts[0][1])); for (const q of pts) c.lineTo(X(q[0]), Z(q[1])); };
    c.fillStyle = '#a9c08a'; c.fillRect(...all);
    for (const k of ['grass', 'park', 'wood', 'pitch', 'court', 'paving', 'water']) {
      for (const a of data.areas) if (a.k === k && see(a.rings[0])) { c.fillStyle = a.tone || col[k]; c.beginPath(); a.rings.map(toPts).forEach(ring); c.fill('evenodd'); }
    }
    c.lineCap = c.lineJoin = 'round';
    c.strokeStyle = col.water;
    for (const w of data.waterways || []) if (see(w.p)) { c.lineWidth = w.w * s; c.beginPath(); line(toPts(w.p)); c.stroke(); }
    for (const k of ['walk', 'road', 'cycle', 'path', 'steps']) {
      c.strokeStyle = { walk: '#dcd6ca', road: '#f4f1ea', cycle: '#d98b7d', path: '#e9e4d8', steps: '#e9e4d8' }[k];
      for (const p of data.paths) if (p.k === k && see(p.p)) { c.lineWidth = Math.max(thin, p.w * s * (k === 'road' ? 1.1 : 1)); c.beginPath(); line(toPts(p.p)); c.stroke(); }
    }
    c.strokeStyle = '#6d6f73'; c.lineWidth = Math.max(1.5 * thin, 2.5 * s);
    for (const t of data.tram || []) if (see(t.p)) { c.beginPath(); line(toPts(t.p)); c.stroke(); }
    c.fillStyle = '#b9b2a6'; c.strokeStyle = '#8f887c'; c.lineWidth = thin;
    for (const b of data.buildings) if (see(b.rings[0])) { c.beginPath(); b.rings.map(toPts).forEach(ring); c.fill('evenodd'); c.stroke(); }
    if (edge) { // beyond the edge of campus the map is faded
      c.fillStyle = 'rgba(236,238,228,.55)'; c.beginPath(); c.rect(...all); ring(edge); c.fill('evenodd');
      c.strokeStyle = 'rgba(12,35,64,.55)'; c.lineWidth = 2.5 * s; c.setLineDash([9 * s, 6 * s]); c.beginPath(); ring(edge); c.stroke(); c.setLineDash([]);
    }
  }
  paint(base.getContext('2d'), ppm, X, Z, [0, 0, W, D]);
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

  // street names for the big map: places along each named road where its name can stand, the middle of its longest
  // stretch first
  const named = new Map();
  for (const p of data.paths) {
    if (!p.name || p.k !== 'road') continue;
    const pts = toPts(p.p); let L = 0; for (let i = 1; i < pts.length; i++) L += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    if (!named.has(p.name)) named.set(p.name, []); named.get(p.name).push({ L, pts });
  }
  const along = (pts, d) => { // the point d metres along, and the direction there
    for (let i = 1; i < pts.length; i++) {
      const s = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
      if (d <= s && s) { const f = d / s; return { x: pts[i - 1][0] + (pts[i][0] - pts[i - 1][0]) * f, z: pts[i - 1][1] + (pts[i][1] - pts[i - 1][1]) * f, a: Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]) }; }
      d -= s;
    }
    return null;
  };
  const labels = [...named].map(([name, ways]) => {
    ways.sort((a, b) => b.L - a.L); const spots = ways[0].L > 60 ? [along(ways[0].pts, ways[0].L / 2)] : [];
    if (spots.length) for (const { L, pts } of ways) for (let d = 30; d < L - 20; d += 60) spots.push(along(pts, d));
    return { name, spots: spots.filter(Boolean) };
  }).filter(l => l.spots.length);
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

  // ---- the big map. Its picture is turned so that the Mekelpark runs along the long side of the screen; u and v are
  // metres along that turned picture, to the right and down
  const bc = big.getContext('2d'), room = big.parentElement, CLOSEST = 5, MARGIN = 35; // CLOSEST: css pixels to the metre, zoomed in all the way
  const turned = [0.41, -Math.PI / 2 + 0.41].map(rot => { // upright and lying: how far the campus reaches
    const cos = Math.cos(rot), sin = Math.sin(rot), us = (edge || [[field.x0, field.z0], [field.x0 + field.W, field.z0 + field.D]]).map(([x, z]) => x * cos - z * sin), vs = (edge || [[field.x0, field.z0], [field.x0 + field.W, field.z0 + field.D]]).map(([x, z]) => x * sin + z * cos);
    return { rot, cos, sin, u0: Math.min(...us) - MARGIN, u1: Math.max(...us) + MARGIN, v0: Math.min(...vs) - MARGIN, v1: Math.max(...vs) + MARGIN };
  });
  let zoom = 1, view = null, sharp = null, settle = 0; // view: how the map lies on the screen now; sharp: the last detailed picture, and the view it was made for
  const span = (lo, hi, reach, half, c) => { const m = (lo + hi) / 2, most = Math.max(0, reach - half); return Math.max(m - most, Math.min(m + most, c)); }; // the middle of the view: never past what the whole map shows
  function aim(u = view?.u, v = view?.v) { // work out the view: as large as the panel leaves room for (the legend sits below)
    const rw = Math.max(200, room.clientWidth), rh = Math.max(200, innerHeight * 0.86 - 140);
    const [up, lie] = turned, fit = () => { const a = { t: up, h: rh, w: Math.min(rw, rh / 1.25) }, b = { t: lie, w: rw, h: Math.min(rh, rw / 1.9) }; for (const q of [a, b]) { q.w = Math.floor(q.w); q.h = Math.floor(q.h); q.k = Math.min(q.w / (q.t.u1 - q.t.u0), q.h / (q.t.v1 - q.t.v0)); } return a.k > b.k ? a : b; };
    const { t, w, h, k: k0 } = fit(), most = Math.max(1, CLOSEST / k0); if (view && view.t !== t) { zoom = 1; sharp = null; }
    zoom = Math.max(1, Math.min(most, zoom)); const k = k0 * zoom;
    view = { t, w, h, k, dpr: Math.min(2, devicePixelRatio || 1), most, u: span(t.u0, t.u1, w / k0 / 2, w / k / 2, u ?? 0), v: span(t.v0, t.v1, h / k0 / 2, h / k / 2, v ?? 0) };
  }
  const toWorld = (px, py) => { const { t, w, h, k, u, v } = view, a = u + (px - w / 2) / k, b = v + (py - h / 2) / k; return [a * t.cos + b * t.sin, b * t.cos - a * t.sin]; };
  const toView = (x, z) => { const { t, w, h, k, u, v } = view; return [(x * t.cos - z * t.sin - u) * k + w / 2, (x * t.sin + z * t.cos - v) * k + h / 2]; };
  function sharpen() { // paint what is in view in full detail; true when there was something to gain
    const { t, w, h, k, dpr, u, v } = view, s = k * dpr; if (s < ppm * 1.15) return false;
    const [x, z] = toWorld(w / 2, h / 2), r = Math.hypot(w, h) / 2 / k, c = sharp?.c || document.createElement('canvas'), R = r * s;
    const see = p => { let x0 = 1e9, x1 = -1e9, z0 = 1e9, z1 = -1e9; for (let i = 0; i < p.length; i += 2) { if (p[i] < x0) x0 = p[i]; if (p[i] > x1) x1 = p[i]; if (p[i + 1] < z0) z0 = p[i + 1]; if (p[i + 1] > z1) z1 = p[i + 1]; } return x1 > x - r - 12 && x0 < x + r + 12 && z1 > z - r - 12 && z0 < z + r + 12; };
    c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); const g = c.getContext('2d'); g.translate(c.width / 2, c.height / 2); g.rotate(t.rot);
    paint(g, s, q => (q - x) * s, q => (q - z) * s, [-R, -R, R * 2, R * 2], see, dpr); sharp = { c, k, u, v }; return true;
  }
  let last = null; // what was drawn last: the player and the markers
  function drawBig(p, markers) {
    last = [p, markers]; aim(); const { t, w, h, k, dpr, u, v } = view, tight = k / zoom < 0.3, size = tight ? Math.min(1, 0.7 + zoom * 0.06) : 1.07; // size: of the marks, a little smaller on a phone
    const bw = Math.round(w * dpr), bh = Math.round(h * dpr); if (big.width !== bw || big.height !== bh) { big.width = bw; big.height = bh; big.style.width = `${w}px`; big.style.height = `${h}px`; }
    bc.setTransform(1, 0, 0, 1, 0, 0); bc.fillStyle = '#cdd6bd'; bc.fillRect(0, 0, bw, bh);
    const q = k * dpr / ppm, [ox, oy] = toView(field.x0, field.z0); bc.setTransform(q * t.cos, q * t.sin, -q * t.sin, q * t.cos, ox * dpr, oy * dpr); bc.drawImage(base, 0, 0);
    bc.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (sharp && k * dpr > ppm * 1.15) { const f = k / sharp.k, sw = sharp.c.width / dpr * f, sh = sharp.c.height / dpr * f; bc.drawImage(sharp.c, (sharp.u - u) * k + (w - sw) / 2, (sharp.v - v) * k + (h - sh) / 2, sw, sh); }
    clearTimeout(settle); if (!sharp || sharp.k !== k || sharp.u !== u || sharp.v !== v) settle = setTimeout(() => { if (room.clientWidth && sharpen()) drawBig(...last); }, 120); // once the hand rests
    // street names, upright, skipping any that would collide with one already drawn
    const placed = [], gap = tight ? 54 : 74; bc.textAlign = 'center'; bc.textBaseline = 'middle'; bc.font = `600 ${tight ? 9.5 : 11.5}px Segoe UI, Roboto, sans-serif`; bc.lineWidth = 2.7; bc.lineJoin = 'round';
    for (const l of labels) {
      const spot = (zoom > 1.5 ? l.spots : l.spots.slice(0, 1)).map(o => [...toView(o.x, o.z), o.a]).find(([x, y]) => x > 27 && y > 20 && x < w - 27 && y < h - 20 && !placed.some(o => Math.hypot(o[0] - x, o[1] - y) < gap)); if (!spot) continue;
      placed.push(spot); let ang = spot[2] + t.rot; while (ang > Math.PI / 2) ang -= Math.PI; while (ang < -Math.PI / 2) ang += Math.PI;
      bc.save(); bc.translate(spot[0], spot[1]); bc.rotate(ang); bc.strokeStyle = 'rgba(255,255,255,.9)'; bc.strokeText(l.name, 0, 0); bc.fillStyle = '#44494f'; bc.fillText(l.name, 0, 0); bc.restore();
    }
    bc.textAlign = 'left'; bc.textBaseline = 'alphabetic';
    const written = markers.filter(m => m.kind === 'landmark').map(m => toView(m.x, m.z)).map(([x, y]) => [x - 7 * size, y - 7 * size, x + 7 * size, y + 7 * size]); // a name that would run over another one or under a dot waits until you zoom in
    for (const m of markers) {
      const [x, y] = toView(m.x, m.z); if (x < -20 || y < -20 || x > w + 20 || y > h + 20) continue; let label = m.label;
      if (label) { bc.font = `600 ${13 * size}px Segoe UI, Roboto, sans-serif`; const n = bc.measureText(label).width + 12 * size, left = x + n > w - 5, a = [left ? x - n : x + 9 * size, y - 8 * size, left ? x - 9 * size : x + n, y + 8 * size]; if (written.some(o => a[0] < o[2] && a[2] > o[0] && a[1] < o[3] && a[3] > o[1])) label = ''; else written.push(a); }
      bc.save(); bc.translate(x, y); drawMarker(bc, { ...m, label }, size, w - 5 - x); bc.restore();
    }
    const [x, y] = toView(p.x, p.z); bc.save(); bc.translate(x, y); bc.rotate(t.rot - p.yawPlayer); bc.scale(size * 1.25, size * 1.25);
    bc.fillStyle = '#fff'; bc.strokeStyle = '#0C2340'; bc.lineWidth = 3; bc.lineJoin = 'miter';
    bc.beginPath(); bc.moveTo(0, -12); bc.lineTo(8, 9); bc.lineTo(0, 4); bc.lineTo(-8, 9); bc.closePath(); bc.stroke(); bc.fill(); bc.restore();
    bc.fillStyle = 'rgba(12,35,64,.75)'; bc.font = '600 12px Segoe UI, Roboto, sans-serif';
    bc.fillText('N', 12, 20); bc.save(); bc.translate(16, 34); bc.rotate(t.rot); bc.fillRect(-1, -10, 2, 13); bc.restore();
  }
  // a place on the big map (CSS pixels within the canvas) to map metres, or null before it was drawn
  const bigToWorld = (px, py) => view && toWorld(px, py);
  const zoomBy = (f, px = view.w / 2, py = view.h / 2) => { // what lies under the pointer stays there
    const { t, w, h } = view, [x, z] = toWorld(px, py); zoom *= f; aim(); const k = view.k; aim(x * t.cos - z * t.sin - (px - w / 2) / k, x * t.sin + z * t.cos - (py - h / 2) / k);
  };
  const zoomOut = () => { zoom = 1; sharp = null; }; // back to the whole campus
  // the hand on the big map. pick(x, z): a click or a tap, but never the end of a drag or a pinch; redraw(): draw it again
  function bigControls({ pick, redraw, zoomIn, zoomLess, whole }) {
    const down = new Map(); let from = null, moved = false, due = 0;
    const show = () => { const { most } = view; zoomIn.disabled = zoom >= most - 1e-6; zoomLess.disabled = whole.disabled = zoom <= 1 + 1e-6; if (!due) due = requestAnimationFrame(() => { due = 0; redraw(); }); };
    const spot = e => { const r = big.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; }, hands = () => { const q = [...down.values()], a = q[0], b = q[1] || a; return { x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2, d: Math.hypot(a[0] - b[0], a[1] - b[1]) }; };
    big.addEventListener('wheel', e => { e.preventDefault(); if (!view) return; const d = Math.max(-240, Math.min(240, e.deltaY * (e.deltaMode ? 33 : 1))); zoomBy(Math.exp(-d * (e.ctrlKey ? 0.01 : 0.0022)), ...spot(e)); show(); }, { passive: false });
    big.addEventListener('pointerdown', e => { if (e.button || !view || down.size > 1) return; if (!down.size) { moved = false; from = spot(e); } else moved = true; down.set(e.pointerId, spot(e)); try { big.setPointerCapture(e.pointerId); } catch { /* the finger has gone already */ } });
    big.addEventListener('pointermove', e => {
      if (!down.has(e.pointerId)) return; const s = spot(e); if (!moved && Math.hypot(s[0] - from[0], s[1] - from[1]) < (e.pointerType === 'mouse' ? 4 : 10)) return; // a hand is never quite still
      const a = hands(); down.set(e.pointerId, s); const b = hands(); moved = true; if (down.size > 1 && a.d > 10 && b.d > 10) zoomBy(b.d / a.d, a.x, a.y); aim(view.u - (b.x - a.x) / view.k, view.v - (b.y - a.y) / view.k); show();
    });
    for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) big.addEventListener(n, e => down.delete(e.pointerId));
    big.addEventListener('click', e => { if (moved || !view) { moved = false; return; } pick(...toWorld(...spot(e))); });
    zoomIn.addEventListener('click', () => { zoomBy(1.8); show(); }); zoomLess.addEventListener('click', () => { zoomBy(1 / 1.8); show(); }); whole.addEventListener('click', () => { zoomOut(); aim(); show(); });
    addEventListener('resize', () => { if (room.clientWidth && view) { aim(); show(); } }); // turned the phone with the map open
    return () => { down.clear(); moved = false; zoomOut(); redraw(); show(); }; // the map opens: everything in view
  }
  return { drawMini, drawBig, bigToWorld, bigControls, streetNear, base };
}
