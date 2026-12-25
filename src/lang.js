// lang.js: English and Dutch. The English text is the key: _t('Next stop: {name}', { name }). Dutch lives in nl.js; a
// text that is missing there stays English (and is listed in `missing`; tools/smoke.js 'lang' checks all of them).
// {E}, {Space}, {Shift}... become key caps, or the names of the buttons on a phone.
// index.html is written in English; page() swaps its texts, and can swap them back.
import NL from './nl.js';

const TOUCH = matchMedia('(pointer: coarse)').matches;
const KEYS = new Set(['E', 'C', 'G', 'B', 'F', 'M', 'J', 'H', 'R', 'T', 'N', 'X', 'Space', 'Shift', 'WASD', 'Esc']);
const BUTTON = { E: 'Use', C: 'Sit', G: 'Emote', B: 'Use', F: 'Photo', M: 'Map', Space: 'Jump', Shift: 'Run', J: '&#9776;', Esc: '&#9776;' };
export const missing = new Set();
let lang = 'en';
export const current = () => lang;
export const pick = want => (want === 'nl' || want === 'en' ? want : (navigator.languages || [navigator.language || 'en']).map(l => l.slice(0, 2)).find(l => l === 'nl' || l === 'en') || 'en');

export function _t(text, vars = null) {
  let s = text;
  if (lang === 'nl' && text) { const n = NL[text]; if (n === undefined) missing.add(text); else s = n; }
  if (!s || !s.includes('{')) return s;
  return s.replace(/\{(\w+)\}/g, (m, k) => (vars && k in vars ? vars[k] : KEYS.has(k) ? (TOUCH && BUTTON[k] ? `<b>${_t(BUTTON[k])}</b>` : `<span class="key">${k === 'Space' ? _t('Space') : k}</span>`) : m));
}

// ---- the page itself
const SEL = 'h2, h3, p, label, button, .tag, .note, .l, .k, .hint, .help-grid > span, .legend span, .legend b', orig = new Map(), attrs = [];
const tidy = s => s.replace(/\s+/g, ' ').trim();
export function pageTexts() { // every fixed text of index.html, once
  if (!orig.size) {
    for (const el of document.querySelectorAll(SEL)) { if (el.closest('#m-play, #m-lang') || el.querySelector('svg, .l') || (el.parentElement.closest('p, .note, .tag, button') && !el.classList.contains('l')) || /^(c-rows|j-|i-)/.test(el.id)) continue; const h = tidy(el.innerHTML); if (/[A-Za-z]{2}/.test(h.replace(/<[^>]*>/g, ''))) orig.set(el, h); }
    for (const el of document.querySelectorAll('[title], [placeholder], [aria-label]')) for (const a of ['title', 'placeholder', 'aria-label']) if (el.hasAttribute(a)) attrs.push([el, a, el.getAttribute(a)]);
  }
  return [...orig.values(), ...attrs.map(a => a[2])];
}
export function setLang(want) {
  lang = pick(want); document.documentElement.lang = lang; pageTexts();
  for (const [el, h] of orig) { const s = lang === 'en' ? h : _t(h); if (tidy(el.innerHTML) !== s) el.innerHTML = s; }
  for (const [el, a, v] of attrs) el.setAttribute(a, _t(v));
  return lang;
}
