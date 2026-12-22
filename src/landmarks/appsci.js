// Applied Sciences (Building 22, Lorentzweg 1; the old physics building of the 1950s-60s, now Applied Sciences).
// From photos (Wikimedia Commons "Applied Sciences Building (Delft University of Technology)" and "TU Delft Faculty
// of Applied Sciences", 11 files): long wings of pale grey concrete panels in a comb off a spine, a strict rhythm of
// tall narrow windows over grey infill panels, blank ends, a dark brick plinth and a dark set-back top storey; the F wing and its tower stand taller.
// Footprint: OSM w720565367, heights from its building parts (12 to 22 m).
import { makeParted } from './parted.js';

export default makeParted({
  wall: '#a9a69e', roof: '#7f7e7a', trim: '#b4b1a9', plinth: [1.1, '#4a4543'], attic: [3.0, '#43474b'],
  cell: [1.95, 3.5], glass: [0.7, 0.82], frameHex: '#4e5356', glassHex: '#4a555d', lit: 0.4,
  margin: 1.6, blank: 14.5, infill: 0.3, infillHex: '#84827c', bars: [1, 2], deep: 0.22, // gable ends are blank concrete
});
