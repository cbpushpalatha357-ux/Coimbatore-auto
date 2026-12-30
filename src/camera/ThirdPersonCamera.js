/**
 * ThirdPersonCamera.js
 * Smooth chase camera behind the yellow-and-black auto-rickshaw.
 */

import * as THREE from 'three';

export class ThirdPersonCamera {
  constructor() {
    this.offsetBack = 7.4;
    this.offsetUp = 3.55;
    this.lookAhead = 5.5;
    this.currentPos = new THREE.Vector3();
    this.currentLook = new THREE.Vector3();
    this.initialized = false;
  }

  update(camera, vehicle, dt) {
    const fwdX = -Math.sin(vehicle.heading);
    const fwdZ = -Math.cos(vehicle.heading);

    const desiredPos = new THREE.Vector3(
      vehicle.x - fwdX * this.offsetBack,
      vehicle.y + this.offsetUp,
      vehicle.z - fwdZ * this.offsetBack
    );
    const desiredLook = new THREE.Vector3(
      vehicle.x + fwdX * this.lookAhead,
      vehicle.y + 1.35,
      vehicle.z + fwdZ * this.lookAhead
    );

    if (!this.initialized) {
      this.currentPos.copy(desiredPos);
      this.currentLook.copy(desiredLook);
      this.initialized = true;
    } else {
      const alpha = Math.min(1, dt * 6.5);
      this.currentPos.lerp(desiredPos, alpha);
      this.currentLook.lerp(desiredLook, Math.min(1, dt * 9.0));
    }

    camera.position.copy(this.currentPos);
    camera.lookAt(this.currentLook);
  }
}
