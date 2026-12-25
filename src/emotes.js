// emotes.js: the gestures you can make at others, and the strip that shows them. Keyboard: the number keys at any time; G
// waves and shows the strip. Phone: the Emote button opens and closes it. The movements themselves: EMOTES in rig.js.
import { EMOTES, emoteFits } from './rig.js';

const FACE = ['👋', '🎉', '👏', '🕺', '😂', '🤷', '🤦', '👉', '🙇'];

export function createEmotes({ mobile, player, net, ready }) {
  const el = document.getElementById('emotes'), cells = [...el.querySelectorAll('button')]; let left = 0;
  const fits = k => emoteFits(k, player.mode, player.state.v);
  function show(on) { left = on ? (mobile ? 12 : 6) : 0; el.classList.toggle('hidden', !on); if (on) mark(); }
  function mark() { cells.forEach((b, k) => b.classList.toggle('off', !fits(k))); } // what cannot be done right now, on a bike for instance
  function play(k) {
    if (!ready() || !player.emote(k)) return false;
    if (k) net.emote(k); else net.wave(); if (mobile) show(false); else if (left) left = 6; return true;
  }
  cells.forEach((b, k) => { b.querySelector('i').textContent = FACE[k]; b.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); play(k); }); });
  return {
    play, show, count: EMOTES.length, get open() { return left > 0; },
    wave() { play(0); show(true); }, toggle() { show(!left); },
    key(code) { const d = /^(?:Digit|Numpad)([1-9])$/.exec(code); return !!d && d[1] <= EMOTES.length && play(d[1] - 1); },
    update(dt) { if (!left) return; left -= dt; if (left <= 0 || !ready()) show(false); else mark(); },
  };
}
