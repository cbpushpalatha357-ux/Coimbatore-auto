/**
 * VehiclePhysics.js
 * Responsive arcade-sim 3-wheeler auto-rickshaw physics in metric units (1 unit = 1 m).
 * Feels nimble like a real Coimbatore auto turning tight Gandhipuram corners without flipping!
 */

export class VehiclePhysics {
  constructor() {
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.heading = 0; // radians; 0 faces -Z (North)
    this.speed = 0;   // m/s (positive forward, negative reverse)
    this.steerAngle = 0;

    // Tuned auto-rickshaw envelope
    this.maxForwardSpeed = 16.5; // ~59 km/h (city auto top speed)
    this.maxReverseSpeed = -5.2;
    this.accelRate = 8.4;
    this.brakeRate = 16.0;
    this.handbrakeRate = 24.0;
    this.drag = 1.65;
    this.wheelBase = 2.0;
    this.maxSteer = 0.68;
    this.radius = 1.15;
    this.collided = false;
  }

  reset(x, y, z, heading = 0) {
    this.x = x;
    this.y = y;
    this.z = z;
    this.heading = heading;
    this.speed = 0;
    this.steerAngle = 0;
    this.collided = false;
  }

  step(dt, input, terrain, buildingLoader, localBounds) {
    const safeDt = Math.min(dt, 0.05);

    // Steering response
    const targetSteer = (input.left ? 1 : 0) - (input.right ? 1 : 0);
    const speedFactor = 1.0 - Math.min(0.45, Math.abs(this.speed) / 28);
    this.steerAngle += (targetSteer * this.maxSteer * speedFactor - this.steerAngle) * Math.min(1, safeDt * 10);

    // Longitudinal acceleration / braking / reverse
    if (input.handbrake) {
      if (Math.abs(this.speed) < this.handbrakeRate * safeDt) this.speed = 0;
      else this.speed -= Math.sign(this.speed) * this.handbrakeRate * safeDt;
    } else if (input.throttle) {
      this.speed += this.accelRate * safeDt;
    } else if (input.brake) {
      if (this.speed > 0.3) this.speed -= this.brakeRate * safeDt;
      else this.speed -= this.accelRate * 0.65 * safeDt;
    } else {
      // Natural engine braking & rolling drag
      const d = this.drag * (1 + Math.abs(this.speed) * 0.08) * safeDt;
      if (Math.abs(this.speed) <= d) this.speed = 0;
      else this.speed -= Math.sign(this.speed) * d;
    }

    this.speed = Math.max(this.maxReverseSpeed, Math.min(this.maxForwardSpeed, this.speed));

    // Bicycle model yaw integration
    if (Math.abs(this.speed) > 0.05) {
      const angVel = (this.speed / this.wheelBase) * Math.tan(this.steerAngle);
      this.heading += angVel * safeDt;
    }

    // Move along local -Z forward vector
    const fwdX = -Math.sin(this.heading);
    const fwdZ = -Math.cos(this.heading);
    let nextX = this.x + fwdX * this.speed * safeDt;
    let nextZ = this.z + fwdZ * this.speed * safeDt;

    // Keep inside Gandhipuram map boundary (gentle stop)
    const pad = 12;
    if (localBounds) {
      nextX = Math.max(localBounds.minX + pad, Math.min(localBounds.maxX - pad, nextX));
      nextZ = Math.max(localBounds.minZ + pad, Math.min(localBounds.maxZ - pad, nextZ));
    }

    // Collision resolution against real OSM building footprints (tangent slide, never dead-stop scrape!)
    const col = buildingLoader.resolveCircle(nextX, nextZ, 0.88);
    this.collided = col.hit;
    if (col.hit) {
      const px = col.x - nextX;
      const pz = col.z - nextZ;
      const pl = Math.hypot(px, pz) || 1;
      const headOn = -(fwdX * (px / pl) + fwdZ * (pz / pl));
      // Only brake strongly if driving head-on into a building; glide along side scrapes
      if (headOn > 0.55) this.speed *= 0.45;
      else if (headOn > 0.1) this.speed *= 0.88;
      nextX = col.x;
      nextZ = col.z;
    }

    this.x = nextX;
    this.z = nextZ;
    this.y = terrain.sampleHeight(this.x, this.z) + 0.08;
  }

  getSpeedKmh() {
    return Math.round(Math.abs(this.speed) * 3.6);
  }

  getGear() {
    if (Math.abs(this.speed) < 0.2) return 'N';
    return this.speed > 0 ? 'D' : 'R';
  }
}
