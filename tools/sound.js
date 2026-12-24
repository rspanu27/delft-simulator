// tools/sound.js: measure the sounds without speakers. Each one is rendered on its own through the whole mixer, with the
// sliders at their defaults:
//   const A = await import('/tools/sound.js'); await A.all()      every sound: peak and loudest 0.4 s, in dB
//   await A.draw(['bell', 'quack'])                                 a page of spectrograms (0 to 10 kHz, 1.6 s each)
// Nothing should go over PEAK, and what comes often (steps) has to stay well under what is rare (a bell).
export const PEAK = -10;
const db = v => +(20 * Math.log10(Math.max(v, 1e-6))).toFixed(1);
async function render(kind, sec = 2.4, k = 1) {
  const { createAudio } = await import(performance.getEntriesByType('resource').map(r => r.name).filter(n => /src\/audio\.js/.test(n)).pop()), c = new OfflineAudioContext(2, 44100 * (sec + 1), 44100), a = createAudio({ context: c });
  await a.loadClips(); let ok = false; c.suspend(1).then(() => { ok = a.call(kind, null, k); c.resume(); }); // a second later: the limiter needs a moment to settle
  const b = await c.startRendering(); if (!ok) throw new Error(`${kind} did not play`); const r = new AudioBuffer({ length: Math.floor(44100 * sec), numberOfChannels: 2, sampleRate: 44100 }); for (const ch of [0, 1]) r.copyToChannel(b.getChannelData(ch).subarray(44100), ch); return r;
}
export function measure(b) {
  const l = b.getChannelData(0), r = b.numberOfChannels > 1 ? b.getChannelData(1) : l, n = Math.floor(b.sampleRate * 0.1), e = []; let peak = 0;
  for (let i = 0; i < l.length; i++) peak = Math.max(peak, Math.abs(l[i]), Math.abs(r[i])); for (let i = 0; i + n <= l.length; i += n) { let s = 0; for (let j = 0; j < n; j++) s += (l[i + j] ** 2 + r[i + j] ** 2) / 2; e.push(s / n); }
  let loud = 0; for (let i = 0; i + 4 <= e.length; i++) loud = Math.max(loud, (e[i] + e[i + 1] + e[i + 2] + e[i + 3]) / 4); return { peak: db(peak), loud: db(Math.sqrt(loud)) };
}
export async function all() {
  const { createAudio } = await import(performance.getEntriesByType('resource').map(r => r.name).filter(n => /src\/audio\.js/.test(n)).pop()), kinds = createAudio({ context: new OfflineAudioContext(1, 1, 44100) }).kinds(), out = [];
  for (const [k, g] of kinds) { let m = { peak: -120, loud: -120 }; for (let i = 0; i < 2; i++) { const q = measure(await render(k)); if (q.peak > m.peak) m = q; } out.push({ kind: k, group: g, ...m, ok: m.peak <= PEAK && m.peak > -60 }); }
  return out;
}
export async function draw(kinds, sec = 1.6) {
  const W = 300, H = 170, cols = 4; let el = document.getElementById('sound-sheet'); el?.remove(); el = document.createElement('canvas'); el.id = 'sound-sheet'; el.width = W * cols; el.height = (H + 16) * Math.ceil(kinds.length / cols); el.style.cssText = 'position:fixed;left:0;top:0;z-index:999;background:#000'; const x = el.getContext('2d');
  for (const [q, k] of kinds.entries()) {
    const b = await render(k, sec), d = b.getChannelData(0), N = 1024, ox = q % cols * W, oy = Math.floor(q / cols) * (H + 16); x.fillStyle = '#fff'; x.font = '12px sans-serif'; const m = measure(b); x.fillText(`${k}  ${m.peak} / ${m.loud} dB`, ox + 4, oy + 12);
    const bins = Math.floor(10000 / 44100 * N), cs = new Float32Array(N); for (let i = 0; i < N; i++) cs[i] = 0.5 - 0.5 * Math.cos(i / N * 6.283);
    for (let px = 0; px < W - 4; px += 2) { const at = Math.floor(px / W * (d.length - N)); for (let py = 0; py < H; py += 3) { const f = Math.floor(((1 - py / H) ** 2) * bins) + 1; let re = 0, im = 0; const wv = f / N * 6.283; for (let i = 0; i < N; i += 2) { const s = d[at + i] * cs[i]; re += s * Math.cos(wv * i); im += s * Math.sin(wv * i); } const v = Math.max(0, Math.min(1, (20 * Math.log10(Math.hypot(re, im) / N * 4 + 1e-7) + 95) / 70)); x.fillStyle = `hsl(${240 - v * 220},90%,${v * 60}%)`; x.fillRect(ox + px, oy + 16 + py, 2, 3); } }
  }
  document.body.appendChild(el); return el.width;
}
// what you really hear in a place, in real time: click in the page first (browsers want that). Each scene runs `sec`
// seconds and reports the loudest and the median tenth of a second, in dB: median says how much goes on all the time.
//   await A.scene('walk', { at: [20, -20], keys: ['KeyW'], sec: 5 })
export function scene(name, { at = null, yaw = 0, keys = [], sec = 5, hour = 13, weather = 'clear', before = null, during = null } = {}) {
  const T = window.toolkit, P = T.player, ctx = T.audio.context; if (!ctx || ctx.state !== 'running') return Promise.resolve([name, 'no sound yet: ' + ctx?.state]);
  const an = ctx.createAnalyser(), buf = new Float32Array(4096); an.fftSize = 4096; T.audio.output.connect(an); T.setState('play'); T.env.state.own = true; T.env.state.auto = false; T.env.state.hour = hour; T.env.state.weather = weather; T.env.state.w = { ...T.env.state.w, rain: weather === 'rain' ? 1 : 0, over: weather === 'rain' ? 0.92 : 0 };
  if (at) P.go(...at); P.state.yaw = P.state.camYaw = yaw; before?.(); const key = t => keys.forEach(code => dispatchEvent(new KeyboardEvent(t, { code }))); key('keydown');
  return new Promise(done => { const t0 = performance.now(), e = []; let last = t0; const id = setInterval(() => {
    const now = performance.now(), n = Math.max(1, Math.round((now - last) / 16.7)); last = now; during?.((now - t0) / 1000); P.state.yaw = P.state.camYaw = yaw || P.state.yaw; T.step(Math.min(n, 6)); an.getFloatTimeDomainData(buf); let s = 0, pk = 0; for (const v of buf) { s += v * v; pk = Math.max(pk, Math.abs(v)); } if (now - t0 > 700) e.push([Math.sqrt(s / buf.length), pk]);
    if (now - t0 > sec * 1000) { clearInterval(id); key('keyup'); T.audio.output.disconnect(an); const r = e.map(v => v[0]).sort((a, b) => a - b); done([name, 'median ' + db(r[r.length >> 1]), 'loudest ' + db(r[r.length - 1]), 'peak ' + db(Math.max(...e.map(v => v[1]))), T.soundscape.state.floor]); }
  }, 85); });
}
