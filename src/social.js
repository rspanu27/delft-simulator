// social.js: talking to others and seeing who is there: the line you type in, the list of names, and hiding somebody.
// What you say appears above your head (net.js) for the people near you, and is kept nowhere.
import { _t } from './lang.js';

export function createSocial({ net, toast, mobile, open, close, playing }) {
  const $ = id => document.getElementById(id), form = $('chat'), line = form.querySelector('input'), HID = 'campusDelft.hidden';
  let hidden = new Set(); try { hidden = new Set(JSON.parse(localStorage.getItem(HID)) || []); } catch { /* none */ }

  // ---- the line to type in
  const typing = () => !form.classList.contains('hidden');
  function talk() { if (!playing() || typing()) return; form.classList.remove('hidden'); line.placeholder = _t('Say something to the people near you'); line.value = ''; line.focus(); }
  function done() { form.classList.add('hidden'); line.blur(); }
  form.addEventListener('submit', e => { e.preventDefault(); const m = line.value.trim(); done(); if (m) net.say(m); });
  line.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Escape') done(); });
  line.addEventListener('blur', () => { if (typing()) done(); });
  if (mobile) $('t-chat').addEventListener('click', talk);

  // ---- who is online
  function list() {
    const L = [...net.roster.values()].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })), box = $('o-list'); box.textContent = '';
    $('o-n').textContent = !net.url ? _t('There is no multiplayer server yet.') : !net.online ? _t('You are not connected right now.') : L.length ? _t('{n} players on campus, you included.', { n: L.length + 1 }) : _t('You are the only one here at the moment.');
    for (const r of L) {
      const row = document.createElement('div'), name = document.createElement('b'), b = document.createElement('button'), off = hidden.has(r.tag); row.className = `item who${off ? ' off' : ''}`; name.textContent = r.name; b.textContent = _t(off ? 'Show' : 'Hide'); b.setAttribute('aria-label', `${b.textContent} ${r.name}`);
      b.addEventListener('click', () => { if (off) hidden.delete(r.tag); else hidden.add(r.tag); try { localStorage.setItem(HID, JSON.stringify([...hidden].slice(-200))); } catch { /* private mode */ } net.hide(r.id, !off); list(); });
      row.append(name, b); box.append(row);
    }
  }
  const shown = () => !$('panel-online').classList.contains('hidden');
  $('online').addEventListener('click', () => open('panel-online'));

  // ---- what the server has to say (net.js calls these)
  const mind = r => { if (hidden.has(r.tag)) net.hide(r.id, true); };
  return {
    talk, typing, list, get hidden() { return hidden; },
    status(s) { const el = $('online'), n = net.roster.size + 1; el.classList.toggle('hidden', s !== 'online'); el.textContent = _t('{n} online', { n }); document.body.classList.toggle('online', s === 'online'); if (shown()) list(); },
    hi() { net.roster.forEach(mind); }, in: mind,
    note(m) {
      if (m.k === 'name') toast(_t('That name cannot be used here. Others see you as Student.'));
      else if (m.k === 'mute') toast(_t('You cannot chat for the next {n} minutes.', { n: Math.max(1, Math.round(m.s / 60)) }));
      else if (m.k === 'slow') toast(_t('Not so fast: wait a moment before you say more.'));
    },
    closed(m) { const d = new Date(m.until); toast(_t('<b>Multiplayer is closed for today.</b><br>So many people played that the free server is used up. It opens again at {time}. You can play on by yourself.', { time: d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) })); },
    old() { toast(_t('<b>There is a new version.</b> Reload the page to play with others.')); },
  };
}
