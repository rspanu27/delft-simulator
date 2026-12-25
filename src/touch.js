// touch.js: phone controls. A stick on the left (push past the rim to run), drag anywhere else to look, a few big
// buttons bottom right. Pointer Events with capture; no allocation per move.
export function installTouch({ player, dom, actions }) {
  const root = document.getElementById('touch'), stick = document.getElementById('stick'), knob = document.getElementById('knob');
  let sid = null, sx = 0, sy = 0, lid = null, lx = 0, ly = 0, runToggle = false;
  const R = 52;
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; const b = stick.getBoundingClientRect(); sx = b.left + b.width / 2; sy = b.top + b.height / 2; stick.setPointerCapture(sid); move(e); e.preventDefault(); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sid) move(e); });
  const end = e => { if (e.pointerId !== sid) return; sid = null; player.input.mx = player.input.mz = 0; player.input.run = runToggle; knob.style.transform = ''; };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  function move(e) {
    let dx = e.clientX - sx, dy = e.clientY - sy; const d = Math.hypot(dx, dy);
    player.input.run = runToggle || d > R * 1.25;
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    player.input.mx = dx / R; player.input.mz = dy / R;
  }
  dom.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch' || lid !== null) return; lid = e.pointerId; lx = e.clientX; ly = e.clientY; dom.setPointerCapture(lid); });
  dom.addEventListener('pointermove', e => { if (e.pointerId !== lid) return; player.addLook((e.clientX - lx) * 1.6, (e.clientY - ly) * 1.6); lx = e.clientX; ly = e.clientY; });
  const lend = e => { if (e.pointerId === lid) lid = null; };
  dom.addEventListener('pointerup', lend); dom.addEventListener('pointercancel', lend);

  const btn = (id, fn) => document.getElementById(id).addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); fn(e.currentTarget); });
  btn('t-jump', () => { player.hold(true); player.jump(); }); // in a game: keep it down to play the ball hard
  for (const k of ['pointerup', 'pointercancel']) document.getElementById('t-jump').addEventListener(k, () => player.hold(false));
  btn('t-e', () => actions.interact());
  btn('t-sit', () => actions.sit());
  btn('t-wave', () => actions.wave());
  btn('t-map', () => actions.map());
  btn('t-run', b => { runToggle = !runToggle; b.classList.toggle('on', runToggle); player.input.run = runToggle; });
  btn('tmenu', () => actions.menu());
  const wave = document.getElementById('t-wave');
  return {
    setJump(label, on) { const b = document.getElementById('t-jump'); if (b.textContent !== label) b.textContent = label; b.classList.toggle('on', on); }, // in a game it plays the ball
    setUse(label) { const b = document.getElementById('t-e'); if (b.textContent !== label) b.textContent = label; }, // in a game it stops the game
    setWave(label) { if (wave.textContent !== label) wave.textContent = label; },   // 'Photo' while on the letters
  };
}
