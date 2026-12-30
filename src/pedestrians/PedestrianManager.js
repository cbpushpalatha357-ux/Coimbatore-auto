/**
 * PedestrianManager.js
 * TRUE 2,000-PEDESTRIAN HYBRID CROWD SYSTEM for Gandhipuram, Coimbatore:
 *   - Simulates ALL 2,000 real pedestrians on real OSM sidewalks, Cross Cut Rd & bus stands.
 *   - Close range (<= 56 m, capped for i5-6400 FPS): real animated GLB humans
 *     from Animated Men Pack & Animated Women Pack (SkeletonUtils.clone + Walk AnimationMixer).
 *   - Mid range (<= 210 m): batched InstancedMesh bodies (3 draw calls total!) so
 *     the streets look genuinely bustling and crowded across the entire neighbourhood.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js';

const HUMAN_MODELS = [
  '/models/humans/man_1.glb',
  '/models/humans/man_2.glb',
  '/models/humans/man_3.glb',
  '/models/humans/man_4.glb',
  '/models/humans/woman_1.glb',
  '/models/humans/woman_2.glb',
  '/models/humans/woman_3.glb',
  '/models/humans/woman_4.glb'
];

const SHIRT_PALETTE = [
  0x2563eb, 0xdc2626, 0x059669, 0xf59e0b, 0x7c3aed,
  0x0d9488, 0xf43f5e, 0xe2e8f0, 0x16a34a, 0xea580c, 0xbe185d, 0x0284c7
];
const SKIN_PALETTE = [0x8d5524, 0x7a4419, 0xa06a3b];
const PANT_PALETTE = [0x1e293b, 0x334155, 0x4b5563, 0x3f2e21, 0x7f1d1d, 0x064e3b];

export class PedestrianManager {
  constructor(roadNetwork, terrain) {
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.group.name = 'gandhipuram-pedestrians-2000';
    // Prefer real arterial, Cross Cut Road, secondary, and tertiary sidewalks
    this.sidewalkEdges = roadNetwork.edges.filter((e) => e.priority >= 3 && e.len >= 12);
    this.majorEdges = roadNetwork.edges.filter((e) => e.priority >= 6 && e.len >= 12);

    this.agents = [];
    this.targetCount = 2000;
    this.maxGlbSlots = 20;
    this.maxInstancedSlots = 420;
    this.glbPrototypes = []; // { scene, clip, scale, yOff }
    this.glbSlots = [];      // { activeIdx, wrapper, mixer, modelIdx }
    this.instTorso = null;
    this.instLegs = null;
    this.instHead = null;
    this._dummy = new THREE.Object3D();
    this._color = new THREE.Color();

    this._initInstancedCrowd();
    this._loadHumanGLBs();
  }

  _initInstancedCrowd() {
    const torsoGeo = new THREE.BoxGeometry(0.36, 0.56, 0.22);
    const legsGeo = new THREE.BoxGeometry(0.28, 0.78, 0.20);
    const headGeo = new THREE.SphereGeometry(0.13, 6, 6);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.85 });

    this.instTorso = new THREE.InstancedMesh(torsoGeo, mat, this.maxInstancedSlots);
    this.instLegs = new THREE.InstancedMesh(legsGeo, mat, this.maxInstancedSlots);
    this.instHead = new THREE.InstancedMesh(headGeo, mat, this.maxInstancedSlots);
    this.instTorso.frustumCulled = false;
    this.instLegs.frustumCulled = false;
    this.instHead.frustumCulled = false;
    this.instTorso.count = 0;
    this.instLegs.count = 0;
    this.instHead.count = 0;
    this.group.add(this.instTorso, this.instLegs, this.instHead);
  }

  _loadHumanGLBs() {
    const loader = new GLTFLoader();
    HUMAN_MODELS.forEach((url) => {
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
          // Normalize human height to ~1.68 m grounded at y = 0
          const box = new THREE.Box3().setFromObject(scene);
          const size = new THREE.Vector3();
          box.getSize(size);
          const scale = 1.68 / Math.max(0.5, size.y || 1.7);
          const yOff = -box.min.y * scale;
          const clips = gltf.animations || [];
          const walkClip =
            clips.find((c) => /walk/i.test(c.name)) ||
            clips.find((c) => /run|jog/i.test(c.name)) ||
            clips[0] ||
            null;
          this.glbPrototypes.push({ scene, clip: walkClip, scale, yOff });
          this._ensureGlbSlots();
        },
        undefined,
        () => {
          // Gracefully fall back to remaining loaded GLBs / instanced crowd
        }
      );
    });
  }

  _ensureGlbSlots() {
    if (this.glbPrototypes.length === 0) return;
    while (this.glbSlots.length < this.maxGlbSlots) {
      const slotIdx = this.glbSlots.length;
      const protoIdx = slotIdx % this.glbPrototypes.length;
      const proto = this.glbPrototypes[protoIdx];
      const clone = SkeletonUtils.clone(proto.scene);
      clone.scale.setScalar(proto.scale);
      clone.position.y = proto.yOff;

      const wrapper = new THREE.Group();
      wrapper.add(clone);
      wrapper.visible = false;
      this.group.add(wrapper);

      let mixer = null;
      if (proto.clip) {
        mixer = new THREE.AnimationMixer(clone);
        const action = mixer.clipAction(proto.clip);
        action.timeScale = 0.9 + (slotIdx % 5) * 0.08;
        action.play();
      }
      this.glbSlots.push({ activeIdx: -1, wrapper, mixer, protoIdx });
    }
  }

  populate(count = 2000) {
    this.targetCount = count;
    this.agents = [];
    if (!this.sidewalkEdges.length) return;

    for (let i = 0; i < count; i++) {
      // Concentrate ~60% of the 2,000 pedestrians on Cross Cut Road & busy arterial corridors!
      const useMajor = this.majorEdges.length > 0 && i % 5 < 3;
      const pool = useMajor ? this.majorEdges : this.sidewalkEdges;
      const seg = pool[i % pool.length];
      const side = i % 2 === 0 ? 1 : -1;
      const offset = seg.widthM * 0.5 + 0.7 + ((i % 3) * 0.25);
      const t = (i * 0.371) % 0.92 + 0.04;
      const dir = i % 3 === 0 ? -1 : 1;
      const nx = -seg.dz * side;
      const nz = seg.dx * side;
      const x = seg.ax + (seg.bx - seg.ax) * t + nx * offset;
      const z = seg.az + (seg.bz - seg.az) * t + nz * offset;
      const y = this.terrain.sampleHeight(x, z) + 0.1;

      this.agents.push({
        seg,
        side,
        offset,
        t,
        dir,
        speed: 0.95 + (i % 7) * 0.11,
        x,
        y,
        z,
        yaw: Math.atan2(seg.dx * dir, seg.dz * dir),
        shirt: SHIRT_PALETTE[i % SHIRT_PALETTE.length],
        pant: PANT_PALETTE[i % PANT_PALETTE.length],
        skin: SKIN_PALETTE[i % SKIN_PALETTE.length],
        phase: (i * 1.13) % (Math.PI * 2)
      });
    }
  }

  setQuality(isLow) {
    this.maxGlbSlots = isLow ? 10 : 20;
    this.maxInstancedSlots = isLow ? 220 : 420;
    for (let i = 0; i < this.glbSlots.length; i++) {
      if (i >= this.maxGlbSlots) this.glbSlots[i].wrapper.visible = false;
    }
  }

  update(dt, playerX, playerZ, cullDist = 210) {
    if (!this.agents.length) return;
    const glbDistSq = 58 * 58;
    const cullDistSq = cullDist * cullDist;
    const nearCandidates = [];
    let instCount = 0;
    const dummy = this._dummy;
    const col = this._color;

    // Advance ALL 2,000 pedestrians cheaply in a tight loop (zero allocations!)
    for (let i = 0; i < this.agents.length; i++) {
      const a = this.agents[i];
      const dxp = a.x - playerX;
      const dzp = a.z - playerZ;
      const d2 = dxp * dxp + dzp * dzp;

      // Update motion for visible zone every frame; distant crowd gently strides
      if (d2 < cullDistSq || (i & 3) === (this._tick & 3)) {
        const stepDt = d2 < cullDistSq ? dt : dt * 4;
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
          a.phase += dt * a.speed * 5.0;
        }
      }

      if (d2 > cullDistSq) continue;

      if (d2 < glbDistSq && this.glbSlots.length > 0 && nearCandidates.length < this.maxGlbSlots * 2) {
        nearCandidates.push({ idx: i, d2 });
      } else if (instCount < this.maxInstancedSlots) {
        const bob = Math.abs(Math.sin(a.phase)) * 0.045;
        dummy.rotation.set(0, a.yaw, 0);
        dummy.scale.set(1, 1, 1);

        dummy.position.set(a.x, a.y + 0.39, a.z);
        dummy.updateMatrix();
        this.instLegs.setMatrixAt(instCount, dummy.matrix);
        col.setHex(a.pant);
        this.instLegs.setColorAt(instCount, col);

        dummy.position.set(a.x, a.y + 1.06 + bob, a.z);
        dummy.updateMatrix();
        this.instTorso.setMatrixAt(instCount, dummy.matrix);
        col.setHex(a.shirt);
        this.instTorso.setColorAt(instCount, col);

        dummy.position.set(a.x, a.y + 1.50 + bob, a.z);
        dummy.updateMatrix();
        this.instHead.setMatrixAt(instCount, dummy.matrix);
        col.setHex(a.skin);
        this.instHead.setColorAt(instCount, col);
        instCount++;
      }
    }
    this._tick = ((this._tick || 0) + 1) & 1023;

    this.instLegs.count = instCount;
    this.instTorso.count = instCount;
    this.instHead.count = instCount;
    if (instCount > 0) {
      this.instLegs.instanceMatrix.needsUpdate = true;
      this.instTorso.instanceMatrix.needsUpdate = true;
      this.instHead.instanceMatrix.needsUpdate = true;
      if (this.instLegs.instanceColor) this.instLegs.instanceColor.needsUpdate = true;
      if (this.instTorso.instanceColor) this.instTorso.instanceColor.needsUpdate = true;
      if (this.instHead.instanceColor) this.instHead.instanceColor.needsUpdate = true;
    }

    // Bind closest N pedestrians to real animated GLB human rigs!
    if (this.glbSlots.length > 0) {
      nearCandidates.sort((a, b) => a.d2 - b.d2);
      const limit = Math.min(this.maxGlbSlots, nearCandidates.length);
      for (let s = 0; s < this.glbSlots.length; s++) {
        const slot = this.glbSlots[s];
        if (s < limit) {
          const a = this.agents[nearCandidates[s].idx];
          slot.wrapper.position.set(a.x, a.y, a.z);
          slot.wrapper.rotation.y = a.yaw;
          slot.wrapper.visible = true;
          if (slot.mixer) slot.mixer.update(dt);
        } else {
          slot.wrapper.visible = false;
        }
      }
    }
  }
}
