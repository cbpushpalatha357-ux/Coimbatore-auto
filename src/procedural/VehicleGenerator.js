/**
 * VehicleGenerator.js
 * Procedural Indian traffic vehicles (forward = local +Z for traffic alignment):
 *   - Indian auto-rickshaws (yellow/black)
 *   - TNSTC city buses (green/white)
 *   - Hatchback cars & sedans
 *   - Motorcycles / scooters with rider silhouette
 */

import * as THREE from 'three';

const CAR_COLORS = [0xf8fafc, 0xcbd5e1, 0x991b1b, 0x1d4ed8, 0x334155, 0xd97706];

export class VehicleGenerator {
  static createVehicle(type, idx = 0) {
    const g = new THREE.Group();
    const dark = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const glass = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.4 });
    const hlMat = new THREE.MeshBasicMaterial({ color: 0xfff5cc });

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
      g.userData.radius = 4.6;
      return g;
    }

    if (type === 'auto') {
      const base = new THREE.Mesh(
        new THREE.BoxGeometry(1.26, 0.72, 2.4),
        new THREE.MeshStandardMaterial({ color: 0xf4c414, roughness: 0.45 })
      );
      base.position.y = 0.62;
      g.add(base);
      const roof = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.72, 2.0), dark);
      roof.position.set(0, 1.34, -0.1);
      g.add(roof);
      const hl = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 8), hlMat);
      hl.position.set(0, 0.78, 1.22);
      g.add(hl);
      g.userData.radius = 1.6;
      return g;
    }

    if (type === 'scooter') {
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.55, 0.62, 1.65),
        new THREE.MeshStandardMaterial({ color: CAR_COLORS[idx % CAR_COLORS.length], roughness: 0.45 })
      );
      body.position.y = 0.56;
      g.add(body);
      const riderTorso = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.58, 0.28),
        new THREE.MeshStandardMaterial({ color: [0x2563eb, 0xdc2626, 0x059669, 0x7c3aed][idx % 4] })
      );
      riderTorso.position.set(0, 1.15, -0.05);
      g.add(riderTorso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 8, 8), dark); // helmet!
      head.position.set(0, 1.56, -0.05);
      g.add(head);
      g.userData.radius = 1.1;
      return g;
    }

    // Hatchback / sedan
    const color = CAR_COLORS[idx % CAR_COLORS.length];
    const len = type === 'sedan' ? 4.1 : 3.55;
    const base = new THREE.Mesh(
      new THREE.BoxGeometry(1.68, 0.72, len),
      new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.35 })
    );
    base.position.y = 0.62;
    g.add(base);
    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(1.52, 0.62, len * 0.55),
      new THREE.MeshStandardMaterial({ color, roughness: 0.35, metalness: 0.3 })
    );
    cabin.position.set(0, 1.24, -0.15);
    g.add(cabin);
    const ws = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.44, len * 0.46), glass);
    ws.position.set(0, 1.24, -0.15);
    g.add(ws);
    const wheelGeo = new THREE.CylinderGeometry(0.28, 0.28, 0.18, 10);
    wheelGeo.rotateZ(Math.PI / 2);
    for (const [wx, wz] of [[-0.84, len * 0.32], [0.84, len * 0.32], [-0.84, -len * 0.32], [0.84, -len * 0.32]]) {
      const w = new THREE.Mesh(wheelGeo, dark);
      w.position.set(wx, 0.28, wz);
      g.add(w);
    }
    g.userData.radius = len * 0.52;
    return g;
  }
}
