/**
 * CharacterGenerator.js
 * Articulated South Indian pedestrian builder & GLB variant customizer:
 *   - Sculpted multi-part procedural silhouettes (tapered torso, draped saree/veshti,
 *     rounded head, hair cap/bun, swinging arms & legs) — zero boxy dummy cubes!
 *   - Per-slot GLB recoloring (skin, hair, shirt/saree/trouser tinting) & accessory
 *     attachments (bags, backpacks, umbrellas, jasmine hair flowers, shoulder towels).
 */

import * as THREE from 'three';

const _tmpColor = new THREE.Color();

export class CharacterGenerator {
  /** Builds reusable sculpted geometries for the batched articulated crowd (7 parts). */
  static createInstancedCrowdGeometries() {
    // Tapered upper torso (shoulders broader than waist)
    const torsoGeo = new THREE.CylinderGeometry(0.18, 0.145, 0.50, 7);
    torsoGeo.scale(1.12, 1, 0.66);

    // Individual swinging leg (rounded capsule-like cylinder)
    const legGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.72, 6);
    legGeo.translate(0, -0.36, 0);

    // Lower garment drape for saree/veshti wearers (slightly tapered skirt/wrap)
    const drapeGeo = new THREE.CylinderGeometry(0.155, 0.225, 0.72, 8);
    drapeGeo.scale(1.06, 1, 0.80);
    drapeGeo.translate(0, -0.36, 0);

    // Individual swinging arm
    const armGeo = new THREE.CylinderGeometry(0.048, 0.042, 0.50, 6);
    armGeo.translate(0, -0.25, 0);

    // Sculpted rounded head
    const headGeo = new THREE.SphereGeometry(0.118, 8, 7);
    headGeo.scale(0.95, 1.06, 1.0);

    // Hair cap + rear volume
    const hairGeo = new THREE.SphereGeometry(0.124, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.58);

    // Soft contact shadow disc
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
    g.addColorStop(0, 'rgba(16,12,8,0.44)');
    g.addColorStop(1, 'rgba(16,12,8,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 48, 48);
    const shadowTex = new THREE.CanvasTexture(c);
    shadowTex.colorSpace = THREE.SRGBColorSpace;
    const shadowGeo = new THREE.PlaneGeometry(0.88, 0.88);
    shadowGeo.rotateX(-Math.PI / 2);

    return { torsoGeo, legGeo, drapeGeo, armGeo, headGeo, hairGeo, shadowGeo, shadowTex };
  }

  /**
   * Clones materials inside a SkeletonUtils-cloned GLB rig once so each slot can
   * display any of the 500 South Indian variants with unique clothing/skin/hair colors.
   */
  static prepareGlbSlot(wrapper) {
    const bodyMats = [];
    const skinMats = [];
    const hairMats = [];

    wrapper.traverse((o) => {
      if (!o.isMesh || !o.material) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const cloned = mats.map((m) => {
        const cm = m.clone();
        const nm = `${o.name || ''} ${cm.name || ''}`.toLowerCase();
        // GLB exports came with roughness:0.41 metalness:0.40 causing shiny plastic dolls!
        // Override with physically-based matte cotton/skin/hair values so humans look natural.
        if (/hair|beard|brow/.test(nm)) {
          cm.roughness = 0.94;
          cm.metalness = 0.0;
          cm.envMapIntensity = 0.14;
          hairMats.push({ mat: cm, base: cm.color.clone() });
        } else if (/skin|head|face|hand|arm|body/.test(nm) && !/shirt|coat|dress|pants|shoe|jacket/.test(nm)) {
          cm.roughness = 0.80;
          cm.metalness = 0.0;
          cm.envMapIntensity = 0.22;
          skinMats.push({ mat: cm, base: cm.color.clone() });
        } else if (/shoe|sole/.test(nm)) {
          cm.roughness = 0.68;
          cm.metalness = 0.04;
          cm.envMapIntensity = 0.25;
        } else if (/eye/.test(nm)) {
          cm.roughness = 0.18;
          cm.metalness = 0.0;
          cm.envMapIntensity = 0.4;
        } else if (!/teeth|tongue|glass/.test(nm)) {
          cm.roughness = 0.94;
          cm.metalness = 0.0;
          cm.envMapIntensity = 0.12;
          bodyMats.push({ mat: cm, base: cm.color.clone() });
        }
        cm.needsUpdate = true;
        return cm;
      });
      o.material = Array.isArray(o.material) ? cloned : cloned[0];
    });

    // Attach optional lightweight accessory slots once per rig wrapper
    const accGroup = new THREE.Group();
    accGroup.name = 'slot-accessories';
    const bagMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.78 });
    const umbMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.72, side: THREE.DoubleSide });

    const backpack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.36, 0.16), bagMat);
    backpack.position.set(0, 1.18, -0.17);
    accGroup.add(backpack);

    const slingBag = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.24, 0.22), bagMat);
    slingBag.position.set(0.22, 0.92, 0.04);
    accGroup.add(slingBag);

    const shopBag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.28, 0.22), bagMat.clone());
    shopBag.position.set(-0.26, 0.72, 0.08);
    accGroup.add(shopBag);

    const umbrella = new THREE.Group();
    const uPole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 1.05, 5), new THREE.MeshStandardMaterial({ color: 0x18181b }));
    uPole.position.set(0.22, 1.65, 0.12);
    umbrella.add(uPole);
    const uDome = new THREE.Mesh(new THREE.ConeGeometry(0.56, 0.22, 8), umbMat);
    uDome.position.set(0.22, 2.15, 0.12);
    umbrella.add(uDome);
    accGroup.add(umbrella);

    const jasmine = new THREE.Mesh(
      new THREE.TorusGeometry(0.075, 0.026, 5, 10),
      new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.85 })
    );
    jasmine.position.set(0, 1.56, -0.11);
    jasmine.rotation.x = Math.PI * 0.4;
    accGroup.add(jasmine);

    const towel = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 0.08), new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 }));
    towel.position.set(-0.18, 1.32, 0.05);
    accGroup.add(towel);

    wrapper.add(accGroup);

    // Contact shadow disc under every animated GLB human
    const c = document.createElement('canvas');
    c.width = 48;
    c.height = 48;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(24, 24, 2, 24, 24, 22);
    g.addColorStop(0, 'rgba(18,12,8,0.46)');
    g.addColorStop(1, 'rgba(18,12,8,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 48, 48);
    const sTex = new THREE.CanvasTexture(c);
    sTex.colorSpace = THREE.SRGBColorSpace;
    const shadowDisc = new THREE.Mesh(
      new THREE.PlaneGeometry(0.9, 0.9),
      new THREE.MeshBasicMaterial({ map: sTex, transparent: true, depthWrite: false })
    );
    shadowDisc.rotation.x = -Math.PI / 2;
    shadowDisc.position.y = 0.025;
    wrapper.add(shadowDisc);

    return {
      bodyMats,
      skinMats,
      hairMats,
      acc: { backpack, slingBag, shopBag, umbrella, jasmine, towel, bagMat, umbMat }
    };
  }

  /** Applies a 500-catalog South Indian variant to a prepared GLB slot without reallocating meshes. */
  static applyVariantToGlb(slot, variant) {
    if (!slot.custom) return;
    if (slot.appliedVariantId === variant.id) return;
    slot.appliedVariantId = variant.id;

    // Height & build differentiation
    slot.wrapper.scale.set(variant.buildScale, variant.heightScale, variant.buildScale);

    // Recolor clothing / body textures by multiplying & blending with variant palette
    for (let i = 0; i < slot.custom.bodyMats.length; i++) {
      const entry = slot.custom.bodyMats[i];
      const hex = i % 2 === 0 ? variant.primaryHex : variant.secondaryHex;
      _tmpColor.setHex(hex);
      entry.mat.color.copy(entry.base).lerp(_tmpColor, 0.72);
    }
    for (const entry of slot.custom.skinMats) {
      _tmpColor.setHex(variant.skinHex);
      entry.mat.color.copy(_tmpColor);
    }
    for (const entry of slot.custom.hairMats) {
      _tmpColor.setHex(variant.hairHex);
      entry.mat.color.copy(_tmpColor);
    }

    const { backpack, slingBag, shopBag, umbrella, jasmine, towel, bagMat, umbMat } = slot.custom.acc;
    backpack.visible = variant.accessory === 'backpack';
    slingBag.visible = variant.accessory === 'sling_bag';
    shopBag.visible = variant.accessory === 'shopping_bag';
    umbrella.visible = variant.accessory === 'umbrella';
    jasmine.visible = variant.accessory === 'jasmine_flowers';
    towel.visible = variant.accessory === 'shoulder_towel';

    bagMat.color.setHex(variant.trimHex);
    umbMat.color.setHex(variant.primaryHex);
    shopBag.material.color.setHex(variant.trimHex);
  }

  /** Fallback single articulated pedestrian mesh (used if needed by legacy AI). */
  static createPedestrian(idx = 0) {
    const g = new THREE.Group();
    const shirtColors = [0x2563eb, 0xdc2626, 0x059669, 0xf59e0b, 0x7c3aed, 0x0d9488, 0xf43f5e, 0xe2e8f0];
    const pantColors = [0x1e293b, 0x334155, 0x4b5563, 0x3f2e21];
    const skinColors = [0x7a4828, 0x8a5430, 0xa86f46];

    const shirt = new THREE.MeshStandardMaterial({ color: shirtColors[idx % shirtColors.length], roughness: 0.85 });
    const pant = new THREE.MeshStandardMaterial({ color: pantColors[idx % pantColors.length], roughness: 0.9 });
    const skin = new THREE.MeshStandardMaterial({ color: skinColors[idx % skinColors.length], roughness: 0.82 });

    const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.145, 0.52, 7), shirt);
    torso.scale.set(1.12, 1, 0.66);
    torso.position.y = 1.12;
    g.add(torso);

    const head = new THREE.Mesh(new THREE.SphereGeometry(0.125, 8, 8), skin);
    head.position.y = 1.54;
    g.add(head);

    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.13, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.9 })
    );
    hair.position.y = 1.56;
    g.add(hair);

    const makeLimb = (geo, mat, px, py) => {
      const pivot = new THREE.Group();
      pivot.position.set(px, py, 0);
      const m = new THREE.Mesh(geo, mat);
      m.position.y = -0.3;
      pivot.add(m);
      g.add(pivot);
      return pivot;
    };

    const legGeo = new THREE.CylinderGeometry(0.068, 0.056, 0.70, 6);
    const armGeo = new THREE.CylinderGeometry(0.048, 0.042, 0.50, 6);
    const legL = makeLimb(legGeo, pant, -0.095, 0.82);
    const legR = makeLimb(legGeo, pant, 0.095, 0.82);
    const armL = makeLimb(armGeo, shirt, -0.23, 1.32);
    const armR = makeLimb(armGeo, shirt, 0.23, 1.32);

    g.userData = { legL, legR, armL, armR, phase: (idx * 1.7) % (Math.PI * 2) };
    return g;
  }

  static animateWalk(mesh, dt, speed = 1.3) {
    const ud = mesh.userData;
    if (!ud.legL) return;
    ud.phase += dt * speed * 4.5;
    const swing = Math.sin(ud.phase) * 0.52;
    ud.legL.rotation.x = swing;
    ud.legR.rotation.x = -swing;
    ud.armL.rotation.x = -swing * 0.75;
    ud.armR.rotation.x = swing * 0.75;
  }
}
