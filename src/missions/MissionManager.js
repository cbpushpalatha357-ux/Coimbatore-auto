/**
 * MissionManager.js
 * Mumbai-Auto-style passenger mission flow over real Gandhipuram OSM roads:
 *   waiting_pickup (floating Tamil/English destination choices + yellow chevron route)
 *   -> carrying (mood meter, live fare meter, passenger banter, bump reaction)
 *   -> payout (+₹20 smooth-ride no-bump bonus!) -> next ride!
 */

import { FareSystem } from './FareSystem.js';
import { findRoadRoute, computeRouteLength } from '../geo/RoutePlanner.js';
import {
  PASSENGERS,
  AMBIENT_LINES,
  BUMP_LINES,
  SMOOTH_LINES,
  DROPOFF_LINES,
  pickRandom,
  formatShiftClock,
  formatCountdown
} from './DialogueBank.js';

export class MissionManager {
  constructor(locations, roadNetwork, passengerManager, saveSystem, onEvent) {
    this.roadNetwork = roadNetwork;
    this.passengerManager = passengerManager;
    this.saveSystem = saveSystem;
    this.onEvent = onEvent;

    // Snap every landmark stop cleanly: centerline for A* routing, left curb for stopping, raised left sidewalk for waiting customer!
    this.stops = locations.map((loc) => {
      const snap = roadNetwork.findNearestRoad(loc.x, loc.z, 90);
      if (!snap) {
        return { ...loc, curbX: loc.x, curbZ: loc.z, pedX: loc.x + 2.5, pedZ: loc.z, lookYaw: 0 };
      }
      const roadW = snap.road?.widthM || 10;
      // Indian left-hand side: left normal = (dirZ, -dirX)
      const lx = snap.dirZ;
      const lz = -snap.dirX;
      const curbOff = Math.max(1.8, roadW * 0.5 - 1.7);
      const pedOff = roadW * 0.5 + 1.15;
      return {
        ...loc,
        x: snap.px,
        z: snap.pz,
        curbX: snap.px + lx * curbOff,
        curbZ: snap.pz + lz * curbOff,
        pedX: snap.px + lx * pedOff,
        pedZ: snap.pz + lz * pedOff,
        lookYaw: Math.atan2(-lx, -lz) // customer stands on sidewalk facing INTO the road toward auto!
      };
    });

    this.state = 'waiting_pickup'; // 'waiting_pickup' | 'carrying'
    this.pickup = null;
    this.dropoff = null;
    this.destinationOptions = [];
    this.passenger = PASSENGERS[0];
    this.passengerIdx = 0;

    this.tripDistM = 0;
    this.tripElapsedSec = 0;
    this.lastX = null;
    this.lastZ = null;

    // Shift clock & passenger comfort tracking (Mumbai Auto feel!)
    this.shiftDurationSec = 510; // 8:30 shift countdown
    this.shiftElapsedSec = 0;
    this.mood = 100;
    this.bumps = 0;
    this.bumpCooldown = 0;
    this.smoothLineTimer = 0;
    this.subtitle = AMBIENT_LINES[0];
    this.subtitleSpeaker = '';
    this.subtitleTimer = 8;

    // Live shortest-path route waypoints on real OSM roads
    this.routePoints = [];
    this.routeDistM = 0;
    this.routeRefreshTimer = 0;
    this.routeChanged = true;

    this.spawnNextRide();
  }

  _estimateFare(distM) {
    return Math.max(25, Math.round(25 + (distM / 1000) * 18));
  }

  spawnNextRide(excludeId = null, preferredPickupX = null, preferredPickupZ = null, preferredHeading = null) {
    if (this.stops.length < 2) return;
    let candidates = this.stops.filter((s) => s.id !== excludeId);

    let pickup;
    if (preferredPickupX !== null && preferredPickupZ !== null) {
      const fx = preferredHeading !== null ? -Math.sin(preferredHeading) : 0;
      const fz = preferredHeading !== null ? -Math.cos(preferredHeading) : 0;
      // Score candidates by REAL A* road route distance + forward heading preference (avoids one-way 2.4km U-turns!)
      const scored = candidates
        .map((s) => {
          const crow = Math.hypot(s.x - preferredPickupX, s.z - preferredPickupZ);
          if (crow > 420) return { s, crow, routeLen: crow * 1.4, dot: 0 };
          const pts = findRoadRoute(this.roadNetwork, preferredPickupX, preferredPickupZ, s.x, s.z);
          const routeLen = computeRouteLength(pts) || crow;
          const dot = preferredHeading !== null && crow > 1
            ? ((s.x - preferredPickupX) / crow) * fx + ((s.z - preferredPickupZ) / crow) * fz
            : 0;
          return { s, crow, routeLen, dot };
        })
        .sort((a, b) => a.routeLen - b.routeLen);

      const aheadNear = scored.find((c) => c.routeLen >= 70 && c.routeLen <= 340 && c.dot > 0.15);
      const anyNear = scored.find((c) => c.routeLen >= 55 && c.routeLen <= 420);
      pickup = (aheadNear || anyNear || scored[0]).s;
    } else {
      pickup = candidates[Math.floor(Math.random() * candidates.length)];
    }

    // Choose drop-offs by REAL A* route length (aiming for easy, fun 240–850m Gandhipuram rides!)
    const dropScored = this.stops
      .filter((s) => s.id !== pickup.id)
      .map((s) => {
        const crow = Math.hypot(s.x - pickup.x, s.z - pickup.z);
        if (crow > 900 || crow < 90) return { s, crow, routeLen: crow * 1.5 };
        const pts = findRoadRoute(this.roadNetwork, pickup.x, pickup.z, s.x, s.z);
        return { s, crow, routeLen: computeRouteLength(pts) || crow };
      })
      .sort((a, b) => Math.abs(a.routeLen - 480) - Math.abs(b.routeLen - 480));

    const idealDrops = dropScored.filter((d) => d.routeLen >= 220 && d.routeLen <= 850);
    const chosenPool = idealDrops.length >= 1 ? idealDrops : dropScored;
    const choices = chosenPool.slice(0, 3).map((d) => d.s);

    this.destinationOptions = chosenPool.slice(0, 3).map((d) => ({
      ...d.s,
      km: (d.routeLen / 1000).toFixed(1),
      estFare: this._estimateFare(d.routeLen)
    }));

    this.pickup = pickup;
    this.dropoff = choices[0];
    this.passenger = PASSENGERS[this.passengerIdx % PASSENGERS.length];
    this.passengerIdx++;

    this.state = 'waiting_pickup';
    this.tripDistM = 0;
    this.tripElapsedSec = 0;
    this.mood = 100;
    this.bumps = 0;
    this.lastX = null;
    this.lastZ = null;
    this.routeChanged = true;
    this.routeRefreshTimer = 0;

    this.passengerManager.showPickup(
      pickup.curbX ?? pickup.x,
      pickup.curbZ ?? pickup.z,
      pickup.pedX,
      pickup.pedZ,
      pickup.lookYaw || 0
    );
    if (this.onEvent) {
      this.onEvent({ type: 'new_ride', pickup, passenger: this.passenger, options: this.destinationOptions });
    }
  }

  getActiveTarget() {
    return this.state === 'waiting_pickup' ? this.pickup : this.dropoff;
  }

  registerBump(severity = 1) {
    if (this.bumpCooldown > 0) return false;
    this.bumpCooldown = 1.6;
    if (this.state === 'carrying') {
      this.bumps++;
      this.mood = Math.max(15, this.mood - Math.round(14 * severity));
      this.subtitleSpeaker = this.passenger.name;
      this.subtitle = pickRandom(BUMP_LINES);
      this.subtitleTimer = 4.5;
    }
    return true;
  }

  _recomputeRoute(vehicle) {
    const target = this.getActiveTarget();
    if (!target) {
      this.routePoints = [];
      this.routeDistM = 0;
      return;
    }
    this.routePoints = findRoadRoute(this.roadNetwork, vehicle.x, vehicle.z, target.x, target.z);
    this.routeDistM = computeRouteLength(this.routePoints);
    this.routeChanged = true;
  }

  consumeRouteChanged() {
    const changed = this.routeChanged;
    this.routeChanged = false;
    return changed;
  }

  update(dt, elapsedSec, vehicle, autoMesh, controller) {
    this.passengerManager.update(elapsedSec);
    this.shiftElapsedSec += dt;
    if (this.bumpCooldown > 0) this.bumpCooldown -= dt;

    if (this.subtitleTimer > 0) {
      this.subtitleTimer -= dt;
      if (this.subtitleTimer <= 0) {
        if (this.state === 'carrying' && Math.abs(vehicle.speed) > 4) {
          this.subtitleSpeaker = this.passenger.name;
          this.subtitle = pickRandom(SMOOTH_LINES);
        } else {
          this.subtitleSpeaker = '';
          this.subtitle = pickRandom(AMBIENT_LINES);
        }
        this.subtitleTimer = 7.5;
      }
    }

    const target = this.getActiveTarget();
    if (!target) return;

    // Periodically refresh real OSM road route as player drives
    this.routeRefreshTimer -= dt;
    if (this.routeRefreshTimer <= 0 || this.routePoints.length < 2) {
      this._recomputeRoute(vehicle);
      this.routeRefreshTimer = 2.4;
    }

    // Update subtle roof arrow for 3rd-person view
    if (autoMesh.roofArrow) {
      autoMesh.roofArrow.visible = true;
      autoMesh.roofArrow.material.color.setHex(this.state === 'waiting_pickup' ? 0xfacc15 : 0x22c55e);
      const dx = target.x - vehicle.x;
      const dz = target.z - vehicle.z;
      const worldAngle = Math.atan2(-dx, -dz);
      autoMesh.roofArrow.rotation.y = worldAngle - vehicle.heading;
      autoMesh.roofArrow.position.y = 2.55 + Math.sin(elapsedSec * 4) * 0.1;
    }

    const distToTarget = Math.hypot(vehicle.x - target.x, vehicle.z - target.z);
    const distToCurb = Math.hypot(vehicle.x - (target.curbX ?? target.x), vehicle.z - (target.curbZ ?? target.z));

    if (this.state === 'waiting_pickup') {
      if (Math.min(distToTarget, distToCurb) < 13.5 && Math.abs(vehicle.speed) < 6.5) {
        this.state = 'carrying';
        this.tripDistM = 0;
        this.tripElapsedSec = 0;
        this.mood = 100;
        this.bumps = 0;
        this.lastX = vehicle.x;
        this.lastZ = vehicle.z;
        this.subtitleSpeaker = this.passenger.name;
        this.subtitle = this.passenger.line;
        this.subtitleTimer = 6.5;
        autoMesh.setHasPassenger(true);
        this.passengerManager.showDropoff(
          this.dropoff.x,
          this.dropoff.z,
          this.dropoff.curbX ?? this.dropoff.x,
          this.dropoff.curbZ ?? this.dropoff.z
        );
        this._recomputeRoute(vehicle);
        controller.playChime(true);
        if (this.onEvent) {
          this.onEvent({ type: 'pickup', pickup: this.pickup, dropoff: this.dropoff, passenger: this.passenger });
        }
      }
      return;
    }

    // Carrying passenger — run fare meter & gradual mood recovery on smooth driving
    this.tripElapsedSec += dt;
    if (this.lastX !== null) {
      this.tripDistM += Math.hypot(vehicle.x - this.lastX, vehicle.z - this.lastZ);
    }
    this.lastX = vehicle.x;
    this.lastZ = vehicle.z;

    if (Math.abs(vehicle.speed) > 2 && this.bumpCooldown <= 0) {
      this.smoothLineTimer += dt;
      if (this.smoothLineTimer > 1.2) {
        this.mood = Math.min(100, this.mood + 1);
        this.smoothLineTimer = 0;
      }
    }

    if (distToTarget < 12.0 && Math.abs(vehicle.speed) < 6.5) {
      const baseFareObj = FareSystem.calculateFare(Math.max(this.tripDistM, 180), this.tripElapsedSec);
      const smoothBonus = this.bumps === 0 ? 20 : 0;
      const total = baseFareObj.total + smoothBonus;
      const fare = { ...baseFareObj, smoothBonus, total };

      this.saveSystem.recordRide(total, this.tripDistM);
      autoMesh.setHasPassenger(false);
      controller.playChime(true);

      this.subtitleSpeaker = this.passenger.name;
      this.subtitle = `${pickRandom(DROPOFF_LINES)}${smoothBonus ? ' (+₹20 no-bump tip!)' : ''}`;
      this.subtitleTimer = 6.0;

      const finishedDrop = this.dropoff;
      this.spawnNextRide(finishedDrop.id, vehicle.x, vehicle.z);
      this._recomputeRoute(vehicle);
      if (this.onEvent) {
        this.onEvent({ type: 'dropoff', dropoff: finishedDrop, fare, nextPickup: this.pickup });
      }
    }
  }

  getHudState(vehicle) {
    const target = this.getActiveTarget();
    const crowDist = target ? Math.round(Math.hypot(vehicle.x - target.x, vehicle.z - target.z)) : 0;
    const displayDistM = this.routeDistM > crowDist && this.routeDistM < 5000 ? Math.round(this.routeDistM) : crowDist;
    const liveMeterFare = this.state === 'carrying'
      ? Math.max(25, FareSystem.calculateFare(this.tripDistM, 0).baseFare)
      : 0;
    const estDropFare = this.destinationOptions[0]?.estFare || 35;

    return {
      state: this.state,
      passengerName: this.passenger.name,
      passengerTa: this.passenger.ta,
      targetName: target ? target.name : '',
      targetTa: target ? target.ta : '',
      dropoffName: this.dropoff ? this.dropoff.name : '',
      dropoffTa: this.dropoff ? this.dropoff.ta : '',
      distanceM: displayDistM,
      crowDistM: crowDist,
      meterFare: liveMeterFare,
      estFare: estDropFare,
      mood: Math.round(this.mood),
      bumps: this.bumps,
      clockStr: formatShiftClock(10, this.shiftElapsedSec + 180),
      countdownStr: formatCountdown(this.shiftDurationSec - this.shiftElapsedSec),
      subtitle: this.subtitle,
      subtitleSpeaker: this.subtitleSpeaker,
      routePoints: this.routePoints
    };
  }
}
