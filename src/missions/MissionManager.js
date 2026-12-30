/**
 * MissionManager.js
 * Coordinates real-world Gandhipuram passenger pickup & drop-off missions:
 *   waiting_pickup -> carrying_passenger -> payout -> next ride!
 */

import { FareSystem } from './FareSystem.js';

export class MissionManager {
  constructor(locations, roadNetwork, passengerManager, saveSystem, onEvent) {
    this.roadNetwork = roadNetwork;
    this.passengerManager = passengerManager;
    this.saveSystem = saveSystem;
    this.onEvent = onEvent;

    // Snap every landmark mission stop cleanly onto the nearest drivable road!
    this.stops = locations.map((loc) => {
      const snap = roadNetwork.findNearestRoad(loc.x, loc.z, 90);
      return {
        ...loc,
        x: snap ? snap.px : loc.x,
        z: snap ? snap.pz : loc.z
      };
    });

    this.state = 'waiting_pickup'; // 'waiting_pickup' | 'carrying'
    this.pickup = null;
    this.dropoff = null;
    this.tripDistM = 0;
    this.tripElapsedSec = 0;
    this.lastX = null;
    this.lastZ = null;
    this.spawnNextRide();
  }

  spawnNextRide(excludeId = null) {
    if (this.stops.length < 2) return;
    const candidates = this.stops.filter((s) => s.id !== excludeId);
    const pickup = candidates[Math.floor(Math.random() * candidates.length)];
    const dropPool = this.stops.filter((s) => s.id !== pickup.id && Math.hypot(s.x - pickup.x, s.z - pickup.z) > 120);
    const dropoff = dropPool[Math.floor(Math.random() * dropPool.length)] || this.stops.find((s) => s.id !== pickup.id);

    this.pickup = pickup;
    this.dropoff = dropoff;
    this.state = 'waiting_pickup';
    this.tripDistM = 0;
    this.tripElapsedSec = 0;
    this.lastX = null;
    this.lastZ = null;
    this.passengerManager.showPickup(pickup.x, pickup.z);
  }

  getActiveTarget() {
    return this.state === 'waiting_pickup' ? this.pickup : this.dropoff;
  }

  update(dt, elapsedSec, vehicle, autoMesh, controller) {
    this.passengerManager.update(elapsedSec);
    const target = this.getActiveTarget();
    if (!target) return;

    // Update floating roof chevron arrow on the player auto-rickshaw
    if (autoMesh.roofArrow) {
      autoMesh.roofArrow.visible = true;
      autoMesh.roofArrow.material.color.setHex(this.state === 'waiting_pickup' ? 0x22c55e : 0xf59e0b);
      const dx = target.x - vehicle.x;
      const dz = target.z - vehicle.z;
      const worldAngle = Math.atan2(-dx, -dz);
      autoMesh.roofArrow.rotation.y = worldAngle - vehicle.heading;
      autoMesh.roofArrow.position.y = 2.55 + Math.sin(elapsedSec * 4) * 0.1;
    }

    const distToTarget = Math.hypot(vehicle.x - target.x, vehicle.z - target.z);

    if (this.state === 'waiting_pickup') {
      if (distToTarget < 9.5 && Math.abs(vehicle.speed) < 5.0) {
        this.state = 'carrying';
        this.tripDistM = 0;
        this.tripElapsedSec = 0;
        this.lastX = vehicle.x;
        this.lastZ = vehicle.z;
        autoMesh.setHasPassenger(true);
        this.passengerManager.showDropoff(this.dropoff.x, this.dropoff.z);
        controller.playChime(true);
        if (this.onEvent) {
          this.onEvent({ type: 'pickup', pickup: this.pickup, dropoff: this.dropoff });
        }
      }
      return;
    }

    // Carrying passenger — run fare meter
    this.tripElapsedSec += dt;
    if (this.lastX !== null) {
      this.tripDistM += Math.hypot(vehicle.x - this.lastX, vehicle.z - this.lastZ);
    }
    this.lastX = vehicle.x;
    this.lastZ = vehicle.z;

    if (distToTarget < 10.5 && Math.abs(vehicle.speed) < 6.0) {
      const fare = FareSystem.calculateFare(this.tripDistM, this.tripElapsedSec);
      this.saveSystem.recordRide(fare.total, this.tripDistM);
      autoMesh.setHasPassenger(false);
      controller.playChime(true);
      const finishedDrop = this.dropoff;
      this.spawnNextRide(finishedDrop.id);
      if (this.onEvent) {
        this.onEvent({ type: 'dropoff', dropoff: finishedDrop, fare, nextPickup: this.pickup });
      }
    }
  }

  getHudState(vehicle) {
    const target = this.getActiveTarget();
    const dist = target ? Math.round(Math.hypot(vehicle.x - target.x, vehicle.z - target.z)) : 0;
    return {
      state: this.state,
      targetName: target ? target.name : '',
      targetTa: target ? target.ta : '',
      distanceM: dist,
      meterFare: this.state === 'carrying' ? FareSystem.calculateFare(this.tripDistM, 0).baseFare : 0
    };
  }
}
