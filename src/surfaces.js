// surfaces.js: crisp, close-up detail for everything you walk or ride on. The painted ground texture (ground.js) is
// only a few pixels per metre, fine from afar but smeared underfoot; this lays real geometry over it:
//   roads      grey asphalt with grain, light concrete kerbs, white dashed centre lines and edge lines on wide roads
//   cycle      Dutch red asphalt with white dashed edge lines (and a centre dash on wide ones)
//   paths      grey 30 cm concrete tiles with a darker guide strip along one edge (as along Mekelweg)
//   steps      tiles with a tread line every 35 cm
//   paving     squares and forecourts: 30 x 30 tiles in a world grid
//   brick      purple-brown clay pavers in a running bond (the 3mE forecourt and causeway)
// From photos of Mekelweg, Mekelpark and the cycle paths around the faculties (Wikimedia Commons "Mekelweg, Delft",
// "Mekelpark"). One mesh, one shader; ribbons carry (u along, v across) in metres so the patterns follow the path.
import * as THREE from 'three';
import { U, LIGHT, FOG } from './look.js';
import { toPts, Floats } from './geom.js';
import { AREA_STYLE } from './overrides.js';
import { cornerFan } from './junctions.js';

const KIND = { road: 0, cycle: 1, path: 2, steps: 3, paving: 4, brick: 5, walk: 6, paint: 7, border: 8, rim: 9, kerb: 10, gutter: 11, patch: 12 };
const LIFT = 0.012; // just above the terrain: wheels and feet standing on the ground must not sink into it
// Overlaps (junctions, a path crossing a cycle lane) are decided by draw order, never by depth, so they cannot flicker:
// the mesh draws after everything opaque without writing depth, its triangles bucketed in this order (last on top).
// A road is three layers, each a little narrower: kerb, gutter, asphalt. All kerbs lie under all asphalt, so roads flow
// into each other; the same goes for the pale rim of the cycle paths (junctions.js says what lies at the corners).
const ORDER = [4, 5, 6, 2, 12, 8, 3, 9, 1, 10, 11, 0, 'path+', 'rim+', 'cycle+', 7];
const KERB = 0.16, GUTTER = 0.07, RIM = 0.07;

export function buildSurfaces({ data, heightAt, marks = [], joints = null }) { // marks: painted quads (street.js); joints: findJunctions()
  const B = Object.fromEntries(ORDER.map(k => [k, { P: new Floats(), UV: new Floats(), A: new Floats() }])); // per layer: position, (u, v), (kind, halfWidth, length, lanes + 8 * what is not painted)
  const push = (x, y, z, u, v, k, hw, L, f = 0, into = k) => { const b = B[into]; b.P.add3(x, y, z); b.UV.add2(u, v); b.A.add4(k, hw, L, f); };

  // one strip along a way, from v0 to v1 metres across and s0 to s1 along it; mitred at the bends
  const strip = (w, k, v0, v1, s0, s1, f = 0, into = k) => {
    const { pts, nrm, len, hw, L } = w;
    for (let i = 0; i < pts.length - 1; i++) {
      const a = Math.max(s0, len[i]), b = Math.min(s1, len[i + 1]); if (b - a < 0.004) continue; const l = len[i + 1] - len[i], e = [];
      for (const s of [a, b]) for (const v of [v0, v1]) { const t = (s - len[i]) / l, x = pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t + (nrm[i][0] + (nrm[i + 1][0] - nrm[i][0]) * t) * v, z = pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t + (nrm[i][1] + (nrm[i + 1][1] - nrm[i][1]) * t) * v; e.push([x, heightAt(x, z) + LIFT, z, s, v]); }
      for (const c of [e[0], e[2], e[3], e[0], e[3], e[1]]) push(c[0], c[1], c[2], c[3], c[4], k, hw, L, f, into);
    }
  };
  const fan = (pts, k, into = k) => { for (let i = 2; i < pts.length; i++) for (const [x, z] of [pts[0], pts[i - 1], pts[i]]) push(x, heightAt(x, z) + LIFT, z, x, z, k, 0, 0, 0, into); };

  const whole = (parts, bit) => { const out = []; for (const [s0, s1, b] of parts) if (!(b & bit)) { if (out.length && out.at(-1)[1] === s0) out.at(-1)[1] = s1; else out.push([s0, s1]); } return out; };
  for (const p of data.paths) {
    const k = KIND[p.col === 'brick' ? 'brick' : p.k]; if (k === undefined) continue;
    const pts = toPts(p.p).filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.05); if (pts.length < 2) continue;
    const hw = p.w / 2, n = pts.length, seg = [], len = [0], nrm = [];
    for (let i = 0; i < n - 1; i++) { const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dz); seg.push([-dz / l, dx / l]); len.push(len[i] + l); }
    for (let i = 0; i < n; i++) { const a = seg[Math.max(0, i - 1)], b = seg[Math.min(n - 2, i)]; let mx = a[0] + b[0], mz = a[1] + b[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml; const s = 1 / Math.max(0.35, mx * b[0] + mz * b[1]); nrm.push([mx * s, mz * s]); }
    const L = len[n - 1], w = { pts, nrm, len, hw, L }, lanes = p.o ? Math.max(1, Math.round((p.w - 1.2) / 3.3)) : 0, [e0, e1] = joints?.ends.get(p) || [false, false];
    // the stretches with the same markings
    const off = joints?.off.get(p) || [], cuts = [...new Set([0, L, ...off.flatMap(o => [o.s0, o.s1]).filter(s => s > 0 && s < L)])].sort((a, b) => a - b), parts = []; for (let i = 1; i < cuts.length; i++) { const m = (cuts[i - 1] + cuts[i]) / 2; let b = 0; for (const o of off) if (m > o.s0 && m < o.s1) b |= o.bits; if (parts.length && parts.at(-1)[2] === b) parts.at(-1)[1] = cuts[i]; else parts.push([cuts[i - 1], cuts[i], b]); }
    if (k === 0) {
      strip(w, KIND.kerb, -hw, hw, 0, L); const g = hw - KERB, a = g - GUTTER; strip(w, KIND.gutter, -g, g, e0 ? KERB : 0, e1 ? L - KERB : L); for (const [s0, s1, b] of parts) strip(w, 0, -a, a, Math.max(s0, e0 ? KERB + GUTTER : 0), Math.min(s1, e1 ? L - KERB - GUTTER : L), lanes + 8 * b);
    } else if (k === 1) { strip(w, KIND.rim, -hw, hw, 0, L); for (const [s0, s1, b] of parts) strip(w, 1, -hw + RIM, hw - RIM, s0, s1, 8 * b); }
    else { strip(w, k, -hw, hw, 0, L);
      if (k === 2 && hw >= 1.1) { const g = joints?.flip.get(p) || 1, v = [(-hw + 0.3) * g, (-hw + 0.6) * g].sort((a, b) => a - b); for (const [s0, s1] of whole(parts, g > 0 ? 2 : 4)) if (s1 - s0 > 1.6) strip(w, KIND.border, v[0], v[1], s0, s1); } }
    for (const o of joints?.over.get(p) || []) { const s0 = Math.max(0, o.s0), s1 = Math.min(L, o.s1); if (k === 1) { strip(w, KIND.rim, -hw, hw, s0, s1, 0, 'rim+'); strip(w, 1, -hw + RIM, hw - RIM, s0, s1, 56, 'cycle+'); } else if (k === 2) strip(w, 2, -hw, hw, s0, s1, 0, 'path+'); }
  }
  // the joints: rounded corners, round knees and tapers, in the same layers
  if (joints) {
    const LAYERS = { road: [[KIND.kerb, 0], [KIND.gutter, KERB], [0, KERB + GUTTER]], cycle: [[KIND.rim, 0], [1, RIM]], path: [[KIND.patch, 0]] };
    for (const c of joints.corners) for (const [k, d] of LAYERS[c.k]) fan(cornerFan(c, d), k);
    for (const c of joints.discs) for (const [k, d] of LAYERS[c.k]) fan(Array.from({ length: 19 }, (_, i) => [c.x + Math.cos(i * Math.PI / 9) * (c.r - d), c.z + Math.sin(i * Math.PI / 9) * (c.r - d)]), k);
    for (const c of joints.tapers) for (const [k, d] of LAYERS[c.k]) { const n = [-c.u[1], c.u[0]], q = (s, v) => [c.x + c.u[0] * s + n[0] * v, c.z + c.u[1] * s + n[1] * v]; fan([q(0, -c.h0 + d), q(c.l, -c.h1 + d), q(c.l, c.h1 - d), q(0, c.h0 - d)], k); }
    for (const c of joints.quads) for (const [k, d] of LAYERS[c.k]) fan([[c.x, c.z], [c.x + c.nor[0] * (c.h0 - d), c.z + c.nor[1] * (c.h0 - d)], [c.x + c.u[0] * c.l + c.on[0] * (c.h1 - d), c.z + c.u[1] * c.l + c.on[1] * (c.h1 - d)], [c.x + c.u[0] * c.l, c.z + c.u[1] * c.l]], k);
    for (const [x, z, u] of joints.blocks) fan([[-0.25, -0.25], [0.25, -0.25], [0.25, 0.25], [-0.25, 0.25]].map(([a, b]) => [x + u[0] * a - u[1] * b, z + u[1] * a + u[0] * b]), KIND.paint);
  }

  // paved areas and bridge decks: triangulated polygons, patterned in world coordinates
  const polygon = (rings, k) => {
    const outer = rings[0].map(([x, z]) => new THREE.Vector2(x, z));
    const holes = rings.slice(1).map(r => r.map(([x, z]) => new THREE.Vector2(x, z)));
    let tri; try { tri = THREE.ShapeUtils.triangulateShape(outer, holes); } catch { return; }
    const all = [...outer, ...holes.flat()];
    for (const t of tri) for (const j of t) { const q = all[j]; push(q.x, heightAt(q.x, q.y) + LIFT, q.y, q.x, q.y, k, 0, 0); }
  };
  for (const a of data.areas) if (a.k === 'paving') polygon(a.rings.map(toPts), KIND[AREA_STYLE[a.id] || 'paving']);
  for (const b of data.bridges || []) polygon(b.map(toPts), KIND.paving);
  for (const q of marks) for (const j of [0, 1, 2, 0, 2, 3]) push(q[j][0], heightAt(q[j][0], q[j][1]) + LIFT + 0.002, q[j][1], q[j][0], q[j][1], KIND.paint, 0, 0);

  const all = a => Floats.join(ORDER.map(k => B[k][a])), P = all('P');
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(P, 3));
  geo.setAttribute('aUV', new THREE.BufferAttribute(all('UV'), 2));
  geo.setAttribute('aInfo', new THREE.BufferAttribute(all('A'), 4));
  geo.computeBoundingSphere();
  const C = hex => new THREE.Color(hex);
  const mat = new THREE.ShaderMaterial({
    uniforms: { ...U,
      uAsphalt: { value: C('#4d5054') }, uRed: { value: C('#8a3a30') }, uTile: { value: C('#a4a19b') }, uStrip: { value: C('#6f6e6c') },
      uPave: { value: C('#aaa59c') }, uBrick: { value: C('#7a6264') }, uKerb: { value: C('#bdbab2') }, uLine: { value: C('#e9e8e2') } },
    vertexShader: /* glsl */`
      attribute vec2 aUV; attribute vec4 aInfo;
      varying vec2 vUV; varying vec4 vInfo; varying vec3 vWorld;
      void main() { vUV = aUV; vInfo = aInfo; vWorld = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */`${LIGHT}${FOG}
      uniform vec3 uAsphalt, uRed, uTile, uStrip, uPave, uBrick, uKerb, uLine;
      varying vec2 vUV; varying vec4 vInfo; varying vec3 vWorld;
      // 1 inside a band of half-width w around 0, anti-aliased
      float band(float d, float w) { float f = fwidth(d) + 1e-4; return 1.0 - smoothstep(w - f, w + f, abs(d)); }
      // grid joints of a tile pattern; fades out when the tiles get smaller than a pixel
      float joints(vec2 p, vec2 size, float w) {
        vec2 g = p / size, f = abs(fract(g) - 0.5), fw = fwidth(g);
        vec2 j = 1.0 - smoothstep(0.5 - w / size - fw, 0.5 - w / size + fw, f);
        float fade = 1.0 - smoothstep(0.15, 0.5, max(fw.x, fw.y));
        return (1.0 - j.x * j.y) * fade;
      }
      float cellRand(vec2 id) { return texture2D(uNoise, (mod(id, 256.0) + 0.5) / 256.0).a; }
      void main() {
        int k = int(vInfo.x + 0.5); float hw = vInfo.y, L = vInfo.z, u = vUV.x, v = vUV.y;
        float d = length(vWorld - cameraPosition), near = 1.0 - smoothstep(60.0, 160.0, d);
        float g1 = texture2D(uNoise, vWorld.xz * 0.09).r, g2 = texture2D(uNoise, vWorld.xz * 1.3).a;
        float fl = floor(vInfo.w / 8.0 + 0.01), lanes = vInfo.w - fl * 8.0, offR = step(4.0, fl); fl -= 4.0 * offR; float offL = step(2.0, fl), offC = fl - 2.0 * offL; // what is not painted here: at a junction
        float mid = 1.0 - offC, edges = 1.0 - (v < 0.0 ? offL : offR);
        vec3 c;
        if (k == 0 || k == 11) {                          // road, and the gutter along its kerb
          c = uAsphalt * (0.9 + 0.22 * g1) * (0.94 + 0.12 * g2 * near) * (k == 11 ? 0.72 : 1.0);
          c *= 1.0 - 0.06 * band(abs(v) - hw * 0.45, hw * 0.12) * mid * step(0.1, hw); // darker wheel tracks
          float m = 0.0;
          if (k == 11) {} else if (lanes > 1.5) { float lw = (hw * 2.0 - 1.2) / lanes, x = (v + hw - 0.6) / lw; if (x > 0.5 && x < lanes - 0.5) m += band((fract(x + 0.5) - 0.5) * lw, 0.06) * step(fract(u / 9.0), 0.34) * mid; }
          else if (hw >= 2.9 && lanes < 0.5) m += band(v, 0.06) * step(fract(u / 9.0), 0.34) * mid;
          if (hw >= 4.0) m += band(abs(v) - (hw - 0.55), 0.05) * edges * (k == 0 ? 1.0 : 0.0);
          c = mix(c, uLine * (0.88 + 0.1 * g2), clamp(m, 0.0, 1.0) * 0.92);
          float mh = floor(u / 34.0); vec2 mp = vec2(fract(u / 34.0) * 34.0 - 9.0 - 14.0 * cellRand(vec2(mh, floor(L))), v + hw * (0.3 + 0.3 * cellRand(vec2(mh + 9.0, L)))); float md = length(mp);
          if (L > 30.0 && k == 0) { c = mix(c, vec3(0.2, 0.205, 0.21) * (0.8 + 0.5 * step(0.5, fract(mp.x * 9.0)) * step(0.5, fract(mp.y * 9.0)) * near), (1.0 - smoothstep(0.31, 0.33, md)) * near); c *= 1.0 - 0.3 * band(md - 0.34, 0.02) * near; } // manhole covers
        } else if (k == 10) {                             // kerb stones, a metre long along a road
          c = uKerb * (0.92 + 0.1 * g2) * (1.0 - 0.35 * band(fract(u) - 0.5, 0.012) * near * step(0.1, hw));
        } else if (k == 9) {
          c = uKerb * 0.95;
        } else if (k == 1) {                              // cycle path: red asphalt
          c = uRed * (0.88 + 0.24 * g1) * (0.93 + 0.14 * g2 * near);
          float m = band(abs(v) - (hw - 0.22), 0.04) * step(fract(u / 1.2), 0.55) * edges;
          if (hw >= 1.7) m += band(v, 0.05) * step(fract(u / 4.0), 0.5) * mid;
          c = mix(c, uLine * 0.9, clamp(m, 0.0, 1.0) * 0.85);
        } else if (k == 7) {                              // road paint, worn a little
          c = uLine * (0.82 + 0.16 * g2) * (0.94 + 0.08 * g1);
        } else if (k == 6) {                              // a pavement: tiles in a stretcher bond, a band along the kerb
          vec2 p = vec2(u, v + hw); float row = floor(p.y / 0.3); p.x += mod(row, 2.0) * 0.15; vec2 id = floor(p / 0.3);
          c = uTile * 0.97 * (0.9 + 0.17 * cellRand(id)) * (0.93 + 0.12 * g1); c *= 1.0 - 0.28 * joints(p, vec2(0.3), 0.006) * near;
        } else if (k == 2 || k == 3) {                    // tiles along the path
          vec2 p = vec2(u, v + hw), id = floor(p / 0.3);
          c = uTile * (0.93 + 0.12 * cellRand(id)) * (0.94 + 0.1 * g1);
          c *= 1.0 - 0.28 * joints(p, vec2(0.3), 0.006) * near;
          if (k == 3) c *= 1.0 - 0.35 * band(fract(u / 0.35) - 0.5, 0.06) ;
        } else if (k == 8) {                              // the dark border tiles of a path
          vec2 p = vec2(u, v + hw), id = floor(p / 0.3); c = uStrip * (0.93 + 0.12 * cellRand(id + 37.0)) * (0.94 + 0.1 * g1); c *= 1.0 - 0.28 * joints(p, vec2(0.3), 0.006) * near;
        } else if (k == 12) {                             // the same path tiles where paths meet, in a world grid
          vec2 p = vUV, id = floor(p / 0.3); c = uTile * (0.93 + 0.12 * cellRand(id)) * (0.94 + 0.1 * g1); c *= 1.0 - 0.28 * joints(p, vec2(0.3), 0.006) * near;
        } else if (k == 4) {                              // square tiles in a world grid
          vec2 p = vUV, id = floor(p / 0.3);
          c = uPave * (0.93 + 0.12 * cellRand(id)) * (0.93 + 0.12 * g1);
          c *= 1.0 - 0.26 * joints(p, vec2(0.3), 0.006) * near;
        } else {                                          // clay brick pavers in a running bond
          vec2 p = vec2(u, v);
          float row = floor(p.y / 0.1); p.x += mod(row, 2.0) * 0.1;
          vec2 id = floor(p / vec2(0.2, 0.1));
          c = uBrick * (0.85 + 0.3 * cellRand(id)) * (0.95 + 0.08 * g1);
          c *= 1.0 - 0.3 * joints(p, vec2(0.2, 0.1), 0.006) * near;
        }
        c *= 1.0 - 0.22 * uWet * (1.0 - g1 * 0.5);        // rain darkens, unevenly
        vec3 n = vec3(0.0, 1.0, 0.0);
        gl_FragColor = vec4(fog(lightAt(c, n, vWorld), vWorld), 1.0);
        #include <colorspace_fragment>
      }`,
    side: THREE.DoubleSide, depthWrite: false, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: -2, // a constant nudge only: a slope-scaled one swells at grazing angles and paints over wheels
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.layers.set(1); // receives the sun shadow, never casts it
  mesh.frustumCulled = false;
  mesh.renderOrder = 1; // after the terrain, water and everything standing on it
  return { mesh, stats: { triangles: P.length / 9 } };
}
