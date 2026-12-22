#!/usr/bin/env python3
"""Turn a bounding box into one compact JSON the browser can walk around in.

  python3 tools/fetch_campus.py --name mycampus --bbox 40.340,-74.665,40.352,-74.648
  python3 tools/fetch_campus.py --name mycampus --center 40.346,-74.656 --radius 600
  python3 tools/fetch_campus.py --demo            # writes data/sample.json, no network

What it does, once, at bake time (the page never talks to these services):
  1. One Overpass query for buildings, paths and roads, land cover, named areas and trees.
  2. Projects everything to local metres: +x east, +z south, origin at the bbox centre (equirectangular around the
     centre latitude, accurate to centimetres at campus scale).
  3. Cleans it: stitches multipolygon rings, simplifies them (Douglas-Peucker), drops slivers, gives every building a
     height (height tag, else levels * 3.6 + 1.5, else a guess from its type and size).
  4. Samples ground elevation on a regular grid from the Open-Meteo elevation API (free, no key, 100 points per
     request) and re-zeroes it so the centre is y = 0. Falls back to flat ground with a warning.
  5. Writes data/<name>.json with coordinates rounded to 0.1 m.

Standard library only. It sends a generic User-Agent and nothing about you.
"""
import argparse, json, math, os, random, sys, time, urllib.parse, urllib.request

UA = 'campus-toolkit/1.0'
OVERPASS = 'https://overpass-api.de/api/interpreter'
ELEVATION = 'https://api.open-meteo.com/v1/elevation'
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data')
CREDITS = ['© OpenStreetMap contributors (ODbL)', 'Elevation: Open-Meteo (CC BY 4.0), Copernicus DEM GLO-90']


# ---- projection ---------------------------------------------------------------------------------------------------
class Proj:
    """Equirectangular around (lat0, lon0). Use the same numbers anywhere you need to place a real-world point."""
    def __init__(self, lat0, lon0):
        self.lat0, self.lon0 = lat0, lon0
        self.kx = 111320.0 * math.cos(math.radians(lat0))  # metres per degree of longitude here
        self.kz = 110574.0                                   # metres per degree of latitude
    def __call__(self, lat, lon):
        return ((lon - self.lon0) * self.kx, -(lat - self.lat0) * self.kz)
    def inv(self, x, z):
        return (self.lat0 - z / self.kz, self.lon0 + x / self.kx)


# ---- geometry helpers ---------------------------------------------------------------------------------------------
def signed_area(r):
    """Positive for the orientation the browser expects of outer rings (outward wall normal = (dz, -dx))."""
    return sum(r[i][0] * r[(i + 1) % len(r)][1] - r[(i + 1) % len(r)][0] * r[i][1] for i in range(len(r))) / 2

def perimeter(r):
    return sum(math.dist(r[i], r[(i + 1) % len(r)]) for i in range(len(r)))

def _dp(pts, tol):
    if len(pts) < 3: return pts
    (ax, az), (bx, bz) = pts[0], pts[-1]
    L = math.hypot(bx - ax, bz - az) or 1e-9
    best, idx = -1, 0
    for i in range(1, len(pts) - 1):
        d = abs((bx - ax) * (az - pts[i][1]) - (ax - pts[i][0]) * (bz - az)) / L
        if d > best: best, idx = d, i
    if best <= tol: return [pts[0], pts[-1]]
    return _dp(pts[:idx + 1], tol)[:-1] + _dp(pts[idx:], tol)

def simplify_line(pts, tol):
    return _dp(pts, tol)

def simplify_ring(r, tol):
    """Douglas-Peucker on a closed ring: split it at the point farthest from the first one."""
    if r and r[0] == r[-1]: r = r[:-1]
    if len(r) < 4: return r
    far = max(range(len(r)), key=lambda i: math.dist(r[0], r[i]))
    a = _dp(r[:far + 1], tol); b = _dp(r[far:] + [r[0]], tol)
    return a[:-1] + b[:-1]

def stitch(ways):
    """Join open member ways (lists of node ids) end to end into closed rings (multipolygon relations)."""
    ways = [list(w) for w in ways if len(w) > 1]
    rings = []
    while ways:
        cur = ways.pop()
        while cur[0] != cur[-1]:
            for i, w in enumerate(ways):
                if w[0] == cur[-1]: cur += w[1:]
                elif w[-1] == cur[-1]: cur += w[-2::-1]
                elif w[-1] == cur[0]: cur = w[:-1] + cur
                elif w[0] == cur[0]: cur = w[:0:-1] + cur
                else: continue
                ways.pop(i); break
            else: break  # cannot close it (member outside the download): drop
        if cur[0] == cur[-1] and len(cur) > 3: rings.append(cur)
    return rings

def num(s):
    """First number in a tag value ('12 m', '3;4') or None."""
    if not s: return None
    t = ''
    for ch in str(s).replace(',', '.'):
        if ch.isdigit() or (ch == '.' and '.' not in t): t += ch
        elif t: break
    try: return float(t)
    except ValueError: return None

def flat(r):
    return [round(v, 1) for p in r for v in p]


# ---- classification -----------------------------------------------------------------------------------------------
SMALL = {'shed', 'kiosk', 'carport', 'garage', 'hut', 'toilets', 'cabin', 'bunker', 'service', 'transformer_tower'}
HOUSE = {'house', 'detached', 'semidetached_house', 'terrace', 'bungalow', 'farm'}
LARGE = {'garages', 'warehouse', 'industrial', 'hangar', 'sports_hall', 'barn'}
SKIP_BUILDING = {'roof', 'construction', 'no', 'ruins', 'collapsed'}
ROOFS = {'gabled': 'gabled', 'saltbox': 'gabled', 'skillion': 'gabled', 'hipped': 'hipped', 'half-hipped': 'hipped',
         'gambrel': 'hipped', 'mansard': 'hipped', 'side_hipped': 'hipped', 'pyramidal': 'pyramidal'}
ROAD_W = {'motorway': 14, 'trunk': 12, 'primary': 11, 'secondary': 10, 'tertiary': 8, 'residential': 7,
          'unclassified': 6, 'service': 4.5, 'living_street': 5, 'pedestrian': 5, 'footway': 2.4, 'path': 1.8,
          'cycleway': 2.4, 'bridleway': 2, 'track': 3, 'steps': 2.4,
          'motorway_link': 5.5, 'trunk_link': 5.5, 'primary_link': 5, 'secondary_link': 5, 'tertiary_link': 5, 'busway': 6.5}
MAIN_ROADS = ('motorway', 'trunk', 'primary', 'secondary', 'tertiary')

def road_width(t):
    """The mapped width, else by lanes for one carriageway of a divided road, else by class."""
    w = num(t.get('width'))
    if w: return w
    hw = t['highway']; one = t.get('oneway') == 'yes'
    if one and hw in MAIN_ROADS: return (num(t.get('lanes')) or (2 if hw in ('motorway', 'trunk') else 1)) * 3.3 + 1.2
    if one and hw == 'busway': return 4.5
    if one and hw in ('residential', 'unclassified', 'living_street'): return min(ROAD_W[hw], 5)
    return ROAD_W[hw]

def building_height(tags, area):
    h = num(tags.get('height'))
    if h and h > 1: return h
    lv = num(tags.get('building:levels'))
    if lv: return lv * 3.6 + 1.5
    kind = tags.get('building', 'yes')
    if kind in HOUSE: return 7.0
    if kind in SMALL: return 3.5
    if kind in LARGE: return 9.0
    return min(9 + math.sqrt(area) / 6, 19)

def area_kind(t):
    lu, le, na, am = t.get('landuse'), t.get('leisure'), t.get('natural'), t.get('amenity')
    if na == 'water' or lu in ('reservoir', 'basin') or 'water' in t: return 'water'
    if na in ('wood', 'scrub') or lu == 'forest': return 'wood'
    if le in ('pitch', 'track', 'stadium'): return 'pitch'
    if le in ('park', 'garden', 'common', 'playground'): return 'park'
    if lu in ('grass', 'meadow', 'village_green', 'recreation_ground', 'cemetery') or na == 'grassland': return 'grass'
    if am == 'parking' or t.get('place') == 'square' or (t.get('highway') == 'pedestrian' and t.get('area') == 'yes'): return 'paving'
    if am in ('university', 'college'): return 'campus'  # named outline only: not painted
    return None


# ---- network ------------------------------------------------------------------------------------------------------
def http(url, data=None, timeout=120, tries=2, wait=8):
    """A request with a generic User-Agent, retried after a pause (be polite to free services)."""
    for attempt in range(tries):
        try:
            req = urllib.request.Request(url, data=data, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=timeout) as r: return json.loads(r.read())
        except Exception as e:
            if attempt == tries - 1: raise
            print(f'  request failed ({e}); retrying in {wait} s', file=sys.stderr, flush=True); time.sleep(wait)

def overpass(s, w, n, e):
    b = f'{s},{w},{n},{e}'
    q = f"""[out:json][timeout:90];
(
  way["building"]({b}); relation["building"]["type"="multipolygon"]({b});
  way["building:part"]({b});
  way["highway"]({b});
  way["landuse"~"^(grass|meadow|village_green|recreation_ground|forest|reservoir|basin|cemetery)$"]({b});
  relation["landuse"~"^(grass|meadow|forest|reservoir)$"]({b});
  way["leisure"~"^(park|garden|pitch|track|stadium|common|playground)$"]({b});
  relation["leisure"~"^(park|garden|pitch|stadium)$"]({b});
  way["natural"~"^(wood|scrub|water|grassland|tree_row)$"]({b});
  relation["natural"~"^(wood|scrub|water)$"]({b});
  way["amenity"~"^(parking|university|college)$"]({b});
  relation["amenity"~"^(university|college)$"]({b});
  way["place"="square"]({b});
  node["natural"="tree"]({b});
  node["amenity"~"^(bench|bicycle_parking)$"]({b});
  node["leisure"="picnic_table"]({b});
  way["amenity"="bicycle_parking"]({b});
  way["waterway"~"^(canal|river|ditch|drain|stream)$"]({b});
  way["man_made"="bridge"]({b});
  way["railway"~"^(tram|platform)$"]({b});
  way["public_transport"="platform"]({b});
  node["railway"="tram_stop"]({b});
  node["public_transport"="stop_position"]["tram"="yes"]({b});
);
out body;
>;
out skel qt;"""
    print('Overpass: one query for the bbox ...', flush=True)
    body = urllib.parse.urlencode({'data': q}).encode()
    for url in (OVERPASS, 'https://overpass.kumi.systems/api/interpreter', OVERPASS):
        try: return http(url, body, tries=3, wait=20)
        except Exception as e: print(f'  {url} failed: {e}', file=sys.stderr, flush=True)
    raise SystemExit('Overpass unavailable; try again later.')

def elevation_grid(proj, x0, z0, dx, dz, nx, nz):
    """Heights on a regular grid in local metres, rows along +z. Returns None if the service is unreachable."""
    pts = [proj.inv(x0 + i * dx, z0 + j * dz) for j in range(nz) for i in range(nx)]
    out = []
    print(f'Open-Meteo elevation: {len(pts)} samples in {math.ceil(len(pts) / 100)} requests ...', flush=True)
    try:
        for k in range(0, len(pts), 100):
            chunk = pts[k:k + 100]
            qs = urllib.parse.urlencode({'latitude': ','.join(f'{a:.6f}' for a, _ in chunk),
                                         'longitude': ','.join(f'{b:.6f}' for _, b in chunk)})
            out += http(f'{ELEVATION}?{qs}', timeout=30, tries=4, wait=65)['elevation']  # free tier: a minute's pause clears a rate limit
            time.sleep(1)
    except Exception as e:
        print(f'WARNING: elevation unavailable ({e}); using flat ground.', file=sys.stderr)
        return None
    return out


# ---- baking -------------------------------------------------------------------------------------------------------
def bilinear(t, x, z):
    fx = min(max((x - t['x0']) / t['dx'], 0), t['nx'] - 1.001); fz = min(max((z - t['z0']) / t['dz'], 0), t['nz'] - 1.001)
    i, j = int(fx), int(fz); u, v = fx - i, fz - j; h, n = t['h'], t['nx']
    return (h[j * n + i] * (1 - u) + h[j * n + i + 1] * u) * (1 - v) + (h[(j + 1) * n + i] * (1 - u) + h[(j + 1) * n + i + 1] * u) * v

def ground_filter(h, nx, nz):
    """The free elevation is a 90 m surface model: roofs and tree stands show up as bumps. A morphological opening
    (3x3 min, then 3x3 max) removes bumps narrower than the window and keeps the lie of the land; a 3x3 mean smooths
    it. Replace the whole thing with a real bare-earth DEM (LiDAR) where you have one."""
    def win(src, f):
        at = lambda i, j: src[min(max(j, 0), nz - 1) * nx + min(max(i, 0), nx - 1)]
        return [f([at(i + a, j + b) for a in (-1, 0, 1) for b in (-1, 0, 1)]) for j in range(nz) for i in range(nx)]
    return win(win(win(h, min), max), lambda v: sum(v) / 9)

def make_terrain(proj, half_w, half_d, grid, heights_fn, ext=None):
    nx = nz = grid
    x0, z0, x1, z1 = ext or (-half_w, -half_d, half_w, half_d)
    dx, dz = (x1 - x0) / (nx - 1), (z1 - z0) / (nz - 1)
    h = heights_fn(proj, x0, z0, dx, dz, nx, nz) or [0.0] * (nx * nz)
    h = ground_filter(h, nx, nz)
    t = {'x0': round(x0, 1), 'z0': round(z0, 1), 'dx': round(dx, 3), 'dz': round(dz, 3), 'nx': nx, 'nz': nz, 'h': h}
    zero = bilinear(t, 0, 0)
    t['h'] = [round(v - zero, 1) for v in h]
    return t

def bake(osm, proj, bbox, name, grid, heights_fn=elevation_grid):
    nodes, ways, rels = {}, {}, []
    for el in osm['elements']:
        if el['type'] == 'node':
            nodes[el['id']] = proj(el['lat'], el['lon'])
            tg = el.get('tags', {})
            if tg.get('natural') == 'tree': rels.append(('tree', el))
            elif tg.get('amenity') in ('bench', 'bicycle_parking') or tg.get('leisure') == 'picnic_table': rels.append(('prop', el))
            elif tg.get('railway') == 'tram_stop' or (tg.get('public_transport') == 'stop_position' and tg.get('tram') == 'yes'): rels.append(('stop', el))
        elif el['type'] == 'way': ways[el['id']] = el
        elif el['type'] == 'relation': rels.append(('rel', el))
    xy = lambda ids: [nodes[i] for i in ids if i in nodes]
    s, w, n, e = bbox
    (xa, za), (xb, zb) = proj(s, w), proj(n, e)
    ext = (min(xa, xb), min(za, zb), max(xa, xb), max(za, zb))
    inside = lambda p: ext[0] <= p[0] <= ext[2] and ext[1] <= p[1] <= ext[3]

    def clean(rings, tol, min_area):
        """Simplify, orient (outer positive, holes negative) and drop slivers. Returns [] if the outer ring is dropped."""
        out = []
        for k, r in enumerate(rings):
            r = simplify_ring(r, tol)
            a = signed_area(r) if len(r) >= 3 else 0
            if abs(a) < min_area or abs(a) / perimeter(r) < 0.4:  # tiny, or a thin sliver
                if k == 0: return []
                continue
            if (a > 0) != (k == 0): r = r[::-1]
            out.append(r)
        return out

    buildings, paths, areas, trees, waterways, props, bridges, tram, platforms, stops, parts = [], [], [], [], [], [], [], [], [], [], []
    def add_feature(fid, tags, rings):
        if 'building:part' in tags and 'building' not in tags:
            if tags['building:part'] in ('room', 'no', 'roof') or tags.get('indoor') == 'yes' or tags.get('layer', '0').startswith('-'): return
            rs = clean(rings, 0.4, 6)
            if not rs or not inside(rs[0][0]): return
            h = num(tags.get('height')) or ((num(tags.get('building:levels')) or 0) * 3.6 + 1.5 if tags.get('building:levels') else None)
            mh = num(tags.get('min_height')) or ((num(tags.get('building:min_level')) or 0) * 3.6)
            part = {'id': fid, 'rings': [flat(r) for r in rs]}
            if h: part['h'] = round(h, 1)
            if mh and mh > 0.5: part['mh'] = round(mh, 1)
            if tags.get('roof:shape'): part['roof'] = tags['roof:shape']
            if tags.get('building:colour'): part['col'] = tags['building:colour']
            if tags.get('name'): part['name'] = tags['name']
            parts.append(part)
            return
        if 'building' in tags and tags['building'] not in SKIP_BUILDING:
            rs = clean(rings, 0.5, 12)
            if not rs or not inside(rs[0][0]): return
            a = signed_area(rs[0])
            b = {'id': fid, 'h': round(building_height(tags, a), 1), 'rings': [flat(r) for r in rs]}
            roof = ROOFS.get(tags.get('roof:shape', ''))
            if roof: b['roof'] = roof
            lv = num(tags.get('building:levels'))
            if lv: b['lv'] = int(lv)
            mh = num(tags.get('min_height')) or ((num(tags.get('building:min_level')) or 0) * 3.6)
            if mh and mh > 1: b['mh'] = round(mh, 1)
            if tags.get('name'): b['name'] = tags['name']
            if tags['building'] not in ('yes', 'university', 'college'): b['kind'] = tags['building']
            buildings.append(b)
            return
        k = area_kind(tags)
        if k:
            rs = clean(rings, 1.0, 20)
            if rs:
                a = {'k': k, 'id': fid, 'rings': [flat(r) for r in rs]}
                if tags.get('amenity') == 'parking': a['pk'] = tags.get('parking', 'surface')
                if tags.get('name'): a['name'] = tags['name']
                areas.append(a)

    for wid, wy in ways.items():
        t = wy.get('tags')
        if not t: continue
        pts = xy(wy['nodes'])
        if t.get('natural') == 'tree_row':  # a tree every ~8 m along the row
            for a, b in zip(pts, pts[1:]):
                k = max(1, int(math.dist(a, b) / 8))
                trees += [(a[0] + (b[0] - a[0]) * i / k, a[1] + (b[1] - a[1]) * i / k) for i in range(k)]
            continue
        closed = len(wy['nodes']) > 3 and wy['nodes'][0] == wy['nodes'][-1]
        if 'highway' in t and not (closed and t.get('area') == 'yes'):
            hw = t['highway']
            if hw not in ROAD_W: continue
            m = len(pts) // 2   # a loop ends where it began: simplify it in two halves, or nothing is left of it
            p = simplify_line(pts[:m + 1], 0.5)[:-1] + simplify_line(pts[m:], 0.5) if closed else simplify_line(pts, 0.5)
            if len(p) < 2 or not any(inside(q) for q in p): continue
            k = 'steps' if hw == 'steps' else 'road' if ROAD_W[hw] >= 4.5 and hw != 'pedestrian' else 'path'
            if hw == 'cycleway' or (hw == 'path' and t.get('bicycle') == 'designated'): k = 'cycle'
            if t.get('tunnel') in ('yes', 'culvert') or t.get('indoor') == 'yes' or t.get('level', '0') not in ('0', '', '0;1'): continue
            rec = {'k': k, 'w': round(road_width(t), 1), 'p': flat(p), 'id': wid}
            if k == 'road':
                rec['c'] = hw.replace('_link', '')
                if t.get('oneway') == 'yes': rec['o'] = 1
            if t.get('tunnel') == 'building_passage' or t.get('covered') in ('yes', 'arcade'): rec['pass'] = 1
            if t.get('bridge') and t.get('bridge') != 'no': rec['br'] = 1
            if t.get('name') and k == 'road': rec['name'] = t['name']
            paths.append(rec)
        elif t.get('railway') == 'tram':
            p = simplify_line(pts, 0.3)
            if len(p) >= 2 and any(inside(q) for q in p): tram.append({'p': flat(p), 'id': wid})
            continue
        elif (t.get('railway') == 'platform' or t.get('public_transport') == 'platform') and closed:
            rs = clean([pts], 0.3, 5)
            if rs: platforms.append({'name': t.get('name', ''), 'rings': [flat(r) for r in rs]})
            continue
        elif 'waterway' in t and not closed:
            p = simplify_line(pts, 0.8)
            if len(p) >= 2 and any(inside(q) for q in p):
                w = num(t.get('width')) or {'canal': 14, 'river': 18, 'stream': 3, 'ditch': 2.5, 'drain': 2.5}.get(t['waterway'], 3)
                waterways.append({'w': round(w, 1), 'p': flat(p)})
        elif t.get('amenity') == 'bicycle_parking' and closed:
            c = (sum(q[0] for q in pts[:-1]) / (len(pts) - 1), sum(q[1] for q in pts[:-1]) / (len(pts) - 1))
            if inside(c): props.append(['rack', round(c[0], 1), round(c[1], 1), int(num(t.get('capacity')) or 10)])
        elif t.get('man_made') == 'bridge' and closed:
            rs = clean([pts], 0.5, 10)
            if rs: bridges.append([flat(r) for r in rs])
        elif closed:
            add_feature(f'w{wid}', t, [pts])

    for kind, el in rels:
        if kind == 'stop':
            p = nodes[el['id']]
            if inside(p): stops.append([el['tags'].get('name', ''), round(p[0], 1), round(p[1], 1)])
            continue
        if kind == 'prop':
            p = nodes[el['id']]; tg = el['tags']
            if inside(p):
                k = 'bench' if tg.get('amenity') == 'bench' else 'picnic' if tg.get('leisure') else 'rack'
                props.append([k, round(p[0], 1), round(p[1], 1), int(num(tg.get('capacity')) or 0)])
            continue
        if kind == 'tree':
            p = nodes[el['id']]
            if inside(p): trees.append(p)
            continue
        t = el.get('tags', {})
        outer = [m['ref'] for m in el.get('members', []) if m['type'] == 'way' and m.get('role') in ('outer', '')]
        inner = [m['ref'] for m in el.get('members', []) if m['type'] == 'way' and m.get('role') == 'inner']
        orings = stitch([ways[i]['nodes'] for i in outer if i in ways])
        irings = stitch([ways[i]['nodes'] for i in inner if i in ways])
        for k, o in enumerate(orings):  # holes go with the first outer ring; good enough for campus data
            add_feature(f'r{el["id"]}' + (f'_{k}' if k else ''), t, [xy(o)] + ([xy(r) for r in irings] if k == 0 else []))

    terrain = make_terrain(proj, 0, 0, grid, heights_fn, ext)
    return {'v': 1, 'name': name, 'center': [round(proj.lat0, 6), round(proj.lon0, 6)], 'bbox': bbox, 'credits': CREDITS,
            'terrain': terrain, 'buildings': buildings, 'paths': paths, 'areas': areas,
            'trees': [round(v, 1) for p in trees for v in p], 'waterways': waterways, 'props': props, 'bridges': bridges,
            'tram': tram, 'platforms': platforms, 'stops': stops, 'parts': parts}


# ---- the offline sample -------------------------------------------------------------------------------------------
def demo():
    """A small made-up campus on gentle hills, so the page runs with no network. Not a real place."""
    rnd = random.Random(7)
    hills = lambda proj, x0, z0, dx, dz, nx, nz: [
        4.0 * math.sin((x0 + i * dx) / 170) + 3.0 * math.cos((z0 + j * dz) / 130) + 1.5 * math.sin((x0 + i * dx + z0 + j * dz) / 60)
        for j in range(nz) for i in range(nx)]
    rect = lambda cx, cz, w, d, a=0.0: [(cx + x * math.cos(a) - z * math.sin(a), cz + x * math.sin(a) + z * math.cos(a))
                                        for x, z in ((-w / 2, -d / 2), (w / 2, -d / 2), (w / 2, d / 2), (-w / 2, d / 2))]
    B = []
    def bld(rings, h, **kw):
        rs = [r if (signed_area(r) > 0) == (k == 0) else r[::-1] for k, r in enumerate(rings)]
        B.append({'id': f's{len(B) + 1}', 'h': h, 'rings': [flat(r) for r in rs], **kw})
    # around a central lawn (120 x 70 m): long halls, a courtyard block, an L, and a tower at the north end
    bld([rect(-95, 0, 26, 90)], 14.4, lv=3, name='West Hall')
    bld([rect(95, 0, 26, 90)], 18.0, lv=4, name='East Hall')
    bld([rect(0, 78, 110, 24)], 12.0, roof='hipped', name='South Hall')
    bld([rect(0, -60, 9, 9)], 26.0, name='Tower')  # s4: replaced by the example landmark
    bld([rect(-45, -68, 60, 18)], 10.8, lv=2)
    bld([rect(45, -68, 60, 18)], 10.8, lv=2)
    bld([rect(-210, -10, 70, 70), rect(-210, -10, 40, 40)], 15.0, lv=3, name='Courtyard Building')
    bld([[(170, -60), (240, -60), (240, -40), (190, -40), (190, 30), (170, 30)]], 22.0, lv=5, name='Science Wing')
    for k in range(6):  # small houses with pitched roofs to the east
        bld([rect(290 + (k % 3) * 28, -40 + (k // 3) * 34, 12, 9, rnd.uniform(-0.2, 0.2))], 7.0,
            roof='gabled' if k % 2 else 'hipped', kind='house')
    bld([rect(-40, 210, 55, 35, 0.3)], 9.0, roof='gabled', name='Boat House')
    bld([rect(120, 200, 80, 50)], 13.0, name='Sports Hall', kind='sports_hall')
    P = []
    path = lambda k, w, pts: P.append({'k': k, 'w': w, 'p': flat(pts)})
    path('path', 4, [(0, -50), (0, 64)]); path('path', 4, [(-80, 0), (80, 0)])
    path('path', 2.5, [(-60, -35), (60, 35)]); path('path', 2.5, [(-60, 35), (60, -35)])
    path('road', 7, [(-330, -120), (330, -120)]); path('road', 7, [(-330, 130), (330, 130)])
    path('road', 7, [(-140, -330), (-140, 330)]); path('road', 7, [(150, -330), (150, 330)])
    path('path', 2.4, [(-95, -46), (-140, -46)]); path('path', 2.4, [(0, 90), (0, 130), (-30, 190)])
    path('path', 2.4, [(108, -20), (150, -20), (290, -20)]); path('steps', 3, [(0, -64), (0, -110)])
    A = [{'k': 'grass', 'name': 'Central Lawn', 'rings': [flat(rect(0, 0, 150, 115))]},
         {'k': 'pitch', 'name': 'Playing Field', 'rings': [flat(rect(-10, 290, 100, 65))]},
         {'k': 'water', 'name': 'Pond', 'rings': [flat([(80 * math.cos(a / 12 * math.pi) - 90, 35 * math.sin(a / 12 * math.pi) + 185) for a in range(24)])]},
         {'k': 'wood', 'name': 'North Woods', 'rings': [flat([(-330, -330), (-150, -330), (-160, -180), (-330, -150)])]},
         {'k': 'park', 'rings': [flat(rect(250, 250, 140, 120))]},
         {'k': 'paving', 'rings': [flat(rect(240, 80, 70, 40))]},
         {'k': 'campus', 'name': 'Sample Campus', 'rings': [flat(rect(0, 0, 640, 640))]}]
    T = [(x, z) for x in range(-70, 71, 14) for z in (-50, 50)] + [(x, -132) for x in range(-130, 140, 12)]
    T += [(rnd.uniform(190, 310), rnd.uniform(200, 300)) for _ in range(40)]
    proj = Proj(0.0, 0.0)
    out = {'v': 1, 'name': 'sample', 'center': [0.0, 0.0], 'bbox': None, 'credits': ['Synthetic sample data (no real place)'],
           'terrain': make_terrain(proj, 360, 360, 40, hills), 'buildings': B, 'paths': P, 'areas': A,
           'trees': [round(v, 1) for p in T for v in p]}
    return out


def main():
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument('--name', help='output name: data/<name>.json')
    ap.add_argument('--bbox', help='south,west,north,east in degrees')
    ap.add_argument('--center', help='lat,lon (with --radius)')
    ap.add_argument('--radius', type=float, default=600, help='metres around --center (default 600)')
    ap.add_argument('--grid', type=int, default=48, help='elevation samples per side (30-64, default 48)')
    ap.add_argument('--origin', help='lat,lon of local (0, 0); default: the bbox centre')
    ap.add_argument('--refetch', action='store_true', help='ignore the cached raw OSM download')
    ap.add_argument('--flat', action='store_true', help='skip elevation, flat ground')
    ap.add_argument('--demo', action='store_true', help='write the synthetic data/sample.json (no network)')
    a = ap.parse_args()
    os.makedirs(OUT, exist_ok=True)
    if a.demo:
        data, name = demo(), 'sample'
    else:
        if not a.name or not (a.bbox or a.center): ap.error('need --name and --bbox or --center')
        if a.bbox:
            s, w, n, e = (float(v) for v in a.bbox.split(','))
        else:
            lat, lon = (float(v) for v in a.center.split(','))
            dlat, dlon = a.radius / 110574.0, a.radius / (111320.0 * math.cos(math.radians(lat)))
            s, w, n, e = lat - dlat, lon - dlon, lat + dlat, lon + dlon
        if (n - s) * (e - w) > 0.004: print('WARNING: large bbox; Overpass may time out. Try a radius of 1-2 km.', file=sys.stderr)
        proj = Proj(*(float(v) for v in a.origin.split(','))) if a.origin else Proj((s + n) / 2, (w + e) / 2)
        cache = os.path.join(OUT, f'osm-{a.name}.raw.json')  # bake-time cache: re-bake without asking Overpass again
        if os.path.exists(cache) and not a.refetch:
            osm = json.load(open(cache, encoding='utf-8'))
        else:
            osm = overpass(s, w, n, e)
            json.dump(osm, open(cache, 'w', encoding='utf-8'))
        grid = max(8, min(a.grid, 64))
        data = bake(osm, proj, [round(v, 6) for v in (s, w, n, e)], a.name, grid,
                    (lambda *args: None) if a.flat else elevation_grid)
        name = a.name
    path = os.path.join(OUT, f'{name}.json')
    with open(path, 'w', encoding='utf-8') as f: json.dump(data, f, separators=(',', ':'), ensure_ascii=False)
    print(f'wrote {os.path.relpath(path)}: {len(data["buildings"])} buildings, {len(data["paths"])} paths, '
          f'{len(data["areas"])} areas, {len(data["trees"]) // 2} trees, {os.path.getsize(path) // 1024} KB')

if __name__ == '__main__':
    main()
