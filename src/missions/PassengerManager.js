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

  showPickup(x, z) {
    const y = this.terrain.sampleHeight(x, z);
    this.hideAll();
    this.pickupRing.position.set(x, y + 0.24, z);
    this.pickupBeam.position.set(x, y + 14.2, z);
    this.waitingNpc.position.set(x + 2.2, y + 0.12, z);
    this.pickupRing.visible = true;
    this.pickupBeam.visible = true;
    this.waitingNpc.visible = true;
  }

  showDropoff(x, z) {
    const y = this.terrain.sampleHeight(x, z);
    this.hideAll();
    this.dropoffRing.position.set(x, y + 0.24, z);
    this.dropoffBeam.position.set(x, y + 16.2, z);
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
