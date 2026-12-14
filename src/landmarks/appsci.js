// Applied Sciences (Building 22, Lorentzweg 1; the old physics building of the 1950s-60s, now Applied Sciences).
// From photos (Wikimedia Commons "Applied Sciences Building (Delft University of Technology)" and "TU Delft Faculty
// of Applied Sciences", 11 files): long wings of pale grey concrete panels in a comb off a spine, a strict rhythm of
// tall narrow windows, a recessed dark top storey, flat roofs with plant rooms; the F wing and its tower stand taller.
// Footprint: OSM w720565367, heights from its building parts (12 to 22 m).
import { makeParted } from './parted.js';

export default makeParted({
  wall: '#b7b4ac', roof: '#7f7e7a', trim: '#d6d3cb',
  cell: [1.5, 3.6], glass: [0.5, 0.62], frameHex: '#cfccc4', glassHex: '#39434b', lit: 0.4,
});
