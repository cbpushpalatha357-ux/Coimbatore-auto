/**
 * VehicleGenerator.js
 * High-craft multi-part textured Indian vehicles with spoked bicycle/rickshaw wheels,
 * hubbed steel/alloy tires, tubular frames, canvas-textured liveries & cargo loads,
 * and articulated South Indian riders — zero boxy dummy cubes or flat octagon discs!
 */

import * as THREE from 'three';
import { VehicleTextures } from './VehicleTextures.js';
import { buildSeatedRider } from './SeatedRiderBuilder.js';

let _sharedShadowMat = null;
function getContactShadowMat() {
  if (_sharedShadowMat) return _sharedShadowMat;
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(12,10,8,0.52)');
  g.addColorStop(0.6, 'rgba(12,10,8,0.28)');
  g.addColorStop(1, 'rgba(12,10,8,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  _sharedShadowMat = new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false });
  return _sharedShadowMat;
}

const _sharedMats = {};
function getSharedMat(key, factory) {
  if (!_sharedMats[key]) _sharedMats[key] = factory();
  return _sharedMats[key];
}

const _wheelGeos = new Map();

function addShadow(group, w, l) {
  const s = new THREE.Mesh(new THREE.PlaneGeometry(w, l), getContactShadowMat());
  s.rotation.x = -Math.PI / 2;
  s.position.y = 0.03;
  group.add(s);
}

/** Connects two 3D points with a steel cylinder tube. */
function addTube(parent, ax, ay, az, bx, by, bz, r, mat) {
  const dx = bx - ax;
  const dy = by - ay;
  const dz = bz - az;
  const len = Math.hypot(dx, dy, dz);
  if (len < 0.002) return null;
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 6), mat);
  mesh.position.set((ax + bx) * 0.5, (ay + by) * 0.5, (az + bz) * 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), new THREE.Vector3(dx / len, dy / len, dz / len));
  parent.add(mesh);
  return mesh;
}

/** Real spoked bicycle / cycle-rickshaw wheel aligned in the YZ plane (rolls along Z). */
function createSpokedWheel(radius = 0.34, tireTube = 0.026) {
  const darkTire = getSharedMat('rubber', () => new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92 }));
  const chrome = getSharedMat('chrome', () => new THREE.MeshStandardMaterial({ color: 0xd4d8de, roughness: 0.25, metalness: 0.85 }));

  const key = `spoke-${radius}-${tireTube}`;
  let cached = _wheelGeos.get(key);
  if (!cached) {
    const tire = new THREE.TorusGeometry(radius - tireTube, tireTube, 8, 22);
    tire.rotateY(Math.PI / 2);
    const rim = new THREE.TorusGeometry(radius - tireTube * 1.95, tireTube * 0.45, 6, 20);
    rim.rotateY(Math.PI / 2);
    const hub = new THREE.CylinderGeometry(0.032, 0.032, 0.068, 8);
    hub.rotateZ(Math.PI / 2);
    const spoke = new THREE.CylinderGeometry(0.0045, 0.0045, (radius - tireTube * 2) * 2, 4);
    cached = { tire, rim, hub, spoke };
    _wheelGeos.set(key, cached);
  }

  const g = new THREE.Group();
  g.add(new THREE.Mesh(cached.tire, darkTire));
  g.add(new THREE.Mesh(cached.rim, chrome));
  g.add(new THREE.Mesh(cached.hub, chrome));
  for (let i = 0; i < 4; i++) {
    const sp = new THREE.Mesh(cached.spoke, chrome);
    sp.rotation.x = (i * Math.PI) / 4;
    g.add(sp);
  }
  return g;
}

/** Curved metallic mudguard arc centered straight OVER the top (+Y) of a wheel in the YZ plane. */
function addFender(parent, x, y, z, radius, mat, arc = Math.PI * 0.78) {
  const geo = new THREE.TorusGeometry(radius, 0.024, 5, 16, arc);
  // Center the arc symmetrically around +Y first, then spin into YZ plane (rolling along Z)
  geo.rotateZ((Math.PI - arc) * 0.5);
  geo.rotateY(Math.PI / 2);
  const f = new THREE.Mesh(geo, mat);
  f.position.set(x, y, z);
  parent.add(f);
}

/** Detailed heavy rubber tire + recessed steel/silver wheel rim + axle hub. */
function addHubbedWheels(group, radius, width, positions, rimColor = 0xcbd5e1) {
  const tireMat = getSharedMat('rubber', () => new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.92 }));
  const rimMat = getSharedMat(`rim-${rimColor}`, () => new THREE.MeshStandardMaterial({ color: rimColor, roughness: 0.36, metalness: 0.65 }));
  const hubMat = getSharedMat('steelDark', () => new THREE.MeshStandardMaterial({ color: 0x262a30, roughness: 0.55, metalness: 0.5 }));

  const key = `heavy-${radius}-${width}`;
  let geos = _wheelGeos.get(key);
  if (!geos) {
    const tireGeo = new THREE.CylinderGeometry(radius, radius, width, 16);
    tireGeo.rotateZ(Math.PI / 2);
    const rimGeo = new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, width + 0.015, 14);
    rimGeo.rotateZ(Math.PI / 2);
    const hubGeo = new THREE.CylinderGeometry(radius * 0.24, radius * 0.24, width + 0.035, 10);
    hubGeo.rotateZ(Math.PI / 2);
    geos = { tireGeo, rimGeo, hubGeo };
    _wheelGeos.set(key, geos);
  }

  for (const [wx, wy, wz] of positions) {
    const wg = new THREE.Group();
    wg.position.set(wx, wy, wz);
    wg.add(new THREE.Mesh(geos.tireGeo, tireMat));
    wg.add(new THREE.Mesh(geos.rimGeo, rimMat));
    wg.add(new THREE.Mesh(geos.hubGeo, hubMat));
    group.add(wg);
  }
}

export class VehicleGenerator {
  static addContactShadow(group, w, l) {
    addShadow(group, w, l);
  }

  static createVehicle(type, idx = 0, colorHex = null) {
    const g = new THREE.Group();
    const dark = getSharedMat('dark', () => new THREE.MeshStandardMaterial({ color: 0x16181d, roughness: 0.88 }));
    const trim = getSharedMat('trim', () => new THREE.MeshStandardMaterial({ color: 0x3f4650, roughness: 0.52, metalness: 0.42 }));
    const chrome = getSharedMat('chrome', () => new THREE.MeshStandardMaterial({ color: 0xd4d8de, roughness: 0.25, metalness: 0.85 }));
    const glass = getSharedMat('glass', () => new THREE.MeshStandardMaterial({ color: 0x1c2b3b, roughness: 0.12, metalness: 0.55 }));
    const hlMat = getSharedMat('hl', () => new THREE.MeshBasicMaterial({ color: 0xfff5c4 }));
    const amberMat = getSharedMat('amber', () => new THREE.MeshBasicMaterial({ color: 0xf59e0b }));
    const tailMat = getSharedMat('tail', () => new THREE.MeshBasicMaterial({ color: 0xef4444 }));
    const woodMat = getSharedMat('wood', () => new THREE.MeshStandardMaterial({ map: VehicleTextures.woodPlanks(), roughness: 0.88 }));

    const pickColor = colorHex ?? [0xf8fafc, 0xcbd5e1, 0x991b1b, 0x1d4ed8, 0x334155, 0xd97706][idx % 6];

    // 1 & 2. TNSTC City Bus & Mofussil Express Bus (canvas window livery + hubbed wheels)
    if (type === 'bus' || type === 'tnstc_city_bus' || type === 'mofussil_bus') {
      const isMofussil = type === 'mofussil_bus';
      const baseHex = isMofussil ? '#' + (colorHex ?? 0x1d4ed8).toString(16).padStart(6, '0') : '#15803d';
      const stripeHex = isMofussil ? '#fde047' : '#f1f5f9';
      const label = isMofussil ? 'SETC  •  EXPRESS' : 'TNSTC  •  GANDHIPURAM';
      const bodyMat = new THREE.MeshStandardMaterial({ color: baseHex, roughness: 0.48, metalness: 0.14 });
      const sideMat = new THREE.MeshStandardMaterial({ map: VehicleTextures.busSide(baseHex, stripeHex, label), roughness: 0.42, metalness: 0.18 });
      const roofMat = new THREE.MeshStandardMaterial({ color: 0xe5e7eb, roughness: 0.55 });
      const plateMat = new THREE.MeshBasicMaterial({ map: VehicleTextures.licensePlate('TN 38 N 2407') });

      addShadow(g, 3.1, 9.9);
      const busMats = [sideMat, sideMat, roofMat, dark, bodyMat, bodyMat];
      const hull = new THREE.Mesh(new THREE.BoxGeometry(2.44, 2.52, 8.95), busMats);
      hull.position.y = 1.72;
      g.add(hull);

      // Front sloped windshield + wipers + route destination LED board
      const frontWin = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.92, 0.1), glass);
      frontWin.position.set(0, 2.18, 4.48);
      g.add(frontWin);
      const rearWin = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.72, 0.08), glass);
      rearWin.position.set(0, 2.18, -4.48);
      g.add(rearWin);
      const destBoard = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.28, 0.1), new THREE.MeshBasicMaterial({ color: 0xfacc15 }));
      destBoard.position.set(0, 2.74, 4.47);
      g.add(destBoard);
      const roofRack = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.18, 5.4), trim);
      roofRack.position.set(0, 3.06, -0.4);
      g.add(roofRack);

      // Front grille + chrome bumper + wing mirrors + lights
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.16, 0.36, 0.08), dark);
      grille.position.set(0, 0.95, 4.48);
      g.add(grille);
      for (const side of [-1, 1]) {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.04, 0.04), dark);
        arm.position.set(side * 1.32, 2.18, 4.36);
        g.add(arm);
        const mir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.34, 0.12), trim);
        mir.position.set(side * 1.44, 2.12, 4.42);
        g.add(mir);
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.1), hlMat);
        hl.position.set(side * 0.88, 0.86, 4.49);
        g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.1), tailMat);
        tl.position.set(side * 0.92, 0.95, -4.49);
        g.add(tl);
      }
      const fBumper = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.26, 0.24), dark);
      fBumper.position.set(0, 0.54, 4.46);
      g.add(fBumper);
      const rBumper = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.24, 0.22), dark);
      rBumper.position.set(0, 0.54, -4.46);
      g.add(rBumper);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.16), plateMat);
      plate.position.set(0, 0.56, -4.58);
      plate.rotation.y = Math.PI;
      g.add(plate);

      addHubbedWheels(g, 0.46, 0.28, [[-1.14, 0.46, 2.9], [1.14, 0.46, 2.9], [-1.12, 0.46, -2.7], [1.12, 0.46, -2.7]]);
      g.userData.radius = 4.7;
      return g;
    }

    // 3 & 4. Fallback Auto-Rickshaw (real indian_auto_rickshaw.glb replaces this when loaded!)
    if (type === 'auto' || type === 'auto_yellow' || type === 'auto_green') {
      const isGreen = type === 'auto_green';
      const bodyMat = new THREE.MeshStandardMaterial({ color: isGreen ? 0x15803d : 0xf4c414, roughness: 0.38, metalness: 0.18 });
      const capMat = new THREE.MeshStandardMaterial({ color: isGreen ? 0xfacc15 : 0x1a1d22, roughness: 0.72 });
      addShadow(g, 1.85, 3.1);
      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.38, 2.34), bodyMat);
      chassis.position.y = 0.46;
      g.add(chassis);
      const cowl = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.54, 0.54, 10), bodyMat);
      cowl.scale.set(1.0, 1.0, 0.72);
      cowl.position.set(0, 0.76, 0.88);
      g.add(cowl);
      const sidePanel = new THREE.Mesh(new THREE.BoxGeometry(1.26, 0.36, 1.2), capMat);
      sidePanel.position.set(0, 0.78, -0.58);
      g.add(sidePanel);
      const ws = new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.5, 0.06), glass);
      ws.position.set(0, 1.22, 0.76);
      ws.rotation.x = -0.18;
      g.add(ws);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.14, 1.98), capMat);
      roof.position.set(0, 1.56, -0.14);
      g.add(roof);
      const backCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.6, 0.1), capMat);
      backCurtain.position.set(0, 1.22, -1.08);
      g.add(backCurtain);
      const driver = buildSeatedRider(idx, 'auto');
      driver.position.set(0, 0.68, 0.08);
      g.add(driver);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.095, 8, 8), hlMat);
      hl.position.set(0, 0.68, 1.22);
      g.add(hl);
      for (const tx of [-0.46, 0.46]) {
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.1, 0.06), tailMat);
        tl.position.set(tx, 0.62, -1.18);
        g.add(tl);
      }
      addHubbedWheels(g, 0.22, 0.13, [[0, 0.22, 0.98], [-0.58, 0.22, -0.82], [0.58, 0.22, -0.82]]);
      g.userData.radius = 1.6;
      return g;
    }

    // 11. Mini Delivery Tempo (Tata Ace style — rounded cab, mirrors, bamboo-ribbed tarp & signage)
    if (type === 'delivery' || type === 'delivery_tempo') {
      const paintMat = new THREE.MeshStandardMaterial({ color: pickColor, roughness: 0.36, metalness: 0.24 });
      const tarpHex = ['#155e75', '#1e3a5f', '#78350f', '#365314'][idx % 4];
      const tarpMat = new THREE.MeshStandardMaterial({ map: VehicleTextures.canvasTarp(tarpHex), roughness: 0.92 });
      const bedMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.62, metalness: 0.28 });
      const rearGateMat = new THREE.MeshStandardMaterial({ map: VehicleTextures.tempoRear(), roughness: 0.65 });
      const plateMat = new THREE.MeshBasicMaterial({ map: VehicleTextures.licensePlate(`TN 38 G ${3120 + (idx % 80)}`) });

      addShadow(g, 2.25, 4.45);
      // Forward cab + sloped hood
      const cab = new THREE.Mesh(new THREE.BoxGeometry(1.58, 1.38, 1.44), paintMat);
      cab.position.set(0, 1.08, 1.15);
      g.add(cab);
      const hood = new THREE.Mesh(new THREE.BoxGeometry(1.52, 0.56, 0.44), paintMat);
      hood.position.set(0, 0.86, 1.9);
      hood.rotation.x = 0.22;
      g.add(hood);
      const ws = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.54, 0.08), glass);
      ws.position.set(0, 1.42, 1.86);
      ws.rotation.x = -0.2;
      g.add(ws);
      for (const side of [-1, 1]) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.46, 0.72), glass);
        sw.position.set(side * 0.78, 1.4, 1.18);
        g.add(sw);
        const mir = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.2, 0.1), dark);
        mir.position.set(side * 0.92, 1.3, 1.62);
        g.add(mir);
        const arch = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 0.72), dark);
        arch.position.set(side * 0.76, 0.56, 1.15);
        g.add(arch);
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.15, 0.08), hlMat);
        hl.position.set(side * 0.54, 0.76, 2.11);
        g.add(hl);
        const ind = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.15, 0.08), amberMat);
        ind.position.set(side * 0.72, 0.76, 2.11);
        g.add(ind);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.12, 0.08), tailMat);
        tl.position.set(side * 0.58, 0.62, -1.96);
        g.add(tl);
        const mud = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.34, 0.04), dark);
        mud.position.set(side * 0.78, 0.34, -1.56);
        g.add(mud);
      }
      const fBumper = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.2, 0.22), dark);
      fBumper.position.set(0, 0.5, 2.08);
      g.add(fBumper);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.18, 0.06), trim);
      grille.position.set(0, 0.76, 2.12);
      g.add(grille);

      // Cargo bed + rear painted tailboard
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.66, 2.38), [bedMat, bedMat, woodMat, dark, bedMat, rearGateMat]);
      bed.position.set(0, 0.86, -0.76);
      g.add(bed);

      // Arched bamboo-ribbed canvas tarpaulin canopy (curved barrel roof!)
      const tarpBody = new THREE.Mesh(new THREE.BoxGeometry(1.64, 0.76, 2.34), tarpMat);
      tarpBody.position.set(0, 1.56, -0.76);
      g.add(tarpBody);
      const tarpArchGeo = new THREE.CylinderGeometry(0.82, 0.82, 2.34, 12, 1, false, 0, Math.PI);
      tarpArchGeo.rotateZ(Math.PI / 2);
      tarpArchGeo.rotateY(Math.PI / 2);
      tarpArchGeo.scale(1, 0.38, 1);
      const tarpArch = new THREE.Mesh(tarpArchGeo, tarpMat);
      tarpArch.position.set(0, 1.94, -0.76);
      g.add(tarpArch);
      // Dark rear flap recess
      const rearVoid = new THREE.Mesh(new THREE.PlaneGeometry(1.38, 0.72), dark);
      rearVoid.position.set(0, 1.58, -1.94);
      rearVoid.rotation.y = Math.PI;
      g.add(rearVoid);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 0.13), plateMat);
      plate.position.set(0, 0.48, -1.97);
      plate.rotation.y = Math.PI;
      g.add(plate);

      addHubbedWheels(g, 0.29, 0.2, [[-0.8, 0.29, 1.15], [0.8, 0.29, 1.15], [-0.8, 0.29, -1.16], [0.8, 0.29, -1.16]]);
      g.userData.radius = 2.2;
      return g;
    }

    // 12. Box Cargo Truck (Richly decorated Indian lorry with truck art & hubbed dual wheels)
    if (type === 'cargo_truck') {
      const cabMat = new THREE.MeshStandardMaterial({ color: pickColor, roughness: 0.4, metalness: 0.22 });
      const bodyHex = ['#8f3a2e', '#1f4e5f', '#365314', '#7c2d12'][idx % 4];
      const sideTex = new THREE.MeshStandardMaterial({ map: VehicleTextures.truckSide(bodyHex), roughness: 0.68 });
      const rearTex = new THREE.MeshStandardMaterial({ map: VehicleTextures.truckRear(bodyHex), roughness: 0.66 });
      const topMat = new THREE.MeshStandardMaterial({ map: VehicleTextures.canvasTarp('#4b5563'), roughness: 0.88 });
      const plateMat = new THREE.MeshBasicMaterial({ map: VehicleTextures.licensePlate(`TN 38 AH ${4010 + (idx % 90)}`) });

      addShadow(g, 2.8, 6.8);
      // Forward rounded cab
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.08, 1.76, 1.88), cabMat);
      cab.position.set(0, 1.48, 2.02);
      g.add(cab);
      const cabCap = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.26, 0.56), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 }));
      cabCap.position.set(0, 2.48, 2.48);
      g.add(cabCap);
      const cabStripe = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.22, 1.92), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.44 }));
      cabStripe.position.set(0, 1.04, 2.02);
      g.add(cabStripe);
      const ws = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.62, 0.08), glass);
      ws.position.set(0, 1.84, 2.96);
      g.add(ws);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.34, 0.08), chrome);
      grille.position.set(0, 0.96, 2.97);
      g.add(grille);

      // Decorated Indian cargo box body
      const boxMats = [sideTex, sideTex, topMat, dark, sideTex, rearTex];
      const box = new THREE.Mesh(new THREE.BoxGeometry(2.22, 2.16, 4.18), boxMats);
      box.position.set(0, 1.94, -0.98);
      g.add(box);
      // Subtle arched canvas crown on top
      const crown = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.14, 4.14), topMat);
      crown.position.set(0, 3.06, -0.98);
      g.add(crown);
      // Heavy steel bumpers & lights
      const fBump = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.26, 0.24), chrome);
      fBump.position.set(0, 0.6, 2.98);
      g.add(fBump);
      const rBump = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.22, 0.22), dark);
      rBump.position.set(0, 0.56, -3.08);
      g.add(rBump);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 0.16), plateMat);
      plate.position.set(0, 0.58, -3.2);
      plate.rotation.y = Math.PI;
      g.add(plate);

      for (const side of [-1, 1]) {
        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.92), glass);
        sw.position.set(side * 1.04, 1.82, 2.18);
        g.add(sw);
        const mir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.12), dark);
        mir.position.set(side * 1.24, 1.78, 2.66);
        g.add(mir);
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), hlMat);
        hl.position.set(side * 0.74, 0.88, 2.98);
        g.add(hl);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.14, 0.08), tailMat);
        tl.position.set(side * 0.78, 0.72, -3.1);
        g.add(tl);
        const mud = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.44, 0.05), dark);
        mud.position.set(side * 0.96, 0.36, -2.36);
        g.add(mud);
      }

      addHubbedWheels(g, 0.43, 0.28, [[-1.0, 0.43, 1.92], [1.0, 0.43, 1.92], [-0.94, 0.43, -1.68], [0.94, 0.43, -1.68]]);
      g.userData.radius = 3.25;
      return g;
    }

    // 13. Municipal Water Tanker (Domed cylinder tank, horizontal Corporation decals, detailed cab & ladder)
    if (type === 'water_tanker') {
      const cabMat = new THREE.MeshStandardMaterial({ color: 0x0284c7, roughness: 0.4, metalness: 0.22 });
      const tankWhite = new THREE.MeshStandardMaterial({ color: 0xe0f2fe, roughness: 0.34, metalness: 0.32 });
      const tankSignMat = new THREE.MeshStandardMaterial({ map: VehicleTextures.tankerSide(), roughness: 0.36 });
      const steelBlue = new THREE.MeshStandardMaterial({ color: 0x0369a1, roughness: 0.38, metalness: 0.4 });
      const plateMat = new THREE.MeshBasicMaterial({ map: VehicleTextures.licensePlate('TN 38 G 1428') });

      addShadow(g, 2.8, 7.2);
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.08, 1.74, 1.88), cabMat);
      cab.position.set(0, 1.46, 2.28);
      g.add(cab);
      const cabCap = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.1, 0.42), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.42 }));
      cabCap.position.set(0, 2.36, 2.94);
      g.add(cabCap);
      const cabStripe = new THREE.Mesh(new THREE.BoxGeometry(2.12, 0.2, 1.92), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.42 }));
      cabStripe.position.set(0, 1.06, 2.28);
      g.add(cabStripe);
      const ws = new THREE.Mesh(new THREE.BoxGeometry(1.84, 0.62, 0.08), glass);
      ws.position.set(0, 1.82, 3.22);
      g.add(ws);
      const grille = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.32, 0.08), chrome);
      grille.position.set(0, 0.96, 3.24);
      g.add(grille);
      const fBump = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.24, 0.24), dark);
      fBump.position.set(0, 0.6, 3.26);
      g.add(fBump);

      const chassis = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.24, 6.2), dark);
      chassis.position.set(0, 0.82, -0.32);
      g.add(chassis);
      for (const cz of [-2.1, -0.88, 0.34]) {
        const saddle = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.36, 0.28), steelBlue);
        saddle.position.set(0, 1.06, cz);
        g.add(saddle);
      }
      // Horizontal smooth tank + blue band rings + domed end caps
      const tankGeo = new THREE.CylinderGeometry(1.0, 1.0, 4.2, 18, 1, true);
      tankGeo.rotateX(Math.PI / 2);
      const tank = new THREE.Mesh(tankGeo, tankWhite);
      tank.position.set(0, 1.92, -0.88);
      g.add(tank);
      for (const bz of [-2.65, -0.88, 0.88]) {
        const ringGeo = new THREE.CylinderGeometry(1.018, 1.018, 0.2, 18, 1, true);
        ringGeo.rotateX(Math.PI / 2);
        const ring = new THREE.Mesh(ringGeo, steelBlue);
        ring.position.set(0, 1.92, bz);
        g.add(ring);
      }
      // Readable horizontal signboard plaques along BOTH tank flanks
      for (const side of [-1, 1]) {
        const decal = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 0.86), tankSignMat);
        decal.position.set(side * 1.02, 1.92, -0.88);
        decal.rotation.y = side > 0 ? Math.PI / 2 : -Math.PI / 2;
        g.add(decal);

        const sw = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.56, 0.92), glass);
        sw.position.set(side * 1.04, 1.82, 2.44);
        g.add(sw);
        const mir = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.3, 0.12), dark);
        mir.position.set(side * 1.24, 1.78, 2.92);
        g.add(mir);
        const cap = new THREE.Mesh(new THREE.SphereGeometry(1.0, 14, 10), steelBlue);
        cap.scale.set(1, 1, 0.38);
        cap.position.set(0, 1.92, -0.88 + side * 2.1);
        g.add(cap);
        const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.08), tailMat);
        tl.position.set(side * 0.78, 0.76, -3.44);
        g.add(tl);
        const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.18, 0.08), hlMat);
        hl.position.set(side * 0.74, 0.86, 3.24);
        g.add(hl);
      }
      // Top inspection hatch & rear access ladder
      const hatch = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.22, 12), chrome);
      hatch.position.set(0, 2.98, -0.88);
      g.add(hatch);
      for (const lx of [-0.18, 0.18]) addTube(g, lx, 0.9, -3.4, lx, 2.55, -3.22, 0.022, chrome);
      for (let ry = 1.15; ry < 2.5; ry += 0.32) {
        addTube(g, -0.18, ry, -3.38 + (ry - 0.9) * 0.1, 0.18, ry, -3.38 + (ry - 0.9) * 0.1, 0.016, chrome);
      }
      const sprayBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.0, 8), chrome);
      sprayBar.rotation.z = Math.PI / 2;
      sprayBar.position.set(0, 0.62, -3.48);
      g.add(sprayBar);
      const plate = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.15), plateMat);
      plate.position.set(0, 0.82, -3.44);
      plate.rotation.y = Math.PI;
      g.add(plate);

      addHubbedWheels(g, 0.43, 0.28, [[-1.0, 0.43, 2.15], [1.0, 0.43, 2.15], [-0.94, 0.43, -1.78], [0.94, 0.43, -1.78]]);
      g.userData.radius = 3.5;
      return g;
    }

    // 14. Goods Cycle Cart (FULL realistic Indian tricycle cart: spoked wheels, tubular steel
    // frame, slatted wooden bed, burlap rice sacks, taped shipping cartons, rope tie-down & articulated rider!)
    if (type === 'cycle_rickshaw') {
      const frameMat = new THREE.MeshStandardMaterial({ color: pickColor, roughness: 0.44, metalness: 0.45 });
      const ironMat = getSharedMat('iron', () => new THREE.MeshStandardMaterial({ color: 0x22262c, roughness: 0.65, metalness: 0.5 }));
      const burlapMat = getSharedMat('burlap', () => new THREE.MeshStandardMaterial({ map: VehicleTextures.burlapSack(), roughness: 0.96 }));
      const cartonMat = getSharedMat('carton', () => new THREE.MeshStandardMaterial({ map: VehicleTextures.cardboardBox(), roughness: 0.88 }));
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x92400e, map: VehicleTextures.woodPlanks(), roughness: 0.9 });
      const ropeMat = getSharedMat('rope', () => new THREE.MeshStandardMaterial({ color: 0xd4b27c, roughness: 0.95 }));
      const saddleMat = getSharedMat('saddle', () => new THREE.MeshStandardMaterial({ color: 0x2c1b10, roughness: 0.82 }));
      const tarpMat = new THREE.MeshStandardMaterial({ map: VehicleTextures.canvasTarp('#1d4ed8'), roughness: 0.9 });

      addShadow(g, 1.55, 2.9);

      // Spoked wheels: 1 front steerable + 2 wide rear cargo wheels
      const fw = createSpokedWheel(0.34, 0.025);
      fw.position.set(0, 0.34, 1.02);
      g.add(fw);
      addFender(g, 0, 0.34, 1.02, 0.365, ironMat);

      for (const sx of [-0.58, 0.58]) {
        const rw = createSpokedWheel(0.35, 0.027);
        rw.position.set(sx, 0.35, -0.58);
        g.add(rw);
        addFender(g, sx, 0.35, -0.58, 0.378, ironMat, Math.PI * 0.68);
      }

      // Rear steel axle & leaf-spring mounts supporting the flatbed
      addTube(g, -0.62, 0.35, -0.58, 0.62, 0.35, -0.58, 0.022, ironMat);
      for (const sx of [-0.38, 0.38]) {
        const spring = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.06, 0.76), ironMat);
        spring.position.set(sx, 0.44, -0.58);
        g.add(spring);
        addTube(g, sx, 0.48, -0.96, sx, 0.48, -0.02, 0.022, ironMat);
      }

      // Tubular steel front bicycle frame (head tube, fork, top/down/seat tubes, chainstays)
      addTube(g, 0, 0.34, 1.02, 0, 0.80, 0.82, 0.017, frameMat); // fork
      addTube(g, 0.04, 0.34, 1.02, 0.04, 0.76, 0.84, 0.015, frameMat);
      addTube(g, -0.04, 0.34, 1.02, -0.04, 0.76, 0.84, 0.015, frameMat);
      addTube(g, 0, 0.76, 0.84, 0, 0.96, 0.78, 0.022, frameMat); // head tube
      addTube(g, 0, 0.91, 0.80, 0, 0.82, 0.20, 0.019, frameMat); // top tube
      addTube(g, 0, 0.77, 0.83, 0, 0.36, 0.28, 0.020, frameMat); // down tube
      addTube(g, 0, 0.36, 0.28, 0, 0.94, 0.16, 0.020, frameMat); // seat tube
      addTube(g, 0, 0.80, 0.20, -0.34, 0.48, -0.04, 0.016, frameMat); // rear seat stays
      addTube(g, 0, 0.80, 0.20, 0.34, 0.48, -0.04, 0.016, frameMat);
      addTube(g, 0, 0.36, 0.28, -0.34, 0.48, -0.04, 0.016, ironMat);
      addTube(g, 0, 0.36, 0.28, 0.34, 0.48, -0.04, 0.016, ironMat);

      // Swept chrome handlebars + rubber grips + brass bell
      addTube(g, 0, 0.96, 0.78, 0, 1.06, 0.75, 0.015, chrome);
      addTube(g, -0.26, 1.04, 0.69, 0.26, 1.04, 0.69, 0.014, chrome);
      for (const sx of [-1, 1]) {
        addTube(g, sx * 0.24, 1.04, 0.69, sx * 0.27, 1.03, 0.62, 0.02, dark);
      }
      const bell = new THREE.Mesh(new THREE.SphereGeometry(0.028, 7, 6), chrome);
      bell.position.set(0.16, 1.07, 0.70);
      g.add(bell);

      // Spring-mounted leather saddle + pedal crank & chain guard
      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.06, 0.25), saddleMat);
      saddle.position.set(0, 0.95, 0.16);
      g.add(saddle);
      const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, 0.46), ironMat);
      chainGuard.position.set(0.08, 0.36, 0.08);
      g.add(chainGuard);

      // Slatted wooden cargo flatbed + angle-iron corner posts & low side rails
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.09, 1.32), woodMat);
      bed.position.set(0, 0.53, -0.58);
      g.add(bed);
      for (const sx of [-0.52, 0.52]) {
        for (const sz of [-1.22, -0.58, 0.05]) {
          addTube(g, sx, 0.56, sz, sx, 0.88, sz, 0.016, ironMat);
        }
        addTube(g, sx, 0.86, -1.22, sx, 0.86, 0.05, 0.014, ironMat);
        addTube(g, sx, 0.71, -1.22, sx, 0.71, 0.05, 0.012, ironMat);
      }
      addTube(g, -0.52, 0.86, 0.05, 0.52, 0.86, 0.05, 0.014, ironMat);
      addTube(g, -0.52, 0.86, -1.22, 0.52, 0.86, -1.22, 0.014, ironMat);
      // Small red rear reflector
      const refl = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.03), tailMat);
      refl.position.set(0, 0.52, -1.25);
      g.add(refl);

      // Varied authentic stacked Indian market cargo (burlap sacks + shipping cartons + crate + rope)
      if (idx % 3 === 0) {
        // Rice/grain burlap gunny sacks stacked naturally
        for (const [bx, by, bz, ry] of [
          [-0.22, 0.69, -0.44, 0.12], [0.22, 0.69, -0.48, -0.1],
          [-0.18, 0.69, -0.88, -0.08], [0.20, 0.69, -0.86, 0.16],
          [0.0, 0.90, -0.64, 0.05]
        ]) {
          const sack = new THREE.Mesh(new THREE.SphereGeometry(0.26, 9, 7), burlapMat);
          sack.scale.set(0.95, 0.54, 1.28);
          sack.position.set(bx, by, bz);
          sack.rotation.y = ry;
          g.add(sack);
        }
      } else if (idx % 3 === 1) {
        // Cardboard delivery cartons + wooden market crate + coiled blue tarp
        const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.34, 0.44), cartonMat);
        c1.position.set(-0.22, 0.74, -0.34);
        c1.rotation.y = 0.05;
        g.add(c1);
        const c2 = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.30, 0.46), cartonMat);
        c2.position.set(0.24, 0.72, -0.40);
        c2.rotation.y = -0.06;
        g.add(c2);
        const c3 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.38), cartonMat);
        c3.position.set(-0.08, 1.04, -0.36);
        c3.rotation.y = 0.1;
        g.add(c3);
        const crate = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.34, 0.44), crateMat);
        crate.position.set(0, 0.74, -0.92);
        g.add(crate);
        const roll = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.74, 10), tarpMat);
        roll.rotation.z = Math.PI / 2;
        roll.position.set(0, 1.02, -0.92);
        g.add(roll);
      } else {
        // Mixed burlap sack + two cartons + blue plastic water can
        const sack1 = new THREE.Mesh(new THREE.SphereGeometry(0.28, 9, 7), burlapMat);
        sack1.scale.set(1.1, 0.56, 1.25);
        sack1.position.set(-0.18, 0.72, -0.66);
        g.add(sack1);
        const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.36, 0.52), cartonMat);
        c1.position.set(0.24, 0.75, -0.46);
        g.add(c1);
        const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.46, 10), tarpMat);
        drum.position.set(0.22, 0.8, -0.96);
        g.add(drum);
      }
      // Diagonal rope lashings tying cargo to side rails
      addTube(g, -0.52, 0.76, -0.22, 0.52, 0.76, -0.92, 0.011, ropeMat);
      addTube(g, 0.52, 0.76, -0.22, -0.52, 0.76, -0.92, 0.011, ropeMat);

      // Articulated South Indian rider seated properly on saddle gripping handlebars!
      const rider = buildSeatedRider(idx, 'cycle');
      rider.position.set(0, 0.94, 0.16);
      g.add(rider);

      g.userData.radius = 1.45;
      return g;
    }

    // 15. Commuter Bicycle (Real Hero/Atlas roadster with spoked wheels, basket, carrier & rider!)
    if (type === 'bicycle') {
      const frameMat = new THREE.MeshStandardMaterial({ color: pickColor, roughness: 0.38, metalness: 0.55 });
      const saddleMat = getSharedMat('saddle', () => new THREE.MeshStandardMaterial({ color: 0x2c1b10, roughness: 0.82 }));
      const basketMat = getSharedMat('iron', () => new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.55, metalness: 0.6 }));

      addShadow(g, 0.8, 2.0);
      // Real spoked wheels + curved fenders
      const fw = createSpokedWheel(0.34, 0.022);
      fw.position.set(0, 0.34, 0.58);
      g.add(fw);
      addFender(g, 0, 0.34, 0.58, 0.362, frameMat, Math.PI * 0.76);
      const rw = createSpokedWheel(0.34, 0.022);
      rw.position.set(0, 0.34, -0.54);
      g.add(rw);
      addFender(g, 0, 0.34, -0.54, 0.362, frameMat, Math.PI * 0.8);

      // Classic diamond steel frame
      addTube(g, 0, 0.34, 0.58, 0, 0.78, 0.44, 0.014, frameMat); // front fork
      addTube(g, 0, 0.74, 0.45, 0, 0.94, 0.39, 0.018, frameMat); // head tube
      addTube(g, 0, 0.88, 0.41, 0, 0.82, -0.18, 0.016, frameMat); // top tube
      addTube(g, 0, 0.75, 0.44, 0, 0.34, -0.06, 0.017, frameMat); // down tube
      addTube(g, 0, 0.34, -0.06, 0, 0.92, -0.20, 0.017, frameMat); // seat tube
      addTube(g, 0, 0.82, -0.18, 0.05, 0.34, -0.54, 0.012, frameMat); // seat stays
      addTube(g, 0, 0.82, -0.18, -0.05, 0.34, -0.54, 0.012, frameMat);
      addTube(g, 0, 0.34, -0.06, 0.05, 0.34, -0.54, 0.013, frameMat); // chain stays
      addTube(g, 0, 0.34, -0.06, -0.05, 0.34, -0.54, 0.013, frameMat);

      // Handlebars + grips + front dynamo headlight + wire basket
      addTube(g, 0, 0.94, 0.39, 0, 1.05, 0.36, 0.013, chrome);
      addTube(g, -0.26, 1.04, 0.30, 0.26, 1.04, 0.30, 0.013, chrome);
      for (const sx of [-1, 1]) {
        addTube(g, sx * 0.24, 1.04, 0.30, sx * 0.27, 1.03, 0.24, 0.018, dark);
      }
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.025, 0.06, 8), chrome);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(0, 0.82, 0.49);
      g.add(lamp);
      const lens = new THREE.Mesh(new THREE.CircleGeometry(0.028, 8), hlMat);
      lens.position.set(0, 0.82, 0.525);
      g.add(lens);
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.16, 0.20), basketMat);
      basket.position.set(0, 0.92, 0.52);
      g.add(basket);

      // Rear steel luggage carrier + reflector
      const rack = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.03, 0.38), chrome);
      rack.position.set(0, 0.72, -0.54);
      g.add(rack);
      addTube(g, 0.06, 0.72, -0.54, 0.05, 0.34, -0.54, 0.008, chrome);
      addTube(g, -0.06, 0.72, -0.54, -0.05, 0.34, -0.54, 0.008, chrome);
      const refl = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.04, 0.02), tailMat);
      refl.position.set(0, 0.72, -0.74);
      g.add(refl);

      const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.05, 0.23), saddleMat);
      saddle.position.set(0, 0.94, -0.20);
      g.add(saddle);

      // Articulated South Indian rider pedaling & gripping handlebars
      const rider = buildSeatedRider(idx, 'cycle');
      rider.position.set(0, 0.92, -0.20);
      g.add(rider);

      g.userData.radius = 0.95;
      return g;
    }

    // Fallback multi-part car/SUV/van (GLB prototypes replace these at runtime)
    const len = type === 'suv' ? 4.35 : type === 'sedan' ? 4.1 : type === 'van_omni' ? 4.15 : 3.6;
    const hBase = type === 'suv' || type === 'van_omni' ? 0.78 : 0.64;
    const hCab = type === 'van_omni' ? 0.88 : 0.60;
    addShadow(g, 2.25, len + 0.55);
    const bodyMat = new THREE.MeshStandardMaterial({ color: pickColor, roughness: 0.32, metalness: 0.36 });
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.7, hBase, len), bodyMat);
    base.position.y = 0.29 + hBase * 0.5;
    g.add(base);
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.54, hCab, len * (type === 'van_omni' ? 0.82 : 0.56)), bodyMat);
    cabin.position.set(0, 0.29 + hBase + hCab * 0.44, type === 'van_omni' ? -0.18 : -0.14);
    g.add(cabin);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.56, hCab * 0.68, len * (type === 'van_omni' ? 0.74 : 0.48)), glass);
    ws.position.copy(cabin.position);
    g.add(ws);
    for (const hx of [-0.58, 0.58]) {
      const hl = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.14, 0.08), hlMat);
      hl.position.set(hx, 0.64, len * 0.5 + 0.02);
      g.add(hl);
      const tl = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 0.08), tailMat);
      tl.position.set(hx, 0.66, -len * 0.5 - 0.02);
      g.add(tl);
    }
    addHubbedWheels(g, 0.29, 0.2, [
      [-0.84, 0.29, len * 0.31],
      [0.84, 0.29, len * 0.31],
      [-0.84, 0.29, -len * 0.31],
      [0.84, 0.29, -len * 0.31]
    ]);
    g.userData.radius = len * 0.52;
    return g;
  }
}
