/**
 * TreeGenerator.js
 * Structured, botanically grounded Coimbatore urban vegetation guided by real
 * Gandhipuram / Cross Cut Road street references:
 *   - Multi-branch Neem / Rain Trees: furrowed bark trunk, flared base, 3 forked
 *     diverging secondary limbs, layered alpha-cutout leaf-spray canopy cards
 *     (ZERO puffy lollipop spheres!).
 *   - Ringed Coconut Palms: curved segmented trunk, coconut cluster & 9 arched
 *     alpha-cutout pinnate palm fronds.
 *   - Civic Planter Boxes with evergreen shrubs & magenta bougainvillea blossoms
 *     along Cross Cut Road commercial margins (matching Coimbatore Corp redesign!).
 * All instanced for high FPS on integrated graphics.
 */

import * as THREE from 'three';

function seeded(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeBarkTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#534132';
  ctx.fillRect(0, 0, 128, 256);
  const rand = seeded(55);
  for (let i = 0; i < 65; i++) {
    const x = rand() * 128;
    const w = 2 + rand() * 6;
    ctx.fillStyle = rand() > 0.5 ? 'rgba(32,22,14,0.45)' : 'rgba(108,90,72,0.32)';
    ctx.fillRect(x, 0, w, 256);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeLeafSprayTexture(isBlossom = false) {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);
  const rand = seeded(isBlossom ? 912 : 307);

  // Subtle dark woody twigs radiating from center-bottom
  ctx.strokeStyle = '#3c2c1f';
  ctx.lineWidth = 4;
  for (let b = 0; b < 5; b++) {
    const ang = -Math.PI * 0.85 + b * 0.35;
    ctx.beginPath();
    ctx.moveTo(128, 175);
    ctx.quadraticCurveTo(128 + Math.cos(ang) * 48, 140, 128 + Math.cos(ang) * 96, 118 + Math.sin(ang) * 52);
    ctx.stroke();
  }

  // Dense layered oval neem/rain-tree leaflets (dark interior -> sunlit emerald tips)
  const greens = ['#1f4419', '#2b5922', '#396f2d', '#4c863b', '#639b48'];
  const count = isBlossom ? 95 : 130;
  for (let i = 0; i < count; i++) {
    const r = Math.pow(rand(), 0.58) * 108;
    const a = rand() * Math.PI * 2;
    const lx = 128 + Math.cos(a) * r;
    const ly = 128 + Math.sin(a) * r * 0.84;
    const lw = 11 + rand() * 14;
    const lh = 5 + rand() * 7;
    ctx.save();
    ctx.translate(lx, ly);
    ctx.rotate(a + (rand() - 0.5) * 0.8);
    ctx.fillStyle = greens[Math.floor(rand() * greens.length)];
    ctx.beginPath();
    ctx.ellipse(0, 0, lw, lh, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (isBlossom) {
    // Vibrant Coimbatore bougainvillea magenta/pink blossom clusters
    const pinks = ['#be185d', '#db2777', '#ec4899', '#f472b6'];
    for (let i = 0; i < 42; i++) {
      const r = Math.pow(rand(), 0.65) * 96;
      const a = rand() * Math.PI * 2;
      const bx = 128 + Math.cos(a) * r;
      const by = 120 + Math.sin(a) * r * 0.78;
      ctx.fillStyle = pinks[Math.floor(rand() * pinks.length)];
      ctx.beginPath();
      ctx.arc(bx, by, 5 + rand() * 7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makePalmFrondTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  // Central midrib stem
  ctx.strokeStyle = '#536835';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(8, 64);
  ctx.quadraticCurveTo(128, 56, 248, 64);
  ctx.stroke();

  // Sharp pinnate leaflets fanning symmetrically on both sides
  for (let i = 14; i < 246; i += 6) {
    const t = (i - 14) / 232;
    const span = Math.sin(t * Math.PI) * 52;
    for (const side of [-1, 1]) {
      ctx.fillStyle = t > 0.65 ? '#4c8634' : t > 0.3 ? '#396f28' : '#2c591f';
      ctx.beginPath();
      ctx.moveTo(i, 62);
      ctx.lineTo(i + 12, 62 + side * span);
      ctx.lineTo(i + 4, 62);
      ctx.closePath();
      ctx.fill();
    }
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function makePalmBarkTexture() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#6c5a46';
  ctx.fillRect(0, 0, 64, 256);
  for (let y = 0; y < 256; y += 12) {
    ctx.fillStyle = 'rgba(42,32,22,0.5)';
    ctx.fillRect(0, y, 64, 3);
    ctx.fillStyle = 'rgba(136,120,98,0.28)';
    ctx.fillRect(0, y + 3, 64, 2);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class TreeGenerator {
  constructor(terrain, buildingLoader) {
    this.terrain = terrain;
    this.buildingLoader = buildingLoader;
  }

  buildVegetation(roads, mappedTrees = [], maxTrees = 180) {
    const group = new THREE.Group();
    group.name = 'gandhipuram-trees';
    const rand = seeded(777);

    const neemSpots = [];
    const palmSpots = [];
    const planterSpots = [];

    for (const t of mappedTrees) {
      neemSpots.push({ x: t.pos[0], z: t.pos[1], s: 0.95 + rand() * 0.2, rot: rand() * Math.PI * 2 });
    }

    for (const r of roads) {
      if (r.bridge || r.layer > 0 || r.widthM < 7) continue;
      if (neemSpots.length + palmSpots.length >= maxTrees && planterSpots.length >= 60) break;
      const isCrossCut = /cross\s*cut/i.test(r.name || '');
      const spacing = isCrossCut ? 26 : r.priority >= 6 ? 34 : 44;
      let acc = 0;

      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1];
        const b = r.points[i];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (segLen < 1) continue;
        acc += segLen;
        if (acc < spacing) continue;
        acc = 0;

        const dx = (b[0] - a[0]) / segLen;
        const dz = (b[1] - a[1]) / segLen;
        const nx = -dz;
        const nz = dx;
        const side = rand() > 0.5 ? 1 : -1;
        const swWidth = r.priority >= 6 && r.widthM >= 8.5 ? 1.35 : 0;
        const mx = (a[0] + b[0]) * 0.5;
        const mz = (a[1] + b[1]) * 0.5;

        // Cross Cut Road civic planter boxes along curb margins (matches real Gandhipuram!)
        if (planterSpots.length < 64 && (isCrossCut || r.priority >= 6)) {
          const pOff = r.widthM * 0.5 + swWidth + 0.55;
          const px = mx + nx * -side * pOff;
          const pz = mz + nz * -side * pOff;
          if (!this.buildingLoader.resolveCircle(px, pz, 0.9).hit) {
            planterSpots.push({ x: px, z: pz, yaw: Math.atan2(dx, dz), blossom: planterSpots.length % 2 === 0 });
          }
        }

        if (neemSpots.length + palmSpots.length >= maxTrees) continue;

        const offset = r.widthM * 0.5 + swWidth + 2.1;
        const tx = mx + nx * side * offset;
        const tz = mz + nz * side * offset;
        const check = this.buildingLoader.resolveCircle(tx, tz, 1.8);
        if (check.hit) continue;

        if (rand() > 0.36) {
          neemSpots.push({ x: tx, z: tz, s: 0.85 + rand() * 0.42, rot: rand() * Math.PI * 2 });
        } else {
          palmSpots.push({ x: tx, z: tz, s: 0.88 + rand() * 0.34, rot: rand() * Math.PI * 2 });
        }
      }
    }

    const barkMat = new THREE.MeshStandardMaterial({
      map: makeBarkTexture(),
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.1
    });
    const palmBarkMat = new THREE.MeshStandardMaterial({
      map: makePalmBarkTexture(),
      roughness: 0.96,
      metalness: 0.0,
      envMapIntensity: 0.1
    });
    const leafMat = new THREE.MeshStandardMaterial({
      map: makeLeafSprayTexture(false),
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.88,
      metalness: 0.0,
      envMapIntensity: 0.18
    });
    const blossomMat = new THREE.MeshStandardMaterial({
      map: makeLeafSprayTexture(true),
      alphaTest: 0.42,
      side: THREE.DoubleSide,
      roughness: 0.86,
      metalness: 0.0,
      envMapIntensity: 0.2
    });
    const frondMat = new THREE.MeshStandardMaterial({
      map: makePalmFrondTexture(),
      alphaTest: 0.38,
      side: THREE.DoubleSide,
      roughness: 0.84,
      metalness: 0.0,
      envMapIntensity: 0.22
    });

    const dummy = new THREE.Object3D();

    // 1. Structured Multi-Branch Neem / Rain Trees (NO lollipop spheres!)
    if (neemSpots.length > 0) {
      const trunkGeo = new THREE.CylinderGeometry(0.18, 0.34, 3.6, 7);
      const flareGeo = new THREE.CylinderGeometry(0.28, 0.54, 0.65, 7);
      const branchGeo = new THREE.CylinderGeometry(0.06, 0.13, 2.5, 6);
      branchGeo.translate(0, 1.25, 0);
      const cardGeo = new THREE.PlaneGeometry(3.4, 3.0);

      const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, neemSpots.length);
      const flares = new THREE.InstancedMesh(flareGeo, barkMat, neemSpots.length);
      const branches = new THREE.InstancedMesh(branchGeo, barkMat, neemSpots.length * 3);
      // 9 crossed/tiered alpha-cutout leaf cards forming an airy, organic tropical umbrella crown
      const leafCards = new THREE.InstancedMesh(cardGeo, leafMat, neemSpots.length * 9);

      neemSpots.forEach((p, idx) => {
        const y = this.terrain.sampleHeight(p.x, p.z);
        const s = p.s;

        // Root flare grounded firmly into paver/verge
        dummy.position.set(p.x, y + 0.3 * s, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        flares.setMatrixAt(idx, dummy.matrix);

        // Slightly tilted main trunk
        dummy.position.set(p.x, y + 1.8 * s, p.z);
        dummy.rotation.set(0.04, p.rot, 0.04);
        dummy.scale.setScalar(s);
        dummy.updateMatrix();
        trunks.setMatrixAt(idx, dummy.matrix);

        // 3 diverging secondary forked limbs
        for (let b = 0; b < 3; b++) {
          const bAng = p.rot + (b * Math.PI * 2) / 3;
          dummy.position.set(p.x, y + 3.0 * s, p.z);
          dummy.rotation.set(0.62, bAng, 0);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          branches.setMatrixAt(idx * 3 + b, dummy.matrix);

          // Leaf cluster cards fanning around each forked branch tip (2 crossed upright + 1 canopy cap!)
          const tx = p.x + Math.sin(bAng) * 1.45 * s;
          const tz = p.z + Math.cos(bAng) * 1.45 * s;
          const ty = y + 4.9 * s;
          const baseIdx = idx * 9 + b * 3;

          dummy.position.set(tx, ty, tz);
          dummy.rotation.set(-0.22, bAng + 0.3, 0);
          dummy.scale.set(s * 0.92, s * 0.84, s * 0.92);
          dummy.updateMatrix();
          leafCards.setMatrixAt(baseIdx, dummy.matrix);

          dummy.position.set(tx, ty + 0.15 * s, tz);
          dummy.rotation.set(0.24, bAng + Math.PI * 0.55, 0);
          dummy.scale.set(s * 0.88, s * 0.82, s * 0.88);
          dummy.updateMatrix();
          leafCards.setMatrixAt(baseIdx + 1, dummy.matrix);

          dummy.position.set(tx * 0.65 + p.x * 0.35, ty + 0.82 * s, tz * 0.65 + p.z * 0.35);
          dummy.rotation.set(-Math.PI * 0.46, bAng + 0.9, 0);
          dummy.scale.set(s * 0.98, s * 0.92, s * 0.98);
          dummy.updateMatrix();
          leafCards.setMatrixAt(baseIdx + 2, dummy.matrix);
        }
      });

      group.add(flares, trunks, branches, leafCards);
    }

    // 2. Curved Segmented Coconut Palms with Pinnate Fronds & Coconut Bunch
    if (palmSpots.length > 0) {
      const segGeo = new THREE.CylinderGeometry(0.14, 0.21, 2.75, 7);
      segGeo.translate(0, 1.375, 0);
      const nutGeo = new THREE.SphereGeometry(0.14, 7, 6);
      const nutMat = new THREE.MeshStandardMaterial({ color: 0x5d4423, roughness: 0.9, metalness: 0.0 });
      const frondGeo = new THREE.PlaneGeometry(3.8, 1.45, 5, 1);
      // Lay frond FLAT horizontally in XZ first (width along Z, length along X) BEFORE arching Y!
      frondGeo.rotateX(-Math.PI / 2);
      const pos = frondGeo.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        const fx = pos.getX(i) + 1.9; // pivot stem base at x=0
        const fz = pos.getZ(i);
        const t = fx / 3.8;
        // Subtle V-fold along midrib + graceful downward tropical arch
        const vFold = Math.abs(fz) * 0.14;
        pos.setX(i, fx);
        pos.setY(i, Math.sin(t * Math.PI * 0.78) * 0.62 - t * t * 1.38 - vFold);
      }
      frondGeo.computeVertexNormals();

      const segs = new THREE.InstancedMesh(segGeo, palmBarkMat, palmSpots.length * 3);
      const nuts = new THREE.InstancedMesh(nutGeo, nutMat, palmSpots.length * 3);
      const fronds = new THREE.InstancedMesh(frondGeo, frondMat, palmSpots.length * 10);

      palmSpots.forEach((p, idx) => {
        const y = this.terrain.sampleHeight(p.x, p.z);
        const s = p.s;
        let cx = p.x;
        let cy = y;
        let cz = p.z;
        const leanX = Math.sin(p.rot) * 0.14;
        const leanZ = Math.cos(p.rot) * 0.14;

        for (let k = 0; k < 3; k++) {
          const tilt = (1 - k * 0.28);
          dummy.position.set(cx, cy, cz);
          dummy.rotation.set(leanZ * tilt, p.rot, -leanX * tilt);
          const radScale = 1 - k * 0.16;
          dummy.scale.set(s * radScale, s, s * radScale);
          dummy.updateMatrix();
          segs.setMatrixAt(idx * 3 + k, dummy.matrix);
          cx += leanX * tilt * 2.55 * s;
          cy += 2.55 * s;
          cz += leanZ * tilt * 2.55 * s;
        }

        // Coconut bunch under crown
        for (let n = 0; n < 3; n++) {
          const a = p.rot + (n * Math.PI * 2) / 3;
          dummy.position.set(cx + Math.cos(a) * 0.2 * s, cy - 0.18 * s, cz + Math.sin(a) * 0.2 * s);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.setScalar(s);
          dummy.updateMatrix();
          nuts.setMatrixAt(idx * 3 + n, dummy.matrix);
        }

        // 10 staggered arched pinnate fronds (upper crown + lower drooping ring)
        for (let f = 0; f < 10; f++) {
          const angle = p.rot + (f / 10) * Math.PI * 2;
          const pitch = f % 2 === 0 ? 0.34 : -0.14;
          dummy.position.set(cx, cy + (f % 2 === 0 ? 0.12 * s : 0), cz);
          dummy.rotation.set(0, angle, pitch);
          dummy.scale.setScalar(s * (0.94 + (f % 3) * 0.08));
          dummy.updateMatrix();
          fronds.setMatrixAt(idx * 10 + f, dummy.matrix);
        }
      });

      group.add(segs, nuts, fronds);
    }

    // 3. Cross Cut Road Civic Planter Boxes & Bougainvillea Shrubs
    if (planterSpots.length > 0) {
      const curbMat = new THREE.MeshStandardMaterial({ color: 0x9b8e7f, roughness: 0.94, metalness: 0.0, envMapIntensity: 0.1 });
      const soilMat = new THREE.MeshStandardMaterial({ color: 0x3b2c1f, roughness: 0.98, metalness: 0.0 });
      const boxGeo = new THREE.BoxGeometry(1.45, 0.56, 0.72);
      const soilGeo = new THREE.PlaneGeometry(1.26, 0.54);
      soilGeo.rotateX(-Math.PI / 2);
      const shrubCard = new THREE.PlaneGeometry(1.25, 0.98);

      const boxes = new THREE.InstancedMesh(boxGeo, curbMat, planterSpots.length);
      const soils = new THREE.InstancedMesh(soilGeo, soilMat, planterSpots.length);
      const greenCount = planterSpots.filter((p) => !p.blossom).length;
      const pinkCount = planterSpots.filter((p) => p.blossom).length;
      const greens = greenCount > 0 ? new THREE.InstancedMesh(shrubCard, leafMat, greenCount * 2) : null;
      const pinks = pinkCount > 0 ? new THREE.InstancedMesh(shrubCard, blossomMat, pinkCount * 2) : null;
      let gi = 0;
      let pi = 0;

      planterSpots.forEach((p, idx) => {
        const y = this.terrain.sampleHeight(p.x, p.z) + 0.1;
        dummy.position.set(p.x, y + 0.28, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        boxes.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x, y + 0.57, p.z);
        dummy.updateMatrix();
        soils.setMatrixAt(idx, dummy.matrix);

        const target = p.blossom ? pinks : greens;
        if (target) {
          const base = p.blossom ? pi : gi;
          for (let c = 0; c < 2; c++) {
            dummy.position.set(p.x, y + 0.92, p.z);
            dummy.rotation.set(0, p.yaw + c * (Math.PI * 0.5) + 0.2, 0);
            dummy.scale.set(1, 1, 1);
            dummy.updateMatrix();
            target.setMatrixAt(base + c, dummy.matrix);
          }
          if (p.blossom) pi += 2;
          else gi += 2;
        }
      });

      group.add(boxes, soils);
      if (greens) group.add(greens);
      if (pinks) group.add(pinks);
    }

    return group;
  }
}
