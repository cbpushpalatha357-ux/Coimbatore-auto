/**
 * RoadMeshGenerator.js
 * Generates textured 3D road ribbons, raised sidewalks/curbs, smooth junction discs,
 * and concrete flyover viaducts + piers directly from real Gandhipuram OSM ways.
 *
 * Uses merged BufferGeometries grouped by material to keep draw calls minimal for i5-6400.
 */

import * as THREE from 'three';

function mergeGeometries(geos) {
  if (!geos.length) return null;
  let totalVerts = 0;
  let totalIndices = 0;
  for (const g of geos) {
    totalVerts += g.attributes.position.count;
    totalIndices += g.index ? g.index.count : g.attributes.position.count;
  }

  const positions = new Float32Array(totalVerts * 3);
  const normals = new Float32Array(totalVerts * 3);
  const uvs = new Float32Array(totalVerts * 2);
  const indices = new Uint32Array(totalIndices);

  let vOffset = 0;
  let iOffset = 0;
  for (const g of geos) {
    const pos = g.attributes.position;
    const norm = g.attributes.normal;
    const uv = g.attributes.uv;
    positions.set(pos.array, vOffset * 3);
    if (norm) normals.set(norm.array, vOffset * 3);
    if (uv) uvs.set(uv.array, vOffset * 2);

    if (g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i++) indices[iOffset + i] = idx[i] + vOffset;
      iOffset += idx.length;
    } else {
      for (let i = 0; i < pos.count; i++) indices[iOffset + i] = vOffset + i;
      iOffset += pos.count;
    }
    vOffset += pos.count;
    g.dispose();
  }

  const merged = new THREE.BufferGeometry();
  merged.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  merged.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  merged.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  merged.setIndex(new THREE.BufferAttribute(indices, 1));
  return merged;
}

function buildRibbon(points, widthM, yFn, { uvTileLen = 14, sideOffset = 0 } = {}) {
  if (points.length < 2) return null;
  const halfW = widthM * 0.5;
  const positions = [];
  const uvs = [];
  const indices = [];
  let dist = 0;

  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    let dx = next[0] - prev[0];
    let dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    // Left normal in XZ
    const nx = -dz;
    const nz = dx;

    if (i > 0) {
      dist += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]);
    }
    const y = yFn(p[0], p[1], i, points.length, dist);
    const cx = p[0] + nx * sideOffset;
    const cz = p[1] + nz * sideOffset;

    positions.push(cx + nx * halfW, y, cz + nz * halfW);
    positions.push(cx - nx * halfW, y, cz - nz * halfW);
    uvs.push(0, dist / uvTileLen);
    uvs.push(1, dist / uvTileLen);

    if (i > 0) {
      const b = (i - 1) * 2;
      indices.push(b, b + 2, b + 1, b + 1, b + 2, b + 3);
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export class RoadMeshGenerator {
  constructor(terrain, materials) {
    this.terrain = terrain;
    this.materials = materials;
  }

  buildRoadGroup(roads, paths = [], parks = [], parking = []) {
    const group = new THREE.Group();
    group.name = 'gandhipuram-roads';

    const buckets = {
      arterial: [],
      oneway: [],
      local: [],
      flyoverDeck: [],
      flyoverParapet: [],
      footpath: [],
      curbs: [],
      junctions: []
    };

    const nodeCounts = new Map();
    const nodeMaxW = new Map();
    const nodeCoords = new Map();
    const pierPositions = [];

    for (const road of roads) {
      const isFlyover = road.bridge || road.layer > 0;
      const pts = road.points;
      if (pts.length < 2) continue;

      if (!isFlyover) {
        for (let i = 0; i < (road.nodeIds || []).length; i++) {
          const nid = road.nodeIds[i];
          const p = pts[i];
          nodeCounts.set(nid, (nodeCounts.get(nid) || 0) + 1);
          nodeMaxW.set(nid, Math.max(nodeMaxW.get(nid) || 0, road.widthM));
          nodeCoords.set(nid, p);
        }
      }

      if (isFlyover) {
        const elevBoost = road.layer >= 2 ? 9.5 : 5.6;
        const deckGeo = buildRibbon(
          pts,
          road.widthM,
          (x, z, i, total) => {
            // Smooth ramp transition near ends for non-connected elevated segments
            const t = total > 3 ? Math.min(1, Math.min(i, total - 1 - i) / 1.5) : 1;
            const ramp = 0.65 + 0.35 * t;
            return this.terrain.sampleHeight(x, z) + elevBoost * ramp;
          },
          { uvTileLen: 16 }
        );
        if (deckGeo) buckets.flyoverDeck.push(deckGeo);

        // Flyover concrete side parapets (visual clarity!)
        for (const side of [-1, 1]) {
          const pGeo = buildRibbon(
            pts,
            0.6,
            (x, z, i, total) => {
              const t = total > 3 ? Math.min(1, Math.min(i, total - 1 - i) / 1.5) : 1;
              return this.terrain.sampleHeight(x, z) + elevBoost * (0.65 + 0.35 * t) + 0.55;
            },
            { uvTileLen: 12, sideOffset: side * (road.widthM * 0.5 + 0.25) }
          );
          if (pGeo) buckets.flyoverParapet.push(pGeo);
        }

        // Collect pier positions along flyover spans
        let acc = 0;
        for (let i = 1; i < pts.length; i++) {
          acc += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
          if (acc >= 26) {
            acc = 0;
            pierPositions.push({
              x: pts[i][0],
              z: pts[i][1],
              y: this.terrain.sampleHeight(pts[i][0], pts[i][1]),
              h: elevBoost
            });
          }
        }
        continue;
      }

      const priorityLift = 0.04 + road.priority * 0.008;
      const geo = buildRibbon(
        pts,
        road.widthM,
        (x, z) => this.terrain.sampleHeight(x, z) + priorityLift,
        { uvTileLen: road.priority >= 7 ? 15 : 10 }
      );
      if (!geo) continue;

      if (road.oneway === 'yes' && road.priority >= 5) {
        buckets.oneway.push(geo);
      } else if (road.priority >= 5) {
        buckets.arterial.push(geo);
      } else {
        buckets.local.push(geo);
      }

      // Add Indian paved footpaths + concrete setback apron + black-and-white curbs on arterial roads
      // (eliminates large empty brown dirt strips between curb and storefronts on Cross Cut Rd!)
      if (road.priority >= 6 && road.widthM >= 8.5) {
        const swWidth = 1.35;
        const apronWidth = road.priority >= 7 ? 5.2 : 2.8;
        for (const side of [-1, 1]) {
          const fpGeo = buildRibbon(
            pts,
            swWidth,
            (x, z) => this.terrain.sampleHeight(x, z) + priorityLift + 0.08,
            { uvTileLen: 8, sideOffset: side * (road.widthM * 0.5 + swWidth * 0.5) }
          );
          if (fpGeo) buckets.footpath.push(fpGeo);

          // Paved concrete commercial forecourt strip behind footpath (just below curb height)
          const apronGeo = buildRibbon(
            pts,
            apronWidth,
            (x, z) => this.terrain.sampleHeight(x, z) + priorityLift + 0.015,
            { uvTileLen: 10, sideOffset: side * (road.widthM * 0.5 + swWidth + apronWidth * 0.5) }
          );
          if (apronGeo) buckets.flyoverParapet.push(apronGeo);

          // Painted black-and-white curb edge strip (reference 01dgJDAy...jpg)
          const curbGeo = buildRibbon(
            pts,
            0.22,
            (x, z) => this.terrain.sampleHeight(x, z) + priorityLift + 0.125,
            { uvTileLen: 2.2, sideOffset: side * (road.widthM * 0.5 + 0.11) }
          );
          if (curbGeo) buckets.curbs.push(curbGeo);
        }
      }
    }

    // Footways & pedestrian paths
    for (const p of paths) {
      const fpGeo = buildRibbon(
        p.points,
        Math.max(1.8, p.widthM || 2),
        (x, z) => this.terrain.sampleHeight(x, z) + 0.11,
        { uvTileLen: 6 }
      );
      if (fpGeo) buckets.footpath.push(fpGeo);
    }

    // Smooth circular junction caps where >= 2 roads meet
    for (const [nid, count] of nodeCounts.entries()) {
      if (count < 2) continue;
      const p = nodeCoords.get(nid);
      const r = Math.max(2.6, (nodeMaxW.get(nid) || 6) * 0.54);
      const cyl = new THREE.CircleGeometry(r, 12);
      cyl.rotateX(-Math.PI / 2);
      cyl.translate(p[0], this.terrain.sampleHeight(p[0], p[1]) + 0.068, p[1]);
      buckets.junctions.push(cyl);
    }

    const addMerged = (geos, matName, receiveShadow = true, castShadow = false, name = '') => {
      const merged = mergeGeometries(geos);
      if (!merged) return;
      const mesh = new THREE.Mesh(merged, this.materials.get(matName));
      mesh.receiveShadow = receiveShadow;
      mesh.castShadow = castShadow;
      if (name) mesh.name = name;
      group.add(mesh);
    };

    addMerged(buckets.local, 'asphalt_local', true, false, 'roads-local');
    addMerged(buckets.arterial, 'asphalt_arterial', true, false, 'roads-arterial');
    addMerged(buckets.oneway, 'asphalt_oneway', true, false, 'roads-oneway');
    addMerged(buckets.junctions, 'asphalt', true, false, 'roads-junctions');
    addMerged(buckets.footpath, 'footpath', true, false, 'roads-footpaths');
    addMerged(buckets.curbs, 'curb_stripes', true, false, 'roads-curbs');
    addMerged(buckets.flyoverDeck, 'asphalt_oneway', true, true, 'flyover-decks');
    addMerged(buckets.flyoverParapet, 'concrete', true, true, 'flyover-parapets');

    // Instanced concrete flyover piers
    if (pierPositions.length > 0) {
      const pierGeo = new THREE.CylinderGeometry(0.95, 1.15, 1, 10);
      const piers = new THREE.InstancedMesh(pierGeo, this.materials.get('concrete'), pierPositions.length);
      const dummy = new THREE.Object3D();
      pierPositions.forEach((p, idx) => {
        dummy.position.set(p.x, p.y + p.h * 0.5 - 0.3, p.z);
        dummy.scale.set(1, p.h + 0.6, 1);
        dummy.updateMatrix();
        piers.setMatrixAt(idx, dummy.matrix);
      });
      piers.receiveShadow = true;
      piers.name = 'flyover-piers';
      group.add(piers);
    }

    // Mapped parks & parking pads
    for (const pk of parks || []) {
      if (!pk.polygon || pk.polygon.length < 3) continue;
      const shape = new THREE.Shape(pk.polygon.map(([x, z]) => new THREE.Vector2(x, -z)));
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, this.materials.get('grass'));
      m.position.y = this.terrain.sampleHeight(pk.centroid[0], pk.centroid[1]) + 0.03;
      m.receiveShadow = true;
      group.add(m);
    }

    for (const pr of parking || []) {
      if (!pr.polygon || pr.polygon.length < 3) continue;
      const shape = new THREE.Shape(pr.polygon.map(([x, z]) => new THREE.Vector2(x, -z)));
      const geo = new THREE.ShapeGeometry(shape);
      geo.rotateX(-Math.PI / 2);
      const m = new THREE.Mesh(geo, this.materials.get('concrete'));
      m.position.y = this.terrain.sampleHeight(pr.centroid[0], pr.centroid[1]) + 0.03;
      m.receiveShadow = true;
      group.add(m);
    }

    return group;
  }
}
