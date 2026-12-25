// main.js: Delft Simulator. Loads the baked campus, builds the world in stages while the HTML loading bar moves, runs
// the title flyover, then the game: player, bikes, ducks and geese, landmarks, challenges, multiplayer, UI.
import * as THREE from 'three';
import { makeHeightField, buildTerrain } from './terrain.js';
import { paintGround } from './ground.js';
import { buildWater } from './water.js';
import { buildBanks } from './banks.js';
import { buildBuildings } from './buildings.js';
import { buildTrees } from './trees.js';
import { buildProps } from './props.js';
import { buildSign } from './sign.js';
import { buildTram, trackFinder } from './tram.js';
import { createCrowd } from './crowd.js';
import { createEdge, planEdge, buildEdge } from './edge.js';
import { paintOuter, buildOuter } from './outer.js';
import { buildTraffic } from './traffic.js';
import { pavements, streetMarks, buildStreet } from './street.js';
import { buildBridges } from './bridges.js';
import { findCover } from './cover.js';
import { buildRouter } from './route.js';
import { buildPeople } from './people.js';
import { buildGrass } from './grass.js';
import { buildAnimals } from './animals.js';
import { buildLights } from './lights.js';
import { createEnv, WEATHER } from './env.js';
import { createPlayer } from './player.js';
import { createAudio, GROUPS, SOUND_DEFAULTS } from './audio.js';
import { createSoundscape } from './soundscape.js';
import { createMap } from './map.js';
import { createChallenges } from './challenges.js';
import { createNet } from './net.js';
import { createSocial } from './social.js';
import { installTouch } from './touch.js';
import { installDebug } from './debug.js';
import { LANDMARKS, HALLWAYS, buildLandmarks } from './landmarks/index.js';
import { PLACES } from './info.js';
import { _t, setLang } from './lang.js';
import { createGuide } from './guide.js';
import { SKINS, HAIRS, CLOTHES, HAIR_STYLES, TOP_STYLES, BOTTOM_STYLES, BUILDS, HEIGHTS, BEARDS, EXTRAS, defaultLook, randomLook } from './character.js';
import { toPts, inside, area, closest, passageAt, Grid, pathIndex } from './geom.js';
import { findJunctions } from './junctions.js';
import { EDGE } from './edgeline.js';
import { solidMaterial, nearRooms, U } from './look.js';
import { buildCourts, GROUNDS } from './sports/courts.js';
import { createSports } from './sports/index.js';
import { createEmotes } from './emotes.js';
import { at as inX, local as toX, HALL } from './landmarks/x.js';
import { REMOVE_AREAS, REMOVE_BUILDINGS, SIGN_SIDES, SIGN_SPOTS, PATH_WIDTH, PATH_STYLE, X_PAVING, X_WALK, IDE_SQUARE, AULA_FLOOR, EWI_FLOOR, EWI_RACK, BUILDING_HEIGHT, TPM_WALK } from './overrides.js';
import { buildSurfaces } from './surfaces.js';
import { createReaders } from './readers.js';
import { clock, hourAt } from './world.js';

const $ = id => document.getElementById(id);
const CFG = window.CAMPUS_CONFIG || {};
const params = new URLSearchParams(location.search);
const MOBILE = matchMedia('(pointer: coarse)').matches;
// the title screen: the tram is the progress bar, and the skyline goes up in the order things are built
const bar = (p, text) => {
  $('bar').style.transform = `scaleX(${p})`; $('tram-run').style.transform = `translateX(${p * 100}%)`; const n = Math.round(p * 100); $('pct').textContent = `${n}%`; $('load').setAttribute('aria-valuenow', n);
  $('title').dataset.stage = p < 0.12 ? 0 : p < 0.45 ? 1 : p < 0.55 ? 2 : p < 0.8 ? 3 : 4; if (text) $('status').textContent = _t(text); };
const tick = () => new Promise(r => { const go = () => setTimeout(r, 0); if (document.hidden) go(); else { const t = setTimeout(go, 80); requestAnimationFrame(() => { clearTimeout(t); go(); }); } }); // let the screen show it before the next long step
const fail = msg => { $('status').textContent = msg; $('load').classList.add('error'); throw new Error(msg); };
const store = (k, d) => { try { return { ...d, ...JSON.parse(localStorage.getItem(k)) }; } catch { return { ...d }; } };
const keep = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* private mode */ } };

const SETTINGS_KEY = 'campusDelft.settings.v1', LOOK_KEY = 'campusDelft.look.v1';
const settings = store(SETTINGS_KEY, { quality: 'auto', sensitivity: 1, invertY: false, volume: 0.7, muted: false, sound: SOUND_DEFAULTS, names: true, mp: true, own: false, clock: 1, weather: 'auto', lang: 'auto' });
setLang(settings.lang);
const QUALITY = {
  low: { dpr: 1, px: 1.0e6, shadow: 0, shadowRange: 0, shadowEvery: 3, grass: false, treeFar: 700, label: 'Low' },
  medium: { dpr: Math.min(devicePixelRatio, 1.5), px: 2.3e6, shadow: 2048, shadowRange: 110, shadowEvery: 2, grass: true, treeFar: 1100, label: 'Medium' },
  high: { dpr: Math.min(devicePixelRatio, 2), px: 3.7e6, shadow: 4096, shadowRange: 160, shadowEvery: 1, grass: true, treeFar: 1700, reflect: true, label: 'High' },
};
let preset = settings.quality === 'auto' ? (MOBILE ? 'medium' : 'high') : settings.quality;
let renderScale = 1;
const quality = () => QUALITY[preset];

const fetched = name => window.DATA?.[name] || fetch(`data/${encodeURIComponent(name)}.json`, { cache: 'no-cache' }).catch(() => null); // index.html has asked for the usual ones already
async function load(name) {
  const res = await fetched(name);
  if (!res || !res.ok) fail(_t('Could not load the campus data ({file}).', { file: `data/${name}.json` }));
  const total = +res.headers.get('Content-Length') || 1.1e6, reader = res.body.getReader(), parts = [];
  for (let got = 0; ;) {
    const { done, value } = await reader.read();
    if (done) break;
    parts.push(value); got += value.length;
    bar(Math.min(0.4, 0.4 * got / total));
  }
  return JSON.parse(await new Blob(parts).text());
}

async function main() {
  const canvas = $('view');
  if (!canvas.getContext('webgl2')) fail(_t('Delft Simulator needs WebGL 2. Try a recent Chrome, Edge, Firefox or Safari.'));
  bar(0.02, 'Fetching the campus map');
  const cityFile = fetched('outer').then(r => (r?.ok ? r.json() : null)).catch(() => null); // the city beyond, fetched alongside
  const streetFile = fetched('streets').then(r => (r?.ok ? r.json() : null)).catch(() => null); // traffic and street furniture
  const data = await load(params.get('data') || 'tudelft');
  data.buildings = data.buildings.filter(b => !REMOVE_BUILDINGS.has(b.id));
  // a little block nobody gave a height or a use: a transformer hut or a shed, not a three-storey tower
  for (const b of data.buildings) if (!b.kind && !b.lv && !b.name) { const a = Math.abs(area(toPts(b.rings[0]))); if (a < (toPts(b.rings[0])[0][1] > 380 ? 260 : 50) && Math.abs(b.h - Math.round((9 + Math.sqrt(a) / 6) * 10) / 10) < 0.11) b.h = 2.9; }
  data.areas = data.areas.filter(a => !REMOVE_AREAS.has(a.id));
  for (const p of data.paths) { if (PATH_WIDTH[p.id]) p.w = PATH_WIDTH[p.id]; if (PATH_STYLE[p.id]) p.col = PATH_STYLE[p.id]; }
  // the grounds of X (sports/courts.js draws the courts themselves)
  for (const a of data.areas) if (GROUNDS.has(a.id)) { a.k = 'court'; if (['w149267263', 'w28326876', 'w28326877', 'w149267264'].includes(a.id)) a.tone = '#6fae58'; if (a.id === 'w737860416') a.tone = '#dcc694'; }
  data.areas.push({ k: 'paving', id: 'ide-square', rings: IDE_SQUARE }, { k: 'paving', id: 'aula-floor', rings: [AULA_FLOOR] }, { k: 'paving', id: 'ewi-floor', rings: [EWI_FLOOR] }); data.trees.push(-237, -285);
  for (const p of data.props) if (p[0] === 'rack' && Math.hypot(p[1] - EWI_RACK[0], p[2] - EWI_RACK[1]) < 0.5) [p[1], p[2], p[3]] = [EWI_RACK[2], EWI_RACK[3], 24];
  for (const p of X_PAVING) data.areas.push({ k: 'paving', id: 'x-paving', rings: [p.flatMap(q => inX(...q))] });
  data.areas.push({ k: 'paving', id: 'tpm-walk', rings: [TPM_WALK.flat()] });
  for (const p of data.paths) if (p.id === 1530896364) p.p = [...p.p.slice(0, 4), -271.8, -688.8]; // the path to the west door of BK City stops on its landing: it was drawn into the doorway, where people cut the corner and stuck
  data.paths.push({ k: 'hall', w: 4, id: 'x-corridor', p: X_WALK.flatMap(q => inX(...q)) }, ...HALLWAYS.map(h => ({ k: 'hall', w: h.w, id: h.id, p: h.line.flat() })));
  data.props = data.props.filter(p => !(p[0] === 'rack' && p[3] >= 600 && Math.hypot(p[1] - 251.7, p[2] + 42.4) < 1)); // the bicycles of Echo stand in its cellar
  for (const b of data.buildings) if (BUILDING_HEIGHT[b.id]) b.h = BUILDING_HEIGHT[b.id];
  const streetMap = await streetFile || { xy: [], edges: [], lines: [], zebra: [], signals: [], yield: [], stops: [], lamps: [], bins: [], post: [], cabinets: [], glass: [] };
  data.joints = findJunctions(data, [Math.min(...EDGE.map(p => p[0])) - 90, Math.min(...EDGE.map(p => p[1])) - 90, Math.max(...EDGE.map(p => p[0])) + 90, Math.max(...EDGE.map(p => p[1])) + 90]); // where ways meet: rounded corners, and what is painted there
  const walks = pavements(data), roads = pathIndex(data.paths, data.joints.corners); // roads: what must stay clear (the pavements may hold lamps and signs)
  data.paths.push(...walks);
  const slow = setTimeout(() => bar(0.85, 'Still building the campus (phones take a little longer)'), 12000);

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(quality().dpr);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(55, 1, 0.3, 9000);
  camera.layers.enable(1); camera.layers.enable(2);
  // hand the shaders of what is ready to the graphics driver: it compiles them while we go on building, so the first picture does not have to wait for them
  const warm = (...things) => { for (const o of things) renderer.compile(o, camera, scene); };
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); $('title').classList.remove('gone'); $('menu').classList.add('hidden'); $('status').textContent = _t('The graphics context was lost. Tap to reload.'); $('load').classList.remove('hidden'); $('load').classList.add('error'); addEventListener('pointerdown', () => location.reload(), { once: true }); });

  // ---- world
  bar(0.45, 'Laying out lawns, canals and cycle paths'); await tick();
  const field = makeHeightField(data.terrain), { heightAt } = field;
  const ground = paintGround(data, field, renderer), city = await cityFile;
  const water = buildWater(field);
  const terrain = buildTerrain(field, ground.texture); scene.add(terrain, water);

  bar(0.55, 'Raising the buildings'); await tick();
  // the big ground pictures and the first shaders go to the graphics card now, at the start of the longest step: it needs about a second for them
  const cityGround = city && paintOuter({ outer: city, data, renderer, coarse: MOBILE });
  renderer.initTexture(ground.texture); if (city) renderer.initTexture(cityGround); warm(terrain, water);
  const buildings = buildBuildings(data, heightAt, new Set(Object.keys(LANDMARKS)));
  const landmarks = buildLandmarks(buildings.records, heightAt, MOBILE);
  scene.add(buildings.group, landmarks.group); warm(buildings.group, landmarks.group);
  const addSolid = s => {
    let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
    for (const [x, z] of s.rings[0]) { x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
    buildings.grid.add(s, x0, z0, x1, z1);
  };
  landmarks.solids.forEach(addSolid);
  const isFree = (x, z) => !ground.water(x, z) && !buildings.grid.at(x, z).some(b => !b.walkable && !b.mh && !passageAt(b, x, z) && inside(b.rings, x, z));
  // the walkable campus: free ground on this side of its edge
  const edge = createEdge(), inPlay = (x, z) => edge.inside(x, z) && isFree(x, z), trackDist = trackFinder(data);
  const map = createMap({ data, field, edge: edge.poly, mini: $('mini').querySelector('canvas'), big: $('bigmap') }); // drawn here, so the browser can work it out while we go on
  // everybody and everything that takes up room, and how people get past each other
  const crowd = createCrowd({ isFree: inPlay, trackDist });
  const built = (x, z) => buildings.grid.at(x, z).some(b => !b.walkable && !b.mh && inside(b.rings, x, z)), cover = findCover(data, field), banks = buildBanks({ cover, ground, heightAt, built, reeds: MOBILE ? 0.5 : 1 });
  scene.add(banks);
  const freeNear = (x, z, max = 40) => { for (let k = 0, a = 0; k < 600; k++, a += 0.61) { const r = k * max / 600, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r; if (inPlay(px, pz) && !cover.wet(px, pz) && !crowd.hit(px, pz, 0.45)) return [px, pz]; } return [x, z]; };

  // the TU Delft letters: in front of the Aula, and behind Echo
  const signs = [], signMat = solidMaterial();
  const aulaSpots = landmarks.byKey.aula?.res.spots;
  if (aulaSpots?.front) { const f = aulaSpots.front; signs.push({ where: 'Aula', ...signAt(f.x + f.nx * 17, f.z + f.nz * 17, f.nx, f.nz) }); }
  const echoRec = landmarks.byKey.echo?.rec;
  if (echoRec) {
    const r = echoRec.rings[0]; let best = null;
    const dir = SIGN_SIDES.echo === 'east' ? 1 : -1;
    for (let i = 0; i < r.length; i++) { const a = r[i], b = r[(i + 1) % r.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), nx = (b[1] - a[1]) / L, nz = -(b[0] - a[0]) / L; if (!best || dir * nx * L > best.s) best = { s: dir * nx * L, x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, nx, nz }; }
    const [ex, ez] = SIGN_SPOTS.echo || [best.x + best.nx * 7, best.z + best.nz * 7];
    signs.push({ where: 'Echo', ...signAt(ex, ez, best.nx, best.nz) }); // facing out from the east facade
  }
  function signAt(x, z, nx, nz) {
    [x, z] = freeNear(x, z, 12);
    const s = buildSign({ x, z, yaw: Math.atan2(-nx, -nz), base: heightAt(x, z), trackDist });
    const mesh = new THREE.Mesh(s.geo, signMat); scene.add(mesh);
    s.solids.forEach(addSolid);
    s.photo.cx = x; s.photo.cz = z;
    return s;
  }

  bar(0.68, 'Planting trees and parking bikes'); await tick();
  const plan = planEdge({ edge, ground, isFree, roads, trackDist }), fence = buildEdge({ edge, runs: plan.runs, heightAt, crowd, ground }); scene.add(fence.group);
  data.trees.push(...plan.trees); const eaves = landmarks.byKey.library?.res.spots?.overhang; // no tree grows through the Library's roof slab
  const trees = buildTrees(data, heightAt, buildings, ground, { nearLod: MOBILE ? 24 : 62, midLod: MOBILE ? 60 : 170, coarse: MOBILE, space: 5.1, clear: (x, z) => !roads.on(x, z, 0.55) && trackDist(x, z) > 2 && !(eaves && inside([eaves], x, z)) });
  const props = buildProps({ data, heightAt, buildings, ground, crowd, roads, trackDist, view: (x, z) => signs.some(({ photo: p }) => { const dx = p.cx - p.x, dz = p.cz - p.z, L = Math.hypot(dx, dz), t = ((x - p.x) * dx + (z - p.z) * dz) / L, o = Math.abs(-(x - p.x) * dz + (z - p.z) * dx) / L; return t > -1 && t < L + 2 && o < Math.max(1.5, t * 0.8 + 1); }) });
  scene.add(trees.group, props.group); warm(trees.group, props.group);
  // a few extra bikes at the popular spots: by the signs and the landmarks' doors
  for (const s of signs) for (let i = 0; i < 6; i++) { const [x, z] = freeNear(s.photo.cx + Math.cos(s.yaw) * (7 + i * 0.7), s.photo.cz - Math.sin(s.yaw) * (7 + i * 0.7), 8); props.addBike(x, z, s.yaw, ['#1f1f22', '#2a2f3a', '#7b2a26', '#d8d4cc'][i % 4]); }

  bar(0.8, 'Painting the sky; waking the ducks'); await tick();
  const env = createEnv({ renderer, quality });
  env.setShadowSize(quality().shadow);
  env.state.own = settings.own; env.state.hour = settings.own ? 15.5 : hourAt(clock.t); env.state.speed = settings.clock / 60;
  if (settings.own && settings.weather !== 'auto') { env.state.auto = false; env.state.weather = settings.weather; env.state.w = { ...WEATHER[settings.weather] }; }
  scene.add(env.sky, env.rain); warm(env.sky, env.rain);
  const courts = buildCourts({ heightAt, crowd, coarse: MOBILE, roads });
  scene.add(courts.group);
  scene.add(buildLights({ lamps: props.lamps, floods: courts.lights, field, coarse: MOBILE, rings: buildings.records.filter(b => !b.mh && Math.abs(area(b.rings[0])) > 500).map(b => b.rings[0]) }));
  const grass = buildGrass({ ground, count: MOBILE ? 8000 : 26000, radius: MOBILE ? 22 : 36 });
  scene.add(grass.mesh);
  const audio = createAudio(); audio.setVolume(settings.volume); audio.setMuted(settings.muted); settings.sound = { ...SOUND_DEFAULTS, ...settings.sound }; for (const g in GROUPS) audio.setLevel(g, settings.sound[g]);
  addEventListener('click', e => { if (e.target.closest?.('button, .opt')) audio.call('tap'); }, true);
  const animals = buildAnimals({ data, ground, buildings, heightAt, audio });
  scene.add(animals.group);
  const tram = buildTram({ data, heightAt, ground, audio, roads, edge, coarse: MOBILE, seen: (x, z) => { const d = camera.getWorldDirection(new THREE.Vector3()), dx = x - camera.position.x, dz = z - camera.position.z, L = Math.hypot(dx, dz); return L < 280 && (dx * d.x + dz * d.z) / L > 0.3; } });
  landmarks.surfaces.push(tram.surface); // you stand on the platforms
  scene.add(tram.group); tram.solids.forEach(crowd.solid);
  const bridges = buildBridges({ data, ground, cover, heightAt, crowd, built });
  scene.add(bridges.group);
  const marks = streetMarks({ data, streets: streetMap, roads, buildings: buildings.grid });
  const street = buildStreet({ streets: streetMap, marks, heightAt, crowd, clear: (x, z, m) => !roads.on(x, z, m) && trackDist(x, z) > 2, freeAt: isFree });
  scene.add(street.group);
  const traffic = buildTraffic({ streets: streetMap, marks, heads: street.heads, showLight: street.show, crowd, roads, heightAt, gates: fence.booms, audio, coarse: MOBILE, inside: edge.inside });
  scene.add(traffic.group);
  const surfaces = buildSurfaces({ data, heightAt, marks: marks.quads, joints: data.joints });
  scene.add(surfaces.mesh);

  const mpUrl = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) ? params.get('mp') : CFG.multiplayer; // while you work on it: alone, or the server you name. A link can never send players to somebody else's server
  // ---- the player
  const firstVisit = !localStorage.getItem(LOOK_KEY); // first visit: make your student before exploring
  const look = store(LOOK_KEY, defaultLook());
  // the city beyond the canals: ground, buildings, woods; far out it ends in haze (look.js)
  warm(grass.mesh, courts.group, animals.group, tram.group, traffic.group, surfaces.mesh);
  bar(0.88, 'Building the rest of Delft'); await tick();
  let beyond = null;
  if (city) { beyond = buildOuter({ outer: city, texture: cityGround, heightAt, coarse: MOBILE }); scene.add(beyond.group); terrain.userData.outer(beyond.texture, beyond.rect); }
  U.uBounds.value.set(...(city ? city.rect : [field.x0, field.z0, field.x0 + field.W, field.z0 + field.D]));
  let edgeToastAt = -1e9, doorToastAt = -1e9;
  // inside a building you can walk into: the corridor of X, the Library, Echo... No bikes and no rain there
  const libraryRes = landmarks.byKey.library?.res, halls = landmarks.halls, inHalls = (x, y, z) => halls.some(h => h.indoors(x, y, z)), indoors = (x, z, y) => { const [w, v] = toX(x, z); return (y < HALL.top && w > HALL.w0 && w < HALL.w1 && v > HALL.v0 && v < HALL.v1) || inHalls(x, y, z); };
  const noBikes = () => { const t = performance.now(); if (t - doorToastAt > 6000) { doorToastAt = t; toast(_t(player.mode === 'bike' ? '<b>No bikes indoors.</b> {E} to get off.' : '<b>No bikes indoors.</b> They wait for you outside.')); } };
  const world = { heightAt, grid: buildings.grid, surfaces: landmarks.surfaces, water: cover.wet, trunks: trees.trunks, settings, edge, crowd, door: (x, z, y) => (indoors(x, z, y) && !libraryRes?.onLawn(player.pos.x, player.pos.y, player.pos.z)) || halls.some(h => h.noBikes?.(x, y, z)), /* noBikes: the outside stairs of the Aula */ onDoor: () => noBikes(),
    onEdge: () => { const t = performance.now(); if (t - edgeToastAt > 8000) { edgeToastAt = t; toast(_t('<b>Closed here.</b><br>The rest of Delft lies beyond. Campus is the other way.')); } } };
  const player = createPlayer({ camera, dom: canvas, world, look });
  scene.add(player.rig);
  const spawn = () => { const s = mpUrl ? 7 : 0, [x, z] = freeNear((Math.random() - 0.5) * s, (Math.random() - 0.5) * s, 20); // with others: not all on the same spot
    player.go(x, z); player.look(2.32, 0.05); };
  spawn();
  let hissT = 0;
  player.onHiss = () => { if (hissT <= 0) { toast(_t('A goose hisses at you. Fair enough.')); hissT = 30; } };

  // ---- landmarks: discovery, info, map markers
  const places = Object.entries(landmarks.byKey).filter(([key]) => PLACES[key]).map(([key, { rec }]) => {
    const r = rec.rings[0]; let cx = 0, cz = 0; for (const p of r) { cx += p[0]; cz += p[1]; }
    return { key, rings: rec.rings, cx: cx / r.length, cz: cz / r.length, info: PLACES[key] };
  });
  const mekel = data.areas.find(a => a.name === 'Mekelpark');
  if (mekel) places.push({ key: 'mekelpark', area: mekel.rings.map(toPts), cx: 0, cz: 0, info: PLACES.mekelpark });
  const distTo = (p, x, z) => {
    if (p.area) return inside(p.area, x, z) ? 0 : 999;
    if (inside(p.rings, x, z)) return 0;
    let d = Infinity; for (const r of p.rings) for (let i = 0; i < r.length; i++) d = Math.min(d, closest(x, z, ...r[i], ...r[(i + 1) % r.length])[2]);
    return Math.sqrt(d);
  };

  // ---- challenges: golden ducks and time trials
  const lib = landmarks.byKey.library?.res.spots?.cone;
  const placeOf = k => places.find(p => p.key === k);
  const nearPlace = (k, dx = 0, dz = 0) => { const p = placeOf(k); return p ? freeNear(p.cx + dx, p.cz + dz, 60) : null; };
  const duckSpots = [];
  const addDuck = (id, xz, hint, y) => { if (xz) duckSpots.push({ id, x: xz[0], z: xz[1], y, hint }); };
  addDuck('aula', aulaSpots?.under, 'Under the Aula, where the concrete hangs overhead.');
  if (lib) { const x = lib[0] - 17, z = lib[1] + 2; addDuck('library', [x, z], 'High on the Library roof.', libraryRes.surface(x, z) ?? undefined); }
  addDuck('eemcs', freeNear(-70, 0, 30), 'In the shadow of the EEMCS tower.');
  if (echoRec) { const r = echoRec.rings[0]; addDuck('echo', freeNear((r[0][0] + r[1][0]) / 2, (r[0][1] + r[1][1]) / 2 - 1.5, 20), 'Sheltering under the roof of Echo.'); }
  addDuck('x', nearPlace('x', -60, 0), 'Doing laps around X.');
  addDuck('ide', nearPlace('ide', 80, -92), 'By the pond in front of Industrial Design.');
  addDuck('citg', nearPlace('citg', -40, -90), 'At the north end of Civil Engineering.');
  addDuck('park', freeNear(-120, -160, 50), 'Hiding out by the long pond.');
  const rugby = data.areas.find(a => a.name === 'Rugbyveld TU');
  if (rugby) { const r = toPts(rugby.rings[0]); addDuck('rugby', freeNear(r[0][0], r[0][1], 20), 'Out on the rugby pitch.'); }
  if (signs[1]) addDuck('sign', freeNear(signs[1].photo.cx + 6, signs[1].photo.cz - 8, 20), 'Posing behind the letters by Echo.');
  const pt = (k, d = 0) => { const p = placeOf(k); return p ? freeNear(p.cx + d, p.cz, 70) : null; };
  const sA = signs[0] && freeNear(signs[0].photo.cx + Math.sin(signs[0].yaw) * -6, signs[0].photo.cz + Math.cos(signs[0].yaw) * -6, 15);
  const sE = signs[1] && freeNear(signs[1].photo.cx + Math.sin(signs[1].yaw) * -6, signs[1].photo.cz + Math.cos(signs[1].yaw) * -6, 15);
  // each trial is a list of stops; the route between stops follows the real roads and paths (route.js), with gates
  // about every 170 m on the way and at each stop, every gate standing clear of buildings and facing along the route
  const router = buildRouter(data), rides = buildRouter({ paths: data.paths.filter(p => p.k !== 'hall') }); // rides: a time trial never leads through a building
  const ringClear = (x, z, dx, dz) => [-3.2, -1.6, 0, 1.6, 3.2].every(o => isFree(x - dz * o, z + dx * o));
  const trialOf = (id, name, stops) => {
    if (!stops.every(Boolean)) return null;
    const points = [stops[0]], dirs = [[0, 1]];
    for (let i = 0; i < stops.length - 1; i++) {
      const line = rides.route(stops[i], stops[i + 1]);
      for (const g of rides.gates(line, 170, ringClear)) { points.push(g.p); dirs.push(g.dir); }
      // the stop itself: the last clear spot on the route at or just before it
      let k = line.length - 1, p = line[k], d = [0, 1];
      for (; k > 0; k--) {
        const a = line[k - 1], b = line[k], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; d = [(b[0] - a[0]) / L, (b[1] - a[1]) / L];
        if (ringClear(...b, ...d)) { p = b; break; }
      }
      points.push(p); dirs.push(d);
    }
    return { id, name, points, dirs };
  };
  const trials = [
    trialOf('sprint', 'Mekelpark sprint', [sA, freeNear(4, -14, 20)]),
    trialOf('echo', 'Library to Echo', [pt('library', -40), sE]),
    trialOf('tour', 'Grand tour', [freeNear(18, -8, 20), sA, pt('library', -40), sE, pt('x', -60), pt('citg', -45), freeNear(4, -14, 20)]),
  ].filter(Boolean);
  const people = buildPeople({ router, heightAt, surfaces: landmarks.surfaces, props, ground, crowd, isFree: inPlay, indoors, count: MOBILE ? 6 : 14, fine: !MOBILE });
  scene.add(people.group);
  const library = landmarks.byKey.library?.res, readers = createReaders({ scene, places: halls.flatMap(h => h.people || []), crowd, fine: !MOBILE });
  props.seats.push(...halls.flatMap(h => h.seats || []));
  const ui = { toldBike: false };
  const challenges = createChallenges({ scene, spots: duckSpots, trials, groundAt: (x, z) => { const s = landmarks.surfaces.map(f => f(x, z)).filter(v => v !== null); return Math.max(heightAt(x, z), ...s); }, audio, toast, state: ui });
  const seen = new Set(challenges.prog.seen || []);

  // ---- multiplayer
  const self = { get name() { return look.name; }, get look() { return worn(); }, pos: player.pos, get yaw() { return player.yaw; }, get mode() { return player.mode; }, get ground() { return player.state.ground; }, get wave() { return player.state.waveT > 0; }, get bikeColor() { return player.bikeColor; }, get seat() { return aboard && player.mode === 'ride' ? { k: aboard.T.k, i: aboard.i, n: aboard.n } : null; }, get game() { return sports.playing; } };
  // is there nothing between the camera and somebody? (for their name)
  const sees = (a, p) => { const dx = p.x - a.x, dz = p.z - a.z, dy = p.y + 1.5 - a.y, n = Math.ceil(Math.hypot(dx, dz) / 2.5); for (let i = 1; i < n; i++) { const x = a.x + dx * i / n, z = a.z + dz * i / n, y = a.y + dy * i / n; for (const b of buildings.grid.at(x, z)) if (!b.walkable && y < b.top && y > (b.minY ?? b.base) && !(passageAt(b, x, z) > y - b.base) && inside(b.rings, x, z)) return false; } return true; };
  const net = createNet({
    url: mpUrl, scene, camera, labels: $('names'), crowd, tram, mobile: MOBILE, sees, me: () => self,
    on: {
      status: s => social.status(s), hi: m => { m.lines.forEach((l, k) => { if (tram.lines[k]) tram.lines[k] = l; }); social.hi(); sports.courts(m.courts); }, in: m => social.in(m), lost: () => sports.courts([]),
      note: m => social.note(m), closed: m => social.closed(m), old: () => social.old(), tram: m => { tram.lines[m.k] = m.s; }, court: m => sports.court(m), sp: m => sports.remote(m), ball: m => sports.loose(m),
    },
  });
  const alone = tram.brake; tram.brake = (k, b) => (net.online ? net.send({ t: 'tram', k, b: +b.toFixed(2) }) : alone(k, b)); tram.taken = net.seated;
  let kit = null; // the shirt, shorts and shoes of your football team, over your own look while you play
  const sports = createSports({ scene, crowd, audio, player, net, toast, mobile: MOBILE, host: landmarks.byKey.x?.res.spots?.host, wear: k => { kit = k; applyLook(); } });
  const soundscape = createSoundscape({ audio, player, env, ground, heightAt, buildings, trees, tram, traffic, sports, camera, library: { indoors: inHalls } });

  // ---- UI helpers
  function toast(html, onTap) {
    for (const q of [...$('toasts').children]) if (q.text === html) q.remove(); // the same again: once is enough
    const el = document.createElement('div'); el.className = 'toast chip'; el.innerHTML = html; el.text = html;
    if (onTap) { el.classList.add('tappable'); el.addEventListener('click', () => { el.remove(); onTap(); }); }
    $('toasts').appendChild(el); setTimeout(() => el.remove(), 5200);
    while ($('toasts').children.length > (MOBILE ? 2 : 3)) $('toasts').firstChild.remove();
  }
  let bannerT = 0;
  function banner(name) { $('banner').querySelector('.n').textContent = name; $('banner').classList.add('on'); bannerT = 3.2; }
  const panels = ['panel-custom', 'panel-settings', 'panel-journal', 'panel-help', 'panel-map', 'panel-info', 'panel-credits', 'panel-online'];
  const openPanel = id => { for (const p of panels) $(p).classList.toggle('hidden', p !== id); document.exitPointerLock?.(); $('title').classList.add('dim'); if (id === 'panel-journal') fillJournal(); if (id === 'panel-map') openMap(); if (id === 'panel-settings') fillSettings(); if (id === 'panel-online') social.list(); };
  const closePanels = () => { for (const p of panels) $(p).classList.add('hidden'); $('title').classList.remove('dim'); };
  const anyPanel = () => panels.some(p => !$(p).classList.contains('hidden'));
  document.querySelectorAll('[data-close]').forEach(b => b.addEventListener('click', closePanels));
  document.querySelectorAll('.panel').forEach(p => p.addEventListener('pointerdown', e => { if (e.target === p) closePanels(); }));
  $('mini').addEventListener('click', () => openPanel('panel-map'));
  const social = createSocial({ net, toast, mobile: MOBILE, open: openPanel, playing: () => state === 'play' && !anyPanel() });

  // customise
  const rows = [['Build', 'build', BUILDS], ['Height', 'height', HEIGHTS], ['Skin', 'skin', SKINS], ['Hair', 'hair', HAIRS], ['Hairstyle', 'hairStyle', HAIR_STYLES], ['Beard', 'beard', BEARDS], ['Top', 'top', CLOTHES], ['Top style', 'topStyle', TOP_STYLES],
    ['Trousers', 'bottom', CLOTHES], ['Trouser style', 'bottomStyle', BOTTOM_STYLES], ['Shoes', 'shoes', CLOTHES], ['Extra', 'extra', EXTRAS]];
  function fillCustom() {
    $('c-name').value = look.name || '';
    $('c-rows').innerHTML = rows.map(([label, key, list]) => `<h3>${_t(label)}</h3><div class="${typeof list[0] === 'string' && list[0].startsWith('#') ? 'swatches' : 'opts'}">${list.map((v, i) => v.startsWith('#') ? `<button class="sw${look[key] === i ? ' on' : ''}" style="background:${v}" data-k="${key}" data-i="${i}" aria-label="${_t(label)} ${i + 1}"></button>` : `<button class="opt${look[key] === i ? ' on' : ''}" data-k="${key}" data-i="${i}">${_t(v)}</button>`).join('')}</div>`).join('');
    $('c-rows').querySelectorAll('button').forEach(b => b.addEventListener('click', () => { look[b.dataset.k] = +b.dataset.i; applyLook(); fillCustom(); }));
  }
  const worn = () => { const { name, ...l } = kit ? { ...look, ...kit, topStyle: 5, bottomStyle: 2, extra: look.extra === 1 ? 1 : 0 } : look; return l; };
  function applyLook() { player.character.setLook(worn()); keep(LOOK_KEY, look); clearTimeout(ui.tell); ui.tell = setTimeout(() => net.rename(look.name, worn()), 1000); } // not at every click
  $('c-name').addEventListener('input', e => { look.name = e.target.value.slice(0, 18); keep(LOOK_KEY, look); });
  $('c-name').addEventListener('change', () => applyLook());
  $('c-random').addEventListener('click', () => { Object.assign(look, randomLook(), { name: look.name }); applyLook(); fillCustom(); });

  // settings
  const opts = (id, list, cur, fn) => { const el = $(id); el.innerHTML = list.map(([v, l]) => `<button class="opt${v === cur ? ' on' : ''}" data-v="${v}">${_t(l)}</button>`).join(''); el.querySelectorAll('button').forEach(b => b.addEventListener('click', () => { fn(b.dataset.v); fillSettings(); })); };
  function fillSettings() {
    opts('s-lang', [['auto', 'Automatic'], ['en', 'English'], ['nl', 'Nederlands']], settings.lang, v => { settings.lang = v; save(); applyLang(); });
    // time and weather: everybody's, or your own. Only what you see and hear; trams, students and traffic keep to the common time
    opts('s-own', [['false', 'Same for everyone'], ['true', 'My own']], String(settings.own), v => { settings.own = v === 'true'; const s = env.state; s.own = settings.own; s.speed = settings.clock / 60; s.auto = settings.weather === 'auto'; if (s.own && !s.auto) s.weather = settings.weather; save(); });
    for (const id of ['s-time', 's-speed', 's-weather']) $(id).closest('.row').classList.toggle('hidden', !settings.own);
    $('s-time').value = env.state.hour; $('s-time-v').textContent = hhmm(env.state.hour);
    opts('s-speed', [['0', 'Stopped'], ['1', 'Normal'], ['6', 'Fast']], String(settings.clock), v => { settings.clock = +v; env.state.speed = +v / 60; save(); });
    opts('s-weather', [['auto', 'Changing'], ['clear', 'Clear'], ['cloudy', 'Cloudy'], ['rain', 'Rain'], ['mist', 'Mist']], settings.weather, v => { settings.weather = v; env.state.auto = v === 'auto'; if (v !== 'auto') env.state.weather = v; save(); });
    opts('s-quality', [['auto', 'Auto'], ['low', 'Low'], ['medium', 'Medium'], ['high', 'High']], settings.quality, v => { settings.quality = v; preset = v === 'auto' ? (MOBILE ? 'medium' : 'high') : v; renderScale = 1; applyQuality(); save(); });
    $('s-sens').value = settings.sensitivity; $('s-vol').value = settings.volume; for (const g in GROUPS) $(`s-snd-${g}`).value = settings.sound[g];
    opts('s-mute', [['false', 'On'], ['true', 'Off']], String(settings.muted), v => { settings.muted = v === 'true'; audio.setMuted(settings.muted); save(); });
    opts('s-invert', [['false', 'Off'], ['true', 'On']], String(settings.invertY), v => { settings.invertY = v === 'true'; save(); });
    opts('s-names', [['true', 'Show'], ['false', 'Hide']], String(settings.names), v => { settings.names = v === 'true'; save(); });
    opts('s-mp', mpUrl ? [['true', 'On'], ['false', 'Off']] : [['off', 'No server set up']], mpUrl ? String(settings.mp) : 'off', v => { if (!mpUrl) return; settings.mp = v === 'true'; save(); if (settings.mp) net.connect(); else net.close(); });
  }
  const save = () => keep(SETTINGS_KEY, settings);
  $('s-time').addEventListener('input', e => { env.state.hour = +e.target.value; $('s-time-v').textContent = hhmm(env.state.hour); });
  $('s-sens').addEventListener('input', e => { settings.sensitivity = +e.target.value; save(); });
  $('s-vol').addEventListener('input', e => { settings.volume = +e.target.value; audio.setVolume(settings.volume); save(); }); $('s-vol').addEventListener('change', () => audio.call('ding'));
  // each slider plays a sound of its own when you let go, so you can hear what you set
  const SAMPLE = { nature: 'greattit', animals: 'quack', you: 'bell', traffic: 'tram', sports: 'racket', menu: 'ding' };
  for (const g in GROUPS) { const el = $(`s-snd-${g}`); el.addEventListener('input', () => { settings.sound[g] = +el.value; audio.setLevel(g, settings.sound[g]); save(); }); el.addEventListener('change', () => audio.call(SAMPLE[g])); }
  function applyQuality() { env.setShadowSize(quality().shadow); resize(); }

  const hhmm = h => `${String(Math.floor(h)).padStart(2, '0')}:${String(Math.floor((h % 1) * 60)).padStart(2, '0')}`;
  function fillJournal() {
    $('j-places').innerHTML = places.map(p => `<div class="item${seen.has(p.key) ? ' done' : ''}"><span class="dot"></span><div><b>${_t(seen.has(p.key) ? p.info.name : 'Undiscovered')}</b><small>${_t(seen.has(p.key) ? p.info.full : 'Keep exploring')}</small></div></div>`).join('');
    $('j-places').querySelectorAll('.item.done').forEach((el, i) => {
      const p = places.filter(q => seen.has(q.key))[i]; el.style.cursor = 'pointer'; el.addEventListener('click', () => showInfo(p.key));
      const go = document.createElement('button'); go.className = 'go'; go.textContent = _t('Go there');
      go.addEventListener('click', e => { e.stopPropagation(); guide.note('travel'); const [x, z] = outside(p); travelTo(x, z, _t(p.info.name)); });
      el.appendChild(go);
    });
    $('j-trials').innerHTML = challenges.trials.map(t => `<div class="item${challenges.prog.best[t.id] ? ' done' : ''}"><span class="dot"></span><div><b>${_t(t.name)}</b><small>${challenges.prog.best[t.id] ? _t('Best {time}', { time: challenges.fmt(challenges.prog.best[t.id]) }) : _t('{n} gates. Start ring on the map.', { n: t.points.length - 1 })}</small></div></div>`).join('');
    const n = challenges.ducks.filter(d => d.got).length;
    $('j-ducks').textContent = `${_t('{n} of {all} found.', { n, all: challenges.ducks.length })} ${_t(n < challenges.ducks.length ? 'They glow a little at night.' : 'Every one of them!')}`;
  }
  function showInfo(key) {
    const p = PLACES[key]; if (!p) return;
    $('i-name').textContent = _t(p.name); $('i-full').textContent = _t(p.full); $('i-lines').innerHTML = p.lines.map(l => `<p>${_t(l)}</p>`).join('');
    openPanel('panel-info');
  }
  const markers = () => [
    ...places.filter(p => !p.area).map(p => ({ kind: 'landmark', x: p.cx, z: p.cz, done: seen.has(p.key), label: seen.has(p.key) ? _t(p.info.name) : '' })),
    ...signs.map(s => ({ kind: 'sign', x: s.photo.cx, z: s.photo.cz })),
    ...challenges.markers(), ...guide.markers(),
    ...[...net.roster.keys()].map(i => net.where(i)).filter(Boolean).map(([x, z]) => ({ kind: 'peer', x, z })),
  ];
  const drawBig = () => map.drawBig({ x: player.pos.x, z: player.pos.z, yawPlayer: player.yaw }, markers());
  // travel: click the big map, or "Go there" in the journal. Lands on a free spot near the target, inside the map;
  // a running time trial is cancelled (no shortcuts).
  function travelTo(x, z, label, top) {
    [x, z] = edge.nearest(x, z, 8);
    [x, z] = freeNear(x, z, 40);
    if (challenges.running) { challenges.cancel(); toast(_t('Time trial cancelled: you travelled.')); }
    closePanels();
    player.travel(x, z, top);
    toast(_t('Travelled to <b>{name}</b>.', { name: label || placeName(x, z) || 'campus' }));
  }
  // the guided tour (guide.js): where its tasks happen
  const guidePlaces = () => {
    const z = marks.zebras.filter(q => edge.inside(q.x, q.z)).sort((a, b) => Math.hypot(a.x - 100, a.z + 250) - Math.hypot(b.x - 100, b.z + 250))[0], side = z && [1, -1].map(s => [z.x - z.uz * s * (z.w / 2 + 2.2), z.z + z.ux * s * (z.w / 2 + 2.2)]).find(q => isFree(...q) && !crowd.hit(...q, 0.4)), stop = tram.trams.flatMap(t => t.halts).find(h => h.name === 'Mekelpark' && h.plat), xy = q => q && { x: q[0], z: q[1] }, court = sports.plans[0].f, go = trials[0]?.points, L = go && Math.hypot(go[1][0] - go[0][0], go[1][1] - go[0][1]), low = landmarks.byKey.library?.res.spots?.low;
    return { aula: xy(placeOf('aula') && outside(placeOf('aula'))), letters: xy(sA), roof: xy(low && lib && freeNear(low[0] + (low[0] - lib[0]) / Math.hypot(low[0] - lib[0], low[1] - lib[1]) * 4, low[1] + (low[1] - lib[1]) / Math.hypot(low[0] - lib[0], low[1] - lib[1]) * 4, 12)), trial: go && { x: go[0][0] + (go[1][0] - go[0][0]) / L * 9, z: go[0][1] + (go[1][1] - go[0][1]) / L * 9 }, court: xy(court.world(0, -16.5)), zebra: side && { x: side[0], z: side[1], mid: [z.x, z.z] }, tram: stop && { x: stop.plat.x, z: stop.plat.z } };
  };
  // where "Go there" lands: the free spot nearest the place's centre that is outside its outer outline (never an
  // enclosed inner courtyard). EEMCS: the start point in front of the tower (the user's chosen spawn).
  const ARRIVE = { eemcs: [0, 0] };
  function outside(p) {
    if (ARRIVE[p.key]) return ARRIVE[p.key];
    if (!p.rings) return [p.cx, p.cz];
    const outer = [p.rings[0]];
    for (let k = 0, a = 0; k < 3000; k++, a += 0.61) {
      const r = k * 0.08, x = p.cx + Math.cos(a) * r, z = p.cz + Math.sin(a) * r;
      if (!inside(outer, x + 0, z) && isFree(x, z) && edge.inside(x, z) && [[3, 0], [-3, 0], [0, 3], [0, -3]].every(([dx, dz]) => !inside(outer, x + dx, z + dz))) return [x, z];
    }
    return [p.cx, p.cz];
  }
  if (MOBILE) document.querySelector('#panel-map .legend b').textContent = _t('Tap to travel there. Pinch to zoom, drag to move.');
  const openMap = map.bigControls({ redraw: drawBig, zoomIn: $('z-in'), zoomLess: $('z-out'), whole: $('z-all'), pick: (x, z) => { guide.note('travel'); travelTo(x, z); } });

  const guide = createGuide({ mobile: MOBILE, player, env, settings, sports, challenges, places: guidePlaces(), travel: travelTo, openPanel, isOpen: id => !$(id).classList.contains('hidden'), groundAt: (x, z) => Math.max(heightAt(x, z), ...landmarks.surfaces.map(f => f(x, z) ?? 0)), scene, audio });
  // ---- interactions
  let riding = null, inter = null;
  function findInteraction() {
    const m = player.mode, p = player.pos, game = sports.interaction(); if (sports.playing) return game;
    if (m === 'bike') return { label: _t('Get off the bike'), act: () => { const o = player.dismount(); if (riding) { Object.assign(riding, { x: o.x, z: o.z, yaw: o.yaw, parked: true, moved: true }); props.setBike(riding.i, true); props.bikeGrid.add(riding, o.x, o.z, o.x, o.z); riding = null; } } };
    if (m === 'ride') { const h = tram.atStop(aboard.T); return h ? { label: _t('Get off at {name}', { name: h.name }), act: getOff } : null; }
    if (m === 'sign') return { label: _t('Climb down'), act: () => player.stand() };
    if (m === 'sit' || m === 'sitGround' || m === 'lie') return { label: _t('Stand up'), act: () => player.stand() };
    if (m !== 'walk') return null;
    let best = null;
    const consider = (d, max, it) => { if (d < max && (!best || d < best.d)) best = { d, ...it }; };
    const dr = p.y < 1.5 && tram.door(p.x, p.z); if (dr) consider(dr.d, 2.5, { label: _t('Board line 19 to {name}', { name: dr.T.to }), act: () => getOn(dr) });
    for (const s of signs) for (const seat of s.seats) {
      const fx = -Math.sin(seat.yaw), fz = -Math.cos(seat.yaw);
      consider(Math.hypot(p.x - (seat.x + fx * 0.8), p.z - (seat.z + fz * 0.8)) - 0.6, 1.4, { label: _t('Climb onto the "{letter}"', { letter: seat.letter }), act: () => { player.climbTo(seat, s.photo); setTimeout(() => toast(_t('Say cheese! {F} takes the photo.')), 1900); } });
    }
    for (let dx = -12; dx <= 12; dx += 12) for (let dz = -12; dz <= 12; dz += 12) for (const b of props.bikeGrid.at(p.x + dx, p.z + dz)) {
      if (!b.parked) continue;
      consider(Math.hypot(p.x - b.x, p.z - b.z), 1.9, { label: _t('Ride this bike'), act: () => { b.parked = false; props.setBike(b.i, false); riding = b; player.mount(b.color); if (!ui.toldRide) { toast(_t(MOBILE ? 'Use the stick to ride, {Shift} to pedal hard, {E} to get off.' : 'Ride with {WASD}, {Shift} to pedal hard, {B} for the bell, {E} to get off.')); ui.toldRide = true; } } });
    }
    for (const s of props.seats) if (!s.busy && (s.y === undefined || Math.abs(p.y - s.y) < 0.6) && Math.hypot(p.x - s.x, p.z - s.z) < 1.5 && !net.sitting(s.x, s.z)) consider(Math.hypot(p.x - s.x, p.z - s.z), 1.5, { label: _t(s.kind === 'bench' ? 'Sit on the bench' : 'Sit at the table'), act: () => player.sitAt(s) });
    if (best) return best; if (game) return game;
    for (const pl of places) if (!pl.area && distTo(pl, p.x, p.z) < 10) return { label: _t('About {name}', { name: _t(pl.info.name) }), act: () => showInfo(pl.key) };
    return canSharedBike() ? { label: _t('Get a bike'), act: sharedBike } : null;
  }
  // line 19: on at a stop, a seat by the window, off at another stop
  let aboard = null, saidNext = null, saidHere = null;
  function getOn(d) {
    const seat = tram.board(d); if (!seat) return toast(_t('This carriage is full. Try another door.'));
    if (challenges.running) { challenges.cancel(); toast(_t('Time trial cancelled: no trams in a time trial.')); }
    aboard = seat; aboard.from = d.T.halt; saidNext = saidHere = d.T.halt; player.ride({ at: aboard.at, leave: () => { tram.leave(d.T); aboard = null; } }); audio.call('checkin');
    toast(_t('<b>On board line 19.</b> Look out of the window. {C} shows the tram from outside.'));
  }
  function getOff() {
    const T = aboard.T, h = T.halt, [x, z] = tram.alight(T, (x, z) => isFree(x, z) && !crowd.hit(x, z, 0.4) && !cover.wet(x, z)); player.travel(x, z); audio.call('checkin');
    toast(_t('<b>{name}.</b> Mind the gap, and look left and right for bikes.', { name: h.name }));
  }
  tram.onSoon = (T, h, s) => toast(_t(s < 90 ? '<b>Line 19 to {name}</b> arrives in about {s} seconds.' : '<b>Line 19 to {name}</b> arrives in about {m} minutes.', { name: T.to, s, m: Math.round(s / 60) }));
  function rideAlong() { // the announcements; the last stop on campus is as far as you go
    if (!aboard) return; if (net.clash()) { const n = tram.board(aboard); if (n) { n.from = aboard.from; aboard = n; player.state.ride.at = n.at; } } // no other seat: stay where you are
    const T = aboard.T, h = tram.atStop(T), n = tram.ahead(T);
    if (h && h !== saidHere) { saidHere = h; audio.call('stopping'); toast(_t(h.last ? '<b>{name}.</b> The last stop on campus: everybody off here.' : '<b>{name}.</b> {E} to get off.', { name: h.name })); }
    if (!h && n && n !== saidNext && n !== saidHere) { saidNext = n; audio.call('stopping'); toast(_t('Next stop: <b>{name}</b>.', { name: n.name })); }
    if (h?.last && T.dwell < 6) getOff();
  }
  // a shared bike, anywhere you can stand (not on the letters, not on water); getting off returns it
  const SHARED = ['#1f5f9e', '#2a2a2e', '#c8452f', '#e6e1d6', '#3f7d4a'];
  const canSharedBike = () => state === 'play' && player.mode === 'walk' && !cover.wet(player.pos.x, player.pos.z) && !indoors(player.pos.x, player.pos.z, player.pos.y);
  function sharedBike() {
    if (player.mode === 'walk' && indoors(player.pos.x, player.pos.z, player.pos.y)) return noBikes();
    if (!canSharedBike()) return;
    riding = null; player.mount(SHARED[Math.floor(Math.random() * SHARED.length)]);
    if (!ui.toldShared) { toast(`<b>${_t('Shared bike.')}</b> ${_t(MOBILE ? 'Use the stick to ride, {Shift} to pedal hard, {E} to get off.' : 'Ride with {WASD}, {Shift} to pedal hard, {B} for the bell, {E} to get off.')}`); ui.toldShared = true; }
  }
  const interact = () => { if (state !== 'play' || anyPanel()) return; const it = findInteraction(); if (it) it.act(); };
  const sit = () => { if (state !== 'play' || sports.playing) return; if (player.mode === 'ride') { player.state.rideOut = !player.state.rideOut; return; } if (player.mode === 'walk' && player.speed < 0.5 && !ground.water(player.pos.x, player.pos.z)) player.sitGround(); else if (player.mode === 'sitGround') player.sitGround(); else if (player.mode === 'lie') player.stand(); };
  const emotes = createEmotes({ mobile: MOBILE, player, net, ready: () => state === 'play' && !anyPanel() });
  let photoReq = false;
  addEventListener('keydown', e => {
    if (e.target?.tagName === 'INPUT') return;
    if (e.code === 'Escape') { if (anyPanel()) closePanels(); else if (state === 'play') pause(); return; }
    if (state !== 'play') return;
    if (!anyPanel() && guide.key(e.code)) return;
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !anyPanel()) { e.preventDefault(); return social.talk(); }
    if (e.code === 'KeyO') return anyPanel() ? closePanels() : openPanel('panel-online');
    if (e.code === 'KeyE') interact();
    else if (e.code === 'KeyC') sit();
    else if (e.code === 'KeyG') emotes.wave();
    else if (emotes.key(e.code)) return;
    else if (e.code === 'KeyB' && player.mode === 'bike') audio.call('bell');
    else if (e.code === 'KeyB' && player.mode === 'walk') sharedBike();
    else if (e.code === 'KeyF') photoReq = true;
    else if (e.code === 'KeyM') anyPanel() ? closePanels() : openPanel('panel-map');
    else if (e.code === 'KeyJ') anyPanel() ? closePanels() : openPanel('panel-journal');
    else if (e.code === 'KeyH' && sports.playing && !anyPanel()) sports.explain();
    else if (e.code === 'KeyH') anyPanel() ? closePanels() : openPanel('panel-help');
    else if (e.code === 'KeyR' && challenges.running) { challenges.cancel(); toast(_t('Time trial cancelled.')); }
  });
  const lock = () => { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* not allowed here */ } };
  canvas.addEventListener('mousedown', e => { if (state === 'play' && e.button === 0 && !MOBILE && document.pointerLockElement === canvas && sports.playing) { player.hold(true); sports.press(); } });
  addEventListener('mouseup', e => { if (e.button === 0) player.hold(false); });
  canvas.addEventListener('click', () => { if (state === 'play' && !MOBILE && !anyPanel()) lock(); });
  const touch = MOBILE ? installTouch({ player, dom: canvas, actions: { interact, sit, wave: () => { if (player.mode === 'sign') photoReq = true; else emotes.toggle(); }, map: () => openPanel('panel-map'), menu: () => pause() } }) : null;
  sports.onHint = h => touch?.setJump(_t(h), h !== 'Jump');
  $('prompt').addEventListener('click', () => { if (MOBILE) interact(); });     // phones: the prompt itself is a button
  if (MOBILE) document.body.classList.add('touch');

  // ---- title, play, pause
  let state = 'title';
  const KEYS = '<span class="key">E</span>interact &nbsp;<span class="key">C</span>sit &nbsp;<span class="key">G</span>emotes &nbsp;<span class="key">F</span>photo &nbsp;<span class="key">B</span>bike<br><span class="key">M</span>map &nbsp;<span class="key">J</span>journal &nbsp;<span class="key">H</span>help<span class="net"><br><span class="key">Enter</span>talk &nbsp;<span class="key">O</span>players</span>';
  let shownAt = -1; const playLabel = () => { const l = k => $(k).querySelector('.l'); l('m-play').textContent = _t(ui.played ? 'Resume' : 'Explore'); l('m-tour').textContent = _t(guide.begun ? 'Go on with the tour' : 'Guided tour'); shownAt = -1; $('m-lang').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.l === document.documentElement.lang)); };
  $('m-lang').addEventListener('click', e => { const l = e.target.dataset?.l; if (l) { settings.lang = l; save(); applyLang(); } });
  function applyLang() { // every text that is on the screen right now
    setLang(settings.lang); $('keys').innerHTML = KEYS.replace(/<\/span>([a-z]+)/g, (m, w) => `</span>${_t(w)}`); playLabel(); guide.redraw();
    if (MOBILE) document.querySelector('#panel-map .legend b').textContent = _t('Tap to travel there. Pinch to zoom, drag to move.');
    placeAt = streetAt = 0;
  }
  function play() {
    state = 'play'; closePanels(); document.activeElement?.blur?.(); // or Space would press the menu button again
    $('title').classList.add('gone'); $('hud').classList.remove('hidden'); $('credit').classList.remove('hidden');
    ui.played = true; playLabel();
    if (!MOBILE) lock();
    $('touch').classList.toggle('hidden', !MOBILE);
    if (!ui.welcomed) { ui.welcomed = true; ui.arrived = performance.now(); setTimeout(() => { if (!guide.invite()) toast(`<b>${_t('Welcome to campus.')}</b><br>${_t(MOBILE ? 'Stick to walk, drag to look, {E} to interact. The {Esc} menu has your journal and help.' : 'Click to look around. {WASD} to walk, {E} to interact, {H} for help.')}`); }, 600); } // one message, not two
  }
  function pause() { playLabel(); state = 'title'; $('credit').classList.add('hidden'); setTimeout(() => { if (!MOBILE && state === 'title') $('m-play').focus({ preventScroll: true }); }, 60); document.exitPointerLock?.(); $('touch').classList.add('hidden'); $('title').classList.remove('gone'); $('hud').classList.add('hidden'); flyT = 0; }
  let created = !firstVisit;
  const customise = () => { fillCustom(); $('c-go').classList.toggle('hidden', state === 'play'); openPanel('panel-custom'); };
  $('m-play').addEventListener('click', () => { if (created) play(); else { created = true; customise(); } });
  $('m-custom').addEventListener('click', customise);
  $('c-go').addEventListener('click', () => { created = true; play(); });
  $('m-settings').addEventListener('click', () => openPanel('panel-settings'));
  $('m-help').addEventListener('click', () => openPanel('panel-help'));
  $('m-tour').addEventListener('click', () => { created = true; play(); guide.start(); });
  $('m-credits').addEventListener('click', () => openPanel('panel-credits'));
  $('m-journal').addEventListener('click', () => openPanel('panel-journal'));

  // flyover targets: the landmarks, circled one after another
  const fly = places.filter(p => !p.area).sort((p, q) => (q.key === 'eemcs') - (p.key === 'eemcs')).map(p => { const rec = landmarks.byKey[p.key].rec; return { name: p.info.name, x: p.cx, z: p.cz, h: Math.min(90, rec.h), r: Math.max(70, Math.sqrt(Math.abs(area(rec.rings[0]))) * 1.1) }; });
  const eem = fly[0]; if (eem) { eem.h = 90; eem.r = 140; }
  let flyT = 0;
  const CALM = matchMedia('(prefers-reduced-motion: reduce)'); // then the pictures change, but the camera stands still
  const flyPos = (f, t) => { const a = (CALM.matches ? 0 : t * 0.06) + f.x * 0.01; return [f.x + Math.cos(a) * f.r, Math.max(28, f.h * 0.55 + 18), f.z + Math.sin(a) * f.r]; };
  function flyover(dt) {
    flyT += dt;
    const per = 11, i = Math.floor(flyT / per) % fly.length, j = (i + 1) % fly.length, k = CALM.matches ? 0 : THREE.MathUtils.smoothstep((flyT % per) - (per - 2.5), 0, 2.5), at = k > 0.5 ? j : i;
    if (at !== shownAt) { shownAt = at; $('m-where').querySelector('b').textContent = _t(fly[at].name); }
    const a = flyPos(fly[i], flyT), b = flyPos(fly[j], flyT);
    camera.position.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    const tx = fly[i].x + (fly[j].x - fly[i].x) * k, tz = fly[i].z + (fly[j].z - fly[i].z) * k, ty = (fly[i].h + (fly[j].h - fly[i].h) * k) * 0.35;
    camera.lookAt(tx, ty, tz);
    if (Math.abs(camera.fov - 50) > 0.1) { camera.fov = 50; camera.updateProjectionMatrix(); }
  }

  // ---- per frame
  const resize = () => {
    const w = innerWidth || 1280, h = innerHeight || 800;
    renderer.setPixelRatio(Math.min(quality().dpr, Math.sqrt(quality().px / (w * h))) * renderScale); // cap the pixels drawn
    renderer.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  addEventListener('resize', resize); resize();
  const lookDir = new THREE.Vector3();
  let waterAt = 0, waterAhead = false, placeAt = 0, discAt = 0, miniAt = 0, streetAt = 0, fpsAcc = 0, fpsN = 0, qVotes = 0, qCool = 0;
  applyLang();
  const named = data.areas.filter(a => a.name && a.k !== 'campus').map(a => ({ name: a.name, rings: a.rings.map(toPts), size: Math.abs(area(toPts(a.rings[0]))) })).sort((a, b) => a.size - b.size);
  // the place label: as specific as possible. A building you are in or right next to, a tram stop, the smallest
  // named area you are standing in, else the street you are on.
  const streets = new Grid(30);
  for (const pth of data.paths) if (pth.name) { const q = toPts(pth.p); for (let i = 0; i < q.length - 1; i++) { const s0 = [...q[i], ...q[i + 1], pth.name]; streets.add(s0, Math.min(q[i][0], q[i + 1][0]), Math.min(q[i][1], q[i + 1][1]), Math.max(q[i][0], q[i + 1][0]), Math.max(q[i][1], q[i + 1][1])); } }
  function placeName(x, z) {
    for (const pl of places) if (!pl.area && distTo(pl, x, z) < 6) return _t(pl.info.name);
    let best = null;
    for (let dx = -8; dx <= 8; dx += 8) for (let dz = -8; dz <= 8; dz += 8) for (const b of buildings.grid.at(x + dx, z + dz)) {
      if (!b.name || b.walkable) continue;
      let d = inside(b.rings, x, z) ? 0 : Infinity;
      if (d) for (const r of b.rings) for (let i = 0; i < r.length; i++) d = Math.min(d, Math.sqrt(closest(x, z, ...r[i], ...r[(i + 1) % r.length])[2]));
      if (d < 5 && (!best || d < best.d)) best = { d, name: b.name };
    }
    if (best) return best.name;
    for (const st of data.stops || []) if (Math.hypot(st[1] - x, st[2] - z) < 22) return _t('Tram stop {name}', { name: st[0] });
    const area = named.find(a => a.size < 90000 && inside(a.rings, x, z));
    if (area) return area.name;
    let road = null;
    for (let dx = -30; dx <= 30; dx += 30) for (let dz = -30; dz <= 30; dz += 30) for (const sg of streets.at(x + dx, z + dz)) { const d = closest(x, z, sg[0], sg[1], sg[2], sg[3])[2]; if (d < 144 && (!road || d < road.d)) road = { d, name: sg[4] }; }
    return road ? road.name : '';
  }
  function hud(t) {
    const p = player.pos;
    if (t - placeAt > 250) {
      placeAt = t;
      $('place').textContent = aboard ? _t(MOBILE ? 'Line 19' : 'Line 19 to {name}', { name: aboard.T.to }) : placeName(p.x, p.z);
      inter = findInteraction();
      const quiet = inter && inter.act === sharedBike && (player.speed > 0.3 || guide.offering); // the bike offer only while standing still, and not on top of the welcome
      $('prompt').innerHTML = inter && player.mode !== 'sign' && !quiet ? (MOBILE ? `<span class="tap">${_t('Tap')}</span>${inter.label}` : `<span class="key">E</span>${inter.label}`) : '';
      if (!sports.playing) touch?.setJump(_t('Jump'), false);
      touch?.setWave(_t(player.mode === 'sign' ? 'Photo' : 'Emote'));   // on the letters this button takes the photo
      touch?.setUse(_t(sports.playing ? 'Stop' : 'Use'));
      $('time').textContent = hhmm(env.state.hour);
      $('weather').textContent = _t({ clear: 'Clear', cloudy: 'Cloudy', rain: 'Rain', mist: 'Mist' }[env.state.weather]);
      $('photo').classList.toggle('hidden', player.mode !== 'sign');
      if (player.mode === 'sign' && document.pointerLockElement) document.exitPointerLock?.(); // posing: no need to look around
    }
    if (t - discAt > 400) {
      discAt = t;
      const found = places.filter(pl => !seen.has(pl.key) && distTo(pl, p.x, p.z) < (pl.area ? 1 : 28));
      if (found.length) {
        for (const pl of found) seen.add(pl.key); challenges.prog.seen = [...seen]; keep('campusDelft.progress.v1', challenges.prog);
        const names = found.map(pl => _t(pl.info.name)).join(', '); // where you start is written down without a word: you did not go and find it
        if (t - ui.arrived > 2500) { banner(names); audio.call('ding'); if (seen.size < 6) toast(_t(MOBILE ? '<b>{name}</b> added to your journal. Tap to open it.' : '<b>{name}</b> added to your journal. {J}', { name: names }), () => openPanel('panel-journal')); } // after a few you know where they go
      }
    }
    if (t - miniAt > 66) { miniAt = t; map.drawMini({ x: p.x, z: p.z, yawPlayer: player.yaw }, player.state.camYaw, markers()); }
    if (t - streetAt > 500) { streetAt = t; const n = aboard && (tram.atStop(aboard.T) || tram.ahead(aboard.T)), sn = aboard ? (n ? _t(tram.atStop(aboard.T) ? 'Now at: {name}' : 'Next stop: {name}', { name: n.name }) : '') : map.streetNear(p.x, p.z); $('street').textContent = sn && sn !== $('place').textContent ? sn : ''; } // no repeat of the label above
  }

  function frame(dt) {
    const t = performance.now(); clock.tick(dt); const hour = hourAt(clock.t); // the time everybody shares; env.state.hour is only the light you see
    env.update(dt, camera.position);
    soundscape.update(dt, state === 'play' && !anyPanel());
    hissT -= dt;
    if (bannerT > 0) { bannerT -= dt; if (bannerT <= 0) $('banner').classList.remove('on'); }
    if ((player.mode === 'sitGround' || player.mode === 'lie') && (crowd.inBox(player.pos.x, player.pos.z, 0.3) || traffic.pushing(player.pos.x, player.pos.z))) player.stand(); // nobody stays lying in front of a tram or bus
    tram.update(dt, player, crowd, state === 'play' ? player.pos : camera.position);
    rideAlong();
    if (player.mode === 'bike' && indoors(player.pos.x, player.pos.z, player.pos.y) && !library?.onLawn(player.pos.x, player.pos.y, player.pos.z)) { // brought in by the map: the bike goes back to where it stood
      player.dismount(); if (riding) { riding.parked = true; props.setBike(riding.i, true); riding = null; } noBikes(); }
    const customising = !$('panel-custom').classList.contains('hidden');
    if (state === 'play' && !anyPanel()) player.update(dt);
    else if (state === 'play' || customising) player.update(0.0001); // on the first visit too: puts the body where you start
    sports.update(state === 'play' && anyPanel() && sports.playing ? 0.0001 : dt, state === 'play' ? player.pos : camera.position, hour, state === 'play');
    animals.update(dt, player);
    const trial = challenges.update(dt, player);
    $('timer').classList.toggle('hidden', !trial);
    if (trial) $('timer').innerHTML = `${trial.time}<small>${_t(trial.name)} &middot; ${_t('gate {n}', { n: trial.gate })} &middot; ${Math.round(trial.dist)} m</small>`;
    if (state === 'play') guide.update(dt); emotes.update(dt);
    if (state === 'title' && !customising) flyover(dt);
    if (customising) { // customise: the camera turns to face you
      player.rig.visible = true; // also when the game's own camera was right behind your eyes
      const fx = -Math.sin(player.yaw), fz = -Math.cos(player.yaw), sx = innerWidth > 700 ? 0.9 : 0, rx = -Math.cos(player.yaw) * sx, rz = Math.sin(player.yaw) * sx;
      // on a narrow screen the panel takes the bottom half: step back and aim low so the student stands in the top half
      const narrow = innerWidth <= 700, dist = narrow ? 5 : 3.4, aim = narrow ? 0.05 : 1.0;
      camera.position.set(player.pos.x + fx * dist + rx, player.pos.y + 1.35, player.pos.z + fz * dist + rz); camera.lookAt(player.pos.x + rx, player.pos.y + aim, player.pos.z + rz);
    }
    net.update(dt, settings.names && state === 'play');
    const fc = window.toolkit?.freeCam; // debug: { pos: [x, y, z], at: [x, y, z] }
    if (fc) { camera.position.set(...fc.pos); camera.lookAt(...fc.at); }
    const focus = state === 'play' ? player.pos : camera.position;
    nearRooms(camera.position.x, camera.position.z); for (const h of halls) h.update?.(camera.position, state === 'play' ? player.pos : null, dt); if (state === 'play') readers.update(dt, player.pos, camera.position);
    if (env.rain.visible && indoors(camera.position.x, camera.position.z, camera.position.y)) env.rain.visible = false;
    let company = 0; for (const p of net.peers.values()) if (p.d < 150) company++; // with players around there are fewer students
    people.update(dt, focus, hour, player.pos, Math.max(MOBILE ? 1 : 3, (MOBILE ? 6 : 14) - company));
    traffic.update(dt, focus, camera, hour, player.pos);
    trees.update(camera.position, quality().treeFar); beyond?.update(camera.position, 2600);
    props.update(camera.position); street.update(camera.position); banks.userData.update(camera.position);
    grass.update(focus, quality().grass && state === 'play');
    // auto quality: steer the render scale from real frame times. Decided before drawing (a resize clears the canvas,
    // which showed as a blank flash when it came after the draw), and only after two windows in a row agree, with a
    // pause after each change, so it settles instead of flipping back and forth.
    if (settings.quality === 'auto') {
      fpsAcc += dt; fpsN++; qCool = Math.max(0, qCool - dt);
      if (fpsAcc > 2) {
        const ms = fpsAcc / fpsN * 1000; fpsAcc = 0; fpsN = 0;
        const want = ms > 24 ? -1 : ms < 13 ? 1 : 0;
        qVotes = want && want === Math.sign(qVotes) ? qVotes + want : want;
        if (Math.abs(qVotes) >= 2 && qCool === 0) {
          if (qVotes < 0 && renderScale > 0.55) renderScale = Math.max(0.55, renderScale - 0.12);
          else if (qVotes < 0 && preset === 'high') preset = 'medium';
          else if (qVotes > 0 && renderScale < 1) renderScale = Math.min(1, renderScale + 0.08);
          else { qVotes = 0; }
          if (qVotes) { applyQuality(); qVotes = 0; qCool = 12; }
        }
      }
    }
    env.renderShadow(scene, fc ? new THREE.Vector3(fc.at[0], 0, fc.at[2]) : state === 'play' ? player.pos : new THREE.Vector3(camera.position.x, 0, camera.position.z));
    // water reflections (High only) when there is water up to 160 m ahead; checked a few times a second
    if (t - waterAt > 300) {
      waterAt = t; waterAhead = false;
      camera.getWorldDirection(lookDir); const h = Math.hypot(lookDir.x, lookDir.z) || 1, dx = lookDir.x / h, dz = lookDir.z / h, cp = camera.position;
      for (let d = 4; d <= 160 && !waterAhead; d += 6) for (const sx of [-0.6, -0.3, 0, 0.3, 0.6]) {
        const x = cp.x + (dx - dz * sx) * d, z = cp.z + (dz + dx * sx) * d;
        if (ground.water(x, z)) { waterAhead = true; break; }
      }
    }
    water.userData.reflect(renderer, scene, camera, !!quality().reflect && waterAhead);
    renderer.render(scene, camera);
    if (photoReq) { photoReq = false; takePhoto(); guide.note('photo'); }
    if (state === 'play') hud(t);
  }
  function takePhoto() {
    canvas.toBlob(blob => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      $('flash').classList.add('on'); setTimeout(() => $('flash').classList.remove('on'), 60); audio.call('shutter');
      document.getElementById('polaroid')?.remove();
      const el = document.createElement('div'); el.id = 'polaroid';
      const name = `delft-simulator-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-')}.png`;
      el.innerHTML = `<img src="${url}" alt="${_t('Your photo')}"><a href="${url}" download="${name}">${_t('Save photo')}</a> &middot; <a href="#" data-x>${_t('Close')}</a>`;
      el.querySelector('[data-x]').addEventListener('click', e => { e.preventDefault(); el.remove(); });
      document.body.appendChild(el);
      document.exitPointerLock?.(); // show the cursor so the photo can be saved
      setTimeout(() => el.remove(), 20000);
    }, 'image/png');
  }

  installDebug({ renderer, frame, player, heightAt, info: { buildings: buildings.stats, landmarks: landmarks.stats, trees: trees.stats, props: props.stats, animals: animals.stats, tram: tram.stats, bridges: bridges.stats, signs: signs.length, ducks: duckSpots.length, trials: trials.map(t => t.id) } });
  Object.assign(window.toolkit, { clock, map, audio, soundscape, env, scene, buildings, camera, play, pause, signs, landmarks, challenges, trials, edge, roads, plan, beyond, trees, data, street, marks, traffic, people, isFree, banks, cover, bridges, net, props, animals, ground, tram, crowd, sports, guide, readers, applyLang, settings, setState: s => { state = s; } });

  let last = performance.now();
  renderer.setAnimationLoop(now => { // an error in one frame may not stop all the next ones
    try { frame(Math.max(0, Math.min(0.1, (now - last) / 1000))); } catch (e) { const m = String(e); if (!window.__errors?.includes(m)) { window.__errors?.push(m); console.error(e); } } last = now; });
  clearTimeout(slow);
  bar(1, '');
  $('title').classList.remove('loading');
  $('load').classList.add('hidden');
  $('menu').classList.remove('hidden');
  if (mpUrl && settings.mp) net.connect();
  if (params.has('play')) play();
}

main().catch(e => { console.error(e); if (!$('load').classList.contains('error')) fail(_t('Something went wrong: {what}', { what: e.message })); });
