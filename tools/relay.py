#!/usr/bin/env python3
"""Local multiplayer relay for testing (same protocol as server/worker.js). Standard library only.

  python tools/relay.py [port]          # default 8787, listens on 127.0.0.1 only
  open http://127.0.0.1:5391/?mp=ws://127.0.0.1:8787 in two tabs
"""
import asyncio, base64, hashlib, json, re, struct, sys

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8787
GUID = '258EAFA5-E914-47DA-95CA-C5AB0DC85B11'
players = {}
next_id = 1
NAME = re.compile(r"[^\w .\-']", re.UNICODE)


async def send(w, text):
    data = text.encode()
    n = len(data)
    head = bytes([0x81, n]) if n < 126 else bytes([0x81, 126]) + struct.pack('>H', n) if n < 65536 else bytes([0x81, 127]) + struct.pack('>Q', n)
    try:
        w.write(head + data); await w.drain()
    except Exception:
        pass


async def broadcast(msg, except_id=None):
    s = json.dumps(msg)
    for pid, p in list(players.items()):
        if pid != except_id: await send(p['w'], s)


async def read_frame(r):
    b1, b2 = await r.readexactly(2)
    op, masked, n = b1 & 0x0F, b2 & 0x80, b2 & 0x7F
    if n == 126: n = struct.unpack('>H', await r.readexactly(2))[0]
    elif n == 127: n = struct.unpack('>Q', await r.readexactly(8))[0]
    if n > 4096: raise ValueError('too big')
    mask = await r.readexactly(4) if masked else b'\0\0\0\0'
    data = bytes(c ^ mask[i % 4] for i, c in enumerate(await r.readexactly(n)))
    return op, data


async def handle(r, w):
    global next_id
    req = (await r.readuntil(b'\r\n\r\n')).decode(errors='ignore')
    key = re.search(r'Sec-WebSocket-Key:\s*(\S+)', req, re.I)
    if not key:
        w.write(b'HTTP/1.1 426 Upgrade Required\r\n\r\n'); await w.drain(); w.close(); return
    acc = base64.b64encode(hashlib.sha1((key.group(1) + GUID).encode()).digest()).decode()
    w.write(f'HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: {acc}\r\n\r\n'.encode())
    await w.drain()
    pid = next_id; next_id += 1
    p = {'w': w, 'hello': None, 'last': None}
    players[pid] = p
    await send(w, json.dumps({'t': 'welcome', 'id': pid, 'count': len(players)}))
    for oid, o in list(players.items()):
        if oid == pid: continue
        if o['hello']: await send(w, json.dumps({**o['hello'], 't': 'join', 'id': oid}))
        if o['last']: await send(w, json.dumps({**o['last'], 'id': oid}))
    await broadcast({'t': 'count', 'count': len(players)})
    print(f'player {pid} joined ({len(players)} online)', flush=True)
    try:
        while True:
            op, data = await read_frame(r)
            if op == 8: break
            if op == 9: continue
            try: m = json.loads(data)
            except Exception: continue
            if m.get('t') == 'hello':
                p['hello'] = {'t': 'hello', 'name': NAME.sub('', str(m.get('name', '')))[:18] or 'Student', 'look': m.get('look') or {}}
                await broadcast({**p['hello'], 'id': pid}, pid)
            elif m.get('t') == 's':
                p['last'] = {k: m.get(k) for k in ('t', 'x', 'y', 'z', 'yaw', 'm', 'w', 'b')}
                await broadcast({**p['last'], 'id': pid}, pid)
            elif m.get('t') == 'e' and m.get('e') == 'sport' and isinstance(m.get('d'), dict):
                await broadcast({'t': 'e', 'id': pid, 'e': 'sport', 'd': m['d']}, pid)
            elif m.get('t') == 'e' and m.get('e') == 'wave':
                await broadcast({'t': 'e', 'id': pid, 'e': 'wave'}, pid)
    except Exception:
        pass
    finally:
        players.pop(pid, None)
        await broadcast({'t': 'leave', 'id': pid})
        await broadcast({'t': 'count', 'count': len(players)})
        print(f'player {pid} left ({len(players)} online)', flush=True)
        w.close()


async def main():
    server = await asyncio.start_server(handle, '127.0.0.1', PORT)
    print(f'relay on ws://127.0.0.1:{PORT}', flush=True)
    async with server: await server.serve_forever()

if __name__ == '__main__':
    asyncio.run(main())
