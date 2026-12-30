/**
 * FirstPersonCamera.js
 * Driver-eye cockpit camera inside the Gandhipuram auto-rickshaw (looking over the
 * handlebars, fare meter, and curved windshield!).
 */

import * as THREE from 'three';

export class FirstPersonCamera {
  update(camera, vehicle) {
    const fwdX = -Math.sin(vehicle.heading);
    const fwdZ = -Math.cos(vehicle.heading);

    camera.position.set(
      vehicle.x + fwdX * 0.05,
      vehicle.y + 1.34,
      vehicle.z + fwdZ * 0.05
    );
    camera.lookAt(
      vehicle.x + fwdX * 18,
      vehicle.y + 1.24,
      vehicle.z + fwdZ * 18
    );
  }
}
