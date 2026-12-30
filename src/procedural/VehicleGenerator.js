/**
 * VehicleGenerator.js
 * Lightweight procedural Indian traffic vehicles with visible wheels & authentic proportions:
 *   - Indian auto-rickshaws (yellow/black)
 *   - TNSTC city buses (green/white)
 *   - Hatchback cars & sedans
 *   - Mini delivery trucks (Tata Ace style)
 *   - Motorcycles / scooters with helmeted rider
 */

import * as THREE from 'three';

const CAR_COLORS = [0xf8fafc, 0xcbd5e1, 0x991b1b, 0x1d4ed8, 0x334155, 0xd97706];

function addWheels(group, tireGeo, tireMat, positions) {
  for (const [wx, wy, wz] of positions) {
    const w = new THREE.Mesh(tireGeo, tireMat);
    w.position.set(wx, wy, wz);
    group.add(w);
  }
}

export class VehicleGenerator {
  static createVehicle(type, idx = 0) {
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.35 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff5cc });

    const busTire = new THREE.CylinderGeometry(0.46, 0.46, 0.26, 8);
    busTire.rotateZ(Math.PI / 2);
    const carTire = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 8);
    carTire.rotateZ(Math.PI / 2);
    const smallTire = new THREE.CylinderGeometry(0.22, 0.22, 0.14, 8);
    smallTire.rotateZ(Math.PI / 2);

    if (type === 'bus') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.4, 2.2, 8.8),
        new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0x15803d : 0x16a34a, roughness: 0.55 })
      );
      body.position.y = 1.55;
      g.add(body);
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(2.42, 0.65, 8.82),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
      );
      top.position.y = 2.45;
      g.add(top);
      const win = new THREE.Mesh(new THREE.BoxGeometry(2.44, 0.72, 7.4), glass);
      win.position.y = 2.1;
      g.add(win);
      const hl = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.22, 0.1), hlMat);
      hl.position.set(0, 0.9, 4.42);
      g.add(hl);
      addWheels(g, busTire, dark, [[-1.16, 0.46, 2.8], [1.16, 0.46, 2.8], [-1.16, 0.46, -2.8], [1.16, 0.46, -2.8]]);
      g.userData.radius = 4.6;
      return g;
    }

    if (type === 'delivery') {
      const cab = new THREE.Mesh(
        new THREE.BoxGeometry(1.56, 1.35, 1.45),
        new THREE.MeshStandardMaterial({ color: idx % 2 === 0 ? 0xf8fafc : 0xfacc15, roughness: 0.48 })
      );
      cab.position.set(0, 1.05, 1.15);
      g.add(cab);
      const ws = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.52, 0.1), glass);
      ws.position.set(0, 1.32, 1.84);
      g.add(ws);
      const bed = new THREE.Mesh(
        new THREE.BoxGeometry(1.62, 0.86, 2.35),
        new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.78 })
      );
      bed.position.set(0, 0.92, -0.78);
      g.add(bed);
      const cargo = new THREE.Mesh(
        new THREE.BoxGeometry(1.42, 0.95, 1.95),
        new THREE.MeshStandardMaterial({ color: 0x0f766e, roughness: 0.85 })
      );
      cargo.position.set(0, 1.65, -0.78);
      g.add(cargo);
      addWheels(g, carTire, dark, [[-0.78, 0.28, 1.1], [0.78, 0.28, 1.1], [-0.78, 0.28, -1.1], [0.78, 0.28, -1.1]]);
      g.userData.radius = 2.25;
      return g;
    }

    if (type === 'auto') {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(1.26, 0.68, 2.35),
        new THREE.MeshStandardMaterial({ color: 0xf4c414, roughness: 0.45 })
      );
      base.position.y = 0.58;
      g.add(base);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.72, 1.95), dark);
      roof.position.set(0, 1.28, -0.1);
      g.add(roof);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.10, 6, 6), hlMat);
      hl.position.set(0, 0.74, 1.18);
      g.add(hl);
      addWheels(g, smallTire, dark, [[0, 0.22, 0.95], [-0.58, 0.22, -0.82], [0.58, 0.22, -0.82]]);
      g.userData.radius = 1.6;
      return g;
    }

    if (type === 'scooter') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.50, 0.56, 1.55),
        new THREE.MeshStandardMaterial({ color: CAR_COLORS[idx % CAR_COLORS.length], roughness: 0.45 })
      );
      body.position.y = 0.52;
      g.add(body);
      const riderTorso = new THREE.Mesh(
        new THREE.BoxGeometry(0.40, 0.56, 0.26),
        new THREE.MeshStandardMaterial({ color: [0x2563eb, 0xdc2626, 0x059669, 0x7c3aed][idx % 4] })
      );
      riderTorso.position.set(0, 1.08, -0.05);
      g.add(riderTorso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.14, 6, 6), dark);
      head.position.set(0, 1.48, -0.05);
      g.add(head);
      addWheels(g, smallTire, dark, [[0, 0.22, 0.56], [0, 0.22, -0.56]]);
      g.userData.radius = 1.1;
      return g;
    }

    // Hatchback / sedan
    const color = CAR_COLORS[idx % CAR_COLORS.length];
    const len = type === 'sedan' ? 4.1 : 3.55;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 0.68, len),
      new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.32 })
    );
    base.position.y = 0.58;
    g.add(base);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.60, len * 0.55),
      new THREE.MeshStandardMaterial({ color, roughness: 0.36, metalness: 0.28 })
    );
    cabin.position.set(0, 1.18, -0.15);
    g.add(cabin);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.42, len * 0.46), glass);
    ws.position.set(0, 1.18, -0.15);
    g.add(ws);
    addWheels(g, carTire, dark, [
      [-0.84, 0.28, len * 0.32],
      [0.84, 0.28, len * 0.32],
      [-0.84, 0.28, -len * 0.32],
      [0.84, 0.28, -len * 0.32]
    ]);
    g.userData.radius = len * 0.52;
    return g;
  }
}
