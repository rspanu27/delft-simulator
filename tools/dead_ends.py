#!/usr/bin/env python3
"""List the places where the baked map may block a real route: footpaths, cycle paths and roads that run into a
building without being tagged as a passage. Writes CHECKLIST.md with a link per spot so someone who knows campus can
say "passage / not a passage". Also lists the passages and raised bridges the game already opens up.

  python tools/dead_ends.py            # reads data/tudelft.json, writes CHECKLIST.md
"""
import json, math, os, sys

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
LAT0, LON0 = 51.999149, 4.374017
KX, KZ = 111320 * math.cos(math.radians(LAT0)), 110574
CORE = 650  # metres from the origin: the walkable campus

def unproj(x, z): return (LAT0 - z / KZ, LON0 + x / KX)
def pts(f): return [(f[i], f[i + 1]) for i in range(0, len(f), 2)]

def inside(rings, x, z):
    c = False
    for r in rings:
        j = len(r) - 1
        for i in range(len(r)):
            xi, zi = r[i]; xj, zj = r[j]
            if (zi > z) != (zj > z) and x < (xj - xi) * (z - zi) / (zj - zi) + xi: c = not c
            j = i
    return c

def main():
    d = json.load(open(os.path.join(ROOT, 'data', 'tudelft.json'), encoding='utf-8'))
    blds = [(b, [pts(r) for r in b['rings']]) for b in d['buildings'] if not b.get('mh')]
    named = {}
    for b, rings in blds:
        xs = [p[0] for p in rings[0]]; zs = [p[1] for p in rings[0]]
        b['_box'] = (min(xs), min(zs), max(xs), max(zs))
    found, seen = [], set()
    for p in d['paths']:
        if p.get('pass') or p['k'] == 'steps': continue
        line = pts(p['p'])
        for i in range(len(line) - 1):
            (ax, az), (bx, bz) = line[i], line[i + 1]
            L = math.hypot(bx - ax, bz - az)
            for k in range(1, max(2, int(L / 1.5))):
                x, z = ax + (bx - ax) * k / int(max(2, L / 1.5)), az + (bz - az) * k / int(max(2, L / 1.5))
                if math.hypot(x, z) > CORE: continue
                for b, rings in blds:
                    x0, z0, x1, z1 = b['_box']
                    if not (x0 < x < x1 and z0 < z < z1): continue
                    if inside(rings, x, z):
                        key = (p.get('id'), b['id'])
                        if key not in seen:
                            seen.add(key)
                            found.append((p, b, x, z))
                        break
    found.sort(key=lambda f: math.hypot(f[2], f[3]))
    out = ['# Spots to check', '',
           'The game blocks these: a mapped path or road runs into a building that is not tagged as a passage in',
           'OpenStreetMap. Mark each one: **passage** (you can walk or cycle through or under it), **not a passage**',
           '(the path stops at a door; the game is right), or **unsure**. Sorted by distance from the EEMCS start point.',
           '', '| # | Where | Path | Building | Map link | Passage? |', '|---|---|---|---|---|---|']
    for n, (p, b, x, z) in enumerate(found, 1):
        lat, lon = unproj(x, z)
        out.append(f"| {n} | {x:.0f}, {z:.0f} m | {p['k']} (way {p.get('id', '?')}) | {b.get('name') or b['id']} | "
                   f"[osm](https://www.openstreetmap.org/?mlat={lat:.6f}&mlon={lon:.6f}#map=19/{lat:.6f}/{lon:.6f}) | |")
    passes = [p for p in d['paths'] if p.get('pass') and math.hypot(*pts(p['p'])[0]) < CORE]
    out += ['', '## Already open in the game', '', 'Passages under buildings (from OSM `tunnel=building_passage` / `covered=yes`):', '']
    for p in passes:
        x, z = pts(p['p'])[0]; lat, lon = unproj(x, z)
        out.append(f"- {p['k']} way {p.get('id')} at {x:.0f}, {z:.0f} m: [osm](https://www.openstreetmap.org/way/{p.get('id')})")
    out += ['', 'Raised parts you can pass under (OSM `min_height` / `building:min_level`):', '']
    for b in d['buildings']:
        if b.get('mh'):
            xs = b['rings'][0][0::2]; zs = b['rings'][0][1::2]
            out.append(f"- {b.get('name') or b['id']} at {sum(xs)/len(xs):.0f}, {sum(zs)/len(zs):.0f} m, {b['mh']} m clear: [osm](https://www.openstreetmap.org/way/{b['id'][1:]})")
    open(os.path.join(ROOT, 'CHECKLIST.md'), 'w', encoding='utf-8').write('\n'.join(out) + '\n')
    print(f'{len(found)} spots to check, {len(passes)} passages open; wrote CHECKLIST.md')

if __name__ == '__main__':
    main()
