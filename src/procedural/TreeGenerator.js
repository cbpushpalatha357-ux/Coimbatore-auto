/**
 * TreeGenerator.js
 * Instanced Coimbatore urban vegetation:
 *   - Neem / Rain trees (warm broad shade canopies along main roads & parks)
 *   - Coconut palms (tall curved trunks + fanning fronds in residential/park spaces)
 * Placed strictly along road outer edges (validated outside building footprints).
 */

import * as THREE from 'three';

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

export class TreeGenerator {
  constructor(terrain, buildingLoader) {
    this.terrain = terrain;
    this.buildingLoader = buildingLoader;
  }

  buildVegetation(roads, mappedTrees = [], maxTrees = 180) {
    const group = new THREE.Group();
    group.name = 'gandhipuram-trees';
    const rand = seeded(777);

    const neemSpots = [];
    const palmSpots = [];

    // Seed mapped OSM trees first
    for (const t of mappedTrees) {
      neemSpots.push({ x: t.pos[0], z: t.pos[1], s: 1.0 });
    }

    // Place roadside trees on wide arterial/secondary shoulders, checking building clearance
    for (const r of roads) {
      if (r.bridge || r.layer > 0 || r.widthM < 7) continue;
      if (neemSpots.length + palmSpots.length >= maxTrees) break;
      const spacing = r.priority >= 6 ? 34 : 44;
      let acc = 0;

      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1];
        const b = r.points[i];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (segLen < 1) continue;
        acc += segLen;
        if (acc < spacing) continue;
        acc = 0;

        const dx = (b[0] - a[0]) / segLen;
        const dz = (b[1] - a[1]) / segLen;
        const nx = -dz;
        const nz = dx;
        const side = rand() > 0.5 ? 1 : -1;
        const swWidth = r.priority >= 6 && r.widthM >= 8.5 ? 1.35 : 0;
        const offset = r.widthM * 0.5 + swWidth + 1.4;
        const tx = (a[0] + b[0]) * 0.5 + nx * side * offset;
        const tz = (a[1] + b[1]) * 0.5 + nz * side * offset;

        const check = this.buildingLoader.resolveCircle(tx, tz, 1.4);
        if (check.hit) continue;

        if (rand() > 0.34) {
          neemSpots.push({ x: tx, z: tz, s: 0.8 + rand() * 0.45 });
        } else {
          palmSpots.push({ x: tx, z: tz, s: 0.85 + rand() * 0.35, rot: rand() * Math.PI * 2 });
        }
        if (neemSpots.length + palmSpots.length >= maxTrees) break;
      }
    }

    const dummy = new THREE.Object3D();

    // Instanced Neem / Rain Trees
    if (neemSpots.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.22, 0.34, 3.6, 6);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x5c4632, roughness: 0.95 });
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, neemSpots.length);

      const crownGeo = new THREE.IcosahedronGeometry(2.6, 1);
      crownGeo.scale(1.15, 0.72, 1.15);
      const crownMat = new THREE.MeshStandardMaterial({ color: 0x447c38, roughness: 0.88 });
      const crowns = new THREE.InstancedMesh(crownGeo, crownMat, neemSpots.length);

      const crown2Geo = new THREE.IcosahedronGeometry(1.9, 1);
      const crown2Mat = new THREE.MeshStandardMaterial({ color: 0x568f45, roughness: 0.88 });
      const crowns2 = new THREE.InstancedMesh(crown2Geo, crown2Mat, neemSpots.length);

      neemSpots.forEach((p, idx) => {
        const y = this.terrain.sampleHeight(p.x, p.z);
        dummy.position.set(p.x, y + 1.8 * p.s, p.z);
        dummy.rotation.set(0, idx * 1.1, 0);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        trunks.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x, y + 4.5 * p.s, p.z);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        crowns.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x + 0.9 * p.s, y + 5.2 * p.s, p.z - 0.6 * p.s);
        dummy.scale.setScalar(p.s * 0.9);
        dummy.updateMatrix();
        crowns2.setMatrixAt(idx, dummy.matrix);
      });

      group.add(trunks, crowns, crowns2);
    }

    // Instanced Coconut Palms
    if (palmSpots.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.14, 0.24, 9.2, 6);
      const trunkMat = new THREE.MeshStandardMaterial({ color: 0x705c45, roughness: 0.94 });
      const trunks = new THREE.InstancedMesh(trunkGeo, trunkMat, palmSpots.length);

      // Merged palm frond crown (6 arched blades)
      const frondMat = new THREE.MeshStandardMaterial({ color: 0x3e7a2f, roughness: 0.85, side: THREE.DoubleSide });
      const frondGeo = new THREE.ConeGeometry(1.1, 3.6, 4);
      frondGeo.scale(0.35, 1, 0.14);
      frondGeo.rotateZ(Math.PI * 0.42);
      frondGeo.translate(1.4, 0, 0);
      const fronds = new THREE.InstancedMesh(frondGeo, frondMat, palmSpots.length * 6);

      palmSpots.forEach((p, idx) => {
        const y = this.terrain.sampleHeight(p.x, p.z);
        dummy.position.set(p.x, y + 4.5 * p.s, p.z);
        dummy.rotation.set(0.06, p.rot, 0.05);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        trunks.setMatrixAt(idx, dummy.matrix);

        for (let f = 0; f < 6; f++) {
          const angle = p.rot + (f / 6) * Math.PI * 2;
          dummy.position.set(p.x + 0.25, y + 8.9 * p.s, p.z + 0.2);
          dummy.rotation.set(0, angle, -0.18);
          dummy.scale.setScalar(p.s);
          dummy.updateMatrix();
          fronds.setMatrixAt(idx * 6 + f, dummy.matrix);
        }
      });

      group.add(trunks, fronds);
    }

    return group;
  }
}
