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

function buildRibbon(points, widthM, yFn, { uvTileLen = 14, sideOffset = 0, skipFn = null } = {}) {
  if (points.length < 2) return null;
  const halfW = widthM * 0.5;
  const positions = [];
  const uvs = [];
  const indices = [];
  let dist = 0;

  // Build vertex pairs with optional segment skipping for clean intersection curb cuts!
  const sideVerts = [];
  for (let i = 0; i < points.length; i++) {
    const p = points[i];
    const prev = points[Math.max(0, i - 1)];
    const next = points[Math.min(points.length - 1, i + 1)];
    let dx = next[0] - prev[0];
    let dz = next[1] - prev[1];
    const len = Math.hypot(dx, dz) || 1;
    dx /= len;
    dz /= len;
    const nx = -dz;
    const nz = dx;

    if (i > 0) {
      dist += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]);
    }
    const y = yFn(p[0], p[1], i, points.length, dist);
    const cx = p[0] + nx * sideOffset;
    const cz = p[1] + nz * sideOffset;
    sideVerts.push({
      lx: cx + nx * halfW,
      ly: y,
      lz: cz + nz * halfW,
      rx: cx - nx * halfW,
      ry: y,
      rz: cz - nz * halfW,
      cx,
      cz,
      v: dist / uvTileLen
    });
  }

  for (let i = 0; i < sideVerts.length - 1; i++) {
    const a = sideVerts[i];
    const b = sideVerts[i + 1];
    if (skipFn) {
      const mx = (a.cx + b.cx) * 0.5;
      const mz = (a.cz + b.cz) * 0.5;
      if (skipFn(mx, mz) || skipFn(a.cx, a.cz) || skipFn(b.cx, b.cz)) continue;
    }
    const base = positions.length / 3;
    positions.push(a.lx, a.ly, a.lz, a.rx, a.ry, a.rz, b.lx, b.ly, b.lz, b.rx, b.ry, b.rz);
    uvs.push(0, a.v, 1, a.v, 0, b.v, 1, b.v);
    indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
  }

  if (!indices.length) return null;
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
      flyoverGirder: [],
      apron: [],
      footpath: [],
      verge: [],
      curbs: [],
      junctions: []
    };

    const nodeCounts = new Map();
    const nodeMaxW = new Map();
    const nodeMaxPri = new Map();
    const nodeCoords = new Map();
    const pierPositions = [];

    // Pass 1: identify EVERY real intersection node so sidewalks/curbs/verges stop cleanly at cross roads!
    for (const road of roads) {
      const isFlyover = road.bridge || road.layer > 0;
      if (isFlyover || road.points.length < 2) continue;
      for (let i = 0; i < (road.nodeIds || []).length; i++) {
        const nid = road.nodeIds[i];
        const p = road.points[i];
        nodeCounts.set(nid, (nodeCounts.get(nid) || 0) + 1);
        nodeMaxW.set(nid, Math.max(nodeMaxW.get(nid) || 0, road.widthM));
        nodeMaxPri.set(nid, Math.max(nodeMaxPri.get(nid) || 0, road.priority || 0));
        nodeCoords.set(nid, p);
      }
    }

    // Build spatial hash of intersection cut zones (fast O(1) lookup!)
    const jCell = 24;
    const jGrid = new Map();
    const junctionList = [];
    for (const [nid, count] of nodeCounts.entries()) {
      if (count < 2) continue;
      const p = nodeCoords.get(nid);
      const r = Math.max(5.5, (nodeMaxW.get(nid) || 6) * 0.52 + 2.2);
      const j = { x: p[0], z: p[1], r, r2: r * r, maxPri: nodeMaxPri.get(nid) || 4 };
      junctionList.push(j);
      const minX = Math.floor((j.x - r) / jCell);
      const maxX = Math.floor((j.x + r) / jCell);
      const minZ = Math.floor((j.z - r) / jCell);
      const maxZ = Math.floor((j.z + r) / jCell);
      for (let cx = minX; cx <= maxX; cx++) {
        for (let cz = minZ; cz <= maxZ; cz++) {
          const k = `${cx},${cz}`;
          if (!jGrid.has(k)) jGrid.set(k, []);
          jGrid.get(k).push(j);
        }
      }
    }

    const isInsideJunction = (x, z) => {
      const list = jGrid.get(`${Math.floor(x / jCell)},${Math.floor(z / jCell)}`);
      if (!list) return false;
      for (let i = 0; i < list.length; i++) {
        const j = list[i];
        const dx = x - j.x;
        const dz = z - j.z;
        if (dx * dx + dz * dz < j.r2) return true;
      }
      return false;
    };

    // Pass 2: build clean road ribbons, broken curb cuts, compact aprons, and flyovers
    for (const road of roads) {
      const isFlyover = road.bridge || road.layer > 0;
      const pts = road.points;
      if (pts.length < 2) continue;

      if (isFlyover) {
        const elevBoost = road.layer >= 2 ? 9.5 : 5.6;
        const deckGeo = buildRibbon(
          pts,
          road.widthM,
          (x, z, i, total) => {
            const t = total > 3 ? Math.min(1, Math.min(i, total - 1 - i) / 1.5) : 1;
            const ramp = 0.65 + 0.35 * t;
            return this.terrain.sampleHeight(x, z) + elevBoost * ramp;
          },
          { uvTileLen: 16 }
        );
        if (deckGeo) buckets.flyoverDeck.push(deckGeo);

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

        const girderGeo = buildRibbon(
          pts,
          road.widthM * 0.62,
          (x, z, i, total) => {
            const t = total > 3 ? Math.min(1, Math.min(i, total - 1 - i) / 1.5) : 1;
            return this.terrain.sampleHeight(x, z) + elevBoost * (0.65 + 0.35 * t) - 0.55;
          },
          { uvTileLen: 14 }
        );
        if (girderGeo) buckets.flyoverGirder.push(girderGeo);

        let acc = 0;
        for (let i = 1; i < pts.length; i++) {
          const dx = pts[i][0] - pts[i - 1][0];
          const dz = pts[i][1] - pts[i - 1][1];
          acc += Math.hypot(dx, dz);
          if (acc >= 28) {
            acc = 0;
            pierPositions.push({
              x: pts[i][0],
              z: pts[i][1],
              y: this.terrain.sampleHeight(pts[i][0], pts[i][1]),
              h: elevBoost,
              w: Math.max(5.8, road.widthM * 0.85),
              yaw: Math.atan2(dx, dz)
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

      // Paved footpaths, black-and-white curbs & compact forecourts WITH REAL INTERSECTION CUTS!
      if (road.priority >= 6 && road.widthM >= 8.5) {
        const swWidth = 1.65;
        const apronWidth = road.priority >= 7 ? 3.2 : 2.0;
        const greenStripW = 1.25;
        for (const side of [-1, 1]) {
          const fpGeo = buildRibbon(
            pts,
            swWidth,
            (x, z) => this.terrain.sampleHeight(x, z) + priorityLift + 0.078,
            { uvTileLen: 8, sideOffset: side * (road.widthM * 0.5 + swWidth * 0.5), skipFn: isInsideJunction }
          );
          if (fpGeo) buckets.footpath.push(fpGeo);

          // Modest urban commercial forecourt tucked neatly outside footpath (never cutting cross roads!)
          const apronGeo = buildRibbon(
            pts,
            apronWidth,
            (x, z) => this.terrain.sampleHeight(x, z) + priorityLift + 0.015,
            { uvTileLen: 10, sideOffset: side * (road.widthM * 0.5 + swWidth + apronWidth * 0.5), skipFn: isInsideJunction }
          );
          if (apronGeo) buckets.apron.push(apronGeo);

          // Soft urban green verge strip outside sidewalk forecourt
          const vergeGeo = buildRibbon(
            pts,
            greenStripW,
            (x, z) => this.terrain.sampleHeight(x, z) + priorityLift + 0.01,
            { uvTileLen: 8, sideOffset: side * (road.widthM * 0.5 + swWidth + apronWidth + greenStripW * 0.5), skipFn: isInsideJunction }
          );
          if (vergeGeo) buckets.verge.push(vergeGeo);

          // Painted black-and-white curb edge strip stopping cleanly at every junction mouth!
          const curbGeo = buildRibbon(
            pts,
            0.24,
            (x, z) => this.terrain.sampleHeight(x, z) + priorityLift + 0.12,
            { uvTileLen: 2.2, sideOffset: side * (road.widthM * 0.5 + 0.12), skipFn: isInsideJunction }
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
        { uvTileLen: 6, skipFn: isInsideJunction }
      );
      if (fpGeo) buckets.footpath.push(fpGeo);
    }

    // Smooth circular asphalt junction aprons LIFTED flush with the highest connecting road!
    for (const j of junctionList) {
      const r = Math.max(3.6, (j.r - 1.8));
      const cyl = new THREE.CircleGeometry(r, 16);
      cyl.rotateX(-Math.PI / 2);
      const lift = 0.04 + j.maxPri * 0.008 + 0.002;
      cyl.translate(j.x, this.terrain.sampleHeight(j.x, j.z) + lift, j.z);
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
    addMerged(buckets.apron, 'concrete', true, false, 'roads-aprons');
    addMerged(buckets.verge, 'grass', true, false, 'roads-verge');
    addMerged(buckets.curbs, 'curb_stripes', true, false, 'roads-curbs');
    addMerged(buckets.flyoverDeck, 'asphalt_oneway', true, true, 'flyover-decks');
    addMerged(buckets.flyoverGirder, 'concrete', true, true, 'flyover-girders');
    addMerged(buckets.flyoverParapet, 'concrete', true, true, 'flyover-parapets');

    // Structured Gandhipuram Flyover piers: hazard-striped base collar + slim concrete shaft + flared pier cap!
    if (pierPositions.length > 0) {
      const dummy = new THREE.Object3D();
      const concreteMat = this.materials.get('concrete');
      const hazardMat = this.materials.get('speed_breaker');

      const shafts = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.76, 0.86, 1, 12), concreteMat, pierPositions.length);
      const collars = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.92, 0.96, 1.35, 12), hazardMat, pierPositions.length);
      const caps = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.95, 1.9), concreteMat, pierPositions.length);
      const footings = new THREE.InstancedMesh(new THREE.BoxGeometry(2.6, 0.42, 2.6), concreteMat, pierPositions.length);

      pierPositions.forEach((p, idx) => {
        const shaftH = Math.max(2.0, p.h - 0.6);
        dummy.rotation.set(0, p.yaw, 0);

        dummy.position.set(p.x, p.y + shaftH * 0.5, p.z);
        dummy.scale.set(1, shaftH, 1);
        dummy.updateMatrix();
        shafts.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x, p.y + 0.72, p.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        collars.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x, p.y + 0.16, p.z);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        footings.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x, p.y + p.h - 0.62, p.z);
        dummy.scale.set(p.w, 1, 1);
        dummy.updateMatrix();
        caps.setMatrixAt(idx, dummy.matrix);
      });
      shafts.receiveShadow = true;
      shafts.name = 'flyover-piers';
      collars.name = 'flyover-pier-collars';
      caps.name = 'flyover-pier-caps';
      footings.name = 'flyover-pier-footings';
      group.add(shafts, collars, caps, footings);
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
