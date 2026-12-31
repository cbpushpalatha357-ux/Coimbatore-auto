/**
 * SaveSystem.js
 * Persists player cash earnings, completed trips, distance driven, and graphics preset.
 */

const STORAGE_KEY = 'coimbatore_auto_sim_save_v1';

const DEFAULT_SAVE = {
  cash: 120,
  tripsCompleted: 0,
  totalDistanceM: 0,
  quality: 'medium',
  timeOfDay: 'golden'
};

export class SaveSystem {
  constructor() {
    this.data = this._load();
  }

  _load() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { ...DEFAULT_SAVE };
      return { ...DEFAULT_SAVE, ...JSON.parse(raw) };
    } catch {
      return { ...DEFAULT_SAVE };
    }
  }

  save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
    } catch {
      // Ignore storage quota errors
    }
  }

  recordRide(fareAmount, distanceM) {
    this.data.cash += fareAmount;
    this.data.tripsCompleted += 1;
    this.data.totalDistanceM += Math.round(distanceM);
    this.save();
  }

  applyFine(amount) {
    const deducted = Math.min(this.data.cash, Math.max(0, Math.round(amount)));
    this.data.cash = Math.max(0, this.data.cash - deducted);
    this.save();
    return deducted;
  }

  setPreferences({ quality, timeOfDay }) {
    if (quality) this.data.quality = quality;
    if (timeOfDay) this.data.timeOfDay = timeOfDay;
    this.save();
  }
}
