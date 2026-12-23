// TU Delft Library (Mecanoo, 1997), Prometheusplein 1.
// From photos (Wikimedia Commons "TU Delft Library building"): a lawn that tilts up out of the ground into a sloping
// grass roof, edged by crisp white walls; the street side is a tall, leaning glass facade; a white cone pierces the
// roof, its lower part solid white, the top an open steel spire. People walk up the roof: so can the player.
// Footprint: OSM w60302729 (the slot in the outline is the entrance cut into the slope).
// Front (toward the Aula), from more photos (Wikimedia Commons "TU Delft Library building", 39 files): a broad flight
// of grey concrete steps spans most of the low front edge, people sitting on it; the dark glass entrance sits at the
// back of the cut, between white concrete wedge walls with steel railings; grass ramps rise on either side.
// Street side and air photos: beyond the leaning glass the roof goes on as a white slab with a row of round holes, a
// slim white column standing through each; the glass is drawn in long low panes; the paths on the lawn are rows of
// separate paving slabs; the cone is pale cast concrete, its spire twelve bare steel bars.
// Where the cone stands, how wide it is, the ring of glass round it and the glass along the two long sides follow the
// architects' roof plan. The doors are open: the inside is libraryhall.js.
import * as THREE from 'three';
import { tris, NOGRID, std, merge, ccw, gridMaterial, cap, stick, clearGlass } from './kit.js';
import { buildHall, frameOf } from './libraryhall.js';
import { CONE, F, TILE, HMAX } from './librarysize.js';
import { inside } from '../geom.js';
import { U, LIGHT, FOG } from '../look.js';

// the lawn on the roof: mottled like the campus lawns, with mowing stripes running up the slope
function lawnMaterial(cone) { // cone: x, z, r: no grass inside the ring of glass
  return new THREE.ShaderMaterial({
    uniforms: { ...U, uGrass: { value: new THREE.Color('#5f8f3c') }, uCone: { value: new THREE.Vector3(...cone) } },
    vertexShader: /* glsl */`
      varying vec3 vWorld, vN;
      void main() { vec4 wp = modelMatrix * vec4(position, 1.0); vWorld = wp.xyz; vN = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * wp; }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uGrass, uCone; varying vec3 vWorld, vN;
      void main() {
        if (length(vWorld.xz - uCone.xy) < uCone.z) discard;
        float d = length(vWorld - cameraPosition);
        float big = texture2D(uNoise, vWorld.xz * 0.02).g, mid = texture2D(uNoise, vWorld.xz * 0.18).b, fine = texture2D(uNoise, vWorld.xz * 2.6).r;
        vec3 c = uGrass * (0.86 + 0.28 * big) * (0.93 + 0.14 * mid);
        c = mix(c, c * vec3(1.12, 1.06, 0.8), smoothstep(0.6, 0.85, big) * 0.5);       // drier patches
        c *= 1.0 + 0.06 * sign(sin(vWorld.x * 0.42 + vWorld.z * 0.18));                 // mowing stripes
        c *= 1.0 - 0.18 * (fine - 0.5) * (1.0 - smoothstep(6.0, 30.0, d));
        vec3 n = normalize(vN);
        gl_FragColor = vec4(fog(lightAt(c, n, vWorld), vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
  });
}

const WHITE = '#ecebe6', GRASS = '#7aab4e', GLASS = '#4b6577';

export default function library({ building, solidMat }) {
  const y0 = building.base, ring = ccw(building.rings[0].map(p => [...p]));
  // slope: rises toward the street-side (east) edge, the longest edge facing +x
  let east = 0, best = -Infinity;
  for (let i = 0; i < ring.length; i++) {
    const a = ring[i], b = ring[(i + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
    const nx = (b[1] - a[1]) / L; // outward normal x
    if (L * nx > best) { best = L * nx; east = i; }
  }
  const a = ring[east], b = ring[(east + 1) % ring.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const n = [(b[1] - a[1]) / L, -(b[0] - a[0]) / L];
  const sOf = p => p[0] * n[0] + p[1] * n[1];
  const s1 = sOf(a), s0 = Math.min(...ring.map(sOf));
  const h = (x, z) => y0 + HMAX * Math.max(0, Math.min(1, (sOf([x, z]) - s0) / (s1 - s0)));

  const S = [], G = [], columns = [], clear = [], far = []; let overhang = null; // clear: glass you can look through, far: what stands in for it from a distance
  // the grass roof: the footprint triangulated, lifted onto the slope (finely enough to follow the slight curve)
  // split every triangle along its longest edge until no edge is longer than 2 m (the outline stays exact), then lift
  // each vertex onto the profile, so the kink between the steep front and the long lawn is followed
  const flatRoof = cap([ring], 0, GRASS).toNonIndexed(), fp = flatRoof.attributes.position, outT = [];
  const split = (A, B, C, depth) => {
    const e = [[A, B, C], [B, C, A], [C, A, B]].map(([u, v, w]) => [Math.hypot(u[0] - v[0], u[2] - v[2]), u, v, w]).sort((a, b) => b[0] - a[0])[0];
    if (e[0] <= 2 || depth > 14) { outT.push(A, B, C); return; }
    const [, u, v, w] = e, m = [(u[0] + v[0]) / 2, 0, (u[2] + v[2]) / 2];
    split(u, m, w, depth + 1); split(m, v, w, depth + 1);
  };
  for (let i = 0; i < fp.count; i += 3) split([fp.getX(i), 0, fp.getZ(i)], [fp.getX(i + 1), 0, fp.getZ(i + 1)], [fp.getX(i + 2), 0, fp.getZ(i + 2)], 0);
  const roof = new THREE.BufferGeometry();
  roof.setAttribute('position', new THREE.Float32BufferAttribute(outT.flatMap(v => [v[0], h(v[0], v[2]) + 0.02, v[2]]), 3));
  roof.computeVertexNormals();
  if (roof.attributes.normal.getY(0) < 0) { const q = roof.attributes.position; for (let i = 0; i < q.count; i += 3) { const x = q.getX(i + 1), y = q.getY(i + 1), z = q.getZ(i + 1); q.setXYZ(i + 1, q.getX(i + 2), q.getY(i + 2), q.getZ(i + 2)); q.setXYZ(i + 2, x, y, z); } roof.computeVertexNormals(); }
  const lawn = [roof];
  // light paths running up the roof
  const strip = (from, to, w, hex) => {
    const dx = to[0] - from[0], dz = to[1] - from[1], l = Math.hypot(dx, dz), ox = -dz / l * w / 2, oz = dx / l * w / 2, P = [], N = [], UV = [];
    const steps = Math.max(12, Math.ceil(l / 1.05));
    for (let k = 0; k < steps; k++) {
      const t0 = k / steps, t1 = (k + 0.62) / steps; // a slab, then a gap of grass
      const q = [[from[0] + dx * t0 - ox, from[1] + dz * t0 - oz], [from[0] + dx * t0 + ox, from[1] + dz * t0 + oz], [from[0] + dx * t1 + ox, from[1] + dz * t1 + oz], [from[0] + dx * t1 - ox, from[1] + dz * t1 - oz]];
      const qc = [(q[0][0] + q[2][0]) / 2, (q[0][1] + q[2][1]) / 2];
      if (!q.every(([x, z]) => inside([ring], x, z)) || !inside([ring], ...qc) || Math.hypot(qc[0] - coneX, qc[1] - coneZ) < CONE.ring + 1.2) continue; // only on the roof, never past its edge
      for (const j of [0, 1, 2, 0, 2, 3]) { const [x, z] = q[j]; P.push(x, h(x, z) + 0.06, z); N.push(0, 1, 0); UV.push(NOGRID, NOGRID); }
    }
    return tris(P, N, UV, hex);
  };
  let cx = 0, cz = 0; for (const q of ring) { cx += q[0]; cz += q[1]; } cx /= ring.length; cz /= ring.length;
  const frame = frameOf(a, b), [coneX, coneZ] = frame.at(CONE.u, CONE.v);
  const lowTip = ring.reduce((m, q) => (sOf(q) < sOf(m) ? q : m), ring[0]);
  S.push(strip(lowTip, [coneX, coneZ], 1.9, '#c9c6b8'));
  { const m = [(a[0] + b[0]) / 2 - n[0] * 7, (a[1] + b[1]) / 2 - n[1] * 7], e = 46; S.push(strip([m[0] - n[1] * e, m[1] + n[0] * e], [m[0] + n[1] * e, m[1] - n[0] * e], 1.5, '#c9c6b8')); } // along the high edge
  S.push(strip([cx - n[0] * 10 + n[1] * 25, cz - n[1] * 10 - n[0] * 25], [coneX - n[1] * 6, coneZ + n[0] * 6], 1.6, '#c9c6b8'));

  // the wall with the doors: the innermost corner of the cut and the one before it
  const cutCorner = ring.reduce((m, q) => { const u = frame.uv(...q)[0]; return u > 55 && u < 65 && frame.uv(...q)[1] > 30 && frame.uv(...q)[1] < 50 ? q : m; }, ring[0]), ci = ring.indexOf(cutCorner), doorEnds = Math.hypot(ring[(ci + 1) % ring.length][0] - cutCorner[0], ring[(ci + 1) % ring.length][1] - cutCorner[1]) > 6 ? [cutCorner, ring[(ci + 1) % ring.length]] : [ring[(ci - 1 + ring.length) % ring.length], cutCorner];
  // walls: white wedges rising with the slope, a white parapet; the east side is the leaning glass facade
  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % ring.length], ha = h(...p0), hb = h(...p1);
    if (ha - y0 < 0.05 && hb - y0 < 0.05) continue;
    const ln = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), nx = (p1[1] - p0[1]) / ln, nz = -(p1[0] - p0[0]) / ln;
    if (i === east) { // glass, leaning out 2.5 m at the top
      const lean = 2.5, P = [], N = [], UV = [];
      const q = [[p0[0], y0, p0[1], 0, 0], [p1[0], y0, p1[1], ln, 0], [p1[0] + nx * lean, hb, p1[1] + nz * lean, ln, hb - y0], [p0[0] + nx * lean, ha, p0[1] + nz * lean, 0, ha - y0]];
      const nn = new THREE.Vector3(nx * (ha - y0), lean, nz * (ha - y0)).normalize().multiplyScalar(-1).setY(0.2).normalize();
      for (const j of [0, 1, 2, 0, 2, 3]) { P.push(q[j][0], q[j][1], q[j][2]); N.push(nx, -0.15, nz); UV.push(q[j][3], q[j][4]); }
      G.push(tris(P, N, UV, '#dfe2e4'));
      // the roof edge overhangs to meet the leaning glass
      const P2 = [], N2 = [], U2 = [];
      const r = [[p0[0], ha + 0.02, p0[1]], [p1[0], hb + 0.02, p1[1]], [p1[0] + nx * lean, hb + 0.02, p1[1] + nz * lean], [p0[0] + nx * lean, ha + 0.02, p0[1] + nz * lean]];
      for (const j of [0, 2, 1, 0, 3, 2]) { P2.push(...r[j]); N2.push(0, 1, 0); U2.push(NOGRID, NOGRID); }
      S.push(tris(P2, N2, U2, GRASS));
      const r2 = r.map(v => [v[0], v[1] - 0.6, v[2]]);
      const P3 = [], N3 = [], U3 = [];
      for (const j of [0, 1, 2, 0, 2, 3]) { const v = [r2[3], r2[2], r[2], r[3]][j]; P3.push(...v); N3.push(nx, 0, nz); U3.push(NOGRID, NOGRID); }
      S.push(tris(P3, N3, U3, WHITE));
      // the white slab beyond the glass: round holes, a column through each, standing on the ground outside
      { const OUT = 4.2, T = 0.55, n = Math.floor((ln - 6) / 7.2), o = (ln - n * 7.2) / 2, sh = new THREE.Shape([[-1.2, 0], [ln + 1.2, 0], [ln + 1.2, OUT], [-1.2, OUT]].map(q => new THREE.Vector2(...q)));
        for (let k = 0; k <= n; k++) sh.holes.push(new THREE.Path().absarc(o + k * 7.2, OUT * 0.52, 0.95, 0, Math.PI * 2));
        const g = new THREE.ExtrudeGeometry(sh, { depth: T, bevelEnabled: false, curveSegments: 14 }), ux = (p1[0] - p0[0]) / ln, uz = (p1[1] - p0[1]) / ln, bx = p0[0] + nx * lean, bz = p0[1] + nz * lean, yB = Math.min(ha, hb) - 0.6;
        const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(ux, 0, uz), new THREE.Vector3(nx, 0, nz), new THREE.Vector3(0, (ux * nz - uz * nx) > 0 ? -1 : 1, 0)); const up = (ux * nz - uz * nx) > 0;
        g.applyMatrix4(m.setPosition(bx, up ? yB + T : yB, bz)); S.push(std(g, WHITE));
        for (let k = 0; k <= n; k++) { const s = o + k * 7.2, x = bx + ux * s + nx * OUT * 0.52, z = bz + uz * s + nz * OUT * 0.52; columns.push([x + nx * 0.5, z + nz * 0.5]); overhang = [p0, p1, [p1[0] + nx * 8.5, p1[1] + nz * 8.5], [p0[0] + nx * 8.5, p0[1] + nz * 8.5]]; { const H = yB + T + 0.1 - y0; S.push(std(new THREE.CylinderGeometry(0.13, 0.15, H, 12).translate(0, H / 2, 0).applyMatrix4(new THREE.Matrix4().makeShear(0, 0, -nx * 0.5 / H, -nz * 0.5 / H, 0, 0)).translate(x + nx * 0.5, y0, z + nz * 0.5), '#efeeea')); } } }
      // the glass leans out past the ends of the white side walls: close the triangle at each end with white wall,
      // seen from both sides
      for (const [pc, hc] of [[p0, ha], [p1, hb]]) {
        const tri = [[pc[0], y0, pc[1]], [pc[0], hc + 0.55, pc[1]], [pc[0] + nx * lean, hc + 0.02, pc[1] + nz * lean], [pc[0] + nx * lean, hc - 0.6, pc[1] + nz * lean]];
        const ex = p1[0] - p0[0], ez = p1[1] - p0[1], el = Math.hypot(ex, ez), side = pc === p0 ? -1 : 1;
        for (const sgn of [side, -side]) {
          const P4 = [], N4 = [], U4 = [];
          for (const j of [0, 1, 2, 0, 2, 3]) { P4.push(...tri[j]); N4.push(sgn * ex / el, 0, sgn * ez / el); U4.push(NOGRID, NOGRID); }
          S.push(tris(P4, N4, U4, WHITE));
        }
      }
      continue;
    }
    const P = [], N = [], UV = [], par = 0.55;
    const q = [[p0[0], y0 - 0.2, p0[1]], [p1[0], y0 - 0.2, p1[1]], [p1[0], hb + par, p1[1]], [p0[0], ha + par, p0[1]]];
    // f0..f1 along the wall, from height ya to yb; a height is a number, or null: along the slope, `down` metres under it
    const pt = f => [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f], piece = (f0, f1, ya, yb, down, out) => { const A = pt(f0), B = pt(f1), y = (Y, f) => (Y === null ? ha + (hb - ha) * f - down : Y), r = [[A[0], y(ya, f0), A[1]], [B[0], y(ya, f1), B[1]], [B[0], y(yb, f1), B[1]], [A[0], y(yb, f0), A[1]]];
      if (out) { const g = [[], [], []]; for (const j of [0, 1, 2, 0, 2, 3]) { g[0].push(...r[j]); g[1].push(nx, 0, nz); g[2].push((j === 1 || j === 2 ? f1 : f0) * ln, r[j][1] - y0 - F); } out.push(tris(...g, '#dfe2e4')); return; }
      for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...r[j]); N.push(nx, 0, nz); UV.push(NOGRID, NOGRID); } };
    const long = [a, b].some(e => e === p0 || e === p1), door = p1 === doorEnds[1] && p0 === doorEnds[0]; // the two long sides of the building; the wall with the doors
    if (door) { piece(0, 1, y0 + F + 3.1, null, -par); piece(0, 1, y0 - 0.2, y0 + F - 0.02, 0); piece(0, 1, y0 + F, y0 + F + 3.05, 0, far); }
    else if (long) { // glass from the floor of the hall up to the edge of the lawn, as far down the slope as a room fits under it
      const uA = frame.uv(...p0)[0], uB = frame.uv(...p1)[0], fOf = u => Math.max(0, Math.min(1, (u - uA) / (uB - uA))), cut = [fOf(0.6), fOf(Math.min(88, Math.max(uA, uB) - 0.4))].sort((x, y) => x - y), see = (uA + uB > 90 ? [13.4, 41.9] : [55.1, 63.1]).map(fOf).sort((x, y) => x - y);
      piece(0, 1, y0 - 0.2, y0 + F - 0.15, 0);  // below it a plinth, above it a white band
      { const A = pt(0), B = pt(1), r = [[A[0], ha - TILE, A[1]], [B[0], hb - TILE, B[1]], q[2], q[3]]; for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...r[j]); N.push(nx, 0, nz); UV.push(NOGRID, NOGRID); } }
      for (const [f0, f1] of [[0, cut[0]], [cut[1], 1]]) if (f1 - f0 > 1e-4) piece(f0, f1, y0 + F - 0.15, null, TILE);
      for (const [f0, f1, out] of [[cut[0], see[0], G], [see[0], see[1], clear], [see[1], cut[1], G]]) if (f1 - f0 > 1e-4) piece(f0, f1, y0 + F - 0.15, null, TILE, out); piece(see[0], see[1], y0 + F - 0.15, null, TILE, far);
      const steps = Math.round((cut[1] - cut[0]) * ln / 2.7); for (let k = 0; k <= steps; k++) { const f = cut[0] + (cut[1] - cut[0]) * k / steps, [x, z] = pt(f), t = ha + (hb - ha) * f - TILE; S.push(stick([x + nx * 0.04, y0 + F - 0.2, z + nz * 0.04], [x + nx * 0.04, t + 0.02, z + nz * 0.04], 0.07, 0.16, '#aeb6ba', [nx, 0, nz])); }
      for (const y of [3.0, 5.9, 8.8, 11.7]) { const f = [cut[0], cut[1]].map(f => [f, ha + (hb - ha) * f - TILE - y0 - F]), hit = (y - f[0][1]) / (f[1][1] - f[0][1]), e = [f[0][1] > y ? cut[0] : cut[0] + (cut[1] - cut[0]) * hit, f[1][1] > y ? cut[1] : cut[0] + (cut[1] - cut[0]) * hit]; if (f[0][1] < y && f[1][1] < y) continue; const A = pt(e[0]), B = pt(e[1]); S.push(stick([A[0] + nx * 0.05, y0 + F + y, A[1] + nz * 0.05], [B[0] + nx * 0.05, y0 + F + y, B[1] + nz * 0.05], 0.12, 0.09, '#aeb6ba', [nx, 0, nz])); }
    } else piece(0, 1, y0 - 0.2, null, -par);
    // parapet inner face and top
    const iq = [[p0[0] - nx * 0.3, ha, p0[1] - nz * 0.3], [p1[0] - nx * 0.3, hb, p1[1] - nz * 0.3], [p1[0] - nx * 0.3, hb + par, p1[1] - nz * 0.3], [p0[0] - nx * 0.3, ha + par, p0[1] - nz * 0.3]];
    for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...iq[j]); N.push(-nx, 0, -nz); UV.push(NOGRID, NOGRID); }
    const tq = [q[3], q[2], iq[2], iq[3]];
    for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...tq[j]); N.push(0, 1, 0); UV.push(NOGRID, NOGRID); }
    S.push(tris(P, N, UV, WHITE));
  }

  // the steps (photo "TU-Delft-Bibl-2" and the views from the Aula): the V-shaped cut in the outline is the entrance
  // court. A walkway runs at ground level up its middle to the glass doors at the apex; on its north side a broad
  // flight of grey steps climbs toward the building up to the lawn; the south side is the plain white wall.
  const tx = -n[1], tz = n[0], tOf = q => q[0] * tx + q[1] * tz, at = (sv, tv) => [n[0] * sv + tx * tv, n[1] * sv + tz * tv];
  const hull = (() => { // convex hull of the outline (monotone chain), to tell the cut from the open ground
    const P = [...ring].sort((p, q) => p[0] - q[0] || p[1] - q[1]), cr = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);
    const lo = [], hi = [];
    for (const q of P) { while (lo.length > 1 && cr(lo[lo.length - 2], lo[lo.length - 1], q) <= 0) lo.pop(); lo.push(q); }
    for (const q of [...P].reverse()) { while (hi.length > 1 && cr(hi[hi.length - 2], hi[hi.length - 1], q) <= 0) hi.pop(); hi.push(q); }
    return [...lo.slice(0, -1), ...hi.slice(0, -1)];
  })();
  const cut = new Map(); let inner = null, cutFront = s0; // the cell of the cut deepest into the building: the doors
  const tMin = Math.floor(Math.min(...ring.map(tOf))), tMax = Math.ceil(Math.max(...ring.map(tOf)));
  for (let sv = Math.floor(s0); sv < s1; sv += 1) for (let tv = tMin; tv < tMax; tv += 1) {
    const [x, z] = at(sv + 0.5, tv + 0.5);
    if (inside([ring], x, z) || !inside([hull], x, z)) continue;
    cut.set(`${sv},${tv}`, { sv, tv, x, z });
  }
  { // the outline has more than one notch: keep the one nearest the front (connected cells), the entrance cut
    const seen = new Set(), comps = [];
    for (const k0 of cut.keys()) {
      if (seen.has(k0)) continue;
      const comp = [], stack = [k0];
      while (stack.length) {
        const k = stack.pop(); if (seen.has(k) || !cut.has(k)) continue; seen.add(k); comp.push(k);
        const c = cut.get(k); for (const [ds, dt] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) stack.push(`${c.sv + ds},${c.tv + dt}`);
      }
      if (comp.length > 30) comps.push({ comp, front: Math.min(...comp.map(k => cut.get(k).sv)) });
    }
    comps.sort((a, b) => a.front - b.front);
    cutFront = comps[0]?.front ?? s0;
    const keep = new Set(comps[0]?.comp || []);
    for (const k of [...cut.keys()]) if (!keep.has(k)) cut.delete(k);
    for (const c of cut.values()) if (!inner || c.sv > inner.sv) inner = { sv: c.sv, tv: c.tv };
  }
  // The front steps (user's photo from the square): eight broad, low steps across the whole width of the cut, up to a
  // landing that runs on to the glass doors in its inner corner. The cut runs at an angle to the roof slope, so the
  // steps follow the cut's own axis: from the middle of its mouth (the hull edge bridging the two prongs) to the corner.
  let stepH = () => null, stepInfo = null, doorA = null;
  if (inner && cut.size > 30) {
    const NS = 8, RISE = 0.17, TREAD = 0.42;
    const cutAt = (x, z) => !inside([ring], x, z) && inside([hull], x, z);
    // the inner corner (the doors): the outline vertex nearest the deepest cell of the cut
    const [ix, iz] = at(inner.sv + 0.5, inner.tv + 0.5);
    const A = ring.reduce((m, q) => (Math.hypot(q[0] - ix, q[1] - iz) < Math.hypot(m[0] - ix, m[1] - iz) ? q : m), ring[0]);
    doorA = A;
    // the mouth: the hull edge whose midpoint lies in the cut's direction from the corner and which is not an outline edge
    let mouth = null;
    for (let i = 0; i < hull.length; i++) {
      const p = hull[i], q = hull[(i + 1) % hull.length], j = ring.indexOf(p);
      if (j >= 0 && ring[(j + 1) % ring.length] === q) continue;              // an outline edge: not the mouth
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]), m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const dA = Math.hypot(m[0] - A[0], m[1] - A[1]);
      // it must border the entrance cut: a point just inside it belongs to the cut kept above
      const hx = hull.reduce((t, v) => t + v[0], 0) / hull.length, hz = hull.reduce((t, v) => t + v[1], 0) / hull.length, hl = Math.hypot(hx - m[0], hz - m[1]);
      const ins = [m[0] + (hx - m[0]) / hl * 1.5, m[1] + (hz - m[1]) / hl * 1.5];
      if (!cut.has(`${Math.floor(sOf(ins))},${Math.floor(tOf(ins))}`)) continue;
      if (L > 4 && (!mouth || dA < mouth.dA)) mouth = { p, q, m, dA };
    }
    if (mouth) {
      const ux = (A[0] - mouth.m[0]) / mouth.dA, uz = (A[1] - mouth.m[1]) / mouth.dA, vx = -uz, vz = ux; // u: toward the doors
      const dOf = (x, z) => (A[0] - x) * ux + (A[1] - z) * uz;                 // distance before the corner
      const dShort = Math.min(dOf(...mouth.p), dOf(...mouth.q));              // the shorter prong's tip
      const extent = d => { // the cut's width across the axis at this distance from the corner, wall to wall
        const cx = A[0] - ux * d, cz = A[1] - uz * d;
        const dd = Math.min(d, dShort - 0.3), ox = A[0] - ux * dd, oz = A[1] - uz * dd; // past the short tip keep the mouth's width
        let lo = 0, hi = 0;
        while (lo > -60 && cutAt(ox + vx * (lo - 0.25), oz + vz * (lo - 0.25))) lo -= 0.25;
        while (hi < 60 && cutAt(ox + vx * (hi + 0.25), oz + vz * (hi + 0.25))) hi += 0.25;
        const shift = (cx - ox) * vx + (cz - oz) * vz;
        return hi - lo > 0.25 ? [lo + shift - 0.4, hi + shift + 0.4] : null;   // a little into the walls: no gaps
      };
      const dFront = dShort + 1.6, dLand = dFront - NS * TREAD, yaw = Math.atan2(ux, uz);
      const slab = (d0, d1, y, hex) => {
        const e = extent((d0 + d1) / 2); if (!e) return;
        const md = (d0 + d1) / 2, mw = (e[0] + e[1]) / 2, x = A[0] - ux * md + vx * mw, z = A[1] - uz * md + vz * mw;
        S.push(std(new THREE.BoxGeometry(e[1] - e[0], y + 0.1, Math.abs(d1 - d0) + 0.01).translate(0, y / 2 - 0.05, 0).rotateY(yaw).translate(x, y0, z), hex));
      };
      for (let k = 0; k < NS; k++) {
        const d0 = dFront - k * TREAD, y = (k + 1) * RISE;
        slab(d0, d0 - TREAD, y, k % 2 ? '#7f7a72' : '#8b867d');
        const e = extent(d0 - 0.03);
        if (e) { const mw = (e[0] + e[1]) / 2, x = A[0] - ux * (d0 - 0.03) + vx * mw, z = A[1] - uz * (d0 - 0.03) + vz * mw; S.push(std(new THREE.BoxGeometry(e[1] - e[0] - 0.8, 0.02, 0.06).rotateY(yaw).translate(x, y0 + y + 0.005, z), '#c9c6bf')); }
      }
      for (let d = dLand; d > -0.5; d -= 0.5) slab(d, d - 0.5, NS * RISE, '#9a9790'); // the landing, right into the corner
      const top = NS * RISE;
      // the walkable surface matches what is drawn, right up to the walls (inside the outline the roof takes over, so
      // a wall stays a wall) and into the corner by the doors: no slot or pit to drop into
      stepH = (x, z) => {
        const d = dOf(x, z); if (d > dFront || d < -1 || inside([ring], x, z)) return null;
        if (d <= dLand) return cutAt(x, z) || Math.hypot(x - A[0], z - A[1]) < 1.6 ? y0 + top : null; // the whole landing, wall to wall, and the corner itself (never further: d alone is an endless strip)
        const e = extent(d); if (!e) return null;
        const w = (x - (A[0] - ux * d)) * vx + (z - (A[1] - uz * d)) * vz; if (w < e[0] || w > e[1]) return null;
        return y0 + Math.min(NS, Math.floor((dFront - d) / TREAD) + 1) * RISE;
      };
      const mid = d => { const e = extent(d); const w = e ? (e[0] + e[1]) / 2 : 0; return [A[0] - ux * d + vx * w, A[1] - uz * d + vz * w]; };
      stepInfo = { steps: NS, height: top, from: mid(dFront + 3), to: mid(Math.max(1, dLand - 2)) };
    }
  }
  // the entrance: the edges at the back of the cut (facing the front, well inside the slope) are dark glass with doors
  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % ring.length], ln = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const nx = (p1[1] - p0[1]) / ln, nz = -(p1[0] - p0[0]) / ln;
    const mxe = (p0[0] + p1[0]) / 2, mze = (p0[1] + p1[1]) / 2;
    if (!doorA || p0 === doorEnds[0] || Math.hypot(mxe - doorA[0], mze - doorA[1]) > ln / 2 + 1 || ln < 2) continue; // the walls meeting at the cut's inner corner
    // only the 8 m of each wall nearest the corner is the glass entrance; the rest stays white wall
    const atA0 = Math.hypot(p0[0] - doorA[0], p0[1] - doorA[1]) < 0.01, L8 = Math.min(8, ln), f = L8 / ln;
    const g0 = atA0 ? p0 : [p1[0] + (p0[0] - p1[0]) * f, p1[1] + (p0[1] - p1[1]) * f], g1 = atA0 ? [p0[0] + (p1[0] - p0[0]) * f, p0[1] + (p1[1] - p0[1]) * f] : p1;
    const hh = Math.min(3.4, Math.min(h(...g0), h(...g1)) - y0);
    const P = [], N = [], UV = [];
    const q = [[g0[0], y0, g0[1], 0, 0], [g1[0], y0, g1[1], L8, 0], [g1[0], y0 + hh, g1[1], L8, hh], [g0[0], y0 + hh, g0[1], 0, hh]];
    for (const j of [0, 1, 2, 0, 2, 3]) { P.push(q[j][0] + nx * 0.05, q[j][1], q[j][2] + nz * 0.05); N.push(nx, 0, nz); UV.push(q[j][3], q[j][4]); }
    G.push(tris(P, N, UV, '#dfe2e4'));
  }
  // steel railings along the top of the white walls and the glass edge
  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % ring.length], ha = h(...p0), hb = h(...p1);
    if (Math.max(ha, hb) - y0 < 1.2) continue;
    const ln = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]), nx = (p1[1] - p0[1]) / ln, nz = -(p1[0] - p0[0]) / ln, off = i === east ? 2.3 : -0.15;
    const A = new THREE.Vector3(p0[0] + nx * off, ha + 1.05 + (i === east ? 0 : 0.55), p0[1] + nz * off), B = new THREE.Vector3(p1[0] + nx * off, hb + 1.05 + (i === east ? 0 : 0.55), p1[1] + nz * off);
    const rail = new THREE.CylinderGeometry(0.035, 0.035, A.distanceTo(B), 5);
    rail.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    S.push(std(rail.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), '#8e9497'));
    for (let t = 0; t <= ln; t += 2) { const f = t / ln, y = ha + (hb - ha) * f + (i === east ? 0 : 0.55); S.push(std(new THREE.BoxGeometry(0.04, 1.05, 0.04).translate(p0[0] + (p1[0] - p0[0]) * f + nx * off, y + 0.52, p0[1] + (p1[1] - p0[1]) * f + nz * off), '#8e9497')); }
  }

  // the hall inside, and the cone: a white frustum that hangs in the hall and goes up through the roof, then an open steel spire
  const uvI = frame.uv(...doorEnds[0]), uvJ = frame.uv(...doorEnds[1]), hall = buildHall({ frame, y0, I: uvI[1] < uvJ[1] ? doorEnds[0] : doorEnds[1], J: uvI[1] < uvJ[1] ? doorEnds[1] : doorEnds[0], coarse: matchMedia('(pointer: coarse)').matches });
  const cy = h(coneX, coneZ), topY = y0 + CONE.top, R1 = CONE.r(CONE.top), apex = topY + R1 / 0.34; // the bars go on along the slope of the cone
  S.push(hall.outerShell);
  for (let k = 0; k < 24; k++) { const g = (k + 0.5) / 24 * Math.PI * 2, at = y => [coneX + Math.cos(g) * (CONE.r(y - y0) + 0.01), y, coneZ + Math.sin(g) * (CONE.r(y - y0) + 0.01)], low = h(coneX + Math.cos(g) * 11, coneZ + Math.sin(g) * 11) - 0.3; S.push(stick(at(low), at(topY), 0.05, 0.04, '#c3c2bb', [-Math.sin(g), 0, Math.cos(g)])); } // the joints of the casting
  S.push(std(new THREE.TorusGeometry(R1 + 0.02, 0.12, 5, 64).rotateX(Math.PI / 2).translate(coneX, topY, coneZ), '#c9c8c2'));
  S.push(std(new THREE.CylinderGeometry(R1, R1, 0.3, 48).translate(coneX, topY - 0.15, coneZ), '#5f6b73'));
  const spireN = 12, coneSolids = [];
  for (let k = 0; k < spireN; k++) {
    const ang = k / spireN * Math.PI * 2, x0 = coneX + Math.cos(ang) * R1, z0 = coneZ + Math.sin(ang) * R1;
    const A = new THREE.Vector3(x0, topY, z0), B = new THREE.Vector3(coneX, apex, coneZ), len = A.distanceTo(B);
    const g = new THREE.CylinderGeometry(0.09, 0.15, len, 6);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), B.clone().sub(A).normalize()));
    S.push(std(g.translate((A.x + B.x) / 2, (A.y + B.y) / 2, (A.z + B.z) / 2), '#a9b0b4'));
  }
  S.push(std(new THREE.TorusGeometry(R1 * 0.52, 0.05, 4, 32).rotateX(Math.PI / 2).translate(coneX, topY + (apex - topY) * 0.48, coneZ), '#a9b0b4')); // one ring ties the bars
  // the ring of glass between the cone and the lawn, a low kerb round it and a railing; the cone itself stops you from the roof up
  { const skin = g => { let r = 11; for (let q = 0; q < 4; q++) r = CONE.r(h(coneX + Math.cos(g) * r, coneZ + Math.sin(g) * r) - y0) - 0.03; return r; }; // where the glass meets the cone: nothing may come through to the inside
    const P = [], N = [], UV = [], nR = 48, at = (r, g, up) => { const x = coneX + Math.cos(g) * r, z = coneZ + Math.sin(g) * r; return [x, h(x, z) + up, z]; };
    for (let k = 0; k < nR; k++) {
      const g0 = k / nR * Math.PI * 2, g1 = (k + 1) / nR * Math.PI * 2, gm = (g0 + g1) / 2, side = [Math.cos(gm), 0, Math.sin(gm)], q = [at(skin(g0), g0, 0.03), at(CONE.ring, g0, 0.03), at(CONE.ring, g1, 0.03), at(skin(g1), g1, 0.03)];
      for (const j of [0, 1, 2, 0, 2, 3]) { P.push(...q[j]); N.push(0, 1, 0); UV.push(NOGRID, NOGRID); }
      S.push(stick(at(CONE.ring + 0.1, g0, 0.1), at(CONE.ring + 0.1, g1, 0.1), 0.24, 0.36, '#e4e3dd', side), stick(at(skin(g0), g0, 0.05), at(CONE.ring, g0, 0.05), 0.05, 0.06, '#dfe3e4', [0, 1, 0]));
      S.push(stick(at(CONE.ring + 0.1, g0, 1.05), at(CONE.ring + 0.1, g1, 1.05), 0.05, 0.05, '#8e9497', side), stick(at(CONE.ring + 0.1, g0, 0.62), at(CONE.ring + 0.1, g1, 0.62), 0.025, 0.025, '#8e9497', side), stick(at(CONE.ring + 0.1, g0, 0), at(CONE.ring + 0.1, g0, 1.05), 0.04, 0.04, '#8e9497', side));
      const block = (r0, r1, low, high, id) => { const c = [at(r0, g0, 0), at(r1, g0, 0), at(r1, g1, 0), at(r0, g1, 0)], hs = c.map(v => v[1]); coneSolids.push({ id: `library-${id}-${k}`, rings: [ccw(c.map(v => [v[0], v[2]]))], base: Math.min(...hs) - low, minY: Math.min(...hs) - low, mh: 99, top: high ?? Math.max(...hs) + 1.05, h: (high ?? Math.max(...hs) + 1.05) - Math.min(...hs) + low }); };
      const rk = CONE.r(h(coneX + Math.cos(gm) * 11, coneZ + Math.sin(gm) * 11) - y0); block(rk - 0.3, rk + 0.03, 0.25, topY, 'cone'); block(CONE.ring, CONE.ring + 0.2, 0.25, null, 'ring');
    }
    S.push(tris(P, N, UV, '#8fa5b0', 0.35)); }

  const glassMat = gridMaterial({ cell: [2.7, 1.1], glass: [0.975, 0.93], frameHex: '#cfd6d8', glassHex: '#6d8790', lit: 0.65, side: THREE.DoubleSide, room: [5.4, 3.3] });
  const group = new THREE.Group();
  const farGlass = new THREE.Mesh(merge(far), glassMat), nearGlass = clearGlass(null, 0, 0, { list: clear }), mid = [cx, cz]; farGlass.visible = false;
  group.add(new THREE.Mesh(merge(S), solidMat), new THREE.Mesh(merge(G), glassMat), new THREE.Mesh(lawn[0], lawnMaterial([coneX, coneZ, CONE.ring])), farGlass, nearGlass, hall.group);
  // far away the hall is not drawn, and ordinary panes stand in for the glass you can look through
  const update = cam => { const near = Math.hypot(cam.x - mid[0], cam.z - mid[1]) < 160; if (near === hall.group.visible) return; hall.group.visible = nearGlass.visible = near; farGlass.visible = !near; };

  // edge collision: short blocks along the parapets (and along the railing at the outer edge of the overhang), only
  // where the roof is too high to step onto, so you can still walk onto the lawn at the low front but not off its sides,
  // nor in under it
  const edgeSolids = [];
  for (let i = 0; i < ring.length; i++) {
    const p0 = ring[i], p1 = ring[(i + 1) % ring.length], ln = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]);
    const nx = (p1[1] - p0[1]) / ln, nz = -(p1[0] - p0[0]) / ln, off = i === east ? 2.35 : -0.15, th = 0.3, up = i === east ? 1.05 : 0.6;
    const pieces = Math.max(1, Math.ceil(ln / 2));
    for (let k = 0; k < pieces; k++) {
      const f0 = k / pieces, f1 = (k + 1) / pieces, q0 = [p0[0] + (p1[0] - p0[0]) * f0, p0[1] + (p1[1] - p0[1]) * f0], q1 = [p0[0] + (p1[0] - p0[0]) * f1, p0[1] + (p1[1] - p0[1]) * f1];
      const hm = h((q0[0] + q1[0]) / 2, (q0[1] + q1[1]) / 2) - y0; if (hm < 0.55) continue;
      const o0 = off - th / 2, o1 = off + th / 2;
      const r = ccw([[q0[0] + nx * o0, q0[1] + nz * o0], [q1[0] + nx * o0, q1[1] + nz * o0], [q1[0] + nx * o1, q1[1] + nz * o1], [q0[0] + nx * o1, q0[1] + nz * o1]]);
      edgeSolids.push({ id: `library-edge-${i}-${k}`, rings: [r], base: y0 + hm - 0.6, top: y0 + hm + up, h: 0.6 + up });
    }
  }

  // the spire: it stops nobody (it starts 20 m up), but keeps the spot taken on the map
  const coneRing = Array.from({ length: 16 }, (_, k) => [coneX + Math.cos(k / 16 * Math.PI * 2) * 12, coneZ + Math.sin(k / 16 * Math.PI * 2) * 12]);
  // y: where your feet are. Under the roof it is the floor you stand on (the hall, a gallery, the cone); without it, or
  // from the lawn up, it is the lawn
  const surface = (x, z, y) => {
      const st = stepH(x, z); if (st !== null) return st;
      if (inside([ring], x, z)) return (y === undefined ? null : hall.place(x, z, y)) ?? h(x, z);
      const sv = sOf([x, z]), ta = tOf(a), tb = tOf(b), tv = tOf([x, z]);       // the lawn overhanging the leaning glass
      if (sv >= s1 - 0.1 && sv <= s1 + 2.4 && tv >= Math.min(ta, tb) && tv <= Math.max(ta, tb)) return h(...a);
      return null;
  };
  surface.solidAt = (x, z, y) => inside([ring], x, z) && hall.solidAt(x, z, y);
  surface.low = (x, z, y) => inside([ring], x, z) && stepH(x, z) === null && hall.low(x, z, y);
  return {
    object: group, surface, update, floor: y0 + F, seats: hall.seats, people: hall.people, onLawn: (x, y, z) => inside([ring], x, z) && stepH(x, z) === null && y > h(x, z) - 0.5, indoors: (x, y, z) => inside([ring], x, z) && stepH(x, z) === null && hall.place(x, z, y) !== null,
    solids: [{ id: 'library-cone', rings: [ccw(coneRing)], base: topY, minY: topY, top: apex, h: apex - topY }, ...coneSolids, ...hall.solids, ...edgeSolids,
      ...columns.map(([x, z], i) => ({ id: `library-column-${i}`, rings: [ccw(Array.from({ length: 6 }, (_, k) => [x + Math.cos(k * Math.PI / 3) * 0.2, z + Math.sin(k * Math.PI / 3) * 0.2]))], base: y0, top: y0 + HMAX - 0.6, h: HMAX - 0.6 }))],
    spots: { low: lowTip, cone: [coneX, coneZ, cy], frame, steps: stepInfo, overhang },
  };
}
