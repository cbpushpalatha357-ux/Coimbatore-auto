/**
 * PedestrianManager.js
 * Populates Gandhipuram sidewalks (especially Cross Cut Road & bus stands) with pedestrians.
 */

import * as THREE from 'three';
import { CharacterGenerator } from '../procedural/CharacterGenerator.js';
import { PedestrianAI } from './PedestrianAI.js';

export class PedestrianManager {
  constructor(roadNetwork, terrain) {
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.group.name = 'gandhipuram-pedestrians';
    this.sidewalkEdges = roadNetwork.edges.filter((e) => e.priority >= 5 && e.len >= 16);
    this.agents = [];
  }

  populate(count = 28) {
    this.clear();
    if (!this.sidewalkEdges.length) return;
    for (let i = 0; i < count; i++) {
      const seg = this.sidewalkEdges[Math.floor(Math.random() * this.sidewalkEdges.length)];
      const mesh = CharacterGenerator.createPedestrian(i);
      const ai = new PedestrianAI(mesh, seg, i % 2 === 0 ? 1 : -1);
      this.group.add(mesh);
      this.agents.push(ai);
    }
  }

  clear() {
    while (this.group.children.length > 0) this.group.remove(this.group.children[0]);
    this.agents = [];
  }

  update(dt, playerX, playerZ, cullDist = 160) {
    for (const ai of this.agents) {
      const d = Math.hypot(ai.x - playerX, ai.z - playerZ);
      // Only animate pedestrians close enough to see cleanly (saves CPU on i5-6400)
      if (d < cullDist || ai.x === 0) {
        ai.update(dt, this.terrain);
        ai.mesh.visible = true;
      } else {
        ai.mesh.visible = false;
      }
    }
  }
}
