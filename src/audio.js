// audio.js: the mixer and every single sound. Birds are recordings (media/sounds, all public domain, see the credits);
// everything else is made here from oscillators and noise. What plays when is up to soundscape.js and the callers.
//
// Each sound belongs to a group with its own slider (GROUPS). All levels are set so that sliders in the middle give a
// calm mix: steps and rolling just audible, a bell or a call clear but never sharp (tools/sound.js measures them). One
// limiter at the end keeps pile-ups soft. A sound with a place in the world gets quieter and duller with distance and
// comes from its own side; under a roof it echoes a little.
export const GROUPS = { nature: 'Nature and places', animals: 'Animals', you: 'Steps and bike', traffic: 'Tram and buses', sports: 'Sports', menu: 'Menus and messages' };
export const SOUND_DEFAULTS = Object.fromEntries(Object.keys(GROUPS).map(k => [k, 0.5]));
const curve = (v, mid) => (v <= 0 ? 0 : (v / mid) ** 1.5); // slider to loudness: 1 at its default, about +9 dB at the top

// the calls cut from the recordings: file, start, length (seconds)
const CUTS = {
  quack: [['duck-1', 0.9, 0.55], ['duck-1', 1.75, 0.35], ['duck-1', 0.1, 0.6], ['duck-2', 0.25, 0.8], ['duck-2', 1.1, 0.4], ['duck-2', 1.55, 0.4], ['duck-3', 0.4, 0.35], ['duck-3', 0.8, 0.4], ['duck-3', 1.45, 0.75]],
  peep: [['ducklings', 0.05, 1.0], ['ducklings', 2.15, 0.55], ['ducklings', 2.75, 0.7]],
  honk: [['greylag', 0.3, 0.4], ['greylag', 3.1, 0.25], ['greylag', 3.4, 1.35], ['greylag', 5.15, 0.4], ['greylag', 6.1, 1.2]],
  egyptian: [['egyptian-1', 0.05, 0.38], ['egyptian-1', 0.5, 0.33], ['egyptian-2', 0.6, 0.46]],
  hiss: [['hiss', 0.15, 0.85], ['hiss', 1.5, 0.55]],
  splash: [['splash', 0.05, 1.0], ['splash', 0.9, 1.1]],
  blackbird: [['blackbird', 0.1, 1.05], ['blackbird', 1.85, 1.5], ['blackbird', 4.3, 1.2]],
  greattit: [['greattit', 0, 1.8]], chaffinch: [['chaffinch', 0, 2.35]], pigeon: [['woodpigeon', 0, 5.2]],
};
const FILES = [...new Set(Object.values(CUTS).flat().map(c => c[0]))];
const rnd = (a, b) => a + Math.random() * (b - a), pick = l => l[Math.floor(Math.random() * l.length)];

// context: an OfflineAudioContext to measure sounds with (tools/sound.js); in the game it is made on the first click or key
export function createAudio({ context = null, base = 'media/sounds/' } = {}) {
  let ctx = null, muted = false, volume = 0.7, master = null, limiter = null, echo = null, echoSend = null, white = null, hush = 1;
  const levels = { ...SOUND_DEFAULTS }, bus = {}, clips = {}, last = {}, loops = {}, L = { x: 0, z: 0, rx: 1, rz: 0 };

  function build(c) {
    ctx = c; const sr = ctx.sampleRate;
    master = ctx.createGain(); master.gain.value = gainNow(); master.connect(ctx.destination);
    limiter = ctx.createDynamicsCompressor(); limiter.threshold.value = -20; limiter.knee.value = 12; limiter.ratio.value = 8; limiter.attack.value = 0.004; limiter.release.value = 0.18; const trim = ctx.createGain(); trim.gain.value = 0.62; limiter.connect(trim).connect(master); // (the limiter adds gain of its own)
    white = ctx.createBuffer(1, sr * 3, sr); { const d = white.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    // the echo under a roof: a short, dull tail
    const ir = ctx.createBuffer(2, Math.floor(sr * 0.9), sr); for (let ch = 0; ch < 2; ch++) { const d = ir.getChannelData(ch); let y = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; y += ((Math.random() * 2 - 1) - y) * 0.35; d[i] = t < 0.012 ? 0 : y * Math.exp(-t * 6.5); } }
    echo = ctx.createConvolver(); echo.buffer = ir; echoSend = ctx.createGain(); echoSend.gain.value = 0; echoSend.connect(echo).connect(limiter);
    for (const g of Object.keys(GROUPS)) { bus[g] = ctx.createGain(); bus[g].gain.value = curve(levels[g], 0.5); bus[g].connect(limiter); if (g !== 'menu' && g !== 'nature') bus[g].connect(echoSend); }
  }
  const gainNow = () => (muted ? 0 : curve(volume, 0.7) * hush);
  const glide = (p, v, s = 0.08) => p.setTargetAtTime(v, ctx.currentTime, s);
  const start = () => {
    if (ctx) { if (ctx.state === 'suspended' && !document.hidden) ctx.resume?.().catch(() => {}); return; }
    try { build(new AudioContext()); } catch { ctx = null; return; }
    loadClips();
  };
  async function loadClips(names = FILES) { // one after another, after the game has started; a missing file only means that bird stays quiet
    for (const n of names) if (!clips[n]) try { const r = await fetch(`${base}${n}.mp3`); if (r.ok) clips[n] = await ctx.decodeAudioData(await r.arrayBuffer()); } catch { /* no recording */ }
  }
  if (context) build(context);
  else {
    for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, start, { passive: true, capture: true }); // capture: also when a card or a phone button keeps the tap to itself
    document.addEventListener('visibilitychange', () => { if (!ctx) return; (document.hidden ? ctx.suspend() : ctx.resume()).catch(() => {}); }); // nothing plays behind another tab
  }

  // ---- where a sound comes from
  function hear([x, z], ref = 5, max = 60) {
    const dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz); if (d >= max) return { g: 0, pan: 0, cut: 400 };
    return { g: ref / (ref + d) * (1 - d / max) ** 0.7, pan: Math.max(-0.85, Math.min(0.85, (dx * L.rx + dz * L.rz) / Math.max(d, 3))), cut: 900 + 13000 * Math.exp(-d / 28) };
  }
  function out(group, at, k = 1, ref = 5, max = 60) { // the way out for one sound: null if it cannot be heard from here
    const g = ctx.createGain(); if (!at) { g.gain.value = k; g.connect(bus[group]); return g; }
    const h = hear(at, ref, max); if (h.g * k < 0.012) return null;
    const f = ctx.createBiquadFilter(), p = ctx.createStereoPanner(); f.type = 'lowpass'; f.frequency.value = h.cut; f.Q.value = 0.3; p.pan.value = h.pan; g.gain.value = k * h.g; g.connect(f).connect(p).connect(bus[group]); return g;
  }

  // ---- what sounds are made of. t: seconds from now
  function ring(o, f, { t = 0, a = 0.002, d = 0.2, peak = 0.1, to = f, type = 'sine', cut = 0 } = {}) { // a tone that dies away
    const s = ctx.currentTime + t, w = ctx.createOscillator(), g = ctx.createGain(); w.type = type; w.frequency.setValueAtTime(f, s); if (to !== f) w.frequency.exponentialRampToValueAtTime(to, s + a + d);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(peak, s + a); g.gain.exponentialRampToValueAtTime(peak * 0.001, s + a + d); g.gain.linearRampToValueAtTime(0, s + a + d + 0.01);
    if (cut) { const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = cut; w.connect(lp).connect(g); } else w.connect(g); g.connect(o); w.start(s); w.stop(s + a + d + 0.02);
  }
  function puff(o, f, { t = 0, a = 0.003, d = 0.06, peak = 0.1, q = 0.9, type = 'bandpass', to = f } = {}) { // a breath of filtered noise
    const s = ctx.currentTime + t, n = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(); n.buffer = white; n.loop = true; b.type = type; b.Q.value = q; b.frequency.setValueAtTime(f, s); if (to !== f) b.frequency.exponentialRampToValueAtTime(to, s + a + d);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(peak, s + a); g.gain.exponentialRampToValueAtTime(peak * 0.001, s + a + d); g.gain.linearRampToValueAtTime(0, s + a + d + 0.01); n.connect(b).connect(g).connect(o); n.start(s, Math.random() * 2.5); n.stop(s + a + d + 0.02);
  }
  const metal = (o, f, parts, { t = 0, peak = 0.1, d = 1 } = {}) => parts.forEach(([r, amp, dec]) => ring(o, f * r, { t, peak: peak * amp, d: d * dec, a: 0.0015 })); // struck metal: partials that die at their own pace
  const DOME = [[1, 0.62, 1], [1.004, 0.3, 0.9], [2.42, 0.2, 0.4], [3.9, 0.07, 0.18]], GONG = [[1, 0.6, 1], [1.006, 0.3, 0.9], [2.02, 0.3, 0.6], [2.98, 0.14, 0.35], [4.2, 0.05, 0.15]];
  const mallet = (o, f, t, peak) => { ring(o, f, { t, peak, d: 0.55, a: 0.004 }); ring(o, f * 3.98, { t, peak: peak * 0.12, d: 0.09 }); };

  // the recordings differ a lot in loudness: every cut is brought to the same level by its loudest tenth of a second
  const evened = new Map();
  function even(b, at, len) { const key = b.length + '|' + at, d = b.getChannelData(0), w = Math.floor(b.sampleRate * 0.1); if (evened.has(key)) return evened.get(key); let m = 1e-4; for (let i = Math.floor(at * b.sampleRate), e = Math.min(d.length - w, Math.floor((at + len) * b.sampleRate)); i < e; i += w >> 1) { let s = 0; for (let j = 0; j < w; j += 2) s += d[i + j] ** 2; m = Math.max(m, Math.sqrt(s / (w / 2))); } evened.set(key, Math.min(12, 0.16 / m)); return evened.get(key); }
  function clip(o, name, { peak = 0.3, rate = 1, t = 0, cut = 9000, low = 250 } = {}) { // cut and low keep the wind and hiss of the recording out
    const [file, at, len] = pick(CUTS[name]), b = clips[file]; if (!b || at >= b.duration) return false;
    const s = ctx.currentTime + t, n = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter(), h = ctx.createBiquadFilter(), h2 = ctx.createBiquadFilter(), k = peak * even(b, at, len), end = s + Math.min(len, b.duration - at) / rate; n.buffer = b; n.playbackRate.value = rate; f.type = 'lowpass'; f.frequency.value = cut; for (const x of [h, h2]) { x.type = 'highpass'; x.frequency.value = low; }
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(k, s + 0.02); g.gain.setValueAtTime(k, Math.max(s + 0.03, end - 0.07)); g.gain.linearRampToValueAtTime(0, end); n.connect(h).connect(h2).connect(f).connect(g).connect(o); n.start(s, at); n.stop(end + 0.02); return true;
  }

  // ---- the sounds. [group, reference distance, farthest, shortest gap in seconds, what it is]
  const S = {
    // animals
    quack: ['animals', 6, 45, 0.25, o => clip(o, 'quack', { peak: 0.17, rate: rnd(0.93, 1.06), cut: 5500, low: 350 })],
    peep: ['animals', 4, 25, 0.5, o => clip(o, 'peep', { peak: 0.13, rate: rnd(0.96, 1.06), low: 1800 })],
    honk: ['animals', 6, 60, 0.4, o => clip(o, 'honk', { peak: 0.2, rate: rnd(0.95, 1.05), cut: 4500, low: 380 })],
    egyptian: ['animals', 6, 50, 0.4, o => clip(o, 'egyptian', { peak: 0.17, rate: rnd(0.94, 1.06), cut: 4500, low: 350 })],
    hiss: ['animals', 4, 20, 0.8, o => clip(o, 'hiss', { peak: 0.12, cut: 7000 })],
    splash: ['animals', 5, 35, 0.4, o => clip(o, 'splash', { peak: 0.14 })],
    // birds and weather
    blackbird: ['nature', 14, 90, 1, o => clip(o, 'blackbird', { peak: 0.13, rate: rnd(0.96, 1.04), low: 1300, cut: 7000 })], greattit: ['nature', 14, 90, 1, o => clip(o, 'greattit', { peak: 0.09, rate: rnd(0.96, 1.03), low: 2900, cut: 6500 })],
    chaffinch: ['nature', 14, 90, 1, o => clip(o, 'chaffinch', { peak: 0.1, rate: rnd(0.97, 1.03), low: 1900, cut: 8000 })], pigeon: ['nature', 14, 90, 1, o => clip(o, 'pigeon', { peak: 0.13, rate: rnd(0.96, 1.02), cut: 750, low: 330 })],
    cricket: ['nature', 10, 60, 0, o => { const f = rnd(4150, 4500), n = 3 + Math.floor(rnd(0, 2)); for (let i = 0; i < n; i++) ring(o, f, { t: i * 0.055, a: 0.012, d: 0.035, peak: 0.018 }); }],
    gust: ['nature', 12, 80, 0, o => { puff(o, 260, { a: 1.6, d: 2.8, q: 0.5, peak: 0.05, to: 420 }); }],
    leaves: ['nature', 8, 40, 0, o => { for (let i = 0; i < 7; i++) puff(o, rnd(2600, 5200), { t: i * rnd(0.18, 0.32), a: 0.16, d: rnd(0.3, 0.7), q: 0.7, peak: 0.016 * rnd(0.4, 1) }); }],
    lap: ['nature', 4, 22, 0, o => { puff(o, 420, { a: 0.16, d: 0.5, q: 0.8, peak: 0.05, to: 240 }); for (let i = 0; i < 3; i++) if (Math.random() < 0.6) { const f = rnd(380, 760); ring(o, f, { t: rnd(0.1, 0.6), a: 0.008, d: 0.06, to: f * 1.5, peak: 0.012 }); } }],
    clink: ['nature', 4, 28, 0, o => { const f = rnd(2700, 4200); metal(o, f, [[1, 0.6, 1], [1.58, 0.35, 0.6], [2.61, 0.15, 0.3]], { peak: 0.022, d: 0.12 }); if (Math.random() < 0.4) metal(o, f * 1.12, [[1, 0.6, 1], [1.6, 0.3, 0.5]], { t: rnd(0.07, 0.16), peak: 0.014, d: 0.1 }); }],
    // your own movement
    pave: ['you', 5, 40, 0.05, o => { ring(o, rnd(88, 104), { to: 55, d: 0.055, peak: 0.075 }); puff(o, rnd(1100, 1600), { d: 0.035, q: 1.1, peak: 0.075 }); puff(o, 3400, { t: 0.02, a: 0.012, d: 0.05, q: 0.7, peak: 0.012 }); }],
    lawn: ['you', 5, 40, 0.05, o => { puff(o, rnd(520, 700), { a: 0.012, d: 0.1, q: 0.7, peak: 0.055, to: 380 }); puff(o, rnd(3200, 4600), { t: 0.01, a: 0.02, d: 0.08, q: 0.6, peak: 0.013 }); }],
    wood: ['you', 5, 40, 0.05, o => { ring(o, rnd(165, 190), { to: 128, d: 0.09, peak: 0.07 }); ring(o, rnd(330, 370), { d: 0.05, peak: 0.02 }); puff(o, 850, { d: 0.03, q: 1, peak: 0.05 }); }],
    hall: ['you', 5, 40, 0.05, o => { ring(o, rnd(100, 118), { to: 70, d: 0.05, peak: 0.06 }); puff(o, rnd(1700, 2200), { d: 0.03, q: 1.3, peak: 0.055 }); }],
    wet: ['you', 5, 40, 0.05, o => puff(o, rnd(2200, 3000), { t: 0.015, a: 0.012, d: 0.08, q: 0.8, peak: 0.022 })],
    jump: ['you', 5, 40, 0.1, o => puff(o, 700, { a: 0.03, d: 0.12, q: 0.6, peak: 0.035, to: 1300 })],
    land: ['you', 5, 40, 0.1, o => { ring(o, 82, { to: 46, d: 0.11, peak: 0.07 }); puff(o, 900, { d: 0.06, q: 0.8, peak: 0.035 }); }],
    bell: ['you', 6, 60, 0.3, o => { for (const [f, t] of [[2093, 0], [1661, 0.24]]) { metal(o, f * rnd(0.998, 1.002), DOME, { t, peak: 0.085, d: 1.15 }); puff(o, 5200, { t, d: 0.01, peak: 0.02 }); } }],
    stand: ['you', 5, 40, 0.2, o => { puff(o, 1900, { d: 0.02, q: 2, peak: 0.07 }); metal(o, 1350, [[1, 0.5, 1], [2.7, 0.3, 0.5]], { t: 0.05, peak: 0.03, d: 0.08 }); ring(o, 140, { t: 0.05, to: 90, d: 0.05, peak: 0.05 }); }], // the kickstand
    brake: ['you', 5, 40, 0.6, o => puff(o, 1500, { a: 0.05, d: 0.3, q: 1.6, peak: 0.03, to: 1050 })],
    shutter: ['menu', 5, 40, 0.2, o => { puff(o, 2600, { d: 0.018, q: 1.2, peak: 0.13 }); puff(o, 1700, { t: 0.075, d: 0.028, q: 1.2, peak: 0.1 }); }],
    // tram and buses
    tram: ['traffic', 12, 110, 0.6, o => { for (const t of [0, 0.3]) { metal(o, 830, GONG, { t, peak: 0.1, d: 0.95 }); puff(o, 2400, { t, d: 0.012, peak: 0.03 }); } }],
    doors: ['traffic', 6, 35, 0.5, o => { puff(o, 1300, { a: 0.03, d: 0.35, q: 0.6, peak: 0.05, to: 700 }); puff(o, 300, { t: 0.3, a: 0.3, d: 0.5, q: 0.9, peak: 0.05 }); ring(o, 95, { t: 1.0, to: 60, d: 0.08, peak: 0.07 }); }],
    chime: ['traffic', 5, 25, 0.8, o => { for (let i = 0; i < 3; i++) ring(o, 1245, { t: i * 0.24, a: 0.01, d: 0.12, peak: 0.028 }); }], // the doors are about to close
    air: ['traffic', 7, 40, 1, o => puff(o, 2100, { a: 0.02, d: 0.5, q: 0.5, peak: 0.045, to: 1100 })], // a bus stops
    horn: ['traffic', 10, 80, 1, o => { for (const f of [392, 494]) ring(o, f, { a: 0.03, d: 0.32, type: 'triangle', cut: 1300, peak: 0.05 }); }],
    checkin: ['traffic', 5, 40, 0.3, o => { ring(o, 1047, { a: 0.006, d: 0.1, peak: 0.05 }); ring(o, 1319, { t: 0.09, a: 0.006, d: 0.16, peak: 0.045 }); }],
    stopping: ['traffic', 5, 40, 0.5, o => { mallet(o, 659, 0, 0.055); mallet(o, 523, 0.2, 0.05); }], // the tram says where you are
    // sports
    racket: ['sports', 9, 70, 0.05, o => { ring(o, rnd(400, 450), { to: 240, d: 0.075, peak: 0.11 }); ring(o, 980, { d: 0.03, peak: 0.05 }); puff(o, 1900, { d: 0.022, q: 0.8, peak: 0.07 }); }],
    bounce: ['sports', 7, 45, 0.05, o => { ring(o, rnd(170, 200), { to: 92, d: 0.07, peak: 0.085 }); puff(o, 700, { d: 0.02, peak: 0.04 }); }],
    volley: ['sports', 9, 70, 0.05, o => { ring(o, rnd(215, 250), { to: 125, d: 0.085, peak: 0.11 }); puff(o, 1050, { d: 0.03, q: 0.7, peak: 0.1 }); }],
    kick: ['sports', 10, 80, 0.05, o => { ring(o, rnd(125, 145), { to: 62, d: 0.1, peak: 0.14 }); puff(o, 1300, { d: 0.025, q: 0.7, peak: 0.09 }); }],
    net: ['sports', 8, 45, 0.2, o => { puff(o, 750, { a: 0.012, d: 0.16, q: 0.8, peak: 0.07 }); ring(o, 88, { d: 0.1, peak: 0.05 }); }],
    squeak: ['sports', 6, 35, 0.3, o => { const f = rnd(1500, 1900); ring(o, f, { a: 0.012, d: 0.07, to: f * 1.25, type: 'triangle', cut: 3500, peak: 0.022 }); }],
    whistle: ['sports', 14, 110, 0.6, o => { // a pea whistle: two close tones that flutter
      const s = ctx.currentTime, g = ctx.createGain(), lfo = ctx.createOscillator(), dep = ctx.createGain(); lfo.frequency.value = 27; dep.gain.value = 95; lfo.connect(dep); g.gain.setValueAtTime(0, s); for (const [t, d] of [[0, 0.16], [0.24, 0.42]]) { g.gain.setValueAtTime(0, s + t); g.gain.linearRampToValueAtTime(0.034, s + t + 0.02); g.gain.setValueAtTime(0.034, s + t + d - 0.04); g.gain.linearRampToValueAtTime(0, s + t + d); }
      for (const f of [2280, 2415]) { const w = ctx.createOscillator(); w.frequency.value = f; dep.connect(w.frequency); w.connect(g); w.start(s); w.stop(s + 0.7); } lfo.start(s); lfo.stop(s + 0.7); g.connect(o); }],
    cheer: ['sports', 14, 90, 1.5, o => { // a few people clap, somebody calls out
      for (let p = 0; p < 6; p++) { const rate = rnd(4.2, 5.4), t0 = rnd(0, 0.35), n = Math.round(rate * rnd(1.1, 2)); for (let i = 0; i < n; i++) puff(o, rnd(1050, 1500), { t: t0 + i / rate + rnd(-0.015, 0.015), d: 0.022, q: 1.1, peak: 0.055 * (1 - i / n * 0.6) }); }
      for (const f of [rnd(190, 215), rnd(290, 330)]) vowel(o, f, { t: rnd(0, 0.2), d: rnd(0.45, 0.7), peak: 0.05 }); }],
    // menus and messages
    tap: ['menu', 5, 40, 0.04, o => { ring(o, 520, { to: 420, d: 0.035, peak: 0.04 }); puff(o, 1800, { d: 0.008, peak: 0.015 }); }],
    ding: ['menu', 5, 40, 0.3, o => { mallet(o, 587, 0, 0.07); mallet(o, 880, 0.13, 0.06); }],
    gate: ['menu', 5, 40, 0.1, o => mallet(o, 784, 0, 0.065)],
    done: ['menu', 5, 40, 0.5, o => [523, 659, 784, 1047].forEach((f, i) => mallet(o, f, i * 0.11, 0.06))],
  };
  function vowel(o, f, { t = 0, d = 0.5, peak = 0.05 } = {}) { // "hey!"
    const s = ctx.currentTime + t, w = ctx.createOscillator(), g = ctx.createGain(); w.type = 'sawtooth'; w.frequency.setValueAtTime(f, s); w.frequency.linearRampToValueAtTime(f * 1.35, s + d * 0.35); w.frequency.linearRampToValueAtTime(f * 1.05, s + d);
    g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(peak, s + 0.06); g.gain.setValueAtTime(peak, s + d * 0.5); g.gain.linearRampToValueAtTime(0, s + d);
    for (const [a, b, q, k] of [[620, 480, 5, 1], [1500, 1850, 7, 0.5], [2600, 2700, 8, 0.15]]) { const b1 = ctx.createBiquadFilter(), gk = ctx.createGain(); b1.type = 'bandpass'; b1.Q.value = q; b1.frequency.setValueAtTime(a, s); b1.frequency.linearRampToValueAtTime(b, s + d); gk.gain.value = k; w.connect(b1).connect(gk).connect(g); } g.connect(o); w.start(s); w.stop(s + d + 0.02);
  }

  // ---- things that go on: made once, silent until their level is set. Buffers loop without a seam
  const looped = (sec, chans, fill) => { const n = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(chans, n, ctx.sampleRate); for (let c = 0; c < chans; c++) fill(b.getChannelData(c), n, ctx.sampleRate); return b; };
  const MAKE = {
    // rain: a soft wash, and thousands of single drops on top of it
    rain: () => looped(5, 2, (d, n, sr) => { let a = 0, b = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { const w = Math.random() * 2 - 1; a += (w - a) * 0.45; b += (a - b) * 0.05; d[i] = (a - b) * 0.05; } for (let k = 0; k < 420 * 5; k++) { const at = Math.floor(Math.random() * n), f = 1400 + Math.random() ** 2 * 5200, amp = 0.02 + 0.16 * Math.random() ** 5, len = Math.floor(sr * rnd(0.003, 0.011)); for (let i = 0; i < len; i++) d[(at + i) % n] += Math.sin(i / sr * f * 6.283) * amp * Math.exp(-i / len * 5) * Math.min(1, i / 12); } }),
    hush: () => looped(4, 1, (d, n) => { let a = 0; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { a += ((Math.random() * 2 - 1) - a) * 0.12; d[i] = a; } }), // plain dull noise: tyres, rails
    ticks: () => looped(1, 1, (d, n, sr) => { for (let k = 0; k < 24; k++) { const at = Math.floor(k / 24 * n), amp = 0.75 + 0.25 * Math.random(); for (let i = 0; i < sr * 0.006; i++) d[at + i] += Math.sin(i / sr * 3300 * 6.283) * amp * Math.exp(-i / sr * 900) * 0.6 + (Math.random() * 2 - 1) * amp * Math.exp(-i / sr * 1600) * 0.3; } }), // the freewheel: 24 clicks a turn
  };
  function loop(name, group, kind, { type = 'lowpass', f = 1000, q = 0.5 } = {}) {
    if (loops[name]) return loops[name]; const s = ctx.createBufferSource(), b = ctx.createBiquadFilter(), g = ctx.createGain(), p = ctx.createStereoPanner(); s.buffer = typeof kind === 'string' ? (MAKE[kind].buffer ||= MAKE[kind]()) : kind; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(p).connect(bus[group]); s.start(0, Math.random() * s.buffer.duration);
    return (loops[name] = { set(v, { rate, freq, pan = 0 } = {}) { glide(g.gain, v, 0.12); glide(p.pan, pan, 0.1); if (rate) glide(s.playbackRate, rate, 0.08); if (freq) glide(b.frequency, freq, 0.12); }, level: () => g.gain.value });
  }
  function motor(name, group) { // an electric motor: a low hum and a whine that climb with the speed, wheels underneath
    if (loops[name]) return loops[name]; const o = ctx.createGain(), lp = ctx.createBiquadFilter(), p = ctx.createStereoPanner(), w = [['triangle', 1, 0.5], ['sine', 2.01, 0.28], ['sine', 7.1, 0.07], ['sine', 10.6, 0.035]].map(([type, r, k]) => { const c = ctx.createOscillator(), g = ctx.createGain(); c.type = type; c.frequency.value = 50 * r; g.gain.value = k; c.connect(g).connect(o); c.start(); return [c, r]; });
    const n = ctx.createBufferSource(), nf = ctx.createBiquadFilter(), ng = ctx.createGain(); n.buffer = (MAKE.hush.buffer ||= MAKE.hush()); n.loop = true; nf.type = 'lowpass'; nf.frequency.value = 160; ng.gain.value = 0; n.connect(nf).connect(ng).connect(o); n.start(); lp.type = 'lowpass'; o.gain.value = 0; o.connect(lp).connect(p).connect(bus[group]);
    return (loops[name] = { set(v, { f = 50, wheels = 0, cut = 2000, pan = 0 } = {}) { glide(o.gain, v, 0.15); for (const [c, r] of w) glide(c.frequency, f * r, 0.12); glide(ng.gain, wheels, 0.15); glide(nf.frequency, 130 + wheels * 110, 0.15); glide(lp.frequency, cut, 0.15); glide(p.pan, pan, 0.1); }, level: () => o.gain.value });
  }
  // people talking a little way off: voices without words, made once in the background
  let talk = null; async function babble() {
    if (talk) return talk; const sec = 9, c = new OfflineAudioContext(1, 22050 * sec, 22050);
    return (talk = (async () => {
      for (let v = 0; v < 5; v++) {
        const w = c.createOscillator(), g = c.createGain(), base = v % 2 ? rnd(175, 225) : rnd(98, 132), F = [[560, 5, 1], [1450, 7, 0.45]].map(([f, q, k]) => { const b = c.createBiquadFilter(), gk = c.createGain(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; gk.gain.value = k; w.connect(b).connect(gk).connect(g); return b; }); w.type = 'sawtooth'; g.gain.value = 0; g.connect(c.destination);
        for (let t = rnd(0.1, 1.5); t < sec - 1;) { // a phrase, then somebody else gets a word in
          const n = 3 + Math.floor(rnd(0, 7)), lift = rnd(1.05, 1.25); for (let i = 0; i < n && t < sec - 0.5; i++) { const d = rnd(0.11, 0.24), p = base * (lift - (lift - 0.92) * i / n) * rnd(0.96, 1.05); w.frequency.setTargetAtTime(p, t, 0.03); F[0].frequency.setTargetAtTime(rnd(320, 760), t, 0.03); F[1].frequency.setTargetAtTime(rnd(1000, 2100), t, 0.03); g.gain.setTargetAtTime(rnd(0.1, 0.2), t, 0.02); g.gain.setTargetAtTime(0.0, t + d * 0.7, 0.03); t += d; } g.gain.setTargetAtTime(0, t, 0.02); t += rnd(0.6, 2.4);
        }
        w.start(); w.stop(sec);
      }
      return c.startRendering();
    })());
  }

  return {
    start, loadClips, babble, get ready() { return !!ctx; }, get context() { return ctx; }, get output() { return master; }, kinds: () => Object.entries(S).map(([k, s]) => [k, s[0]]),
    hear, loop: (...a) => (ctx ? loop(...a) : null), motor: (...a) => (ctx ? motor(...a) : null),
    listen(x, z, rx, rz) { L.x = x; L.z = z; L.rx = rx; L.rz = rz; },
    // kind: a name in S; at: [x, z] in the world, or nothing for a sound right here; k: how strong
    call(kind, at = null, k = 1) {
      const s = S[kind]; if (!ctx || muted || !s || (!context && ctx.state === 'suspended')) return false; const now = ctx.currentTime; if (last[kind] !== undefined && now - last[kind] < s[3]) return false;
      const o = out(s[0], at, k, s[1], s[2]); if (!o) return false; last[kind] = now; s[4](o); return true;
    },
    cover(k) { if (ctx) glide(echoSend.gain, k, 0.3); },                      // 0 in the open, up to about 0.5 in a hall
    quiet(k) { if (ctx && k !== hush) { hush = k; glide(master.gain, gainNow(), 0.25); } }, // softer behind the menu
    setVolume(v) { volume = v; if (ctx) glide(master.gain, gainNow(), 0.03); },
    setMuted(m) { muted = m; if (ctx) glide(master.gain, gainNow(), 0.03); },
    setLevel(g, v) { if (!(g in levels)) return; levels[g] = v; if (ctx) glide(bus[g].gain, curve(v, 0.5), 0.03); },
  };
}
