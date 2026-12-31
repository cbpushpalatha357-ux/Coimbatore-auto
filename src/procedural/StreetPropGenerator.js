/**
 * StreetPropGenerator.js
 * Authentic Indian street infrastructure matching the reference photos:
 *   - 3-aspect Traffic Signals at the 13 REAL OSM signal nodes + painted zebra crossings
 *   - Bus Shelters at the 18 REAL OSM bus stops
 *   - Concrete electric utility poles + sagging overhead power cables (refs 3MmXunbX / CQkVQ0Zj!)
 *   - Instanced arterial streetlights & manhole covers
 *   - Yellow-black speed breakers
 */

import * as THREE from 'three';

function createRadialGlowTex(innerRgba, midRgba) {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 2, 32, 32, 31);
  g.addColorStop(0, innerRgba);
  g.addColorStop(0.45, midRgba);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class StreetPropGenerator {
  constructor(materials, terrain) {
    this.materials = materials;
    this.terrain = terrain;
    this.lampBulbMat = new THREE.MeshStandardMaterial({
      color: 0xfff3c4,
      emissive: 0xffc857,
      emissiveIntensity: 0.15,
      roughness: 0.3
    });
    const glowTex = createRadialGlowTex('rgba(255, 224, 150, 0.92)', 'rgba(255, 190, 92, 0.34)');
    this.lampPoolMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false
    });
    this.lampHaloMat = new THREE.MeshBasicMaterial({
      map: glowTex,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide
    });
    this.signalHaloTex = createRadialGlowTex('rgba(255, 255, 255, 0.95)', 'rgba(255, 255, 255, 0.36)');
    this.signalLights = [];
  }

  buildStreetProps(roads, trafficNodes = [], maxLamps = 150) {
    const group = new THREE.Group();
    group.name = 'gandhipuram-street-props';

    const poleMat = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.65, metalness: 0.35 });
    const shelterRoofMat = new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.5, metalness: 0.25 });
    const yellowMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6 });
    const manholeMat = new THREE.MeshStandardMaterial({ color: 0x26292e, roughness: 0.85, metalness: 0.55 });

    // 1. Real OSM Traffic Signals + painted zebra crossings
    const signals = trafficNodes.filter((n) => n.type === 'traffic_signals');
    const zebraMat = this.materials.get('zebra');
    for (let i = 0; i < signals.length; i++) {
      const s = signals[i];
      const y = this.terrain.sampleHeight(s.pos[0], s.pos[1]);
      const sg = new THREE.Group();

      const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.14, 5.4, 8), poleMat);
      mast.position.y = 2.7;
      sg.add(mast);
      const arm = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.14, 0.14), poleMat);
      arm.position.set(1.2, 5.1, 0);
      sg.add(arm);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 1.15, 0.34), new THREE.MeshStandardMaterial({ color: 0x111827 }));
      box.position.set(2.1, 4.9, 0);
      sg.add(box);

      const rMat = new THREE.MeshBasicMaterial({ color: 0xef4444 });
      const yMat = new THREE.MeshBasicMaterial({ color: 0x3f3f46 });
      const gMat = new THREE.MeshBasicMaterial({ color: 0x3f3f46 });
      const lGeo = new THREE.SphereGeometry(0.12, 8, 8);
      const rM = new THREE.Mesh(lGeo, rMat); rM.position.set(2.1, 5.25, 0.16); sg.add(rM);
      const yM = new THREE.Mesh(lGeo, yMat); yM.position.set(2.1, 4.90, 0.16); sg.add(yM);
      const gM = new THREE.Mesh(lGeo, gMat); gM.position.set(2.1, 4.55, 0.16); sg.add(gM);

      // Soft additive signal glow halo sprite visible day & night
      const haloMat = new THREE.SpriteMaterial({
        map: this.signalHaloTex,
        color: 0xef4444,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false
      });
      const haloSprite = new THREE.Sprite(haloMat);
      haloSprite.scale.set(1.15, 1.15, 1);
      haloSprite.position.set(2.1, 5.25, 0.24);
      sg.add(haloSprite);

      sg.position.set(s.pos[0], y, s.pos[1]);
      sg.rotation.y = (i % 4) * (Math.PI / 2);
      group.add(sg);
      this.signalLights.push({ rMat, yMat, gMat, haloSprite, haloMat, phase: (i * 4.3) % 16 });

      // Zebra crossing strip next to signal (matches reference gfGitff5...jpg!)
      const zebra = new THREE.Mesh(new THREE.PlaneGeometry(8.5, 3.2), zebraMat);
      zebra.rotation.x = -Math.PI / 2;
      zebra.position.set(s.pos[0], y + 0.13, s.pos[1]);
      group.add(zebra);
    }

    // 2. Real OSM Bus Stops (blue steel Indian shelters)
    const stops = trafficNodes.filter((n) => n.type === 'bus_stop');
    for (const st of stops) {
      const y = this.terrain.sampleHeight(st.pos[0], st.pos[1]);
      const bg = new THREE.Group();
      const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 1.9), shelterRoofMat);
      roof.position.y = 2.65;
      bg.add(roof);
      const back = new THREE.Mesh(new THREE.BoxGeometry(4.4, 2.2, 0.12), this.materials.get('concrete'));
      back.position.set(0, 1.3, -0.82);
      bg.add(back);
      const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.14, 0.45), yellowMat);
      bench.position.set(0, 0.55, -0.5);
      bg.add(bench);
      for (const px of [-2.1, 2.1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 2.65, 6), poleMat);
        post.position.set(px, 1.32, 0.72);
        bg.add(post);
      }
      bg.position.set(st.pos[0], y, st.pos[1]);
      group.add(bg);
    }

    // 3. Instanced Streetlights + Utility Poles + Sagging Overhead Cables (commercial arteries!)
    const lampSpots = [];
    const cableGeos = [];
    const manholeSpots = [];

    for (const r of roads) {
      if (r.bridge || r.layer > 0 || r.priority < 5) continue;
      if (lampSpots.length >= maxLamps) break;
      let acc = 0;
      let lastPole = null;
      const sw = r.priority >= 6 && r.widthM >= 8.5 ? 1.35 : 0;

      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1];
        const b = r.points[i];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        acc += segLen;
        if (acc < 36) continue;
        acc = 0;
        const dx = (b[0] - a[0]) / (segLen || 1);
        const dz = (b[1] - a[1]) / (segLen || 1);
        const nx = -dz;
        const nz = dx;
        const mx = (a[0] + b[0]) * 0.5;
        const mz = (a[1] + b[1]) * 0.5;
        const lx = mx + nx * (r.widthM * 0.5 + sw * 0.8 + 0.3);
        const lz = mz + nz * (r.widthM * 0.5 + sw * 0.8 + 0.3);
        const ly = this.terrain.sampleHeight(lx, lz);
        const yaw = Math.atan2(-nx, -nz);
        lampSpots.push({ x: lx, z: lz, y: ly, yaw });

        // Occasional manhole cover in roadway
        if (lampSpots.length % 3 === 0) {
          manholeSpots.push({ x: mx, y: this.terrain.sampleHeight(mx, mz) + 0.115, z: mz });
        }

        // Sagging overhead electrical cables between consecutive poles (iconic Indian street!)
        if (lastPole && Math.hypot(lx - lastPole.x, lz - lastPole.z) < 52) {
          for (const hOff of [6.15, 6.45]) {
            const p0 = new THREE.Vector3(lastPole.x, lastPole.y + hOff, lastPole.z);
            const p2 = new THREE.Vector3(lx, ly + hOff, lz);
            const p1 = new THREE.Vector3(
              (p0.x + p2.x) * 0.5,
              (p0.y + p2.y) * 0.5 - 0.85,
              (p0.z + p2.z) * 0.5
            );
            const curve = new THREE.QuadraticBezierCurve3(p0, p1, p2);
            cableGeos.push(new THREE.BufferGeometry().setFromPoints(curve.getPoints(6)));
          }
        }
        lastPole = { x: lx, y: ly, z: lz };
        if (lampSpots.length >= maxLamps) break;
      }
    }

    if (lampSpots.length > 0) {
      const dummy = new THREE.Object3D();
      const poles = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.08, 0.12, 6.8, 6), poleMat, lampSpots.length);
      const arms = new THREE.InstancedMesh(new THREE.BoxGeometry(0.1, 0.1, 1.6), poleMat, lampSpots.length);
      const bulbs = new THREE.InstancedMesh(new THREE.BoxGeometry(0.32, 0.1, 0.52), this.lampBulbMat, lampSpots.length);

      // Instanced warm ground light pools + glowing bulb halos (only 2 draw calls total!)
      const poolGeo = new THREE.PlaneGeometry(11.5, 11.5);
      poolGeo.rotateX(-Math.PI / 2);
      const pools = new THREE.InstancedMesh(poolGeo, this.lampPoolMat, lampSpots.length);
      const haloGeo = new THREE.PlaneGeometry(3.2, 3.2);
      haloGeo.rotateX(-Math.PI / 2);
      const halos = new THREE.InstancedMesh(haloGeo, this.lampHaloMat, lampSpots.length);

      lampSpots.forEach((p, idx) => {
        dummy.position.set(p.x, p.y + 3.4, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poles.setMatrixAt(idx, dummy.matrix);

        const bx = p.x + Math.sin(p.yaw) * 1.32;
        const bz = p.z + Math.cos(p.yaw) * 1.32;

        dummy.position.set(p.x + Math.sin(p.yaw) * 0.72, p.y + 6.75, p.z + Math.cos(p.yaw) * 0.72);
        dummy.updateMatrix();
        arms.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(bx, p.y + 6.66, bz);
        dummy.updateMatrix();
        bulbs.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(bx, p.y + 6.52, bz);
        dummy.updateMatrix();
        halos.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(bx, p.y + 0.145, bz);
        dummy.updateMatrix();
        pools.setMatrixAt(idx, dummy.matrix);
      });
      pools.name = 'streetlight-pools';
      halos.name = 'streetlight-halos';
      group.add(poles, arms, bulbs, halos, pools);
    }

    // Overhead power cables
    const cableMat = this.materials.get('cable');
    for (const cg of cableGeos) {
      group.add(new THREE.Line(cg, cableMat));
    }

    // Manhole covers
    if (manholeSpots.length > 0) {
      const dummy = new THREE.Object3D();
      const mh = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.45, 0.45, 0.04, 10), manholeMat, manholeSpots.length);
      manholeSpots.forEach((m, idx) => {
        dummy.position.set(m.x, m.y, m.z);
        dummy.rotation.set(0, 0, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        mh.setMatrixAt(idx, dummy.matrix);
      });
      group.add(mh);
    }

    // 4. Real full-body parked motorcycles & cars are loaded from GLBs in AssetPropLoader.js (no boxy dummies!)

    // 5. Speed breakers
    const sbMat = this.materials.get('speed_breaker');
    let sbCount = 0;
    for (const r of roads) {
      if (r.bridge || r.layer > 0 || r.highway !== 'secondary' || r.points.length < 3) continue;
      if (sbCount >= 10) break;
      const mid = r.points[Math.floor(r.points.length / 2)];
      const prev = r.points[Math.max(0, Math.floor(r.points.length / 2) - 1)];
      const yaw = Math.atan2(mid[0] - prev[0], mid[1] - prev[1]);
      const sb = new THREE.Mesh(new THREE.BoxGeometry(r.widthM * 0.9, 0.14, 1.4), sbMat);
      sb.position.set(mid[0], this.terrain.sampleHeight(mid[0], mid[1]) + 0.08, mid[1]);
      sb.rotation.y = yaw;
      group.add(sb);
      sbCount++;
    }

    // 6. Authentic Indian Street Life: roadside vendor umbrellas & calm spotted cows (side streets)
    const umbrellaColors = [0xdc2626, 0x2563eb, 0xf59e0b, 0x16a34a];
    const poleThinMat = new THREE.MeshStandardMaterial({ color: 0x3f3f46, roughness: 0.7 });
    const cowWhiteMat = new THREE.MeshStandardMaterial({ color: 0xf1ece2, roughness: 0.88 });
    const cowBrownMat = new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.9 });
    const cowSpotMat = new THREE.MeshStandardMaterial({ color: 0x1f1b18, roughness: 0.92 });
    let umbrellaCount = 0;
    let cowCount = 0;

    for (const r of roads) {
      if (r.bridge || r.layer > 0) continue;
      if (r.points.length < 3) continue;
      const isCrossCut = /cross\s*cut/i.test(r.name);
      const midIdx = Math.floor(r.points.length * 0.5);
      const a = r.points[midIdx - 1];
      const b = r.points[midIdx];
      const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const dx = (b[0] - a[0]) / segLen;
      const dz = (b[1] - a[1]) / segLen;
      const nx = -dz;
      const nz = dx;

      if (umbrellaCount < 16 && (isCrossCut || r.priority >= 6)) {
        const side = umbrellaCount % 2 === 0 ? 1 : -1;
        const ux = b[0] + nx * side * (r.widthM * 0.5 + 2.6);
        const uz = b[1] + nz * side * (r.widthM * 0.5 + 2.6);
        const uy = this.terrain.sampleHeight(ux, uz);
        const stall = new THREE.Group();
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 2.35, 6), poleThinMat);
        post.position.y = 1.18;
        stall.add(post);
        const canopy = new THREE.Mesh(
          new THREE.ConeGeometry(1.55, 0.55, 8),
          new THREE.MeshStandardMaterial({ color: umbrellaColors[umbrellaCount % umbrellaColors.length], roughness: 0.8 })
        );
        canopy.position.y = 2.45;
        stall.add(canopy);
        const cart = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.82, 0.9), new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.9 }));
        cart.position.y = 0.48;
        stall.add(cart);
        stall.position.set(ux, uy + 0.1, uz);
        group.add(stall);
        umbrellaCount++;
      }

      if (cowCount < 10 && r.priority >= 4 && r.priority <= 7) {
        const side = cowCount % 2 === 0 ? -1 : 1;
        const cx = a[0] + nx * side * (r.widthM * 0.5 + 2.1);
        const cz = a[1] + nz * side * (r.widthM * 0.5 + 2.1);
        const cy = this.terrain.sampleHeight(cx, cz);
        const cow = new THREE.Group();
        const bodyMat = cowCount % 3 === 0 ? cowBrownMat : cowWhiteMat;
        const torso = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.72, 1.55), bodyMat);
        torso.position.y = 0.96;
        cow.add(torso);
        if (cowCount % 3 !== 0) {
          const spot = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.36, 0.48), cowSpotMat);
          spot.position.set(0, 1.05, -0.15);
          cow.add(spot);
        }
        const head = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.38, 0.52), bodyMat);
        head.position.set(0, 1.24, 0.94);
        cow.add(head);
        for (const [lx, lz] of [[-0.24, 0.54], [0.24, 0.54], [-0.24, -0.54], [0.24, -0.54]]) {
          const leg = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.65, 0.14), bodyMat);
          leg.position.set(lx, 0.32, lz);
          cow.add(leg);
        }
        cow.position.set(cx, cy + 0.08, cz);
        cow.rotation.y = Math.atan2(dx, dz) + (cowCount % 2 === 0 ? 0.3 : -0.4);
        group.add(cow);
        cowCount++;
      }
    }

    // 7. Subtle organic sky-reflecting rain puddles tucked along curb gutters (12-prompt realism guide!)
    const puddleCanvas = document.createElement('canvas');
    puddleCanvas.width = 128;
    puddleCanvas.height = 128;
    const pctx = puddleCanvas.getContext('2d');
    pctx.clearRect(0, 0, 128, 128);
    const drawOrganic = (cx, cy, rx, ry, rot, fill) => {
      pctx.save();
      pctx.translate(cx, cy);
      pctx.rotate(rot);
      pctx.fillStyle = fill;
      pctx.beginPath();
      for (let a = 0; a <= Math.PI * 2 + 0.05; a += 0.35) {
        const wobble = 0.78 + 0.22 * Math.sin(a * 3 + 0.4) + 0.1 * Math.cos(a * 5);
        const px = Math.cos(a) * rx * wobble;
        const py = Math.sin(a) * ry * wobble;
        if (a === 0) pctx.moveTo(px, py);
        else pctx.lineTo(px, py);
      }
      pctx.closePath();
      pctx.fill();
      pctx.restore();
    };
    // Subtle damp dark gutter rim
    drawOrganic(64, 64, 48, 28, 0.15, 'rgba(18,16,14,0.22)');
    // Sky-mirror water sheen inside irregular boundary
    const pGrad = pctx.createLinearGradient(28, 36, 98, 92);
    pGrad.addColorStop(0, 'rgba(180,210,240,0.48)');
    pGrad.addColorStop(0.55, 'rgba(255,228,184,0.40)');
    pGrad.addColorStop(1, 'rgba(148,175,204,0.22)');
    drawOrganic(63, 63, 38, 20, 0.12, pGrad);

    const puddleTex = new THREE.CanvasTexture(puddleCanvas);
    puddleTex.colorSpace = THREE.SRGBColorSpace;
    const puddleMat = new THREE.MeshStandardMaterial({
      map: puddleTex,
      transparent: true,
      roughness: 0.04,
      metalness: 0.12,
      envMapIntensity: 1.4,
      depthWrite: false
    });

    const puddleSpots = [];
    for (const r of roads) {
      if (r.bridge || r.layer > 0 || r.priority < 6 || r.points.length < 3) continue;
      const isCrossCut = /cross\s*cut/i.test(r.name);
      if (!isCrossCut && puddleSpots.length >= 22) continue;
      for (let i = 1; i < r.points.length; i += isCrossCut ? 3 : 6) {
        if (puddleSpots.length >= 32) break;
        const a = r.points[i - 1];
        const b = r.points[i];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
        const dx = (b[0] - a[0]) / segLen;
        const dz = (b[1] - a[1]) / segLen;
        const nx = -dz;
        const nz = dx;
        const side = i % 2 === 0 ? 1 : -1;
        // Tuck cleanly along the curb gutter — never covering the dashed lane divider!
        const off = Math.max(2.6, r.widthM * 0.5 - 1.5) * side;
        puddleSpots.push({
          x: (a[0] + b[0]) * 0.5 + nx * off,
          z: (a[1] + b[1]) * 0.5 + nz * off,
          sx: 2.2 + (i % 3) * 0.65,
          sz: 1.5 + ((i + 1) % 3) * 0.4,
          rot: Math.atan2(dx, dz)
        });
      }
    }
    if (puddleSpots.length > 0) {
      const dummy = new THREE.Object3D();
      const puddleGeo = new THREE.PlaneGeometry(1, 1);
      puddleGeo.rotateX(-Math.PI / 2);
      const puddles = new THREE.InstancedMesh(puddleGeo, puddleMat, puddleSpots.length);
      puddleSpots.forEach((p, idx) => {
        const py = this.terrain.sampleHeight(p.x, p.z) + 0.116;
        dummy.position.set(p.x, py, p.z);
        dummy.rotation.set(0, p.rot, 0);
        dummy.scale.set(p.sx, 1, p.sz);
        dummy.updateMatrix();
        puddles.setMatrixAt(idx, dummy.matrix);
      });
      puddles.name = 'road-rain-puddles';
      group.add(puddles);
    }

    return group;
  }

  setNightMode(intensity) {
    const t = Math.max(0, Math.min(1, intensity));
    this.lampBulbMat.emissiveIntensity = 0.18 + t * 3.0;
    this.lampPoolMat.opacity = Math.max(0, (t - 0.18) * 0.78);
    this.lampHaloMat.opacity = Math.max(0, (t - 0.15) * 0.92);
    for (const s of this.signalLights) {
      if (s.haloMat) s.haloMat.opacity = 0.42 + t * 0.52;
    }
  }

  update(elapsedSec, signalController = null) {
    for (let i = 0; i < this.signalLights.length; i++) {
      const s = this.signalLights[i];
      let state = 'red';
      if (signalController) {
        state = signalController.getAxisState(i, i % 2 === 0 ? 'ew' : 'ns', elapsedSec);
      } else {
        const t = (elapsedSec + s.phase) % 16;
        state = t < 7 ? 'red' : t < 8.5 ? 'amber' : 'green';
      }
      s.rMat.color.setHex(state === 'red' ? 0xef4444 : 0x2a2a2d);
      s.yMat.color.setHex(state === 'amber' ? 0xfacc15 : 0x2a2a2d);
      s.gMat.color.setHex(state === 'green' ? 0x22c55e : 0x2a2a2d);
      if (s.haloSprite && s.haloMat) {
        if (state === 'red') {
          s.haloSprite.position.y = 5.25;
          s.haloMat.color.setHex(0xff4444);
        } else if (state === 'amber') {
          s.haloSprite.position.y = 4.90;
          s.haloMat.color.setHex(0xfacc15);
        } else {
          s.haloSprite.position.y = 4.55;
          s.haloMat.color.setHex(0x22c55e);
        }
      }
    }
  }
}
