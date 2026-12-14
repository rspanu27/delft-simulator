// overrides.js: corrections to the OpenStreetMap data from people who know the campus. Each one says who and why.

// Areas (OSM ids) to drop from the map.
export const REMOVE_AREAS = new Set([
  'w1101063761', 'w1101063763', // two ponds mapped beside Echo; a student on campus confirms there is no water there
]);

// Which side of a landmark its TU Delft letters stand on (the side whose wall faces most toward this direction).
export const SIGN_SIDES = { echo: 'east' };

// Path widths (OSM way ids) where the mapped width is far off, and stepped stone terraces down to the water at a
// bridge's end ('a' = its first point, 'b' = its last). From photos of the walkway from Mekelweg to Industrial Design
// (Wikimedia Commons "Landbergstraat 15, Delft"): a broad paved causeway across the pond, terraces either side.
export const PATH_WIDTH = { 368935907: 7.5 };
export const TERRACES = { 368935907: 'b' };
