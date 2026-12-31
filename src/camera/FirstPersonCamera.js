/**
 * FirstPersonCamera.js
 * Tactile driver-eye cockpit camera looking straight down Gandhipuram roads
 * with subtle speed FOV kick, gentle road-bob, and steering horizon bank.
 */

export class FirstPersonCamera {
  constructor() {
    this.smoothSteer = 0;
    this.smoothFov = 68;
    this.bumpShake = 0;
  }

  triggerBump(amount = 0.22) {
    this.bumpShake = Math.min(0.45, this.bumpShake + amount);
  }

  update(camera, vehicle, dt = 0.016, elapsedSec = 0) {
    const safeDt = Math.min(dt, 0.05);
    const fwdX = -Math.sin(vehicle.heading);
    const fwdZ = -Math.cos(vehicle.heading);
    const rightX = Math.cos(vehicle.heading);
    const rightZ = -Math.sin(vehicle.heading);

    this.smoothSteer += (vehicle.steerAngle - this.smoothSteer) * Math.min(1, safeDt * 7);
    this.bumpShake = Math.max(0, this.bumpShake - safeDt * 1.4);

    const speedAbs = Math.abs(vehicle.speed);
    const bobY = speedAbs > 0.5 ? Math.sin(elapsedSec * (9 + speedAbs * 0.6)) * Math.min(0.025, speedAbs * 0.002) : 0;
    const shakeX = this.bumpShake > 0 ? Math.sin(elapsedSec * 52) * this.bumpShake * 0.14 : 0;
    const shakeY = this.bumpShake > 0 ? Math.cos(elapsedSec * 46) * this.bumpShake * 0.1 : 0;

    // Position slightly forward of A-pillars so the real road fills the windshield cleanly
    camera.position.set(
      vehicle.x + fwdX * 0.35 + rightX * shakeX,
      vehicle.y + 1.32 + bobY + shakeY,
      vehicle.z + fwdZ * 0.35 + rightZ * shakeX
    );

    const lookAhead = 28;
    camera.lookAt(
      vehicle.x + fwdX * lookAhead - rightX * (this.smoothSteer * 3.5),
      vehicle.y + 1.18 + bobY * 0.5,
      vehicle.z + fwdZ * lookAhead - rightZ * (this.smoothSteer * 3.5)
    );

    // Subtle speed FOV expansion for juicy sense of auto velocity
    const targetFov = 68 + Math.min(7, speedAbs * 0.38);
    if (Math.abs(this.smoothFov - targetFov) > 0.05) {
      this.smoothFov += (targetFov - this.smoothFov) * Math.min(1, safeDt * 5);
      camera.fov = this.smoothFov;
      camera.updateProjectionMatrix();
    }
  }
}
