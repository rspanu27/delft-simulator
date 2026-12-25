# Delft Simulator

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

`?play` skips the title screen. `?mp=ws://127.0.0.1:8787` connects to a multiplayer server on your own computer
(`server/README.md`; open two windows to see each other).

## Controls

WASD walk (steer the bike), Shift run / pedal hard, Space jump or stand up, mouse look (click first), wheel zoom,
**E** interact (bikes, benches, the letters, landmark info), **C** sit on the grass (again: lie back), **G** wave,
**1** to **9** emotes (`src/emotes.js`; in a game **H** explains the rules),
**B** bike bell, **Enter** talk, **O** who is online, **F** photo, **M** map, **J** journal, **H** help, **Esc** menu. Phones: stick, drag to look, buttons.

## What is in the world

- **Map data:** every building, path, cycle path, canal, lawn, bench and bike rack from OpenStreetMap, baked into
  `data/tudelft.json` (origin: 51.999149, 4.374017, in front of EEMCS; +x east, +z south, metres).
- **Landmarks** (`src/landmarks/`): EEMCS, Library, Aula, Echo, X, Industrial Design, Civil Engineering &
  Geosciences, Mechanical Engineering (3mE), BK City (Architecture), Pulse, Applied Sciences, Aerospace, each built from Wikimedia Commons photos and its OSM footprint; plus the two TU Delft letter signs
  (`src/sign.js`).
- **More of the campus** (`src/landmarks/campus.js`): Technology, Policy & Management, the old Mining building, the
  botanical garden's greenhouses, Flux, the Van Leeuwenhoek Laboratory, Bouwcampus, SW2, the towers and flats on the
  Balthasar van der Polweg, and The Ridge.
- **University south of the Kruithuisweg** (`src/landmarks/south.js`): The Fellowship, the aircraft hall, SIMONA,
  Applied Sciences South, the Reactor Institute and HollandPTC.
- **The edge of campus** (`src/edgeline.js`, `src/edge.js`): the walkable area ends where the real one does, at the
  Schie, the Rijn-Schiekanaal and the ditches of the Technopolis, and in the east just past Julianalaan and
  Schoemakerstraat: along the water beside the road, and in the front row of houses. Where that line crosses land it is
  closed with bridge barriers, road barriers, gates, hedges or a fence; trams run on through.
- **The big map** (`src/map.js`): all of the walkable campus; zoom in with the wheel, a pinch or the buttons, drag it,
  and click to travel to that very spot. `smoke('map')` checks it.
- **The city beyond** (`src/outer.js`, `data/outer.json`): about 700 m more of Delft and Delfgauw all round, to look at.
- **Clear roads:** lamps, benches, bikes, trees and shelters keep off every road, cycle path, footpath and tram track;
  `smoke('clear')` in `tools/smoke.js` walks all of them to check.
- **Life:** ~320 ducks and geese (`src/animals.js`), ~800 parked and rideable bikes, street lamps, benches.
- **People:** students who walk, cycle, talk and sit about (`src/people.js`), each a skinned figure built from a look
  (`src/character.js`) and moved by a skeleton that places its feet (`src/rig.js`). People and things are solid;
  everybody steers round everybody else and finds another way when a path is blocked (`src/crowd.js`).
- **Inside the Library** (`src/landmarks/libraryhall.js`): walk in through the glass doors, up the curved stair
  through the four floors of the cone (Cone One, Two, Three and Cone Sky), or up the stair of the book wall and over
  two bridges. The layout follows the architects' floor plan, the heights their section drawing
  (`src/landmarks/librarysize.js`). `src/readers.js` puts a few students at the desks. Bikes stay outside. Check:
  `smoke('library')`.
- **Inside Echo** (`src/landmarks/echohall.js`): in by the revolving doors or the ones beside them, past the reception to
  the restaurant, the debate room and three lecture halls, up the broad stair to the study rooms and up the round stair
  to the classrooms. Walls, stairs and tables stand where the architects drew them: `src/landmarks/echoplan.js` holds
  the measures, the floors and what is closed, for the drawing, the walking and the light. What every such building needs
  (walls, glass, chairs, floors, the material) is in `src/landmarks/inside.js`; `bag.js` puts thousands of small parts
  into one mesh quickly; `lightRoom` in `src/look.js` gives a room its own light. Check: `smoke('echo')` walks every
  route and then wanders about (`tools/walk.js`).
- **Inside the Aula** (`src/landmarks/aulahall.js`): in by the glass front under the auditorium, through the hall with
  its two double stairs to the restaurant and out toward the Library; up to the foyer, the four lecture halls, the
  Senate Hall, the committee rooms, the gallery and the auditorium with its stage. The stairs outside climb from the
  square to the terrace, and you can get in and out there too. Walls, doors, floors and stairs come from the drawings
  in the building's conservation plan (`src/landmarks/aulaplan.js`); what you see and what stops you are made from the
  same lists. Check: `smoke('aulahall')`.
- **Inside Pulse** (`src/landmarks/pulsehall.js`): in from the square by the revolving door, past the food market to the
  lounge under the sloping belly of the big lecture hall and out again on the service road; or up the stair beside the
  glowing blue wall to the half floor "0+", the coffee corners, the timber seats of the Square and eleven halls. The
  first floor and "0+" follow the architects' plan; the other floors come from the section, the room pages and
  photographs, and `src/landmarks/pulseplan.js` says which parts are a guess. The long box outside (`src/landmarks/pulse.js`) juts out
  11 m over the square and spans the service road. Check: `smoke('pulse')`.
- **Inside BK City** (`src/landmarks/bkhall.js`): in by the oak doors, along the street with its shops to the orange hall
  and the coffee bar, or through the model hall with its work decks to the restaurant; up either stair to the corridor
  with the chair collection and the library over the entrance. The three flights and four rooms of the orange grandstand
  are all open. Walls, windows, doors, stairs and railings stand once, in `src/landmarks/bkplan.js`, measured from the
  architects' ground plan, their long section and the drawings of the grandstand; the outside (`bkcity.js`), the inside
  and the walking all use that list. Lecture rooms, studios and offices stay closed. Check: `smoke('bk')`.
- **X and its sports grounds:** walk through the hall of X (`src/landmarks/x.js`) to the courts behind it
  (`src/sports/courts.js`) and play tennis, beach volleyball or football. Students play when you do not.
  `tools/games.js` plays the games by itself as a check.
- **Tram line 19** (`src/tram.js`): tracks, catenary, the campus stops with shelters, two trams that stop, ring, and
  brake for anybody on the track. Board one at a stop, look out of the window and get off at another.
- **Streets** (`src/street.js`, `src/surfaces.js`): pavements, zebra crossings, give-way teeth, stop lines, parking
  bays, manholes, traffic lights, signs, bus stops, bins and letter boxes, from OSM (`data/streets.json`).
- **Traffic** (`src/traffic.js`, `src/vehicles.js`): the real bus lines, on and around campus, and cars on the public
  roads around it. No cars drive on campus. Vehicles keep right, wait at red lights, give way, and stop for people and
  trams; parked cars fill about a quarter of the bays. `tools/traffic.js` runs the traffic and reports collisions and jams.
- **Trees** (`src/trees.js`, `src/foliage.js`): eight species with bark and leaf sprays drawn at start-up; in the woods
  every tree keeps some room around it.
- **Water** stops you at any height, also in a jump; `tools/swim.js` runs and jumps at it from banks all over campus.
- **Junctions** (`src/junctions.js`): finds where roads, cycle paths and footpaths meet and works out rounded corners, tapers,
  cycle crossings and where markings stop; `surfaces.js` draws them. `tools/sheet.js` shows twenty junctions at a glance,
  `tools/paper.js` `across()` lists walls that stand across a road.
- **Shop fronts and rooms** (`src/landmarks/detail.js`): interiors you can look into, terraces, flags and signs; used by
  3mE, Pulse, Industrial Design, Civil Engineering, the Aula, TPM, X, Applied Sciences, The Fellowship and SW2 (`sw2.js`: a shop, a kitchen, a bar and a café).
- **Passages:** roads and paths that run under buildings (OSM `tunnel=building_passage`, `covered=yes`) are open,
  and raised skybridges (`min_height`) can be passed under. `python tools/dead_ends.py` lists spots that still
  look blocked in `CHECKLIST.md`, for someone who knows campus to check.
- **No paper walls:** `look()` in `tools/paper.js` looks around from every path and lists walls that are thin as a sheet
  or can be seen through from behind.
- **Building parts:** where OSM maps a building in parts (`building:part`), each part gets its own height.
- **Crossings** (`src/bridges.js`): what carries every road, path, square and tram track over water: a head wall with a
  pipe for a ditch, a deck with railings for a mapped bridge. `src/cover.js` knows to the centimetre where the water is
  and what lies over it; the banks (`src/banks.js`) and the player use it too. `smoke('crossings')` walks and rides over
  all of them.
- **Corrections** from people on campus live in `src/overrides.js`.
- **Sky:** sun path for Delft, time of day, weather (clear, cloudy, rain, mist), sun shadows (`src/env.js`).
- **Sound:** `src/audio.js` makes every sound and mixes them in six groups, each with a slider in Settings; `src/soundscape.js`
  decides what you hear where. Nothing plays all the time. `tools/sound.js` measures loudness and draws spectrograms.
- **Guided tour** (`src/guide.js`): 21 small tasks that show everything there is to do; `tools/tour.js` takes it by itself.
- **English and Dutch** (`src/lang.js`, `src/nl.js`): the English text is the key, Dutch lives in `nl.js`. The browser
  decides, Settings can change it. `smoke('lang')` lists texts without a Dutch version.
- **Things to do:** discover landmarks (journal), ten golden ducks, three bike time trials (`src/challenges.js`).
- **Multiplayer:** `server/` (see `server/README.md`) passes on who is where, `src/net.js` draws them, `src/social.js` is
  the chat line and the list of players, `src/sports/` plays the games together. The address of the server is in
  `index.html` (`window.CAMPUS_CONFIG.multiplayer`); on your own computer you play alone unless you add `?mp=`.
- **One world for everybody** (`src/world.js`): the hour, the weather and the timetable of the trams follow from the time of
  the server, so all players have the same. A campus day takes 24 minutes. Time and weather can be your own (Settings).

## Before each deploy

```sh
python tools/stamp.py   # stamps every module with a content hash, so browsers never mix old and new files,
                        # and lists them for the browser to fetch all at once
```

## Re-bake the map

```sh
cd tools && python fetch_outer.py     # data/tudelft.json (the campus) and data/outer.json (the city around it)
python fetch_streets.py               # data/streets.json (driving network, bus lines, crossings, lights, signs); run after the first
```

The raw Overpass download is cached in `data/osm-outer.raw.json` (git-ignored); delete it to download again.

## Debugging

Loading time: open `/tools/load.html?play` on the local server and call `await loadProfile()` in the console; it shows what
each step of the start-up costs. Big meshes are collected in `Floats` (`src/geom.js`), not in plain arrays: that keeps the
browser from spending seconds on tidying up memory. Shaders and big textures go to the graphics card while the campus is
still being built (`warm()` in `src/main.js`).

`window.toolkit` in the console: `go(x, z)`, `look(yaw, pitch)`, `step(n)`, `bench(n)`, `snap(name)`,
`freeCam = { pos: [x, y, z], at: [x, y, z] }`, `info`, `env.state.hour = 21`, `env.state.weather = 'rain'`.

## Deploy

Any static host. The page is plain ES modules plus two data files (about 3 MB, gzipped by the host).
GitHub Pages: push this folder to a repository and enable Pages from the main branch root. Leave out `labs/`,
`.snaps/` and `data/*.raw.json`.

## Credits and licences

- Map data © OpenStreetMap contributors, under the ODbL (https://www.openstreetmap.org/copyright).
  `data/tudelft.json` and `data/outer.json` are derived databases and are also ODbL.
- three.js (MIT), loaded from unpkg at a pinned version. Campus toolkit code (MIT, see `LICENSE`).
- Landmarks were modelled by hand using photos as visual reference only (Wikimedia Commons categories named in each
  builder file). No photos, textures or third-party models are shipped; `media/share.jpg` is a picture of the game itself.
  The birds in `media/sounds` are public-domain recordings (makers named in the credits panel).
- Unofficial fan project, not affiliated with or endorsed by TU Delft. The letter signs and the names
  on the buildings are plain letters: the game does not use the university's logo.
