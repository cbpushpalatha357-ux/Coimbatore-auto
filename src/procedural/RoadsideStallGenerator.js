/**
 * RoadsideStallGenerator.js
 * Builds 7 authentic multi-part Tamil Nadu roadside shop stalls placed cleanly on
 * paved commercial forecourts outside carriageways and buildings:
 *   - tea_kadai (தேநீர் கடை · Tea & Bajji)
 *   - flower_stall (மலர் கடை · Jasmine & Marigold Garlands)
 *   - fruit_cart (பழக் கடை · Fresh Fruits Pushcart)
 *   - coconut_cart (இளநீர் · Tender Coconut)
 *   - textile_rack (ஜவுளி · Sarees & Kurtis)
 *   - bakery_stall (பேக்கரி · Bakery & Snacks)
 *   - mobile_kiosk (மொபைல் · Recharge & Covers)
 *
 * Returns stallAnchors so PedestrianManager sends AI shoppers to actually stop,
 * turn toward the counter, browse, and chat naturally!
 */

import * as THREE from 'three';

export const STALL_SPECS = [
  { type: 'tea_kadai', ta: 'தேநீர் & பஜ்ஜி', en: 'TEA & BAJJI STALL', bg: '#7c2d12', fg: '#fde68a', awning: 0xb91c1c },
  { type: 'flower_stall', ta: 'மலர் கடை', en: 'FLOWERS & GARLANDS', bg: '#9d174d', fg: '#fef08a', awning: 0xd97706 },
  { type: 'fruit_cart', ta: 'பழக் கடை', en: 'FRESH FRUITS', bg: '#14532d', fg: '#fde047', awning: 0x15803d },
  { type: 'coconut_cart', ta: 'இளநீர் கடை', en: 'TENDER COCONUT', bg: '#065f46', fg: '#ecfdf5', awning: 0x0f766e },
  { type: 'textile_rack', ta: 'காட்டன் & பட்டு', en: 'SAREE & KURTI STALL', bg: '#581c87', fg: '#fde047', awning: 0x7e22ce },
  { type: 'bakery_stall', ta: 'பேக்கரி & டீ', en: 'BAKERY & PUFFS', bg: '#9a3412', fg: '#fef3c7', awning: 0x1e3a8a },
  { type: 'mobile_kiosk', ta: 'மொபைல் & ரீசார்ஜ்', en: 'MOBILE & COVERS', bg: '#1e3a8a', fg: '#e0f2fe', awning: 0x0284c7 }
];

function createContactShadowTex() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
  g.addColorStop(0, 'rgba(18,12,8,0.46)');
  g.addColorStop(1, 'rgba(18,12,8,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class RoadsideStallGenerator {
  constructor(materials, terrain, buildingLoader) {
    this.materials = materials;
    this.terrain = terrain;
    this.buildingLoader = buildingLoader;
    this.group = new THREE.Group();
    this.group.name = 'gandhipuram-roadside-stalls';
    this.stallAnchors = [];
    this.placed = [];

    this._woodMat = new THREE.MeshStandardMaterial({ color: 0x7c4a21, roughness: 0.88 });
    this._woodDarkMat = new THREE.MeshStandardMaterial({ color: 0x4b2e16, roughness: 0.9 });
    this._metalMat = new THREE.MeshStandardMaterial({ color: 0x52525b, roughness: 0.45, metalness: 0.65 });
    this._brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a12b, roughness: 0.3, metalness: 0.82 });
    this._glassMat = new THREE.MeshStandardMaterial({ color: 0xdbeafe, roughness: 0.14, metalness: 0.25, transparent: true, opacity: 0.55 });
    this._bulbMat = new THREE.MeshBasicMaterial({ color: 0xffe49e });
    this._shadowMat = new THREE.MeshBasicMaterial({
      map: createContactShadowTex(),
      transparent: true,
      depthWrite: false
    });
    this._signMats = STALL_SPECS.map((s) =>
      materials.createSignMaterial(s.ta, s.en, { bg: s.bg, fg: s.fg, width: 256, height: 72 })
    );
    this._awningMats = STALL_SPECS.map((s) =>
      new THREE.MeshStandardMaterial({ color: s.awning, roughness: 0.78, side: THREE.DoubleSide })
    );
  }

  _buildStallMesh(specIdx) {
    const spec = STALL_SPECS[specIdx];
    const g = new THREE.Group();

    // Soft grounded contact shadow
    const sh = new THREE.Mesh(new THREE.PlaneGeometry(3.8, 2.3), this._shadowMat);
    sh.rotation.x = -Math.PI / 2;
    sh.position.y = 0.02;
    g.add(sh);

    const isCart = spec.type === 'fruit_cart' || spec.type === 'coconut_cart';

    // Base counter / wooden cart body
    const baseW = isCart ? 2.15 : 2.6;
    const baseD = isCart ? 1.15 : 1.2;
    const counter = new THREE.Mesh(new THREE.BoxGeometry(baseW, 0.82, baseD), this._woodMat);
    counter.position.y = isCart ? 0.66 : 0.44;
    g.add(counter);

    const topLip = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.12, 0.08, baseD + 0.1), this._woodDarkMat);
    topLip.position.y = isCart ? 1.09 : 0.87;
    g.add(topLip);

    if (isCart) {
      const wheelGeo = new THREE.CylinderGeometry(0.32, 0.32, 0.08, 10);
      wheelGeo.rotateZ(Math.PI / 2);
      for (const [wx, wz] of [[-0.95, 0.56], [0.95, 0.56], [-0.95, -0.56], [0.95, -0.56]]) {
        const w = new THREE.Mesh(wheelGeo, this._metalMat);
        w.position.set(wx, 0.32, wz);
        g.add(w);
      }
    }

    // 4 steel corner posts + sloped awning canopy
    const postGeo = new THREE.CylinderGeometry(0.03, 0.035, 2.38, 6);
    for (const [px, pz] of [[-baseW * 0.48, -baseD * 0.44], [baseW * 0.48, -baseD * 0.44], [-baseW * 0.48, baseD * 0.44], [baseW * 0.48, baseD * 0.44]]) {
      const p = new THREE.Mesh(postGeo, this._metalMat);
      p.position.set(px, 1.19, pz);
      g.add(p);
    }

    const awning = new THREE.Mesh(new THREE.BoxGeometry(baseW + 0.42, 0.09, baseD + 0.88), this._awningMats[specIdx]);
    awning.position.set(0, 2.38, 0.22);
    awning.rotation.x = 0.22;
    g.add(awning);

    // Warm hanging tube / bulb underneath
    const bulb = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.56, 0.05, 0.07), this._bulbMat);
    bulb.position.set(0, 2.2, 0.28);
    g.add(bulb);

    // Bilingual fascia signboard
    const board = new THREE.Mesh(new THREE.BoxGeometry(baseW * 0.92, 0.52, 0.07), this._signMats[specIdx]);
    board.position.set(0, 2.7, 0.16);
    g.add(board);

    // Type-specific authentic counter merchandise
    const topY = isCart ? 1.13 : 0.91;
    if (spec.type === 'tea_kadai') {
      const boiler = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 0.52, 10), this._brassMat);
      boiler.position.set(-0.55, topY + 0.26, 0.05);
      g.add(boiler);
      const caseBox = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.44, 0.46), this._glassMat);
      caseBox.position.set(0.35, topY + 0.22, 0.14);
      g.add(caseBox);
      const tray = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.36), new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.7 }));
      tray.position.set(0.35, topY + 0.08, 0.14);
      g.add(tray);
      // Customer bench in front
      const bench = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.1, 0.34), this._woodDarkMat);
      bench.position.set(0, 0.42, 0.98);
      g.add(bench);
    } else if (spec.type === 'flower_stall') {
      const fColors = [0xf97316, 0xfacc15, 0xf8fafc, 0xec4899, 0xdc2626];
      for (let i = 0; i < 6; i++) {
        const garland = new THREE.Mesh(
          new THREE.CylinderGeometry(0.065, 0.055, 0.85, 6),
          new THREE.MeshStandardMaterial({ color: fColors[i % fColors.length], roughness: 0.85 })
        );
        garland.position.set(-0.88 + i * 0.35, 1.82, 0.56);
        g.add(garland);
      }
      for (let i = 0; i < 4; i++) {
        const basket = new THREE.Mesh(
          new THREE.CylinderGeometry(0.22, 0.16, 0.22, 8),
          new THREE.MeshStandardMaterial({ color: fColors[(i + 1) % fColors.length], roughness: 0.8 })
        );
        basket.position.set(-0.78 + i * 0.52, topY + 0.11, 0.1);
        g.add(basket);
      }
    } else if (spec.type === 'fruit_cart') {
      const crates = [
        { c: 0xf97316, x: -0.62 },
        { c: 0xeab308, x: 0.0 },
        { c: 0xdc2626, x: 0.62 }
      ];
      for (const cr of crates) {
        const pile = new THREE.Mesh(
          new THREE.BoxGeometry(0.56, 0.28, 0.72),
          new THREE.MeshStandardMaterial({ color: cr.c, roughness: 0.68 })
        );
        pile.position.set(cr.x, topY + 0.14, 0.0);
        g.add(pile);
      }
    } else if (spec.type === 'coconut_cart') {
      const cocoMat = new THREE.MeshStandardMaterial({ color: 0x4d7c0f, roughness: 0.72 });
      const cocoGeo = new THREE.SphereGeometry(0.14, 7, 7);
      for (let r = 0; r < 2; r++) {
        for (let c = 0; c < 5 - r; c++) {
          const coco = new THREE.Mesh(cocoGeo, cocoMat);
          coco.position.set(-0.62 + r * 0.15 + c * 0.28, topY + 0.14 + r * 0.22, (c % 2) * 0.18 - 0.06);
          g.add(coco);
        }
      }
    } else if (spec.type === 'textile_rack') {
      const sColors = [0xb91c1c, 0x0f766e, 0xfacc15, 0x1d4ed8, 0xbe185d];
      for (let i = 0; i < 5; i++) {
        const drape = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 1.15, 0.08),
          new THREE.MeshStandardMaterial({ color: sColors[i], roughness: 0.72 })
        );
        drape.position.set(-0.84 + i * 0.42, 1.66, 0.56);
        g.add(drape);
      }
      const stack = new THREE.Mesh(
        new THREE.BoxGeometry(1.1, 0.36, 0.6),
        new THREE.MeshStandardMaterial({ color: 0x7e22ce, roughness: 0.8 })
      );
      stack.position.set(0, topY + 0.18, 0);
      g.add(stack);
    } else if (spec.type === 'bakery_stall') {
      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.62, 0.68), this._glassMat);
      cabinet.position.set(0, topY + 0.31, 0.12);
      g.add(cabinet);
      for (let t = 0; t < 2; t++) {
        const shelf = new THREE.Mesh(
          new THREE.BoxGeometry(1.9, 0.09, 0.52),
          new THREE.MeshStandardMaterial({ color: t === 0 ? 0xd97706 : 0x92400e, roughness: 0.75 })
        );
        shelf.position.set(0, topY + 0.16 + t * 0.28, 0.12);
        g.add(shelf);
      }
    } else {
      // mobile_kiosk
      const panel = new THREE.Mesh(
        new THREE.BoxGeometry(2.2, 1.05, 0.12),
        new THREE.MeshStandardMaterial({ color: 0x1e40af, roughness: 0.5 })
      );
      panel.position.set(0, 1.52, -0.46);
      g.add(panel);
      for (let i = 0; i < 4; i++) {
        const card = new THREE.Mesh(
          new THREE.BoxGeometry(0.32, 0.46, 0.05),
          new THREE.MeshStandardMaterial({ color: [0xfacc15, 0x22c55e, 0x38bdf8, 0xf43f5e][i], roughness: 0.5 })
        );
        card.position.set(-0.7 + i * 0.46, 1.55, -0.37);
        g.add(card);
      }
    }

    return g;
  }

  populate(roads, maxStalls = 42) {
    this.stallAnchors = [];
    this.placed = [];
    let count = 0;

    // Prioritize Cross Cut Road & busy commercial corridors
    const sortedRoads = [...roads]
      .filter((r) => !r.bridge && r.layer <= 0 && r.priority >= 6 && r.points.length >= 2)
      .sort((a, b) => {
        const accA = /cross\s*cut/i.test(a.name) ? 10 : a.priority;
        const accB = /cross\s*cut/i.test(b.name) ? 10 : b.priority;
        return accB - accA;
      });

    for (const r of sortedRoads) {
      if (count >= maxStalls) break;
      const isCrossCut = /cross\s*cut/i.test(r.name);
      const spacing = isCrossCut ? 22 : 42;
      let acc = 0;

      for (let i = 1; i < r.points.length; i++) {
        const a = r.points[i - 1];
        const b = r.points[i];
        const segLen = Math.hypot(b[0] - a[0], b[1] - a[1]);
        if (segLen < 4) continue;
        acc += segLen;
        if (acc < spacing) continue;
        acc = 0;

        const dx = (b[0] - a[0]) / segLen;
        const dz = (b[1] - a[1]) / segLen;
        const nx = -dz;
        const nz = dx;
        const side = count % 2 === 0 ? 1 : -1;
        // Sit on paved commercial forecourt outside curb + sidewalk!
        const offset = r.widthM * 0.5 + 3.45;
        const sx = (a[0] + b[0]) * 0.5 + nx * side * offset;
        const sz = (a[1] + b[1]) * 0.5 + nz * side * offset;

        if (this.buildingLoader.resolveCircle(sx, sz, 1.4).hit) continue;
        // Ensure no overlap with another stall
        if (this.stallAnchors.some((st) => Math.hypot(st.x - sx, st.z - sz) < 7.5)) continue;

        const specIdx = count % STALL_SPECS.length;
        const stallMesh = this._buildStallMesh(specIdx);
        const sy = this.terrain.sampleHeight(sx, sz) + 0.09;
        // Face outward toward the road so pedestrians stand on the sidewalk side facing it
        const outX = -nx * side;
        const outZ = -nz * side;
        const yaw = Math.atan2(outX, outZ);

        stallMesh.position.set(sx, sy, sz);
        stallMesh.rotation.y = yaw;
        this.group.add(stallMesh);
        this.placed.push({ mesh: stallMesh, x: sx, z: sz });

        // Compute 3 natural customer browse spots directly in front of the stall counter
        const shopperSlots = [-0.75, 0.0, 0.78].map((lat) => {
          const px = sx + outX * 1.45 + dx * lat;
          const pz = sz + outZ * 1.45 + dz * lat;
          return {
            x: px,
            z: pz,
            lookYaw: Math.atan2(-outX, -outZ) // face INTO the stall!
          };
        });

        this.stallAnchors.push({
          type: STALL_SPECS[specIdx].type,
          x: sx,
          z: sz,
          yaw,
          shopperSlots
        });
        count++;
        if (count >= maxStalls) break;
      }
    }

    return this.stallAnchors;
  }

  setNightMode(intensity) {
    const t = Math.max(0, Math.min(1, intensity));
    this._bulbMat.color.set(new THREE.Color(0xffe49e).lerp(new THREE.Color(0xffffff), t * 0.5));
    for (const sm of this._signMats) {
      sm.emissiveIntensity = 0.22 + t * 1.05;
    }
  }

  updateVisibility(playerX, playerZ, maxDist = 260) {
    const d2Max = maxDist * maxDist;
    for (let i = 0; i < this.placed.length; i++) {
      const p = this.placed[i];
      const dx = p.x - playerX;
      const dz = p.z - playerZ;
      p.mesh.visible = dx * dx + dz * dz < d2Max;
    }
  }
}
