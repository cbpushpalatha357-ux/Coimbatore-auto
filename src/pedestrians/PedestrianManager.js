/**
 * PedestrianManager.js
 * 500-VARIANT SOUTH INDIAN CROWD SYSTEM (2,000 schedules simulated!) for Gandhipuram:
 *   - Uses the deterministic 500-variant catalog (sarees, veshtis, kurtis, shirts, office
 *     formals, student uniforms, vendors, skin tones, hair styles, accessories, heights).
 *   - Close range: animated GLB humans (man_1..4, woman_1..4) dynamically re-tinted &
 *     accessorized per assigned variant + grounded contact shadows.
 *   - Mid range: sculpted articulated 7-part InstancedMesh South Indian silhouettes
 *     (swinging legs/drapes, tapered torso, swinging arms, rounded head, hair cap,
 *     contact shadow disc) — NO boxy dummy blocks!
 *   - Realistic street behaviors: WALK, BROWSE_STALL (facing roadside shop counters!),
 *     WAIT_BUS (clustering near real OSM bus stops), CHAT, and horn-aware pause/yield.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';
import { CharacterGenerator } from '../procedural/CharacterGenerator.js';
import { getPedestrianCatalog } from './PedestrianCatalog.js';

const MAN_MODELS = [
  '/models/humans/man_1.glb',
  '/models/humans/man_2.glb',
  '/models/humans/man_3.glb',
  '/models/humans/man_4.glb'
];
const WOMAN_MODELS = [
  '/models/humans/woman_1.glb',
  '/models/humans/woman_2.glb',
  '/models/humans/woman_3.glb',
  '/models/humans/woman_4.glb'
];

export class PedestrianManager {
  constructor(roadNetwork, terrain) {
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.group.name = 'gandhipuram-pedestrians-500v';
    this.sidewalkEdges = roadNetwork.edges.filter((e) => e.priority >= 3 && e.len >= 12);
    this.majorEdges = roadNetwork.edges.filter((e) => e.priority >= 6 && e.len >= 12);

    this.catalog = getPedestrianCatalog();
    this.agents = [];
    this.stallAnchors = [];
    this.busStopAnchors = [];
    this.targetCount = 2000;

    this.maxGlbSlots = 28;
    this.maxInstancedSlots = 520;
    this.manProtos = [];
    this.womanProtos = [];
    this.glbSlots = [];

    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();
    this._tick = 0;

    this._initInstancedCrowd();
    this._loadHumanGLBs();
  }

  _initInstancedCrowd() {
    const g = CharacterGenerator.createInstancedCrowdGeometries();
    this._crowdMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      roughness: 0.95,
      metalness: 0.0,
      envMapIntensity: 0.14
    });
    const shadowMat = new THREE.MeshBasicMaterial({
      map: g.shadowTex,
      transparent: true,
      depthWrite: false
    });

    const max = 650; // headroom for High density preset
    const makeInst = (geo, mat, count = max) => {
      const m = new THREE.InstancedMesh(geo, mat, count);
      m.frustumCulled = false;
      m.count = 0;
      return m;
    };

    this.instTorso = makeInst(g.torsoGeo, this._crowdMat);
    this.instLegL = makeInst(g.legGeo, this._crowdMat);
    this.instLegR = makeInst(g.legGeo, this._crowdMat);
    this.instDrape = makeInst(g.drapeGeo, this._crowdMat);
    this.instArmL = makeInst(g.armGeo, this._crowdMat);
    this.instArmR = makeInst(g.armGeo, this._crowdMat);
    this.instHead = makeInst(g.headGeo, this._crowdMat);
    this.instHair = makeInst(g.hairGeo, this._crowdMat);
    this.instShadow = makeInst(g.shadowGeo, shadowMat);

    this.group.add(
      this.instShadow,
      this.instLegL,
      this.instLegR,
      this.instDrape,
      this.instTorso,
      this.instArmL,
      this.instArmR,
      this.instHead,
      this.instHair
    );
  }

  _loadHumanGLBs() {
    const loader = new GLTFLoader();
    const loadList = (urls, bucket) => {
      urls.forEach((url) => {
        loader.load(
          url,
          (gltf) => {
            const scene = gltf.scene;
            scene.traverse((o) => {
              if (o.isMesh) {
                o.castShadow = false;
                o.receiveShadow = false;
              }
            });
            const isFemale = /woman_/i.test(url);
            const targetHeight = isFemale ? 1.64 : 1.75;
            scene.updateMatrixWorld(true);
            // Compute true height from rigged bone world positions (Box3 on unposed SkinnedMesh is tiny/wrong!)
            let boneMinY = Infinity;
            let boneMaxY = -Infinity;
            scene.traverse((o) => {
              if (o.isBone || /head|foot|toe|leg|hips|ankle/i.test(o.name || '')) {
                const wp = new THREE.Vector3();
                o.getWorldPosition(wp);
                if (wp.y < boneMinY) boneMinY = wp.y;
                if (wp.y > boneMaxY) boneMaxY = wp.y;
              }
            });
            const box = new THREE.Box3().setFromObject(scene);
            const size = new THREE.Vector3();
            box.getSize(size);
            const boneHeight = boneMaxY > boneMinY + 0.1 ? boneMaxY - boneMinY : 0;
            // Choose realistic standing height estimate (bone height covers feet->head_end cleanly)
            const measuredH = boneHeight > 0.2 ? boneHeight : (size.y > 0.2 ? size.y : 1.7);
            const scale = targetHeight / measuredH;
            const minRefY = boneHeight > 0.2 ? boneMinY : box.min.y;
            const yOff = -minRefY * scale;
            const clips = gltf.animations || [];
            const walkClip =
              clips.find((c) => /walk/i.test(c.name)) ||
              clips.find((c) => /run|jog/i.test(c.name)) ||
              clips[0] ||
              null;
            const idleClip = clips.find((c) => /idle|stand/i.test(c.name)) || null;
            bucket.push({ scene, walkClip, idleClip, scale, yOff });
            this._ensureGlbSlots();
          },
          undefined,
          () => {}
        );
      });
    };
    loadList(MAN_MODELS, this.manProtos);
    loadList(WOMAN_MODELS, this.womanProtos);
  }

  _ensureGlbSlots() {
    if (this.manProtos.length === 0 && this.womanProtos.length === 0) return;
    while (this.glbSlots.length < 40) {
      const slotIdx = this.glbSlots.length;
      const wantFemale = slotIdx % 2 === 1;
      const pool = wantFemale && this.womanProtos.length ? this.womanProtos : this.manProtos.length ? this.manProtos : this.womanProtos;
      const isFemale = pool === this.womanProtos;
      const proto = pool[slotIdx % pool.length];
      const clone = SkeletonUtils.clone(proto.scene);
      clone.scale.setScalar(proto.scale);
      clone.position.y = proto.yOff;

      const wrapper = new THREE.Group();
      wrapper.add(clone);
      wrapper.visible = false;
      const custom = CharacterGenerator.prepareGlbSlot(wrapper);
      this.group.add(wrapper);

      let mixer = null;
      let walkAction = null;
      if (proto.walkClip) {
        mixer = new THREE.AnimationMixer(clone);
        walkAction = mixer.clipAction(proto.walkClip);
        walkAction.timeScale = 0.88 + (slotIdx % 5) * 0.08;
        walkAction.play();
      }
      this.glbSlots.push({
        activeIdx: -1,
        appliedVariantId: -1,
        wrapper,
        mixer,
        walkAction,
        isFemale,
        custom
      });
    }
  }

  setActivityAnchors(stallAnchors = [], trafficNodes = []) {
    this.stallAnchors = stallAnchors || [];
    this.busStopAnchors = (trafficNodes || [])
      .filter((n) => n.type === 'bus_stop' && Array.isArray(n.pos))
      .map((n) => ({ x: n.pos[0], z: n.pos[1] }));
    // Bind dedicated browsing shoppers & waiting commuters once anchors arrive!
    if (this.agents.length > 0) this._assignShoppersAndCommuters();
  }

  _assignShoppersAndCommuters() {
    let idx = 0;
    // 2-3 shoppers actively browsing in front of EVERY roadside shop stall!
    for (const stall of this.stallAnchors) {
      const slotCount = Math.min(3, stall.shopperSlots.length);
      for (let s = 0; s < slotCount; s++) {
        if (idx >= this.agents.length) return;
        const a = this.agents[idx++];
        const slot = stall.shopperSlots[s];
        a.state = 'BROWSE_STALL';
        a.x = slot.x;
        a.z = slot.z;
        a.y = this.terrain.sampleHeight(slot.x, slot.z) + 0.1;
        a.yaw = slot.lookYaw;
        a.speed = 0;
        a.stateTimer = 8 + (idx % 12);
        a.anchorSlot = slot;
        a.fixedAnchor = true;
      }
    }
    // 3-4 waiting commuters at every real OSM bus stop!
    for (const stop of this.busStopAnchors) {
      for (let k = 0; k < 4; k++) {
        if (idx >= this.agents.length) return;
        const a = this.agents[idx++];
        const ox = (k - 1.5) * 1.15;
        const oz = (k % 2 === 0 ? 1.1 : 1.75);
        a.state = 'WAIT_BUS';
        a.x = stop.x + ox;
        a.z = stop.z + oz;
        a.y = this.terrain.sampleHeight(a.x, a.z) + 0.1;
        a.yaw = Math.PI + (k % 3 - 1) * 0.25;
        a.speed = 0;
        a.stateTimer = 10 + (k * 4);
        a.fixedAnchor = true;
      }
    }
  }

  populate(count = 2000) {
    this.targetCount = count;
    this.agents = [];
    if (!this.sidewalkEdges.length) return;

    for (let i = 0; i < count; i++) {
      // Concentrate ~65% of crowd along Cross Cut Road & busy arterial corridors
      const useMajor = this.majorEdges.length > 0 && i % 5 < 3;
      const pool = useMajor ? this.majorEdges : this.sidewalkEdges;
      const seg = pool[i % pool.length];
      const side = i % 2 === 0 ? 1 : -1;
      const offset = seg.widthM * 0.5 + 0.72 + ((i % 4) * 0.34);
      const t = (i * 0.371) % 0.92 + 0.04;
      const dir = i % 3 === 0 ? -1 : 1;
      const nx = -seg.dz * side;
      const nz = seg.dx * side;
      const x = seg.ax + (seg.bx - seg.ax) * t + nx * offset;
      const z = seg.az + (seg.bz - seg.az) * t + nz * offset;
      const y = this.terrain.sampleHeight(x, z) + 0.1;

      const variantIdx = i % this.catalog.length;
      const v = this.catalog[variantIdx];

      this.agents.push({
        seg,
        side,
        offset,
        t,
        dir,
        baseSpeed: 0.92 + (i % 7) * 0.12,
        speed: 0.92 + (i % 7) * 0.12,
        x,
        y,
        z,
        yaw: Math.atan2(seg.dx * dir, seg.dz * dir),
        variantIdx,
        variant: v,
        phase: (i * 1.13) % (Math.PI * 2),
        state: i % 19 === 0 ? 'CHAT' : 'WALK',
        stateTimer: 3 + (i % 9),
        yieldTimer: 0,
        fixedAnchor: false
      });
    }

    if (this.stallAnchors.length > 0 || this.busStopAnchors.length > 0) {
      this._assignShoppersAndCommuters();
    }
  }

  reactToHorn(px, pz) {
    let reacted = 0;
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const dx = a.x - px;
      const dz = a.z - pz;
      if (dx * dx + dz * dz < 18 * 18) {
        a.yieldTimer = 2.0;
        reacted++;
      }
    }
    return reacted;
  }

  setQuality(quality) {
    if (quality === 'low') {
      this.maxGlbSlots = 12;
      this.maxInstancedSlots = 240;
    } else if (quality === 'high') {
      this.maxGlbSlots = 40;
      this.maxInstancedSlots = 620;
    } else {
      this.maxGlbSlots = 26;
      this.maxInstancedSlots = 440;
    }
    for (let i = 0; i < this.glbSlots.length; i++) {
      if (i >= this.maxGlbSlots) this.glbSlots[i].wrapper.visible = false;
    }
  }

  update(dt, playerX, playerZ, cullDist = 220) {
    if (!this.agents.length) return;
    const glbDistSq = 56 * 56;
    const cullDistSq = cullDist * cullDist;
    const nearCandidates = [];
    let bodyIdx = 0;
    let drapeIdx = 0;
    let legIdx = 0;
    const dummy = this._dummy;
    const col = this._color;

    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      if (a.yieldTimer > 0) a.yieldTimer = Math.max(0, a.yieldTimer - dt);

      const dxp = a.x - playerX;
      const dzp = a.z - playerZ;
      const d2 = dxp * dxp + dzp * dzp;

      // Update motion for visible zone every frame; distant crowd strides every 4th tick
      if (!a.fixedAnchor && (d2 < cullDistSq || (i & 3) === (this._tick & 3))) {
        const stepDt = d2 < cullDistSq ? dt : dt * 4;
        if (a.state === 'CHAT') {
          a.stateTimer -= stepDt;
          a.speed = 0;
          if (a.stateTimer <= 0) {
            a.state = 'WALK';
            a.speed = a.baseSpeed;
            a.stateTimer = 8 + (i % 10);
          }
        } else if (a.yieldTimer > 0) {
          a.speed = 0;
        } else {
          a.speed = a.baseSpeed;
          a.t += (a.dir * a.speed * stepDt) / (a.seg.len || 12);
          if (a.t >= 0.96) { a.t = 0.96; a.dir = -1; }
          else if (a.t <= 0.04) { a.t = 0.04; a.dir = 1; }
          const nx = -a.seg.dz * a.side;
          const nz = a.seg.dx * a.side;
          a.x = a.seg.ax + (a.seg.bx - a.seg.ax) * a.t + nx * a.offset;
          a.z = a.seg.az + (a.seg.bz - a.seg.az) * a.t + nz * a.offset;
          a.yaw = Math.atan2(a.seg.dx * a.dir, a.seg.dz * a.dir);
          if (d2 < cullDistSq) {
            a.y = this.terrain.sampleHeight(a.x, a.z) + 0.1;
            a.phase += dt * a.speed * 5.2;
          }
        }
      } else if (a.fixedAnchor && d2 < cullDistSq) {
        // Gentle idle breathing / hand gesture phase while browsing stalls or waiting for buses
        a.phase += dt * 1.4;
      }

      if (d2 > cullDistSq) continue;

      if (d2 < glbDistSq && this.glbSlots.length > 0 && nearCandidates.length < this.maxGlbSlots * 2) {
        nearCandidates.push({ idx: i, d2 });
      } else if (bodyIdx < this.maxInstancedSlots) {
        const v = a.variant;
        // True full-size South Indian adult scale (~1.66 - 1.82 m tall, never miniature!)
        const hS = v.heightScale * 1.12;
        const bS = v.buildScale * 1.08;
        const moving = a.speed > 0.1;
        const swing = moving ? Math.sin(a.phase) * 0.48 : 0;
        const bob = moving ? Math.abs(Math.sin(a.phase)) * 0.036 : Math.sin(a.phase) * 0.008;
        const sY = Math.sin(a.yaw);
        const cY = Math.cos(a.yaw);

        // Ground contact shadow
        dummy.position.set(a.x, a.y + 0.02, a.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(bS, 1, bS);
        dummy.updateMatrix();
        this.instShadow.setMatrixAt(bodyIdx, dummy.matrix);

        // Legs OR Draped Saree/Veshti silhouette
        if (v.lowerStyle === 'saree_drape' || v.lowerStyle === 'veshti') {
          dummy.position.set(a.x, a.y + 0.78 * hS + bob * 0.4, a.z);
          dummy.rotation.set(swing * 0.12, a.yaw, 0);
          dummy.scale.set(bS, hS, bS);
          dummy.updateMatrix();
          this.instDrape.setMatrixAt(drapeIdx, dummy.matrix);
          col.setHex(v.lowerStyle === 'saree_drape' ? v.primaryHex : v.secondaryHex);
          this.instDrape.setColorAt(drapeIdx, col);
          drapeIdx++;
        } else {
          const latX = cY * 0.092 * bS;
          const latZ = -sY * 0.092 * bS;
          dummy.scale.set(bS, hS, bS);
          col.setHex(v.secondaryHex);

          dummy.position.set(a.x - latX, a.y + 0.74 * hS, a.z - latZ);
          dummy.rotation.set(swing, a.yaw, 0);
          dummy.updateMatrix();
          this.instLegL.setMatrixAt(legIdx, dummy.matrix);
          this.instLegL.setColorAt(legIdx, col);

          dummy.position.set(a.x + latX, a.y + 0.74 * hS, a.z + latZ);
          dummy.rotation.set(-swing, a.yaw, 0);
          dummy.updateMatrix();
          this.instLegR.setMatrixAt(legIdx, dummy.matrix);
          this.instLegR.setColorAt(legIdx, col);
          legIdx++;
        }

        // Tapered Torso
        dummy.position.set(a.x, a.y + 1.03 * hS + bob, a.z);
        dummy.rotation.set(0, a.yaw, 0);
        dummy.scale.set(bS, hS, bS);
        dummy.updateMatrix();
        this.instTorso.setMatrixAt(bodyIdx, dummy.matrix);
        col.setHex(v.primaryHex);
        this.instTorso.setColorAt(bodyIdx, col);

        // Swinging Arms (subtle browsing gesture at stalls!)
        const armSwing = moving ? -swing * 0.72 : Math.sin(a.phase * 1.6) * 0.14 - 0.18;
        const shX = cY * 0.22 * bS;
        const shZ = -sY * 0.22 * bS;
        col.setHex(v.isFemale && v.lowerStyle === 'saree_drape' ? v.secondaryHex : v.primaryHex);

        dummy.position.set(a.x - shX, a.y + 1.25 * hS + bob, a.z - shZ);
        dummy.rotation.set(armSwing, a.yaw, 0.06);
        dummy.updateMatrix();
        this.instArmL.setMatrixAt(bodyIdx, dummy.matrix);
        this.instArmL.setColorAt(bodyIdx, col);

        dummy.position.set(a.x + shX, a.y + 1.25 * hS + bob, a.z + shZ);
        dummy.rotation.set(-armSwing, a.yaw, -0.06);
        dummy.updateMatrix();
        this.instArmR.setMatrixAt(bodyIdx, dummy.matrix);
        this.instArmR.setColorAt(bodyIdx, col);

        // Sculpted Head + Skin Tone
        dummy.position.set(a.x, a.y + 1.44 * hS + bob, a.z);
        dummy.rotation.set(0, a.yaw, 0);
        dummy.scale.setScalar(hS);
        dummy.updateMatrix();
        this.instHead.setMatrixAt(bodyIdx, dummy.matrix);
        col.setHex(v.skinHex);
        this.instHead.setColorAt(bodyIdx, col);

        // Hair cap
        dummy.position.set(a.x - sY * 0.015, a.y + 1.46 * hS + bob, a.z - cY * 0.015);
        dummy.scale.setScalar(hS * (v.isFemale ? 1.06 : 1.0));
        dummy.updateMatrix();
        this.instHair.setMatrixAt(bodyIdx, dummy.matrix);
        col.setHex(v.hairHex);
        this.instHair.setColorAt(bodyIdx, col);

        bodyIdx++;
      }
    }
    this._tick = (this._tick + 1) & 1023;

    this.instShadow.count = bodyIdx;
    this.instTorso.count = bodyIdx;
    this.instArmL.count = bodyIdx;
    this.instArmR.count = bodyIdx;
    this.instHead.count = bodyIdx;
    this.instHair.count = bodyIdx;
    this.instDrape.count = drapeIdx;
    this.instLegL.count = legIdx;
    this.instLegR.count = legIdx;

    if (bodyIdx > 0) {
      this.instShadow.instanceMatrix.needsUpdate = true;
      this.instTorso.instanceMatrix.needsUpdate = true;
      this.instArmL.instanceMatrix.needsUpdate = true;
      this.instArmR.instanceMatrix.needsUpdate = true;
      this.instHead.instanceMatrix.needsUpdate = true;
      this.instHair.instanceMatrix.needsUpdate = true;
      this.instTorso.instanceColor.needsUpdate = true;
      this.instArmL.instanceColor.needsUpdate = true;
      this.instArmR.instanceColor.needsUpdate = true;
      this.instHead.instanceColor.needsUpdate = true;
      this.instHair.instanceColor.needsUpdate = true;
    }
    if (drapeIdx > 0) {
      this.instDrape.instanceMatrix.needsUpdate = true;
      this.instDrape.instanceColor.needsUpdate = true;
    }
    if (legIdx > 0) {
      this.instLegL.instanceMatrix.needsUpdate = true;
      this.instLegR.instanceMatrix.needsUpdate = true;
      this.instLegL.instanceColor.needsUpdate = true;
      this.instLegR.instanceColor.needsUpdate = true;
    }

    // Bind closest N pedestrians to gender-matched re-tinted animated GLB human rigs!
    if (this.glbSlots.length > 0) {
      nearCandidates.sort((a, b) => a.d2 - b.d2);
      const limit = Math.min(this.maxGlbSlots, nearCandidates.length);
      const usedSlots = new Set();

      for (let c = 0; c < limit; c++) {
        const a = this.agents[nearCandidates[c].idx];
        const v = a.variant;
        // Prefer matching gender GLB rig, fall back to any free slot
        let picked = -1;
        for (let s = 0; s < this.maxGlbSlots && s < this.glbSlots.length; s++) {
          if (usedSlots.has(s)) continue;
          if (this.glbSlots[s].isFemale === v.isFemale) {
            picked = s;
            break;
          }
        }
        if (picked === -1) {
          for (let s = 0; s < this.maxGlbSlots && s < this.glbSlots.length; s++) {
            if (!usedSlots.has(s)) {
              picked = s;
              break;
            }
          }
        }
        if (picked === -1) break;
        usedSlots.add(picked);

        const slot = this.glbSlots[picked];
        CharacterGenerator.applyVariantToGlb(slot, v);
        slot.wrapper.position.set(a.x, a.y, a.z);
        slot.wrapper.rotation.y = a.yaw;
        slot.wrapper.visible = true;
        if (slot.mixer && slot.walkAction) {
          slot.walkAction.timeScale = a.speed > 0.1 ? (0.85 + a.speed * 0.25) : 0.15;
          slot.mixer.update(dt);
        }
      }
      for (let s = 0; s < this.glbSlots.length; s++) {
        if (!usedSlots.has(s)) this.glbSlots[s].wrapper.visible = false;
      }
    }
  }
}
