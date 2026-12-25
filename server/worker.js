// worker.js: the multiplayer server of Delft Simulator: a Cloudflare Worker with a Durable Object for each campus. It passes
// on who is where, what they say and what happens on the sports grounds. It keeps no accounts and no chat.
//
// Everything is made to fit Cloudflare's free plan, which counts the messages that come IN (2 million a day) and not the
// ones that go out. So a player packs several positions into one message, sends fewer when nobody is near and none when
// standing still or alone, and pace() slows everybody down a little when a busy day would run out of messages.
//
// Messages with text are JSON, movement is binary (little endian):
//   in   u8 1, u32 time (ms), u8 n, then n times 16 bytes: u16 ms after that time, i32 x, i32 z (1/256 m), i16 y (cm), u16 yaw,
//        u8 what they are doing (src/net.js MODES, + 64 waving, + 128 standing still), u8 bike colour or seat
//   out  u8 2, then for each player u16 id, u8 length in samples, u32 time, the samples        those in sight
//        u8 3, then u16 id ...                                                                 no longer in sight
//        u8 4, then u16 id, i16 x, i16 z ...                                                   everybody, for the map
import { cleanChat, cleanName } from './words.js';
import { running, held, deaf, brake, release } from '../src/world.js';

const VERSION = 2, ROOMS = 5, FULL = 200;                       // so many campuses, so many players on each
const SEE = 230, LOSE = 270, HEAR = 50, MOST = 60;              // metres: in sight, out of sight again, within earshot; and how many you see at most
const DAILY = 2_000_000, SPARE = 40_000, REQUEST = 20;          // messages a day, for all campuses together; what is kept back; and what a connection counts for (100,000 requests a day, or twenty messages for each)
const TALK = 1200, SILENCE = 10 * 60e3, HIDERS = 3;             // ms between messages; how long somebody is silenced, and by how many
const HEAD = 6, SAMPLE = 16;

export default {
  async fetch(req, env) {
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Delft Simulator: the multiplayer server.\n');
    if (!(env.ORIGINS || '').split(',').includes(req.headers.get('Origin') || '')) return new Response('Not from here', { status: 403 });
    for (let k = 1; k <= ROOMS; k++) { // the first campus with room
      const res = await env.CAMPUS.get(env.CAMPUS.idFromName(`campus-${k}`), { locationHint: 'weur' }).fetch(req);
      if (res.status !== 503) return res;
    }
    return new Response('Full', { status: 503 });
  },
};

const json = JSON.stringify, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), whole = (v, max) => Number.isInteger(v) && v >= 0 && v < max;
const tag = k => { let h = 2166136261; for (const c of `delft${k}`) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return (h >>> 0).toString(36); }; // the same player again, without telling anybody the key
const LEDGER = 'campus-1'; // the free limit is for all campuses together: the first one keeps the count
const midnight = now => (Math.floor(now / 864e5) + 1) * 864e5;

export class Campus {
  constructor(ctx, env) {
    this.ctx = ctx; this.env = env; this.players = new Map(); this.byId = new Map(); // socket -> player, id -> player
    this.courts = new Map(); this.lines = [running(), running()]; this.on = [new Set(), new Set()]; // the tram lines, and who stands on their track
    this.mutes = new Map(); this.day = 0; this.count = 0; this.kept = 0; this.told = 0; // messages today as far as known here, saved, and reported
    const first = env.CAMPUS?.idFromName(LEDGER); this.book = first && !ctx.id.equals(first) ? env.CAMPUS.get(first) : null;
    this.rate = 250; this.timer = null; this.due = 0; this.viewAt = this.mapAt = this.paceAt = 0; this.newView = this.newMap = false; // somebody moved since the last look, the last map
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair('ping', 'pong')); // answered without waking us
    ctx.blockConcurrencyWhile(async () => { // back from sleep: the sockets are still there
      const s = await ctx.storage.get('state'); if (s) { this.day = s.day; this.count = this.kept = this.told = s.count; this.lines = s.lines || this.lines; this.mutes = new Map(s.mutes || []); }
      for (const ws of ctx.getWebSockets()) { const a = ws.deserializeAttachment(); if (a) this.seat(ws, a); }
      for (const p of this.players.values()) for (const q of this.players.values()) if (q !== p && !p.hid.has(q.key || q.id)) p.see.add(q.id); // who saw whom is forgotten: assume everybody, and the next look tells them who is gone
      if (this.players.size) this.rate = 0; // nor what they were told about this: the next pace() tells them
      for (const p of [...this.players.values()].sort((a, b) => (a.court?.at || 0) - (b.court?.at || 0))) if (p.court) this.take(p, p.court.c, p.court.i, p.court.at);
    });
  }
  // report what came in here and get the total of all campuses back
  async settle() {
    if (!this.book) return; const n = this.count - this.told; this.told = this.count;
    try { const all = +(await (await this.book.fetch(`https://campus/used?n=${n}`)).text()); if (!(all >= n)) throw new Error('no count'); this.count += all - this.told; this.told = all; } catch { this.told -= n; }
  }
  used(n, now) { this.spent(now); this.count += n + REQUEST; this.keep(); return new Response(String(this.count)); }
  keep() { this.kept = this.count; if (this.count - this.told > 1500) this.settle(); this.ctx.storage.put('state', { day: this.day, count: this.count, lines: this.lines, mutes: [...this.mutes].filter(m => m[1] > Date.now()) }); }
  seat(ws, a) { const p = { ws, id: a.id, name: a.name, look: a.look, key: a.key, ip: a.ip, since: a.since, court: a.court || null, hid: new Set(a.hid || []), by: a.by || [], x: a.x || 0, z: a.z || 0, last: a.last ? new Uint8Array(a.last) : null, ready: a.ready, see: new Set(), wait: [], budget: 40, over: 0, dressed: 0, at: Date.now(), talk: [], strikes: [], moved: 0, saved: 0, most: a.most || MOST }; this.players.set(ws, p); this.byId.set(p.id, p); return p; }
  save(p) { p.saved = Date.now(); try { p.ws.serializeAttachment({ id: p.id, name: p.name, look: p.look, key: p.key, ip: p.ip, since: p.since, court: p.court, hid: [...p.hid].slice(0, 100), by: p.by, x: p.x, z: p.z, last: p.last ? [...p.last] : null, ready: p.ready, most: p.most }); } catch { /* closing */ } }
  tell(p, m) { try { p.ws.send(typeof m === 'string' || m instanceof Uint8Array ? m : json(m)); } catch { /* closing */ } }
  all(m, but = null) { const s = json(m); for (const p of this.players.values()) if (p !== but && p.ready) this.tell(p, s); }

  async fetch(req) {
    const now = Date.now(); if (req.headers.get('Upgrade') !== 'websocket') return this.used(+new URL(req.url).searchParams.get('n') || 0, now); // another campus: the Worker lets nobody else through
    this.sweep(now); this.spent(now); this.count += REQUEST; if (!this.players.size) await this.settle();
    if (this.players.size >= FULL) return new Response('Full', { status: 503 });
    if (this.spent(now)) { const [client, server] = Object.values(new WebSocketPair()); server.accept(); server.send(json({ t: 'closed', until: midnight(now) })); server.close(4010, 'limit'); return new Response(null, { status: 101, webSocket: client }); }
    const [client, server] = Object.values(new WebSocketPair()); this.ctx.acceptWebSocket(server);
    let id = 1; for (const k of this.byId.keys()) id = Math.max(id, k + 1); if (id > 65000) { id = 1; while (this.byId.has(id)) id++; }
    this.save(this.seat(server, { id, name: 'Student', look: {}, ip: req.headers.get('CF-Connecting-IP') || '', since: now, ready: false }));
    return new Response(null, { status: 101, webSocket: client });
  }
  spent(now) { const d = Math.floor(now / 864e5); if (d !== this.day) { this.day = d; this.count = this.kept = this.told = 0; } return this.count > (+this.env.DAILY || DAILY) - SPARE; }
  sweep(now) { for (const [ws, p] of this.players) { const heard = Math.max(p.since, p.at, +(this.ctx.getWebSocketAutoResponseTimestamp(ws) || 0)); if (now - heard > 200e3 || (!p.ready && now - p.since > 20e3)) { try { ws.close(4000, 'gone'); } catch { /* it is */ } this.bye(ws); } } }

  webSocketClose(ws, code) { try { ws.close(code === 1005 || code === 1006 ? 1000 : code); } catch { /* closed */ } this.bye(ws); }
  webSocketError(ws) { this.bye(ws); }
  bye(ws) {
    const p = this.players.get(ws); if (!p) return; this.players.delete(ws); this.byId.delete(p.id);
    for (const k of [0, 1]) this.track(p, k, 0); if (p.court) this.give(p); for (const q of this.players.values()) q.see.delete(p.id);
    if (p.ready) this.all({ t: 'out', id: p.id }); if (!this.players.size) this.keep();
  }

  webSocketMessage(ws, data) {
    const p = this.players.get(ws); if (!p) return; const now = Date.now();
    this.count++; if (this.count - this.kept > 1500) this.keep();
    p.budget = Math.min(40, p.budget + (now - p.at) * 0.02); p.at = now; // twenty a second at most; who keeps sending more is put out, because every message counts for the day
    if (p.budget < 1) { if (++p.over > 200) { try { ws.close(4008, 'too much'); } catch { /* closed */ } this.bye(ws); } return; } if (p.budget > 30) p.over = 0; p.budget--;
    if (typeof data !== 'string') { if (p.ready) this.move(p, new Uint8Array(data), now); return; }
    if (data.length > 1500) return; let m; try { m = JSON.parse(data); } catch { return; } if (!m || typeof m !== 'object') return;
    if (m.t === 'hello') return this.hello(p, m, now); if (!p.ready) return;
    if (m.t === 'look') { if (now - p.dressed < 500) return; p.dressed = now; /* everybody near has to draw it */ this.dress(p, m); this.save(p); this.all({ t: 'look', id: p.id, name: p.name, look: p.look }, p); }
    else if (m.t === 'say') this.say(p, m.m, now);
    else if (m.t === 'wave') this.near(p, { t: 'wave', id: p.id }); else if (m.t === 'emote' && whole(m.k, 32)) this.near(p, { t: 'emote', id: p.id, k: m.k }); else if (m.t === 'time') this.tell(p, { t: 'time', now, echo: m.now });
    else if (m.t === 'hide') this.hide(p, this.byId.get(m.id), !!m.on, now, !!m.again);
    else if (m.t === 'court') this.court(p, m);
    else if (m.t === 'sp' && p.court && m.d && typeof m.d === 'object') { const s = json({ t: 'sp', id: p.id, c: p.court.c, d: m.d }), mates = this.courts.get(p.court.c)?.s || []; for (const q of this.players.values()) if (q !== p && q.ready && (q.see.has(p.id) || mates.includes(q.id))) this.tell(q, s); }
    else if (m.t === 'ball' && Array.isArray(m.b) && m.b.length === 7 && m.b.every(Number.isFinite)) this.near(p, { t: 'ball', id: p.id, b: m.b }); // the loose ball behind X
    else if (m.t === 'tram' && whole(m.k, 2)) this.track(p, m.k, m.b);
  }

  dress(p, m) {
    const n = cleanName(m.name); p.name = n || 'Student'; if (!n && String(m.name || '').trim() && m.name !== 'Student') this.tell(p, { t: 'note', k: 'name' });
    p.look = m.look && typeof m.look === 'object' ? Object.fromEntries(Object.entries(m.look).filter(([k, v]) => /^[a-zA-Z]{1,12}$/.test(k) && whole(v, 64)).slice(0, 16)) : {};
  }
  hello(p, m, now) {
    if (p.ready) return; if (m.v !== VERSION) { this.tell(p, { t: 'old' }); p.ws.close(4001, 'version'); return; }
    this.dress(p, m); p.key = String(m.key || '').slice(0, 40) || `guest${p.id}`; p.most = clamp(m.most | 0, 8, MOST); p.ready = true; this.save(p);
    const others = [...this.players.values()].filter(q => q.ready && q !== p);
    this.tell(p, { t: 'hi', id: p.id, now, echo: m.now, rate: this.rate || 250, lines: this.lines, courts: [...this.courts].map(([c, k]) => [c, k.s, k.o[0]]), players: others.map(q => [q.id, q.name, q.look, tag(q.key || q.id)]) });
    this.all({ t: 'in', id: p.id, name: p.name, look: p.look, tag: tag(p.key || p.id) }, p); this.viewAt = 0; this.soon(60);
  }

  // ---- movement
  move(p, b, now) {
    const n = b[5]; if (b[0] !== 1 || !n || n > 24 || b.length !== HEAD + n * SAMPLE) return; const v = new DataView(b.buffer, b.byteOffset), o = HEAD + (n - 1) * SAMPLE;
    const x = v.getInt32(o + 2, true) / 256, z = v.getInt32(o + 6, true) / 256; if (Math.abs(x) > 6000 || Math.abs(z) > 6000) return;
    p.x = x; p.z = z; p.moved = now; this.newView = this.newMap = true; p.wait.push(b); if (p.wait.length > 6) p.wait.shift();
    p.last = new Uint8Array(HEAD + SAMPLE); p.last.set(b.subarray(0, HEAD)); p.last[5] = 1; p.last.set(b.subarray(o), HEAD); // where they are now, for who comes in sight
    if (now - p.saved > 15e3) this.save(p);
    if (p.court) this.awake(p, now); this.soon(p.court ? 15 : 90);
  }
  soon(ms) { const at = Date.now() + ms; if (this.timer && this.due <= at) return; clearTimeout(this.timer); this.due = at; this.timer = setTimeout(() => { this.timer = null; this.flush(); }, ms); }
  flush() {
    const now = Date.now(), L = [...this.players.values()].filter(p => p.ready), size = p => p.wait.reduce((n, b) => n + 2 + b.length - 1, 0);
    if (now - this.viewAt > 450) { this.viewAt = now; this.newView = false; for (const p of L) this.look(p, L); }
    for (const p of L) { // everything new about those this player can see, in one message
      let n = 1; for (const id of p.see) { const q = this.byId.get(id); if (q?.wait.length) n += size(q); } if (n === 1) continue;
      const out = new Uint8Array(n); out[0] = 2; let o = 1; for (const id of p.see) for (const b of this.byId.get(id)?.wait || []) o = this.pack(out, o, id, b); this.tell(p, out);
    }
    for (const p of L) p.wait.length = 0;
    if (now - this.mapAt > 4000 && L.length > 1 && this.newMap) { this.mapAt = now; this.newMap = false; const out = new Uint8Array(1 + L.length * 6), v = new DataView(out.buffer); out[0] = 4; L.forEach((p, i) => { v.setUint16(1 + i * 6, p.id, true); v.setInt16(3 + i * 6, p.x, true); v.setInt16(5 + i * 6, p.z, true); }); for (const p of L) this.tell(p, out); }
    if (now - this.paceAt > 5000) this.pace(now, L);
    if (this.newView) this.soon(460); else if (this.newMap && L.length > 1) this.soon(Math.max(100, 4010 - (now - this.mapAt))); // so nobody's last step is missed
    else for (const p of L) if (p.moved >= p.saved) this.save(p); // nothing left to do: Cloudflare may put us to sleep now
  }
  pack(out, o, id, b) { out[o] = id & 255; out[o + 1] = id >> 8; out[o + 2] = b[5]; out.set(b.subarray(1, 5), o + 3); out.set(b.subarray(HEAD), o + 7); return o + 2 + b.length - 1; }
  look(p, L) { // who is in sight: the nearest ones, not the ones this player has hidden
    if (!p.last) return; let near = []; // has not said yet where they are
    for (const q of L) { if (q === p || !q.last || p.hid.has(q.key || q.id)) continue; const d = Math.hypot(q.x - p.x, q.z - p.z); if (d < (p.see.has(q.id) ? LOSE : SEE)) near.push([d - (p.see.has(q.id) ? 8 : 0), q]); }
    if (near.length > p.most) near = near.sort((a, b) => a[0] - b[0]).slice(0, p.most);
    const see = new Set(near.map(e => e[1].id)), fresh = near.filter(([, q]) => !p.see.has(q.id) && !q.wait.length), gone = [...p.see].filter(id => !see.has(id)); p.see = see;
    if (gone.length) { const out = new Uint8Array(1 + gone.length * 2); out[0] = 3; gone.forEach((id, i) => { out[1 + i * 2] = id & 255; out[2 + i * 2] = id >> 8; }); this.tell(p, out); }
    if (fresh.length) { const out = new Uint8Array(1 + fresh.length * (HEAD + SAMPLE + 1)); out[0] = 2; let o = 1; for (const [, q] of fresh) o = this.pack(out, o, q.id, q.last); this.tell(p, out); }
  }
  // how long players wait between messages (ms): what is left for today, spread over the next three hours at most
  pace(now, L) {
    this.paceAt = now; this.sweep(now); if (this.spent(now)) return this.shut(now);
    const left = (+this.env.DAILY || DAILY) - SPARE - this.count, busy = Math.max(1, L.filter(p => now - p.moved < 6000).length), each = left / Math.min(3 * 3600, (midnight(now) - now) / 1000) / busy;
    const rate = Math.round(clamp(1000 / each, 250, 2000) / 50) * 50; if (rate !== this.rate) { this.rate = rate; this.all({ t: 'rate', r: rate }); }
  }
  shut(now) { // everybody out at once: nobody is left to be told who leaves
    const all = [...this.players.values()]; for (const m of [this.players, this.byId, this.courts, ...this.on]) m.clear();
    for (const p of all) { this.tell(p, { t: 'closed', until: midnight(now) }); try { p.ws.close(4010, 'limit'); } catch { /* closed */ } } this.keep();
  }
  near(p, m, r = 0) { const s = json(m); for (const q of this.players.values()) if (q !== p && q.ready && (r ? Math.hypot(q.x - p.x, q.z - p.z) < r && !q.hid.has(p.key || p.id) : q.see.has(p.id))) this.tell(q, s); }

  // ---- talking
  say(p, text, now) {
    const until = this.mutes.get(p.key) || 0; if (until > now) return this.tell(p, { t: 'note', k: 'mute', s: Math.ceil((until - now) / 1000) });
    p.talk = p.talk.filter(t => now - t < 15e3); if (now - (p.talk.at(-1) || 0) < TALK || p.talk.length >= 6) return this.tell(p, { t: 'note', k: 'slow' });
    const { text: m, bad } = cleanChat(text); if (!m) return; p.talk.push(now);
    if (bad) { p.strikes = [...p.strikes.filter(t => now - t < 5 * 60e3), now]; if (p.strikes.length >= 4) { this.mutes.set(p.key, now + 2 * 60e3); this.keep(); p.strikes = []; return this.tell(p, { t: 'note', k: 'mute', s: 120 }); } }
    this.tell(p, { t: 'say', id: p.id, m }); this.near(p, { t: 'say', id: p.id, m }, HEAR);
  }
  // hidden: you see and hear nothing of them any more. Three who have been here a while, from different places: they are silenced
  hide(p, q, on, now, again) { // again: hidden on an earlier day, their browser says so by itself. That is no new vote
    if (!q || q === p) return; const k = q.key || q.id; if (!on) { p.hid.delete(k); this.save(p); this.viewAt = 0; return this.soon(30); }
    p.hid.add(k); this.save(p); this.viewAt = 0; this.soon(30);
    if (again || now - p.since < 60e3) return; q.by = q.by.filter(h => now - h.at < 10 * 60e3 && h.key !== p.key && !(h.ip && h.ip === p.ip)); q.by.push({ at: now, key: p.key, ip: p.ip });
    if (q.by.length >= HIDERS) { q.by = []; this.mutes.set(q.key, now + SILENCE); this.keep(); this.tell(q, { t: 'note', k: 'mute', s: SILENCE / 1000 }); }
    this.save(q);
  }

  // ---- the sports grounds: who has which place. The first to come runs the game for the others (src/sports)
  court(p, m) {
    if (m.i === -1) { if (p.court) { this.give(p); this.save(p); } return; } if (typeof m.c !== 'string' || !/^[a-z0-9-]{1,12}$/i.test(m.c) || !whole(m.i, 8) || (!this.courts.has(m.c) && this.courts.size > 12)) return;
    if (p.court) this.give(p); if (!this.take(p, m.c, m.i, Date.now())) this.tell(p, { t: 'court', c: m.c, s: this.courts.get(m.c).s, h: this.courts.get(m.c).o[0], no: 1 }); this.save(p);
  }
  take(p, c, i, at) { let k = this.courts.get(c); if (!k) this.courts.set(c, k = { s: Array(8).fill(0), o: [] }); if (k.s[i]) { p.court = null; return false; } k.s[i] = p.id; k.o.push(p.id); p.court = { c, i, at }; this.all({ t: 'court', c, s: k.s, h: k.o[0] }); return true; }
  give(p) { const { c, i } = p.court, k = this.courts.get(c); p.court = null; if (!k) return; if (k.s[i] === p.id) k.s[i] = 0; k.o = k.o.filter(id => id !== p.id); if (!k.o.length) this.courts.delete(c); this.all({ t: 'court', c, s: k.s, h: k.o[0] || 0 }); }

  // the host has gone quiet (a phone in a pocket, a lost connection): the next one takes over
  awake(p, now) { const k = this.courts.get(p.court.c), h = this.byId.get(k?.o[0]); if (!k || k.o.length < 2 || !h || h === p || now - h.at < 7000) return; k.o.push(k.o.shift()); this.all({ t: 'court', c: p.court.c, s: k.s, h: k.o[0] }); }

  // ---- somebody steps in front of a tram (b: it brakes in so many seconds), or off the track again (0)
  track(p, k, b) {
    const t = Date.now() / 1000, on = this.on[k], s = this.lines[k];
    if (b) { if (on.has(p.id) && held(s, t)) return; on.add(p.id); if (held(s, t) || deaf(s, t)) return; this.lines[k] = brake(s, t, clamp(+b || 1, 0.5, 4)); }
    else { if (!on.delete(p.id) || on.size || !held(s, t)) return; this.lines[k] = release(s, t); }
    this.all({ t: 'tram', k, s: this.lines[k] }); this.keep();
  }
}
