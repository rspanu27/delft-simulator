// Checks the rules of the multiplayer server in a second, without running it: who is silenced and for how long, the daily
// limit, players who have gone, floods, and what the word filter does to real names.   node tools/rules_test.mjs
// (tools/server_test.mjs checks the running server.)
import { cleanChat, cleanName } from '../server/words.js';
globalThis.WebSocketRequestResponsePair = class {}; globalThis.WebSocketPair = class { constructor() { this[0] = {}; this[1] = socket(); } };
globalThis.Response = class { constructor(body, o = {}) { this.body = body; this.status = o.status || 200; this.webSocket = o.webSocket; } async text() { return String(this.body); } };
let now = Date.UTC(2026, 5, 1, 12), bad = 0; Date.now = () => now; globalThis.setTimeout = () => 1; globalThis.clearTimeout = () => {}; // time stands still until a check moves it
const { Campus } = await import('../server/worker.js');
const ok = (name, v, info = '') => { if (!v) bad++; console.log(v ? 'ok  ' : 'FAIL', name, v ? '' : info); }, MIN = 60e3;

function socket() { return { out: [], code: 0, send(m) { this.out.push(m); }, close(c) { this.code = c; }, accept() {}, serializeAttachment(a) { this.a = structuredClone(a); }, deserializeAttachment() { return this.a; } }; }
function room(env = {}, name = 'campus-1', store = {}, sockets = []) { // one campus, with everything Cloudflare gives it
  const id = { name, equals: o => o.name === name }, ctx = { id, setWebSocketAutoResponse() {}, blockConcurrencyWhile: f => { ctx.ready = f(); }, storage: { get: async k => store[k], put: (k, v) => { store[k] = structuredClone(v); } }, getWebSockets: () => sockets, acceptWebSocket: ws => sockets.push(ws), getWebSocketAutoResponseTimestamp: () => null };
  return Object.assign(new Campus(ctx, env), { store, sockets, ready: ctx.ready });
}
const upgrade = ip => ({ headers: { get: k => ({ Upgrade: 'websocket', 'CF-Connecting-IP': ip })[k] || null } });
const moveTo = (x = 0) => { const b = new DataView(new ArrayBuffer(22)); b.setUint8(0, 1); b.setUint8(5, 1); b.setInt32(8, x * 256, true); return b.buffer; };
async function join(c, name, ip = name, key = name) {
  await c.fetch(upgrade(ip)); const ws = c.sockets.at(-1), p = { ws, send: m => c.webSocketMessage(ws, JSON.stringify(m)), all: t => ws.out.filter(m => typeof m === 'string').map(m => JSON.parse(m)).filter(m => m.t === t), last: t => p.all(t).at(-1), move: x => c.webSocketMessage(ws, moveTo(x)) };
  p.send({ t: 'hello', v: 2, name, key, look: {}, most: 60 }); p.id = p.last('hi')?.id; return p;
}
const run = c => { for (let i = 0; i < 20 && c.timer; i++) { now = Math.max(now, c.due); c.timer = null; c.flush(); } }; // let the server's own clock run
const crowd = async (c, ...names) => { const L = []; for (const n of names) L.push(await join(c, n)); return L; };

{ // ---- who sees whom: a position that comes in right after everybody was looked up, in the same millisecond
  const c = room(), [a, b, far] = await crowd(c, 'Anna', 'Bram', 'Cleo'), bin = p => p.ws.out.filter(m => typeof m !== 'string' && m[0] === 2).length;
  a.move(0); now = c.due; c.timer = null; c.flush(); ok('who has not said where they are sees nobody', !bin(b) && !bin(far));
  b.move(20); far.move(900); run(c); ok('standing still from the start: seen all the same', bin(a) === 1 && bin(b) === 1, [bin(a), bin(b)]); ok('and not by who is far', !bin(far));
}
{ // ---- nobody moved for a while and Cloudflare put the server to sleep: who sees whom is still right
  const c = room(), [a, b, x] = await crowd(c, 'Anna', 'Bram', 'Cleo'); a.move(0); b.move(10); x.move(20); run(c); b.send({ t: 'hide', id: x.id, on: 1 }); run(c); c.rate = 500; now += MIN;
  const d = room({}, 'campus-1', c.store, c.sockets); await d.ready; for (const p of [a, b, x]) { p.ws.out.length = 0; p.say = m => d.webSocketMessage(p.ws, typeof m === 'number' ? moveTo(m) : JSON.stringify(m)); }
  const left = p => p.ws.out.filter(m => typeof m !== 'string' && m[0] === 3).flatMap(m => Array.from({ length: (m.length - 1) / 2 }, (_, i) => m[1 + i * 2] + m[2 + i * 2] * 256));
  a.say({ t: 'wave' }); x.say({ t: 'wave' }); ok('after a nap: a wave is seen', b.all('wave').some(m => m.id === a.id)); ok('but not from somebody you have hidden', !b.all('wave').some(m => m.id === x.id));
  a.say({ t: 'emote', k: 3 }); x.say({ t: 'emote', k: 3 }); for (const k of [-1, 1.5, '3', null, 99, undefined]) a.say({ t: 'emote', k }); { const L = b.all('emote'); ok('other gestures too, one each, and no nonsense', L.length === 1 && L[0].id === a.id && L[0].k === 3, JSON.stringify(L)); }
  a.say(3000); run(d); ok('who travels away is gone for the others', left(b).includes(a.id) && left(x).includes(a.id), [left(b), left(x)]); { const e = room({}, 'campus-1', d.store, d.sockets); await e.ready; ok('and after the next nap the server still knows where', e.byId.get(a.id).x === 3000 && e.byId.get(b.id).x === 10, [e.byId.get(a.id).x, e.byId.get(b.id).x]); } ok('and who stays, stays', !left(x).includes(b.id) && d.byId.get(x.id).see.has(b.id)); ok('everybody hears how often to send', b.last('rate')?.r === 250, b.last('rate'));
}
{ // ---- silencing
  const c = room(), H = await crowd(c, 'Anna', 'Bram', 'Cleo'); now += 2 * MIN; const x = await join(c, 'Xander'); now += 2 * MIN;
  H[0].send({ t: 'hide', id: x.id, on: 1 }); H[1].send({ t: 'hide', id: x.id, on: 1 }); ok('two players hide somebody: nothing yet', !x.last('note'));
  H[2].send({ t: 'hide', id: x.id, on: 1 }); ok('three: silenced for ten minutes', x.last('note')?.k === 'mute' && x.last('note').s === 600, x.last('note'));
  x.send({ t: 'say', m: 'hello' }); ok('and cannot chat', !x.last('say')); for (let i = 0; i < 10; i++) { now += MIN + 1; for (const q of [...H, x]) q.send({ t: 'wave' }); } x.send({ t: 'say', m: 'hello' }); ok('until those ten minutes are over', x.last('say')?.m === 'hello');
  c.webSocketClose(x.ws, 1000); now += MIN; const y = await join(c, 'Xander'); now += 2 * MIN; for (const h of H) h.send({ t: 'hide', id: y.id, on: 1, again: 1 }); ok('comes back, still hidden by the same three: not silenced again', c.players.size === 4 && !y.last('note'), [c.players.size, y.last('note')]);
}
{ const c = room(), H = []; for (const n of ['Anna', 'Bram', 'Cleo']) H.push(await join(c, n, 'one house')); const x = await join(c, 'Xander'); now += 2 * MIN; for (const h of H) h.send({ t: 'hide', id: x.id, on: 1 }); ok('three from one address count as one', !x.last('note'));
  const f = await join(c, 'Fay'); f.send({ t: 'hide', id: x.id, on: 1 }); const g = await join(c, 'Gus'); g.send({ t: 'hide', id: x.id, on: 1 }); ok('who has just come does not count', !x.last('note'));
  const rude = 'shpx'.replace(/[a-z]/g, k => String.fromCharCode((k.charCodeAt(0) - 84) % 26 + 97)); for (let i = 0; i < 4; i++) { now += 20e3; f.send({ t: 'say', m: rude }); } ok('four rude messages: two minutes', f.last('note')?.s === 120 && f.last('say').m === '****', f.last('note')); }
{ // ---- the daily limit
  const c = room({ DAILY: 41000 }), [a] = await crowd(c, 'Anna'); a.move(); now += 6000; c.flush(); ok('open while there are messages left', !a.last('closed')); c.count = 1001; now += 6000; c.flush();
  ok('closes for everybody when they are used up', a.last('closed')?.until === Date.UTC(2026, 5, 2) && a.ws.code === 4010 && !c.players.size, a.ws.code); const p = await c.fetch(upgrade('late')); ok('and for who comes later', p.status === 101 && c.sockets.length === 1);
  now = Date.UTC(2026, 5, 2, 0, 0, 5); c.webSocketClose(a.ws, 1000); const b = await join(c, 'Bram'); ok('open again after midnight UTC', b.last('hi') && c.count < 100, c.count); }
{ const rooms = {}, env = { DAILY: 50000, CAMPUS: { idFromName: name => ({ name, equals: o => o.name === name }), get: id => ({ fetch: url => (rooms.down ? Promise.reject(new Error('down')) : rooms[id.name].fetch({ url, headers: { get: () => null } })) }) } };
  const one = rooms['campus-1'] = room(env, 'campus-1'), two = rooms['campus-2'] = room(env, 'campus-2'); const [a] = await crowd(one, 'Anna'), [b] = await crowd(two, 'Bram');
  one.count += 6000; two.count += 5000; await two.settle(); ok('all campuses together: one count', one.count > 11000 && Math.abs(one.count - two.count) < 50, [one.count, two.count]); now += 6000; one.flush(); two.flush(); ok('and they close together', a.last('closed') && b.last('closed'));
  const t = two.count; two.count += 700; rooms.down = true; await two.settle(); rooms.down = false; await two.settle(); ok('a report that fails is sent again', one.count >= t + 700 && one.count < t + 900, [t, one.count]); }
{ // ---- players who have gone, and who send too much
  const c = room(), [a, g] = await crowd(c, 'Anna', 'Ghost'); g.send({ t: 'court', c: 't1', i: 1 }); for (let i = 0; i < 50; i++) { now += 5100; a.move(i); c.flush(); } ok('a lost connection is noticed, and its place on the court is free', c.players.size === 1 && a.last('out')?.id === g.id && a.last('court')?.s[1] === 0, c.players.size);
  const f = await join(c, 'Flood'); for (let i = 0; i < 40; i++) f.send({ t: 'wave' }); ok('a burst is fine', !f.ws.code); for (let i = 0; i < 1000; i++) { now += 1; f.send({ t: 'wave' }); } ok('a flood is put out', f.ws.code === 4008 && !c.players.has(f.ws)); const n = c.count; f.send({ t: 'wave' }); ok('and counts no more', c.count === n);
  now += 5000; const b = await join(c, 'Bram'), k = a.all('look').length; for (let i = 0; i < 30; i++) { now += 100; b.send({ t: 'look', name: 'Bram', look: { hair: i } }); } ok('new clothes twice a second at most', a.all('look').length - k <= 6, a.all('look').length - k); }
{ const c = room(), [a, b] = await crowd(c, 'Anna', 'Bram'); a.send({ t: 'court', c: 't1', i: 0 }); b.send({ t: 'court', c: 't1', i: 1 }); ok('the first on the court runs the game', b.last('court').h === a.id); now += 8000; b.move(1); ok('when that player goes quiet, the next one does', b.last('court').h === b.id);
  c.mutes.set('Bram', now + 5 * MIN); c.keep(); b.send({ t: 'court', c: 't1', i: 1 }); const d = room({}, 'campus-1', c.store, c.sockets); await d.ready; b.ws.out.length = 0; d.webSocketMessage(b.ws, JSON.stringify({ t: 'say', m: 'hi' })); ok('after a nap the server still knows who is there, who plays and who is silenced', d.players.size === 2 && d.courts.get('t1')?.s.join() === `${a.id},${b.id},0,0,0,0,0,0` && b.last('note')?.k === 'mute', [d.players.size, d.courts.get('t1')?.s.join(), b.last('note')]); }

// ---- names and sentences that look rude to a machine
const NAMES = `Harshit Harshita Akshit Rakshitha Dikshita Ishita Nishit Ashitosh Shital Shitij Shitanshu Parikshit Lakshita Devanshit Shiting Shitong Fukuda Fukuyama Fukui Fukunaga Kutay Kutlu Kutluhan Kutsal Kutty Kuttan Nazir Nazim Nazia Nazife Nazish Porntip Siriporn Supaporn Wankhede Jebastin Dykstra Dykema Hoermann Hoekstra Hoeve Nique Monique Dick Dikla Fokke Titia Cumhur Semen Analisa Assia Cassandra Nigel Neukirchen Cockburn Dickson Hitesh Bich Phuc Sukhdeep Pakize Klootwijk Raphael Assen Essex Pulla Puttaraju Niggli Raul Anne-Marie José 李雷 Ana_L Nick_Er`.split(' ').map(s => s.replace('_', ' '));
const FINE = ['hoe gaat het?', 'hoe laat is het', 'I graduated cum laude', 'cum ești?', 'the dyke broke', 'he rapped a song', 'the pen is mine', "that's hit it", "let's hit the gym", 'who re-enters?', "who're you", 'dat kan kerel', 'het licht flikkert', 'is it cold', 'push it', 'finish it', 'wash it', 'annals of physics', 'class assignment', 'cocktail', 'analysis', 'therapist', 'see you at 13:45', 'hi!!', 'Привет', '你好'];
const RUDE = 'sh px lbh|s h px|fu vg|s.hpx|xna xre|avt tre|shpxx|fuvvg|f*px|s h p x|ohyyfuvg|jnaxre|cbeauho|ubreraxvaq|xhgqnt|grevat'.replace('f*px', 's*px').replace(/[a-z]/g, k => String.fromCharCode((k.charCodeAt(0) - 84) % 26 + 97)).split('|'); // shifted by 13 letters
const no = NAMES.filter(n => cleanName(n) !== n || cleanChat(`hi ${n}!`).bad), wrong = FINE.filter(s => cleanChat(s).bad), missed = RUDE.filter(s => !cleanChat(s).bad);
ok(`${NAMES.length} real names are allowed`, !no.length, no); ok(`${FINE.length} innocent sentences stay as they are`, !wrong.length, wrong); ok(`${RUDE.length} rude ones do not`, !missed.length, missed);
console.log(bad ? `${bad} failed` : 'all ok'); process.exit(bad ? 1 : 0);
