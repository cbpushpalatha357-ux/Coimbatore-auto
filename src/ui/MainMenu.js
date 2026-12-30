/**
 * MainMenu.js
 * Clean, game-forward title & settings overlay floating over live 3D Gandhipuram.
 */

export class MainMenu {
  constructor(root, { quality, timeOfDay, cash, tripsCompleted, onStart, onQualityChange, onTimeChange }) {
    this.el = document.createElement('div');
    this.el.className = 'main-menu';
    this.el.innerHTML = `
      <div class="menu-card">
        <div class="menu-kicker">REAL-WORLD GANDHIPURAM • OSM 1:1</div>
        <h1 class="menu-title">Coimbatore Auto Simulator</h1>
        <p class="menu-tamil">கோவை ஆட்டோ சிமுலேட்டர் · காந்திபுரம்</p>
        <div class="menu-stats">
          <span>💰 ₹${cash}</span>
          <span>🚕 ${tripsCompleted} Rides</span>
          <span>📍 Cross Cut Rd • Town &amp; Central Bus Stands</span>
        </div>
        <button id="btn-play" class="btn-play">DRIVE AUTO</button>
        <div class="menu-row">
          <label>Graphics
            <select id="sel-quality">
              <option value="low" ${quality === 'low' ? 'selected' : ''}>Low (i5 Integrated Best FPS)</option>
              <option value="medium" ${quality === 'medium' ? 'selected' : ''}>Medium (Balanced)</option>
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
          <b>W/S</b> Drive • <b>A/D</b> Steer • <b>Space</b> Brake • <b>C</b> Camera • <b>H</b> Horn • <b>L</b> Lights • <b>R</b> Road Snap
        </div>
      </div>
    `;
    root.appendChild(this.el);

    this.el.querySelector('#btn-play').addEventListener('click', () => onStart());
    this.el.querySelector('#sel-quality').addEventListener('change', (e) => onQualityChange(e.target.value));
    this.el.querySelector('#sel-time').addEventListener('change', (e) => onTimeChange(e.target.value));
  }

  updateStats(cash, tripsCompleted) {
    const stats = this.el.querySelector('.menu-stats');
    if (stats) {
      stats.innerHTML = `<span>💰 ₹${cash}</span><span>🚕 ${tripsCompleted} Rides</span><span>📍 Cross Cut Rd • Bus Stands</span>`;
    }
  }

  setVisible(visible) {
    this.el.classList.toggle('hidden', !visible);
  }
}
