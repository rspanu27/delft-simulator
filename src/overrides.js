// overrides.js: corrections to the OpenStreetMap data from people who know the campus. Each one says who and why.

// Areas (OSM ids) to drop from the map.
export const REMOVE_AREAS = new Set([
  'w1101063761', 'w1101063763', // two ponds mapped beside Echo; a student on campus confirms there is no water there
]);

// Which side of a landmark its TU Delft letters stand on (the side whose wall faces most toward this direction).
export const SIGN_SIDES = { echo: 'east' };
