// audio.js: tiny synthesised sounds (no audio files): quacks, honks, a goose hiss, a bike bell, a camera shutter and
// a soft wind/rain bed. Starts on the first user gesture (browsers require it). Volume falls off with distance.
export function createAudio() {
  let ctx = null, master = null, bed = null, bedGain = null, muted = false, volume = 0.7;
  const start = () => {
    if (ctx) return;
    try {
      ctx = new AudioContext();
      master = ctx.createGain(); master.gain.value = muted ? 0 : volume; master.connect(ctx.destination);
      // a noise bed for wind and rain
      const len = ctx.sampleRate * 2, buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
      let b = 0; for (let i = 0; i < len; i++) { b = (b + (Math.random() * 2 - 1) * 0.02) * 0.995; d[i] = b * 6 + (Math.random() * 2 - 1) * 0.02; }
      bed = ctx.createBufferSource(); bed.buffer = buf; bed.loop = true;
      const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 900;
      bedGain = ctx.createGain(); bedGain.gain.value = 0.04;
      bed.connect(f).connect(bedGain).connect(master); bed.start();
    } catch { ctx = null; }
  };
  addEventListener('pointerdown', start, { once: true });
  addEventListener('keydown', start, { once: true });
  addEventListener('touchstart', start, { once: true });

  const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function voice(type, f0, f1, dur, peak, filt = 1400, q = 3, at = 0) {
    const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(), bp = ctx.createBiquadFilter();
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    bp.type = 'bandpass'; bp.frequency.value = filt; bp.Q.value = q;
    env(g, t, 0.015, peak, dur);
    o.connect(bp).connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function noise(dur, peak, filt, at = 0, type = 'highpass') {
    const t = ctx.currentTime + at, len = Math.ceil(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
    const s = ctx.createBufferSource(), g = ctx.createGain(), f = ctx.createBiquadFilter();
    s.buffer = buf; f.type = type; f.frequency.value = filt; env(g, t, 0.01, peak, dur);
    s.connect(f).connect(g).connect(master); s.start(t);
  }
  const calls = {
    quack: k => { const p = 0.9 + Math.random() * 0.25; voice('sawtooth', 420 * p, 300 * p, 0.13, 0.35 * k, 1100, 4); if (Math.random() < 0.6) voice('sawtooth', 400 * p, 280 * p, 0.12, 0.3 * k, 1100, 4, 0.18); },
    honk: k => { const p = 0.9 + Math.random() * 0.2; voice('square', 260 * p, 210 * p, 0.22, 0.18 * k, 800, 2); voice('square', 280 * p, 230 * p, 0.2, 0.16 * k, 800, 2, 0.3); },
    hiss: k => noise(0.6, 0.25 * k, 2500),
    bell: () => { voice('sine', 2200, 2180, 0.6, 0.2, 2200, 1); voice('sine', 2950, 2930, 0.5, 0.1, 2950, 1, 0.01); },
    shutter: () => { noise(0.05, 0.5, 1500); noise(0.07, 0.4, 1200, 0.09); },
    tram: k => { voice('triangle', 1180, 1170, 0.35, 0.22 * k, 1180, 1); voice('triangle', 1180, 1170, 0.35, 0.22 * k, 1180, 1, 0.3); },
    ding: () => { voice('sine', 880, 880, 0.25, 0.15, 880, 1); voice('sine', 1320, 1320, 0.35, 0.12, 1320, 1, 0.12); },
  };
  return {
    start,
    call(kind, dist = 0) {
      if (!ctx || muted) return;
      const k = Math.max(0, 1 - dist / 35);
      if (k > 0.02 && calls[kind]) calls[kind](k);
    },
    weather(rain, wind = 0.3) { if (bedGain) bedGain.gain.setTargetAtTime(0.02 + wind * 0.04 + rain * 0.22, ctx.currentTime, 1.5); },
    setVolume(v) { volume = v; if (master) master.gain.value = muted ? 0 : v; },
    setMuted(m) { muted = m; if (master) master.gain.value = m ? 0 : volume; },
  };
}
