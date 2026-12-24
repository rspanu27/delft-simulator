// Fills the campus with walking, cycling and talking robots, to see how the server and the page take a crowd:
//   node tools/bots.mjs 60 120 0 20 [ws://...]      number of bots, seconds, middle x and z
// Only for your own server on this computer: on the real one they use up the day's free messages.
const [n, sec, X, Z] = [2, 3, 4, 5].map((i, k) => +(process.argv[i] ?? [60, 120, 0, 20][k])), URL = process.argv[6] || 'ws://127.0.0.1:8787', wait = ms => new Promise(r => setTimeout(r, ms)), R = Math.random, TALK = ['hi!', 'anyone for tennis?', 'where is the library', 'this tram is great', 'exam tomorrow, wish me luck', 'coffee at the Aula?'];
const L = []; let sent = 0, got = 0, bytes = 0, trips = [], closed = 0;
for (let i = 0; i < n; i++) {
  const ws = new WebSocket(URL, { headers: { origin: 'http://localhost:5391' } }), b = { ws, x: X + (R() - 0.5) * 50, z: Z + (R() - 0.5) * 50, a: R() * 7, rate: 250, bike: i % 6 === 0, still: i % 5 === 0, q: [], at: R() * 250, turn: 0 }; ws.binaryType = 'arraybuffer';
  ws.onopen = () => ws.send(JSON.stringify({ t: 'hello', v: 2, name: `Bot ${i + 1}`, look: { hair: i % 9, top: i % 10, skin: i % 6, hairStyle: i % 10, bottom: (i * 3) % 10, build: i % 5 }, key: `bot${i}`, now: Date.now() })); ws.onclose = () => { closed++; };
  ws.onmessage = e => { got++; if (typeof e.data !== 'string') { bytes += e.data.byteLength; return; } bytes += e.data.length; if (e.data === 'pong') return trips.push(Date.now() - b.ping); if (e.data[0] !== '{') return; const m = JSON.parse(e.data); if (m.t === 'hi') { b.on = true; b.rate = m.rate; } if (m.t === 'rate') b.rate = m.r; if (m.t === 'time') trips.push(Date.now() - m.echo); }; L.push(b); await wait(20);
}
const t0 = Date.now(); let last = t0, told = t0;
while (Date.now() - t0 < sec * 1000) {
  await wait(50); const now = Date.now(), dt = (now - last) / 1000; last = now;
  for (const b of L) { if (!b.on || b.ws.readyState !== 1) continue; const v = b.still ? 0 : b.bike ? 5 : 1.6; if ((b.turn -= dt) < 0) { b.turn = 1 + R() * 4; b.a = Math.hypot(b.x - X, b.z - Z) > 28 ? Math.atan2(X - b.x, Z - b.z) : b.a + (R() - 0.5) * 2; } b.x += Math.sin(b.a) * v * dt; b.z += Math.cos(b.a) * v * dt;
    if (!b.still || !b.told) if (now - (b.s || 0) >= 100) { b.s = now; b.q.push([now, b.x, b.z, b.a + Math.PI]); }
    if (b.q.length && now - b.at >= b.rate) { b.at = now; const q = b.q.splice(0), w = new DataView(new ArrayBuffer(6 + q.length * 16)); w.setUint8(0, 1); w.setUint32(1, q[0][0] % 2 ** 32, true); w.setUint8(5, q.length); q.forEach((s, i) => { const o = 6 + i * 16; w.setUint16(o, s[0] - q[0][0], true); w.setInt32(o + 2, s[1] * 256, true); w.setInt32(o + 6, s[2] * 256, true); w.setUint16(o + 12, Math.round(Math.atan2(Math.sin(s[3]), Math.cos(s[3])) / Math.PI * 32767) & 65535, true); w.setUint8(o + 14, (b.bike ? 1 : 0) | (b.still ? 128 : 0)); w.setUint8(o + 15, b.bike ? 0xe3 : 0); }); b.ws.send(w.buffer); sent++; b.told = true; }
    if (R() < dt / 25) { b.ws.send(JSON.stringify({ t: 'say', m: TALK[R() * TALK.length | 0] })); sent++; } if (R() < dt / 5) { b.ws.send(JSON.stringify({ t: 'time', now })); sent++; } }
  if (now - told > 10000) { trips.sort((a, b) => a - b); console.log(`${Math.round((now - t0) / 1000)} s  in ${Math.round(sent / (now - told) * 1000)}/s  out ${Math.round(got / (now - told) * 1000)}/s, ${Math.round(bytes / (now - told))} kB/s  answer ${trips[trips.length >> 1]} ms, slowest ${trips.at(-1)} ms  rate ${L[0].rate} ms  closed ${closed}`); told = now; sent = got = bytes = 0; trips = []; }
}
process.exit(0);
