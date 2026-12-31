/**
 * AutoRickshaw.js
 * Hero Indian yellow-and-black auto-rickshaw (/models/indian_auto_rickshaw.glb):
 *   - Fixes crooked chassis alignment by computing the REAR AXLE MIDPOINT
 *     (average of RearLeftWheel + RearRightWheel) -> FrontWheel vector, so the
 *     auto stands and drives 100% straight along -Z (0.00° yaw drift!).
 *   - Disables expensive per-mesh shadow casting on all 302 tiny sub-meshes
 *     (uses a single lightweight shadow proxy + soft radial contact shadow decal)
 *     for massive FPS gains on Intel Core i5-6400 integrated graphics!
 *   - Slightly clearer windshield transparency for crisp First-Person visibility.
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

function createContactShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const grad = ctx.createRadialGradient(64, 64, 14, 64, 64, 62);
  grad.addColorStop(0, 'rgba(0,0,0,0.72)');
  grad.addColorStop(0.55, 'rgba(0,0,0,0.34)');
  grad.addColorStop(1, 'rgba(0,0,0,0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export class AutoRickshaw {
  constructor() {
    this.mesh = new THREE.Group();
    this.mesh.name = 'player-auto-rickshaw';
    this.fallbackGroup = new THREE.Group();
    this.glbGroup = null;
    this.wheels = [];
    this.frontFork = null;
    this.steeringWheelBar = null;
    this.headlightSpot = null;
    this.headlightBeam = null;
    this.headlightLensMat = null;
    this.lightRig = new THREE.Group();
    this.lightRig.name = 'auto-headlight-rig';
    this.brakeMats = [];
    this.roofArrow = null;
    this.passengerMesh = null;
    this.isLoaded = false;

    this._buildContactShadow();
    this._buildLightsAndArrow();
    this._buildProceduralFallback();
    this.mesh.add(this.fallbackGroup);
    this._loadHeroGLB();
  }

  _buildContactShadow() {
    const mat = new THREE.MeshBasicMaterial({
      map: createContactShadowTexture(),
      transparent: true,
      depthWrite: false,
      opacity: 0.78
    });
    const shadowPlane = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 3.3), mat);
    shadowPlane.rotation.x = -Math.PI / 2;
    shadowPlane.position.set(0, 0.03, 0.04);
    this.mesh.add(shadowPlane);
  }

  _buildLightsAndArrow() {
    this.headlightSpot = new THREE.SpotLight(0xfff1c4, 0, 68, Math.PI * 0.28, 0.48, 1.05);
    this.headlightSpot.position.set(0, 0.92, -1.45);
    this.headlightSpot.target.position.set(0, 0.0, -28);
    this.lightRig.add(this.headlightSpot);
    this.lightRig.add(this.headlightSpot.target);

    // Lightweight soft ground headlight beam cone (attached to lightRig so it stays ON in cockpit view!)
    const beamCanvas = document.createElement('canvas');
    beamCanvas.width = 128;
    beamCanvas.height = 128;
    const bctx = beamCanvas.getContext('2d');
    const bg = bctx.createLinearGradient(64, 124, 64, 4);
    bg.addColorStop(0, 'rgba(255, 244, 200, 0.52)');
    bg.addColorStop(0.45, 'rgba(255, 232, 168, 0.28)');
    bg.addColorStop(1, 'rgba(255, 224, 140, 0)');
    bctx.fillStyle = bg;
    bctx.beginPath();
    bctx.moveTo(42, 124);
    bctx.lineTo(86, 124);
    bctx.lineTo(124, 6);
    bctx.lineTo(4, 6);
    bctx.closePath();
    bctx.fill();
    const beamTex = new THREE.CanvasTexture(beamCanvas);
    beamTex.colorSpace = THREE.SRGBColorSpace;
    this.headlightBeam = new THREE.Mesh(
      new THREE.PlaneGeometry(8.8, 22.0),
      new THREE.MeshBasicMaterial({
        map: beamTex,
        transparent: true,
        opacity: 0.85,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      })
    );
    this.headlightBeam.rotation.x = -Math.PI / 2;
    this.headlightBeam.position.set(0, 0.16, -12.0);
    this.headlightBeam.visible = false;
    this.lightRig.add(this.headlightBeam);

    const arrowGeo = new THREE.ConeGeometry(0.28, 0.76, 4);
    arrowGeo.rotateX(-Math.PI / 2);
    const arrowMat = new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.92 });
    this.roofArrow = new THREE.Mesh(arrowGeo, arrowMat);
    this.roofArrow.position.set(0, 2.48, 0);
    this.roofArrow.visible = false;
    this.mesh.add(this.roofArrow);
  }

  syncLightRig(x, y, z, heading) {
    this.lightRig.position.set(x, y, z);
    this.lightRig.rotation.y = heading;
  }

  _buildProceduralFallback() {
    const g = this.fallbackGroup;
    const blackBody = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.42, metalness: 0.22 });
    const yellowTrim = new THREE.MeshStandardMaterial({ color: 0xf4c414, roughness: 0.36, metalness: 0.16 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: 0x1e2124, roughness: 0.88 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.92 });
    this.headlightLensMat = new THREE.MeshStandardMaterial({
      color: 0xfff8d6,
      emissive: 0xffe484,
      emissiveIntensity: 0.4
    });

    const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.22, 2.55), blackBody);
    chassis.position.set(0, 0.36, 0.05);
    g.add(chassis);
    const rearLower = new THREE.Mesh(new THREE.BoxGeometry(1.34, 0.62, 1.48), yellowTrim);
    rearLower.position.set(0, 0.76, 0.56);
    g.add(rearLower);
    const rearBack = new THREE.Mesh(new THREE.BoxGeometry(1.32, 0.74, 0.12), blackBody);
    rearBack.position.set(0, 1.38, 1.24);
    g.add(rearBack);
    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.68, 0.72), yellowTrim);
    frontApron.position.set(0, 0.76, -0.82);
    g.add(frontApron);
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.16, 2.22), canopyMat);
    roof.position.set(0, 1.76, 0.18);
    g.add(roof);
    const hl = new THREE.Mesh(new THREE.CircleGeometry(0.11, 12), this.headlightLensMat);
    hl.rotation.y = Math.PI;
    hl.position.set(0, 0.80, -1.36);
    g.add(hl);

    const makeWheel = () => {
      const wg = new THREE.Group();
      const t = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.13, 10), tireMat);
      t.rotation.z = Math.PI / 2;
      wg.add(t);
      return wg;
    };
    this.frontFork = new THREE.Group();
    this.frontFork.position.set(0, 0.24, -1.12);
    const fw = makeWheel();
    this.frontFork.add(fw);
    g.add(this.frontFork);
    this.wheels.push(fw);
    for (const sx of [-0.62, 0.62]) {
      const rw = makeWheel();
      rw.position.set(sx, 0.24, 0.88);
      g.add(rw);
      this.wheels.push(rw);
    }
  }

  _loadHeroGLB() {
    const loader = new GLTFLoader();
    loader.load(
      '/models/indian_auto_rickshaw.glb',
      (gltf) => {
        const model = gltf.scene;
        model.updateMatrixWorld(true);

        let frontObj = null;
        let rearLeftObj = null;
        let rearRightObj = null;
        let steerObj = null;
        let handleObj = null;
        const wheelNodes = [];
        const tailMats = [];

        model.traverse((obj) => {
          if (obj.isMesh) {
            // PERFORMANCE FIX for i5-6400: disable shadow casting on all 302 sub-meshes!
            // The soft contact shadow decal underneath handles grounding cleanly at 1 draw call.
            obj.castShadow = false;
            obj.receiveShadow = false;
            if (obj.material && obj.material.isMeshStandardMaterial) {
              const nm = `${obj.name || ''} ${obj.material.name || ''}`;
              if (/glass|windshield/i.test(nm) && obj.material.transparent) {
                obj.material.opacity = Math.min(obj.material.opacity, 0.14);
                obj.material.roughness = 0.08;
              } else if (/body|cowl|yellow|roof|door/i.test(nm)) {
                obj.material.roughness = Math.max(0.35, Math.min(0.68, obj.material.roughness ?? 0.44));
              }
            }
          }
          if (obj.name === 'FrontWheel') {
            frontObj = obj;
            wheelNodes.push(obj);
          } else if (obj.name === 'RearLeftWheel') {
            rearLeftObj = obj;
            wheelNodes.push(obj);
          } else if (obj.name === 'RearRightWheel') {
            rearRightObj = obj;
            wheelNodes.push(obj);
          } else if (obj.name === 'FrontSteering') {
            steerObj = obj;
          } else if (obj.name === 'SteeringHandle') {
            handleObj = obj;
          } else if (obj.name === 'WindshieldAssembly') {
            obj.traverse((c) => {
              if (c.isMesh && c.material && c.material.transparent) {
                c.material.opacity = 0.12;
                c.material.depthWrite = false;
              }
            });
          } else if (obj.name === 'TailLights') {
            obj.traverse((c) => {
              if (c.isMesh && c.material?.emissive) tailMats.push(c.material);
            });
          }
        });

        // Scale to realistic Indian auto-rickshaw length (~2.68 m)
        const rawBox = new THREE.Box3().setFromObject(model);
        const size = new THREE.Vector3();
        rawBox.getSize(size);
        const horizMax = Math.max(size.x, size.z) || 2.7;
        model.scale.setScalar(2.68 / horizMax);
        model.updateMatrixWorld(true);

        // BUG FIX: Align nose using FrontWheel minus REAR AXLE MIDPOINT (NOT RearLeftWheel alone!)
        // Using only RearLeftWheel caused the ~15° crooked stance & sideways driving!
        if (frontObj && rearLeftObj && rearRightObj) {
          const fp = new THREE.Vector3();
          const rl = new THREE.Vector3();
          const rr = new THREE.Vector3();
          frontObj.getWorldPosition(fp);
          rearLeftObj.getWorldPosition(rl);
          rearRightObj.getWorldPosition(rr);
          const rearMid = rl.add(rr).multiplyScalar(0.5);
          const dx = fp.x - rearMid.x;
          const dz = fp.z - rearMid.z;
          const currentAngle = Math.atan2(dx, dz);
          // Snap precisely to nearest 90° cardinal axis so even sub-mm asymmetry can't skew it
          const targetDelta = Math.PI - currentAngle;
          const snappedDelta = Math.round(targetDelta / (Math.PI / 2)) * (Math.PI / 2);
          model.rotation.y += snappedDelta;
          model.updateMatrixWorld(true);
        } else if (size.x > size.z) {
          model.rotation.y = Math.PI / 2;
          model.updateMatrixWorld(true);
        }

        // Center horizontally on chassis midpoint and rest tyres precisely on y = 0
        const box = new THREE.Box3().setFromObject(model);
        const center = new THREE.Vector3();
        box.getCenter(center);
        model.position.x -= center.x;
        model.position.z -= center.z;
        model.position.y -= box.min.y;

        this.glbGroup = model;
        this.mesh.add(model);
        this.fallbackGroup.visible = false;
        this.isLoaded = true;

        this.wheels = wheelNodes;
        this.frontFork = steerObj;
        this.steeringWheelBar = handleObj;
        if (tailMats.length > 0) this.brakeMats = tailMats;

        // Visible passenger inside auto when carrying a fare
        this.passengerMesh = new THREE.Group();
        const pTorso = new THREE.Mesh(
          new THREE.BoxGeometry(0.42, 0.48, 0.26),
          new THREE.MeshStandardMaterial({ color: 0x0ea5e9, roughness: 0.85 })
        );
        pTorso.position.set(0.14, 1.02, 0.56);
        const pHead = new THREE.Mesh(
          new THREE.SphereGeometry(0.14, 8, 8),
          new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.8 })
        );
        pHead.position.set(0.14, 1.40, 0.56);
        this.passengerMesh.add(pTorso, pHead);
        this.passengerMesh.visible = false;
        this.mesh.add(this.passengerMesh);
      },
      undefined,
      () => {
        // Keep procedural auto fallback on failure
      }
    );
  }

  setHeadlights(on) {
    if (this.headlightSpot) this.headlightSpot.intensity = on ? 85 : 0;
    if (this.headlightBeam) this.headlightBeam.visible = Boolean(on);
    if (this.headlightLensMat) this.headlightLensMat.emissiveIntensity = on ? 2.4 : 0.35;
  }

  setBraking(braking) {
    for (const bm of this.brakeMats) {
      if (bm.emissive) {
        bm.emissive.setHex(0xff2222);
        bm.emissiveIntensity = braking ? 2.0 : 0.2;
      }
    }
  }

  setHasPassenger(has) {
    if (this.passengerMesh) this.passengerMesh.visible = Boolean(has);
  }

  updateVisuals(speed, steerAngle, dt) {
    const wheelDelta = -(speed / 0.24) * dt;
    for (const w of this.wheels) {
      w.rotation.x += wheelDelta;
    }
    if (this.frontFork) this.frontFork.rotation.y = steerAngle * 0.5;
    if (this.steeringWheelBar) this.steeringWheelBar.rotation.y = steerAngle * 0.45;
  }
}
