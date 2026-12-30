/**
 * PedestrianAI.js
 * Individual sidewalk pedestrian walking back and forth along real road edges.
 */

import { CharacterGenerator } from '../procedural/CharacterGenerator.js';

export class PedestrianAI {
  constructor(mesh, roadSeg, side = 1) {
    this.mesh = mesh;
    this.seg = roadSeg;
    this.side = side;
    this.dir = Math.random() > 0.5 ? 1 : -1;
    this.t = Math.random();
    this.speed = 1.0 + Math.random() * 0.55;
    this.x = 0;
    this.z = 0;
  }

  update(dt, terrain) {
    const segLen = this.seg.len || 10;
    this.t += (this.dir * this.speed * dt) / segLen;
    if (this.t >= 0.96) {
      this.t = 0.96;
      this.dir = -1;
    } else if (this.t <= 0.04) {
      this.t = 0.04;
      this.dir = 1;
    }

    const offset = this.seg.widthM * 0.5 + 1.0;
    const nx = -this.seg.dz * this.side;
    const nz = this.seg.dx * this.side;

    this.x = this.seg.ax + (this.seg.bx - this.seg.ax) * this.t + nx * offset;
    this.z = this.seg.az + (this.seg.bz - this.seg.az) * this.t + nz * offset;
    const y = terrain.sampleHeight(this.x, this.z) + 0.10;

    this.mesh.position.set(this.x, y, this.z);
    this.mesh.rotation.y = Math.atan2(this.seg.dx * this.dir, this.seg.dz * this.dir);
    CharacterGenerator.animateWalk(this.mesh, dt, this.speed);
  }
}
