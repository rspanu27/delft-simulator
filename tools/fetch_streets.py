#!/usr/bin/env python3
"""Everything traffic needs, baked into data/streets.json: the driving network with its one-way streets and speeds, the
bus lines that run through the area, zebra crossings, traffic lights, bus stops and the small things beside a street.

  cd tools && python fetch_streets.py    # needs data/osm-outer.raw.json (fetch_outer.py); downloads the rest once
"""
import json, math, os, urllib.parse
import fetch_campus as F
import fetch_outer as O

RAW = os.path.join(F.OUT, 'osm-street.raw.json')
X0, Z0, X1, Z1 = O.X0 - 420, O.Z0 - 420, O.X1 + 420, O.Z1 + 420   # cars drive a little beyond the main map, and turn up from there
inside = lambda p: X0 <= p[0] <= X1 and Z0 <= p[1] <= Z1
campus = lambda p: O.X0 <= p[0] <= O.X1 and O.Z0 <= p[1] <= O.Z1
SPEED = {'motorway': 100, 'trunk': 80, 'primary': 50, 'secondary': 50, 'tertiary': 50, 'residential': 30, 'unclassified': 30, 'living_street': 15, 'busway': 50}
r1 = lambda v: round(v, 1)

def download():
    s, w = O.proj.inv(X0, Z1); n, e = O.proj.inv(X1, Z0); b = f'{s:.4f},{w:.4f},{n:.4f},{e:.4f}'
    q = f'''[out:json][timeout:60];(node["highway"~"^(crossing|traffic_signals|give_way|stop|bus_stop|street_lamp|mini_roundabout)$"]({b});node["traffic_sign"]({b});node["barrier"]({b});node["man_made"~"^(manhole|street_cabinet)$"]({b});node["amenity"~"^(waste_basket|post_box|recycling)$"]({b});relation["type"="route"]["route"~"^(bus|tram)$"]({b}););out body;'''
    d = F.http('https://overpass-api.de/api/interpreter', urllib.parse.urlencode({'data': q}).encode())
    json.dump(d, open(RAW, 'w', encoding='utf-8'))

def main():
    if not os.path.exists(RAW): download()
    osm = json.load(open(os.path.join(F.OUT, 'osm-outer.raw.json'), encoding='utf-8')); ext = json.load(open(RAW, encoding='utf-8'))
    N = {e['id']: O.proj(e['lat'], e['lon']) for e in osm['elements'] + ext['elements'] if e['type'] == 'node'}
    ways = {e['id']: e for e in osm['elements'] if e['type'] == 'way'}
    drive = {}
    for i, w in ways.items():
        t = w.get('tags', {}); hw = t.get('highway', ''); c = hw.replace('_link', '')
        if c not in SPEED or t.get('access') in ('no', 'private') or t.get('motor_vehicle') == 'no' or t.get('tunnel') == 'yes': continue
        drive[i] = (w, t, c)
    use = {}
    for w, _, _ in drive.values():
        for k, n in enumerate(w['nodes']): use[n] = use.get(n, 0) + (2 if k in (0, len(w['nodes']) - 1) else 1)
    ids, xy, edges, wayedges = {}, [], [], {}
    def node(n):
        if n not in ids: ids[n] = len(xy) // 2; xy.extend([r1(N[n][0]), r1(N[n][1])])
        return ids[n]
    names = []
    for i, (w, t, c) in drive.items():
        run = []; ns = [n for n in w['nodes'] if n in N]
        def close():
            if len(run) > 1:
                p = F.simplify_line([N[n] for n in run], 0.35); a, b = node(run[0]), node(run[-1])
                e = {'a': a, 'b': b, 'c': c, 's': r1((F.num(t.get('maxspeed')) or SPEED[c]) / 3.6), 'w': r1(F.road_width(t))}
                mid = [r1(v) for q in p[1:-1] for v in q]
                if mid: e['p'] = mid
                if t.get('oneway') == 'yes' or t.get('junction') == 'roundabout': e['o'] = 1
                if t.get('junction') == 'roundabout': e['r'] = 1
                if t.get('lanes'): e['n'] = int(F.num(t['lanes']) or 1)
                wayedges.setdefault(i, []).append(len(edges)); edges.append(e)
        for n in ns:
            if not inside(N[n]): close(); run = []; continue
            run.append(n)
            if use[n] > 1 and len(run) > 1: close(); run = [n]
        close()
    # bus lines: the stretches of each route that lie inside, as runs of points
    lines = []
    for e in ext['elements']:
        if e['type'] != 'relation' or e['tags'].get('route') != 'bus' or 'lixbus' in e['tags'].get('name', ''): continue
        cur, best, ring, joined = [], [], [], 0
        for m in e['members']:
            if m['type'] != 'way' or m.get('role', '') not in ('', 'forward', 'backward') or m['ref'] not in ways: continue
            ns = ways[m['ref']]['nodes']; t = ways[m['ref']].get('tags', {})
            if 'highway' not in t: continue
            if ring:   # we are on a roundabout: leave it where this way begins (or ends)
                k = next((k for k, n in enumerate(ring) if n in (ns[0], ns[-1]) or (ns[0] == ns[-1] and n in ns)), None)
                cur += ring[1:(k or len(ring) - 1) + 1]; ring = []
            if cur and ns[0] == ns[-1] and cur[-1] in ns:
                k = ns.index(cur[-1]); ring = ns[k:-1] + ns[:k + 1]; continue
            if cur:
                if ns[0] == cur[-1]: pass
                elif ns[-1] == cur[-1]: ns = ns[::-1]
                elif joined < 2 and ns[0] == cur[0]: cur = cur[::-1]
                elif joined < 2 and ns[-1] == cur[0]: cur = cur[::-1]; ns = ns[::-1]
                elif cur[-1] in ns: k = ns.index(cur[-1]); ns = ns[k:]   # joins halfway along a way
                else:
                    if len(cur) > len(best): best = cur
                    cur = []; joined = 0
            cur = cur + (ns[1:] if cur else list(ns)); joined += 1
        if len(cur) > len(best): best = cur
        p = [N[n] for n in best if n in N and inside(N[n])]
        if len(p) < 4: continue
        p = F.simplify_line(p, 0.4); L = sum(math.dist(a, b) for a, b in zip(p, p[1:])); near = sum(1 for q in p if campus(q))
        if L > 700 and near > 4 and max(math.dist(a, b) for a, b in zip(p, p[1:])) < 900: lines.append({'ref': e['tags'].get('ref', ''), 'to': e['tags'].get('to') or e['tags'].get('name', '').split('=> ')[-1].strip(), 'p': [r1(v) for q in p for v in q]})
    K = {'zebra': [], 'signals': [], 'yield': [], 'stops': [], 'lamps': [], 'bins': [], 'post': [], 'cabinets': [], 'glass': []}
    onroad = {n for w, _, _ in drive.values() for n in w['nodes']}
    for e in ext['elements']:
        if e['type'] != 'node': continue
        p = N[e['id']]; t = e.get('tags', {}); q = [r1(p[0]), r1(p[1])]; hw = t.get('highway')
        if not campus(p): continue
        if hw == 'crossing' and (t.get('crossing') in ('zebra', 'marked', 'uncontrolled') or t.get('crossing:markings') in ('zebra', 'yes')) and t.get('crossing:markings') not in ('dots', 'dashes', 'no'): K['zebra'] += q
        elif hw == 'traffic_signals' or t.get('crossing') == 'traffic_signals':
            if e['id'] in onroad: K['signals'] += q
        elif hw == 'give_way': K['yield'] += q
        elif hw == 'bus_stop': K['stops'].append(q + [t.get('name', '').replace('Delft, ', '')])
        elif hw == 'street_lamp': K['lamps'] += q
        elif t.get('amenity') == 'waste_basket': K['bins'] += q
        elif t.get('amenity') == 'post_box': K['post'] += q
        elif t.get('amenity') == 'recycling': K['glass'] += q
        elif t.get('man_made') == 'street_cabinet': K['cabinets'] += q
    out = {'v': 1, 'xy': xy, 'edges': edges, 'lines': lines, **K}
    path = os.path.join(F.OUT, 'streets.json'); json.dump(out, open(path, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
    print(len(xy) // 2, 'nodes', len(edges), 'edges', os.path.getsize(path) // 1024, 'KB', {k: len(v) // (1 if k == 'stops' else 2) for k, v in K.items()})
    print([(l['ref'], l['to'], round(sum(math.dist(l['p'][i:i + 2], l['p'][i + 2:i + 4]) for i in range(0, len(l['p']) - 2, 2)))) for l in lines])

if __name__ == '__main__': main()
