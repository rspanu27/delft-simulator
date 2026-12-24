# Delft Simulator: design

An unofficial, walkable, stylised 1:1 TU Delft campus in the browser. Every later phase checks against this file.

## The user's answers (verbatim where quoted)

1. **Campus / bounds.** TU Delft, the OpenStreetMap campus outline (way 201337847). Start point: **51.999149, 4.374017,
   in front of the EEMCS building**. This is the world origin (0, 0, 0).
   - Baked bbox (south, west, north, east): `51.9855, 4.3630, 52.0115, 4.3900` (about 1.85 x 2.9 km, the campus
     outline plus a margin so the horizon has real buildings).
   - Local metres: +x east, +z south, y up. Projection: equirectangular around the origin (`tools/fetch_campus.py`).
   - Ground is flat (Delft is polder at about NAP 0 m), so we bake with `--flat`; water is carved below it.
2. **Landmarks, most important first** (OSM ids in the baked data):
   1. EEMCS / EWI, the tallest (tower `w454877744`, 90 m, inside the complex `w551121051`)
   2. TU Delft Library (`w60302729`)
   3. Aula (`w44383989`)
   4. Echo (`w886526035`)
   5. X TU Delft (`w779656995`, plus X Unit Culture `w44385979`)
   6. Industrial Design Engineering (Building 32, `w775124204`)
   7. Civil Engineering and Geosciences (Building 23, `w253721837`, plus Stevin II/III)
   Plus the **TU Delft letter signs**: one in front of the Aula, one behind Echo.
3. **Look and feel** (verbatim): "A stylised, open-world, 3D recreation of the TU Delft campus that users can freely
   explore directly in their browser. The visual style should be realistic in terms of campus layout, building
   locations, architecture, and proportions, but slightly stylised and playful rather than photorealistic. Think
   low-poly 3D graphics, clean geometry, natural colours, soft lighting, detailed greenery, and a warm, inviting
   atmosphere. [...] The overall aesthetic should be similar to a polished, stylised open-world indie game: charming,
   clean, colourful, and recognisably TU Delft. Prioritise geographical accuracy and recognisable campus architecture
   over graphical complexity. It should feel like actually being on the TU Delft campus, not walking through a generic
   3D university environment."
4. **What the player does.** Walk (WASD), run (Shift), jump (Space), ride the bikes parked around campus (E to mount
   and dismount), sit on benches, relax on the grass, climb and sit on the TU Delft signs with the camera pulling back
   for a graduation-style photo, wave, customise the character, see other players with names (multiplayer), discover
   and learn about landmarks, small optional challenges (cycling between landmarks, finding hidden spots), a minimap.
   No mandatory missions.
5. **Only at TU Delft.** Ducks and geese everywhere, especially Mekelpark, ponds and canals: ducks swim, cross paths,
   group up, rest on the grass, ducklings follow their mother; geese roam, cross bike paths and walk up to players.
   Bikes, ponds, green spaces.
6. **Phones:** yes.
7. **Host:** free hosting and a free domain for now (GitHub Pages: `https://<user>.github.io/<repo>/`).

## Reading of the art direction

- **Light:** a soft early-summer sun (sun path computed for Delft, 52.0 N, on 1 June) with warm lit faces and cool
  hue-keeping shade; long gentle golden hours; night is deep blue with warm windows and lamps.
- **Mood:** warm, airy, a little hazy, Dutch sky with big soft clouds. Weather cycles clear / cloudy / rain / mist.
- **Palette** (sRGB):

| Use | Hex | Note |
|---|---|---|
| TU Delft cyan (UI accent, the "U", flags) | `#00A6D6` | identity colour, accent only |
| TU Delft dark blue (UI text on light, panels) | `#0C2340` | |
| Campus concrete (Aula, CiTG) | `#b9b3a7` .. `#cfc9bd` | board-marked, warm grey |
| White render / panels (X, IDE) | `#e9e7e1` | |
| Dutch brick (housing) | `#9b5a45` | red-brown |
| Dark roofs (slate, zinc, bitumen) | `#4b5056` | |
| Glass | `#55656f` | dark tinted, never sky blue |
| EEMCS end walls and crown | `#c8452f` | the red edges of the tower |
| Lawn | `#7aa84f` | lush, wet-climate green |
| Trees | `#5b8c3c` `#6c9a43` `#4d7f36` | |
| Cycle paths | `#b0574a` | red asphalt, very Dutch |
| Roads | `#62656a` | |
| Footpaths and paving | `#cdc6b8` | |
| Water | `#4d8794` | canals and ponds |

- **UI:** one font (system sans: Segoe UI / Roboto / Helvetica), white text on translucent TU Delft dark blue panels,
  cyan accents, hierarchy by size and opacity only. Minimal HUD: place name, minimap, a context prompt.

## Name

"Delft Simulator" (the name shows in `index.html`). Clearly unofficial: no TU Delft seal or logo in the
UI; the physical letter signs are modelled as campus landmarks.

## Assumptions to confirm with the user

- The second sign "behind Echo" stands on the east side of Echo (corrected by the user after testing). The two
  ponds OSM maps beside Echo are removed (the user says there is no water there).
- EEMCS windows spell a pi at night (user request).
- Multiplayer needs a small server (Cloudflare Worker, free plan, in `server/`); without it the game runs for one player.
- Chat: only a bubble above your head, for players within 50 m; no list of what was said (user's choice). Players hide
  whoever bothers them; when three have hidden somebody the server silences that person for ten minutes.

## Revision: more realistic (user request after testing)

The user asked to move away from plain low-poly toward a more realistic look, and to research photos for
everything. Changes made from photos (Wikimedia Commons "Mekelweg, Delft", "Mekelpark", the faculty categories) and
the user's own street-level photos of the 3mE and IDE approaches:

- Roads, cycle paths, footpaths and paved squares are real surfaces (`src/surfaces.js`): asphalt with kerbs and lane
  markings, dark-red cycle asphalt with dashed edge lines, 30 cm grey tiles with a darker guide strip, clay brick.
- The 3mE causeway: purple-brown brick, low yellow-brick parapets with a stone coping, benches facing in; the
  entrance with a canopy, four roof statues and the white tower behind. The IDE walkway: grey tiles, a low concrete
  kerb and no railing, broad terraces down to the water at the IDE end (no boulders).
- Characters: one smooth skinned body per person, shaped by build, height, hair, clothes and extras; faces with eyes
  that blink, brows, nose, mouth and ears. Feet are planted, never slide; every change of pose cross-fades.
- Trees: lumpier crowns with leaf clusters, finer crowns close up. Buildings: window reveals, sills, mullions,
  blinds, sky reflections, wall grain and brick coursing.
