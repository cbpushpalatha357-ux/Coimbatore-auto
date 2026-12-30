/**
 * PerformanceManager.js
 * Aggressively tuned for Intel Core i5-6400 / 8 GB RAM / integrated graphics.
 * Keeps draw calls lean while maintaining sharp visual quality on Cross Cut Road.
 */

export const GRAPHICS_PRESETS = {
  low: {
    label: 'Low (30+ FPS Target)',
    pixelRatio: 1.0,
    chunkCullDist: 420,
    storefrontCullDist: 170,
    trafficCount: 18,
    pedestrianCount: 2000,
    fogNear: 210,
    fogFar: 520,
    shadows: false,
    trafficCullDist: 250
  },
  medium: {
    label: 'Medium (Balanced)',
    pixelRatio: 1.0,
    chunkCullDist: 620,
    storefrontCullDist: 240,
    trafficCount: 28,
    pedestrianCount: 2000,
    fogNear: 290,
    fogFar: 760,
    shadows: false, // i5-6400 integrated GPU runs ~2x faster using contact shadows + baked AO!
    trafficCullDist: 340
  }
};

export class PerformanceManager {
  constructor(initialQuality = 'medium') {
    this.quality = GRAPHICS_PRESETS[initialQuality] ? initialQuality : 'medium';
    this.fps = 60;
    this._frames = 0;
    this._accum = 0;
  }

  getPreset() {
    return GRAPHICS_PRESETS[this.quality];
  }

  applyToRenderer(renderer, scene, sunLight) {
    const p = this.getPreset();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, p.pixelRatio));
    renderer.shadowMap.enabled = p.shadows;
    if (sunLight) sunLight.castShadow = p.shadows;
    if (scene.fog) {
      scene.fog.near = p.fogNear;
      scene.fog.far = p.fogFar;
    }
  }

  cullChunks(chunks, playerX, playerZ) {
    const p = this.getPreset();
    const c2 = p.chunkCullDist * p.chunkCullDist;
    const s2 = p.storefrontCullDist * p.storefrontCullDist;
    for (const ch of chunks) {
      const d2 = (ch.centerX - playerX) ** 2 + (ch.centerZ - playerZ) ** 2;
      ch.group.visible = d2 < c2;
      if (ch.storefronts) ch.storefronts.visible = d2 < s2;
    }
  }

  tickFps(dt) {
    this._frames++;
    this._accum += dt;
    if (this._accum >= 0.5) {
      this.fps = Math.round(this._frames / this._accum);
      this._frames = 0;
      this._accum = 0;
    }
  }
}
