// tools/sheet.js: many places at a glance. show([[x, z], ...], { h, w, cols }) looks down at each of them and lays the
// pictures side by side over the page (take one screenshot); hide() takes the sheet away.
// An entry can also be { pos, at, label, hour }: a view from a place of its own.
//   const Q = await import('/tools/sheet.js'); Q.junctions(0)      the first 20 road and cycle junctions of the campus
import { view } from './shot.js';
let sheet = null;
export function hide() { sheet?.remove(); sheet = null; }
export function show(list, { up = 26, back = 13, cols = 5, w = 256, h = 200, hour = 13 } = {}) {
  hide(); const c = document.createElement('canvas'); c.width = w * cols; c.height = h * Math.ceil(list.length / cols); Object.assign(c.style, { position: 'fixed', left: 0, top: 0, zIndex: 99999, width: '100vw' }); const g = c.getContext('2d'), src = document.getElementById('view');
  list.forEach((e, i) => { const [x, z, label] = Array.isArray(e) ? e : [e.pos[0], e.pos[2], e.label]; if (e.pos) view(e.hour ?? hour, 'clear', e.pos, e.at); else view(hour, 'clear', [x, up, z + back], [x, 0, z]); const X = (i % cols) * w, Y = Math.floor(i / cols) * h, a = Math.min(src.width / w, src.height / h), sw = w * a, sh = h * a; g.drawImage(src, (src.width - sw) / 2, (src.height - sh) / 2, sw, sh, X, Y, w - 3, h - 3); g.fillStyle = '#000a'; g.fillRect(X, Y, 86, 15); g.fillStyle = '#fff'; g.font = '11px sans-serif'; g.fillText(label || `${Math.round(x)}, ${Math.round(z)}`, X + 3, Y + 11); });
  document.body.append(c); sheet = c; return list.length;
}
export function places({ kinds = ['road', 'cycle'], gap = 22 } = {}) {
  const T = window.toolkit, out = []; for (const n of T.data.joints.places) { if (!T.edge.inside(n.x, n.z) || !kinds.some(k => T.roads.on(n.x, n.z, 0, [k])) || out.some(o => Math.hypot(o[0] - n.x, o[1] - n.z) < gap)) continue; out.push([n.x, n.z]); }
  return out;
}
export const junctions = (page = 0, o = {}) => { const l = places(o); show(l.slice(page * 20, page * 20 + 20), o); return `${l.length} places, ${Math.ceil(l.length / 20)} sheets`; };
