/**
 * MapLoadingUI.js
 * Stage 2 loading overlay and geographic inspection panel.
 */

export class MapLoadingUI {
  constructor(root) {
    this.root = root;
    this.overlay = document.createElement('div');
    this.overlay.className = 'loading-overlay';
    this.overlay.innerHTML = `
      <div class="loading-title">Coimbatore Auto Simulator</div>
      <div class="loading-sub" id="loading-status">Loading cached Gandhipuram OpenStreetMap dataset…</div>
    `;
    this.root.appendChild(this.overlay);
    this.statusEl = this.overlay.querySelector('#loading-status');
  }

  setStatus(message) {
    this.statusEl.textContent = message;
  }

  hide() {
    this.overlay.classList.add('hidden');
  }

  showError(message) {
    this.overlay.classList.remove('hidden');
    this.statusEl.textContent = `Error: ${message}`;
    this.statusEl.style.color = '#f87171';
  }

  mountGeoPanel(meta, onFocusLandmark) {
    const panel = document.createElement('div');
    panel.className = 'geo-panel';
    const b = meta.boundary?.localBounds || {};
    const c = meta.counts || {};
    const v = meta.validation || {};
    const badgeClass = v.status === 'PASS' ? 'badge-ok' : 'badge-warn';

    panel.innerHTML = `
      <h1>Gandhipuram – Stage 2 Geo Check</h1>
      <div>Real OSM Footprints &amp; Road Topology (1 unit = 1 m)</div>
      <span class="badge ${badgeClass}">${v.status || 'LOADED'}</span>
      <div style="font-size:11px;color:#94a3b8;margin-bottom:4px;">
        CRS: <b>${meta.projection?.crs}</b> · Origin: ${meta.projection?.originLat?.toFixed(5)}°N, ${meta.projection?.originLon?.toFixed(5)}°E<br/>
        Boundary: <b>${meta.boundary?.isOfficialBoundary ? 'Official' : 'Provisional'}</b> (${b.widthM ?? '?'} × ${b.heightM ?? '?'} m, ${b.areaKm2 ?? '?'} km²)
      </div>
      <div class="geo-grid">
        <div class="geo-stat"><div class="label">Drivable Roads</div><div class="value">${c.roads ?? 0}</div></div>
        <div class="geo-stat"><div class="label">Buildings</div><div class="value">${c.buildings ?? 0}</div></div>
        <div class="geo-stat"><div class="label">Landmarks</div><div class="value">${c.landmarks ?? 0}</div></div>
        <div class="geo-stat"><div class="label">Shops Mapped</div><div class="value">${c.shops ?? 0}</div></div>
        <div class="geo-stat"><div class="label">Signals / Stops</div><div class="value">${v.trafficInfrastructure?.signals ?? 0} / ${v.trafficInfrastructure?.busStops ?? 0}</div></div>
        <div class="geo-stat"><div class="label">Elevation Relief</div><div class="value">${v.elevation?.reliefM ?? '?'} m</div></div>
      </div>
      <div class="geo-legend">
        <div class="legend-item"><span class="swatch" style="background:#f59e0b"></span>Primary / Arterial</div>
        <div class="legend-item"><span class="swatch" style="background:#60a5fa"></span>One-way (OSM)</div>
        <div class="legend-item"><span class="swatch" style="background:#d946ef"></span>Flyover / Bridge</div>
        <div class="legend-item"><span class="swatch" style="background:#cbd5e1"></span>Secondary / Local</div>
        <div class="legend-item"><span class="swatch" style="background:#22c55e"></span>Parks / Bus Bays</div>
        <div class="legend-item"><span class="swatch" style="background:#ef4444"></span>Key Landmarks</div>
        <div class="legend-item"><span class="swatch" style="background:#38bdf8"></span>Official Ward 51/52</div>
        <div class="legend-item"><span class="swatch" style="background:#ffd13b"></span>Provisional Bounds</div>
      </div>
      <div class="landmark-buttons" id="landmark-focus-buttons"></div>
    `;
    this.root.appendChild(panel);

    const btnHost = panel.querySelector('#landmark-focus-buttons');
    const presets = [
      { id: 'overview', label: 'Full Map' },
      { id: 'cross_cut', label: 'Cross Cut Rd' },
      { id: 'central_bus', label: 'Central Bus Stand' },
      { id: 'town_bus', label: 'Town Bus Stand' },
      { id: 'rajaji', label: 'Rajaji Statue' },
      { id: 'power_house', label: 'Power House' }
    ];
    for (const p of presets) {
      const btn = document.createElement('button');
      btn.textContent = p.label;
      btn.addEventListener('click', () => onFocusLandmark(p.id));
      btnHost.appendChild(btn);
    }

    const attrib = document.createElement('div');
    attrib.className = 'osm-attrib';
    attrib.innerHTML = 'Data © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> contributors, ODbL 1.0';
    this.root.appendChild(attrib);

    this.coordsEl = document.createElement('div');
    this.coordsEl.className = 'coords-readout';
    this.coordsEl.textContent = 'Drag: Orbit · Scroll: Zoom · Right-Drag: Pan';
    this.root.appendChild(this.coordsEl);
  }

  setCoordsText(text) {
    if (this.coordsEl) this.coordsEl.textContent = text;
  }
}
