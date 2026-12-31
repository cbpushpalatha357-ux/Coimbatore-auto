/**
 * TrafficSignalController.js
 * Single source of truth for Gandhipuram intersection signal phases.
 * Drives BOTH the glowing 3D signal lamps in StreetPropGenerator AND
 * smooth stop-line braking / green-wave movement in TrafficAI.
 * Pure JS (zero DOM/Three deps) so it can be unit-tested cleanly via node:test.
 */

const CYCLE_SEC = 20.0;
const GREEN_END = 8.5;
const AMBER_END = 10.2;

export class TrafficSignalController {
  constructor(trafficNodes = []) {
    this.signals = (trafficNodes || [])
      .filter((n) => n.type === 'traffic_signals' && Array.isArray(n.pos))
      .map((n, idx) => ({
        idx,
        x: n.pos[0],
        z: n.pos[1],
        offset: (idx * 3.7) % CYCLE_SEC
      }));
  }

  /**
   * Returns lamp color state for a given signal index and axis ('ns' or 'ew').
   * Returns 'green' | 'amber' | 'red'.
   */
  getAxisState(signalIdx, axis, elapsedSec) {
    const sig = this.signals[signalIdx];
    if (!sig) return 'green';
    const t = (elapsedSec + sig.offset) % CYCLE_SEC;
    if (axis === 'ns') {
      if (t < GREEN_END) return 'green';
      if (t < AMBER_END) return 'amber';
      return 'red';
    }
    // EW axis runs opposite phase for smooth conflict-free cross traffic
    const shifted = (t + CYCLE_SEC * 0.5) % CYCLE_SEC;
    if (shifted < GREEN_END) return 'green';
    if (shifted < AMBER_END) return 'amber';
    return 'red';
  }

  /**
   * Checks whether an approaching AI vehicle along `edge` at distance `t`
   * should slow/stop for a nearby red/amber signal right ahead.
   */
  shouldStopAtSignal(edge, t, elapsedSec, lookAheadM = 16) {
    if (!this.signals.length) return false;
    const vx = edge.ax + edge.dx * t;
    const vz = edge.az + edge.dz * t;
    const axis = Math.abs(edge.dx) >= Math.abs(edge.dz) ? 'ew' : 'ns';

    for (let i = 0; i < this.signals.length; i++) {
      const s = this.signals[i];
      const dx = s.x - vx;
      const dz = s.z - vz;
      const d2 = dx * dx + dz * dz;
      if (d2 > lookAheadM * lookAheadM || d2 < 9) continue; // already inside box? clear it!
      const ahead = dx * edge.dx + dz * edge.dz;
      const lat = Math.abs(-dx * edge.dz + dz * edge.dx);
      // Only stop when signal is strictly ahead in front of stop line (4..lookAheadM) and close to corridor
      if (ahead >= 4 && ahead <= lookAheadM && lat < 11) {
        const state = this.getAxisState(i, axis, elapsedSec);
        if (state === 'red' || state === 'amber') {
          return true;
        }
      }
    }
    return false;
  }
}
