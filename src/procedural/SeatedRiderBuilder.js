/**
 * SeatedRiderBuilder.js
 * Shared articulated, anatomically proportioned South Indian rider builder used across:
 *   - Motorcycles & scooters (forward-leaning gripping bars + optional pillion passenger)
 *   - Commuter bicycles & goods cycle carts (upright pedaling posture gripping bars)
 *   - Auto-rickshaws (seated driver inside cab behind windshield)
 * All geometries are cached once so 40+ active riders cost minimal memory & CPU on i5-6400.
 */

import * as THREE from 'three';

const SHIRT_COLORS = [0x2563eb, 0xdc2626, 0x059669, 0x7c3aed, 0xd97706, 0x0f766e, 0xe2e8f0, 0x9a3412, 0xbe185d, 0x334155, 0x4338ca, 0x15803d];
const PANT_COLORS = [0x1e293b, 0x334155, 0x1f2937, 0x3f3f46, 0x172554, 0x44403c];
const SKIN_COLORS = [0x8d5524, 0x7a4822, 0x9f6438, 0x6b3e1f];
const HELMET_COLORS = [0x18181b, 0xf1f5f9, 0x991b1b, 0x1d4ed8, 0x374151];

let _geos = null;
function getGeos() {
  if (_geos) return _geos;
  _geos = {
    torso: new THREE.CylinderGeometry(0.132, 0.118, 0.44, 10),
    hips: new THREE.SphereGeometry(0.128, 9, 7),
    shoulders: new THREE.SphereGeometry(0.132, 10, 7),
    neck: new THREE.CylinderGeometry(0.044, 0.052, 0.09, 7),
    head: new THREE.SphereGeometry(0.104, 10, 9),
    hairCap: new THREE.SphereGeometry(0.109, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.64),
    hairBun: new THREE.SphereGeometry(0.056, 8, 7),
    jasmine: new THREE.TorusGeometry(0.056, 0.013, 5, 10),
    helmet: new THREE.SphereGeometry(0.126, 12, 10),
    visor: new THREE.BoxGeometry(0.165, 0.06, 0.08),
    upperArm: new THREE.CylinderGeometry(0.039, 0.034, 0.25, 7),
    elbow: new THREE.SphereGeometry(0.035, 6, 6),
    foreArm: new THREE.CylinderGeometry(0.033, 0.028, 0.23, 7),
    hand: new THREE.SphereGeometry(0.031, 6, 6),
    thigh: new THREE.CylinderGeometry(0.058, 0.048, 0.32, 7),
    knee: new THREE.SphereGeometry(0.048, 6, 6),
    calf: new THREE.CylinderGeometry(0.046, 0.036, 0.33, 7),
    shoe: new THREE.BoxGeometry(0.075, 0.052, 0.155)
  };
  return _geos;
}

/**
 * Adds a limb segment aligned from point `a` to point `b`.
 */
function addSegment(parent, geo, mat, ax, ay, az, bx, by, bz) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.001) return null;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
  const dir = new THREE.Vector3(dx / len, dy / len, dz / len);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
  parent.add(mesh);
  return mesh;
}

/**
 * Builds a seated South Indian rider facing +Z.
 * @param {number} idx Variant seed
 * @param {'moto'|'pillion'|'cycle'|'auto'} mode Posture preset
 */
export function buildSeatedRider(idx = 0, mode = 'moto') {
  const g = getGeos();
  const root = new THREE.Group();

  const isPillion = mode === 'pillion';
  const isCycle = mode === 'cycle';
  const isAuto = mode === 'auto';

  const shirtCol = isAuto
    ? 0x0284c7 // classic Coimbatore khaki-blue/sky auto driver uniform shirt
    : isPillion
      ? SHIRT_COLORS[(idx * 7 + 3) % SHIRT_COLORS.length]
      : SHIRT_COLORS[idx % SHIRT_COLORS.length];
  const pantCol = isPillion
    ? SHIRT_COLORS[(idx * 5 + 1) % SHIRT_COLORS.length]
    : PANT_COLORS[idx % PANT_COLORS.length];
  const skinCol = SKIN_COLORS[idx % SKIN_COLORS.length];

  const shirtMat = new THREE.MeshStandardMaterial({ color: shirtCol, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.14 });
  const pantMat = new THREE.MeshStandardMaterial({ color: pantCol, roughness: 0.95, metalness: 0.0, envMapIntensity: 0.12 });
  const skinMat = new THREE.MeshStandardMaterial({ color: skinCol, roughness: 0.80, metalness: 0.0, envMapIntensity: 0.2 });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x181412, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.12 });
  const shoeMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.72, metalness: 0.04, envMapIntensity: 0.22 });

  // Posture coordinates relative to saddle origin (y=0 sits at hip center)
  const leanZ = mode === 'moto' ? 0.14 : isCycle ? 0.12 : isAuto ? 0.04 : 0.03;
  const shoulderY = mode === 'moto' ? 0.42 : isCycle ? 0.42 : isAuto ? 0.40 : 0.41;

  // Rounded hips/pelvis seated on saddle
  const hips = new THREE.Mesh(g.hips, pantMat);
  hips.scale.set(1.12, 0.74, 0.92);
  hips.position.set(0, 0.02, 0);
  root.add(hips);

  // Tapered torso leaning from hips to shoulder center
  const torso = new THREE.Mesh(g.torso, shirtMat);
  torso.scale.set(isPillion ? 0.88 : 0.96, 1.0, 0.76);
  torso.position.set(0, shoulderY * 0.52, leanZ * 0.5);
  torso.rotation.x = Math.atan2(leanZ, shoulderY);
  root.add(torso);

  // Rounded shoulders (kept snug so rider & pillion silhouettes look sleek!)
  const shoulders = new THREE.Mesh(g.shoulders, shirtMat);
  shoulders.scale.set(isPillion ? 1.08 : 1.18, 0.54, 0.70);
  shoulders.position.set(0, shoulderY, leanZ);
  root.add(shoulders);

  // Neck
  const neck = new THREE.Mesh(g.neck, skinMat);
  neck.position.set(0, shoulderY + 0.08, leanZ + 0.02);
  root.add(neck);

  // Head + either glossy helmet (motorcycle) or dark hair / bun + jasmine mallipoo
  const headY = shoulderY + 0.19;
  const headZ = leanZ + 0.03;
  if (mode === 'moto') {
    let helmCol = HELMET_COLORS[idx % HELMET_COLORS.length];
    if (helmCol === shirtCol) helmCol = HELMET_COLORS[(idx + 1) % HELMET_COLORS.length];
    const helm = new THREE.Mesh(
      g.helmet,
      new THREE.MeshStandardMaterial({ color: helmCol, roughness: 0.28, metalness: 0.22 })
    );
    helm.scale.set(0.96, 1.02, 1.06);
    helm.position.set(0, headY, headZ);
    root.add(helm);

    const visor = new THREE.Mesh(
      g.visor,
      new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.08, metalness: 0.75 })
    );
    visor.position.set(0, headY - 0.015, headZ + 0.095);
    root.add(visor);
  } else {
    const head = new THREE.Mesh(g.head, skinMat);
    head.scale.set(0.95, 1.06, 1.0);
    head.position.set(0, headY, headZ);
    root.add(head);

    const hair = new THREE.Mesh(g.hairCap, hairMat);
    hair.position.set(0, headY + 0.012, headZ - 0.008);
    root.add(hair);

    if (isPillion) {
      const bun = new THREE.Mesh(g.hairBun, hairMat);
      bun.position.set(0, headY - 0.025, headZ - 0.10);
      root.add(bun);
      if (idx % 2 === 0) {
        const mallipoo = new THREE.Mesh(g.jasmine, new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.9 }));
        mallipoo.position.set(0, headY - 0.025, headZ - 0.092);
        root.add(mallipoo);
      }
    }
  }

  // Articulated arms: shoulder -> elbow -> wrist/hand gripping handlebar or resting naturally
  const handTarget = mode === 'moto'
    ? [0.24, 0.24, 0.42]
    : isCycle
      ? [0.24, 0.11, 0.50]
      : isAuto
        ? [0.19, 0.17, 0.34]
        : [0.14, 0.16, 0.22];

  const elbowOff = mode === 'moto'
    ? [0.21, 0.26, 0.27]
    : isCycle
      ? [0.21, 0.21, 0.28]
      : isAuto
        ? [0.19, 0.23, 0.18]
        : [0.16, 0.24, 0.10];

  for (const side of [-1, 1]) {
    const sx = side * (isPillion ? 0.14 : 0.155);
    const sy = shoulderY - 0.01;
    const sz = leanZ;
    const ex = side * elbowOff[0];
    const ey = elbowOff[1];
    const ez = elbowOff[2];
    const hx = side * handTarget[0];
    const hy = handTarget[1];
    const hz = handTarget[2];

    addSegment(root, g.upperArm, shirtMat, sx, sy, sz, ex, ey, ez);
    const eb = new THREE.Mesh(g.elbow, shirtMat);
    eb.position.set(ex, ey, ez);
    root.add(eb);
    addSegment(root, g.foreArm, skinMat, ex, ey, ez, hx, hy, hz);
    const hand = new THREE.Mesh(g.hand, skinMat);
    hand.position.set(hx, hy, hz);
    root.add(hand);
  }

  // Articulated legs: hip -> knee -> ankle/shoe on footpeg or pedal
  const kneeTarget = mode === 'moto'
    ? [0.17, -0.09, 0.26]
    : isCycle
      ? [0.13, -0.14, 0.22]
      : isAuto
        ? [0.14, -0.06, 0.27]
        : [0.16, -0.10, 0.24];

  const footTarget = mode === 'moto'
    ? [0.18, -0.39, 0.14]
    : isCycle
      ? [0.12, -0.44, 0.12]
      : isAuto
        ? [0.13, -0.38, 0.30]
        : [0.17, -0.38, 0.14];

  for (const side of [-1, 1]) {
    const hx = side * 0.095;
    const hy = -0.02;
    const hz = 0.02;
    const kx = side * kneeTarget[0];
    const ky = kneeTarget[1] + (isCycle ? side * 0.055 : 0);
    const kz = kneeTarget[2] + (isCycle ? side * 0.04 : 0);
    const fx = side * footTarget[0];
    const fy = footTarget[1] + (isCycle ? side * 0.09 : 0);
    const fz = footTarget[2] + (isCycle ? side * 0.06 : 0);

    addSegment(root, g.thigh, pantMat, hx, hy, hz, kx, ky, kz);
    const kn = new THREE.Mesh(g.knee, pantMat);
    kn.position.set(kx, ky, kz);
    root.add(kn);
    addSegment(root, g.calf, pantMat, kx, ky, kz, fx, fy, fz);
    const shoe = new THREE.Mesh(g.shoe, shoeMat);
    shoe.position.set(fx, fy - 0.015, fz + 0.035);
    root.add(shoe);
  }

  return root;
}
