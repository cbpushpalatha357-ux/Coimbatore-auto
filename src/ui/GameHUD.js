/**
 * GameHUD.js
 * Mumbai-Auto-inspired HUD tailored authentically for Gandhipuram, Coimbatore:
 *   - Top-Left: cash (₹), shift clock, amber countdown + circular warm sepia OSM minimap
 *     with live yellow route polyline & red player arrow.
 *   - Top-Center: rounded pill banner showing passenger/destination (Tamil + English) & distance
 *     (turns bright yellow "Pick up [Name]" when near pickup).
 *   - Top-Right: passenger mood bar + live fare pill (while carrying) + compact icon controls.
 *   - Bottom-Left: speed (km/h) + current road in Tamil + English.
 *   - Bottom-Center: "Hold W to go" prompt (until moving) + live dialogue subtitle strip.
 */

import { getTamilRoadName } from '../missions/DialogueBank.js';

export class GameHUD {
  constructor(root, roads, { keyLocations = [], onMenuClick, onCameraClick, onLightClick, onMuteClick }) {
    this.root = root;
    this.roads = roads.filter((r) => !r.bridge && r.layer <= 0);
    this.keyLocations = keyLocations;
    this.toastTimer = null;
    this.hasMovedOnce = false;

    this.el = document.createElement('div');
    this.el.className = 'game-hud hidden';
    this.el.innerHTML = `
      <!-- Top-Left: Earnings, Shift Clock & Circular Sepia Minimap -->
      <div class="hud-top-left">
        <div class="hud-earnings-box">
          <div class="hud-cash" id="hud-cash">₹0</div>
          <div class="hud-time-row">
            <span id="hud-clock">10:30</span>
            <span class="hud-countdown" id="hud-countdown">8:22 left</span>
          </div>
        </div>
        <div class="hud-minimap-wrap">
          <canvas id="minimap-canvas" width="154" height="154"></canvas>
          <div class="minimap-compass" aria-hidden="true">▲</div>
        </div>
      </div>

      <!-- Top-Center: Passenger / Destination Pill Banner -->
      <div class="hud-top-center">
        <div class="hud-nav-pill" id="hud-nav-pill">
          <span class="nav-pin" id="nav-pin">▲</span>
          <div class="nav-text">
            <div class="nav-title" id="nav-title">Karthik</div>
            <div class="nav-sub" id="nav-sub">₹35 to Town Bus Stand</div>
          </div>
          <div class="nav-dist" id="nav-dist">135 m</div>
        </div>
      </div>

      <!-- Top-Right: Passenger Mood + Live Fare + Compact Utility Controls -->
      <div class="hud-top-right">
        <div class="hud-fare-pill hidden" id="hud-fare-pill">
          <span class="mood-face" id="mood-face">☺</span>
          <div class="mood-track"><div class="mood-fill" id="mood-fill"></div></div>
          <span class="fare-live" id="hud-fare-live">₹25</span>
        </div>
        <div class="hud-actions">
          <button id="hud-btn-cam" title="Switch Camera (C)" tabindex="-1">CAM</button>
          <button id="hud-btn-light" title="Headlights (L)" tabindex="-1">LIGHT</button>
          <button id="hud-btn-mute" title="Toggle Sound" tabindex="-1">SFX</button>
          <button id="hud-btn-menu" title="Menu (Esc)" tabindex="-1">MENU</button>
        </div>
      </div>

      <!-- Bottom-Left: Speedometer Numeral & Tamil/English Street Name -->
      <div class="hud-bottom-left">
        <div class="speed-block">
          <span class="speed-num" id="hud-speed">0</span>
          <span class="speed-unit">km/h</span>
        </div>
        <div class="street-block">
          <div class="street-ta" id="hud-street-ta">கிராஸ் கட் சாலை</div>
          <div class="street-en" id="hud-street-en">Cross Cut Road</div>
        </div>
      </div>

      <!-- Bottom-Center: Hold W Prompt + Live Dialogue Subtitles -->
      <div class="hud-bottom-center">
        <div class="hud-go-pill" id="hud-go-pill">Hold W to go</div>
        <div class="hud-subtitle" id="hud-subtitle">
          <div class="sub-speaker hidden" id="sub-speaker"></div>
          <div class="sub-line" id="sub-line">Evening rush near Cross Cut Road. One smooth ride without a bump earns ₹20 more.</div>
        </div>
      </div>

      <div class="hud-toast hidden" id="hud-toast"></div>

      <!-- Mobile / Touch Driving Controls (auto-shown on phones & narrow touchscreens) -->
      <div class="touch-controls" id="touch-controls" aria-label="Touch driving controls">
        <div class="touch-cluster touch-left">
          <button class="touch-btn" id="touch-btn-left" type="button" aria-label="Steer Left">◀</button>
          <button class="touch-btn" id="touch-btn-right" type="button" aria-label="Steer Right">▶</button>
        </div>
        <div class="touch-cluster touch-right">
          <button class="touch-btn touch-horn" id="touch-btn-horn" type="button" aria-label="Horn">HORN</button>
          <button class="touch-btn touch-brake" id="touch-btn-brake" type="button" aria-label="Brake">BRK</button>
          <button class="touch-btn touch-gas" id="touch-btn-gas" type="button" aria-label="Accelerate">GAS</button>
        </div>
      </div>

      <div class="osm-attrib">
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>
      </div>
    `;
    root.appendChild(this.el);

    this.cashEl = this.el.querySelector('#hud-cash');
    this.clockEl = this.el.querySelector('#hud-clock');
    this.countdownEl = this.el.querySelector('#hud-countdown');
    this.navPillEl = this.el.querySelector('#hud-nav-pill');
    this.navTitleEl = this.el.querySelector('#nav-title');
    this.navSubEl = this.el.querySelector('#nav-sub');
    this.navDistEl = this.el.querySelector('#nav-dist');
    this.farePillEl = this.el.querySelector('#hud-fare-pill');
    this.moodFaceEl = this.el.querySelector('#mood-face');
    this.moodFillEl = this.el.querySelector('#mood-fill');
    this.fareLiveEl = this.el.querySelector('#hud-fare-live');
    this.speedEl = this.el.querySelector('#hud-speed');
    this.streetTaEl = this.el.querySelector('#hud-street-ta');
    this.streetEnEl = this.el.querySelector('#hud-street-en');
    this.goPillEl = this.el.querySelector('#hud-go-pill');
    this.subSpeakerEl = this.el.querySelector('#sub-speaker');
    this.subLineEl = this.el.querySelector('#sub-line');
    this.toastEl = this.el.querySelector('#hud-toast');
    this.minimapCanvas = this.el.querySelector('#minimap-canvas');
    this.mctx = this.minimapCanvas.getContext('2d');

    const blurClick = (fn) => (e) => {
      e.currentTarget.blur();
      fn(e);
    };
    this.el.querySelector('#hud-btn-menu').addEventListener('click', blurClick(onMenuClick));
    this.el.querySelector('#hud-btn-cam').addEventListener('click', blurClick(onCameraClick));
    this.el.querySelector('#hud-btn-light').addEventListener('click', blurClick(onLightClick));
    this.el.querySelector('#hud-btn-mute').addEventListener('click', blurClick((e) => {
      const muted = onMuteClick();
      e.currentTarget.textContent = muted ? 'MUTE' : 'SFX';
    }));
  }

  setVisible(visible) {
    this.el.classList.toggle('hidden', !visible);
  }

  bindTouchControls(controller) {
    const bindHold = (id, key) => {
      const btn = this.el.querySelector(id);
      if (!btn) return;
      const on = (e) => {
        e.preventDefault();
        controller.input[key] = true;
        btn.classList.add('active');
      };
      const off = (e) => {
        e.preventDefault();
        controller.input[key] = false;
        btn.classList.remove('active');
      };
      btn.addEventListener('pointerdown', on);
      btn.addEventListener('pointerup', off);
      btn.addEventListener('pointercancel', off);
      btn.addEventListener('pointerleave', off);
    };
    bindHold('#touch-btn-left', 'left');
    bindHold('#touch-btn-right', 'right');
    bindHold('#touch-btn-gas', 'throttle');
    bindHold('#touch-btn-brake', 'brake');
    const hornBtn = this.el.querySelector('#touch-btn-horn');
    if (hornBtn) {
      hornBtn.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        controller.playHorn();
        hornBtn.classList.add('active');
      });
      const rel = () => hornBtn.classList.remove('active');
      hornBtn.addEventListener('pointerup', rel);
      hornBtn.addEventListener('pointercancel', rel);
      hornBtn.addEventListener('pointerleave', rel);
    }
  }

  showToast(message, accent = '#22c55e') {
    this.toastEl.textContent = message;
    this.toastEl.style.borderColor = accent;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), 3000);
  }

  update({ vehicle, roadName, mission, cash, target }) {
    const kmh = vehicle.getSpeedKmh();
    if (kmh > 3) this.hasMovedOnce = true;

    this.cashEl.textContent = `₹${Math.round(cash)}`;
    this.clockEl.textContent = mission.clockStr || '10:30';
    this.countdownEl.textContent = mission.countdownStr || '8:22 left';
    this.speedEl.textContent = String(kmh);

    const cleanRoad = roadName || 'Cross Cut Road';
    this.streetEnEl.textContent = cleanRoad;
    this.streetTaEl.textContent = getTamilRoadName(cleanRoad);

    // Hide "Hold W to go" once player accelerates
    this.goPillEl.classList.toggle('hidden', this.hasMovedOnce || kmh > 1);

    // Top-center banner matching Mumbai Auto style
    const distLabel = mission.distanceM >= 1000
      ? `${(mission.distanceM / 1000).toFixed(1)} km`
      : `${mission.distanceM} m`;

    if (mission.state === 'carrying') {
      this.navPillEl.className = 'hud-nav-pill carrying';
      this.navTitleEl.textContent = mission.targetTa || mission.targetName;
      this.navSubEl.textContent = mission.targetName;
      this.navDistEl.textContent = distLabel;

      this.farePillEl.classList.remove('hidden');
      this.fareLiveEl.textContent = `₹${Math.round(mission.meterFare)}`;
      this.moodFillEl.style.width = `${mission.mood}%`;
      if (mission.mood >= 70) {
        this.moodFillEl.style.background = '#22c55e';
        this.moodFaceEl.textContent = '☺';
      } else if (mission.mood >= 40) {
        this.moodFillEl.style.background = '#f59e0b';
        this.moodFaceEl.textContent = '😐';
      } else {
        this.moodFillEl.style.background = '#ef4444';
        this.moodFaceEl.textContent = '☹';
      }
    } else {
      const atPickup = mission.crowDistM < 28;
      this.navPillEl.className = atPickup ? 'hud-nav-pill pickup-near' : 'hud-nav-pill';
      this.navTitleEl.textContent = atPickup
        ? `Pick up ${mission.passengerName}`
        : mission.passengerName;
      this.navSubEl.textContent = atPickup
        ? `Stop near marker · ₹${mission.estFare} to ${mission.dropoffName}`
        : `₹${mission.estFare} to ${mission.dropoffName}`;
      this.navDistEl.textContent = distLabel;
      this.farePillEl.classList.add('hidden');
    }

    // Live dialogue subtitles
    if (mission.subtitle) {
      this.subLineEl.textContent = mission.subtitle;
      if (mission.subtitleSpeaker) {
        this.subSpeakerEl.textContent = mission.subtitleSpeaker;
        this.subSpeakerEl.classList.remove('hidden');
      } else {
        this.subSpeakerEl.classList.add('hidden');
      }
    }

    this._drawMinimap(vehicle, mission, target);
  }

  _drawMinimap(vehicle, mission, target) {
    const ctx = this.mctx;
    const W = this.minimapCanvas.width;
    const H = this.minimapCanvas.height;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const R = W * 0.48;
    const scale = 0.25;

    ctx.clearRect(0, 0, W, H);

    // Circular clip with deep-emerald Gandhipuram schematic map base
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    ctx.fillStyle = '#0a4c30';
    ctx.fillRect(0, 0, W, H);

    // Subtle schematic grid rings for crisp geographic orientation
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(cx, cy, R * 0.42, 0, Math.PI * 2);
    ctx.arc(cx, cy, R * 0.74, 0, Math.PI * 2);
    ctx.stroke();

    ctx.translate(cx, cy);
    // Rotate minimap so player's heading is UP
    ctx.rotate(vehicle.heading);

    // Draw dark-green road casing pass first so white arteries read super cleanly
    for (const r of this.roads) {
      const pts = r.points;
      if (pts.length < 2) continue;
      const px = pts[0][0] - vehicle.x;
      const pz = pts[0][1] - vehicle.z;
      if (Math.abs(px) > 640 && Math.abs(pz) > 640) continue;

      ctx.strokeStyle = '#052b1b';
      ctx.lineWidth = r.priority >= 7 ? 7.2 : r.priority >= 5 ? 4.8 : 2.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const sx = (pts[i][0] - vehicle.x) * scale;
        const sy = (pts[i][1] - vehicle.z) * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Crisp wide white structured arterial roads matching user's emerald map
    for (const r of this.roads) {
      const pts = r.points;
      if (pts.length < 2) continue;
      const px = pts[0][0] - vehicle.x;
      const pz = pts[0][1] - vehicle.z;
      if (Math.abs(px) > 640 && Math.abs(pz) > 640) continue;

      ctx.strokeStyle = r.priority >= 7 ? '#f8fafc' : r.priority >= 5 ? '#e2f1ea' : '#9ed1ba';
      ctx.lineWidth = r.priority >= 7 ? 4.8 : r.priority >= 5 ? 3.0 : 1.6;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const sx = (pts[i][0] - vehicle.x) * scale;
        const sy = (pts[i][1] - vehicle.z) * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Active A* road route polyline in bold gold
    const route = mission.routePoints;
    if (route && route.length >= 2) {
      ctx.strokeStyle = '#052b1b';
      ctx.lineWidth = 6.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      route.forEach(([rx, rz], i) => {
        const sx = (rx - vehicle.x) * scale;
        const sy = (rz - vehicle.z) * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();

      ctx.strokeStyle = '#facc15';
      ctx.lineWidth = 3.8;
      ctx.beginPath();
      route.forEach(([rx, rz], i) => {
        const sx = (rx - vehicle.x) * scale;
        const sy = (rz - vehicle.z) * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      });
      ctx.stroke();
    }

    // Subtle landmark dots & short upright labels
    if (this.keyLocations && this.keyLocations.length > 0) {
      ctx.font = 'bold 7.5px "Segoe UI", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'top';
      for (const loc of this.keyLocations) {
        const lx = (loc.x - vehicle.x) * scale;
        const ly = (loc.z - vehicle.z) * scale;
        if (lx * lx + ly * ly > (R - 24) * (R - 24)) continue;
        const shortName = String(loc.name || '')
          .replace(/Gandhipuram\s*/i, '')
          .replace(/\s*Stand/i, '')
          .replace(/\s*Area/i, '')
          .trim()
          .slice(0, 12);
        if (!shortName) continue;
        ctx.save();
        ctx.translate(lx, ly);
        ctx.rotate(-vehicle.heading);
        ctx.fillStyle = '#fef08a';
        ctx.beginPath();
        ctx.arc(0, 0, 2.2, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(5, 43, 27, 0.82)';
        ctx.fillText(shortName, 0.6, 3.6);
        ctx.fillStyle = '#ffffff';
        ctx.fillText(shortName, 0, 3);
        ctx.restore();
      }
    }

    // Active pickup / drop-off pin
    if (target) {
      const dx = (target.x - vehicle.x) * scale;
      const dy = (target.z - vehicle.z) * scale;
      const d = Math.hypot(dx, dy);
      const maxD = R - 10;
      const tx = d > maxD ? (dx / d) * maxD : dx;
      const ty = d > maxD ? (dy / d) * maxD : dy;

      ctx.fillStyle = mission.state === 'carrying' ? '#22c55e' : '#ef4444';
      ctx.beginPath();
      ctx.arc(tx, ty, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      ctx.stroke();
    }

    ctx.restore();

    // Red player triangle arrow always pointing UP (heading-up radar)
    ctx.save();
    ctx.translate(cx, cy);
    ctx.fillStyle = '#facc15';
    ctx.strokeStyle = '#052b1b';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.moveTo(0, -9);
    ctx.lineTo(6.5, 7);
    ctx.lineTo(0, 3.5);
    ctx.lineTo(-6.5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    ctx.restore();

    // Crisp outer emerald-and-white border ring
    ctx.strokeStyle = '#052b1b';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 1, 0, Math.PI * 2);
    ctx.stroke();
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, R - 4, 0, Math.PI * 2);
    ctx.stroke();
  }
}
