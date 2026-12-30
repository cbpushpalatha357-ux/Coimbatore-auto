/**
 * TrafficManager.js
 * Spawns & manages left-hand Indian traffic using REAL City Pack GLB vehicles
 * (bus, car, car_2, suv, van, motorcycle) + procedural Indian autos & delivery trucks.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { VehicleGenerator } from '../procedural/VehicleGenerator.js';
import { TrafficAI } from './TrafficAI.js';

const TYPE_POOL = ['auto', 'motorcycle', 'van', 'suv', 'car', 'bus', 'auto', 'car_2', 'delivery', 'motorcycle'];

const GLB_VEHICLE_SPECS = [
  { key: 'bus', url: '/models/vehicles/bus.glb', targetLen: 8.8 },
  { key: 'car', url: '/models/vehicles/car.glb', targetLen: 3.9 },
  { key: 'car_2', url: '/models/vehicles/car_2.glb', targetLen: 3.85 },
  { key: 'suv', url: '/models/vehicles/suv.glb', targetLen: 4.4 },
  { key: 'van', url: '/models/vehicles/van.glb', targetLen: 4.3 },
  { key: 'motorcycle', url: '/models/vehicles/motorcycle.glb', targetLen: 2.05 }
];

export class TrafficManager {
  constructor(roadNetwork, terrain) {
    this.roadNetwork = roadNetwork;
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.group.name = 'gandhipuram-traffic';
    this.spawnEdges = roadNetwork.getMajorSpawnEdges();
    this.agents = [];
    this.glbPrototypes = new Map();
    this._loadVehicleGLBs();
  }

  _loadVehicleGLBs() {
    const loader = new GLTFLoader();
    GLB_VEHICLE_SPECS.forEach((spec) => {
      loader.load(
        spec.url,
        (gltf) => {
          const root = gltf.scene;
          root.traverse((o) => {
            if (o.isMesh) {
              o.castShadow = false;
              o.receiveShadow = false;
            }
          });
          const rawBox = new THREE.Box3().setFromObject(root);
          const size = new THREE.Vector3();
          rawBox.getSize(size);
          // Rotate so longest horizontal axis lies along Z (our traffic forward axis)
          if (size.x > size.z) {
            root.rotation.y = Math.PI / 2;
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
          this.glbPrototypes.set(spec.key, root);

          // Upgrade already-spawned matching procedural vehicles in place!
          for (const ai of this.agents) {
            if (ai.type === spec.key && !ai.mesh.userData.isGlb) {
              const upgraded = this._createVehicleMesh(spec.key, 0);
              upgraded.position.copy(ai.mesh.position);
              upgraded.rotation.copy(ai.mesh.rotation);
              upgraded.visible = ai.mesh.visible;
              this.group.remove(ai.mesh);
              this.group.add(upgraded);
              ai.mesh = upgraded;
            }
          }
        },
        undefined,
        () => {}
      );
    });
  }

  _createVehicleMesh(type, idx) {
    const proto = this.glbPrototypes.get(type);
    if (proto) {
      const holder = new THREE.Group();
      holder.add(proto.clone(true));
      holder.userData = {
        isGlb: true,
        radius: type === 'bus' ? 4.6 : type === 'motorcycle' ? 1.15 : type === 'van' || type === 'suv' ? 2.3 : 2.0
      };
      return holder;
    }
    const fallbackType = type === 'car' || type === 'car_2' || type === 'suv' ? 'sedan' : type === 'van' ? 'delivery' : type === 'motorcycle' ? 'scooter' : type;
    return VehicleGenerator.createVehicle(fallbackType, idx);
  }

  populate(count = 24) {
    this.clear();
    if (!this.spawnEdges.length) return;
    for (let i = 0; i < count; i++) {
      const type = TYPE_POOL[i % TYPE_POOL.length];
      const mesh = this._createVehicleMesh(type, i);
      const edge = this.spawnEdges[Math.floor(Math.random() * this.spawnEdges.length)];
      const speed =
        type === 'bus' ? 6.2 + Math.random() * 2.0
          : type === 'motorcycle' ? 8.8 + Math.random() * 3.0
          : type === 'auto' ? 7.2 + Math.random() * 2.2
          : 8.0 + Math.random() * 2.6;
      const ai = new TrafficAI(mesh, edge, speed, type);
      ai.t = Math.random() * edge.len * 0.8;
      this.group.add(mesh);
      this.agents.push(ai);
    }
  }

  clear() {
    while (this.group.children.length > 0) this.group.remove(this.group.children[0]);
    this.agents = [];
  }

  honkAt(px, pz) {
    let yielded = 0;
    for (const ai of this.agents) {
      if (ai.reactToHorn(px, pz)) yielded++;
    }
    return yielded;
  }

  update(dt, playerX, playerZ, cullDist = 360) {
    for (const ai of this.agents) {
      const alive = ai.update(dt, this.roadNetwork, this.terrain, playerX, playerZ, this.agents);
      if (!alive) {
        ai.edge = this.spawnEdges[Math.floor(Math.random() * this.spawnEdges.length)];
        ai.t = 0;
      }
      ai.mesh.visible = Math.hypot(ai.x - playerX, ai.z - playerZ) < cullDist;
    }
  }

  checkPlayerCollision(px, pz, playerRadius = 1.2) {
    for (const ai of this.agents) {
      if (!ai.mesh.visible) continue;
      const d = Math.hypot(ai.x - px, ai.z - pz);
      const minD = ai.radius * 0.72 + playerRadius;
      if (d < minD && d > 0.01) {
        return { hit: true, nx: (px - ai.x) / d, nz: (pz - ai.z) / d, push: minD - d };
      }
    }
    return { hit: false };
  }
}
