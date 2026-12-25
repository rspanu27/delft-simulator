// Checks the multiplayer server (server/worker.js) while it runs on this computer:
//   cd server && npx wrangler dev --port 8787        then, in another window:  node tools/server_test.mjs
const URL = process.argv[2] || 'ws://127.0.0.1:8787', Origin = 'http://localhost:5391', wait = ms => new Promise(r => setTimeout(r, ms)); let bad = 0;
const ok = (name, v, info = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, v ? '' : info); };
export function pack(L) { // positions in one message, as src/net.js sends them: { t: ms, x, z, yaw, f: flags, b: bike colour }
  const v = new DataView(new ArrayBuffer(6 + L.length * 16)); v.setUint8(0, 1); v.setUint32(1, L[0].t % 2 ** 32, true); v.setUint8(5, L.length);
  L.forEach(({ t, x, z, yaw = 0, f = 0, b = 0 }, i) => { const o = 6 + i * 16; v.setUint16(o, t - L[0].t, true); v.setInt32(o + 2, x * 256, true); v.setInt32(o + 6, z * 256, true); v.setUint16(o + 12, Math.round(Math.atan2(Math.sin(yaw), Math.cos(yaw)) / Math.PI * 32767) & 65535, true); v.setUint8(o + 14, f); v.setUint8(o + 15, b); }); return v.buffer;
}
export async function join(name, o = {}) { // a player: collects what comes in
  const ws = new WebSocket(URL, { headers: { origin: o.origin || Origin } }), p = { ws, got: [], bin: [], pos: new Map(), away: [], map: null, code: 0 }; ws.binaryType = 'arraybuffer';
  ws.onmessage = e => { if (typeof e.data === 'string') { if (e.data[0] === '{') { const m = JSON.parse(e.data); p.got.push(m); if (m.t === 'hi') p.hi = m; } else p.pong = true; return; }
    const b = new DataView(e.data), k = b.getUint8(0); p.bin.push(k); if (k === 2) for (let i = 1; i < b.byteLength;) { const id = b.getUint16(i, true), n = b.getUint8(i + 2), q = i + 7 + (n - 1) * 16; p.pos.set(id, [b.getInt32(q + 2, true) / 256, b.getInt32(q + 6, true) / 256, n]); i += 7 + n * 16; } if (k === 3) for (let i = 1; i < b.byteLength; i += 2) p.away.push(b.getUint16(i, true)); if (k === 4) p.map = (b.byteLength - 1) / 6; };
  ws.onclose = e => { p.code = e.code; }; await new Promise(r => { ws.onopen = r; ws.onerror = r; }); if (ws.readyState !== 1) return p;
  p.send = m => ws.send(JSON.stringify(m)); p.go = (x, z, n = 3, f = 0) => ws.send(pack(Array.from({ length: n }, (_, i) => ({ t: Date.now() + i * 80, x, z, f }))));
  p.send({ t: 'hello', v: o.v || 2, name, look: { hair: 2, top: 3 }, key: o.key || name, now: Date.now() }); for (let i = 0; i < 40 && !p.hi && !p.code; i++) await wait(25); return p;
}
if (import.meta.url.endsWith(process.argv[1]?.replace(/\\/g, '/').split('/').pop())) {
  const of = (p, t) => p.got.filter(m => m.t === t), last = (p, t) => of(p, t).at(-1);
  const a = await join('Anna'), b = await join('Bram'), c = await join('Fuck Er'), t0 = Date.now(); a.go(0, 0); b.go(20, 0); c.go(900, 900); await wait(900);
  ok('welcome', a.hi && b.hi && b.hi.players.some(q => q[1] === 'Anna'), a); ok('clock', Math.abs(a.hi.now - t0) < 1500); ok('others hear of a new player', of(a, 'in').length === 2); ok('rude name refused', last(c, 'note')?.k === 'name' && of(a, 'in')[1].name === 'Student');
  ok('sees who is near', a.pos.has(b.hi.id) && b.pos.has(a.hi.id), [...a.pos]); ok('not who is far', !a.pos.has(c.hi.id) && c.pos.size === 0); ok('position is right', Math.abs(a.pos.get(b.hi.id)?.[0] - 20) < 0.01);
  b.go(30, 1, 5); await wait(250); ok('several positions in one message', a.pos.get(b.hi.id)?.[2] === 5, a.pos.get(b.hi.id));
  a.send({ t: 'say', m: 'hello there' }); await wait(150); ok('chat reaches who is near', last(b, 'say')?.m === 'hello there' && last(a, 'say')?.m === 'hello there'); ok('and nobody else', !last(c, 'say'));
  a.send({ t: 'say', m: 'too quick' }); await wait(150); ok('not too fast', last(a, 'note')?.k === 'slow'); await wait(1200); a.send({ t: 'say', m: 'what the fuck, see spam.com' }); await wait(150); ok('filtered', last(b, 'say')?.m === 'what the ****, see …', last(b, 'say')?.m);
  b.go(500, 0); await wait(700); ok('out of sight', a.away.includes(b.hi.id) && b.away.includes(a.hi.id), a.away); b.go(10, 0); await wait(700);
  b.send({ t: 'hide', id: a.hi.id, on: 1 }); await wait(500); a.send({ t: 'say', m: 'can you hear me' }); await wait(150); ok('hidden: gone, and silent', b.away.filter(i => i === a.hi.id).length === 2 && last(b, 'say')?.m !== 'can you hear me'); b.send({ t: 'hide', id: a.hi.id, on: 0 }); await wait(600);
  a.send({ t: 'emote', k: 4 }); await wait(100); ok('a gesture is seen by who is near', last(b, 'emote')?.k === 4 && last(b, 'emote').id === a.hi.id && !last(c, 'emote'));
  a.send({ t: 'court', c: 'tennis1', i: 0 }); await wait(100); b.send({ t: 'court', c: 'tennis1', i: 0 }); await wait(100); ok('a place is taken once', last(b, 'court')?.no === 1 && last(b, 'court').h === a.hi.id); b.send({ t: 'court', c: 'tennis1', i: 1 }); await wait(100); ok('second place', last(c, 'court')?.s[1] === b.hi.id && last(c, 'court').h === a.hi.id);
  a.send({ t: 'sp', d: { k: 'hit', b: [1, 2, 3] } }); await wait(100); ok('the game is passed on', last(b, 'sp')?.d.k === 'hit' && last(b, 'sp').c === 'tennis1');
  a.send({ t: 'tram', k: 0, b: 2 }); await wait(100); ok('tram brakes for everybody', last(c, 'tram')?.s.to === 0); a.send({ t: 'tram', k: 0, b: 0 }); await wait(100); ok('and drives on', last(c, 'tram')?.s.to === 1);
  a.ws.send('ping'); await wait(100); ok('ping', a.pong); a.ws.close(); await wait(200); ok('leaving frees the place, the other runs the game', last(b, 'out')?.id === a.hi.id && last(b, 'court')?.s[0] === 0 && last(b, 'court').h === b.hi.id, last(b, 'court'));
  const old = await join('Old', { v: 1 }); await wait(100); ok('an old page is told to reload', last(old, 'old') && old.code === 4001, old.code); const no = await join('X', { origin: 'https://evil.example' }); ok('other sites are refused', no.ws.readyState !== 1);
  b.ws.send(new Uint8Array(500)); b.ws.send('{"t":'); b.ws.send('null'); b.send({ t: 'court', c: '../x', i: 99 }); b.send({ t: 'sp', d: 'x' }); b.send({ t: 'say', m: { a: 1 } }); await wait(200); ok('nonsense does no harm', b.ws.readyState === 1);
  for (const p of [b, c]) p.ws.close(); console.log(bad ? `${bad} failed` : 'all ok'); setTimeout(() => process.exit(bad ? 1 : 0), 100);
}
