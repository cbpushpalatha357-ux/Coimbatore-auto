/**
 * TrafficPoliceAndRules.js
 * Authentic Coimbatore / Tamil Nadu Traffic Police standing at major signalized
 * Gandhipuram intersections + pure unit-testable Coimbatore traffic rules enforcement:
 *   - Red signal e-Challan fine (-₹100)
 *   - City speed limit warning / fine (-₹50 after sustained overspeed)
 *   - Gentle keep-left discipline hint on Indian roads
 */

import * as THREE from 'three';

/**
 * Pure traffic rules evaluator (zero DOM/Three deps — unit tested via node:test).
 */
export class CoimbatoreTrafficRules {
  constructor() {
    this.redCooldown = 0;
    this.speedCooldown = 0;
    this.overspeedTimer = 0;
    this.hintCooldown = 0;
    this.prevSignalStates = new Map();
    this.totalFines = 0;
    this.violationsCount = 0;
  }

  getSpeedLimitForRoad(roadName = '') {
    const nm = String(roadName || '').toLowerCase();
    if (/cross\s*cut|bus\s*stand|100\s*feet|nanjappa/.test(nm)) return 52;
    return 58;
  }

  /**
   * Evaluates player driving against Coimbatore traffic rules.
   * Returns { violation: null | { type, fine, msg }, hint: null | string }.
   */
  evaluate(dt, elapsedSec, vehicle, roadName, signalController) {
    if (this.redCooldown > 0) this.redCooldown -= dt;
    if (this.speedCooldown > 0) this.speedCooldown -= dt;
    if (this.hintCooldown > 0) this.hintCooldown -= dt;

    const speedKmh = vehicle.getSpeedKmh ? vehicle.getSpeedKmh() : Math.abs(vehicle.speed || 0) * 3.6;
    const fx = -Math.sin(vehicle.heading || 0);
    const fz = -Math.cos(vehicle.heading || 0);

    let violation = null;
    let hint = null;

    // 1. Red signal violation (e-Challan fine when crossing stop-box on red)
    if (signalController && signalController.signals && this.redCooldown <= 0 && speedKmh > 12) {
      const axis = Math.abs(fx) >= Math.abs(fz) ? 'ew' : 'ns';
      for (let i = 0; i < signalController.signals.length; i++) {
        const s = signalController.signals[i];
        const dx = s.x - vehicle.x;
        const dz = s.z - vehicle.z;
        const dist = Math.hypot(dx, dz);
        const key = i;
        const wasApproaching = this.prevSignalStates.get(key) === 'approach';

        if (dist > 6 && dist <= 15) {
          const ahead = dx * fx + dz * fz;
          if (ahead > 0) this.prevSignalStates.set(key, 'approach');
        } else if (dist <= 5.5 && wasApproaching) {
          this.prevSignalStates.set(key, 'crossed');
          const sigState = signalController.getAxisState(i, axis, elapsedSec);
          if (sigState === 'red') {
            this.redCooldown = 9.0;
            this.totalFines += 100;
            this.violationsCount++;
            violation = {
              type: 'red_light',
              fine: 100,
              msg: 'Coimbatore Police e-Challan: Red light crossed! -₹100'
            };
            break;
          }
        } else if (dist > 22) {
          this.prevSignalStates.delete(key);
        }
      }
    }

    // 2. City speed limit enforcement (sustained > limit for 2.0s)
    const limit = this.getSpeedLimitForRoad(roadName);
    if (!violation && speedKmh > limit) {
      this.overspeedTimer += dt;
      if (this.overspeedTimer >= 2.0 && this.speedCooldown <= 0) {
        this.speedCooldown = 14.0;
        this.overspeedTimer = 0;
        this.totalFines += 50;
        this.violationsCount++;
        violation = {
          type: 'speed_limit',
          fine: 50,
          msg: `Speed limit ${limit} km/h! Slow down -₹50`
        };
      } else if (this.overspeedTimer >= 0.9 && this.hintCooldown <= 0) {
        this.hintCooldown = 8.0;
        hint = `Slow down! Coimbatore limit ${limit} km/h`;
      }
    } else {
      this.overspeedTimer = Math.max(0, this.overspeedTimer - dt * 1.5);
    }

    return { violation, hint };
  }
}

/**
 * Builds up to 8 standing Tamil Nadu Traffic Police constables on painted
 * octagonal white-black pedestals with umbrellas at Gandhipuram signal junctions.
 */
export function buildTrafficPoliceSquad(terrain, trafficNodes = [], maxOfficers = 8) {
  const group = new THREE.Group();
  group.name = 'coimbatore-traffic-police';

  const signals = (trafficNodes || [])
    .filter((n) => n.type === 'traffic_signals' && Array.isArray(n.pos))
    .slice(0, maxOfficers);

  if (!signals.length) {
    return { group, officers: [], update: () => {} };
  }

  // Shared authentic Tamil Nadu Traffic Police materials
  const khakiMat = new THREE.MeshStandardMaterial({ color: 0xb69564, roughness: 0.88, metalness: 0.02 });
  const vestMat = new THREE.MeshStandardMaterial({
    color: 0xd9f99d,
    emissive: 0xa3e635,
    emissiveIntensity: 0.25,
    roughness: 0.55
  });
  const skinMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.86, metalness: 0.02 });
  const navyMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.78 });
  const whiteMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.75 });
  const blackMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.85 });
  const umbrellaBlueMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.75, side: THREE.DoubleSide });
  const umbrellaYellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.72, side: THREE.DoubleSide });
  const poleMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.45, metalness: 0.65 });
  const batonMat = new THREE.MeshStandardMaterial({ color: 0xef4444, emissive: 0xdc2626, emissiveIntensity: 0.35, roughness: 0.4 });

  const officers = [];

  for (let i = 0; i < signals.length; i++) {
    const s = signals[i];
    // Stand neatly on the corner island offset ~4.8m from center so traffic never hits the constable
    const angle = (i % 4) * (Math.PI / 2) + Math.PI * 0.25;
    const ox = s.pos[0] + Math.cos(angle) * 5.2;
    const oz = s.pos[1] + Math.sin(angle) * 5.2;
    const oy = terrain.sampleHeight(ox, oz);

    const g = new THREE.Group();
    g.position.set(ox, oy, oz);
    g.rotation.y = Math.atan2(-Math.cos(angle), -Math.sin(angle));

    // Painted octagonal white-and-black traffic pedestal
    const baseLower = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.05, 0.22, 8), blackMat);
    baseLower.position.y = 0.11;
    g.add(baseLower);
    const baseUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.84, 0.92, 0.22, 8), whiteMat);
    baseUpper.position.y = 0.33;
    g.add(baseUpper);

    // Striped police booth umbrella behind constable
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.04, 2.75, 6), poleMat);
    post.position.set(-0.45, 1.4, -0.45);
    g.add(post);
    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.18, 0.42, 8),
      i % 2 === 0 ? umbrellaBlueMat : umbrellaYellowMat
    );
    canopy.position.set(-0.45, 2.78, -0.45);
    g.add(canopy);

    // Realistic adult constable height (~1.76m standing on 0.44m pedestal)
    const body = new THREE.Group();
    body.position.y = 0.44;
    g.add(body);

    // Boots & khaki trousers
    for (const sx of [-0.11, 0.11]) {
      const boot = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.10, 0.24), blackMat);
      boot.position.set(sx, 0.05, 0.04);
      body.add(boot);
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.065, 0.78, 8), khakiMat);
      leg.position.set(sx, 0.48, 0);
      body.add(leg);
    }

    // Khaki torso + reflective neon Tamil Nadu Police safety vest
    const torso = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.22), khakiMat);
    torso.position.y = 1.15;
    body.add(torso);
    const vest = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.42, 0.24), vestMat);
    vest.position.y = 1.16;
    body.add(vest);
    const belt = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.07, 0.24), blackMat);
    belt.position.y = 0.89;
    body.add(belt);

    // Head + police peak cap (white top + navy visor band)
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 10), skinMat);
    head.position.y = 1.58;
    body.add(head);
    const capBand = new THREE.Mesh(new THREE.CylinderGeometry(0.145, 0.14, 0.06, 10), navyMat);
    capBand.position.y = 1.66;
    body.add(capBand);
    const capCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.145, 0.08, 10), whiteMat);
    capCrown.position.y = 1.72;
    body.add(capCrown);
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.025, 0.14), blackMat);
    visor.position.set(0, 1.65, 0.13);
    body.add(visor);

    // Left arm with white traffic glove
    const leftArm = new THREE.Group();
    leftArm.position.set(-0.24, 1.38, 0);
    const lUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.54, 7), khakiMat);
    lUpper.position.y = -0.25;
    leftArm.add(lUpper);
    const lGlove = new THREE.Mesh(new THREE.SphereGeometry(0.058, 7, 7), whiteMat);
    lGlove.position.y = -0.54;
    leftArm.add(lGlove);
    body.add(leftArm);

    // Right arm holding glowing traffic baton (animated!)
    const rightArm = new THREE.Group();
    rightArm.position.set(0.24, 1.38, 0);
    const rUpper = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.048, 0.54, 7), khakiMat);
    rUpper.position.y = -0.25;
    rightArm.add(rUpper);
    const rGlove = new THREE.Mesh(new THREE.SphereGeometry(0.058, 7, 7), whiteMat);
    rGlove.position.y = -0.54;
    rightArm.add(rGlove);
    const baton = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.36, 6), batonMat);
    baton.position.set(0, -0.72, 0.08);
    baton.rotation.x = 0.7;
    rightArm.add(baton);
    body.add(rightArm);

    group.add(g);
    officers.push({ signalIdx: i, leftArm, rightArm, phase: i * 1.1 });
  }

  return {
    group,
    officers,
    vestMat,
    update(elapsedSec, signalController = null) {
      for (let i = 0; i < officers.length; i++) {
        const o = officers[i];
        const state = signalController
          ? signalController.getAxisState(o.signalIdx, o.signalIdx % 2 === 0 ? 'ew' : 'ns', elapsedSec)
          : 'green';
        if (state === 'red') {
          // Raised STOP palm + baton held steady upright
          o.leftArm.rotation.z = -1.25;
          o.leftArm.rotation.x = -0.45;
          o.rightArm.rotation.z = 0.25;
          o.rightArm.rotation.x = -1.55 + Math.sin(elapsedSec * 2 + o.phase) * 0.08;
        } else {
          // Smooth COME / GO waving motion!
          o.leftArm.rotation.z = -0.15;
          o.leftArm.rotation.x = 0;
          o.rightArm.rotation.z = 0.35 + Math.sin(elapsedSec * 3.8 + o.phase) * 0.45;
          o.rightArm.rotation.x = -0.85;
        }
      }
    },
    setNightMode(intensity) {
      const t = Math.max(0, Math.min(1, intensity));
      vestMat.emissiveIntensity = 0.25 + t * 0.95;
      batonMat.emissiveIntensity = 0.35 + t * 1.35;
    }
  };
}
