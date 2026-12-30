/**
 * TrafficManager.js
 * Spawns and manages left-hand Indian traffic (autos, TNSTC buses, cars, scooters)
 * strictly on real Gandhipuram OSM road edges.
 */

import * as THREE from 'three';
import { VehicleGenerator } from '../procedural/VehicleGenerator.js';
import { TrafficAI } from './TrafficAI.js';

const TYPE_POOL = ['auto', 'scooter', 'delivery', 'scooter', 'hatchback', 'sedan', 'bus', 'auto'];

export class TrafficManager {
  constructor(roadNetwork, terrain) {
    this.roadNetwork = roadNetwork;
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.group.name = 'gandhipuram-traffic';
    this.spawnEdges = roadNetwork.getMajorSpawnEdges();
    this.agents = [];
  }

  populate(count = 24) {
    this.clear();
    if (!this.spawnEdges.length) return;
    for (let i = 0; i < count; i++) {
      const type = TYPE_POOL[i % TYPE_POOL.length];
      const mesh = VehicleGenerator.createVehicle(type, i);
      const edge = this.spawnEdges[Math.floor(Math.random() * this.spawnEdges.length)];
      const speed =
        type === 'bus' ? 6.2 + Math.random() * 2.2
          : type === 'scooter' ? 8.2 + Math.random() * 3.0
          : type === 'auto' ? 7.0 + Math.random() * 2.4
          : 7.8 + Math.random() * 2.8;
      const ai = new TrafficAI(mesh, edge, speed, type);
      ai.t = Math.random() * edge.len * 0.8;
      this.group.add(mesh);
      this.agents.push(ai);
    }
  }

  clear() {
    while (this.group.children.length > 0) this.group.remove(this.group.children[0]);
    this.agents = [];
  }

  update(dt, playerX, playerZ, cullDist = 420) {
    for (const ai of this.agents) {
      const alive = ai.update(dt, this.roadNetwork, this.terrain, playerX, playerZ, this.agents);
      if (!alive) {
        ai.edge = this.spawnEdges[Math.floor(Math.random() * this.spawnEdges.length)];
        ai.t = 0;
      }
      // Hide distant AI meshes to preserve i5-6400 draw calls
      ai.mesh.visible = Math.hypot(ai.x - playerX, ai.z - playerZ) < cullDist;
    }
  }

  /** Soft bump check against player auto-rickshaw. */
  checkPlayerCollision(px, pz, playerRadius = 1.2) {
    for (const ai of this.agents) {
      if (!ai.mesh.visible) continue;
      const d = Math.hypot(ai.x - px, ai.z - pz);
      const minD = ai.radius * 0.72 + playerRadius;
      if (d < minD && d > 0.01) {
        return { hit: true, nx: (px - ai.x) / d, nz: (pz - ai.z) / d, push: minD - d };
      }
    }
    return { hit: false };
  }
}
