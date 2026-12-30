/**
 * BuildingFootprintLoader.js
 * Provides fast spatial-grid building collision checks (point-in-polygon + push-out)
 * and chunked grouping of the 4,230 real Gandhipuram OSM footprints for low-end GPU culling.
 */

export class BuildingFootprintLoader {
  constructor(buildings = [], chunkSizeM = 220) {
    this.buildings = buildings;
    this.chunkSizeM = chunkSizeM;
    this.colliders = [];
    this.grid = new Map();
    this.gridSize = 40;
    this._indexColliders();
  }

  _indexColliders() {
    for (const b of this.buildings) {
      if (!b.outer || b.outer.length < 3) continue;
      // Bus stations / roof canopies are drivable or open-sided; keep solid structures collidable
      if (b.category === 'shed' || b.building === 'roof') continue;
      if (b.category === 'transit' && /bus stand/i.test(b.name || '')) continue;

      let minX = Infinity;
      let maxX = -Infinity;
      let minZ = Infinity;
      let maxZ = -Infinity;
      for (const [x, z] of b.outer) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (z < minZ) minZ = z;
        if (z > maxZ) maxZ = z;
      }

      const col = {
        osmId: b.osmId,
        outer: b.outer,
        cx: b.centroid[0],
        cz: b.centroid[1],
        minX,
        maxX,
        minZ,
        maxZ
      };
      this.colliders.push(col);

      const gx0 = Math.floor(minX / this.gridSize);
      const gx1 = Math.floor(maxX / this.gridSize);
      const gz0 = Math.floor(minZ / this.gridSize);
      const gz1 = Math.floor(maxZ / this.gridSize);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const key = `${gx},${gz}`;
          if (!this.grid.has(key)) this.grid.set(key, []);
          this.grid.get(key).push(col);
        }
      }
    }
  }

  _pointInPoly(x, z, poly) {
    let inside = false;
    for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
      const xi = poly[i][0];
      const zi = poly[i][1];
      const xj = poly[j][0];
      const zj = poly[j][1];
      const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
      if (intersect) inside = !inside;
    }
    return inside;
  }

  /**
   * Resolves horizontal circle collision against real building footprints.
   * Returns { hit, pushX, pushZ } if overlapping.
   */
  resolveCircle(x, z, radius = 1.2) {
    const gx = Math.floor(x / this.gridSize);
    const gz = Math.floor(z / this.gridSize);
    const seen = new Set();
    let hit = false;
    let outX = x;
    let outZ = z;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = this.grid.get(`${gx + dx},${gz + dz}`);
        if (!list) continue;
        for (const col of list) {
          if (seen.has(col)) continue;
          seen.add(col);
          if (
            outX < col.minX - radius ||
            outX > col.maxX + radius ||
            outZ < col.minZ - radius ||
            outZ > col.maxZ + radius
          ) {
            continue;
          }

          const poly = col.outer;
          const inside = this._pointInPoly(outX, outZ, poly);

          // Find closest edge point
          let bestD2 = Infinity;
          let bestPx = outX;
          let bestPz = outZ;
          for (let i = 0; i < poly.length; i++) {
            const a = poly[i];
            const b = poly[(i + 1) % poly.length];
            const abx = b[0] - a[0];
            const abz = b[1] - a[1];
            const len2 = abx * abx + abz * abz || 1;
            const t = Math.max(0, Math.min(1, ((outX - a[0]) * abx + (outZ - a[1]) * abz) / len2));
            const px = a[0] + t * abx;
            const pz = a[1] + t * abz;
            const d2 = (outX - px) ** 2 + (outZ - pz) ** 2;
            if (d2 < bestD2) {
              bestD2 = d2;
              bestPx = px;
              bestPz = pz;
            }
          }

          const dist = Math.sqrt(bestD2);
          if (inside || dist < radius) {
            hit = true;
            let nx = outX - bestPx;
            let nz = outZ - bestPz;
            const nLen = Math.hypot(nx, nz) || 1;
            nx /= nLen;
            nz /= nLen;
            if (inside) {
              nx = -nx;
              nz = -nz;
            }
            const push = inside ? dist + radius : radius - dist;
            outX += nx * push;
            outZ += nz * push;
          }
        }
      }
    }

    return { hit, x: outX, z: outZ };
  }

  groupIntoChunks() {
    const chunks = new Map();
    for (const b of this.buildings) {
      const cx = Math.floor(b.centroid[0] / this.chunkSizeM);
      const cz = Math.floor(b.centroid[1] / this.chunkSizeM);
      const key = `${cx},${cz}`;
      if (!chunks.has(key)) {
        chunks.set(key, {
          key,
          cx,
          cz,
          centerX: (cx + 0.5) * this.chunkSizeM,
          centerZ: (cz + 0.5) * this.chunkSizeM,
          buildings: []
        });
      }
      chunks.get(key).buildings.push(b);
    }
    return [...chunks.values()];
  }
}
