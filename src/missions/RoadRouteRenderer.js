/**
 * RoadRouteRenderer.js
 * Renders the iconic Mumbai-Auto-style painted yellow chevron lane ribbon along real
 * Gandhipuram OSM route waypoints + floating bilingual destination choice signboards
 * hovering cleanly beside the waiting passenger.
 */

import * as THREE from 'three';

function createChevronTexture() {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 256);

  // Clean crisp upward yellow chevron arrows directly on asphalt (matching Mumbai Auto!)
  for (let y = 0; y < 256; y += 128) {
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = 'rgba(24, 24, 27, 0.85)';
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.moveTo(128, y + 14);
    ctx.lineTo(194, y + 86);
    ctx.lineTo(166, y + 106);
    ctx.lineTo(128, y + 62);
    ctx.lineTo(90, y + 106);
    ctx.lineTo(62, y + 86);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.ClampToEdgeWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  return tex;
}

function createDestinationCardSprite(options = []) {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 384;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 512, 384);

  const count = Math.min(3, options.length);
  const cardH = 104;
  const gap = 16;
  const startY = (384 - (count * cardH + (count - 1) * gap)) * 0.5;

  options.slice(0, 3).forEach((opt, i) => {
    const y = startY + i * (cardH + gap);
    // Warm cream/white roadside signboard with dark brown timber border (like Mumbai Auto!)
    ctx.fillStyle = 'rgba(24, 18, 12, 0.88)';
    ctx.beginPath();
    ctx.roundRect(36, y, 440, cardH, 12);
    ctx.fill();

    ctx.strokeStyle = i === 0 ? '#facc15' : '#cbd5e1';
    ctx.lineWidth = i === 0 ? 5 : 3;
    ctx.stroke();

    // Small yellow top badge on primary option
    if (i === 0) {
      ctx.fillStyle = '#facc15';
      ctx.fillRect(54, y + 14, 6, cardH - 28);
    }

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fef3c7';
    ctx.font = 'bold 28px "Nirmala UI", "Latha", sans-serif';
    ctx.fillText(opt.ta || '', 256, y + 36, 390);

    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(opt.name || '', 256, y + 66, 390);

    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 19px "Segoe UI", system-ui, sans-serif';
    ctx.fillText(`${opt.km} km · about ₹${opt.estFare}`, 256, y + 92, 390);
  });

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(8.8, 6.6, 1);
  sprite.renderOrder = 20;
  return sprite;
}

export class RoadRouteRenderer {
  constructor(terrain) {
    this.terrain = terrain;
    this.group = new THREE.Group();
    this.group.name = 'road-route-guidance';

    this.chevronTex = createChevronTexture();
    this.ribbonMat = new THREE.MeshBasicMaterial({
      map: this.chevronTex,
      transparent: true,
      opacity: 0.92,
      side: THREE.DoubleSide,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });
    this.ribbonMesh = null;
    this.destSprite = null;
  }

  setRoute(points) {
    if (this.ribbonMesh) {
      this.group.remove(this.ribbonMesh);
      this.ribbonMesh.geometry.dispose();
      this.ribbonMesh = null;
    }
    if (!points || points.length < 2) return;

    const halfW = 1.15;
    const positions = [];
    const uvs = [];
    const indices = [];
    let dist = 0;

    for (let i = 0; i < points.length; i++) {
      const p = points[i];
      const prev = points[Math.max(0, i - 1)];
      const next = points[Math.min(points.length - 1, i + 1)];
      const dx = next[0] - prev[0];
      const dz = next[1] - prev[1];
      const len = Math.hypot(dx, dz) || 1;
      const nx = -dz / len;
      const nz = dx / len;

      if (i > 0) {
        dist += Math.hypot(p[0] - points[i - 1][0], p[1] - points[i - 1][1]);
      }

      const lx = p[0] + nx * halfW;
      const lz = p[1] + nz * halfW;
      const rx = p[0] - nx * halfW;
      const rz = p[1] - nz * halfW;
      const ly = this.terrain.sampleHeight(lx, lz) + 0.17;
      const ry = this.terrain.sampleHeight(rx, rz) + 0.17;

      positions.push(lx, ly, lz, rx, ry, rz);
      const v = dist / 7.5;
      uvs.push(0, v, 1, v);

      if (i < points.length - 1) {
        const base = i * 2;
        indices.push(base, base + 2, base + 1, base + 1, base + 2, base + 3);
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
    geo.setIndex(indices);
    geo.computeBoundingSphere();

    this.ribbonMesh = new THREE.Mesh(geo, this.ribbonMat);
    this.ribbonMesh.frustumCulled = false;
    this.ribbonMesh.renderOrder = 3;
    this.group.add(this.ribbonMesh);
  }

  showDestinationSign(x, z, options) {
    this.clearDestinationSign();
    if (!options || options.length === 0) return;
    const y = this.terrain.sampleHeight(x, z);
    this.destSprite = createDestinationCardSprite(options);
    this.destSprite.position.set(x, y + 6.4, z);
    this.group.add(this.destSprite);
  }

  clearDestinationSign() {
    if (this.destSprite) {
      this.group.remove(this.destSprite);
      if (this.destSprite.material.map) this.destSprite.material.map.dispose();
      this.destSprite.material.dispose();
      this.destSprite = null;
    }
  }

  update(dt, elapsedSec) {
    // Scroll yellow chevron arrows subtly forward so route reads unmistakably
    this.chevronTex.offset.y -= dt * 0.65;
    if (this.destSprite) {
      this.destSprite.position.y += Math.sin(elapsedSec * 2.4) * 0.004;
    }
  }

  dispose() {
    this.clearDestinationSign();
    if (this.ribbonMesh) this.ribbonMesh.geometry.dispose();
    this.ribbonMat.dispose();
    this.chevronTex.dispose();
  }
}
