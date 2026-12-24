// world.js: what is the same for everybody, worked out from the time alone: the hour of the day, the weather and where the
// trams are in their timetable. Nobody has to send it. The server (server/worker.js) uses this file too.
//
// t is the time in seconds since 1970, the same on every computer (net.js corrects a clock that is off).

export const DAY = 1440;                                        // a day on campus: 24 minutes, one hour a minute
export const hourAt = t => (t / 60) % 24;                       // the sun is up for about 16 of them (env.js: early summer)

// the weather changes every five minutes
const SPELL = 300, dice = n => { let h = Math.imul(n ^ (n >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) / 4294967296; };
export const weatherAt = t => { const r = dice(Math.floor(t / SPELL)); return r < 0.52 ? 'clear' : r < 0.77 ? 'cloudy' : r < 0.9 ? 'rain' : 'mist'; };

// ---- the clock of a tram line. It runs along with the time, but stands still while somebody is on the track, so every tram
// on that line waits, for everybody. A state: from `at` on it runs from u, its speed going from r to `to` in d seconds.
export const HOLD = 12, GRACE = 15, START = 3;                  // a tram waits this long at most, then drives on, and takes no notice for a while
export const running = () => ({ at: 0, u: 0, r: 1, to: 1, d: 0 });
const ramp = (s, x) => (x < s.d ? s.u + s.r * x + (s.to - s.r) * x * x / (2 * s.d) : s.u + (s.r + s.to) / 2 * s.d + s.to * (x - s.d));
export function lineTime(s, t) {
  const x = Math.max(0, t - s.at); if (s.to || x < HOLD) return ramp(s, x);
  const y = x - HOLD; return ramp(s, HOLD) + (y < START ? y * y / (2 * START) : y - START / 2);
}
export function lineSpeed(s, t) {
  const x = Math.max(0, t - s.at); if (s.to || x < HOLD) return x < s.d ? s.r + (s.to - s.r) * x / s.d : s.to;
  return Math.min(1, (x - HOLD) / START);
}
export const held = (s, t) => !s.to && t - s.at < HOLD;
export const deaf = (s, t) => !s.to && t - s.at >= HOLD && t - s.at < HOLD + GRACE; // just waited for somebody: not again
export const brake = (s, t, d) => ({ at: t, u: lineTime(s, t), r: lineSpeed(s, t), to: 0, d });
export const release = (s, t) => ({ at: t, u: lineTime(s, t), r: lineSpeed(s, t), to: 1, d: START });

// ---- the clock the game runs on (not used by the server)
export const clock = {
  t: Date.now() / 1000, skew: 0,                                // skew: how far this computer's clock is behind the server's
  tick(dt) { const d = Date.now() / 1000 + clock.skew - clock.t - dt; clock.t += dt + (Math.abs(d) > 1.5 ? d : d * 0.2); }, // smooth, but never far from the real time
  skip(s) { clock.t += s; clock.skew += s; },                   // for tests
  toHour(h) { clock.skip((((h - hourAt(clock.t)) % 24 + 24) % 24) * 60); },
};
