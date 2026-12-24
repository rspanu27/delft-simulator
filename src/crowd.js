// crowd.js: who and what takes up room on campus, and how people get past each other.
//
// - Bodies: everyone who moves (you, other players, students). Round, solid, known to all.
// - Capsules: things that stand still (benches, parked bikes, lamp posts, shelters, nets, fences): a line with a
//   thickness, so a bike is as long as a bike and a net as wide as a net. `gone()` can switch one off.
// - Boxes: the tram carriages (moving), handed in by tram.js.
// pushOut() keeps a body out of all of them. steer() picks a walking velocity a moment ahead: it tries a fan of
// headings and speeds, asks for each how soon it would touch someone or something, and takes the best, so people slow
// down, swing wide or wait, the way you do on a busy path.
import { Grid, closest } from './geom.js';

export function createCrowd({ isFree, trackDist = () => 99 }) {
  const bodies = [], caps = new Grid(8), M = 1.2;
  let boxes = [];
  function solid(c) { // { ax, az, bx, bz, r, h, y?, gone? }
    caps.add(c, Math.min(c.ax, c.bx) - c.r - M, Math.min(c.az, c.bz) - c.r - M, Math.max(c.ax, c.bx) + c.r + M, Math.max(c.az, c.bz) + c.r + M);
    return c;
  }
  const post = (x, z, r, h = 3) => solid({ ax: x, az: z, bx: x, bz: z, r, h });
  // the capsule a circle of radius r touches at height y, or null
  function hit(x, z, r, y = 0, skip = null) {
    for (const c of caps.at(x, z)) {
      if (c.gone?.() || skip?.has(c) || y > (c.y || 0) + c.h - 0.1 || y + 1.7 < (c.y || 0)) continue;
      const q = closest(x, z, c.ax, c.az, c.bx, c.bz), m = r + c.r; if (q[2] < m * m) return c;
    }
    return null;
  }
  const touching = (x, z, r, y = 0) => { const out = new Set(); for (const c of caps.at(x, z)) { if (c.gone?.() || y > (c.y || 0) + c.h - 0.1) continue; const q = closest(x, z, c.ax, c.az, c.bx, c.bz); if (q[2] < (r + c.r) ** 2) out.add(c); } return out; };
  const inBox = (x, z, m, ahead = 0) => { for (const b of boxes) { const dx = x - b.x, dz = z - b.z, c = Math.cos(b.yaw), s = Math.sin(b.yaw), lx = dx * c - dz * s, lz = dx * s + dz * c; if (Math.abs(lx) < b.hw + m && lz < b.hl + m && lz > -b.hl - m - ahead * b.v) return b; } return null; };
  // may somebody stand here? (walls, water, things, the tram)
  const open = (x, z, r = 0.3) => isFree(x, z) && !hit(x, z, r) && !inBox(x, z, r);

  // move `pos` out of things and people. me: the body to leave out; skip: capsules to ignore (Set)
  function pushOut(pos, r, me = null, skip = null) {
    let touched = null;
    for (const c of caps.at(pos.x, pos.z)) {
      if (c.gone?.() || skip?.has(c) || pos.y > (c.y || 0) + c.h - 0.1 || pos.y + 1.7 < (c.y || 0)) continue;
      const q = closest(pos.x, pos.z, c.ax, c.az, c.bx, c.bz), m = r + c.r; if (q[2] >= m * m) continue;
      let d = Math.sqrt(q[2]), nx = (pos.x - q[0]) / d, nz = (pos.z - q[1]) / d;
      if (d < 1e-3) { const L = Math.hypot(c.bx - c.ax, c.bz - c.az) || 1; nx = -(c.bz - c.az) / L || 1; nz = (c.bx - c.ax) / L; d = 0; }
      pos.x = q[0] + nx * m; pos.z = q[1] + nz * m; touched = c;
    }
    for (const b of bodies) {
      if (b === me || !b.on || Math.abs(b.y - pos.y) > 1.5) continue;
      if (b.veh?.push > 0) { // a bus or car that has waited long enough drives on slowly and moves you to the side
        const c = Math.cos(b.veh.yaw), s = Math.sin(b.veh.yaw), dx = pos.x - b.x, dz = pos.z - b.z, lx = dx * c - dz * s, lz = dx * s + dz * c;
        if (Math.abs(lx) < b.r + r && lz < b.veh.hl + r && lz > -b.veh.hl - 1.8) { const q = (lx < 0 ? -1 : 1) * Math.min(0.09, b.r + r - Math.abs(lx) + 0.01); pos.x += q * c; pos.z -= q * s; touched = b; } continue;
      }
      for (const o of b.parts || ONE) {
        const bx = b.x + (o[0] || 0), bz = b.z + (o[1] || 0), dx = pos.x - bx, dz = pos.z - bz, m = r + b.r, d2 = dx * dx + dz * dz; if (d2 >= m * m) continue;
        const d = Math.sqrt(d2) || 1e-3; if (b.kind === 'peer' && me?.kind === 'player') { pos.x += dx / d * (m - d) * 0.05; pos.z += dz / d * (m - d) * 0.05; continue; } // another player only nudges you: nobody can block a door
        pos.x = bx + (d2 ? dx / d : 1) * m; pos.z = bz + (d2 ? dz / d : 0) * m; touched = b;
      }
    }
    const t = pos.y < 3.4 && inBox(pos.x, pos.z, r);
    if (t) { // out through the nearest side, the front included; a tram that drives pushes you off the track
      const dx = pos.x - t.x, dz = pos.z - t.z, c = Math.cos(t.yaw), s = Math.sin(t.yaw); let lx = dx * c - dz * s, lz = dx * s + dz * c;
      const ox = t.hw + r - Math.abs(lx), oz = t.hl + r - Math.abs(lz);
      if (ox <= oz || !t.end || t.v > 0.8) lx = (lx < 0 ? -1 : 1) * (t.hw + r); else lz = (lz < 0 ? -1 : 1) * (t.hl + r);
      pos.x = t.x + lx * c + lz * s; pos.z = t.z - lx * s + lz * c; touched = t;
    }
    return touched;
  }
  const ONE = [[0, 0]];

  // time until two discs touch, given their relative place and speed
  function touch(px, pz, vx, vz, R) {
    const c = px * px + pz * pz - R * R; if (c <= 0) return px * vx + pz * vz < 0 ? 9 : 0.02; // already touching: only parting is fine
    const a = vx * vx + vz * vz, b = px * vx + pz * vz; if (b <= 0 || a < 1e-6) return 9;
    const d = b * b - a * c; return d <= 0 ? 9 : (b - Math.sqrt(d)) / a;
  }
  const WALK = [0, 0.22, -0.22, 0.48, -0.48, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.5, -2.5], RIDE = [0, 0.12, -0.12, 0.28, -0.28, 0.5, -0.5, 0.8, -0.8];
  const near = [];
  // the best velocity for body `me` that wants to go (wx, wz). Writes me.tx, me.tz
  function steer(me, wx, wz, ride = false) {
    const want = Math.hypot(wx, wz), base = want > 0.01 ? Math.atan2(wx, wz) : Math.atan2(me.vx, me.vz), horizon = ride ? 2.6 : 2.4, reach = ride ? 13 : 6;
    near.length = 0;
    for (const b of bodies) { if (b === me || !b.on || Math.abs(b.y - me.y) > 1.5) continue; const dx = b.x - me.x, dz = b.z - me.z; if (dx * dx + dz * dz < reach * reach) near.push(b); }
    const onTrack = trackDist(me.x, me.z) < 2.1;
    let best = Infinity; me.tx = 0; me.tz = 0;
    const speeds = ride ? [1, 0.65, 0.3] : [1, 0.55], cost0 = (vx, vz) => { // people in the way, and the wish to keep going as we are
      let c = 0.9 * Math.hypot(vx - wx, vz - wz) / Math.max(0.6, want) + 0.28 * Math.hypot(vx - me.vx, vz - me.vz) / Math.max(0.6, want);
      for (const b of near) for (const o of b.parts || ONE) { const t = touch(b.x + o[0] - me.x, b.z + o[1] - me.z, vx - b.vx, vz - b.vz, me.r + b.r + 0.14); if (t < horizon) c += 1.5 * (1 / Math.max(0.12, t) - 1 / horizon); }
      return c;
    };
    if (want > 0.01) for (const a of ride ? RIDE : WALK) {
      const h = base + a, sx = Math.sin(h), sz = Math.cos(h), full = Math.max(want, 0.7);
      let wall = 9; // how long until this heading runs into something that stands still
      for (const t of [0.25, 0.6, 1.05, 1.6]) { const x = me.x + sx * full * t, z = me.z + sz * full * t; if (!isFree(x, z) || hit(x, z, me.r + 0.04, me.y) || inBox(x, z, me.r + 0.25, 1.2)) { wall = t; break; } }
      for (const k of speeds) {
        const vx = sx * want * k, vz = sz * want * k, tw = wall / k;
        const c = cost0(vx, vz) + (tw < 2.2 ? 1.7 * (1 / Math.max(0.15, tw) - 0.45) : 0) + (a > 0 ? 0.05 : 0) + (onTrack && k < 1 ? 0.5 : 0); // pass on the right when it is all the same
        if (c < best) { best = c; me.tx = vx; me.tz = vz; }
      }
    }
    // waiting is an option too, but never on the tram tracks
    if (cost0(0, 0) + 0.15 + (onTrack ? 3 : 0) < best) { me.tx = 0; me.tz = 0; }
    return best;
  }
  return { bodies, solid, post, hit, touching, open, inBox, pushOut, steer, trackDist, setBoxes(b) { boxes = b; }, get boxes() { return boxes; },
    body(o) { const b = { x: 0, z: 0, y: 0, r: 0.29, vx: 0, vz: 0, tx: 0, tz: 0, on: true, kind: 'npc', ...o }; bodies.push(b); return b; },
    drop(b) { const i = bodies.indexOf(b); if (i >= 0) bodies.splice(i, 1); } };
}
