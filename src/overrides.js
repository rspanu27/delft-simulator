// overrides.js: corrections to the OpenStreetMap data from people who know the campus. Each one says who and why.

// Areas (OSM ids) to drop from the map.
export const REMOVE_AREAS = new Set([
  'w1101063761', 'w1101063763', // two ponds mapped beside Echo; a student on campus confirms there is no water there
]);

// Buildings (OSM ids) that are not there: a little block on the lawn opposite the Faculty of Architecture (a student on
// campus sent a picture of it).
// The others are piers, a bike cellar and a car park under bridges and lawns: mapped as buildings, but nothing stands there.
export const REMOVE_BUILDINGS = new Set(['w1299095819', 'w1336638849', 'w872752478', 'w824149622', 'w1075031764', 'w253610332', 'w1435273477']);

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

// Around X (from the architects' photographs of the building and the mapped paths): the paved terrace of Café X and the
// pavement at the back door, and the corridor through the building as a route for
// people on foot. Points are in X's own frame (landmarks/x.js: w into the building, v along its front).
export const X_PAVING = [[[-1.6, 26], [-1.6, 96], [0.6, 96], [0.6, 26]], [[39.9, 58.2], [39.9, 79], [65.4, 79], [65.4, 33.4], [59.5, 33.4], [59.5, 55.4], [56.3, 58.2]], [[50, 80], [50, 91.5], [62, 91.5], [62, 80]]];
// the square between Industrial Design and Pulse (photos): cobbles all the way, round the grass mound that is on the map
export const IDE_SQUARE = [[-198, -285, -200, -289.6, -207.7, -310, -214.5, -316.6, -243.5, -310.8, -256.5, -305.3, -263.7, -309.5, -283, -301, -276, -281, -267, -258, -242.6, -268.7, -231.5, -243, -224, -267, -226, -272],
  [-223.1, -300.7, -220.1, -298.1, -219.8, -294.4, -222.3, -289.8, -231.1, -279.4, -240.1, -279.9, -242.6, -283.1, -242.1, -288.2, -227.7, -300.3]];
// tiles under the raised auditorium of the Aula, under its wings and under the overhang on the Library side (no lawn grows there)
export const AULA_FLOOR = [1.1, -379.4, -33.7, -364.3, -35.4, -368.2, -63.3, -356.1, -61.4, -351.9, -74.3, -346.3, -94.7, -329.4, -80.2, -296.0, -53.9, -299.4, -41.1, -304.9, -39.2, -300.7, -11.3, -312.8, -13.1, -316.8, 21.7, -331.8];
// the same under the raised end of EEMCS, the way in; its bikes stand along the tower, not across that way in
export const EWI_FLOOR = [1.0, 21.4, 9.8, 41.5, -3.1, 47.1, -11.8, 26.9], EWI_RACK = [-2.9, 35.1, -36.8, 6.1];
export const X_WALK = [[-9, 48.4], [-0.5, 48.9], [6, 48.6], [30, 48.5], [54, 48.6], [60, 48.9], [67.5, 48.4]];
// buildings whose height the map does not know: the tennis hall beside the clay courts, the small sheds
export const BUILDING_HEIGHT = { w149267276: 8.5, w253723830: 3.2, w1299095812: 3.2,
  w68512537: 11.2, w417081438: 8.2, w417081436: 8.2, r3399096: 8.4, w253606732: 7.8, w511756730: 10.2, w444296923: 13, w417081435: 6, w253601604: 8, w1501289994: 4 };

// Paving style of paths and paved areas: the 3mE causeway and forecourt are purple-brown clay brick.
export const PATH_STYLE = { 868894157: 'brick', 724759524: 'brick', 461183275: 'brick' };
export const AREA_STYLE = { w346083932: 'brick', w200770524: 'brick' };

// the way to the doors of TPM from Jaffalaan is not on the map (seen on photos)
export const TPM_WALK = [[-228.4, -390.4], [-222.8, -392.7], [-236.1, -423.6], [-241.6, -421.2]];
