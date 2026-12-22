// server/worker.js: the multiplayer relay for Delft Simulator, a Cloudflare Worker with one Durable Object ("Campus")
// that holds every connected player's WebSocket and relays small JSON messages between them.
//
// Protocol (all JSON):
//   client -> server  { t: 'hello', name, look }            once, and again when the player changes look or name
//                     { t: 's', x, y, z, yaw, m, w, b }      position and pose, ~10 per second
//                     { t: 'e', e: 'wave' | 'sport', d? }    a one-off event (sport: a hit, a point, a kick)
//   server -> client  { t: 'welcome', id, count }, { t: 'join' | 'hello', id, name, look }, { t: 's', id, ... },
//                     { t: 'e', id, e, d? }, { t: 'leave', id }, { t: 'count', count }
// Limits: 64 players per room, messages over 1 KB dropped, at most ~30 messages per second per player.
// Deploy: see server/README.md (free Cloudflare account, `npx wrangler deploy`).

const MAX = 64;

export default {
  async fetch(req, env) {
    const url = new URL(req.url);
    if (url.pathname === '/health') return new Response('ok');
    if (req.headers.get('Upgrade') !== 'websocket') return new Response('Delft Simulator relay: connect with a WebSocket.', { status: 426 });
    const room = env.CAMPUS.get(env.CAMPUS.idFromName('main'));
    return room.fetch(req);
  },
};

export class Campus {
  constructor(state) { this.state = state; this.players = new Map(); this.next = 1; }

  async fetch(req) {
    if (this.players.size >= MAX) return new Response('Campus is full', { status: 503 });
    const [client, server] = Object.values(new WebSocketPair());
    server.accept();
    const id = this.next++;
    const p = { id, ws: server, hello: null, last: null, budget: 30, t: Date.now() };
    this.players.set(id, p);
    server.send(JSON.stringify({ t: 'welcome', id, count: this.players.size }));
    for (const o of this.players.values()) if (o !== p) {
      if (o.hello) server.send(JSON.stringify({ ...o.hello, t: 'join', id: o.id }));
      if (o.last) server.send(JSON.stringify({ ...o.last, id: o.id }));
    }
    this.broadcast({ t: 'count', count: this.players.size });
    server.addEventListener('message', ev => this.onMessage(p, ev.data));
    const bye = () => { if (this.players.delete(id)) { this.broadcast({ t: 'leave', id }); this.broadcast({ t: 'count', count: this.players.size }); } };
    server.addEventListener('close', bye);
    server.addEventListener('error', bye);
    return new Response(null, { status: 101, webSocket: client });
  }

  onMessage(p, data) {
    const now = Date.now();
    p.budget = Math.min(30, p.budget + (now - p.t) * 0.03); p.t = now;
    if (p.budget < 1 || typeof data !== 'string' || data.length > 1024) return;
    p.budget--;
    let m; try { m = JSON.parse(data); } catch { return; }
    if (m.t === 'hello') {
      const name = String(m.name || '').replace(/[^\p{L}\p{N} _.\-']/gu, '').slice(0, 18) || 'Student';
      const look = m.look && typeof m.look === 'object' ? Object.fromEntries(Object.entries(m.look).filter(([k, v]) => /^[a-zA-Z]{1,12}$/.test(k) && Number.isInteger(v) && v >= 0 && v < 64)) : {};
      p.hello = { t: 'hello', name, look };
      this.broadcast({ ...p.hello, id: p.id }, p);
    } else if (m.t === 's') {
      const n = v => (Number.isFinite(v) ? Math.max(-5000, Math.min(5000, v)) : 0);
      p.last = { t: 's', x: n(m.x), y: n(m.y), z: n(m.z), yaw: n(m.yaw), m: String(m.m || 'walk').slice(0, 10), w: m.w ? 1 : 0, b: /^#[0-9a-f]{6}$/i.test(m.b) ? m.b : '#1f1f22' };
      this.broadcast({ ...p.last, id: p.id }, p);
    } else if (m.t === 'e' && m.e === 'sport' && m.d && typeof m.d === 'object') { // a hit, a point, a kick: only short words, numbers and short lists of numbers
      const d = {}; for (const [k, v] of Object.entries(m.d).slice(0, 8)) if (/^[a-z]{1,2}$/.test(k)) { if (typeof v === 'string' && /^[a-z0-9]{1,12}$/i.test(v)) d[k] = v; else if (Number.isFinite(v)) d[k] = v; else if (Array.isArray(v) && v.length <= 6 && v.every(Number.isFinite)) d[k] = v; }
      this.broadcast({ t: 'e', id: p.id, e: 'sport', d }, p);
    } else if (m.t === 'e' && m.e === 'wave') {
      this.broadcast({ t: 'e', id: p.id, e: 'wave' }, p);
    }
  }

  broadcast(msg, except) {
    const s = JSON.stringify(msg);
    for (const o of this.players.values()) if (o !== except) { try { o.ws.send(s); } catch { /* closing */ } }
  }
}
