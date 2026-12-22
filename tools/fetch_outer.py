#!/usr/bin/env python3
"""Both maps from one download: the campus (data/tudelft.json, MAIN_RECT) and the city around it (data/outer.json).

  python tools/fetch_outer.py            # downloads once (cached in data/osm-outer.raw.json), then bakes
Nobody walks in the outer map, it is only seen from the campus: coarser outlines, no benches, no single trees, small sheds left
out, and beyond 420 m only buildings large or tall enough to show on the skyline.
"""
import json, math, os
import fetch_campus as F

CENTER = (51.999149, 4.374017)                 # local (0, 0): in front of EEMCS
MAIN_RECT = (-930.0, -1440.0, 1095.0, 1570.0)  # the main map in local metres: the campus out to the far side of the canals round it
R = 720                                        # how far the city goes on beyond it
proj = F.Proj(*CENTER)
X0, Z0, X1, Z1 = MAIN_RECT

def main():
    s, w = proj.inv(X0 - R, Z1 + R); n, e = proj.inv(X1 + R, Z0 - R)
    cache = os.path.join(F.OUT, 'osm-outer.raw.json')
    if os.path.exists(cache): osm = json.load(open(cache, encoding='utf-8'))
    else:
        osm = F.overpass(round(s, 5), round(w, 5), round(n, 5), round(e, 5)); json.dump(osm, open(cache, 'w', encoding='utf-8'))
    ms, mw = proj.inv(X0, Z1); mn, me = proj.inv(X1, Z0)
    MAIN = F.bake(osm, proj, [ms, mw, mn, me], 'tudelft', 48, lambda *a: None)
    MAIN['bbox'] = [round(v, 6) for v in MAIN['bbox']]
    pts = lambda f: [(f[i], f[i + 1]) for i in range(0, len(f), 2)]
    gap = lambda p: math.hypot(max(X0 - p[0], p[0] - X1, 0), max(Z0 - p[1], p[1] - Z1, 0))   # metres outside the main map
    def touches(r): # does the outline's box meet the main map?
        xs, zs = [p[0] for p in r], [p[1] for p in r]; return min(xs) < X1 and max(xs) > X0 and min(zs) < Z1 and max(zs) > Z0
    MAIN['areas'] = [a for a in MAIN['areas'] if touches(pts(a['rings'][0]))]
    json.dump(MAIN, open(os.path.join(F.OUT, 'tudelft.json'), 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
    print('main:', len(MAIN['buildings']), 'buildings', len(MAIN['paths']), 'paths', os.path.getsize(os.path.join(F.OUT, 'tudelft.json')) // 1024, 'KB')
    d = F.bake(osm, proj, [s, w, n, e], 'outer', 8, lambda *a: None)
    known = {b['id'] for b in MAIN['buildings']}; B = []
    for b in d['buildings']:
        if b['id'] in known or b.get('mh'): continue
        r = F.simplify_ring(pts(b['rings'][0]), 1.0); g = gap(r[0]); a = abs(F.signed_area(r)) if len(r) > 2 else 0
        if a < 30 or (g > 420 and b['h'] < 14 and a < 700): continue
        o = {'id': b['id'], 'h': b['h'], 'rings': [[round(v, 1) for p in r for v in p]]}
        for k in ('roof', 'lv', 'kind', 'name'):
            if k in b: o[k] = b[k]
        B.append(o)
    kp = {p['id'] for p in MAIN['paths']}
    P = [{k: v for k, v in p.items() if k in ('k', 'w', 'p', 'br', 'id')} for p in d['paths'] if p['id'] not in kp and (p['k'] in ('road', 'cycle') or gap(pts(p['p'])[0]) < 200)]
    ka = {a['id'] for a in MAIN['areas']}
    A = [{'k': a['k'], 'id': a['id'], 'rings': [[round(v, 1) for q in F.simplify_ring(pts(r), 2.0) for v in q] for r in a['rings']]} for a in d['areas'] if a['id'] not in ka and a['k'] != 'campus']
    A = [a for a in A if len(a['rings'][0]) >= 6]
    T = [v for p in pts(d['trees']) if 0 < gap(p) < 260 for v in p]
    out = {'v': 1, 'rect': [round(v, 1) for v in (X0 - R, Z0 - R, X1 + R, Z1 + R)], 'buildings': B, 'paths': P, 'areas': A, 'waterways': d['waterways'], 'trees': T, 'tram': d['tram'], 'bridges': []}
    path = os.path.join(F.OUT, 'outer.json'); json.dump(out, open(path, 'w', encoding='utf-8'), separators=(',', ':'), ensure_ascii=False)
    print(len(B), 'buildings', len(P), 'paths', len(A), 'areas', len(T) // 2, 'trees', os.path.getsize(path) // 1024, 'KB')

if __name__ == '__main__': main()
