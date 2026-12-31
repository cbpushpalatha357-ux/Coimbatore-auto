/**
 * PassengerManager.js
 * Visualizes waiting passengers + glowing emerald pickup / amber drop-off rings
 * directly on real Gandhipuram landmark spots.
 */

import * as THREE from 'three';
import { CharacterGenerator } from '../procedural/CharacterGenerator.js';

export class PassengerManager {
  constructor(terrain) {
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.group.name = 'mission-markers';

    this.pickupRing = new THREE.Mesh(
      new THREE.RingGeometry(3.4, 4.2, 28),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, side: THREE.DoubleSide, transparent: true, opacity: 0.9 })
    );
    this.pickupRing.rotation.x = -Math.PI / 2;

    this.pickupBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.65, 2.2, 28, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false })
    );

    this.dropoffRing = new THREE.Mesh(
      new THREE.RingGeometry(4.0, 5.0, 28),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, side: THREE.DoubleSide, transparent: true, opacity: 0.92 })
    );
    this.dropoffRing.rotation.x = -Math.PI / 2;

    this.dropoffBeam = new THREE.Mesh(
      new THREE.CylinderGeometry(0.85, 2.6, 32, 16, 1, true),
      new THREE.MeshBasicMaterial({ color: 0xf59e0b, transparent: true, opacity: 0.24, side: THREE.DoubleSide, depthWrite: false })
    );

    this.waitingNpc = CharacterGenerator.createPedestrian(2);
    this.group.add(this.pickupRing, this.pickupBeam, this.dropoffRing, this.dropoffBeam, this.waitingNpc);
    this.hideAll();
  }

  hideAll() {
    this.pickupRing.visible = false;
    this.pickupBeam.visible = false;
    this.dropoffRing.visible = false;
    this.dropoffBeam.visible = false;
    this.waitingNpc.visible = false;
  }

  showPickup(x, z, pedX = null, pedZ = null, lookYaw = 0) {
    const y = this.terrain.sampleHeight(x, z);
    const wx = pedX !== null ? pedX : x + 3.2;
    const wz = pedZ !== null ? pedZ : z;
    const wy = this.terrain.sampleHeight(wx, wz);
    this.hideAll();
    this.pickupRing.position.set(x, y + 0.22, z);
    this.pickupBeam.position.set(wx, wy + 14.2, wz);
    this.waitingNpc.position.set(wx, wy + 0.18, wz);
    this.waitingNpc.rotation.y = lookYaw;
    this.pickupRing.visible = true;
    this.pickupBeam.visible = true;
    this.waitingNpc.visible = true;
  }

  showDropoff(x, z, curbX = null, curbZ = null) {
    const rx = curbX !== null ? curbX : x;
    const rz = curbZ !== null ? curbZ : z;
    const y = this.terrain.sampleHeight(rx, rz);
    this.hideAll();
    this.dropoffRing.position.set(rx, y + 0.22, rz);
    this.dropoffBeam.position.set(rx, y + 16.2, rz);
    this.dropoffRing.visible = true;
    this.dropoffBeam.visible = true;
  }

  update(elapsedSec) {
    const pulse = 1 + Math.sin(elapsedSec * 4.5) * 0.08;
    if (this.pickupRing.visible) {
      this.pickupRing.scale.setScalar(pulse);
      if (this.waitingNpc.userData?.armR) {
        // Waving right arm to flag the auto!
        this.waitingNpc.userData.armR.rotation.z = -2.4 + Math.sin(elapsedSec * 7) * 0.35;
      }
    }
    if (this.dropoffRing.visible) {
      this.dropoffRing.scale.setScalar(pulse);
    }
  }
}
