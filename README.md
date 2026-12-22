# Campus Delft

An unofficial, walkable, stylised 1:1 TU Delft campus in the browser. Walk or cycle down Mekelpark, climb the
TU Delft letters in front of the Aula for the graduation photo, walk up the Library roof, sit on a bench or lie in the
grass, and mind the geese.

Built with three.js on the MIT-licensed campus toolkit from stanfordsimulator.com, following its campus-simulator
techniques (OSM footprints at 1:1, batched buildings with one facade shader, two-tone lighting with fog to the
horizon, a keyframed time of day). Its own look, UI, landmarks and mechanics. See `DESIGN.md`.

## Run it locally

```sh
python tools/serve.py 5391          # http://127.0.0.1:5391/  (no-cache dev server)
```

`?play` skips the title screen. `?mp=ws://127.0.0.1:8787` connects to a local multiplayer relay
(`python tools/relay.py 8787`; open two tabs to see each other).

## Controls

WASD walk (steer the bike), Shift run / pedal hard, Space jump or stand up, mouse look (click first), wheel zoom,
**E** interact (bikes, benches, the letters, landmark info), **C** sit on the grass (again: lie back), **G** wave,
**B** bike bell, **F** photo, **M** map, **J** journal, **H** help, **Esc** menu. Phones: stick, drag to look, buttons.

## What is in the world

- **Map data:** every building, path, cycle path, canal, lawn, bench and bike rack from OpenStreetMap, baked into
  `data/tudelft.json` (origin: 51.999149, 4.374017, in front of EEMCS; +x east, +z south, metres).
- **Landmarks** (`src/landmarks/`): EEMCS, Library, Aula, Echo, X, Industrial Design, Civil Engineering &
  Geosciences, Mechanical Engineering (3mE), BK City (Architecture), Pulse, Applied Sciences, Aerospace, each built from Wikimedia Commons photos and its OSM footprint; plus the two TU Delft letter signs
  (`src/sign.js`).
- **Life:** ~320 ducks and geese (`src/animals.js`), ~800 parked and rideable bikes, street lamps, benches.
- **People:** students who walk, cycle, talk and sit about (`src/people.js`), each a skinned figure built from a look
  (`src/character.js`) and moved by a skeleton that places its feet (`src/rig.js`). People and things are solid;
  everybody steers round everybody else and finds another way when a path is blocked (`src/crowd.js`).
- **X and its sports grounds:** walk through the hall of X (`src/landmarks/x.js`) to the courts behind it
  (`src/sports/courts.js`) and play tennis, beach volleyball or football. Students play when you do not.
  `tools/games.js` plays the games by itself as a check;
- **Tram line 19** (`src/tram.js`): tracks, catenary, the campus stops with shelters, two trams that stop, ring, and
  brake for anybody on the track.
- **Passages:** roads and paths that run under buildings (OSM `tunnel=building_passage`, `covered=yes`) are open,
  and raised skybridges (`min_height`) can be passed under. `python tools/dead_ends.py` lists spots that still
  look blocked in `CHECKLIST.md`, for someone who knows campus to check.
- **Building parts:** where OSM maps a building in parts (`building:part`), each part gets its own height.
- **Bridges** (`src/bridges.js`): railings, deck edges and fascias wherever a mapped bridge crosses water.
- **Corrections** from people on campus live in `src/overrides.js`.
- **Sky:** sun path for Delft, time of day, weather (clear, cloudy, rain, mist), sun shadows (`src/env.js`).
- **Things to do:** discover landmarks (journal), ten golden ducks, three bike time trials (`src/challenges.js`).
- **Multiplayer:** `src/net.js` + `server/` (see `server/README.md`). Off until a relay URL is set in
  `index.html` (`window.CAMPUS_CONFIG.multiplayer`).

## Before each deploy

```sh
python tools/stamp.py   # stamps every module with a content hash, so browsers never mix old and new files
```

## Re-bake the map

```sh
python tools/fetch_campus.py --name tudelft --bbox 51.9855,4.3630,52.0115,4.3900 --origin 51.999149,4.374017 --flat
```

The raw Overpass download is cached in `data/osm-tudelft.raw.json` (git-ignored); add `--refetch` to download again.

## Debugging

`window.toolkit` in the console: `go(x, z)`, `look(yaw, pitch)`, `step(n)`, `bench(n)`, `snap(name)`,
`freeCam = { pos: [x, y, z], at: [x, y, z] }`, `info`, `env.state.hour = 21`, `env.state.weather = 'rain'`.

## Deploy

Any static host. The page is plain ES modules plus `data/tudelft.json` (about 1.1 MB, gzipped by the host).
GitHub Pages: push this folder to a repository and enable Pages from the main branch root. Leave out `labs/`,
`.snaps/` and `data/*.raw.json`.

## Credits and licences

- Map data © OpenStreetMap contributors, under the ODbL (https://www.openstreetmap.org/copyright).
  `data/tudelft.json` is a derived database and is also ODbL.
- three.js (MIT), loaded from unpkg at a pinned version. Campus toolkit code (MIT, see `LICENSE`).
- Landmarks were modelled by hand using photos as visual reference only (Wikimedia Commons categories named in each
  builder file). No photos, textures or third-party models are shipped.
- Unofficial fan project, not affiliated with or endorsed by TU Delft. The TU Delft letter signs are modelled as
  campus landmarks; the UI uses no university logo.
