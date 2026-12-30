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
      const lGeo = new THREE.SphereGeometry(0.11, 8, 8);
      const rM = new THREE.Mesh(lGeo, rMat); rM.position.set(2.1, 5.25, 0.16); sg.add(rM);
      const yM = new THREE.Mesh(lGeo, yMat); yM.position.set(2.1, 4.90, 0.16); sg.add(yM);
      const gM = new THREE.Mesh(lGeo, gMat); gM.position.set(2.1, 4.55, 0.16); sg.add(gM);

      sg.position.set(s.pos[0], y, s.pos[1]);
      sg.rotation.y = (i % 4) * (Math.PI / 2);
      group.add(sg);
      this.signalLights.push({ rMat, yMat, gMat, phase: (i * 4.3) % 16 });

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

      lampSpots.forEach((p, idx) => {
        dummy.position.set(p.x, p.y + 3.4, p.z);
        dummy.rotation.set(0, p.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        poles.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x + Math.sin(p.yaw) * 0.72, p.y + 6.75, p.z + Math.cos(p.yaw) * 0.72);
        dummy.updateMatrix();
        arms.setMatrixAt(idx, dummy.matrix);

        dummy.position.set(p.x + Math.sin(p.yaw) * 1.32, p.y + 6.66, p.z + Math.cos(p.yaw) * 1.32);
        dummy.updateMatrix();
        bulbs.setMatrixAt(idx, dummy.matrix);
      });
      group.add(poles, arms, bulbs);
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

    // 4. Parked motorcycles & scooters along Cross Cut Road & commercial forecourts (InstancedMesh!)
    const parkedBikes = [];
    for (const r of roads) {
      if (r.bridge || r.layer > 0 || r.priority < 7) continue;
      const isCrossCut = /cross\s*cut/i.test(r.name);
      if (!isCrossCut && parkedBikes.length > 75) continue;
      let acc = 0;
      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1];
        const b = r.points[i];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (segLen < 4) continue;
        acc += segLen;
        if (acc < (isCrossCut ? 12 : 26)) continue;
        acc = 0;
        const dx = (b[0] - a[0]) / segLen;
        const dz = (b[1] - a[1]) / segLen;
        const nx = -dz;
        const nz = dx;
        for (const side of isCrossCut ? [-1, 1] : [i % 2 === 0 ? 1 : -1]) {
          const bx = (a[0] + b[0]) * 0.5 + nx * side * (r.widthM * 0.5 + 2.35);
          const bz = (a[1] + b[1]) * 0.5 + nz * side * (r.widthM * 0.5 + 2.35);
          parkedBikes.push({
            x: bx,
            y: this.terrain.sampleHeight(bx, bz) + 0.14,
            z: bz,
            yaw: Math.atan2(nx * side, nz * side) + ((i % 3) - 1) * 0.18,
            color: [0x1e293b, 0x991b1b, 0x1d4ed8, 0xe2e8f0, 0x0f766e][(parkedBikes.length + i) % 5]
          });
        }
        if (parkedBikes.length >= 130) break;
      }
    }

    if (parkedBikes.length > 0) {
      const dummy = new THREE.Object3D();
      const bodyGeo = new THREE.BoxGeometry(0.46, 0.58, 1.55);
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42, metalness: 0.25 });
      const bodies = new THREE.InstancedMesh(bodyGeo, bodyMat, parkedBikes.length);
      const tireGeo = new THREE.CylinderGeometry(0.24, 0.24, 0.14, 8);
      tireGeo.rotateZ(Math.PI / 2);
      const tireMat = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.9 });
      const tires = new THREE.InstancedMesh(tireGeo, tireMat, parkedBikes.length * 2);
      const col = new THREE.Color();

      parkedBikes.forEach((bk, idx) => {
        dummy.position.set(bk.x, bk.y + 0.52, bk.z);
        dummy.rotation.set(0, bk.yaw, 0);
        dummy.scale.set(1, 1, 1);
        dummy.updateMatrix();
        bodies.setMatrixAt(idx, dummy.matrix);
        col.setHex(bk.color);
        bodies.setColorAt(idx, col);

        for (let w = 0; w < 2; w++) {
          const off = w === 0 ? 0.52 : -0.52;
          dummy.position.set(bk.x + Math.sin(bk.yaw) * off, bk.y + 0.24, bk.z + Math.cos(bk.yaw) * off);
          dummy.updateMatrix();
          tires.setMatrixAt(idx * 2 + w, dummy.matrix);
        }
      });
      bodies.instanceColor.needsUpdate = true;
      group.add(bodies, tires);
    }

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

    return group;
  }

  setNightMode(intensity) {
    this.lampBulbMat.emissiveIntensity = 0.12 + intensity * 2.5;
  }

  update(elapsedSec) {
    for (const s of this.signalLights) {
      const t = (elapsedSec + s.phase) % 16;
      s.rMat.color.setHex(t < 7 ? 0xef4444 : 0x2d2d2d);
      s.yMat.color.setHex(t >= 7 && t < 8.5 ? 0xfacc15 : 0x2d2d2d);
      s.gMat.color.setHex(t >= 8.5 ? 0x22c55e : 0x2d2d2d);
    }
  }
}
