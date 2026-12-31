/**
 * ShopGenerator.js
 * Generates authentic Tamil Nadu commercial storefronts along Cross Cut Road & corridors:
 *   - Bilingual Tamil + English fascia signboards
 *   - Projecting perpendicular blade signs (like reference CQkVQ0Zj & x24mGeUc!)
 *   - Sloped awnings with warm under-canopy tube light strips
 */

import * as THREE from 'three';
import { GENERIC_SHOP_SIGNS } from './MaterialGenerator.js';

export class ShopGenerator {
  constructor(materials, terrain) {
    this.materials = materials;
    this.terrain = terrain;
    this.signMats = GENERIC_SHOP_SIGNS.map((s) =>
      materials.createSignMaterial(s.ta, s.en, { bg: s.bg, fg: s.fg, sub: s.sub, width: 384, height: 112 })
    );
    this.customSignMats = new Map();
    this.maxCustomSigns = 24;
    this.awningMats = [
      new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.72, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ color: 0x7f1d1d, roughness: 0.72, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ color: 0x065f46, roughness: 0.72, side: THREE.DoubleSide }),
      new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72, side: THREE.DoubleSide })
    ];
    this.lightStripMat = new THREE.MeshBasicMaterial({ color: 0xffe29e });
  }

  _getSignMatForName(name, taName, seedIdx) {
    if (name && name.length >= 3 && name.length <= 36) {
      if (this.customSignMats.has(name)) {
        return this.customSignMats.get(name);
      }
      if (this.customSignMats.size < this.maxCustomSigns) {
        const tmpl = GENERIC_SHOP_SIGNS[seedIdx % GENERIC_SHOP_SIGNS.length];
        const mat = this.materials.createSignMaterial(taName || '', name.toUpperCase(), {
          bg: tmpl.bg,
          fg: tmpl.fg,
          width: 384,
          height: 108
        });
        this.customSignMats.set(name, mat);
        return mat;
      }
    }
    return this.signMats[seedIdx % this.signMats.length];
  }

  setNightMode(intensity) {
    const t = Math.max(0, Math.min(1, intensity));
    const col = new THREE.Color(0xffe29e).lerp(new THREE.Color(0xffffff), t * 0.45);
    this.lightStripMat.color.copy(col);
    const signGlow = 0.22 + t * 0.85;
    for (const m of this.signMats) {
      m.emissiveIntensity = signGlow;
    }
    for (const m of this.customSignMats.values()) {
      m.emissiveIntensity = signGlow;
    }
  }

  attachStorefront(targetGroup, building, seedIdx, mappedShop = null) {
    const outer = building.outer;
    if (!outer || outer.length < 3) return;

    let bestLen = 0;
    let bestA = null;
    let bestB = null;
    for (let i = 0; i < outer.length; i++) {
      const a = outer[i];
      const b = outer[(i + 1) % outer.length];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len > bestLen) {
        bestLen = len;
        bestA = a;
        bestB = b;
      }
    }
    if (!bestA || bestLen < 5.2) return;

    const midX = (bestA[0] + bestB[0]) * 0.5;
    const midZ = (bestA[1] + bestB[1]) * 0.5;
    const dx = bestB[0] - bestA[0];
    const dz = bestB[1] - bestA[1];
    const len = Math.hypot(dx, dz) || 1;
    let nx = -dz / len;
    let nz = dx / len;
    if (nx * (midX - building.centroid[0]) + nz * (midZ - building.centroid[1]) < 0) {
      nx = -nx;
      nz = -nz;
    }

    const baseY = this.terrain.sampleHeight(midX, midZ);
    const signW = Math.min(bestLen * 0.72, 9.2);
    const signH = 1.65;
    const yaw = Math.atan2(nx, nz);

    const signMat = this._getSignMatForName(
      mappedShop?.name || building.name,
      mappedShop?.nameTa || building.nameTa,
      seedIdx
    );

    // Main fascia signboard (double-sided box geometry with slightly thicker backing)
    const board = new THREE.Mesh(new THREE.BoxGeometry(signW, signH, 0.16), signMat);
    board.position.set(midX + nx * 0.26, baseY + 3.9, midZ + nz * 0.26);
    board.rotation.y = yaw;
    targetGroup.add(board);

    // Secondary smaller upper-floor commercial signboard on taller buildings for Gandhipuram variety!
    if ((building.heightM || 6) >= 8.5 && seedIdx % 2 === 0 && bestLen >= 7.5) {
      const upperMat = this.signMats[(seedIdx + 5) % this.signMats.length];
      const upperBoard = new THREE.Mesh(new THREE.BoxGeometry(signW * 0.62, 1.15, 0.12), upperMat);
      upperBoard.position.set(midX + nx * 0.24, baseY + 7.1, midZ + nz * 0.24);
      upperBoard.rotation.y = yaw;
      targetGroup.add(upperBoard);
    }

    // Sloped shop canopy/awning beneath the signboard + warm tube light strip
    if (bestLen >= 6.8) {
      const canopy = new THREE.Mesh(
        new THREE.BoxGeometry(signW * 1.04, 0.12, 1.3),
        this.awningMats[seedIdx % this.awningMats.length]
      );
      canopy.position.set(midX + nx * 0.62, baseY + 2.95, midZ + nz * 0.62);
      canopy.rotation.order = 'YXZ';
      canopy.rotation.y = yaw;
      canopy.rotation.x = 0.22;
      targetGroup.add(canopy);

      const tube = new THREE.Mesh(new THREE.BoxGeometry(signW * 0.62, 0.06, 0.08), this.lightStripMat);
      tube.position.set(midX + nx * 0.45, baseY + 2.86, midZ + nz * 0.45);
      tube.rotation.y = yaw;
      targetGroup.add(tube);
    }

    // Projecting vertical blade sign perpendicular to facade (iconic Cross Cut Rd look!)
    if (seedIdx % 3 === 0) {
      const blade = new THREE.Mesh(new THREE.BoxGeometry(0.12, 2.2, 1.05), signMat);
      blade.position.set(
        midX + nx * 0.72 + (dx / len) * (signW * 0.36),
        baseY + 5.2,
        midZ + nz * 0.72 + (dz / len) * (signW * 0.36)
      );
      blade.rotation.y = yaw;
      targetGroup.add(blade);
    }
  }
}
