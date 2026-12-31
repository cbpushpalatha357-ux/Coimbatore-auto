/**
 * VehicleTextures.js
 * Lightweight cached procedural canvas textures so every commercial vehicle,
 * goods cycle cart, and bus in Gandhipuram looks authentically painted & detailed
 * with zero extra network requests and minimal VRAM on integrated graphics.
 */

import * as THREE from 'three';

const _cache = new Map();

function makeTex(key, w, h, draw, srgb = true) {
  if (_cache.has(key)) return _cache.get(key);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  _cache.set(key, tex);
  return tex;
}

export class VehicleTextures {
  static woodPlanks() {
    return makeTex('wood-planks', 256, 256, (ctx, w, h) => {
      ctx.fillStyle = '#7c5330';
      ctx.fillRect(0, 0, w, h);
      const planks = 6;
      const ph = h / planks;
      const shades = ['#8c5f38', '#774e2c', '#95683f', '#6f4828', '#835733', '#7a502d'];
      for (let i = 0; i < planks; i++) {
        const y = i * ph;
        ctx.fillStyle = shades[i % shades.length];
        ctx.fillRect(0, y + 2, w, ph - 4);
        // Wood grain streaks
        ctx.strokeStyle = 'rgba(42,24,10,0.22)';
        ctx.lineWidth = 1.5;
        for (let g = 0; g < 5; g++) {
          ctx.beginPath();
          const gy = y + 6 + g * (ph - 12) / 4;
          ctx.moveTo(0, gy);
          ctx.bezierCurveTo(w * 0.3, gy + (g % 2 ? 3 : -3), w * 0.7, gy - (g % 2 ? 2 : -2), w, gy);
          ctx.stroke();
        }
        // Plank gap seam
        ctx.fillStyle = '#382210';
        ctx.fillRect(0, y, w, 2.5);
        // Iron bolt heads
        ctx.fillStyle = '#2c2c30';
        for (const bx of [18, w - 18]) {
          ctx.beginPath();
          ctx.arc(bx, y + ph * 0.5, 3, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  static burlapSack() {
    return makeTex('burlap-sack', 128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#b79565';
      ctx.fillRect(0, 0, w, h);
      // Woven hessian cross-hatch
      ctx.strokeStyle = 'rgba(92,66,34,0.26)';
      ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 4) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, h);
        ctx.stroke();
      }
      ctx.strokeStyle = 'rgba(218,192,148,0.28)';
      for (let y = 0; y < h; y += 4) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      // Red & green rice mill stripe
      ctx.fillStyle = 'rgba(153,27,27,0.72)';
      ctx.fillRect(0, h * 0.42, w, 8);
      ctx.fillStyle = 'rgba(21,128,61,0.72)';
      ctx.fillRect(0, h * 0.52, w, 5);
    });
  }

  static cardboardBox() {
    return makeTex('cardboard-box', 128, 128, (ctx, w, h) => {
      ctx.fillStyle = '#b98952';
      ctx.fillRect(0, 0, w, h);
      // Corrugated shading
      ctx.fillStyle = 'rgba(68,42,18,0.12)';
      for (let y = 0; y < h; y += 6) ctx.fillRect(0, y, w, 2);
      // Packing tape cross band
      ctx.fillStyle = '#d7b483';
      ctx.fillRect(w * 0.42, 0, w * 0.16, h);
      ctx.fillRect(0, 0, w, 12);
      // White shipping label
      ctx.fillStyle = '#f8fafc';
      ctx.fillRect(14, 24, 44, 30);
      ctx.fillStyle = '#1e293b';
      for (let i = 0; i < 6; i++) ctx.fillRect(18 + i * 6, 30, 3, 18);
      // Fragile arrows stamp
      ctx.strokeStyle = '#7f1d1d';
      ctx.lineWidth = 2;
      ctx.strokeRect(82, 26, 32, 26);
      ctx.beginPath();
      ctx.moveTo(90, 46);
      ctx.lineTo(90, 32);
      ctx.moveTo(106, 46);
      ctx.lineTo(106, 32);
      ctx.stroke();
    });
  }

  static canvasTarp(hex = '#155e75') {
    return makeTex(`tarp-${hex}`, 256, 128, (ctx, w, h) => {
      ctx.fillStyle = hex;
      ctx.fillRect(0, 0, w, h);
      // Vertical fold ribs simulating bamboo arches underneath
      for (let x = 0; x < w; x += 32) {
        const g = ctx.createLinearGradient(x, 0, x + 32, 0);
        g.addColorStop(0, 'rgba(0,0,0,0.22)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.1)');
        g.addColorStop(1, 'rgba(0,0,0,0.22)');
        ctx.fillStyle = g;
        ctx.fillRect(x, 0, 32, h);
      }
      // Canvas weave subtle lines
      ctx.strokeStyle = 'rgba(0,0,0,0.08)';
      ctx.lineWidth = 1;
      for (let y = 0; y < h; y += 6) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      // Bottom grommet eyelets & rope hem
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.fillRect(0, h - 14, w, 14);
      ctx.fillStyle = '#e5e7eb';
      for (let x = 16; x < w; x += 32) {
        ctx.beginPath();
        ctx.arc(x, h - 7, 3, 0, Math.PI * 2);
        ctx.fill();
      }
    });
  }

  static truckSide(bodyHex = '#8f3a2e') {
    return makeTex(`truck-side-${bodyHex}`, 512, 256, (ctx, w, h) => {
      ctx.fillStyle = bodyHex;
      ctx.fillRect(0, 0, w, h);
      // Painted timber framing slats
      ctx.strokeStyle = 'rgba(0,0,0,0.32)';
      ctx.lineWidth = 3;
      for (let y = 36; y < h; y += 36) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(w, y);
        ctx.stroke();
      }
      for (let x = 0; x < w; x += 64) {
        ctx.fillStyle = 'rgba(25,20,18,0.28)';
        ctx.fillRect(x, 0, 5, h);
      }
      // Classic yellow/gold & red stripe band
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, h * 0.62, w, 28);
      ctx.fillStyle = '#991b1b';
      ctx.fillRect(0, h * 0.62 + 28, w, 8);
      ctx.fillStyle = '#fef3c7';
      ctx.fillRect(0, h * 0.14, w, 10);
      // Lettering
      ctx.fillStyle = '#18181b';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('KOVAI EXPRESS  •  ALL INDIA PERMIT  •  TN 38', w / 2, h * 0.62 + 14);
      // Upper yellow panel badge
      ctx.fillStyle = '#facc15';
      ctx.fillRect(w * 0.34, h * 0.25, w * 0.32, 42);
      ctx.strokeStyle = '#fef3c7';
      ctx.lineWidth = 2;
      ctx.strokeRect(w * 0.34, h * 0.25, w * 0.32, 42);
      ctx.fillStyle = '#7f1d1d';
      ctx.font = 'bold 18px sans-serif';
      ctx.fillText('GOODS CARRIER', w / 2, h * 0.25 + 22);
    });
  }

  static truckRear(bodyHex = '#8f3a2e') {
    return makeTex(`truck-rear-${bodyHex}`, 256, 256, (ctx, w, h) => {
      ctx.fillStyle = bodyHex;
      ctx.fillRect(0, 0, w, h);
      // Decorative yellow border frame
      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 10;
      ctx.strokeRect(6, 6, w - 12, h - 12);
      // Top painted header banner
      ctx.fillStyle = '#facc15';
      ctx.fillRect(14, 14, w - 28, 36);
      ctx.fillStyle = '#7f1d1d';
      ctx.font = 'bold 20px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('ALL INDIA PERMIT', w / 2, 39);
      // Split door panels
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.fillRect(w / 2 - 2, 54, 4, h - 104);
      // Vertical steel locking bars
      ctx.fillStyle = '#d1d5db';
      ctx.fillRect(w / 2 - 20, 56, 5, h - 108);
      ctx.fillRect(w / 2 + 15, 56, 5, h - 108);
      // Lotus / diamond folk motifs on each door
      for (const cx of [w * 0.25, w * 0.75]) {
        ctx.fillStyle = '#16a34a';
        ctx.beginPath();
        ctx.arc(cx, 122, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#f97316';
        ctx.beginPath();
        ctx.arc(cx, 122, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(cx, 122, 8, 0, Math.PI * 2);
        ctx.fill();
      }
      // Classic Indian "SOUND HORN / OK" bottom banner
      ctx.fillStyle = '#18181b';
      ctx.fillRect(14, h - 52, w - 28, 36);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('SOUND  •  HORN  •  OK', w / 2, h - 27);
    });
  }

  static tempoRear() {
    return makeTex('tempo-rear', 256, 128, (ctx, w, h) => {
      ctx.fillStyle = '#334155';
      ctx.fillRect(0, 0, w, h);
      // Ribbed drop-side steel gate
      ctx.fillStyle = '#475569';
      for (let y = 10; y < h - 26; y += 22) ctx.fillRect(8, y, w - 16, 14);
      // Yellow reflective safety strip
      ctx.fillStyle = '#facc15';
      ctx.fillRect(8, h - 28, w - 16, 18);
      ctx.fillStyle = '#dc2626';
      ctx.fillRect(8, h - 28, 28, 18);
      ctx.fillRect(w - 36, h - 28, 28, 18);
      ctx.fillStyle = '#111827';
      ctx.font = 'bold 14px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('CBE GOODS  •  SOUND HORN', w / 2, h - 14);
    });
  }

  static tankerSide() {
    return makeTex('tanker-side', 512, 128, (ctx, w, h) => {
      ctx.fillStyle = '#e0f2fe';
      ctx.fillRect(0, 0, w, h);
      // Municipal blue stripes
      ctx.fillStyle = '#0369a1';
      ctx.fillRect(0, 0, w, 18);
      ctx.fillRect(0, h - 18, w, 18);
      ctx.fillStyle = '#0284c7';
      ctx.fillRect(0, h * 0.42, w, 26);
      // Crisp lettering
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 18px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('COIMBATORE CORPORATION  •  DRINKING WATER', w / 2, h * 0.42 + 13);
      ctx.fillStyle = '#0c4a6e';
      ctx.font = 'bold 13px sans-serif';
      ctx.fillText('TN 38 G 1428   |   KEEP SAFE DISTANCE', w / 2, h * 0.72);
    });
  }

  static busSide(baseHex = '#15803d', stripeHex = '#f1f5f9', label = 'TNSTC  •  GANDHIPURAM') {
    return makeTex(`bus-side-${baseHex}-${stripeHex}`, 512, 256, (ctx, w, h) => {
      ctx.fillStyle = baseHex;
      ctx.fillRect(0, 0, w, h);
      // Upper white/cream band
      ctx.fillStyle = stripeHex;
      ctx.fillRect(0, 0, w, h * 0.56);
      // Accent ribbon
      ctx.fillStyle = '#facc15';
      ctx.fillRect(0, h * 0.54, w, 14);
      // Window bays with mullions & tinted reflection
      const winCount = 7;
      const pad = 16;
      const gap = 10;
      const ww = (w - pad * 2 - gap * (winCount - 1)) / winCount;
      for (let i = 0; i < winCount; i++) {
        const wx = pad + i * (ww + gap);
        ctx.fillStyle = '#0f172a';
        ctx.fillRect(wx - 2, 32, ww + 4, 86);
        const grad = ctx.createLinearGradient(wx, 34, wx, 114);
        grad.addColorStop(0, '#38bdf8');
        grad.addColorStop(0.28, '#1e3a5f');
        grad.addColorStop(1, '#0f172a');
        ctx.fillStyle = grad;
        ctx.fillRect(wx, 34, ww, 82);
        // Horizontal sliding bar
        ctx.fillStyle = '#cbd5e1';
        ctx.fillRect(wx, 78, ww, 3);
      }
      // Side panel seams
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      for (let x = 64; x < w; x += 64) ctx.fillRect(x, h * 0.58, 2, h * 0.42);
      // Tamil Nadu bus lettering
      ctx.fillStyle = '#fefce8';
      ctx.font = 'bold 24px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(label, w / 2, h * 0.78);
      ctx.fillStyle = '#facc15';
      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('TOWN BUS  •  COIMBATORE', w / 2, h * 0.9);
    });
  }

  static licensePlate(text = 'TN 38 BQ 4812', bg = '#facc15') {
    return makeTex(`plate-${text}-${bg}`, 128, 36, (ctx, w, h) => {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = '#18181b';
      ctx.lineWidth = 3;
      ctx.strokeRect(2, 2, w - 4, h - 4);
      ctx.fillStyle = '#18181b';
      ctx.font = 'bold 15px monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, w / 2, h / 2 + 1);
    });
  }
}
