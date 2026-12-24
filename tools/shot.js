// shot.js: camera helpers for checking the look from the console (used while developing, not loaded by the game).
//   const V = await import('/tools/shot.js?1'); V.view(19.5, 'clear', [x, y, z], [x, y, z])
const W = { clear: { cloud: 0.28, over: 0, rain: 0, mist: 0 }, cloudy: { cloud: 0.72, over: 0.6, rain: 0, mist: 0 }, rain: { cloud: 0.95, over: 0.92, rain: 1, mist: 0.15 }, mist: { cloud: 0.6, over: 0.7, rain: 0, mist: 1 } };
export function view(hour, weather, pos, at) { // the free camera, without the interface
  const T = window.toolkit, s = T.env.state, $ = i => document.getElementById(i);
  T.setState('play'); $('title').style.display = 'none'; $('hud').style.visibility = 'hidden';
  document.querySelectorAll('.panel').forEach(p => p.classList.add('hidden'));
  Object.assign(s, { own: true, auto: false, speed: 0, hour, weather }); Object.assign(s.w, W[weather]);
  T.freeCam = pos ? { pos, at } : null; T.step(4);
  return { elev: +s.elev.toFixed(1), errors: window.__errors };
}
export function tris() { // what one frame draws, and who draws the most
  const T = window.toolkit, L = []; T.step(1);
  T.scene.traverseVisible(o => { if (!o.isMesh) return; const g = o.geometry; let n = (g.index ? g.index.count : g.attributes.position.count) / 3; if (o.isInstancedMesh) n *= o.count; else if (g.isInstancedBufferGeometry) n *= g.instanceCount; L.push([Math.round(n), o.parent?.name || o.parent?.type, o.count || 0]); });
  L.sort((a, b) => b[0] - a[0]); return { total: L.reduce((s, l) => s + l[0], 0), top: L.slice(0, 8), drawn: T.renderer.info.render };
}
