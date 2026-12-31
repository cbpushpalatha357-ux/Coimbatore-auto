/**
 * CockpitOverlay.js
 * Signature Mumbai-Auto-style First-Person Coimbatore Auto-Rickshaw Cockpit:
 *   - Black canopy brow & angled A-pillars framing an unobstructed windshield
 *   - Lush orange/gold marigold flower toran + hanging nimbu-mirchi charm on the right
 *   - Left glowing red digital fare meter housing
 *   - Center vintage analog speedometer dial with live rotating needle + mini clock
 *   - Right mini GPS preview + Tamil slogan plaque ("வாழ்க வளமுடன்") + tiny deity sticker
 *   - Animated driver hands gripping the black handlebar that steer with A/D input
 */

function buildMarigoldGarlandSVG() {
  const flowers = [];
  const count = 31;
  for (let i = 0; i < count; i++) {
    const t = i / (count - 1);
    const x = 40 + t * 1200;
    const droop = Math.sin(t * Math.PI) * 32;
    const y = 30 + droop;
    const col = i % 3 === 0 ? '#dc2626' : i % 3 === 1 ? '#f59e0b' : '#ea580c';
    const r = i % 2 === 0 ? 22 : 18;
    // Hanging green mango leaf toran
    if (i % 2 === 0) {
      flowers.push(`<path d="M${x - 9},${y + 2} Q${x},${y + 52} ${x + 9},${y + 2} Z" fill="#15803d" stroke="#052e16" stroke-width="1"/>`);
    }
    // Layered ruffled marigold blossom
    flowers.push(`
      <circle cx="${x}" cy="${y}" r="${r}" fill="${col}" stroke="#7c2d12" stroke-width="1.2"/>
      <circle cx="${x - 4}" cy="${y - 4}" r="${r * 0.65}" fill="#fbbf24" opacity="0.65"/>
      <circle cx="${x + 3}" cy="${y + 2}" r="${r * 0.45}" fill="#f97316" opacity="0.8"/>
      <circle cx="${x}" cy="${y}" r="${r * 0.24}" fill="#9a3412"/>
    `);
  }
  return flowers.join('');
}

function buildSpeedTicksSVG() {
  const ticks = [];
  for (let i = 0; i <= 6; i++) {
    const km = i * 10;
    const deg = -125 + (i / 6) * 250;
    const rad = (deg - 90) * (Math.PI / 180);
    const x1 = 50 + Math.cos(rad) * 36;
    const y1 = 50 + Math.sin(rad) * 36;
    const x2 = 50 + Math.cos(rad) * 43;
    const y2 = 50 + Math.sin(rad) * 43;
    const tx = 50 + Math.cos(rad) * 27;
    const ty = 50 + Math.sin(rad) * 27 + 3;
    ticks.push(`
      <line x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}" stroke="${km >= 50 ? '#ef4444' : '#f8fafc'}" stroke-width="2.4"/>
      <text x="${tx.toFixed(1)}" y="${ty.toFixed(1)}" fill="#e2e8f0" font-size="8.5" font-weight="800" text-anchor="middle">${km}</text>
    `);
  }
  return ticks.join('');
}

export class CockpitOverlay {
  constructor(root) {
    this.el = document.createElement('div');
    this.el.className = 'auto-cockpit hidden';
    this.el.innerHTML = `
      <div class="cockpit-shaker" id="cockpit-shaker">
        <!-- Upper Black Canopy Frame + Marigold Toran + Hanging Nimbu-Mirchi -->
        <svg class="cockpit-top-svg" viewBox="0 0 1280 220" preserveAspectRatio="xMidYMin slice" aria-hidden="true">
          <defs>
            <linearGradient id="canopyGrad" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stop-color="#0d0d10"/>
              <stop offset="100%" stop-color="#221e1a"/>
            </linearGradient>
          </defs>
          <!-- Top canopy header -->
          <path d="M0,0 L1280,0 L1280,58 Q640,18 0,58 Z" fill="url(#canopyGrad)"/>
          <!-- Side garland drapes -->
          <path d="M90,42 Q320,96 640,56 Q960,96 1190,42" fill="none" stroke="#92400e" stroke-width="4"/>
          <g id="cockpit-garland">${buildMarigoldGarlandSVG()}</g>
          <!-- Hanging Nimbu-Mirchi (lemon & green chili charm) on right -->
          <g id="cockpit-charm" transform="translate(1010, 62)">
            <line x1="0" y1="0" x2="0" y2="108" stroke="#1c1917" stroke-width="2.2"/>
            <path d="M0,30 Q-14,48 -6,76 Q0,64 0,30" fill="#16a34a" stroke="#052e16" stroke-width="1"/>
            <path d="M0,36 Q15,52 6,80 Q0,68 0,36" fill="#15803d" stroke="#052e16" stroke-width="1"/>
            <path d="M0,48 Q-12,68 -2,92 Q2,78 0,48" fill="#16a34a" stroke="#052e16" stroke-width="1"/>
            <circle cx="0" cy="70" r="10.5" fill="#fde047" stroke="#a16207" stroke-width="1.3"/>
            <circle cx="-3" cy="67" r="3.2" fill="#fef9c3" opacity="0.7"/>
            <circle cx="0" cy="96" r="5" fill="#18181b"/>
          </g>
        </svg>

        <!-- Windshield A-Pillars -->
        <div class="cockpit-pillar-left"></div>
        <div class="cockpit-pillar-right"></div>

        <!-- Subtle wiper blade -->
        <div class="cockpit-wiper" id="cockpit-wiper"></div>

        <!-- Lower Auto Dashboard, Analog Dial, Red Digital Fare Meter & Steering Hands -->
        <div class="cockpit-dash">
          <!-- Warm curved black/yellow dashboard cowl -->
          <div class="dash-cowl">
            <!-- Left Digital Auto Fare Meter Box -->
            <div class="dash-meter-box">
              <div class="meter-flag-strip"></div>
              <div class="meter-top-label">FARE ₹</div>
              <div class="meter-digits" id="cockpit-meter-val">--</div>
              <div class="meter-sub-label" id="cockpit-meter-state">VACANT</div>
            </div>

            <!-- Small Tamil Plate / Switch Strip -->
            <div class="dash-switch-plate">
              <span class="switch-dot red"></span>
              <span class="switch-dot green"></span>
              <span class="switch-label">TN-38</span>
            </div>

            <!-- Center Analog Speedometer Dial -->
            <div class="dash-speedo-wrap">
              <svg class="dash-speedo-svg" viewBox="0 0 100 100" aria-hidden="true">
                <circle cx="50" cy="50" r="47" fill="#0f172a" stroke="#cbd5e1" stroke-width="4.5"/>
                <circle cx="50" cy="50" r="42" fill="#111827"/>
                ${buildSpeedTicksSVG()}
                <text x="50" y="68" fill="#fde047" font-size="7.5" font-weight="800" text-anchor="middle">KM/H</text>
                <g id="cockpit-needle" transform="rotate(-125 50 50)">
                  <line x1="50" y1="54" x2="50" y2="14" stroke="#ef4444" stroke-width="3.2" stroke-linecap="round"/>
                </g>
                <circle cx="50" cy="50" r="6" fill="#e2e8f0" stroke="#0f172a" stroke-width="2"/>
              </svg>
              <div class="dash-clock-badge" id="cockpit-clock">10:30</div>
            </div>

            <!-- Mini Nav Display Card -->
            <div class="dash-mini-gps">
              <div class="mini-gps-screen">
                <div class="mini-gps-road"></div>
                <div class="mini-gps-arrow"></div>
              </div>
            </div>

            <!-- Right Coimbatore Blessing Card (mirrors Mumbai Auto's dash card) -->
            <div class="dash-slogan-card">
              <div class="slogan-ta">வாழ்க வளமுடன்</div>
              <div class="slogan-en">DRIVE SAFE • CBE</div>
            </div>
          </div>

          <!-- Steering Handlebar + Driver Hands -->
          <div class="cockpit-handle-rig" id="cockpit-handle-rig">
            <div class="handle-bar-tube"></div>
            <div class="handle-stem"></div>
            <div class="driver-hand left">
              <div class="driver-wrist left"></div>
              <div class="hand-knuckles"></div>
            </div>
            <div class="driver-hand right">
              <div class="driver-wrist right"></div>
              <div class="hand-knuckles"></div>
            </div>
          </div>
        </div>
      </div>
    `;
    root.appendChild(this.el);

    this.shakerEl = this.el.querySelector('#cockpit-shaker');
    this.handleEl = this.el.querySelector('#cockpit-handle-rig');
    this.needleEl = this.el.querySelector('#cockpit-needle');
    this.meterValEl = this.el.querySelector('#cockpit-meter-val');
    this.meterStateEl = this.el.querySelector('#cockpit-meter-state');
    this.clockEl = this.el.querySelector('#cockpit-clock');
    this.charmEl = this.el.querySelector('#cockpit-charm');
    this.garlandEl = this.el.querySelector('#cockpit-garland');
  }

  setVisible(visible) {
    this.el.classList.toggle('hidden', !visible);
  }

  update({ speedKmh, steerAngle, fare, carrying, clockStr, elapsedSec, bumped }) {
    // Rotate analog speedometer needle (-125° at 0 km/h to +125° at 60 km/h)
    const clamped = Math.max(0, Math.min(60, speedKmh));
    const deg = -125 + (clamped / 60) * 250;
    this.needleEl.setAttribute('transform', `rotate(${deg.toFixed(1)} 50 50)`);

    // Steer handlebar + hands smoothly with input angle
    const steerDeg = -steerAngle * 24;
    this.handleEl.style.transform = `translateX(-50%) rotate(${steerDeg.toFixed(2)}deg)`;

    // Fare meter box update
    if (carrying) {
      this.meterValEl.textContent = String(Math.round(fare));
      this.meterStateEl.textContent = 'HIRED';
      this.meterStateEl.classList.add('hired');
    } else {
      this.meterValEl.textContent = '00';
      this.meterStateEl.textContent = 'FOR HIRE';
      this.meterStateEl.classList.remove('hired');
    }

    if (clockStr) this.clockEl.textContent = clockStr;

    // Gentle engine vibration + charm pendulum sway + bump jolt
    const vibY = (speedKmh > 1 ? Math.sin(elapsedSec * 42) * Math.min(1.6, speedKmh * 0.03) : Math.sin(elapsedSec * 22) * 0.35)
      + (bumped ? Math.sin(elapsedSec * 90) * 4.5 : 0);
    const vibX = bumped ? Math.cos(elapsedSec * 80) * 3.0 : 0;
    this.shakerEl.style.transform = `translate3d(${vibX.toFixed(1)}px, ${vibY.toFixed(1)}px, 0)`;

    const sway = Math.sin(elapsedSec * 2.6) * 2.5 + steerAngle * 14;
    this.charmEl.setAttribute('transform', `translate(1010, 62) rotate(${sway.toFixed(1)})`);
    const gSway = Math.sin(elapsedSec * 1.9) * 1.2 + steerAngle * 2.2;
    this.garlandEl.setAttribute('transform', `translate(${gSway.toFixed(1)}, 0)`);
  }
}
