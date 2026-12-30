/**
 * LandmarkLoader.js
 * Reconstructs recognizable real-world Gandhipuram landmarks at their EXACT
 * mapped OpenStreetMap coordinates & footprints:
 *   1. Gandhipuram Town Bus Stand (way/66252745 + way/506390723 + Mini Garden + Bike Shed)
 *   2. Gandhipuram Central Bus Stand / TNSTC Mofussil Depot (way/293066634 + way/506390719)
 *   3. Rajaji Statue (node/803667863)
 *   4. Power House TANGEDCO Substation area (west Power House Road corridor)
 *   5. Intercity & Omni Bus Stands + key hospitals signage
 */

import * as THREE from 'three';

export class LandmarkLoader {
  constructor(materials, terrain) {
    this.materials = materials;
    this.terrain = terrain;
    this.keyLocations = [];
  }

  buildLandmarks(dataset) {
    const group = new THREE.Group();
    group.name = 'gandhipuram-landmarks';
    const landmarks = dataset.landmarks || [];
    const roads = dataset.roads || [];

    // Helper: create a simple TNSTC parked bus shell (for depot/stand atmosphere)
    const makeParkedBus = (x, y, z, rotY, bodyColor = 0x15803d) => {
      const bus = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(2.45, 2.35, 9.4),
        new THREE.MeshStandardMaterial({ color: bodyColor, roughness: 0.55, metalness: 0.15 })
      );
      body.position.y = 1.65;
      bus.add(body);
      const top = new THREE.Mesh(
        new THREE.BoxGeometry(2.48, 0.72, 9.42),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.5 })
      );
      top.position.y = 2.6;
      bus.add(top);
      const win = new THREE.Mesh(
        new THREE.BoxGeometry(2.5, 0.7, 7.6),
        new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.25, metalness: 0.4 })
      );
      win.position.y = 2.15;
      bus.add(win);
      const wheelGeo = new THREE.CylinderGeometry(0.45, 0.45, 0.28, 10);
      wheelGeo.rotateZ(Math.PI / 2);
      const wheelMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
      for (const [wx, wz] of [[-1.18, 2.8], [1.18, 2.8], [-1.18, -2.8], [1.18, -2.8]]) {
        const wh = new THREE.Mesh(wheelGeo, wheelMat);
        wh.position.set(wx, 0.45, wz);
        bus.add(wh);
      }
      bus.position.set(x, y, z);
      bus.rotation.y = rotY;
      return bus;
    };

    // 1. GANDHIPURAM TOWN BUS STAND (exact OSM way/66252745 plaza)
    const townStand = landmarks.find((l) => /town\s*bus\s*stand/i.test(l.name) && l.areaM2 > 1000);
    if (townStand) {
      const [cx, cz] = townStand.pos;
      const y = this.terrain.sampleHeight(cx, cz);
      const g = new THREE.Group();

      // Concrete terminal apron
      if (townStand.polygon) {
        const shape = new THREE.Shape(townStand.polygon.map(([x, z]) => new THREE.Vector2(x, -z)));
        const padGeo = new THREE.ShapeGeometry(shape);
        padGeo.rotateX(-Math.PI / 2);
        const pad = new THREE.Mesh(padGeo, this.materials.get('concrete'));
        pad.position.y = y + 0.08;
        pad.receiveShadow = true;
        group.add(pad);
      }

      // Parallel TNSTC Town Bus platform bays + arched canopies
      for (const offsetZ of [-14, 0, 14]) {
        const plat = new THREE.Mesh(new THREE.BoxGeometry(58, 0.45, 4.2), this.materials.get('footpath'));
        plat.position.set(cx, y + 0.25, cz + offsetZ);
        plat.receiveShadow = true;
        g.add(plat);

        const roof = new THREE.Mesh(new THREE.BoxGeometry(58, 0.35, 5.4), this.materials.get('bus_canopy'));
        roof.position.set(cx, y + 4.4, cz + offsetZ);
        g.add(roof);

        for (let px = -26; px <= 26; px += 13) {
          const post = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.2, 4.4, 8), this.materials.get('steel_dark'));
          post.position.set(cx + px, y + 2.2, cz + offsetZ);
          g.add(post);
        }
      }

      // Parked TNSTC green city buses
      g.add(makeParkedBus(cx - 16, y, cz - 7, Math.PI / 2, 0x15803d));
      g.add(makeParkedBus(cx + 8, y, cz - 7, Math.PI / 2, 0x16a34a));
      g.add(makeParkedBus(cx - 4, y, cz + 7, Math.PI / 2, 0x15803d));

      // Prominent bilingual Tamil + English arch signboard
      const signMat = this.materials.createSignMaterial(
        'காந்திபுரம் நகரப் பேருந்து நிலையம்',
        'GANDHIPURAM TOWN BUS STAND',
        { bg: '#0f4c3a', fg: '#fde047', sub: 'COIMBATORE CITY BUSES', width: 640, height: 160 }
      );
      const sign = new THREE.Mesh(new THREE.BoxGeometry(16, 2.8, 0.45), signMat);
      sign.position.set(cx - 32, y + 5.6, cz);
      sign.rotation.y = Math.PI / 2;
      g.add(sign);

      // Gate pillars
      for (const pz of [-8.2, 8.2]) {
        const pil = new THREE.Mesh(new THREE.BoxGeometry(1.1, 6.2, 1.1), this.materials.get('concrete'));
        pil.position.set(cx - 32, y + 3.1, cz + pz);
        g.add(pil);
      }

      group.add(g);
      this.keyLocations.push({ id: 'town_bus', name: 'Town Bus Stand', ta: 'நகரப் பேருந்து நிலையம்', x: cx - 42, z: cz });
    }

    // 2. GANDHIPURAM CENTRAL (MOFUSSIL) BUS STAND & TNSTC DEPOT (way/293066634)
    const centralDepot = landmarks.find((l) => /central\s*bus\s*depot|central\s*bus\s*stand/i.test(l.name) && (l.areaM2 || 0) > 1000);
    if (centralDepot) {
      const [cx, cz] = centralDepot.pos;
      const y = this.terrain.sampleHeight(cx, cz);
      const g = new THREE.Group();

      if (centralDepot.polygon) {
        const shape = new THREE.Shape(centralDepot.polygon.map(([x, z]) => new THREE.Vector2(x, -z)));
        const padGeo = new THREE.ShapeGeometry(shape);
        padGeo.rotateX(-Math.PI / 2);
        const pad = new THREE.Mesh(padGeo, this.materials.get('concrete'));
        pad.position.y = y + 0.08;
        group.add(pad);
      }

      // Main Mofussil Terminal block & long waiting shelter
      const hall = new THREE.Mesh(new THREE.BoxGeometry(46, 5.2, 12), this.materials.getFacadeMaterial('commercial', 0));
      hall.position.set(cx, y + 2.6, cz + 14);
      g.add(hall);

      const canopy = new THREE.Mesh(new THREE.BoxGeometry(58, 0.4, 9), this.materials.get('bus_canopy'));
      canopy.position.set(cx, y + 4.8, cz - 8);
      g.add(canopy);
      for (let px = -26; px <= 26; px += 13) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 4.8, 8), this.materials.get('steel_dark'));
        post.position.set(cx + px, y + 2.4, cz - 8);
        g.add(post);
      }

      // Intercity buses (blue/white & dark green SETC/TNSTC livery)
      g.add(makeParkedBus(cx - 16, y, cz - 16, 0, 0x1d4ed8));
      g.add(makeParkedBus(cx - 4, y, cz - 16, 0, 0x15803d));
      g.add(makeParkedBus(cx + 8, y, cz - 16, 0, 0x0f766e));
      g.add(makeParkedBus(cx + 20, y, cz - 16, 0, 0x1e40af));

      const signMat = this.materials.createSignMaterial(
        'காந்திபுரம் மத்திய பேருந்து நிலையம்',
        'GANDHIPURAM CENTRAL BUS STAND',
        { bg: '#1e3a8a', fg: '#fde047', sub: 'MOFUSSIL • ERODE • SALEM • TIRUPPUR', width: 640, height: 160 }
      );
      const sign = new THREE.Mesh(new THREE.BoxGeometry(18, 3.0, 0.5), signMat);
      sign.position.set(cx, y + 6.8, cz - 26);
      g.add(sign);

      group.add(g);
      this.keyLocations.push({ id: 'central_bus', name: 'Central Bus Stand', ta: 'மத்திய பேருந்து நிலையம்', x: cx, z: cz - 34 });
    }

    // 3. RAJAJI STATUE (exact OSM node/803667863)
    const rajaji = landmarks.find((l) => /rajaji\s*statue/i.test(l.name));
    if (rajaji) {
      const [rx, rz] = rajaji.pos;
      const y = this.terrain.sampleHeight(rx, rz);
      const g = new THREE.Group();

      // Circular granite traffic island + yellow-black painted curb ring
      const island = new THREE.Mesh(new THREE.CylinderGeometry(4.4, 4.7, 0.45, 20), this.materials.get('grass'));
      island.position.y = 0.22;
      g.add(island);

      const curb = new THREE.Mesh(new THREE.TorusGeometry(4.5, 0.24, 8, 24), this.materials.get('curb_stripes'));
      curb.rotation.x = Math.PI / 2;
      curb.position.y = 0.25;
      g.add(curb);

      // Stepped pedestal
      const step1 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.7, 2.6), this.materials.get('granite'));
      step1.position.y = 0.75;
      g.add(step1);
      const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.65, 2.6, 1.65), this.materials.get('granite'));
      plinth.position.y = 2.4;
      g.add(plinth);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(1.95, 0.28, 1.95), this.materials.get('concrete'));
      cap.position.y = 3.84;
      g.add(cap);

      // Bronze-patina stylized statue figure (robes + torso + shoulders + head + raised hand)
      const bronze = this.materials.get('bronze_statue');
      const dhoti = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 1.15, 10), bronze);
      dhoti.position.y = 4.55;
      g.add(dhoti);
      const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.30, 0.9, 10), bronze);
      torso.position.y = 5.45;
      g.add(torso);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bronze);
      head.position.y = 6.18;
      g.add(head);
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.09, 0.65, 6), bronze);
      arm.position.set(0.36, 5.7, 0.14);
      arm.rotation.z = -0.6;
      g.add(arm);

      const plaqueMat = this.materials.createSignMaterial('ராஜாஜி சிலை', 'RAJAJI STATUE', {
        bg: '#1f2937',
        fg: '#facc15',
        width: 256,
        height: 80
      });
      const plaque = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.45), plaqueMat);
      plaque.position.set(0, 2.4, 0.84);
      g.add(plaque);

      g.position.set(rx, y, rz);
      group.add(g);
      this.keyLocations.push({ id: 'rajaji', name: 'Rajaji Statue', ta: 'ராஜாஜி சிலை', x: rx - 10, z: rz });
    }

    // 4. POWER HOUSE AREA (TANGEDCO substation complex adjacent to Power House Road)
    const phRoad = roads.find((r) => /power\s*house/i.test(r.name));
    if (phRoad) {
      const p = phRoad.points[Math.floor(phRoad.points.length / 2)];
      const px = p[0] - 26;
      const pz = p[1] + 22;
      const y = this.terrain.sampleHeight(px, pz);
      const g = new THREE.Group();

      // Gravel substation yard & low compound wall
      const yard = new THREE.Mesh(new THREE.BoxGeometry(28, 0.25, 22), this.materials.get('concrete'));
      yard.position.y = 0.12;
      g.add(yard);

      // Steel lattice-style gantry towers
      for (const gx of [-8, 8]) {
        const t1 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9.5, 0.5), this.materials.get('steel_dark'));
        t1.position.set(gx, 4.75, -5);
        g.add(t1);
        const t2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 9.5, 0.5), this.materials.get('steel_dark'));
        t2.position.set(gx, 4.75, 5);
        g.add(t2);
        const beam = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.45, 11), this.materials.get('steel_dark'));
        beam.position.set(gx, 8.8, 0);
        g.add(beam);
      }
      // Power transformers with insulator bushings
      for (const tx of [-5, 0, 5]) {
        const box = new THREE.Mesh(new THREE.BoxGeometry(3.2, 3.0, 2.4), this.materials.get('steel_dark'));
        box.position.set(tx, 1.6, 0);
        g.add(box);
        for (const ix of [-0.8, 0, 0.8]) {
          const ins = new THREE.Mesh(
            new THREE.CylinderGeometry(0.14, 0.18, 1.4, 8),
            new THREE.MeshStandardMaterial({ color: 0x9a3412, roughness: 0.35 })
          );
          ins.position.set(tx + ix, 3.7, 0);
          g.add(ins);
        }
      }

      const phSign = this.materials.createSignMaterial(
        'மின்வாரியம் – பவர் ஹவுஸ்',
        'TANGEDCO POWER HOUSE',
        { bg: '#991b1b', fg: '#fef08a', sub: 'TATABAD • 110KV SUBSTATION', width: 512, height: 128 }
      );
      const board = new THREE.Mesh(new THREE.BoxGeometry(8.5, 2.1, 0.3), phSign);
      board.position.set(0, 3.5, 11.2);
      g.add(board);

      g.position.set(px, y, pz);
      group.add(g);
      this.keyLocations.push({ id: 'power_house', name: 'Power House', ta: 'பவர் ஹவுஸ்', x: p[0], z: p[1] });
    }

    // Add Cross Cut Road & other mapped landmark pickup destinations
    const cc = roads.find((r) => /cross\s*cut/i.test(r.name));
    if (cc) {
      const m = cc.points[Math.floor(cc.points.length * 0.35)];
      this.keyLocations.push({ id: 'cross_cut', name: 'Cross Cut Road', ta: 'கிராஸ் கட் ரோடு', x: m[0], z: m[1] });
    }
    const omni = landmarks.find((l) => /omni\s*bus/i.test(l.name));
    if (omni) {
      this.keyLocations.push({ id: 'omni_bus', name: 'Omni Bus Stand', ta: 'ஆம்னி பேருந்து நிலையம்', x: omni.pos[0], z: omni.pos[1] });
    }
    const intercity = landmarks.find((l) => /intercity\s*bus/i.test(l.name));
    if (intercity) {
      this.keyLocations.push({ id: 'intercity_bus', name: 'Intercity Bus Stand', ta: 'வெளியூர் பேருந்து நிலையம்', x: intercity.pos[0], z: intercity.pos[1] });
    }
    const ganga = landmarks.find((l) => /ganga\s*medical/i.test(l.name));
    if (ganga) {
      this.keyLocations.push({ id: 'ganga', name: 'Ganga Hospital', ta: 'கங்கா மருத்துவமனை', x: ganga.pos[0], z: ganga.pos[1] });
    }
    const poly = landmarks.find((l) => /polytechnic/i.test(l.name));
    if (poly) {
      this.keyLocations.push({ id: 'polytechnic', name: "Women's Polytechnic", ta: 'மகளிர் பாலிடெக்னிக்', x: poly.pos[0], z: poly.pos[1] });
    }
    const hundredFt = roads.find((r) => /100\s*feet/i.test(r.name));
    if (hundredFt) {
      const m = hundredFt.points[Math.floor(hundredFt.points.length / 2)];
      this.keyLocations.push({ id: '100ft', name: '100 Feet Road', ta: '100 அடி ரோடு', x: m[0], z: m[1] });
    }
    const nanjappa = roads.find((r) => /nanjappa/i.test(r.name));
    if (nanjappa) {
      const m = nanjappa.points[Math.floor(nanjappa.points.length / 2)];
      this.keyLocations.push({ id: 'nanjappa', name: 'Dr. Nanjappa Road', ta: 'டாக்டர் நஞ்சப்பா ரோடு', x: m[0], z: m[1] });
    }

    return group;
  }
}
