/**
 * TrafficAI.js
 * Rule-abiding AI vehicle controller for Gandhipuram, Coimbatore:
 *   - Uses TRUE physical halfW x halfL footprint bounds (never wide dummy circles!)
 *   - Indian LEFT-hand lane discipline (cycles left, heavy buses/trucks outer slow lane,
 *     cars/autos/bikes cleanly separated across lanes)
 *   - Smooth lateral steering (currentLaneOffset lerps toward target — zero snap teleport!)
 *   - Strict non-crashing headway braking & safe bumper-to-bumper queueing behind leaders
 *   - Strict intersection stop-line obedience (stops BEFORE zebra crossing on RED/AMBER)
 *   - Safe verified overtaking: only switches lane if target lane is clear ahead AND behind
 */

export class TrafficAI {
  constructor(edge, speedMps, type, spec, colorHex, idx) {
    this.edge = edge;
    this.t = Math.random() * Math.max(1, edge.len * 0.85);
    this.targetSpeed = speedMps;
    this.speed = speedMps;
    this.type = type;
    this.spec = spec;
    this.colorHex = colorHex;
    this.idx = idx;
    this.radius = spec.radius || 2.0;
    this.halfW = spec.halfW || Math.max(0.45, Math.min(1.2, this.radius * 0.45));
    this.halfL = spec.halfL || this.radius * 0.95;
    this.laneSlot = (idx % 3) - 1; // -1 (right fast), 0 (center), 1 (left)
    this.hornYieldTimer = 0;
    this.waitTimer = 0;
    this.dodgeOffset = 0;
    this.currentOffset = this._targetLaneOffset();
    this.x = edge.ax + edge.dx * this.t + edge.dz * this.currentOffset;
    this.z = edge.az + edge.dz * this.t - edge.dx * this.currentOffset;
    this.y = 0;
    this.yaw = Math.atan2(edge.dx, edge.dz);
    this.mesh = null;
  }

  _targetLaneOffset() {
    // Indian LEFT-hand traffic: left in XZ right-handed Y-up = (+dz, -dx)
    const yieldExtra = (this.hornYieldTimer > 0 ? 1.15 : 0) + this.dodgeOffset;
    if (this.edge.oneway === 'yes' && this.edge.widthM >= 10) {
      if (this.type === 'tnstc_city_bus' || this.type === 'mofussil_bus' || this.type === 'water_tanker' || this.type === 'cargo_truck') {
        return 2.35 + yieldExtra;
      }
      if (this.type === 'bicycle' || this.type === 'cycle_rickshaw') {
        return 3.55 + yieldExtra;
      }
      // Spread cars/autos/bikes cleanly into 3 non-overlapping 2.5m lanes: +2.6, 0.0, -2.6
      return this.laneSlot * 2.55 + yieldExtra;
    }
    const base = this.type === 'bicycle' || this.type === 'cycle_rickshaw'
      ? Math.min(3.5, this.edge.widthM * 0.38)
      : Math.min(2.65, Math.max(1.45, this.edge.widthM * 0.25));
    return base + yieldExtra;
  }

  // Backward-compatible alias used by spawn helpers
  _laneOffset() {
    return this._targetLaneOffset();
  }

  _isLaneClear(targetOff, activeList) {
    for (let i = 0; i < activeList.length; i++) {
      const other = activeList[i];
      if (other === this) continue;
      const dx = other.x - this.x;
      const dz = other.z - this.z;
      const fwd = dx * this.edge.dx + dz * this.edge.dz;
      const otherLat = dx * this.edge.dz - dz * this.edge.dx + this.currentOffset;
      if (Math.abs(otherLat - targetOff) < this.halfW + other.halfW + 0.65) {
        if (Math.abs(fwd) < this.halfL + other.halfL + 4.2) return false;
      }
    }
    return true;
  }

  reactToHorn(px, pz) {
    const dx = this.x - px;
    const dz = this.z - pz;
    if (dx * dx + dz * dz < 26 * 26) {
      this.hornYieldTimer = 2.4;
      return true;
    }
    return false;
  }

  /** Fast schedule advance for distant itineraries (no player/spacing checks). */
  stepSchedule(dt, roadNetwork, spawnEdges) {
    this.t += this.speed * dt;
    if (this.t >= this.edge.len) {
      const nexts = roadNetwork.getNextEdges(this.edge);
      this.edge = nexts.length > 0
        ? nexts[(this.idx + Math.floor(Math.random() * nexts.length)) % nexts.length]
        : spawnEdges[Math.floor(Math.random() * spawnEdges.length)];
      this.t = 0;
    }
    const offset = this._targetLaneOffset();
    this.currentOffset = offset;
    this.x = this.edge.ax + this.edge.dx * this.t + this.edge.dz * offset;
    this.z = this.edge.az + this.edge.dz * this.t - this.edge.dx * offset;
    this.yaw = Math.atan2(this.edge.dx, this.edge.dz);
  }

  /** Full rule-abiding local update: signals, real OBB headway, safe lane change, zero crashing! */
  stepActive(dt, roadNetwork, terrain, playerX, playerZ, activeList, spawnEdges, signalController = null, elapsedSec = 0) {
    if (this.hornYieldTimer > 0) this.hornYieldTimer = Math.max(0, this.hornYieldTimer - dt);

    let desired = this.targetSpeed;
    let atSignal = false;
    let blockedAhead = false;

    // 1. Live intersection traffic signal obeyance (stops front bumper cleanly before zebra crossing!)
    if (signalController && signalController.shouldStopAtSignal(this.edge, this.t + this.halfL, elapsedSec, 15)) {
      desired = 0;
      atSignal = true;
    }

    // 2. Yield to player auto strictly in our physical lane (never slams sideways into player!)
    const toPX = playerX - this.x;
    const toPZ = playerZ - this.z;
    const pForward = toPX * this.edge.dx + toPZ * this.edge.dz;
    const pLateral = Math.abs(-toPX * this.edge.dz + toPZ * this.edge.dx);
    if (pForward > 0 && pForward < this.halfL + 4.8 && pLateral < this.halfW + 0.95) {
      if (pForward < this.halfL + 2.4) desired = 0;
      else desired = Math.min(desired, 1.5);
      blockedAhead = true;
      // Only dodge left/right if target lane is clear of other AI traffic
      const candidateOff = this._targetLaneOffset() + 1.4;
      if (!atSignal && this.edge.oneway === 'yes' && this._isLaneClear(candidateOff, activeList)) {
        this.dodgeOffset = Math.min(1.5, this.dodgeOffset + dt * 1.4);
      }
    } else if (this.dodgeOffset > 0) {
      this.dodgeOffset = Math.max(0, this.dodgeOffset - dt * 0.8);
    }

    // 3. True physical headway & side-clearance check against ALL nearby AI vehicles (NO crashing or fusing!)
    for (let i = 0; i < activeList.length; i++) {
      const other = activeList[i];
      if (other === this) continue;
      const dx = other.x - this.x;
      const dz = other.z - this.z;
      const fwd = dx * this.edge.dx + dz * this.edge.dz;
      const signedLat = dx * this.edge.dz - dz * this.edge.dx;
      const lat = Math.abs(signedLat);
      const latOverlap = this.halfW + other.halfW + 0.6;
      if (lat >= latOverlap) continue;

      // Soft anti-overlap nudge if two vehicles converged onto the exact same spot
      if (fwd > -0.8 && fwd <= 0.1 && lat < this.halfW + other.halfW + 0.35) {
        if (this.idx > other.idx) {
          desired = 0;
          blockedAhead = true;
        }
        const pushDir = signedLat >= 0 ? -1 : 1;
        this.currentOffset += pushDir * Math.min(0.45, dt * 1.4);
        continue;
      }
      if (fwd <= 0.1) continue; // ignore vehicles cleanly behind

      const minBumpGap = this.halfL + other.halfL + 1.65;
      const followGap = this.halfL + other.halfL + Math.max(3.4, this.speed * 0.65);

      if (fwd <= minBumpGap) {
        // Hard stop: bumper-to-bumper safe queue!
        desired = 0;
        blockedAhead = true;
        break;
      } else if (fwd < followGap) {
        const frac = (fwd - minBumpGap) / Math.max(0.5, followGap - minBumpGap);
        const safeV = Math.min(other.speed * 0.92, this.targetSpeed * frac);
        if (safeV < desired) {
          desired = Math.max(0, safeV);
          blockedAhead = true;
        }
      }
    }

    // 4. Safe verified lane change (only if waiting behind a slower vehicle AND target lane is completely empty!)
    if (!atSignal && blockedAhead && desired < this.targetSpeed * 0.4 && this.edge.oneway === 'yes' && this.edge.widthM >= 10) {
      this.waitTimer += dt;
      if (this.waitTimer > 1.4 && !['tnstc_city_bus', 'mofussil_bus', 'water_tanker', 'cargo_truck', 'bicycle', 'cycle_rickshaw'].includes(this.type)) {
        for (const trySlot of [-1, 0, 1]) {
          if (trySlot === this.laneSlot) continue;
          const off = trySlot * 2.55;
          if (this._isLaneClear(off, activeList)) {
            this.laneSlot = trySlot;
            this.waitTimer = 0;
            break;
          }
        }
      }
    } else {
      this.waitTimer = 0;
    }

    // Smooth deceleration/acceleration — firm brakes so traffic never rear-ends!
    const accel = desired < this.speed ? (desired === 0 ? 10.5 : 6.8) : 3.4;
    this.speed += (desired - this.speed) * Math.min(1, dt * accel);
    if (desired === 0 && this.speed < 0.25) this.speed = 0;
    this.t += this.speed * dt;

    if (this.t >= this.edge.len) {
      const nexts = roadNetwork.getNextEdges(this.edge);
      if (nexts.length > 0) {
        // Prefer forward-aligned continuing lane so buses/cars never whip backward
        const picked = nexts[this.idx % nexts.length];
        const turnDot = this.edge.dx * picked.dx + this.edge.dz * picked.dz;
        this.edge = picked;
        if (turnDot < 0.65) this.speed = Math.min(this.speed, 3.8);
      } else {
        this.edge = spawnEdges[Math.floor(Math.random() * spawnEdges.length)];
      }
      this.t = 0;
    }

    // Smooth lateral steering lerp instead of instant teleport snapping
    const targetOff = this._targetLaneOffset();
    this.currentOffset += (targetOff - this.currentOffset) * Math.min(1, dt * 3.0);

    // Clamp max road offset inside road edges
    const maxOff = Math.max(1.5, this.edge.widthM * 0.5 - this.halfW - 0.35);
    const clampedOff = Math.max(-maxOff, Math.min(maxOff, this.currentOffset));

    this.x = this.edge.ax + this.edge.dx * this.t + this.edge.dz * clampedOff;
    this.z = this.edge.az + this.edge.dz * this.t - this.edge.dx * clampedOff;
    this.y = terrain.sampleHeight(this.x, this.z) + 0.08;
    this.yaw = Math.atan2(this.edge.dx, this.edge.dz);
  }
}

/**
 * Pure circle-vs-oriented-bounding-box check against an AI vehicle footprint.
 * Vehicle faces local +Z rotated by +yaw around Y (matching Three.js right-handed space).
 */
export function checkCircleVsVehicleOBB(px, pz, playerRadius, ai) {
  const relX = px - ai.x;
  const relZ = pz - ai.z;
  const cosY = Math.cos(ai.yaw);
  const sinY = Math.sin(ai.yaw);
  const localX = relX * cosY - relZ * sinY;
  const localZ = relX * sinY + relZ * cosY;

  const hw = ai.halfW || 0.85;
  const hl = ai.halfL || 1.9;
  const clampedX = Math.max(-hw, Math.min(hw, localX));
  const clampedZ = Math.max(-hl, Math.min(hl, localZ));
  const dx = localX - clampedX;
  const dz = localZ - clampedZ;
  const d2 = dx * dx + dz * dz;

  if (d2 < playerRadius * playerRadius) {
    const d = Math.sqrt(d2);
    const lnx = d > 0.001 ? dx / d : (Math.abs(localX / hw) > Math.abs(localZ / hl) ? Math.sign(localX || 1) : 0);
    const lnz = d > 0.001 ? dz / d : (lnx === 0 ? Math.sign(localZ || 1) : 0);
    const nx = lnx * cosY + lnz * sinY;
    const nz = -lnx * sinY + lnz * cosY;
    const push = d > 0.001 ? playerRadius - d : playerRadius * 0.6;
    const isSideGraze = Math.abs(lnx) > 0.7;
    return { hit: true, nx, nz, push, isSideGraze };
  }
  return { hit: false };
}

