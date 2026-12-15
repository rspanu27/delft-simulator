// character.js: the player character (and every remote player): a small jointed figure whose pose is computed each
// frame from a state, so walking, running, cycling, sitting, lying on the grass, climbing and waving all come from one
// rig. The model faces -z (north at yaw 0); its right hand is +x. Limb rotations: +x swings a limb forward.
// The step phase is driven by distance walked (player.js), so the feet never slide.
import * as THREE from 'three';
import { solidMaterial } from './look.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const SKINS = ['#f3d3bd', '#e8b996', '#c98e66', '#a86b45', '#7a4b2e', '#4f3121'];
export const HAIRS = ['#2b211c', '#4a3022', '#7a5232', '#b88a4e', '#e0c27e', '#9c3d22', '#8d8d8d', '#e8e2d8', '#1b2a4a', '#c64d8a'];
export const CLOTHES = ['#00A6D6', '#0C2340', '#e6e1d6', '#2b2b2e', '#c8452f', '#e3a23a', '#5a8f45', '#7d5ba6', '#e86f8e', '#6e7781', '#2f6e8f', '#f2d64b'];
export const HAIR_STYLES = ['Short', 'Long', 'Bun', 'Ponytail', 'Buzz', 'Cap'];
export const TOP_STYLES = ['T-shirt', 'Hoodie', 'Long sleeve'];

export function defaultLook() {
  return { skin: 1, hair: 1, hairStyle: 0, top: 0, topStyle: 1, bottom: 1, shoes: 2, name: '' };
}
export function randomLook(r = Math.random) {
  const p = a => Math.floor(r() * a.length);
  return { skin: p(SKINS), hair: p(HAIRS), hairStyle: p(HAIR_STYLES), top: p(CLOTHES), topStyle: p(TOP_STYLES), bottom: p(CLOTHES), shoes: p(CLOTHES), name: '' };
}

const caps = (r, len) => new THREE.CapsuleGeometry(r, len, 3, 8);

export function createCharacter(look = defaultLook()) {
  const M = {
    skin: solidMaterial({ glow: false }), hair: solidMaterial({ glow: false }), top: solidMaterial({ glow: false }), sleeve: solidMaterial({ glow: false }),
    bottom: solidMaterial({ glow: false }), shoes: solidMaterial({ glow: false }), dark: solidMaterial({ tint: '#2a1f1a', glow: false }),
    white: solidMaterial({ tint: '#f2efe9', glow: false }), brow: solidMaterial({ glow: false }), lip: solidMaterial({ glow: false }), sole: solidMaterial({ tint: '#ecebe7', glow: false }),
  };
  const white = g => { const n = g.attributes.position.count, c = new Float32Array(n * 3).fill(1); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); return g; };
  const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(white(geo), mat); m.position.set(x, y, z); m.castShadow = true; return m; };
  const G = (x = 0, y = 0, z = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); return g; };

  const root = G(), body = G(0, 0.95, 0); root.add(body);       // body: pelvis pivot
  body.add(mesh(new THREE.BoxGeometry(0.34, 0.2, 0.21), M.bottom, 0, 0, 0));
  const chest = G(0, 0.06, 0); body.add(chest);                  // chest: lower spine pivot
  const torso = mesh(caps(0.17, 0.3).scale(1.12, 1, 0.75), M.top, 0, 0.27, 0); chest.add(torso);
  const hood = mesh(new THREE.TorusGeometry(0.095, 0.032, 6, 14).rotateX(Math.PI / 2).scale(1.15, 1, 1.05), M.top, 0, 0.51, 0.04); chest.add(hood);
  const neck = G(0, 0.56, 0); chest.add(neck);
  neck.add(mesh(new THREE.CylinderGeometry(0.055, 0.06, 0.1, 8), M.skin, 0, 0.03, 0));
  // head: slightly egg-shaped; the face (eyes with whites and irises, brows, nose, mouth, ears) sits on its surface
  const HS = [0.92, 1.1, 1.0], HR = 0.12;
  const head = mesh(new THREE.SphereGeometry(HR, 18, 14).scale(...HS), M.skin, 0, 0.16, 0); neck.add(head);
  const face = G(0, 0.16, 0); neck.add(face);
  const fz = (x, y) => -Math.sqrt(Math.max(0, 1 - (x / (HR * HS[0])) ** 2 - (y / (HR * HS[1])) ** 2)) * HR * HS[2]; // front surface
  for (const s of [-1, 1]) {
    face.add(mesh(new THREE.SphereGeometry(0.017, 10, 8).scale(1.25, 0.78, 0.45), M.white, s * 0.04, 0.012, fz(0.04, 0.012) + 0.004));
    face.add(mesh(new THREE.SphereGeometry(0.0085, 8, 6).scale(1, 1, 0.5), M.dark, s * 0.04, 0.011, fz(0.04, 0.011) - 0.0015));
    face.add(mesh(new THREE.BoxGeometry(0.036, 0.007, 0.008).rotateZ(-s * 0.12), M.brow, s * 0.041, 0.04, fz(0.041, 0.04) - 0.001));
    face.add(mesh(new THREE.SphereGeometry(0.026, 8, 6).scale(0.42, 1, 0.7), M.skin, s * HR * HS[0] * 0.97, 0.0, 0.01)); // ear
  }
  face.add(mesh(new THREE.ConeGeometry(0.014, 0.04, 4).rotateX(-Math.PI / 2 - 0.35).rotateY(Math.PI / 4), M.skin, 0, -0.012, fz(0, -0.012) - 0.012)); // nose
  face.add(mesh(new THREE.BoxGeometry(0.034, 0.006, 0.006), M.lip, 0, -0.05, fz(0, -0.05) + 0.001)); // mouth
  const hair = G(0, 0.16, 0); neck.add(hair);

  const arm = s => {
    const sh = G(s * 0.225, 0.44, 0); chest.add(sh);
    const upper = mesh(caps(0.058, 0.2), M.sleeve, 0, -0.14, 0); sh.add(upper);
    const elbow = G(0, -0.29, 0); sh.add(elbow);
    const fore = mesh(caps(0.05, 0.19), M.skin, 0, -0.13, 0); elbow.add(fore);
    const cuff = mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.12, 8), M.sleeve, 0, -0.05, 0); elbow.add(cuff);
    elbow.add(mesh(new THREE.SphereGeometry(0.045, 10, 8).scale(0.75, 1.3, 0.55), M.skin, 0, -0.29, 0)); // hand
    return { sh, elbow, fore, cuff };
  };
  const leg = s => {
    const hip = G(s * 0.09, -0.06, 0); body.add(hip);
    hip.add(mesh(caps(0.075, 0.3), M.bottom, 0, -0.21, 0));
    const knee = G(0, -0.43, 0); hip.add(knee);
    knee.add(mesh(caps(0.065, 0.3), M.bottom, 0, -0.2, 0));
    knee.add(mesh(new THREE.CapsuleGeometry(0.05, 0.15, 3, 8).rotateX(Math.PI / 2).scale(1.05, 0.85, 1).translate(0, 0.012, -0.045), M.shoes, 0, -0.42, 0));
    knee.add(mesh(new THREE.BoxGeometry(0.105, 0.025, 0.26).translate(0, 0, -0.045), M.sole, 0, -0.455, 0));
    return { hip, knee };
  };
  const L = { arm: arm(-1), leg: leg(-1) }, R = { arm: arm(1), leg: leg(1) };

  // hair hugs the head (same egg shape, a little larger) and leaves the face open: a crown, the back and sides down
  // past the ears, and a fringe above the brows
  function buildHair(style) {
    hair.clear();
    const R = HR + 0.008, sh = (ps, pl, ts, tl, r = R) => new THREE.SphereGeometry(r, 18, 10, ps, pl, ts, tl).scale(...HS);
    const h = (geo, x = 0, y = 0, z = 0) => hair.add(mesh(geo, M.hair, x, y, z));
    if (style === 4) { h(sh(0, Math.PI * 2, 0, Math.PI * 0.3, HR + 0.003)); h(sh(-Math.PI * 0.12, Math.PI * 1.24, 0, Math.PI * 0.55, HR + 0.003)); return; } // buzz
    if (style === 5) { // cap in the top colour, hair showing below at the back and sides
      h(sh(-Math.PI * 0.1, Math.PI * 1.2, Math.PI * 0.25, Math.PI * 0.35));
      const cap = new THREE.Mesh(white(sh(0, Math.PI * 2, 0, Math.PI * 0.36, R + 0.006)), M.top); hair.add(cap);
      const brim = new THREE.Mesh(white(new THREE.CylinderGeometry(0.1, 0.1, 0.012, 14, 1, false, -Math.PI / 2, Math.PI).scale(1, 1, 1.15)), M.top);
      brim.position.set(0, 0.06, -0.105); brim.rotation.x = -0.12; hair.add(brim); return;
    }
    h(sh(0, Math.PI * 2, 0, Math.PI * 0.3));                                    // crown
    h(sh(-Math.PI * 0.15, Math.PI * 1.3, 0, Math.PI * 0.6));                     // back and sides, past the ears
    h(sh(Math.PI * 1.15, Math.PI * 0.7, Math.PI * 0.22, Math.PI * 0.1, R + 0.004)); // fringe
    if (style === 1) h(new THREE.CylinderGeometry(R * 1.02, R * 0.98, 0.3, 16, 1, true, -Math.PI * 0.6, Math.PI * 1.2).scale(HS[0], 1, HS[2]), 0, -0.13, 0.004); // long
    if (style === 2) h(new THREE.SphereGeometry(0.052, 10, 8), 0, 0.1, 0.105);  // bun
    if (style === 3) { h(new THREE.SphereGeometry(0.036, 8, 6), 0, 0.03, 0.128); h(caps(0.034, 0.16), 0, -0.09, 0.14); } // ponytail
  }

  let cur = null;
  function setLook(l) {
    cur = { ...l };
    M.skin.uniforms.uTintColor.value.set(SKINS[l.skin % SKINS.length]);
    M.hair.uniforms.uTintColor.value.set(HAIRS[l.hair % HAIRS.length]);
    M.brow.uniforms.uTintColor.value.set(HAIRS[l.hair % HAIRS.length]).multiplyScalar(0.8);
    M.lip.uniforms.uTintColor.value.set(SKINS[l.skin % SKINS.length]).multiply(new THREE.Color('#c48a80'));
    M.top.uniforms.uTintColor.value.set(CLOTHES[l.top % CLOTHES.length]);
    M.bottom.uniforms.uTintColor.value.set(CLOTHES[l.bottom % CLOTHES.length]);
    M.shoes.uniforms.uTintColor.value.set(CLOTHES[l.shoes % CLOTHES.length]);
    const ts = l.topStyle % TOP_STYLES.length;
    M.sleeve.uniforms.uTintColor.value.set(ts === 0 ? SKINS[l.skin % SKINS.length] : CLOTHES[l.top % CLOTHES.length]);
    hood.visible = ts === 1;
    for (const a of [L.arm, R.arm]) a.cuff.visible = ts !== 0; // long sleeves cover the forearm
    buildHair(l.hairStyle % HAIR_STYLES.length);
  }
  setLook(look);

  // ---- pose: called every frame
  const set = (g, x = 0, y = 0, z = 0) => g.rotation.set(x, y, z);
  function pose(p) {
    const { mode = 'idle', phase = 0, k = 0, run = 0, t = 0, wave = 0, crank = 0, lean = 0 } = p;
    const ph = phase * Math.PI * 2, sw = Math.sin(ph), cw = Math.cos(ph);
    body.position.set(0, 0.95, 0); body.rotation.set(0, 0, 0); chest.rotation.set(0, 0, 0); neck.rotation.set(0, 0, 0);
    let la = [0, 0, 0.08], ra = [0, 0, -0.08], le = 0.25, re = 0.25;
    if (mode === 'walk' || mode === 'idle' || mode === 'air') {
      const a = (0.5 + 0.25 * run) * k, breathe = Math.sin(t * 2) * 0.015 * (1 - k);
      set(L.leg.hip, sw * a); set(R.leg.hip, -sw * a);
      // the knee folds while its leg swings forward (hip angle rising, cos > 0 for the left leg), and straightens to land
      set(L.leg.knee, -Math.max(0, cw) * (0.9 + run * 0.5) * k - 0.05); set(R.leg.knee, -Math.max(0, -cw) * (0.9 + run * 0.5) * k - 0.05);
      la = [-sw * a * 0.9, 0, 0.08 + breathe]; ra = [sw * a * 0.9, 0, -0.08 - breathe];
      le = re = 0.25 + run * 0.9 * k;
      body.position.y = 0.95 + Math.abs(sw) * 0.04 * k - 0.03 * run * k;
      chest.rotation.x = -0.12 * run * k - 0.03 * k;
      chest.rotation.y = sw * 0.08 * k;
      if (mode === 'air') { set(L.leg.hip, 0.5); set(L.leg.knee, -0.9); set(R.leg.hip, -0.1); set(R.leg.knee, -0.4); la = [-0.4, 0, 0.5]; ra = [-0.4, 0, -0.5]; }
    } else if (mode === 'bike') {
      body.position.set(0, 1.02, 0.12); chest.rotation.x = -0.32; neck.rotation.x = 0.25;
      const c = crank * Math.PI * 2;
      set(L.leg.hip, 1.05 + 0.42 * Math.sin(c)); set(L.leg.knee, -1.05 - 0.45 * Math.cos(c));
      set(R.leg.hip, 1.05 - 0.42 * Math.sin(c)); set(R.leg.knee, -1.05 + 0.45 * Math.cos(c));
      la = [0.95, 0, 0.12]; ra = [0.95, 0, -0.12]; le = re = 0.35;
    } else if (mode === 'sit') {
      body.position.set(0, 0.5, 0.05);
      set(L.leg.hip, 1.55, 0, 0.06); set(R.leg.hip, 1.55, 0, -0.06); set(L.leg.knee, -1.5); set(R.leg.knee, -1.5);
      la = [0.35, 0, 0.12]; ra = [0.35, 0, -0.12]; le = re = 0.7;
      chest.rotation.x = 0.05; neck.rotation.x = Math.sin(t * 0.4) * 0.05;
    } else if (mode === 'sitHigh') { // on top of a letter: legs dangle over the front edge
      body.position.set(0, 0.12, 0.05);
      set(L.leg.hip, 1.45, 0, 0.1); set(R.leg.hip, 1.5, 0, -0.1);
      set(L.leg.knee, -1.2 - Math.max(0, Math.sin(t * 1.3)) * 0.4); set(R.leg.knee, -1.2 - Math.max(0, Math.sin(t * 1.3 + 2)) * 0.4);
      la = [0.2, 0, 0.35]; ra = [0.2, 0, -0.35]; le = re = 0.3;
    } else if (mode === 'sitGround') {
      body.position.set(0, 0.17, 0.02); chest.rotation.x = 0.22;   // one leg out flat, the other knee up
      set(L.leg.hip, 1.57, 0, 0.08); set(R.leg.hip, 2.25, 0, -0.05); set(L.leg.knee, -0.04); set(R.leg.knee, -2.15);
      la = [-0.6, 0, 0.32]; ra = [-0.6, 0, -0.32]; le = re = 0.05;
    } else if (mode === 'lie') {
      body.position.set(0, 0.16, 0.2); body.rotation.x = 1.5;
      set(L.leg.hip, 0.05, 0, 0.12); set(R.leg.hip, 0.35, 0, -0.05); set(L.leg.knee, 0); set(R.leg.knee, -0.7);
      la = [-2.7, 0, 0.5]; ra = [-2.7, 0, -0.5]; le = re = 2.2;
      neck.rotation.x = 0.2;
    } else if (mode === 'climb') {
      const c = Math.sin(t * 8);
      set(L.leg.hip, 0.9 + c * 0.5); set(R.leg.hip, 0.9 - c * 0.5); set(L.leg.knee, -1.3); set(R.leg.knee, -1.3);
      la = [-2.6 - c * 0.3, 0, 0.1]; ra = [-2.6 + c * 0.3, 0, -0.1]; le = re = 0.3;
      chest.rotation.x = -0.15;
    }
    if (wave > 0) { // right hand up, forearm waving
      const w = Math.min(1, wave);
      ra = [ra[0] * (1 - w) - 0.25 * w, 0, ra[2] * (1 - w) - 2.5 * w];
      re = re * (1 - w) + w * 0.3;
      set(R.arm.sh, ...ra);
      R.arm.elbow.rotation.set(0, 0, Math.sin(t * 11) * 0.45 * w);
    } else { set(R.arm.sh, ...ra); R.arm.elbow.rotation.set(re, 0, 0); }
    set(L.arm.sh, ...la); L.arm.elbow.rotation.set(le, 0, 0);
    // the poses above were written with z mirrored; flip it so "+z" always means away from the body
    for (const g of [L.arm.sh, R.arm.sh, L.leg.hip, R.leg.hip]) g.rotation.z *= -1;
  }
  pose({});

  const animated = [body, chest, neck, L.arm.sh, L.arm.elbow, R.arm.sh, R.arm.elbow, L.leg.hip, L.leg.knee, R.leg.hip, R.leg.knee];
  return { root, body, pose, setLook, get look() { return cur; }, materials: M, animated };
}

// A cheap copy for the people walking around campus: every part that moves together (each limb segment, the torso,
// the head with its face and hair) merged into one mesh with its colours baked in, all sharing one material.
// 11 meshes instead of 34; the pose() rig is unchanged. The look is fixed once baked.
let liteMat = null;
export function bakeLite(char) {
  liteMat ||= solidMaterial({ glow: false });
  char.root.updateMatrixWorld(true);
  const anim = new Set(char.animated), inv = new THREE.Matrix4(), rel = new THREE.Matrix4();
  for (const g of char.animated) {
    const parts = [], drop = [];
    const visit = o => {
      for (const c of [...o.children]) {
        if (anim.has(c)) continue;                       // another moving part: baked on its own
        if (c.isMesh) { if (c.visible) parts.push(c); drop.push(c); }
        else if (c.visible) { visit(c); drop.push(c); } else drop.push(c);
      }
    };
    visit(g);
    if (!parts.length) continue;
    inv.copy(g.matrixWorld).invert();
    const geos = parts.map(m => {
      let geo = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
      for (const k of Object.keys(geo.attributes)) if (!['position', 'normal', 'color'].includes(k)) geo.deleteAttribute(k);
      geo.applyMatrix4(rel.multiplyMatrices(inv, m.matrixWorld));
      const tint = m.material.uniforms?.uTintColor?.value || new THREE.Color(1, 1, 1), c = geo.attributes.color;
      for (let i = 0; i < c.count; i++) c.setXYZ(i, c.getX(i) * tint.r, c.getY(i) * tint.g, c.getZ(i) * tint.b);
      return geo;
    });
    for (const o of drop) o.parent?.remove(o);
    const merged = new THREE.Mesh(mergeGeometries(geos), liteMat); merged.castShadow = true;
    g.add(merged);
  }
  return char;
}
