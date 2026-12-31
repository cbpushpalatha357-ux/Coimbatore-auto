/**
 * RoadNetworkLoader.js
 * Builds a spatial + directed road graph from real Gandhipuram OSM roads for:
 *  - Left-hand traffic AI navigation (respecting real OSM one-way restrictions!)
 *  - Live current-street-name HUD readout
 *  - Vehicle road snapping / respawn
 *  - Minimap rendering
 */

export class RoadNetworkLoader {
  constructor(roads = []) {
    this.roads = roads;
    this.drivableRoads = roads.filter((r) => !r.bridge && r.layer <= 0);
    this.nodes = new Map(); // osmNodeId -> { id, x, z, edges: [] }
    this.edges = [];
    this.spatialBuckets = new Map();
    this.bucketSize = 80;
    this._buildGraph();
    this._buildSpatialIndex();
  }

  _buildGraph() {
    const getNode = (id, x, z) => {
      if (!this.nodes.has(id)) {
        this.nodes.set(id, { id, x, z, edges: [] });
      }
      return this.nodes.get(id);
    };

    for (const r of this.drivableRoads) {
      const ids = r.nodeIds || [];
      const pts = r.points || [];
      if (ids.length < 2 || pts.length < 2) continue;

      for (let i = 0; i < pts.length - 1; i++) {
        const a = pts[i];
        const b = pts[i + 1];
        const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (len < 1.5) continue;

        const idA = ids[i];
        const idB = ids[i + 1];
        const nA = getNode(idA, a[0], a[1]);
        const nB = getNode(idB, b[0], b[1]);
        const dx = (b[0] - a[0]) / len;
        const dz = (b[1] - a[1]) / len;

        const allowForward = r.oneway !== '-1';
        const allowReverse = r.oneway !== 'yes' && r.oneway !== '1';

        if (allowForward) {
          const edge = {
            id: this.edges.length,
            from: idA,
            to: idB,
            ax: a[0],
            az: a[1],
            bx: b[0],
            bz: b[1],
            dx,
            dz,
            len,
            widthM: r.widthM,
            priority: r.priority,
            name: r.name || '',
            highway: r.highway,
            oneway: r.oneway
          };
          this.edges.push(edge);
          nA.edges.push(edge);
        }
        if (allowReverse) {
          const edge = {
            id: this.edges.length,
            from: idB,
            to: idA,
            ax: b[0],
            az: b[1],
            bx: a[0],
            bz: a[1],
            dx: -dx,
            dz: -dz,
            len,
            widthM: r.widthM,
            priority: r.priority,
            name: r.name || '',
            highway: r.highway,
            oneway: r.oneway
          };
          this.edges.push(edge);
          nB.edges.push(edge);
        }
      }
    }
  }

  _bucketKey(cx, cz) {
    return `${cx},${cz}`;
  }

  _buildSpatialIndex() {
    for (const r of this.drivableRoads) {
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i];
        const b = r.points[i + 1];
        const minCX = Math.floor(Math.min(a[0], b[0]) / this.bucketSize);
        const maxCX = Math.floor(Math.max(a[0], b[0]) / this.bucketSize);
        const minCZ = Math.floor(Math.min(a[1], b[1]) / this.bucketSize);
        const maxCZ = Math.floor(Math.max(a[1], b[1]) / this.bucketSize);
        for (let cx = minCX; cx <= maxCX; cx++) {
          for (let cz = minCZ; cz <= maxCZ; cz++) {
            const key = this._bucketKey(cx, cz);
            if (!this.spatialBuckets.has(key)) this.spatialBuckets.set(key, []);
            this.spatialBuckets.get(key).push({ road: r, ax: a[0], az: a[1], bx: b[0], bz: b[1] });
          }
        }
      }
    }
  }

  /** Finds closest ground road segment to (x, z) for HUD name & respawn snapping. */
  findNearestRoad(x, z, maxDist = 45) {
    const cx = Math.floor(x / this.bucketSize);
    const cz = Math.floor(z / this.bucketSize);
    let best = null;
    let bestD2 = maxDist * maxDist;

    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const list = this.spatialBuckets.get(this._bucketKey(cx + dx, cz + dz));
        if (!list) continue;
        for (const seg of list) {
          const abx = seg.bx - seg.ax;
          const abz = seg.bz - seg.az;
          const len2 = abx * abx + abz * abz || 1;
          const t = Math.max(0, Math.min(1, ((x - seg.ax) * abx + (z - seg.az) * abz) / len2));
          const px = seg.ax + t * abx;
          const pz = seg.az + t * abz;
          const d2 = (x - px) ** 2 + (z - pz) ** 2;
          if (d2 < bestD2) {
            bestD2 = d2;
            const len = Math.sqrt(len2);
            best = {
              road: seg.road,
              name: seg.road.name || 'Gandhipuram Street',
              px,
              pz,
              dirX: abx / len,
              dirZ: abz / len,
              dist: Math.sqrt(d2)
            };
          }
        }
      }
    }
    return best;
  }

  /** Returns outgoing traffic edges at node `nodeId`, excluding immediate U-turns if possible.
   *  If a filtered core node dead-ends, seamlessly bridges to the nearest forward-aligned edge. */
  getNextEdges(edge) {
    const node = this.nodes.get(edge.to);
    if (node && node.edges.length > 0) {
      const nonUTurn = node.edges.filter((e) => e.to !== edge.from);
      if (nonUTurn.length > 0) return nonUTurn;
      return node.edges;
    }

    // Spatial bridge fallback for boundary / clipped core-map intersections
    let best = [];
    let bestD2 = 36 * 36;
    let closestEdge = null;
    for (let i = 0; i < this.edges.length; i++) {
      const cand = this.edges[i];
      if (cand === edge || cand.priority < 5 || cand.len < 6) continue;
      if (cand.to === edge.from && cand.from === edge.to) continue;
      const dx = cand.ax - edge.bx;
      const dz = cand.az - edge.bz;
      const d2 = dx * dx + dz * dz;
      if (d2 < bestD2) {
        const dot = cand.dx * edge.dx + cand.dz * edge.dz;
        if (dot > -0.35) {
          bestD2 = d2;
          closestEdge = cand;
        }
      }
    }
    if (closestEdge) best.push(closestEdge);
    return best;
  }

  /** Picks a drivable major road edge suitable for spawning AI traffic. */
  getMajorSpawnEdges() {
    return this.edges.filter((e) => e.priority >= 5 && e.len >= 12);
  }
}
