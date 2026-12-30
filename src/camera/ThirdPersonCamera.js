/**
 * ThirdPersonCamera.js
 * Smooth chase camera with building-clearance pull-in so narrow Gandhipuram
 * side streets never clip behind walls.
 */

import * as THREE from 'three';

export class ThirdPersonCamera {
  constructor() {
    this.offsetBack = 6.8;
    this.offsetUp = 3.05;
    this.lookAhead = 8.0;
    this.currentPos = new THREE.Vector3();
    this.currentLook = new THREE.Vector3();
    this.initialized = false;
  }

  update(camera, vehicle, dt, buildingLoader = null) {
    const fwdX = -Math.sin(vehicle.heading);
    const fwdZ = -Math.cos(vehicle.heading);

    // Dynamic pullback check against nearby buildings (prevents wall clipping on narrow lanes)
    let backDist = this.offsetBack;
    if (buildingLoader) {
      for (const dist of [6.8, 5.4, 4.2, 3.2]) {
        const cx = vehicle.x - fwdX * dist;
        const cz = vehicle.z - fwdZ * dist;
        if (!buildingLoader.resolveCircle(cx, cz, 0.85).hit) {
          backDist = dist;
          break;
        }
        backDist = dist;
      }
    }

    const desiredPos = new THREE.Vector3(
      vehicle.x - fwdX * backDist,
      vehicle.y + this.offsetUp,
      vehicle.z - fwdZ * backDist
    );
    const desiredLook = new THREE.Vector3(
      vehicle.x + fwdX * this.lookAhead,
      vehicle.y + 1.32,
      vehicle.z + fwdZ * this.lookAhead
    );

    if (!this.initialized) {
      this.currentPos.copy(desiredPos);
      this.currentLook.copy(desiredLook);
      this.initialized = true;
    } else {
      const alpha = Math.min(1, dt * 7.5);
      this.currentPos.lerp(desiredPos, alpha);
      this.currentLook.lerp(desiredLook, Math.min(1, dt * 10.0));
    }

    camera.position.copy(this.currentPos);
    camera.lookAt(this.currentLook);
  }
}
