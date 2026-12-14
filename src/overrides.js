// overrides.js: corrections to the OpenStreetMap data from people who know the campus. Each one says who and why.

// Areas (OSM ids) to drop from the map.
export const REMOVE_AREAS = new Set([
  'w1101063761', 'w1101063763', // two ponds mapped beside Echo; a student on campus confirms there is no water there
]);

// Which side of a landmark its TU Delft letters stand on (the side whose wall faces most toward this direction).
export const SIGN_SIDES = { echo: 'east' };
// Exact spots where the user placed the letters (map metres). Echo: on the lawn near the north corner of the east
// facade, between the service road along the glass and Van Mourik Broekmanweg (from the user's screenshot).
export const SIGN_SPOTS = { echo: [263.4, -82.6] };

// Path widths (OSM way ids) where the mapped width is far off, and stepped stone terraces down to the water at a
// bridge's end ('a' = its first point, 'b' = its last). From photos of the walkway from Mekelweg to Industrial Design
// (Wikimedia Commons "Landbergstraat 15, Delft"): a broad paved causeway across the pond, terraces either side.
export const PATH_WIDTH = { 368935907: 7.5, 868894157: 14, 724759524: 14 };
export const TERRACES = { 368935907: 'a' };

// How a bridge meets the water at its sides: 'rail' (steel railing, the default), 'kerb' (a low concrete edge, no
// railing: the walkway to Industrial Design), 'parapet' (a low yellow-brick wall with a stone coping: the 3mE
// causeway). From street-level photos of both, taken from Mekelweg.
export const BRIDGE_EDGE = { 368935907: 'kerb', 368935905: 'kerb', 868894157: 'parapet' };

// Paving style of paths and paved areas: the 3mE causeway and forecourt are purple-brown clay brick.
export const PATH_STYLE = { 868894157: 'brick', 724759524: 'brick', 461183275: 'brick' };
export const AREA_STYLE = { w346083932: 'brick', w200770524: 'brick' };
