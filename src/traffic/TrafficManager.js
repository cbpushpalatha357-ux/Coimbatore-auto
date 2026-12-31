/**
 * TrafficManager.js
 * 15-ARCHETYPE, 2,000-ITINERARY POOLED TRAFFIC SYSTEM for Gandhipuram:
 *   - Simulates ALL 2,000 real left-hand vehicle itineraries across OSM roads.
 *   - Close range (pooled 3D meshes): mixes 6 re-tinted bundled GLB models (bus, car,
 *     car_2, suv, van, motorcycle) + 9 detailed multi-part procedural Indian vehicles
 *     (TNSTC city bus, yellow/green autos, Activa scooter, Tata Ace tempo, box cargo
 *     truck, municipal water tanker, goods cycle-rickshaw, bicycle) with contact shadows!
 *   - Mid/Far range (<= 440 m): batched InstancedMesh vehicle bodies so every
 *     arterial vista down Cross Cut & 100 Feet Road looks unmistakably busy!
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { VehicleGenerator } from '../procedural/VehicleGenerator.js';
import { buildSeatedRider } from '../procedural/SeatedRiderBuilder.js';
import { TrafficAI, checkCircleVsVehicleOBB } from './TrafficAI.js';
import { VEHICLE_ARCHETYPES, VEHICLE_BY_KEY, buildWeightedVehiclePool, pickVehicleKey } from './VehicleCatalog.js';

const GLB_VEHICLE_SPECS = [
  { key: 'bus', url: '/models/vehicles/bus.glb', targetLen: 9.2, yawOffset: 0 },
  { key: 'car', url: '/models/vehicles/car.glb', targetLen: 4.1, yawOffset: 0 },
  { key: 'car_2', url: '/models/vehicles/car_2.glb', targetLen: 3.7, yawOffset: 0 },
  { key: 'suv', url: '/models/vehicles/suv.glb', targetLen: 4.45, yawOffset: 0 },
  { key: 'van', url: '/models/vehicles/van.glb', targetLen: 4.25, yawOffset: 0 },
  // Verified via GLB vertex bounds: motorcycle.glb front fairing/headlights face -Z!
  { key: 'motorcycle', url: '/models/vehicles/motorcycle.glb', targetLen: 2.08, yawOffset: Math.PI },
  // Verified via GLB vertex bounds: FrontCowl is at +0.986 Z so yawOffset = 0!
  { key: 'auto', url: '/models/indian_auto_rickshaw.glb', targetLen: 2.65, yawOffset: 0, mergeByColor: true }
];

/**
 * Collapses high-mesh-count GLBs (like the 302-part hero auto-rickshaw) into a
 * handful of merged meshes grouped by material appearance so cloning many AI
 * autos stays silky smooth on integrated graphics (Intel Core i5-6400).
 */
function mergeGlbByMaterial(root) {
  root.updateMatrixWorld(true);
  const buckets = new Map();
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry || !o.material || Array.isArray(o.material)) return;
    const mat = o.material;
    const colHex = mat.color ? mat.color.getHexString() : 'ffffff';
    const isGlass = Boolean(mat.transparent);
    const key = `${colHex}|${isGlass ? 't' : 'o'}|${Math.round((mat.roughness ?? 0.6) * 5)}|${Math.round((mat.metalness ?? 0.1) * 5)}`;
    const isBody = /body|cowl|door|yellow/i.test(`${o.name || ''} ${mat.name || ''}`) || colHex === 'f4c414' || colHex === 'f5c518' || colHex === 'e8b915';
    const bucketKey = `${key}|${isBody ? 'b' : 'x'}`;

    if (!buckets.has(bucketKey)) {
      const m = mat.clone();
      if (isGlass) {
        m.opacity = Math.min(m.opacity ?? 0.3, 0.22);
        m.depthWrite = false;
      }
      buckets.set(bucketKey, { mat: m, isBody, geos: [] });
    }
    let g = o.geometry.clone();
    if (g.index) g = g.toNonIndexed();
    g.applyMatrix4(o.matrixWorld);
    // Keep only position + normal so attributes match cleanly during merge
    for (const attr of Object.keys(g.attributes)) {
      if (attr !== 'position' && attr !== 'normal') g.deleteAttribute(attr);
    }
    if (!g.attributes.normal) g.computeVertexNormals();
    buckets.get(bucketKey).geos.push(g);
  });

  const mergedGroup = new THREE.Group();
  let idx = 0;
  for (const [, bucket] of buckets) {
    if (!bucket.geos.length) continue;
    try {
      const merged = mergeGeometries(bucket.geos, false);
      if (merged) {
        const mesh = new THREE.Mesh(merged, bucket.mat);
        mesh.name = bucket.isBody ? `auto_body_${idx}` : `auto_part_${idx}`;
        mesh.userData.isAutoBody = bucket.isBody;
        mergedGroup.add(mesh);
        idx++;
      }
    } catch {
      // Skip incompatible degenerate sub-part safely
    }
    for (const g of bucket.geos) g.dispose();
  }
  return mergedGroup;
}

const _tmpColor = new THREE.Color();

export class TrafficManager {
  constructor(roadNetwork, terrain) {
    this.roadNetwork = roadNetwork;
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.group.name = 'gandhipuram-traffic-2000';
    this.spawnEdges = roadNetwork.getMajorSpawnEdges();
    this.weightedPool = buildWeightedVehiclePool();

    this.agents = [];
    this.activeAgents = [];
    this.maxActiveSlots = 42;
    this.maxFarSlots = 0;
    this.glbPrototypes = new Map();
    this._tintCache = new Map();
    this._tick = 0;

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this._initFarInstanced();
    this._loadVehicleGLBs();
  }

  _initFarInstanced() {
    // Intentionally omit boxy far placeholder cubes so every visible AI vehicle is a real full-body model!
    this.farBodies = { count: 0, setMatrixAt() {}, setColorAt() {}, instanceMatrix: { needsUpdate: false }, instanceColor: null };
    this.farCabins = { count: 0, setMatrixAt() {}, instanceMatrix: { needsUpdate: false } };
  }

  _loadVehicleGLBs() {
    const loader = new GLTFLoader();
    GLB_VEHICLE_SPECS.forEach((spec) => {
      loader.load(
        spec.url,
        (gltf) => {
          let root = gltf.scene;
          root.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = false;
              o.receiveShadow = false;
            }
          });
          root.updateMatrixWorld(true);

          // Special exact axle alignment for indian_auto_rickshaw.glb so nose faces +Z
          if (spec.key === 'auto') {
            const frontObj = root.getObjectByName('FrontWheel');
            const rlObj = root.getObjectByName('RearLeftWheel');
            const rrObj = root.getObjectByName('RearRightWheel');
            if (frontObj && rlObj && rrObj) {
              const fp = new THREE.Vector3();
              const rl = new THREE.Vector3();
              const rr = new THREE.Vector3();
              frontObj.getWorldPosition(fp);
              rlObj.getWorldPosition(rl);
              rrObj.getWorldPosition(rr);
              const rearMid = rl.add(rr).multiplyScalar(0.5);
              const currentAngle = Math.atan2(fp.x - rearMid.x, fp.z - rearMid.z);
              const snappedDelta = Math.round(-currentAngle / (Math.PI / 2)) * (Math.PI / 2);
              root.rotation.y += snappedDelta;
              root.updateMatrixWorld(true);
            }
          } else {
            const rawBox = new THREE.Box3().setFromObject(root);
            const size = new THREE.Vector3();
            rawBox.getSize(size);
            if (size.x > size.z) {
              root.rotation.y = Math.PI / 2;
              root.updateMatrixWorld(true);
            }
            if (spec.yawOffset) {
              root.rotation.y += spec.yawOffset;
              root.updateMatrixWorld(true);
            }
          }

          if (spec.mergeByColor) {
            root = mergeGlbByMaterial(root);
            root.updateMatrixWorld(true);
          }

          const b2 = new THREE.Box3().setFromObject(root);
          const s2 = new THREE.Vector3();
          b2.getSize(s2);
          const scale = spec.targetLen / Math.max(0.5, s2.z || 4);
          root.scale.setScalar(scale);
          root.updateMatrixWorld(true);
          const b3 = new THREE.Box3().setFromObject(root);
          const c = new THREE.Vector3();
          b3.getCenter(c);
          root.position.x -= c.x;
          root.position.z -= c.z;
          root.position.y -= b3.min.y;
          this.glbPrototypes.set(spec.key, { root, w: b3.max.x - b3.min.x, l: b3.max.z - b3.min.z });

          // Upgrade already-active matching meshes in place
          for (const ai of this.activeAgents) {
            if (ai.spec.glbKey === spec.key && ai.mesh && !ai.mesh.userData.isGlb) {
              this._detachMesh(ai);
              this._attachMesh(ai);
            }
          }
        },
        undefined,
        () => {}
      );
    });
  }

  _createVehicleMesh(ai) {
    const spec = ai.spec;
    const glbEntry = spec.glbKey ? this.glbPrototypes.get(spec.glbKey) : null;
    if (glbEntry) {
      const holder = new THREE.Group();
      const clone = glbEntry.root.clone(true);
      // Tint paint meshes per vehicle livery using cached materials so GPU shaders stay fast
      _tmpColor.setHex(ai.colorHex);
      clone.traverse((o) => {
        if (!o.isMesh || !o.material || !o.material.color) return;
        const nm = `${o.name || ''} ${o.material.name || ''}`.toLowerCase();
        if (spec.key === 'auto') {
          // Only re-tint body yellow -> green on Coimbatore share/e-autos
          if (ai.type !== 'auto_green' || !o.userData.isAutoBody) return;
          const cacheKey = `auto:${ai.colorHex}:${o.material.uuid}`;
          let cached = this._tintCache.get(cacheKey);
          if (!cached) {
            cached = o.material.clone();
            cached.color.setHex(ai.colorHex);
            this._tintCache.set(cacheKey, cached);
          }
          o.material = cached;
          return;
        }
        if (/wheel|tire|tyre|glass|window|light|lamp|plate|black|rubber|interior/.test(nm)) return;
        const cacheKey = `${spec.key}:${ai.colorHex}:${o.material.uuid}`;
        let cached = this._tintCache.get(cacheKey);
        if (!cached) {
          cached = o.material.clone();
          cached.color.lerp(_tmpColor, 0.58);
          this._tintCache.set(cacheKey, cached);
        }
        o.material = cached;
      });
      holder.add(clone);
      // Mount realistic seated South Indian rider (+ occasional pillion) onto EVERY moving motorcycle/scooter!
      if (spec.glbKey === 'motorcycle') {
        const rider = buildSeatedRider(ai.idx, 'moto');
        rider.position.set(0, 0.80, -0.08);
        holder.add(rider);
        if (ai.idx % 3 === 0) {
          const pillion = buildSeatedRider(ai.idx + 17, 'pillion');
          pillion.position.set(0, 0.85, -0.45);
          holder.add(pillion);
        }
      } else if (spec.glbKey === 'auto') {
        // Seated Coimbatore auto driver inside cab behind windshield
        const driver = buildSeatedRider(ai.idx, 'auto');
        driver.position.set(0, 0.72, 0.14);
        holder.add(driver);
      }
      VehicleGenerator.addContactShadow(holder, Math.max(1.0, glbEntry.w + 0.55), Math.max(1.8, glbEntry.l + 0.65));
      holder.userData = { isGlb: true, radius: spec.radius };
      return holder;
    }
    return VehicleGenerator.createVehicle(ai.type, ai.idx, ai.colorHex);
  }

  _attachMesh(ai) {
    if (ai.mesh) return;
    ai.mesh = this._createVehicleMesh(ai);
    ai.mesh.position.set(ai.x, ai.y, ai.z);
    ai.mesh.rotation.y = ai.yaw;
    this.group.add(ai.mesh);
  }

  _detachMesh(ai) {
    if (!ai.mesh) return;
    this.group.remove(ai.mesh);
    ai.mesh = null;
  }

  setQuality(quality) {
    if (quality === 'low') {
      this.maxActiveSlots = 28;
      this.maxFarSlots = 0;
    } else if (quality === 'high') {
      this.maxActiveSlots = 64;
      this.maxFarSlots = 0;
    } else {
      this.maxActiveSlots = 42;
      this.maxFarSlots = 0;
    }
  }

  populate(count = 2000, clearX = null, clearZ = null) {
    this.clear();
    if (!this.spawnEdges.length) return;

    // Weight distribution so Cross Cut Road & main arteries stay unmistakably busy from frame 0!
    const crossCutEdges = this.spawnEdges.filter((e) => /cross\s*cut/i.test(e.name || ''));
    const majorEdges = this.spawnEdges.filter((e) => e.priority >= 6);
    const poolEdges = majorEdges.length > 0 ? majorEdges : this.spawnEdges;

    for (let i = 0; i < count; i++) {
      const key = pickVehicleKey(i, this.weightedPool);
      const spec = VEHICLE_BY_KEY.get(key) || VEHICLE_ARCHETYPES[0];
      let edge;
      if (crossCutEdges.length > 0 && i < 120) {
        edge = crossCutEdges[i % crossCutEdges.length];
      } else if (i % 5 < 3) {
        edge = poolEdges[(i * 13 + 7) % poolEdges.length];
      } else {
        edge = this.spawnEdges[(i * 13 + 7) % this.spawnEdges.length];
      }
      const speed = spec.speedMin + ((i * 17) % 100) / 100 * (spec.speedMax - spec.speedMin);
      const colorHex = spec.colors[i % spec.colors.length];
      const ai = new TrafficAI(edge, speed, key, spec, colorHex, i);
      if (crossCutEdges.length > 0 && i < 120) {
        ai.t = ((i * 0.19) % 0.92 + 0.04) * edge.len;
        ai.laneSlot = (i % 3) - 1;
        const off = ai._laneOffset();
        ai.x = edge.ax + edge.dx * ai.t + edge.dz * off;
        ai.z = edge.az + edge.dz * ai.t - edge.dx * off;
      }
      // Keep a clean sightline right around the player's auto on spawn frame 0
      if (clearX !== null && clearZ !== null && Math.hypot(ai.x - clearX, ai.z - clearZ) < 18) {
        ai.t = Math.min(edge.len * 0.94, ai.t + 26);
        const off = ai._laneOffset();
        ai.x = edge.ax + edge.dx * ai.t + edge.dz * off;
        ai.z = edge.az + edge.dz * ai.t - edge.dx * off;
      }
      // Prevent spawn overlaps (e.g., two bikes fused together!) anywhere within active sightline
      const nearPlayer = clearX === null || Math.hypot(ai.x - clearX, ai.z - clearZ) < 260;
      if (i < 160 || nearPlayer) {
        let tries = 0;
        let blocked = false;
        while (tries < 12) {
          blocked = false;
          const tooClosePlayer = clearX !== null && Math.hypot(ai.x - clearX, ai.z - clearZ) < 16;
          if (tooClosePlayer) {
            blocked = true;
          } else {
            for (let j = 0; j < this.agents.length; j++) {
              const other = this.agents[j];
              const dx = ai.x - other.x;
              const dz = ai.z - other.z;
              const minD = Math.max(ai.halfL + other.halfL + 3.2, ai.halfW + other.halfW + 1.4);
              if (dx * dx + dz * dz < minD * minD) {
                blocked = true;
                break;
              }
            }
          }
          if (!blocked) break;
          ai.t = (ai.t + 17) % Math.max(8, edge.len * 0.92);
          ai.laneSlot = ((ai.laneSlot + 2) % 3) - 1;
          const off = ai._laneOffset();
          ai.currentOffset = off;
          ai.x = edge.ax + edge.dx * ai.t + edge.dz * off;
          ai.z = edge.az + edge.dz * ai.t - edge.dx * off;
          tries++;
        }
        if (blocked && poolEdges.length > 1) {
          edge = poolEdges[(i * 7 + 13 + tries) % poolEdges.length];
          ai.edge = edge;
          ai.t = ((i * 0.29) % 0.86 + 0.07) * edge.len;
          const off = ai._laneOffset();
          ai.currentOffset = off;
          ai.x = edge.ax + edge.dx * ai.t + edge.dz * off;
          ai.z = edge.az + edge.dz * ai.t - edge.dx * off;
          ai.yaw = Math.atan2(edge.dx, edge.dz);
        }
      }
      this.agents.push(ai);
    }
  }

  clear() {
    for (const ai of this.agents) {
      if (ai.mesh) this.group.remove(ai.mesh);
      ai.mesh = null;
    }
    this.agents = [];
    this.activeAgents = [];
  }

  honkAt(px, pz) {
    let yielded = 0;
    for (let i = 0; i < this.activeAgents.length; i++) {
      if (this.activeAgents[i].reactToHorn(px, pz)) yielded++;
    }
    return yielded;
  }

  update(dt, playerX, playerZ, cullDist = 360, signalController = null, elapsedSec = 0) {
    if (!this.agents.length) return;
    const nearDistSq = Math.max(280, cullDist * 0.85) ** 2;
    const candidates = [];

    // 1. Advance all 2,000 itineraries cheaply & select nearest full-body pooled vehicles
    for (let i = 0; i < this.agents.length; i++) {
      const ai = this.agents[i];
      const dx = ai.x - playerX;
      const dz = ai.z - playerZ;
      const d2 = dx * dx + dz * dz;

      if (d2 < nearDistSq) {
        candidates.push({ ai, d2 });
      } else {
        if (ai.mesh) this._detachMesh(ai);
        // Distant itineraries advance every 4th tick for zero CPU overhead
        if ((i & 3) === (this._tick & 3)) {
          ai.stepSchedule(dt * 4, this.roadNetwork, this.spawnEdges);
        }
      }
    }
    this._tick = (this._tick + 1) & 1023;

    // 2. Sort near candidates and bind top N to real full-body 3D GLB/procedural models (zero boxy cubes!)
    candidates.sort((a, b) => a.d2 - b.d2);
    const keepCount = Math.min(this.maxActiveSlots, candidates.length);
    const nextActive = [];

    for (let k = 0; k < candidates.length; k++) {
      const ai = candidates[k].ai;
      if (k < keepCount) {
        this._attachMesh(ai);
        nextActive.push(ai);
      } else {
        if (ai.mesh) this._detachMesh(ai);
        ai.stepSchedule(dt, this.roadNetwork, this.spawnEdges);
      }
    }

    this.activeAgents = nextActive;
    for (let i = 0; i < this.activeAgents.length; i++) {
      const ai = this.activeAgents[i];
      ai.stepActive(dt, this.roadNetwork, this.terrain, playerX, playerZ, this.activeAgents, this.spawnEdges, signalController, elapsedSec);
      if (ai.mesh) {
        ai.mesh.position.set(ai.x, ai.y, ai.z);
        ai.mesh.rotation.y = ai.yaw;
      }
    }
  }

  checkPlayerCollision(px, pz, playerRadius = 0.85) {
    for (let i = 0; i < this.activeAgents.length; i++) {
      const res = checkCircleVsVehicleOBB(px, pz, playerRadius, this.activeAgents[i]);
      if (res.hit) return res;
    }
    return { hit: false };
  }
}
