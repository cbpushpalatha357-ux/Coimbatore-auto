/**
 * CameraManager.js
 * Switches smoothly between Third-Person chase and First-Person cockpit views (C key).
 */

import { ThirdPersonCamera } from './ThirdPersonCamera.js';
import { FirstPersonCamera } from './FirstPersonCamera.js';

export class CameraManager {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'third'; // 'third' | 'first' | 'menu'
    this.thirdPerson = new ThirdPersonCamera();
    this.firstPerson = new FirstPersonCamera();
    this.menuAngle = 0;
  }

  toggle() {
    this.mode = this.mode === 'third' ? 'first' : 'third';
    if (this.mode === 'third') this.thirdPerson.initialized = false;
    return this.mode;
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'third') this.thirdPerson.initialized = false;
  }

  update(vehicle, dt, buildingLoader = null) {
    if (this.mode === 'menu') {
      // Sweeping scenic orbit over the player auto on Cross Cut Road / Town Bus Stand
      this.menuAngle += dt * 0.16;
      const dist = 14;
      this.camera.position.set(
        vehicle.x + Math.cos(this.menuAngle) * dist,
        vehicle.y + 6.4 + Math.sin(this.menuAngle * 0.7) * 1.1,
        vehicle.z + Math.sin(this.menuAngle) * dist
      );
      this.camera.lookAt(vehicle.x, vehicle.y + 1.5, vehicle.z);
      return;
    }

    if (this.mode === 'first') {
      this.firstPerson.update(this.camera, vehicle);
    } else {
      this.thirdPerson.update(this.camera, vehicle, dt, buildingLoader);
    }
  }
}
