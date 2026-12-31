/**
 * BuildingGenerator.js
 * Converts all 4,222 real Gandhipuram OSM building footprints into distinct,
 * detailed Tamil Nadu 3D architecture WITHOUT altering their real positions/shapes:
 *   - 12 weathered plaster + bump + roughness facade palettes
 *   - Real perimeter roof parapet walls following each building's exact polygon
 *   - Concrete projecting floor cornice / balcony ledges
 *   - Instanced exterior AC outdoor units on building walls
 *   - Instanced rooftop Sintex water tanks (black & blue) + staircase headrooms
 *   - Tamil + English commercial storefronts, blade signs, awnings & lighting
 */

import * as THREE from 'three';

function hashStr(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

/** Builds wall, perimeter parapet rim, and weathered terrace cap with metre-scaled UVs. */
function buildFootprintMeshes(b, baseY, seed) {
  const outer = b.outer;
  const hM = Math.max(3.0, Math.min(36, b.heightM || 6.4));
  const parapetH = b.areaM2 > 45 && hM >= 4.5 ? 0.65 + (seed % 3) * 0.22 : 0.3;
  const wallU_Scale = 12.0;
  const wallV_Scale = 6.4;

  const positions = [];
  const uvs = [];
  const indices = [];

  // Perimeter parapet strip (outward face above terrace level!)
  const pPos = [];
  const pUv = [];
  const pIdx = [];

  for (let i = 0; i < outer.length; i++) {
    const a = outer[i];
    const c = outer[(i + 1) % outer.length];
    const edgeLen = Math.hypot(c[0] - a[0], c[1] - a[1]);
    if (edgeLen < 0.2) continue;

    const vBase = positions.length / 3;
    const u1 = edgeLen / wallU_Scale;
    const v1 = hM / wallV_Scale;
    positions.push(
      a[0], baseY - 0.5, a[1],
      c[0], baseY - 0.5, c[1],
      c[0], baseY + hM, c[1],
      a[0], baseY + hM, a[1]
    );
    uvs.push(0, 0, u1, 0, u1, v1, 0, v1);
    indices.push(vBase, vBase + 2, vBase + 1, vBase, vBase + 3, vBase + 2);

    // Parapet wall extending above the flat roof slab
    const pv = pPos.length / 3;
    pPos.push(
      a[0], baseY + hM, a[1],
      c[0], baseY + hM, c[1],
      c[0], baseY + hM + parapetH, c[1],
      a[0], baseY + hM + parapetH, a[1]
    );
    pUv.push(0, 0, edgeLen / 4, 0, edgeLen / 4, 0.4, 0, 0.4);
    pIdx.push(pv, pv + 2, pv + 1, pv, pv + 3, pv + 2);
  }

  const wallGeo = new THREE.BufferGeometry();
  wallGeo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  wallGeo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  wallGeo.setIndex(indices);
  wallGeo.computeVertexNormals();

  const parapetGeo = new THREE.BufferGeometry();
  parapetGeo.setAttribute('position', new THREE.Float32BufferAttribute(pPos, 3));
  parapetGeo.setAttribute('uv', new THREE.Float32BufferAttribute(pUv, 2));
  parapetGeo.setIndex(pIdx);
  parapetGeo.computeVertexNormals();

  // Flat weathered terrace cap
  const shape = new THREE.Shape(outer.map(([x, z]) => new THREE.Vector2(x, -z)));
  if (Array.isArray(b.holes)) {
    for (const h of b.holes) {
      if (h.length >= 3) shape.holes.push(new THREE.Path(h.map(([x, z]) => new THREE.Vector2(x, -z))));
    }
  }
  const roofGeo = new THREE.ShapeGeometry(shape);
  roofGeo.rotateX(-Math.PI / 2);
  roofGeo.translate(0, baseY + hM + 0.04, 0);

  return { wallGeo, parapetGeo, roofGeo, hM };
}

function mergeSimple(geos) {
  if (!geos.length) return null;
  let vCount = 0;
  let iCount = 0;
  for (const g of geos) {
    vCount += g.attributes.position.count;
    iCount += g.index ? g.index.count : g.attributes.position.count;
  }
  const positions = new Float32Array(vCount * 3);
  const normals = new Float32Array(vCount * 3);
  const uvs = new Float32Array(vCount * 2);
  const indices = new Uint32Array(iCount);
  let vo = 0;
  let io = 0;
  for (const g of geos) {
    positions.set(g.attributes.position.array, vo * 3);
    if (g.attributes.normal) normals.set(g.attributes.normal.array, vo * 3);
    if (g.attributes.uv) uvs.set(g.attributes.uv.array, vo * 2);
    if (g.index) {
      const idx = g.index.array;
      for (let i = 0; i < idx.length; i++) indices[io + i] = idx[i] + vo;
      io += idx.length;
    } else {
      for (let i = 0; i < g.attributes.position.count; i++) indices[io + i] = vo + i;
      io += g.attributes.position.count;
    }
    vo += g.attributes.position.count;
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  out.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  out.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}

export class BuildingGenerator {
  constructor(materials, terrain, shopGenerator) {
    this.materials = materials;
    this.terrain = terrain;
    this.shopGenerator = shopGenerator;
  }

  buildCityChunks(chunkDefs, shops = []) {
    const root = new THREE.Group();
    root.name = 'gandhipuram-buildings';
    const chunks = [];

    const shopList = shops || [];
    const tankPositions = [];
    const tankBluePositions = [];
    const headroomPositions = [];
    const acPositions = [];
    const ledgePositions = [];

    for (const def of chunkDefs) {
      const chunkGroup = new THREE.Group();
      chunkGroup.name = `chunk-${def.key}`;
      const wallBuckets = new Map();
      const roofGeos = [];
      const parapetGeos = [];
      const storefrontGroup = new THREE.Group();
      let storefrontCount = 0;

      for (const b of def.buildings) {
        if (!b.outer || b.outer.length < 3) continue;
        if (b.category === 'transit' && /bus stand/i.test(b.name || '')) continue;

        const seed = hashStr(b.osmId || `${b.centroid[0]},${b.centroid[1]}`);
        const baseY = this.terrain.sampleHeight(b.centroid[0], b.centroid[1]);

        let wallGeo;
        let parapetGeo;
        let roofGeo;
        let hM;
        try {
          ({ wallGeo, parapetGeo, roofGeo, hM } = buildFootprintMeshes(b, baseY, seed));
        } catch {
          continue;
        }

        const isCom = b.category === 'commercial' || b.category === 'mixed_use' || b.category === 'transit';
        const palKey = `${isCom ? 'com' : 'res'}_${seed % 12}`;
        if (!wallBuckets.has(palKey)) {
          wallBuckets.set(palKey, { mat: this.materials.getFacadeMaterial(b.category, seed), geos: [] });
        }
        wallBuckets.get(palKey).geos.push(wallGeo);
        roofGeos.push(roofGeo);
        parapetGeos.push(parapetGeo);

        // Rooftop Sintex water tanks & staircase headrooms
        if (b.areaM2 > 45 && hM >= 5.5) {
          if (seed % 3 !== 0) {
            const tx = b.centroid[0] + ((seed % 7) - 3) * 0.8;
            const tz = b.centroid[1] + (((seed >> 3) % 7) - 3) * 0.8;
            const list = seed % 5 === 0 ? tankBluePositions : tankPositions;
            list.push({ x: tx, y: baseY + hM + 0.65, z: tz, s: 0.72 + (seed % 4) * 0.14 });
          }
          if (b.areaM2 > 90 && seed % 2 === 0) {
            headroomPositions.push({
              x: b.centroid[0],
              y: baseY + hM + 1.25,
              z: b.centroid[1],
              rot: b.angleRad || 0,
              w: 2.5 + (seed % 3) * 0.6,
              d: 2.4 + (seed % 2) * 0.6
            });
          }
        }

        // Exterior wall-mounted AC units & projecting concrete chajja / balcony ledges
        if (b.areaM2 > 50 && hM >= 5.2) {
          let bestLen = 0;
          let bestA = null;
          let bestB = null;
          for (let i = 0; i < b.outer.length; i++) {
            const a = b.outer[i];
            const c = b.outer[(i + 1) % b.outer.length];
            const l = Math.hypot(c[0] - a[0], c[1] - a[1]);
            if (l > bestLen) { bestLen = l; bestA = a; bestB = c; }
          }
          if (bestA && bestLen > 5.5) {
            const mx = (bestA[0] + bestB[0]) * 0.5;
            const mz = (bestA[1] + bestB[1]) * 0.5;
            let nx = -(bestB[1] - bestA[1]) / bestLen;
            let nz = (bestB[0] - bestA[0]) / bestLen;
            if (nx * (mx - b.centroid[0]) + nz * (mz - b.centroid[1]) < 0) { nx = -nx; nz = -nz; }
            const yaw = Math.atan2(nx, nz);

            if (seed % 3 === 0) {
              acPositions.push({
                x: mx + nx * 0.28,
                y: baseY + 4.8 + (seed % 2) * 2.8,
                z: mz + nz * 0.28,
                yaw
              });
            }
            // Projecting floor cornice / sunshade balcony slab (gives real 3D relief!)
            if (seed % 2 === 0 && bestLen >= 6.5) {
              const floors = Math.min(3, Math.floor(hM / 3.4));
              for (let fl = 1; fl <= floors; fl++) {
                ledgePositions.push({
                  x: mx + nx * 0.34,
                  y: baseY + fl * 3.35,
                  z: mz + nz * 0.34,
                  yaw,
                  w: Math.min(bestLen * 0.78, 12.5)
                });
              }
            }
          }
        }

        // Attach rich Tamil + English storefronts — dense along Cross Cut Road & commercial corridors!
        const nearCrossCut = Math.abs(b.centroid[1] - 135) < 280 && b.centroid[0] > -960 && b.centroid[0] < 500;
        const isCommercialCorridor =
          nearCrossCut ||
          b.category === 'commercial' ||
          b.category === 'mixed_use' ||
          seed % 3 === 0;
        const cap = nearCrossCut ? 78 : 42;
        if (isCommercialCorridor && storefrontCount < cap) {
          const nearbyShop = shopList.find(
            (s) => Math.hypot(s.pos[0] - b.centroid[0], s.pos[1] - b.centroid[1]) < 24
          );
          this.shopGenerator.attachStorefront(storefrontGroup, b, seed, nearbyShop || null);
          storefrontCount++;
        }
      }

      for (const bucket of wallBuckets.values()) {
        const merged = mergeSimple(bucket.geos);
        if (!merged) continue;
        const mesh = new THREE.Mesh(merged, bucket.mat);
        mesh.castShadow = false;
        mesh.receiveShadow = true;
        chunkGroup.add(mesh);
      }

      const mergedRoof = mergeSimple(roofGeos);
      if (mergedRoof) {
        const roofMesh = new THREE.Mesh(mergedRoof, this.materials.get('roof'));
        roofMesh.receiveShadow = true;
        chunkGroup.add(roofMesh);
      }

      const mergedParapet = mergeSimple(parapetGeos);
      if (mergedParapet) {
        const pMesh = new THREE.Mesh(mergedParapet, this.materials.get('concrete'));
        pMesh.receiveShadow = true;
        chunkGroup.add(pMesh);
      }

      if (storefrontGroup.children.length > 0) chunkGroup.add(storefrontGroup);

      root.add(chunkGroup);
      chunks.push({
        group: chunkGroup,
        centerX: def.centerX,
        centerZ: def.centerZ,
        storefronts: storefrontGroup
      });
    }

    const dummy = new THREE.Object3D();

    const addTanks = (list, matName) => {
      if (!list.length) return;
      const geo = new THREE.CylinderGeometry(0.68, 0.72, 1.25, 8);
      const inst = new THREE.InstancedMesh(geo, this.materials.get(matName), list.length);
      list.forEach((p, idx) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.setScalar(p.s);
        dummy.updateMatrix();
        inst.setMatrixAt(idx, dummy.matrix);
      });
      root.add(inst);
    };
    addTanks(tankPositions, 'water_tank');
    addTanks(tankBluePositions, 'water_tank_blue');

    if (headroomPositions.length > 0) {
      const hrGeo = new THREE.BoxGeometry(1, 2.4, 1);
      const hrInst = new THREE.InstancedMesh(hrGeo, this.materials.get('concrete'), headroomPositions.length);
      headroomPositions.forEach((p, idx) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.scale.set(p.w, 1, p.d);
        dummy.updateMatrix();
        hrInst.setMatrixAt(idx, dummy.matrix);
      });
      root.add(hrInst);
    }

    if (acPositions.length > 0) {
      const acGeo = new THREE.BoxGeometry(0.88, 0.62, 0.36);
      const acInst = new THREE.InstancedMesh(acGeo, this.materials.get('ac_metal'), acPositions.length);
      acPositions.forEach((p, idx) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        acInst.setMatrixAt(idx, dummy.matrix);
      });
      acInst.name = 'facade-ac-units';
      root.add(acInst);
    }

    if (ledgePositions.length > 0) {
      const ledgeGeo = new THREE.BoxGeometry(1, 0.24, 0.72);
      const ledgeInst = new THREE.InstancedMesh(ledgeGeo, this.materials.get('concrete'), ledgePositions.length);
      ledgePositions.forEach((p, idx) => {
        dummy.position.set(p.x, p.y, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.set(p.w, 1, 1);
        dummy.updateMatrix();
        ledgeInst.setMatrixAt(idx, dummy.matrix);
      });
      ledgeInst.name = 'facade-chajja-ledges';
      root.add(ledgeInst);
    }

    return { root, chunks };
  }
}
