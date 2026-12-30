/**
 * CharacterGenerator.js
 * Lightweight articulated procedural Indian pedestrians (men, women, students,
 * office workers, bus passengers) with walking leg/arm pivot animations.
 */

import * as THREE from 'three';

const SHIRT_COLORS = [0x2563eb, 0xdc2626, 0x059669, 0xf59e0b, 0x7c3aed, 0x0d9488, 0xf43f5e, 0xe2e8f0];
const PANT_COLORS = [0x1e293b, 0x334155, 0x4b5563, 0x3f2e21];
const SKIN_COLORS = [0x8d5524, 0x7a4419, 0xa06a3b];

export class CharacterGenerator {
  static createPedestrian(idx = 0) {
    const g = new THREE.Group();
    const shirt = new THREE.MeshStandardMaterial({ color: SHIRT_COLORS[idx % SHIRT_COLORS.length], roughness: 0.85 });
    const pant = new THREE.MeshStandardMaterial({ color: PANT_COLORS[idx % PANT_COLORS.length], roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: SKIN_COLORS[idx % SKIN_COLORS.length], roughness: 0.82 });

    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.56, 0.22), shirt);
    torso.position.y = 1.12;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.13, 8, 8), skin);
    head.position.y = 1.56;
    g.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.135, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.55),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 })
    );
    hair.position.y = 1.58;
    g.add(hair);

    const makeLimb = (geo, mat, px, py) => {
      const pivot = new THREE.Group();
      pivot.position.set(px, py, 0);
      const m = new THREE.Mesh(geo, mat);
      m.position.y = -geo.parameters.height * 0.5;
      pivot.add(m);
      g.add(pivot);
      return pivot;
    };

    const legGeo = new THREE.BoxGeometry(0.14, 0.72, 0.15);
    const armGeo = new THREE.BoxGeometry(0.10, 0.52, 0.11);
    const legL = makeLimb(legGeo, pant, -0.1, 0.84);
    const legR = makeLimb(legGeo, pant, 0.1, 0.84);
    const armL = makeLimb(armGeo, shirt, -0.24, 1.36);
    const armR = makeLimb(armGeo, shirt, 0.24, 1.36);

    g.userData = { legL, legR, armL, armR, phase: (idx * 1.7) % (Math.PI * 2) };
    return g;
  }

  static animateWalk(mesh, dt, speed = 1.3) {
    const ud = mesh.userData;
    if (!ud.legL) return;
    ud.phase += dt * speed * 4.5;
    const swing = Math.sin(ud.phase) * 0.52;
    ud.legL.rotation.x = swing;
    ud.legR.rotation.x = -swing;
    ud.armL.rotation.x = -swing * 0.75;
    ud.armR.rotation.x = swing * 0.75;
  }
}
