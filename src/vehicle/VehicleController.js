/**
 * VehicleController.js
 * Keyboard bindings + Web Audio API synthesized Indian auto-rickshaw horn & subtle engine hum.
 */

export class VehicleController {
  constructor() {
    this.input = {
      throttle: false,
      brake: false,
      left: false,
      right: false,
      handbrake: false
    };
    this.muted = false;
    this.audioCtx = null;
    this.engineOsc = null;
    this.engineGain = null;
    this.hornTimer = null;
    this.onCameraToggle = null;
    this.onHeadlightToggle = null;
    this.onRespawn = null;
    this.onPause = null;
    this.enabled = false;

    this._onKeyDown = (e) => this._handleKey(e, true);
    this._onKeyUp = (e) => this._handleKey(e, false);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);
  }

  _ensureAudio() {
    if (this.audioCtx) {
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume().catch(() => {});
      return;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    try {
      this.audioCtx = new AC();
      this.engineOsc = this.audioCtx.createOscillator();
      this.engineOsc.type = 'sawtooth';
      this.engineOsc.frequency.value = 54;
      const filter = this.audioCtx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = 210;
      this.engineGain = this.audioCtx.createGain();
      this.engineGain.gain.value = 0.0;
      this.engineOsc.connect(filter);
      filter.connect(this.engineGain);
      this.engineGain.connect(this.audioCtx.destination);
      this.engineOsc.start();
    } catch {
      this.audioCtx = null;
    }
  }

  playHorn() {
    if (this.muted) return;
    this._ensureAudio();
    if (!this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    // Iconic dual-tone Indian auto horn (two quick honk harmonics!)
    for (const freq of [392, 494]) {
      const osc = this.audioCtx.createOscillator();
      const gain = this.audioCtx.createGain();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(freq, now);
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.08, now + 0.03);
      gain.gain.setValueAtTime(0.075, now + 0.24);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
      osc.connect(gain);
      gain.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + 0.36);
    }
  }

  playChime(success = true) {
    if (this.muted) return;
    this._ensureAudio();
    if (!this.audioCtx) return;
    const now = this.audioCtx.currentTime;
    const notes = success ? [523.25, 659.25, 783.99] : [440, 554.37];
    notes.forEach((f, idx) => {
      const osc = this.audioCtx.createOscillator();
      const g = this.audioCtx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, now + idx * 0.09);
      g.gain.setValueAtTime(0.001, now + idx * 0.09);
      g.gain.exponentialRampToValueAtTime(0.09, now + idx * 0.09 + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, now + idx * 0.09 + 0.26);
      osc.connect(g);
      g.connect(this.audioCtx.destination);
      osc.start(now + idx * 0.09);
      osc.stop(now + idx * 0.09 + 0.28);
    });
  }

  updateEngineAudio(speedAbs) {
    if (!this.audioCtx || !this.engineOsc || !this.engineGain) return;
    if (this.muted || !this.enabled) {
      this.engineGain.gain.setTargetAtTime(0.0, this.audioCtx.currentTime, 0.08);
      return;
    }
    const targetFreq = 46 + speedAbs * 5.2;
    const targetGain = 0.015 + Math.min(0.032, speedAbs * 0.0022);
    this.engineOsc.frequency.setTargetAtTime(targetFreq, this.audioCtx.currentTime, 0.08);
    this.engineGain.gain.setTargetAtTime(targetGain, this.audioCtx.currentTime, 0.08);
  }

  _handleKey(e, down) {
    const code = e.code;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(code)) {
      if (this.enabled) e.preventDefault();
    }
    if (down && code === 'KeyH' && this.enabled && !e.repeat) {
      this.playHorn();
    }
    if (down && code === 'KeyC' && this.enabled && !e.repeat && this.onCameraToggle) {
      this.onCameraToggle();
    }
    if (down && code === 'KeyL' && this.enabled && !e.repeat && this.onHeadlightToggle) {
      this.onHeadlightToggle();
    }
    if (down && code === 'KeyR' && this.enabled && !e.repeat && this.onRespawn) {
      this.onRespawn();
    }
    if (down && code === 'Escape' && !e.repeat && this.onPause) {
      this.onPause();
    }

    if (code === 'KeyW' || code === 'ArrowUp') this.input.throttle = down;
    if (code === 'KeyS' || code === 'ArrowDown') this.input.brake = down;
    if (code === 'KeyA' || code === 'ArrowLeft') this.input.left = down;
    if (code === 'KeyD' || code === 'ArrowRight') this.input.right = down;
    if (code === 'Space') this.input.handbrake = down;
  }

  dispose() {
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    if (this.audioCtx) this.audioCtx.close().catch(() => {});
  }
}
