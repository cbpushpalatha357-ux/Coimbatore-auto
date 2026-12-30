/**
 * TrafficAI.js
 * Individual AI vehicle agent driving along directed Gandhipuram OSM edges
 * using Indian LEFT-HAND traffic lane offset.
 */

export class TrafficAI {
  constructor(mesh, edge, speedMps, type) {
    this.mesh = mesh;
    this.edge = edge;
    this.t = 0; // progress along current edge (0..edge.len)
    this.targetSpeed = speedMps;
    this.speed = speedMps;
    this.type = type;
    this.x = edge.ax;
    this.z = edge.az;
    this.radius = mesh.userData.radius || 2.0;
  }

  _laneOffset() {
    // Indian LEFT-hand traffic: when looking along (dx, dz), LEFT in XZ right-handed Y-up
    // is (+dz, -dx) because forward×up = right = (-dz, +dx), so left = (+dz, -dx).
    if (this.edge.oneway === 'yes' && this.edge.widthM >= 10) {
      return this.type === 'bus' ? 2.1 : (this.edge.id % 2 === 0 ? 1.8 : -1.8);
    }
    return Math.min(2.8, Math.max(1.3, this.edge.widthM * 0.24));
  }

  update(dt, roadNetwork, terrain, playerX, playerZ, allAgents = []) {
    // Slow down gently if directly approaching the player auto-rickshaw
    const distToPlayer = Math.hypot(this.x - playerX, this.z - playerZ);
    let desired = this.targetSpeed;
    if (distToPlayer < this.radius + 5.5) {
      const toPX = playerX - this.x;
      const toPZ = playerZ - this.z;
      if (toPX * this.edge.dx + toPZ * this.edge.dz > 0) desired = 0;
    }

    // Basic vehicle-to-vehicle spacing so NPC vehicles never ghost/overlap each other
    if (desired > 0) {
      for (let i = 0; i < allAgents.length; i++) {
        const other = allAgents[i];
        if (other === this || !other.mesh.visible) continue;
        const dx = other.x - this.x;
        const dz = other.z - this.z;
        const d2 = dx * dx + dz * dz;
        const minGap = this.radius + other.radius + 3.2;
        if (d2 < minGap * minGap) {
          const forwardDot = dx * this.edge.dx + dz * this.edge.dz;
          if (forwardDot > 0) {
            desired = Math.min(desired, other.speed * 0.7);
            if (d2 < (this.radius + other.radius + 1.2) ** 2) desired = 0;
            break;
          }
        }
      }
    }

    this.speed += (desired - this.speed) * Math.min(1, dt * 4);
    this.t += this.speed * dt;

    if (this.t >= this.edge.len) {
      const nexts = roadNetwork.getNextEdges(this.edge);
      if (nexts.length === 0) {
        return false; // signal manager to respawn on a major corridor
      }
      // Prefer staying on same-priority/arterial roads for smoother city flow
      const pick = nexts[Math.floor(Math.random() * nexts.length)];
      this.edge = pick;
      this.t = 0;
    }

    const offset = this._laneOffset();
    const lx = this.edge.dz * offset;
    const lz = -this.edge.dx * offset;

    this.x = this.edge.ax + this.edge.dx * this.t + lx;
    this.z = this.edge.az + this.edge.dz * this.t + lz;
    const y = terrain.sampleHeight(this.x, this.z) + 0.08;

    this.mesh.position.set(this.x, y, this.z);
    this.mesh.rotation.y = Math.atan2(this.edge.dx, this.edge.dz);
    return true;
  }
}
