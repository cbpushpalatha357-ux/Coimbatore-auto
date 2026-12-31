/**
 * AssetPropLoader.js
 * Populates Gandhipuram sidewalks, Cross Cut Road forecourts, Town & Central Bus Stands,
 * and Rajaji Statue with real local GLB props from:
 *   - City Pack (ATM, bench, billboard, power box, trash can, dumpster, planter, flower pot, cone)
 *   - Urban Clutter (barrier, boxes, tires, trash bag, bus stop sign)
 *   - Low Poly Outdoor Decorations (flower bed, garden lamp, parasol, table, chair, fountain)
 *   - Stylized Nature MegaKit (bush, grass)
 *
 * All props auto-ground at y = 0, disable castShadow for i5-6400 FPS, and stay outside
 * road carriageways.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

const PROP_DEFS = [
  { key: 'atm', url: '/models/props/atm.glb', targetH: 2.1 },
  { key: 'bench', url: '/models/bench.glb', targetH: 0.85 },
  { key: 'billboard', url: '/models/billboard.glb', targetH: 6.2 },
  { key: 'power_box', url: '/models/power_box.glb', targetH: 1.4 },
  { key: 'trash_can', url: '/models/props/trash_can.glb', targetH: 0.95 },
  { key: 'dumpster', url: '/models/props/dumpster.glb', targetH: 1.25 },
  { key: 'planter', url: '/models/props/planter.glb', targetH: 1.1 },
  { key: 'flower_pot', url: '/models/props/flower_pot.glb', targetH: 0.72 },
  { key: 'cone', url: '/models/props/cone.glb', targetH: 0.65 },
  { key: 'barrier', url: '/models/props/barrier.glb', targetH: 0.95 },
  { key: 'boxes', url: '/models/props/boxes.glb', targetH: 0.75 },
  { key: 'tires', url: '/models/props/tires.glb', targetH: 0.65 },
  { key: 'trash_bag', url: '/models/props/trash_bag.glb', targetH: 0.62 },
  { key: 'bus_stop_sign', url: '/models/props/bus_stop_sign.glb', targetH: 2.6 },
  { key: 'flower_bed', url: '/models/props/flower_bed.glb', targetH: 0.52 },
  { key: 'garden_lamp', url: '/models/props/garden_lamp.glb', targetH: 3.1 },
  { key: 'parasol', url: '/models/props/parasol.glb', targetH: 2.6 },
  { key: 'table', url: '/models/props/table.glb', targetH: 0.78 },
  { key: 'chair', url: '/models/props/chair.glb', targetH: 0.85 },
  { key: 'fountain', url: '/models/props/fountain.glb', targetH: 2.1 },
  { key: 'bush', url: '/models/props/bush.glb', targetH: 1.15 },
  { key: 'grass', url: '/models/props/grass.glb', targetH: 0.45 },
  // Real full-body GLB vehicles for sidewalk/forecourt parking (zero boxy dummy models!)
  { key: 'parked_bike', url: '/models/vehicles/motorcycle.glb', targetLen: 2.02, yawOffset: Math.PI },
  { key: 'parked_car', url: '/models/vehicles/car.glb', targetLen: 4.05, yawOffset: 0 },
  { key: 'parked_car_2', url: '/models/vehicles/car_2.glb', targetLen: 3.6, yawOffset: 0 },
  { key: 'parked_suv', url: '/models/vehicles/suv.glb', targetLen: 4.35, yawOffset: 0 }
];

const PARKED_COLORS = [0xf8fafc, 0x991b1b, 0x1d4ed8, 0x334155, 0x0f766e, 0xd97706, 0x1e293b];
const _tintCol = new THREE.Color();

export class AssetPropLoader {
  constructor(terrain, buildingLoader) {
    this.terrain = terrain;
    this.buildingLoader = buildingLoader;
    this.group = new THREE.Group();
    this.group.name = 'gandhipuram-glb-props';
    this.prototypes = new Map();
    this._tintCache = new Map();
    this.placedGroups = [];
  }

  async loadAndPopulate(roads, trafficNodes = [], keyLocations = []) {
    const loader = new GLTFLoader();
    await Promise.all(
      PROP_DEFS.map(
        (def) =>
          new Promise((resolve) => {
            loader.load(
              def.url,
              (gltf) => {
                const root = gltf.scene;
                root.traverse((o) => {
                  if (o.isMesh) {
                    o.castShadow = false;
                    o.receiveShadow = false;
                  }
                });
                const rawBox = new THREE.Box3().setFromObject(root);
                const rawSize = new THREE.Vector3();
                rawBox.getSize(rawSize);
                if (def.targetLen) {
                  if (rawSize.x > rawSize.z) {
                    root.rotation.y = Math.PI / 2;
                    root.updateMatrixWorld(true);
                  }
                  if (def.yawOffset) {
                    root.rotation.y += def.yawOffset;
                    root.updateMatrixWorld(true);
                  }
                  const b2 = new THREE.Box3().setFromObject(root);
                  const s2 = new THREE.Vector3();
                  b2.getSize(s2);
                  root.scale.setScalar(def.targetLen / Math.max(0.4, s2.z || 2));
                } else {
                  root.scale.setScalar(def.targetH / Math.max(0.2, rawSize.y || 1));
                }
                root.updateMatrixWorld(true);
                const scaledBox = new THREE.Box3().setFromObject(root);
                const center = new THREE.Vector3();
                scaledBox.getCenter(center);
                root.position.x -= center.x;
                root.position.z -= center.z;
                root.position.y -= scaledBox.min.y;
                this.prototypes.set(def.key, root);
                resolve();
              },
              undefined,
              () => resolve()
            );
          })
      )
    );

    this._placeAll(roads, trafficNodes, keyLocations);
  }

  _spawn(key, x, z, yaw = 0, scaleMul = 1, tintHex = null, leanZ = 0) {
    const proto = this.prototypes.get(key);
    if (!proto) return false;
    const holder = new THREE.Group();
    const clone = proto.clone(true);
    if (scaleMul !== 1) clone.scale.multiplyScalar(scaleMul);
    if (tintHex !== null) {
      _tintCol.setHex(tintHex);
      clone.traverse((o) => {
        if (!o.isMesh || !o.material || !o.material.color) return;
        const nm = `${o.name || ''} ${o.material.name || ''}`.toLowerCase();
        if (/wheel|tire|tyre|glass|window|light|lamp|plate|black|rubber|interior/.test(nm)) return;
        const ck = `${key}:${tintHex}:${o.material.uuid}`;
        let mat = this._tintCache.get(ck);
        if (!mat) {
          mat = o.material.clone();
          mat.color.lerp(_tintCol, 0.6);
          this._tintCache.set(ck, mat);
        }
        o.material = mat;
      });
    }
    if (leanZ !== 0) clone.rotation.z = leanZ;
    holder.add(clone);
    const y = this.terrain.sampleHeight(x, z) + 0.1;
    holder.position.set(x, y, z);
    holder.rotation.y = yaw;
    this.group.add(holder);
    this.placedGroups.push({ holder, x, z });
    return true;
  }

  _placeAll(roads, trafficNodes, keyLocations) {
    // 1. Place urban details along Cross Cut Road & busy arterial corridors (outside carriageway!)
    const arterial = roads.filter((r) => !r.bridge && r.layer <= 0 && r.priority >= 7 && r.points.length >= 2);
    const streetPalette = [
      'trash_can', 'planter', 'power_box', 'atm', 'boxes', 'flower_pot',
      'trash_bag', 'barrier', 'tires', 'bush', 'bench', 'cone'
    ];
    let counter = 0;

    for (const r of arterial) {
      const isCrossCut = /cross\s*cut/i.test(r.name);
      const spacing = isCrossCut ? 18 : 34;
      let acc = 0;

      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1];
        const b = r.points[i];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (segLen < 3) continue;
        acc += segLen;
        if (acc < spacing) continue;
        acc = 0;

        const dx = (b[0] - a[0]) / segLen;
        const dz = (b[1] - a[1]) / segLen;
        const nx = -dz;
        const nz = dx;
        const side = counter % 2 === 0 ? 1 : -1;
        const distOff = r.widthM * 0.5 + 3.2; // cleanly on paved forecourt behind curb
        const px = (a[0] + b[0]) * 0.5 + nx * side * distOff;
        const pz = (a[1] + b[1]) * 0.5 + nz * side * distOff;

        if (!this.buildingLoader.resolveCircle(px, pz, 0.8).hit) {
          const yaw = Math.atan2(-nx * side, -nz * side);
          const key = streetPalette[counter % streetPalette.length];
          this._spawn(key, px, pz, yaw);

          // Occasional outdoor tea-shop seating cluster on Cross Cut Road!
          if (isCrossCut && counter % 5 === 1) {
            this._spawn('parasol', px + dx * 2.2, pz + dz * 2.2, yaw);
            this._spawn('table', px + dx * 2.2, pz + dz * 2.2, yaw);
            this._spawn('chair', px + dx * 1.4, pz + dz * 1.4, yaw + 0.5);
            this._spawn('chair', px + dx * 3.0, pz + dz * 3.0, yaw - 2.6);
          }

          // Large roadside commercial billboard occasionally
          if (counter % 9 === 0) {
            this._spawn('billboard', px + nx * side * 1.5, pz + nz * side * 1.5, yaw);
          }
          counter++;
        }
        if (counter >= 110) break;
      }
      if (counter >= 110) break;
    }

    // 2. Real OSM Bus Stop signs + benches + trash cans
    for (const st of trafficNodes.filter((n) => n.type === 'bus_stop')) {
      this._spawn('bus_stop_sign', st.pos[0] + 2.8, st.pos[1], 0);
      this._spawn('trash_can', st.pos[0] - 2.6, st.pos[1], 0);
    }

    // 3. Landmark gardens & plaza dressing (Rajaji Statue, Town Bus Stand, Central Bus Stand)
    const rajaji = keyLocations.find((k) => k.id === 'rajaji');
    if (rajaji) {
      for (let i = 0; i < 6; i++) {
        const ang = (i / 6) * Math.PI * 2;
        this._spawn('flower_bed', rajaji.x + 10 + Math.cos(ang) * 5.2, rajaji.z + Math.sin(ang) * 5.2, ang);
      }
      this._spawn('garden_lamp', rajaji.x + 5, rajaji.z + 5, 0);
      this._spawn('garden_lamp', rajaji.x + 15, rajaji.z - 5, 0);
    }

    const town = keyLocations.find((k) => k.id === 'town_bus');
    if (town) {
      this._spawn('fountain', town.x + 28, town.z + 24, 0, 0.9);
      this._spawn('bench', town.x + 14, town.z + 18, 0);
      this._spawn('bench', town.x + 20, town.z + 18, 0);
      this._spawn('bush', town.x + 26, town.z + 18, 0);
      this._spawn('grass', town.x + 30, town.z + 20, 0);
      this._spawn('atm', town.x + 10, town.z + 12, Math.PI / 2);
    }

    const central = keyLocations.find((k) => k.id === 'central_bus');
    if (central) {
      this._spawn('atm', central.x - 10, central.z + 18, 0);
      this._spawn('bench', central.x + 8, central.z + 18, 0);
      this._spawn('planter', central.x - 16, central.z + 14, 0);
      this._spawn('planter', central.x + 16, central.z + 14, 0);
      this._spawn('dumpster', central.x + 26, central.z + 24, 0);
    }

    // 4. Real full-body GLB parked motorcycles & cars neatly lining commercial forecourts
    const parkCorridors = roads.filter((r) => !r.bridge && r.layer <= 0 && r.priority >= 6 && r.points.length >= 2);
    let parkedCount = 0;
    const carKeys = ['parked_car', 'parked_car_2', 'parked_suv'];
    for (const r of parkCorridors) {
      const isCrossCut = /cross\s*cut/i.test(r.name);
      const stepDist = isCrossCut ? 15 : 28;
      let acc = 0;
      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1];
        const b = r.points[i];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (segLen < 4) continue;
        acc += segLen;
        if (acc < stepDist) continue;
        acc = 0;

        const dx = (b[0] - a[0]) / segLen;
        const dz = (b[1] - a[1]) / segLen;
        const nx = -dz;
        const nz = dx;
        const side = parkedCount % 2 === 0 ? 1 : -1;
        const px = (a[0] + b[0]) * 0.5 + nx * side * (r.widthM * 0.5 + 3.0);
        const pz = (a[1] + b[1]) * 0.5 + nz * side * (r.widthM * 0.5 + 3.0);
        if (!this.buildingLoader.resolveCircle(px, pz, 1.4).hit) {
          const tint = PARKED_COLORS[parkedCount % PARKED_COLORS.length];
          if (parkedCount % 4 === 0) {
            // Parked real sedan / hatchback / SUV parallel to the curb
            const carKey = carKeys[parkedCount % carKeys.length];
            const carYaw = Math.atan2(dx, dz) + (side < 0 ? Math.PI : 0);
            this._spawn(carKey, px + nx * side * 1.15, pz + nz * side * 1.15, carYaw, 1, tint);
          } else {
            // Pair of real GLB motorcycles parked angled on kickstand in front of shops
            const bikeYaw = Math.atan2(-nx * side, -nz * side) + 0.35;
            this._spawn('parked_bike', px, pz, bikeYaw, 1, tint, 0.08);
            if (isCrossCut) {
              this._spawn('parked_bike', px + dx * 1.5, pz + dz * 1.5, bikeYaw - 0.12, 1, PARKED_COLORS[(parkedCount + 2) % PARKED_COLORS.length], 0.08);
            }
          }
          parkedCount++;
        }
        if (parkedCount >= 72) break;
      }
      if (parkedCount >= 72) break;
    }
  }

  updateVisibility(playerX, playerZ, maxDist = 230) {
    const d2Max = maxDist * maxDist;
    for (let i = 0; i < this.placedGroups.length; i++) {
      const p = this.placedGroups[i];
      const dx = p.x - playerX;
      const dz = p.z - playerZ;
      p.holder.visible = dx * dx + dz * dz < d2Max;
    }
  }
}
