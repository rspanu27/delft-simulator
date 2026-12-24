// edgeline.js: where the walkable campus ends. Delft gives it a real edge almost all the way round: the Schie in the
// west, the Rijn-Schiekanaal round the old town in the north-west, the canals of the Technopolis in the south. In the east
// it ends just past Julianalaan and Schoemakerstraat: along the ponds and the canal beside the road where there is water,
// and in the front row of houses where there is none. The line runs down the middle of the water; the short stretches
// across land are closed by edge.js. Local metres, clockwise from the Kolk.
export const EDGE = [
  // the Rijn-Schiekanaal, round the old town to the Oostpoort
  [-893, -690], [-876, -717], [-787, -779], [-707, -837], [-626, -898], [-560, -936], [-510, -977], [-427, -1037], [-366, -1089], [-333, -1156], [-336, -1250], [-323, -1278],
  // the Vaart, and over Oostpoortweg to the old moat
  [-264, -1277], [-239, -1271], [-206, -1257],
  // the front row of houses along Julianalaan
  [-196, -1229], [-220, -1214], [-165, -1147], [-140, -1130], [-104, -1074], [-122, -1060], [-144, -1053], [-134, -954], [-110, -942], [-125, -925],
  // the ponds behind Charlotte de Bourbonstraat
  [-104, -888], [-92, -878], [-75, -863], [-60, -857], [-15, -852], [20, -855], [38, -840], [38, -794], [32, -764], [24, -722],
  // the front row of houses along Schoemakerstraat
  [58, -704], [56, -690], [60, -683], [67, -680], [74, -652], [107, -620], [118, -595], [133, -571], [140, -551], [156, -507], [161, -497], [200, -407], [221, -381], [235, -354], [249, -317], [262, -286],
  // the canal beside Schoemakerstraat, past the Ridge and the Delftechpark
  [275, -265], [273, -253], [292, -211], [302, -185], [320, -143], [339, -101], [401, 22], [433, 112], [438, 125], [442, 135], [445, 143], [449, 151], [465, 181], [491, 243], [503, 275], [517, 305], [556, 405],
  // the east side of Schoemakerstraat, over the Kruithuisweg
  [572, 440], [668, 690], [690, 742], [628, 744],
  // the water round the reactor institute and the proton clinic, and the ring canals of the Technopolis
  [660, 830], [725, 985], [767, 1078], [792, 1150], [787, 1190], [735, 1212], [776, 1312], [771, 1332], [634, 1390], [623, 1386], [582, 1295], [566, 1285], [265, 1419], [236, 1424], [214, 1376],
  // over Rotterdamseweg to the Schie, and back up it
  [68, 1384], [-110, 1023], [-154, 953], [-238, 752], [-281, 666], [-488, 198], [-554, 56], [-628, -95], [-657, -150], [-694, -210], [-737, -310], [-758, -367], [-794, -456], [-834, -566], [-866, -622],
];
