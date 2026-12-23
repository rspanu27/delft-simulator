// readers.js: the few people inside the Library: students at the desks and somebody behind the information desk, who
// looks up when you come close. They are made one by one as you get near, and drawn only then.
import * as THREE from 'three';
import { createCharacter, randomLook } from './character.js';

export function createReaders({ scene, places, crowd, fine = true }) {
  const all = places.map(p => ({ p, char: null, rig: null, look: 0 })), NEAR = 48; let t = 0;
  for (const r of all) if (r.p.what === 'desk') crowd.body({ x: r.p.x, z: r.p.z, y: r.p.y, r: 0.28 });
  return {
    all,
    update(dt, player, camera) {
      t += dt; let made = false;
      for (const r of all) {
        const { p } = r, d = Math.hypot(p.x - camera.x, p.z - camera.z);
        if (!r.char) { // one a frame, so nothing stutters
          if (made || d > NEAR) continue; made = true;
          r.char = createCharacter(p.what === 'desk' ? { ...randomLook(), top: 1, extra: 0 } : randomLook(), { fine }); r.rig = new THREE.Group(); r.rig.add(r.char.root); r.rig.position.set(p.x, p.y, p.z); r.rig.rotation.y = p.yaw; scene.add(r.rig);
        }
        r.rig.visible = d < NEAR; if (!r.rig.visible) continue;
        const dx = player.x - p.x, dz = player.z - p.z, near = p.what === 'desk' && Math.hypot(dx, dz) < 5 && Math.abs(player.y - p.y) < 1.5, a = Math.atan2(-dx, -dz) - p.yaw, turn = Math.max(-0.9, Math.min(0.9, Math.atan2(Math.sin(a), Math.cos(a))));
        r.look += ((near ? turn : 0) - r.look) * Math.min(1, dt * 3);
        r.char.pose(p.what === 'desk' ? { mode: 'walk', speed: 0, t, look: r.look } : { mode: 'study', speed: 0, t }, dt);
      }
    },
  };
}
