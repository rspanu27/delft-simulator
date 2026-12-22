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
import { toPts } from './geom.js';
import { AREA_STYLE } from './overrides.js';

const KIND = { road: 0, cycle: 1, path: 2, steps: 3, paving: 4, brick: 5, walk: 6, paint: 7 };
const LIFT = 0.012; // just above the terrain: wheels and feet standing on the ground must not sink into it
// Overlaps (junctions, a path crossing a cycle lane) are decided by draw order, never by depth, so they cannot flicker:
// the mesh draws after everything opaque without writing depth, its triangles bucketed in this order (last on top).
const ORDER = [4, 5, 6, 2, 3, 1, 0, 7]; // paving, brick, pavements, paths, steps, cycle lanes, roads, paint

export function buildSurfaces({ data, heightAt, marks = [] }) { // marks: painted quads (street.js)
  const B = Object.fromEntries(ORDER.map(k => [k, { P: [], UV: [], A: [] }])); // per kind: position, (u, v), (kind, halfWidth, length, 0)
  const push = (x, y, z, u, v, k, hw, L) => { const b = B[k]; b.P.push(x, y, z); b.UV.push(u, v); b.A.push(k, hw, L, lanes); };
  let lanes = 0; // lanes of a one-way carriageway, 0 on a two-way road

  // ribbons, mitred at the bends
  for (const p of data.paths) {
    const k = KIND[p.col === 'brick' ? 'brick' : p.k]; if (k === undefined) continue;
    const pts = toPts(p.p).filter((q, i, a) => i === 0 || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 0.05);
    if (pts.length < 2) continue;
    const hw = p.w / 2, n = pts.length, seg = [], len = [0];
    for (let i = 0; i < n - 1; i++) {
      const dx = pts[i + 1][0] - pts[i][0], dz = pts[i + 1][1] - pts[i][1], l = Math.hypot(dx, dz);
      seg.push([-dz / l, dx / l]); len.push(len[i] + l);
    }
    const L = len[n - 1], off = []; lanes = p.o ? Math.max(1, Math.round((p.w - 1.2) / 3.3)) : 0;
    for (let i = 0; i < n; i++) {
      const a = seg[Math.max(0, i - 1)], b = seg[Math.min(n - 2, i)];
      let mx = a[0] + b[0], mz = a[1] + b[1]; const ml = Math.hypot(mx, mz) || 1; mx /= ml; mz /= ml;
      const s = 1 / Math.max(0.35, mx * b[0] + mz * b[1]);
      off.push([mx * hw * s, mz * hw * s]);
    }
    for (let i = 0; i < n - 1; i++) {
      const v = [[pts[i], off[i], len[i]], [pts[i + 1], off[i + 1], len[i + 1]]];
      const corner = ([q, o, u], side) => {
        const x = q[0] + o[0] * side, z = q[1] + o[1] * side;
        return [x, heightAt(x, z) + LIFT, z, u, side * hw];
      };
      const a0 = corner(v[0], -1), a1 = corner(v[0], 1), b0 = corner(v[1], -1), b1 = corner(v[1], 1);
      for (const c of [a0, b0, b1, a0, b1, a1]) push(c[0], c[1], c[2], c[3], c[4], k, hw, L);
    }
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

  const P = ORDER.flatMap(k => B[k].P), UV = ORDER.flatMap(k => B[k].UV), A = ORDER.flatMap(k => B[k].A);
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  geo.setAttribute('aUV', new THREE.Float32BufferAttribute(UV, 2));
  geo.setAttribute('aInfo', new THREE.Float32BufferAttribute(A, 4));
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
        float ends = smoothstep(4.0, 7.0, u) * smoothstep(4.0, 7.0, L - u); // keep markings out of junctions
        vec3 c;
        if (k == 0) {                                     // road
          c = uAsphalt * (0.9 + 0.22 * g1) * (0.94 + 0.12 * g2 * near);
          c *= 1.0 - 0.06 * band(abs(v) - hw * 0.45, hw * 0.12); // darker wheel tracks
          float m = 0.0;
          if (vInfo.w > 1.5) { float lw = (hw * 2.0 - 1.2) / vInfo.w, x = (v + hw - 0.6) / lw; if (x > 0.5 && x < vInfo.w - 0.5) m += band((fract(x + 0.5) - 0.5) * lw, 0.06) * step(fract(u / 9.0), 0.34) * ends; }
          else if (hw >= 2.9 && vInfo.w < 0.5) m += band(v, 0.06) * step(fract(u / 9.0), 0.34) * ends;
          if (hw >= 4.0) m += band(abs(v) - (hw - 0.55), 0.05) * ends;
          c = mix(c, uLine * (0.88 + 0.1 * g2), clamp(m, 0.0, 1.0) * 0.92);
          float slab = band(fract(u) - 0.5, 0.012) * near;   // kerb stones a metre long, a dark gutter line inside them
          c *= 1.0 - 0.35 * band(abs(v) - (hw - 0.2), 0.035) * near;
          c = mix(c, uKerb * (0.92 + 0.1 * g2) * (1.0 - 0.35 * slab), step(hw - 0.16, abs(v)));
          float mh = floor(u / 34.0); vec2 mp = vec2(fract(u / 34.0) * 34.0 - 9.0 - 14.0 * cellRand(vec2(mh, floor(L))), v + hw * (0.3 + 0.3 * cellRand(vec2(mh + 9.0, L)))); float md = length(mp);
          if (L > 30.0) { c = mix(c, vec3(0.2, 0.205, 0.21) * (0.8 + 0.5 * step(0.5, fract(mp.x * 9.0)) * step(0.5, fract(mp.y * 9.0)) * near), (1.0 - smoothstep(0.31, 0.33, md)) * near); c *= 1.0 - 0.3 * band(md - 0.34, 0.02) * near; } // manhole covers
        } else if (k == 1) {                              // cycle path: red asphalt
          c = uRed * (0.88 + 0.24 * g1) * (0.93 + 0.14 * g2 * near);
          float m = band(abs(v) - (hw - 0.22), 0.04) * step(fract(u / 1.2), 0.55) * ends;
          if (hw >= 1.7) m += band(v, 0.05) * step(fract(u / 4.0), 0.5) * ends;
          c = mix(c, uLine * 0.9, clamp(m, 0.0, 1.0) * 0.85);
          c = mix(c, uKerb * 0.95, step(hw - 0.07, abs(v)));
        } else if (k == 7) {                              // road paint, worn a little
          c = uLine * (0.82 + 0.16 * g2) * (0.94 + 0.08 * g1);
        } else if (k == 6) {                              // a pavement: tiles in a stretcher bond, a band along the kerb
          vec2 p = vec2(u, v + hw); float row = floor(p.y / 0.3); p.x += mod(row, 2.0) * 0.15; vec2 id = floor(p / 0.3);
          c = uTile * 0.97 * (0.9 + 0.17 * cellRand(id)) * (0.93 + 0.12 * g1); c *= 1.0 - 0.28 * joints(p, vec2(0.3), 0.006) * near;
        } else if (k == 2 || k == 3) {                    // tiles along the path
          vec2 p = vec2(u, v + hw), id = floor(p / 0.3);
          c = uTile * (0.93 + 0.12 * cellRand(id)) * (0.94 + 0.1 * g1);
          if (hw >= 1.1) c = mix(c, uStrip * (0.93 + 0.12 * cellRand(id + 37.0)), step(abs(v + hw - 0.45), 0.15));
          c *= 1.0 - 0.28 * joints(p, vec2(0.3), 0.006) * near;
          if (k == 3) c *= 1.0 - 0.35 * band(fract(u / 0.35) - 0.5, 0.06) ;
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
