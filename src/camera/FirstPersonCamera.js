/**
 * FirstPersonCamera.js
 * Clean, unobstructed driver-eye cockpit camera looking squarely down the road
 * over the straight-aligned dashboard, fare meter, and handlebars.
 */

export class FirstPersonCamera {
  update(camera, vehicle) {
    const fwdX = -Math.sin(vehicle.heading);
    const fwdZ = -Math.cos(vehicle.heading);

    // Slightly forward & lower than roof crossbar so windshield fills cleanly & road ahead is wide open
    camera.position.set(
      vehicle.x + fwdX * 0.22,
      vehicle.y + 1.24,
      vehicle.z + fwdZ * 0.22
    );
    camera.lookAt(
      vehicle.x + fwdX * 26,
      vehicle.y + 1.15,
      vehicle.z + fwdZ * 26
    );
  }
}
