/**
 * Cockpit3D.js
 * REAL 3D Auto-Rickshaw Front Cockpit built entirely in Three.js WebGL
 * (replaces the flat hard-coded 2D HTML/SVG overlay!).
 *
 * Includes:
 *   - Real 3D yellow/black steel front cowl & inner dashboard shell
 *   - Angled 3D windshield A-pillars, curved top canopy roof bar, rubber seal & moving wiper
 *   - Real 3D tubular steering handlebar, stem yoke, rubber grips & sculpted driver hands
 *     that rotate smoothly with A/D steering input
 *   - Real 3D digital fare meter box with live CanvasTexture LED display
 *   - Real 3D chrome-bezel analog speedometer dial with live rotating red needle
 *   - Real 3D Tamil blessing plaque ("வாழ்க வளமுடன் · CBE")
 *   - Real 3D marigold flower garland + mango leaves strung along the roof bar
 *   - Real 3D swinging nimbu-mirchi (lemon & green chili charm) reacting to steering & bumps
 */

import * as THREE from 'three';

function makePlaqueTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 88;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#fef3c7';
  ctx.fillRect(0, 0, 256, 88);
  ctx.strokeStyle = '#b45309';
  ctx.lineWidth = 6;
  ctx.strokeRect(4, 4, 248, 80);
  ctx.fillStyle = '#7f1d1d';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 21px "Nirmala UI", "Noto Sans Tamil", sans-serif';
  ctx.fillText('வாழ்க வளமுடன்', 128, 33);
  ctx.fillStyle = '#1f2937';
  ctx.font = 'bold 12px "Segoe UI", sans-serif';
  ctx.fillText('DRIVE SAFE • TN-38 CBE', 128, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeSpeedoFaceTex() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(128, 128, 126, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#cbd5e1';
  ctx.lineWidth = 10;
  ctx.stroke();

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i <= 6; i++) {
    const km = i * 10;
    const deg = -125 + (i / 6) * 250;
    const rad = (deg - 90) * (Math.PI / 180);
    const x1 = 128 + Math.cos(rad) * 86;
    const y1 = 128 + Math.sin(rad) * 86;
    const x2 = 128 + Math.cos(rad) * 108;
    const y2 = 128 + Math.sin(rad) * 108;
    ctx.strokeStyle = km >= 50 ? '#ef4444' : '#f8fafc';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();

    const tx = 128 + Math.cos(rad) * 64;
    const ty = 128 + Math.sin(rad) * 64;
    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 22px "Segoe UI", sans-serif';
    ctx.fillText(String(km), tx, ty);
  }
  ctx.fillStyle = '#facc15';
  ctx.font = 'bold 20px "Segoe UI", sans-serif';
  ctx.fillText('KM/H', 128, 174);
  ctx.fillStyle = '#94a3b8';
  ctx.font = 'bold 14px "Segoe UI", sans-serif';
  ctx.fillText('TN-38', 128, 198);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeMeterCanvas() {
  const c = document.createElement('canvas');
  c.width = 160;
  c.height = 104;
  return c;
}

function makeGrainedDashTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const b = document.createElement('canvas');
  b.width = S; b.height = S;
  const ctx = c.getContext('2d');
  const bctx = b.getContext('2d');
  ctx.fillStyle = '#24211d';
  ctx.fillRect(0, 0, S, S);
  bctx.fillStyle = '#808080';
  bctx.fillRect(0, 0, S, S);
  let seed = 42;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 9000; i++) {
    const x = rnd() * S;
    const y = rnd() * S;
    const v = 24 + Math.floor(rnd() * 34);
    ctx.fillStyle = `rgba(${v + 4},${v + 2},${v},0.48)`;
    ctx.fillRect(x, y, 2, 2);
    const bv = 90 + Math.floor(rnd() * 88);
    bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bctx.fillRect(x, y, 2, 2);
  }
  // Subtle molded panel seam lines & road dust patina near windshield edge
  ctx.strokeStyle = 'rgba(10,9,8,0.55)';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 12, S - 16, S - 24);
  const dust = ctx.createLinearGradient(0, 0, 0, 64);
  dust.addColorStop(0, 'rgba(128,108,82,0.22)');
  dust.addColorStop(1, 'rgba(128,108,82,0)');
  ctx.fillStyle = dust;
  ctx.fillRect(0, 0, S, 64);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = map.wrapT = THREE.RepeatWrapping;
  const bump = new THREE.CanvasTexture(b);
  bump.wrapS = bump.wrapT = THREE.RepeatWrapping;
  return { map, bump };
}

function makePaintedYellowMetalTex() {
  const S = 256;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, S);
  g.addColorStop(0, '#e3ad12');
  g.addColorStop(0.55, '#f2c118');
  g.addColorStop(1, '#c9930e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, S, S);
  let seed = 91;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return (seed - 1) / 2147483646; };
  for (let i = 0; i < 2400; i++) {
    const v = rnd() > 0.5 ? 'rgba(255,244,190,0.06)' : 'rgba(92,58,8,0.07)';
    ctx.fillStyle = v;
    ctx.fillRect(rnd() * S, rnd() * S, 3, 2);
  }
  // Authentic Bajaj front sheet-metal seam line & small rivets
  ctx.strokeStyle = 'rgba(72,46,6,0.42)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 36); ctx.lineTo(S, 36);
  ctx.moveTo(128, 0); ctx.lineTo(128, S);
  ctx.stroke();
  ctx.fillStyle = 'rgba(60,42,10,0.45)';
  for (let rx = 20; rx < S; rx += 42) {
    ctx.beginPath(); ctx.arc(rx, 24, 2.2, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeCanopyFabricTex() {
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#1b1a17';
  ctx.fillRect(0, 0, S, S);
  ctx.fillStyle = 'rgba(255,255,255,0.04)';
  for (let y = 0; y < S; y += 4) ctx.fillRect(0, y, S, 1);
  for (let x = 0; x < S; x += 6) ctx.fillRect(x, 0, 1, S);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 1);
  return tex;
}

function makeMirrorTex() {
  const c = document.createElement('canvas');
  c.width = 64; c.height = 48;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 48);
  g.addColorStop(0, '#6c9cd1');
  g.addColorStop(0.5, '#d6dce2');
  g.addColorStop(0.56, '#4a4f57');
  g.addColorStop(1, '#26292e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 48);
  ctx.fillStyle = 'rgba(255,255,255,0.3)';
  ctx.fillRect(8, 6, 12, 36);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class Cockpit3D {
  constructor(camera) {
    this.camera = camera;
    this.group = new THREE.Group();
    this.group.name = 'real-3d-auto-cockpit';
    this.group.visible = false;

    this._meterCanvas = makeMeterCanvas();
    this._mctx = this._meterCanvas.getContext('2d');
    this._meterTex = new THREE.CanvasTexture(this._meterCanvas);
    this._meterTex.colorSpace = THREE.SRGBColorSpace;
    this._lastMeterStr = '';

    this._buildCockpitLights();
    this._buildFrameAndDash();
    this._buildHandlebarAndHands();
    this._buildInstruments();
    this._buildGarlandAndCharm();
    this._drawFareMeter(0, false);

    // Attach to camera local space so the real 3D cockpit always frames the driver's eyes
    this.camera.add(this.group);
  }

  _buildCockpitLights() {
    // Subtle warm dashboard fill light so interior steel/hands read cleanly even facing into sun
    const fill = new THREE.PointLight(0xffe4b8, 0.9, 3.2);
    fill.position.set(0, 0.12, -0.15);
    this.group.add(fill);
  }

  _buildFrameAndDash() {
    const dashTex = makeGrainedDashTex();
    const yellowTex = makePaintedYellowMetalTex();
    const canopyTex = makeCanopyFabricTex();
    const mirrorTex = makeMirrorTex();

    const blackSteel = new THREE.MeshStandardMaterial({ color: 0x1c1e22, roughness: 0.42, metalness: 0.62 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.2, metalness: 0.9 });
    const rubberGasket = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.92, metalness: 0.02 });
    const canopyCloth = new THREE.MeshStandardMaterial({ map: canopyTex, roughness: 0.9, metalness: 0.02 });
    const yellowBody = new THREE.MeshStandardMaterial({ map: yellowTex, roughness: 0.36, metalness: 0.18 });
    const dashPad = new THREE.MeshStandardMaterial({
      map: dashTex.map,
      bumpMap: dashTex.bump,
      bumpScale: 0.008,
      roughness: 0.86,
      metalness: 0.06
    });
    const wiperMat = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.56, metalness: 0.45 });
    const glassTint = new THREE.MeshStandardMaterial({
      color: 0xe6f2ff,
      roughness: 0.08,
      metalness: 0.15,
      transparent: true,
      opacity: 0.045,
      depthWrite: false
    });

    // Overhead black canopy header bar (sleek high position with woven lining!)
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.068, 0.16), canopyCloth);
    topBar.position.set(0, 0.378, -0.56);
    this.group.add(topBar);

    const steelHeader = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.024, 0.055), blackSteel);
    steelHeader.position.set(0, 0.340, -0.575);
    this.group.add(steelHeader);

    // Subtle real 3D transparent windshield pane
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(1.26, 0.54), glassTint);
    pane.position.set(0, 0.06, -0.602);
    pane.rotation.x = -0.14;
    this.group.add(pane);

    // Left & Right angled 3D steel A-pillars + rubber windshield gasket strips
    for (const side of [-1, 1]) {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.019, 0.66, 8), blackSteel);
      pillar.position.set(side * 0.625, 0.055, -0.58);
      pillar.rotation.z = side * 0.10;
      pillar.rotation.x = -0.14;
      this.group.add(pillar);

      const gasket = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.58, 0.024), rubberGasket);
      gasket.position.set(side * 0.606, 0.055, -0.588);
      gasket.rotation.z = side * 0.10;
      gasket.rotation.x = -0.14;
      this.group.add(gasket);

      // Textured yellow painted outer side body lip curving around pillar base
      const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.19, 0.24), yellowBody);
      cheek.position.set(side * 0.655, -0.265, -0.55);
      this.group.add(cheek);
    }

    // Subtle 3D windshield wiper motor housing + blade mounted flush on lower windshield sill
    this.wiperPivot = new THREE.Group();
    this.wiperPivot.position.set(0.02, -0.205, -0.592);
    const wiperBase = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.015, 0.024, 8), wiperMat);
    wiperBase.rotation.x = Math.PI / 2;
    this.wiperPivot.add(wiperBase);
    const wiperArm = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.008, 0.009), wiperMat);
    wiperArm.position.set(-0.15, 0.055, 0);
    wiperArm.rotation.z = -0.34;
    this.wiperPivot.add(wiperArm);
    this.group.add(this.wiperPivot);

    // Textured yellow Bajaj RE steel nose hood clearly BELOW windshield line
    const noseSlab = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.075, 0.34), yellowBody);
    noseSlab.position.set(0, -0.31, -0.71);
    noseSlab.rotation.x = 0.28;
    this.group.add(noseSlab);

    const noseRoll = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.042, 1.22, 14), yellowBody);
    noseRoll.rotation.z = Math.PI / 2;
    noseRoll.position.set(0, -0.352, -0.87);
    this.group.add(noseRoll);

    const noseDome = new THREE.Mesh(new THREE.SphereGeometry(0.38, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.5), yellowBody);
    noseDome.scale.set(1.45, 0.14, 0.58);
    noseDome.position.set(0, -0.275, -0.70);
    noseDome.rotation.x = 0.22;
    this.group.add(noseDome);

    // Lower yellow steel windshield apron + black rubber seal beading
    const sill = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.036, 0.045), yellowBody);
    sill.position.set(0, -0.228, -0.585);
    this.group.add(sill);

    const trimBead = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.015, 0.022), rubberGasket);
    trimBead.position.set(0, -0.208, -0.580);
    this.group.add(trimBead);

    // Molded grained dark vinyl dashboard cowl sitting cleanly beneath instruments
    const dash = new THREE.Mesh(new THREE.BoxGeometry(1.30, 0.11, 0.26), dashPad);
    dash.position.set(0, -0.285, -0.50);
    dash.rotation.x = 0.14;
    this.group.add(dash);

    // Chrome-rimmed curved side-view mirrors WITH reflective glass panes!
    const mirrorGlassMat = new THREE.MeshStandardMaterial({
      map: mirrorTex,
      roughness: 0.08,
      metalness: 0.65,
      emissive: new THREE.Color(0x334155),
      emissiveIntensity: 0.18
    });
    for (const side of [-1, 1]) {
      const stalk = new THREE.Mesh(new THREE.CylinderGeometry(0.0048, 0.0052, 0.125, 6), chromeMat);
      stalk.position.set(side * 0.675, 0.02, -0.578);
      stalk.rotation.z = side * 1.15;
      this.group.add(stalk);

      const housing = new THREE.Mesh(new THREE.BoxGeometry(0.094, 0.062, 0.022), blackSteel);
      housing.position.set(side * 0.742, 0.048, -0.562);
      housing.rotation.y = -side * 0.18;
      this.group.add(housing);

      const glass = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.050), mirrorGlassMat);
      glass.position.set(0, 0, 0.012);
      housing.add(glass);
    }
  }

  _buildHandlebarAndHands() {
    const blackMetal = new THREE.MeshStandardMaterial({ color: 0x16181c, roughness: 0.38, metalness: 0.78 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xd1d5db, roughness: 0.22, metalness: 0.9 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xeab308, roughness: 0.28, metalness: 0.85 });
    const gripRubber = new THREE.MeshStandardMaterial({ color: 0x1c1d21, roughness: 0.94, metalness: 0.02 });
    const skinMat = new THREE.MeshStandardMaterial({ color: 0x8d5524, roughness: 0.86, metalness: 0.0, envMapIntensity: 0.2 });
    const shirtMat = new THREE.MeshStandardMaterial({ color: 0xc29354, roughness: 0.92, metalness: 0.0 }); // matte khaki shirt!

    this.handlePivot = new THREE.Group();
    this.handlePivot.position.set(0, -0.248, -0.39);

    // Central steering stem column + brass ignition key!
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.032, 0.18, 10), blackMetal);
    stem.position.set(0, -0.08, -0.01);
    stem.rotation.x = 0.25;
    this.handlePivot.add(stem);

    const keySlot = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.018, 10), chromeMat);
    keySlot.rotation.x = Math.PI / 2;
    keySlot.position.set(0.018, -0.004, 0.018);
    this.handlePivot.add(keySlot);
    const keyBlade = new THREE.Mesh(new THREE.BoxGeometry(0.012, 0.026, 0.004), brassMat);
    keyBlade.position.set(0.018, -0.016, 0.028);
    keyBlade.rotation.z = 0.35;
    this.handlePivot.add(keyBlade);

    // Curved handlebar crossbar
    const barCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.24, -0.012, 0.045),
      new THREE.Vector3(-0.14, 0.018, 0.0),
      new THREE.Vector3(0, 0.024, -0.012),
      new THREE.Vector3(0.14, 0.018, 0.0),
      new THREE.Vector3(0.24, -0.012, 0.045)
    ]);
    const barGeo = new THREE.TubeGeometry(barCurve, 18, 0.014, 8, false);
    this.handlePivot.add(new THREE.Mesh(barGeo, blackMetal));

    // Left & right ribbed rubber grips, aluminum levers, Bajaj switch pods, sculpted matte hands & khaki sleeves
    for (const side of [-1, 1]) {
      const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.095, 10), gripRubber);
      grip.rotation.z = Math.PI / 2 - side * 0.22;
      grip.rotation.y = -side * 0.3;
      grip.position.set(side * 0.21, -0.004, 0.034);
      this.handlePivot.add(grip);

      // Rib rings on rubber grip
      for (let r = -2; r <= 2; r++) {
        const rib = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0022, 5, 10), gripRubber);
        rib.position.set(side * (0.21 + r * 0.014), -0.004, 0.034 + r * 0.004 * side);
        rib.rotation.y = Math.PI / 2 - side * 0.3;
        this.handlePivot.add(rib);
      }

      // Switch housing pod with authentic colored horn/indicator/hazard buttons
      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.034, 0.032, 0.038), blackMetal);
      pod.position.set(side * 0.145, 0.014, 0.01);
      this.handlePivot.add(pod);
      const btn = new THREE.Mesh(
        new THREE.BoxGeometry(0.011, 0.009, 0.008),
        new THREE.MeshBasicMaterial({ color: side === -1 ? 0x22c55e : 0xef4444 })
      );
      btn.position.set(side * 0.145, 0.018, 0.03);
      this.handlePivot.add(btn);

      // Silver aluminum brake / clutch lever curving ahead of grip
      const lever = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.007, 0.012), chromeMat);
      lever.position.set(side * 0.195, -0.006, 0.002);
      lever.rotation.y = -side * 0.28;
      this.handlePivot.add(lever);

      // Sculpted matte driver palm + knuckles wrapping grip
      const hand = new THREE.Mesh(new THREE.SphereGeometry(0.031, 10, 8), skinMat);
      hand.scale.set(1.16, 0.80, 1.0);
      hand.position.set(side * 0.205, 0.006, 0.044);
      this.handlePivot.add(hand);

      for (let f = -1.5; f <= 1.5; f += 1) {
        const finger = new THREE.Mesh(new THREE.CylinderGeometry(0.0068, 0.006, 0.032, 6), skinMat);
        finger.position.set(side * 0.205 + f * 0.014, 0.018, 0.032);
        finger.rotation.x = 1.1;
        this.handlePivot.add(finger);
      }

      // Matte khaki forearm cuff extending toward driver
      const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.035, 0.22, 8), shirtMat);
      arm.position.set(side * 0.23, -0.095, 0.13);
      arm.rotation.x = 0.72;
      arm.rotation.z = side * 0.2;
      this.handlePivot.add(arm);
    }

    this.group.add(this.handlePivot);
  }

  _buildInstruments() {
    const bezelMat = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.82 });
    const housingMat = new THREE.MeshStandardMaterial({ color: 0x111317, roughness: 0.55, metalness: 0.35 });

    // Center round 3D analog speedometer pod
    const pod = new THREE.Group();
    pod.position.set(0, -0.196, -0.485);
    pod.rotation.x = -0.20;

    const casing = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.050, 0.036, 20), bezelMat);
    casing.rotation.x = Math.PI / 2;
    pod.add(casing);

    const face = new THREE.Mesh(
      new THREE.CircleGeometry(0.044, 24),
      new THREE.MeshBasicMaterial({ map: makeSpeedoFaceTex() })
    );
    face.position.z = 0.019;
    pod.add(face);

    this.needlePivot = new THREE.Group();
    this.needlePivot.position.z = 0.022;
    const needle = new THREE.Mesh(
      new THREE.BoxGeometry(0.0035, 0.032, 0.003),
      new THREE.MeshBasicMaterial({ color: 0xef4444 })
    );
    needle.position.y = 0.013;
    this.needlePivot.add(needle);
    const pin = new THREE.Mesh(new THREE.SphereGeometry(0.0045, 8, 8), bezelMat);
    this.needlePivot.add(pin);
    pod.add(this.needlePivot);
    this.group.add(pod);

    // Left 3D digital auto fare meter box
    const meterBox = new THREE.Mesh(new THREE.BoxGeometry(0.132, 0.084, 0.050), housingMat);
    meterBox.position.set(-0.235, -0.190, -0.495);
    meterBox.rotation.y = 0.14;
    meterBox.rotation.x = -0.12;
    this.group.add(meterBox);

    const meterScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.114, 0.068),
      new THREE.MeshBasicMaterial({ map: this._meterTex })
    );
    meterScreen.position.set(0, 0, 0.026);
    meterBox.add(meterScreen);

    // Right 3D Tamil blessing plaque ("வாழ்க வளமுடன்")
    const plaque = new THREE.Mesh(
      new THREE.BoxGeometry(0.195, 0.066, 0.012),
      new THREE.MeshStandardMaterial({ map: makePlaqueTex(), roughness: 0.48 })
    );
    plaque.position.set(0.240, -0.196, -0.492);
    plaque.rotation.y = -0.14;
    plaque.rotation.x = -0.18;
    this.group.add(plaque);
  }

  _buildGarlandAndCharm() {
    this.garlandPivot = new THREE.Group();
    this.garlandPivot.position.set(0, 0.332, -0.56);

    const orangeMat = new THREE.MeshStandardMaterial({ color: 0xf97316, roughness: 0.85 });
    const goldMat = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.82 });
    const redMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.85 });
    const leafMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.78 });

    const count = 27;
    for (let i = 0; i < count; i++) {
      const t = i / (count - 1);
      const x = -0.56 + t * 1.12;
      const y = -Math.sin(t * Math.PI) * 0.038;
      const z = Math.sin(t * Math.PI) * 0.01;
      const mat = i % 3 === 0 ? redMat : i % 3 === 1 ? goldMat : orangeMat;
      const flower = new THREE.Mesh(new THREE.DodecahedronGeometry(0.018, 0), mat);
      flower.position.set(x, y, z);
      this.garlandPivot.add(flower);

      if (i % 3 === 0) {
        const leaf = new THREE.Mesh(new THREE.ConeGeometry(0.009, 0.036, 4), leafMat);
        leaf.rotation.x = Math.PI;
        leaf.position.set(x, y - 0.026, z);
        this.garlandPivot.add(leaf);
      }
    }
    this.group.add(this.garlandPivot);

    // Hanging 3D Nimbu-Mirchi (lemon & chilies charm) on right roof bar
    this.charmPivot = new THREE.Group();
    this.charmPivot.position.set(0.42, 0.312, -0.55);

    const stringM = new THREE.Mesh(
      new THREE.CylinderGeometry(0.002, 0.002, 0.14, 4),
      new THREE.MeshBasicMaterial({ color: 0x18181b })
    );
    stringM.position.y = -0.07;
    this.charmPivot.add(stringM);

    const chiliMat = new THREE.MeshStandardMaterial({ color: 0x16a34a, roughness: 0.55 });
    for (let k = 0; k < 3; k++) {
      const chili = new THREE.Mesh(new THREE.ConeGeometry(0.007, 0.048, 5), chiliMat);
      chili.position.set((k - 1) * 0.012, -0.095 - (k % 2) * 0.018, 0);
      chili.rotation.z = (k - 1) * 0.35 + Math.PI;
      this.charmPivot.add(chili);
    }
    const lemon = new THREE.Mesh(
      new THREE.SphereGeometry(0.022, 10, 8),
      new THREE.MeshStandardMaterial({ color: 0xfde047, roughness: 0.55 })
    );
    lemon.position.y = -0.14;
    this.charmPivot.add(lemon);

    this.group.add(this.charmPivot);
  }

  _drawFareMeter(fare, carrying) {
    const label = carrying ? `H:${Math.round(fare)}` : 'V:00';
    if (label === this._lastMeterStr) return;
    this._lastMeterStr = label;

    const ctx = this._mctx;
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, 160, 104);
    ctx.strokeStyle = '#3f3f46';
    ctx.lineWidth = 4;
    ctx.strokeRect(2, 2, 156, 100);

    ctx.fillStyle = '#9ca3af';
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('FARE ₹', 80, 22);

    ctx.fillStyle = '#ff3b30';
    ctx.font = 'bold 42px monospace';
    ctx.fillText(carrying ? String(Math.round(fare)).padStart(2, '0') : '00', 80, 62);

    ctx.fillStyle = carrying ? '#22c55e' : '#facc15';
    ctx.font = 'bold 14px "Segoe UI", sans-serif';
    ctx.fillText(carrying ? 'HIRED' : 'FOR HIRE', 80, 88);
    this._meterTex.needsUpdate = true;
  }

  setVisible(visible) {
    this.group.visible = visible;
  }

  update({ speedKmh, steerAngle, fare, carrying, elapsedSec, bumped }) {
    if (!this.group.visible) return;
    // Rotate live 3D speedometer needle
    const clamped = Math.max(0, Math.min(60, speedKmh));
    const deg = 125 - (clamped / 60) * 250;
    this.needlePivot.rotation.z = (deg * Math.PI) / 180;

    // Steer real 3D handlebar + driver hands smoothly
    this.handlePivot.rotation.z = steerAngle * 0.42;

    // Update live LED fare meter CanvasTexture
    this._drawFareMeter(fare, carrying);

    // Gentle pendulum sway on marigold garland & nimbu-mirchi charm
    this.charmPivot.rotation.z = Math.sin(elapsedSec * 2.8) * 0.08 + steerAngle * 0.35;
    this.garlandPivot.rotation.z = Math.sin(elapsedSec * 2.0) * 0.01 + steerAngle * 0.03;

    // Subtle engine vibration & bump shake on the entire 3D cockpit frame
    const vib = (speedKmh > 1 ? Math.sin(elapsedSec * 44) * Math.min(0.004, speedKmh * 0.0001) : Math.sin(elapsedSec * 24) * 0.001)
      + (bumped ? Math.sin(elapsedSec * 85) * 0.012 : 0);
    this.group.position.set(bumped ? Math.cos(elapsedSec * 70) * 0.008 : 0, vib, 0);
  }
}
