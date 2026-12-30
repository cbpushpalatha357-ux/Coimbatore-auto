/**
 * GameHUD.js
 * Clean driving HUD + live real-road OSM minimap for Coimbatore Auto Simulator.
 */

export class GameHUD {
  constructor(root, roads, { onMenuClick, onCameraClick, onLightClick, onMuteClick }) {
    this.root = root;
    this.roads = roads.filter((r) => !r.bridge && r.layer <= 0);
    this.toastTimer = null;

    this.el = document.createElement('div');
    this.el.className = 'game-hud hidden';
    this.el.innerHTML = `
      <div class="hud-top-left">
        <div class="hud-street" id="hud-street">Cross Cut Road</div>
        <div class="hud-mission" id="hud-mission">
          <div class="mission-label" id="mission-label">PICKUP PASSENGER</div>
          <div class="mission-target" id="mission-target">Town Bus Stand</div>
          <div class="mission-dist" id="mission-dist">120 m</div>
        </div>
      </div>

      <div class="hud-top-right">
        <div class="hud-cash" id="hud-cash">₹120</div>
        <div class="hud-fps" id="hud-fps">60 FPS</div>
        <div class="hud-actions">
          <button id="hud-btn-cam" title="Switch Camera (C)">CAM</button>
          <button id="hud-btn-light" title="Headlights (L)">LIGHTS</button>
          <button id="hud-btn-mute" title="Toggle Sound">SFX</button>
          <button id="hud-btn-menu" title="Menu (Esc)">MENU</button>
        </div>
      </div>

      <div class="hud-minimap-wrap">
        <canvas id="minimap-canvas" width="170" height="170"></canvas>
      </div>

      <div class="hud-speed-wrap">
        <div class="speed-num" id="hud-speed">0</div>
        <div class="speed-meta">
          <span class="speed-unit">KM/H</span>
          <span class="gear-badge" id="hud-gear">N</span>
        </div>
        <div class="meter-line" id="hud-meter">METER: FREE</div>
      </div>

      <div class="hud-toast hidden" id="hud-toast"></div>

      <div class="hud-keys">
        <b>WASD</b> Drive &nbsp;<b>SPACE</b> Brake &nbsp;<b>C</b> Cam &nbsp;<b>H</b> Horn &nbsp;<b>L</b> Lights &nbsp;<b>R</b> Snap
      </div>

      <div class="osm-attrib">
        © <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>
      </div>
    `;
    root.appendChild(this.el);

    this.streetEl = this.el.querySelector('#hud-street');
    this.missionLabelEl = this.el.querySelector('#mission-label');
    this.missionTargetEl = this.el.querySelector('#mission-target');
    this.missionDistEl = this.el.querySelector('#mission-dist');
    this.missionCardEl = this.el.querySelector('#hud-mission');
    this.cashEl = this.el.querySelector('#hud-cash');
    this.fpsEl = this.el.querySelector('#hud-fps');
    this.speedEl = this.el.querySelector('#hud-speed');
    this.gearEl = this.el.querySelector('#hud-gear');
    this.meterEl = this.el.querySelector('#hud-meter');
    this.toastEl = this.el.querySelector('#hud-toast');
    this.minimapCanvas = this.el.querySelector('#minimap-canvas');
    this.mctx = this.minimapCanvas.getContext('2d');

    this.el.querySelector('#hud-btn-menu').addEventListener('click', onMenuClick);
    this.el.querySelector('#hud-btn-cam').addEventListener('click', onCameraClick);
    this.el.querySelector('#hud-btn-light').addEventListener('click', onLightClick);
    this.el.querySelector('#hud-btn-mute').addEventListener('click', (e) => {
      const muted = onMuteClick();
      e.currentTarget.textContent = muted ? 'MUTE' : 'SFX';
    });
  }

  setVisible(visible) {
    this.el.classList.toggle('hidden', !visible);
  }

  showToast(message, accent = '#22c55e') {
    this.toastEl.textContent = message;
    this.toastEl.style.borderColor = accent;
    this.toastEl.classList.remove('hidden');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => this.toastEl.classList.add('hidden'), 3200);
  }

  update({ vehicle, roadName, mission, cash, fps, target }) {
    this.streetEl.textContent = roadName || 'Gandhipuram';
    this.cashEl.textContent = `₹${cash}`;
    this.fpsEl.textContent = `${fps} FPS`;
    this.speedEl.textContent = `${vehicle.getSpeedKmh()}`;
    this.gearEl.textContent = vehicle.getGear();

    if (mission.state === 'carrying') {
      this.missionCardEl.classList.add('carrying');
      this.missionLabelEl.textContent = 'DROP OFF PASSENGER';
      this.meterEl.textContent = `METER: ₹${mission.meterFare}`;
    } else {
      this.missionCardEl.classList.remove('carrying');
      this.missionLabelEl.textContent = 'PICKUP PASSENGER';
      this.meterEl.textContent = 'METER: FREE';
    }
    this.missionTargetEl.textContent = `${mission.targetName} · ${mission.targetTa}`;
    this.missionDistEl.textContent = `${mission.distanceM} m`;

    this._drawMinimap(vehicle, mission, target);
  }

  _drawMinimap(vehicle, mission, target) {
    const ctx = this.mctx;
    const W = this.minimapCanvas.width;
    const H = this.minimapCanvas.height;
    const cx = W * 0.5;
    const cy = H * 0.5;
    const scale = 0.24; // pixels per metre (~700 m across)

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = 'rgba(11, 18, 28, 0.88)';
    ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(cx, cy);

    // Draw real Gandhipuram road segments around the player
    for (const r of this.roads) {
      const pts = r.points;
      if (pts.length < 2) continue;
      // Quick distance skip
      const px = pts[0][0] - vehicle.x;
      const pz = pts[0][1] - vehicle.z;
      if (Math.abs(px) > 550 && Math.abs(pz) > 550) continue;

      ctx.strokeStyle =
        r.priority >= 7 ? '#cbd5e1' : r.priority >= 5 ? '#7c8ea3' : 'rgba(100,116,139,0.5)';
      ctx.lineWidth = r.priority >= 7 ? 2.4 : r.priority >= 5 ? 1.5 : 0.9;
      ctx.beginPath();
      for (let i = 0; i < pts.length; i++) {
        const sx = (pts[i][0] - vehicle.x) * scale;
        const sy = (pts[i][1] - vehicle.z) * scale;
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }

    // Active pickup / drop-off marker (clamped to rim so direction is always clear!)
    if (target) {
      let tx = (target.x - vehicle.x) * scale;
      let ty = (target.z - vehicle.z) * scale;
      const maxR = W * 0.44;
      const d = Math.hypot(tx, ty);
      if (d > maxR) {
        tx = (tx / d) * maxR;
        ty = (ty / d) * maxR;
      }
      ctx.fillStyle = mission.state === 'carrying' ? '#f59e0b' : '#22c55e';
      ctx.beginPath();
      ctx.arc(tx, ty, 5.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
    }

    // Player yellow auto chevron
    ctx.rotate(-vehicle.heading);
    ctx.fillStyle = '#facc15';
    ctx.beginPath();
    ctx.moveTo(0, -7);
    ctx.lineTo(5, 5.5);
    ctx.lineTo(0, 2.5);
    ctx.lineTo(-5, 5.5);
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = '#111827';
    ctx.lineWidth = 1.2;
    ctx.stroke();

    ctx.restore();

    // Rim & N indicator
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(1, 1, W - 2, H - 2);
    ctx.fillStyle = '#facc15';
    ctx.font = 'bold 10px Segoe UI, sans-serif';
    ctx.fillText('N', cx - 3, 12);
  }
}
