/**
 * MaterialGenerator.js
 * Upgraded procedural PBR material library guided by the Gandhipuram reference photos
 * and the 12-prompt realism guide (layered noise albedo + matching bump + roughness
 * variation, lower-wall Coimbatore red dust, monsoon streaks, glossy glass vs dull
 * plaster vs corrugated shutters, black-and-white curbs, interlocking paver footpaths).
 */

import * as THREE from 'three';

function seededRand(seed) {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

function makeCanvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function makeTexture(canvas, { repeatX = 1, repeatY = 1, srgb = true, clamp = false } = {}) {
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.wrapT = clamp ? THREE.ClampToEdgeWrapping : THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
  tex.anisotropy = 4;
  return tex;
}

export const GENERIC_SHOP_SIGNS = [
  { ta: 'ஸ்ரீ முருகன் டெக்ஸ்டைல்ஸ்', en: 'SRI MURUGAN TEXTILES', bg: '#7f1d1d', fg: '#fde047', sub: 'SAREES & SILKS' },
  { ta: 'கோவை ஜூவல்லரி', en: 'KOVAI JEWELLERS', bg: '#3b0764', fg: '#fcd34d', sub: 'GOLD & SILVER' },
  { ta: 'லட்சுமி பேக்கரி & டீ', en: 'LAKSHMI BAKERY & TEA', bg: '#9a3412', fg: '#fef3c7', sub: 'FRESH SNACKS' },
  { ta: 'அம்மன் மெடிக்கல்ஸ்', en: 'AMMAN MEDICALS', bg: '#065f46', fg: '#ecfdf5', sub: '24 HR PHARMACY' },
  { ta: 'கற்பகம் மொபைல்ஸ்', en: 'KARPAGAM MOBILES', bg: '#1e3a8a', fg: '#e0f2fe', sub: 'SALES & SERVICE' },
  { ta: 'தமிழ்நாடு டிபார்ட்மென்ட்', en: 'TN SUPERMARKET', bg: '#0f766e', fg: '#fef08a', sub: 'GROCERIES & HOME' },
  { ta: 'செந்தில் மெஸ்', en: 'SENTHIL MESS', bg: '#7c2d12', fg: '#fde68a', sub: 'PURE VEG TIFFIN' },
  { ta: 'ஆனந்தம் எலக்ட்ரானிக்ஸ்', en: 'ANANDAM ELECTRONICS', bg: '#172554', fg: '#fbbf24', sub: 'TV • FRIDGE • AC' },
  { ta: 'சரவணா ரெடிமேட்ஸ்', en: 'SARAVANA READYMADES', bg: '#831843', fg: '#fef9c3', sub: 'MENS & KIDS WEAR' },
  { ta: 'மீனாட்சி ஃபுட்வேர்', en: 'MEENAKSHI FOOTWEAR', bg: '#451a03', fg: '#fcd34d', sub: 'SHOES & SANDALS' },
  { ta: 'காவேரி காபி & டீ', en: 'KAVERI COFFEE HOUSE', bg: '#3f2305', fg: '#fef3c7', sub: 'FILTER COFFEE' },
  { ta: 'விநாயகா ஹார்ட்வேர்ஸ்', en: 'VINAYAGA HARDWARE', bg: '#334155', fg: '#facc15', sub: 'PAINTS & TOOLS' },
  { ta: 'பாலாஜி ஸ்டேஷனரி', en: 'BALAJI STATIONERY', bg: '#14532d', fg: '#fef08a', sub: 'BOOKS & XEROX' },
  { ta: 'சுந்தரம் ஆப்டிகல்ஸ்', en: 'SUNDARAM OPTICALS', bg: '#1e1b4b', fg: '#7dd3fc', sub: 'EYE TESTING' },
  { ta: 'ராயல் ஆட்டோ பார்ட்ஸ்', en: 'ROYAL AUTO SPARES', bg: '#14532d', fg: '#facc15', sub: 'TYRES • OIL • SERVICE' },
  { ta: 'சிவா காட்டன் ஹவுஸ்', en: 'SHIVA COTTON HOUSE', bg: '#1e3a5f', fg: '#fef3c7', sub: 'SHIRTING & SUITING' }
];

// 12 authentic Tamil Nadu urban stucco / commercial palettes
const WALL_PALETTES = [
  { name: 'cream', wall: '#ebe2cc', accent: '#c9b38c', trim: '#82633e', lower: '#cbb997' },
  { name: 'peach', wall: '#ecc6a8', accent: '#bf855e', trim: '#754328', lower: '#cfa07e' },
  { name: 'mustard', wall: '#e6cf8f', accent: '#b38e3e', trim: '#664f20', lower: '#ccb16c' },
  { name: 'sage', wall: '#c7d8c2', accent: '#839e7a', trim: '#465e3e', lower: '#a8bea1' },
  { name: 'sky', wall: '#c8d9e7', accent: '#759cbb', trim: '#385772', lower: '#a6bdcf' },
  { name: 'terracotta', wall: '#d9a289', accent: '#9e5d44', trim: '#593020', lower: '#b87d63' },
  { name: 'warmGrey', wall: '#d6d2ca', accent: '#999488', trim: '#545048', lower: '#b5b0a6' },
  { name: 'sand', wall: '#e3d2ab', accent: '#b09665', trim: '#6a5736', lower: '#c8b489' },
  { name: 'mint', wall: '#b8d4c7', accent: '#689381', trim: '#2f5747', lower: '#94b8a7' },
  { name: 'indigoTint', wall: '#c2c8da', accent: '#7682a6', trim: '#3b4564', lower: '#9fa8c0' },
  { name: 'roseClay', wall: '#debcb8', accent: '#a7746f', trim: '#633c39', lower: '#be9894' },
  { name: 'ochre', wall: '#dfb676', accent: '#a87c3a', trim: '#5f4318', lower: '#bf9452' }
];

export class MaterialGenerator {
  constructor() {
    this.textures = [];
    this.materials = new Map();
    this._initSharedMaterials();
  }

  _track(tex) {
    this.textures.push(tex);
    return tex;
  }

  _initSharedMaterials() {
    // Shared bump/grit canvas for asphalt (layered aggregate noise)
    const aSize = 512;
    const asphaltCanvas = makeCanvas(aSize, aSize);
    const asphaltBump = makeCanvas(aSize, aSize);
    const asphaltRough = makeCanvas(aSize, aSize);
    const actx = asphaltCanvas.getContext('2d');
    const bctx = asphaltBump.getContext('2d');
    const rctx = asphaltRough.getContext('2d');
    const randA = seededRand(101);

    actx.fillStyle = '#333840';
    actx.fillRect(0, 0, aSize, aSize);
    bctx.fillStyle = '#808080';
    bctx.fillRect(0, 0, aSize, aSize);
    rctx.fillStyle = '#e0e0e0'; // ~0.88 dull dry asphalt
    rctx.fillRect(0, 0, aSize, aSize);

    // Large patches (tar repairs & slight wear)
    for (let i = 0; i < 24; i++) {
      const px = randA() * aSize;
      const py = randA() * aSize;
      const pr = 22 + randA() * 48;
      actx.fillStyle = randA() > 0.5 ? 'rgba(22,24,28,0.28)' : 'rgba(66,70,76,0.22)';
      actx.beginPath();
      actx.arc(px, py, pr, 0, Math.PI * 2);
      actx.fill();
      // Slight glossy sheen variation on worn tar patches (Prompt 3!)
      rctx.fillStyle = randA() > 0.65 ? 'rgba(130,130,130,0.45)' : 'rgba(235,235,235,0.35)';
      rctx.beginPath();
      rctx.arc(px, py, pr * 0.8, 0, Math.PI * 2);
      rctx.fill();
    }

    // Fine aggregate grit (albedo + bump)
    for (let i = 0; i < 16000; i++) {
      const x = randA() * aSize;
      const y = randA() * aSize;
      const v = 32 + Math.floor(randA() * 54);
      const sz = 1 + randA() * 2;
      actx.fillStyle = `rgba(${v},${v + 2},${v + 5},0.5)`;
      actx.fillRect(x, y, sz, sz);
      const bv = 90 + Math.floor(randA() * 85);
      bctx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bctx.fillRect(x, y, sz, sz);
    }

    // Polished tire tracks (slightly darker + lower roughness to catch golden sun!)
    for (const tx of [86, 198, 308, 420]) {
      actx.fillStyle = 'rgba(18,20,24,0.26)';
      actx.fillRect(tx, 0, 52, aSize);
      rctx.fillStyle = 'rgba(165,165,165,0.5)';
      rctx.fillRect(tx, 0, 52, aSize);
    }

    // Subtle Coimbatore road-edge dust
    const dustGradL = actx.createLinearGradient(0, 0, 48, 0);
    dustGradL.addColorStop(0, 'rgba(138,112,84,0.38)');
    dustGradL.addColorStop(1, 'rgba(138,112,84,0)');
    actx.fillStyle = dustGradL;
    actx.fillRect(0, 0, 48, aSize);
    const dustGradR = actx.createLinearGradient(aSize, 0, aSize - 48, 0);
    dustGradR.addColorStop(0, 'rgba(138,112,84,0.38)');
    dustGradR.addColorStop(1, 'rgba(138,112,84,0)');
    actx.fillStyle = dustGradR;
    actx.fillRect(aSize - 48, 0, 48, aSize);

    const aBumpTex = this._track(makeTexture(asphaltBump, { srgb: false }));
    const aRoughTex = this._track(makeTexture(asphaltRough, { srgb: false }));

    // 1. Plain worn asphalt
    this.materials.set(
      'asphalt',
      new THREE.MeshStandardMaterial({
        map: this._track(makeTexture(asphaltCanvas)),
        bumpMap: aBumpTex,
        bumpScale: 0.08,
        roughnessMap: aRoughTex,
        roughness: 0.92,
        metalness: 0.05
      })
    );

    // 2. Arterial asphalt with dashed white centre & crisp yellow shoulders
    const arterialCanvas = makeCanvas(aSize, aSize);
    const arctx = arterialCanvas.getContext('2d');
    arctx.drawImage(asphaltCanvas, 0, 0);
    arctx.fillStyle = '#e5b82e';
    arctx.fillRect(18, 0, 10, aSize);
    arctx.fillRect(aSize - 28, 0, 10, aSize);
    arctx.fillStyle = '#f1f5f9';
    for (let y = 18; y < aSize; y += 116) {
      arctx.fillRect(aSize / 2 - 6, y, 12, 68);
    }
    this.materials.set(
      'asphalt_arterial',
      new THREE.MeshStandardMaterial({
        map: this._track(makeTexture(arterialCanvas)),
        bumpMap: aBumpTex,
        bumpScale: 0.08,
        roughnessMap: aRoughTex,
        roughness: 0.9,
        metalness: 0.06
      })
    );

    // 3. One-way commercial asphalt (dual dashed lanes, crisp yellow curb lines)
    const onewayCanvas = makeCanvas(aSize, aSize);
    const octx = onewayCanvas.getContext('2d');
    octx.drawImage(asphaltCanvas, 0, 0);
    octx.fillStyle = '#eab308';
    octx.fillRect(14, 0, 10, aSize);
    octx.fillRect(aSize - 24, 0, 10, aSize);
    octx.fillStyle = '#e8eef5';
    for (let y = 18; y < aSize; y += 116) {
      octx.fillRect(172, y, 10, 62);
      octx.fillRect(332, y, 10, 62);
    }
    this.materials.set(
      'asphalt_oneway',
      new THREE.MeshStandardMaterial({
        map: this._track(makeTexture(onewayCanvas)),
        bumpMap: aBumpTex,
        bumpScale: 0.08,
        roughnessMap: aRoughTex,
        roughness: 0.88,
        metalness: 0.06
      })
    );

    // 4. Local residential asphalt (slightly dustier edge, subtle grain)
    const localCanvas = makeCanvas(256, 256);
    const lctx = localCanvas.getContext('2d');
    const randL = seededRand(202);
    lctx.fillStyle = '#474c52';
    lctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4500; i++) {
      const v = 52 + Math.floor(randL() * 44);
      lctx.fillStyle = `rgba(${v + 4},${v + 2},${v},0.45)`;
      lctx.fillRect(randL() * 256, randL() * 256, 2, 2);
    }
    lctx.fillStyle = 'rgba(150,122,88,0.34)';
    lctx.fillRect(0, 0, 22, 256);
    lctx.fillRect(234, 0, 22, 256);
    this.materials.set(
      'asphalt_local',
      new THREE.MeshStandardMaterial({
        map: this._track(makeTexture(localCanvas)),
        bumpMap: aBumpTex,
        bumpScale: 0.06,
        roughness: 0.94,
        metalness: 0.02
      })
    );

    // 5. Interlocking brick paver footpath (like ref image 01dgJDAy...jpg)
    const paverCanvas = makeCanvas(256, 256);
    const paverBump = makeCanvas(256, 256);
    const pctx = paverCanvas.getContext('2d');
    const pbctx = paverBump.getContext('2d');
    pctx.fillStyle = '#8b7e6d';
    pctx.fillRect(0, 0, 256, 256);
    pbctx.fillStyle = '#404040';
    pbctx.fillRect(0, 0, 256, 256);
    const randP = seededRand(311);
    for (let r = 0; r < 16; r++) {
      for (let c = 0; c < 8; c++) {
        const off = (r % 2) * 16;
        const shade = (r + c) % 3 === 0 ? -12 : Math.floor(randP() * 14);
        pctx.fillStyle = `rgb(${182 + shade},${166 + shade},${148 + shade})`;
        pctx.fillRect(c * 32 + off - 14, r * 16 + 1, 29, 13);
        pbctx.fillStyle = '#e0e0e0';
        pbctx.fillRect(c * 32 + off - 14, r * 16 + 1, 29, 13);
      }
    }
    this.materials.set(
      'footpath',
      new THREE.MeshStandardMaterial({
        map: this._track(makeTexture(paverCanvas)),
        bumpMap: this._track(makeTexture(paverBump, { srgb: false })),
        bumpScale: 0.05,
        roughness: 0.9,
        metalness: 0.02
      })
    );

    // 6. Coimbatore warm red-brown earth & urban ground
    const groundCanvas = makeCanvas(256, 256);
    const gctx = groundCanvas.getContext('2d');
    const randG = seededRand(303);
    gctx.fillStyle = '#756450';
    gctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 4800; i++) {
      const r = 98 + Math.floor(randG() * 44);
      const g = 82 + Math.floor(randG() * 34);
      const b = 62 + Math.floor(randG() * 26);
      gctx.fillStyle = `rgba(${r},${g},${b},0.35)`;
      gctx.fillRect(randG() * 256, randG() * 256, 2 + randG() * 5, 2 + randG() * 5);
    }
    this.materials.set(
      'ground',
      new THREE.MeshStandardMaterial({
        map: this._track(makeTexture(groundCanvas, { repeatX: 70, repeatY: 56 })),
        roughness: 0.98,
        metalness: 0.0
      })
    );

    // 7. Park grass texture
    const grassCanvas = makeCanvas(128, 128);
    const grctx = grassCanvas.getContext('2d');
    const randGr = seededRand(404);
    grctx.fillStyle = '#47763d';
    grctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 1800; i++) {
      const g = 92 + Math.floor(randGr() * 56);
      grctx.fillStyle = `rgba(60,${g},50,0.45)`;
      grctx.fillRect(randGr() * 128, randGr() * 128, 3, 3);
    }
    this.materials.set(
      'grass',
      new THREE.MeshStandardMaterial({
        map: this._track(makeTexture(grassCanvas, { repeatX: 8, repeatY: 8 })),
        roughness: 0.95
      })
    );

    // 8. Weathered concrete
    const concCanvas = makeCanvas(256, 256);
    const cctx = concCanvas.getContext('2d');
    const randC = seededRand(505);
    cctx.fillStyle = '#b4b0a7';
    cctx.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2400; i++) {
      const v = 148 + Math.floor(randC() * 48);
      cctx.fillStyle = `rgba(${v},${v - 2},${v - 6},0.36)`;
      cctx.fillRect(randC() * 256, randC() * 256, 3, 3);
    }
    cctx.fillStyle = 'rgba(65,60,55,0.22)';
    cctx.fillRect(0, 126, 256, 3);
    this.materials.set(
      'concrete',
      new THREE.MeshStandardMaterial({
        map: this._track(makeTexture(concCanvas, { repeatX: 2, repeatY: 1 })),
        roughness: 0.9,
        metalness: 0.04
      })
    );

    // 9. Terrace / weathered roof slab
    const roofCanvas = makeCanvas(256, 256);
    const rctxRoof = roofCanvas.getContext('2d');
    const randR = seededRand(606);
    rctxRoof.fillStyle = '#979082';
    rctxRoof.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 2600; i++) {
      const v = 112 + Math.floor(randR() * 52);
      rctxRoof.fillStyle = `rgba(${v},${v - 6},${v - 14},0.38)`;
      rctxRoof.fillRect(randR() * 256, randR() * 256, 5, 5);
    }
    this.materials.set(
      'roof',
      new THREE.MeshStandardMaterial({
        map: this._track(makeTexture(roofCanvas)),
        roughness: 0.94
      })
    );

    // 10. 12 distinct Tamil Nadu architectural facades with bump + roughness variation!
    WALL_PALETTES.forEach((pal, idx) => {
      this.materials.set(`facade_res_${idx}`, this._buildFacadeMaterial(pal, false, idx + 1));
      this.materials.set(`facade_com_${idx}`, this._buildFacadeMaterial(pal, true, idx + 100));
    });

    // 11. Black-and-white painted curb strips (matches reference 01dgJDAy...jpg!)
    this.materials.set('curb_stripes', this._buildCurbStripeMaterial());
    this.materials.set('speed_breaker', this._buildSpeedBreakerMaterial());
    this.materials.set('zebra', this._buildZebraMaterial());
    this.materials.set('bus_canopy', new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.55, metalness: 0.38 }));
    this.materials.set('steel_dark', new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.48, metalness: 0.65 }));
    this.materials.set('ac_metal', new THREE.MeshStandardMaterial({ color: 0xd8d8d0, roughness: 0.55, metalness: 0.35 }));
    this.materials.set('water_tank', new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45, metalness: 0.1 }));
    this.materials.set('water_tank_blue', new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.45, metalness: 0.1 }));
    this.materials.set('bronze_statue', new THREE.MeshStandardMaterial({ color: 0x6b5b43, roughness: 0.38, metalness: 0.76 }));
    this.materials.set('granite', new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.62, metalness: 0.12 }));
    this.materials.set(
      'cable',
      new THREE.LineBasicMaterial({ color: 0x111827, transparent: true, opacity: 0.85 })
    );
    this.materials.set(
      'shop_light',
      new THREE.MeshBasicMaterial({ color: 0xffdf91 })
    );
  }

  _buildFacadeMaterial(palette, commercial, seed) {
    const W = 512;
    const H = 512;
    const c = makeCanvas(W, H);
    const bump = makeCanvas(W, H);
    const rough = makeCanvas(W, H);
    const ctx = c.getContext('2d');
    const bctx = bump.getContext('2d');
    const rctx = rough.getContext('2d');
    const rand = seededRand(seed * 97);

    // Base plaster coat + roughness 0.90 (dull plaster)
    ctx.fillStyle = palette.wall;
    ctx.fillRect(0, 0, W, H);
    bctx.fillStyle = '#909090';
    bctx.fillRect(0, 0, W, H);
    rctx.fillStyle = '#e4e4e4';
    rctx.fillRect(0, 0, W, H);

    // Subtle plaster noise & vertical monsoon rain streaks
    for (let i = 0; i < 130; i++) {
      const x = rand() * W;
      const w = 2 + rand() * 8;
      ctx.fillStyle = `rgba(55,44,32,${0.03 + rand() * 0.07})`;
      ctx.fillRect(x, 0, w, H);
    }

    // Lower-wall dust / dampness stain (Prompt 1 of realism PDF: dirt low on walls!)
    const grime = ctx.createLinearGradient(0, H * 0.72, 0, H);
    grime.addColorStop(0, 'rgba(92,68,46,0)');
    grime.addColorStop(1, 'rgba(84,60,40,0.42)');
    ctx.fillStyle = grime;
    ctx.fillRect(0, H * 0.72, W, H * 0.28);

    // Subtle brick band / dado paint accent at bottom
    ctx.fillStyle = palette.lower;
    ctx.fillRect(0, H - 30, W, 30);

    // 2 floors per tile
    const floorH = H / 2;
    for (let f = 0; f < 2; f++) {
      const y0 = f * floorH;
      // Floor slab cornice band + shadow beneath (ambient occlusion!)
      ctx.fillStyle = palette.accent;
      ctx.fillRect(0, y0, W, 20);
      ctx.fillStyle = palette.trim;
      ctx.fillRect(0, y0 + 20, W, 6);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(0, y0 + 26, W, 8);
      bctx.fillStyle = '#e8e8e8';
      bctx.fillRect(0, y0, W, 22);

      // Vertical pilaster columns between bays for architectural depth
      const cols = 4;
      const colW = W / cols;
      for (let col = 0; col < cols; col++) {
        const x0 = col * colW;
        ctx.fillStyle = palette.accent;
        ctx.fillRect(x0, y0 + 20, 8, floorH - 20);
        bctx.fillStyle = '#d0d0d0';
        bctx.fillRect(x0, y0 + 20, 8, floorH - 20);

        if (commercial && f === 1) {
          // Ground-floor commercial bay: glass storefront OR corrugated steel rolling shutter
          const isGlass = rand() > 0.42;
          ctx.fillStyle = '#1f2937';
          ctx.fillRect(x0 + 12, y0 + 68, colW - 22, 178);
          bctx.fillStyle = '#404040';
          bctx.fillRect(x0 + 12, y0 + 68, colW - 22, 178);

          // Concrete chajja ledge above bay
          ctx.fillStyle = palette.trim;
          ctx.fillRect(x0 + 8, y0 + 50, colW - 14, 16);
          ctx.fillStyle = 'rgba(0,0,0,0.28)';
          ctx.fillRect(x0 + 10, y0 + 66, colW - 18, 10);

          if (isGlass) {
            // Glossy reflective display glass + interior shop glow hint!
            const grad = ctx.createLinearGradient(x0, y0 + 72, x0, y0 + 240);
            grad.addColorStop(0, '#44586c');
            grad.addColorStop(0.55, '#68798a');
            grad.addColorStop(1, '#2d3748');
            ctx.fillStyle = grad;
            ctx.fillRect(x0 + 18, y0 + 74, colW - 34, 164);
            // Warm interior shelf/counter silhouette hints
            ctx.fillStyle = 'rgba(255,214,138,0.26)';
            ctx.fillRect(x0 + 26, y0 + 110, colW - 50, 14);
            ctx.fillRect(x0 + 26, y0 + 148, colW - 50, 12);
            ctx.fillStyle = 'rgba(255,244,200,0.18)';
            ctx.fillRect(x0 + 22, y0 + 78, 18, 156);
            // Low roughness for real glass reflection!
            rctx.fillStyle = '#282828';
            rctx.fillRect(x0 + 18, y0 + 74, colW - 34, 164);
            // Mullions
            ctx.fillStyle = '#0f172a';
            ctx.fillRect(x0 + colW / 2 - 2, y0 + 74, 4, 164);
          } else {
            // Corrugated metal rolling shutter (matches ref image CQkVQ0Zj...jpg!)
            const shutterCol = ['#6f7b87', '#5f6f7f', '#7a756c'][Math.floor(rand() * 3)];
            ctx.fillStyle = shutterCol;
            ctx.fillRect(x0 + 18, y0 + 74, colW - 34, 166);
            rctx.fillStyle = '#787878'; // semi-metallic shutter sheen
            rctx.fillRect(x0 + 18, y0 + 74, colW - 34, 166);
            for (let sy = y0 + 80; sy < y0 + 236; sy += 10) {
              ctx.fillStyle = 'rgba(15,20,25,0.34)';
              ctx.fillRect(x0 + 18, sy, colW - 34, 3);
              bctx.fillStyle = '#b8b8b8';
              bctx.fillRect(x0 + 18, sy + 3, colW - 34, 5);
            }
          }
        } else {
          // Upper-floor Tamil Nadu window with chajja sunshade, recessed frame & iron grille!
          ctx.fillStyle = palette.accent;
          ctx.fillRect(x0 + 18, y0 + 52, colW - 32, 16);
          ctx.fillStyle = 'rgba(0,0,0,0.24)';
          ctx.fillRect(x0 + 20, y0 + 68, colW - 36, 10);
          bctx.fillStyle = '#f0f0f0';
          bctx.fillRect(x0 + 18, y0 + 52, colW - 32, 16);

          // Outer painted frame
          ctx.fillStyle = '#f1f5f9';
          ctx.fillRect(x0 + 24, y0 + 76, colW - 44, 98);
          bctx.fillStyle = '#484848';
          bctx.fillRect(x0 + 28, y0 + 82, colW - 52, 86);

          // Glass panes
          ctx.fillStyle = rand() > 0.25 ? '#203247' : '#314760';
          ctx.fillRect(x0 + 30, y0 + 84, colW - 56, 82);
          ctx.fillStyle = 'rgba(186,230,253,0.18)';
          ctx.fillRect(x0 + 34, y0 + 88, 16, 74);
          rctx.fillStyle = '#303030';
          rctx.fillRect(x0 + 30, y0 + 84, colW - 56, 82);

          // Iron security grille bars (signature Indian window!)
          ctx.fillStyle = '#18181b';
          ctx.fillRect(x0 + colW / 2 - 2, y0 + 84, 4, 82);
          ctx.fillRect(x0 + 30, y0 + 114, colW - 56, 3);
          ctx.fillRect(x0 + 30, y0 + 140, colW - 56, 3);
          // Sill
          ctx.fillStyle = palette.trim;
          ctx.fillRect(x0 + 20, y0 + 174, colW - 36, 8);

          // Occasional recessed balcony railing (like ref images 01dgJDAy & CQkVQ0Zj!)
          if (f === 0 && col % 2 === 0 && rand() > 0.35) {
            ctx.fillStyle = '#27272a';
            ctx.fillRect(x0 + 12, y0 + 204, colW - 22, 5);
            ctx.fillRect(x0 + 12, y0 + 238, colW - 22, 6);
            for (let rx = x0 + 16; rx < x0 + colW - 14; rx += 12) {
              ctx.fillRect(rx, y0 + 204, 3, 36);
            }
          }
        }
      }
    }

    const mat = new THREE.MeshStandardMaterial({
      map: this._track(makeTexture(c)),
      bumpMap: this._track(makeTexture(bump, { srgb: false })),
      bumpScale: 0.08,
      roughnessMap: this._track(makeTexture(rough, { srgb: false })),
      roughness: 0.92,
      metalness: commercial ? 0.10 : 0.04
    });
    return mat;
  }

  _buildCurbStripeMaterial() {
    const c = makeCanvas(256, 64);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f1f5f9';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(128, 0, 128, 64);
    // Subtle road dust along curb base
    const g = ctx.createLinearGradient(0, 42, 0, 64);
    g.addColorStop(0, 'rgba(90,70,50,0)');
    g.addColorStop(1, 'rgba(90,70,50,0.45)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 42, 256, 22);
    return new THREE.MeshStandardMaterial({ map: this._track(makeTexture(c)), roughness: 0.84, metalness: 0.02 });
  }

  _buildSpeedBreakerMaterial() {
    const c = makeCanvas(128, 64);
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#facc15';
    ctx.fillRect(0, 0, 128, 64);
    ctx.fillStyle = '#18181b';
    for (let x = 0; x < 128; x += 32) ctx.fillRect(x, 0, 16, 64);
    return new THREE.MeshStandardMaterial({ map: this._track(makeTexture(c)), roughness: 0.88 });
  }

  _buildZebraMaterial() {
    const c = makeCanvas(256, 128);
    const ctx = c.getContext('2d');
    ctx.clearRect(0, 0, 256, 128);
    ctx.fillStyle = 'rgba(241,245,249,0.86)';
    for (let x = 10; x < 248; x += 36) ctx.fillRect(x, 12, 20, 104);
    return new THREE.MeshStandardMaterial({
      map: this._track(makeTexture(c, { clamp: true })),
      transparent: true,
      roughness: 0.9,
      depthWrite: false
    });
  }

  createSignMaterial(taText, enText, { bg = '#7f1d1d', fg = '#fde047', sub = '', width = 512, height = 160 } = {}) {
    const c = makeCanvas(width, height);
    const ctx = c.getContext('2d');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, width, height);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 6;
    ctx.strokeRect(5, 5, width - 10, height - 10);

    ctx.fillStyle = fg;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    if (taText) {
      ctx.font = `bold ${Math.round(height * 0.27)}px "Nirmala UI", "Latha", "Noto Sans Tamil", sans-serif`;
      ctx.fillText(taText, width / 2, height * (sub ? 0.30 : 0.34), width - 30);
    }
    ctx.font = `bold ${Math.round(height * (taText ? 0.21 : 0.30))}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillText(enText, width / 2, height * (taText ? (sub ? 0.61 : 0.70) : 0.48), width - 28);
    if (sub) {
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.font = `600 ${Math.round(height * 0.13)}px "Segoe UI", sans-serif`;
      ctx.fillText(sub, width / 2, height * 0.84, width - 34);
    }

    const tex = this._track(makeTexture(c, { clamp: true }));
    return new THREE.MeshStandardMaterial({
      map: tex,
      roughness: 0.44,
      metalness: 0.08,
      emissive: new THREE.Color(bg).multiplyScalar(0.35),
      emissiveMap: tex,
      emissiveIntensity: 0.22
    });
  }

  getFacadeMaterial(category, index) {
    const palIdx = Math.abs(index) % WALL_PALETTES.length;
    const isCommercial = category === 'commercial' || category === 'mixed_use' || category === 'transit';
    return this.materials.get(isCommercial ? `facade_com_${palIdx}` : `facade_res_${palIdx}`);
  }

  get(name) {
    return this.materials.get(name);
  }

  setNightMode(intensity) {
    for (const [key, mat] of this.materials.entries()) {
      if (key.startsWith('facade_com_')) {
        mat.emissive = new THREE.Color(0x3a2810);
        mat.emissiveIntensity = intensity * 0.38;
      }
    }
  }

  dispose() {
    for (const t of this.textures) t.dispose();
    for (const m of this.materials.values()) m.dispose();
  }
}
