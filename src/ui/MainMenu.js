/**
 * MainMenu.js
 * Clean, game-forward Golden-Hour Coimbatore Auto title lockup floating over live 3D Gandhipuram.
 * Supports data-start="true", Enter/Space start handshake, and zero backdrop-filter over WebGL.
 */

export class MainMenu {
  constructor(root, { quality, timeOfDay, cash, tripsCompleted, onStart, onQualityChange, onTimeChange }) {
    this.onStart = onStart;
    this.el = document.createElement('div');
    this.el.className = 'main-menu';
    this.el.innerHTML = `
      <div class="menu-card">
        <div class="menu-emblem" aria-hidden="true">
          <svg viewBox="0 0 120 56" width="120" height="56">
            <rect x="6" y="6" width="108" height="44" rx="10" fill="#18120c" stroke="#facc15" stroke-width="3"/>
            <path d="M22,38 L22,22 Q22,14 34,14 L78,14 Q94,14 98,28 L98,38 Z" fill="#facc15"/>
            <rect x="30" y="19" width="24" height="12" rx="2" fill="#1e293b"/>
            <rect x="60" y="19" width="22" height="12" rx="2" fill="#1e293b"/>
            <rect x="20" y="32" width="80" height="6" fill="#18181b"/>
            <circle cx="34" cy="40" r="6" fill="#18181b" stroke="#fef3c7" stroke-width="2"/>
            <circle cx="86" cy="40" r="6" fill="#18181b" stroke="#fef3c7" stroke-width="2"/>
          </svg>
        </div>
        <h1 class="menu-title">Coimbatore Auto</h1>
        <p class="menu-tamil">கோவை ஆட்டோ · காந்திபுரம்</p>
        <div class="menu-stats">
          <span>₹${cash}</span>
          <span>${tripsCompleted} Rides</span>
          <span>Gandhipuram 1:1</span>
        </div>
        <button id="btn-play" class="btn-play" data-start="true">DRIVE AUTO</button>
        <div class="menu-row">
          <label>Graphics
            <select id="sel-quality">
              <option value="low" ${quality === 'low' ? 'selected' : ''}>Low (Best FPS)</option>
              <option value="medium" ${quality === 'medium' ? 'selected' : ''}>Medium (Balanced)</option>
              <option value="high" ${quality === 'high' ? 'selected' : ''}>High (Crowded)</option>
            </select>
          </label>
          <label>Time
            <select id="sel-time">
              <option value="golden" ${timeOfDay === 'golden' ? 'selected' : ''}>Golden Hour</option>
              <option value="morning" ${timeOfDay === 'morning' ? 'selected' : ''}>Morning</option>
              <option value="afternoon" ${timeOfDay === 'afternoon' ? 'selected' : ''}>Afternoon</option>
              <option value="evening" ${timeOfDay === 'evening' ? 'selected' : ''}>Evening</option>
              <option value="night" ${timeOfDay === 'night' ? 'selected' : ''}>Night</option>
            </select>
          </label>
        </div>
        <div class="menu-controls-hint">
          WASD Drive · Space Brake · C View · H Horn · L Lights · R Snap
        </div>
      </div>
    `;
    root.appendChild(this.el);

    this.playBtn = this.el.querySelector('#btn-play');
    this.playBtn.addEventListener('click', (e) => {
      e.currentTarget.blur();
      onStart();
    });
    this.el.querySelector('#sel-quality').addEventListener('change', (e) => onQualityChange(e.target.value));
    this.el.querySelector('#sel-time').addEventListener('change', (e) => onTimeChange(e.target.value));

    this._onKeyStart = (e) => {
      if (this.el.classList.contains('hidden')) return;
      if (e.code === 'Enter' || e.code === 'Space') {
        e.preventDefault();
        onStart();
      }
    };
    window.addEventListener('keydown', this._onKeyStart);
  }

  updateStats(cash, tripsCompleted) {
    const stats = this.el.querySelector('.menu-stats');
    if (stats) {
      stats.innerHTML = `<span>₹${Math.round(cash)}</span><span>${tripsCompleted} Rides</span><span>Gandhipuram 1:1</span>`;
    }
  }

  setVisible(visible) {
    this.el.classList.toggle('hidden', !visible);
  }
}
