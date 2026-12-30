/**
 * TerrainBuilder.js
 * Builds subtle real-world elevation terrain from the cached Open-Meteo Copernicus DEM grid
 * (Gandhipuram range: ~418–432 m, origin anchored to 427 m -> gentle 14 m relief).
 * Exposes fast sampleHeight(x, z) so roads, buildings, vehicles, and props sit cleanly.
 */

import * as THREE from 'three';

export class TerrainBuilder {
  constructor(elevationData, localBounds) {
    this.elevationData = elevationData;
    this.localBounds = localBounds;
    this.gridCols = elevationData?.cols || 10;
    this.gridRows = elevationData?.rows || 8;
    this.samples = elevationData?.samples || [];
    this._buildFastGrid();
  }

  _buildFastGrid() {
    if (this.samples.length === 0) {
      this.fast = null;
      return;
    }
    let minX = Infinity;
    let maxX = -Infinity;
    let minZ = Infinity;
    let maxZ = -Infinity;
    for (const s of this.samples) {
      if (s[0] < minX) minX = s[0];
      if (s[0] > maxX) maxX = s[0];
      if (s[2] < minZ) minZ = s[2];
      if (s[2] > maxZ) maxZ = s[2];
    }
    this.fast = { minX, maxX, minZ, maxZ };
  }

  /** Smooth inverse-distance elevation query (metres relative to Gandhipuram origin). */
  sampleHeight(x, z) {
    if (!this.samples.length) return 0;
    // Slight damping keeps Gandhipuram gently rolling and road junctions super smooth
    let wSum = 0;
    let ySum = 0;
    for (let i = 0; i < this.samples.length; i++) {
      const s = this.samples[i];
      const dx = x - s[0];
      const dz = z - s[2];
      const d2 = dx * dx + dz * dz + 2500;
      const w = 1 / d2;
      wSum += w;
      ySum += w * s[1];
    }
    return wSum > 0 ? (ySum / wSum) * 0.45 : 0;
  }

  buildTerrainMesh(materials) {
    const group = new THREE.Group();
    const w = this.localBounds.widthM + 600;
    const h = this.localBounds.heightM + 600;
    const geo = new THREE.PlaneGeometry(w, h, 36, 28);
    geo.rotateX(-Math.PI / 2);
    const pos = geo.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      pos.setY(i, this.sampleHeight(pos.getX(i), pos.getZ(i)) - 0.12);
    }
    geo.computeVertexNormals();

    const mesh = new THREE.Mesh(geo, materials.get('ground'));
    mesh.receiveShadow = true;
    mesh.name = 'gandhipuram-terrain';
    group.add(mesh);

    // Subtle outer horizon skirt so player never sees empty void at map boundary
    const skirtGeo = new THREE.PlaneGeometry(6500, 6500);
    skirtGeo.rotateX(-Math.PI / 2);
    const skirtMat = new THREE.MeshStandardMaterial({ color: 0x6b604e, roughness: 1.0 });
    const skirt = new THREE.Mesh(skirtGeo, skirtMat);
    skirt.position.y = -1.6;
    group.add(skirt);

    return group;
  }
}
