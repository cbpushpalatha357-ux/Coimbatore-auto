/**
 * CameraManager.js
 * Defaults to First-Person Cockpit view (matching Mumbai Auto) on play start,
 * with smooth toggle to Third-Person chase view via C key.
 */

import { ThirdPersonCamera } from './ThirdPersonCamera.js';
import { FirstPersonCamera } from './FirstPersonCamera.js';

export class CameraManager {
  constructor(camera) {
    this.camera = camera;
    this.mode = 'first'; // 'first' | 'third' | 'menu'
    this.thirdPerson = new ThirdPersonCamera();
    this.firstPerson = new FirstPersonCamera();
    this.menuAngle = 0;
  }

  toggle() {
    this.mode = this.mode === 'first' ? 'third' : 'first';
    if (this.mode === 'third') this.thirdPerson.initialized = false;
    return this.mode;
  }

  setMode(mode) {
    this.mode = mode;
    if (mode === 'third') this.thirdPerson.initialized = false;
  }

  update(vehicle, dt, buildingLoader = null, elapsedSec = 0) {
    if (this.mode === 'menu') {
      // Sweeping golden-hour view along Cross Cut Road showcasing the Coimbatore auto
      this.menuAngle += dt * 0.14;
      const dist = 10.5;
      this.camera.position.set(
        vehicle.x + Math.cos(this.menuAngle + 1.1) * dist,
        vehicle.y + 3.6 + Math.sin(this.menuAngle * 0.7) * 0.6,
        vehicle.z + Math.sin(this.menuAngle + 1.1) * dist
      );
      this.camera.lookAt(vehicle.x, vehicle.y + 1.4, vehicle.z);
      if (Math.abs(this.camera.fov - 60) > 0.2) {
        this.camera.fov = 60;
        this.camera.updateProjectionMatrix();
      }
      return;
    }

    if (this.mode === 'first') {
      this.firstPerson.update(this.camera, vehicle, dt, elapsedSec);
    } else {
      if (Math.abs(this.camera.fov - 64) > 0.2) {
        this.camera.fov = 64;
        this.camera.updateProjectionMatrix();
      }
      this.thirdPerson.update(this.camera, vehicle, dt, buildingLoader);
    }
  }
}
