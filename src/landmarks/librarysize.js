// The measures of the TU Delft Library, in one place: library.js (outside), libraryhall.js (inside) and look.js (the
// light indoors) all use them. Taken from the architects' section drawing (mecanoo.nl, project 27), where the storeys of
// the book wall are 2.7 m, the cone hangs 4.3 m over the floor of the hall and the lawn ends some 15 m up.
// Heights are metres above the ground; u is the distance from the street side, v from the south corner.
export const HMAX = 15.4, U0 = 120.2;                    // the lawn: its height at the street side, and how far it runs down
export const F = 1.36, TILE = 0.55;                      // the floor of the hall; from the lawn down to the ceiling under it
export const STOREY = 2.65, DECKS = [1, 2, 3].map(k => F + k * STOREY); // the galleries of the book wall
export const RINGS = [F + 4.7, F + 8.1, F + 11.5, F + 14.9], SLAB = 0.4; // the floors in the cone
export const CONE = { u: 36, v: 31, top: 23.9, r0: 11, y0: 10.79, k: 0.34, ring: 13.2, r: y => 11 - 0.34 * (y - 10.79) }; // r: its radius at a height; ring: where the glass round it ends
export const roofAt = u => HMAX * Math.max(0, Math.min(1, 1 - u / U0));
