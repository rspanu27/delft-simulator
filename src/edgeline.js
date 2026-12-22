// edgeline.js: where the walkable campus ends. Delft gives it a real edge almost all the way round: the Schie in the
// west, the Rijn-Schiekanaal round the old town in the north-west, the Vaart in the north-east, the ditch along the
// A13 and the canals of the Technopolis in the east and south. The line runs down the middle of that water; only a few
// short stretches cross land (edge.js decides what stands there). Local metres, clockwise from the Kolk.
export const EDGE = [
  // the Rijn-Schiekanaal, round the old town to the Oostpoort
  [-893, -690], [-876, -717], [-787, -779], [-707, -837], [-626, -898], [-560, -936], [-510, -977], [-427, -1037], [-366, -1089], [-333, -1156], [-336, -1250], [-323, -1278],
  // the Vaart
  [-264, -1277], [-239, -1271], [-169, -1313], [-81, -1369], [-52, -1340], [-53, -1317], [-34, -1203], [133, -1145], [206, -1112], [274, -1074], [378, -1010], [423, -976], [459, -934], [558, -793], [574, -791],
  // the ditch along the motorway
  [631, -771], [645, -745], [660, -731], [690, -697], [713, -650], [748, -552], [785, -432], [829, -265], [854, -150], [872, -44],
  // round the Delftechpark
  [846, 15], [866, 128], [809, 174], [807, 223], [838, 296], [568, 405], [556, 405],
  // the east side of Schoemakerstraat, over the Kruithuisweg
  [572, 440], [668, 690], [690, 742], [628, 744],
  // the water round the reactor institute and the proton clinic, and the ring canals of the Technopolis
  [660, 830], [725, 985], [767, 1078], [792, 1150], [787, 1190], [735, 1212], [776, 1312], [771, 1332], [634, 1390], [623, 1386], [582, 1295], [566, 1285], [265, 1419], [236, 1424], [214, 1376],
  // over Rotterdamseweg to the Schie, and back up it
  [68, 1384], [-110, 1023], [-154, 953], [-238, 752], [-281, 666], [-488, 198], [-554, 56], [-628, -95], [-657, -150], [-694, -210], [-737, -310], [-758, -367], [-794, -456], [-834, -566], [-866, -622],
];
