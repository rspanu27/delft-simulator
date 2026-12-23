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

// The curved stair in the middle: four flights, each a little nearer to the axis than the one below, turning up from the
// hall to all four floors of the cone. Angles run from the entrance side (0) toward the north side. The first flight has
// a landing halfway. `open` to `end`: the slot in the floor above, long enough to keep your head clear.
const flightOf = (base, top, n, r0, r1, a0, run, mid = null) => {
  const rise = (top - base) / n, step = run / ((r0 + r1) / 2), extra = i => (mid && i > mid.after ? mid.arc : 0), at = i => a0 + (i - 1) * step + extra(i); // at(i): where step i begins
  return { base, top, n, r0, r1, a0, rise, step, mid, at, end: at(n), open: at(Math.ceil((top - SLAB - 2.15 - base) / rise)),
    index: a => { let t = a - a0; if (mid && t > mid.after * step) t = Math.max(mid.after * step - 1e-6, t - mid.arc); return Math.min(n, Math.floor(t / step) + 1); } };
};
export const SPIRAL = [flightOf(F, RINGS[0], 27, 7.4, 9.1, 0.785, 0.29, { after: 13, arc: 0.12 }), flightOf(RINGS[0], RINGS[1], 20, 6.9, 8.6, 2.2, 0.28), flightOf(RINGS[1], RINGS[2], 20, 6.4, 8.0, 3.25, 0.28), flightOf(RINGS[2], RINGS[3], 20, 6.0, 7.7, 4.35, 0.28)];
export const inSlot = (k, r, a) => { const s = SPIRAL[k]; return r > s.r0 && r < s.r1 && a > s.open && a < s.end; };          // the slot in floor k
export const stairAt = (k, r, a) => { const s = SPIRAL[k]; return r >= s.r0 && r <= s.r1 && a >= s.a0 && a < s.end ? s.base + s.rise * s.index(a) : null; }; // the height of the step there
