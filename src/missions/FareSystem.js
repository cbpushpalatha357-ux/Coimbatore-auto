/**
 * FareSystem.js
 * Realistic Coimbatore auto-rickshaw fare calculation in INR (₹).
 */

export class FareSystem {
  static BASE_FARE = 35;       // Minimum ₹35 for first 1.5 km
  static BASE_DIST_M = 300;    // Game-scaled base distance before meter ticks
  static PER_100M_RATE = 4.5;  // Fast rewarding meter feel inside the 3 km² map

  static calculateFare(distanceMeters, elapsedSec = 0) {
    const extraM = Math.max(0, distanceMeters - this.BASE_DIST_M);
    const raw = this.BASE_FARE + (extraM / 100) * this.PER_100M_RATE;
    const parTimeSec = Math.max(20, distanceMeters / 8.5);
    const speedBonus = elapsedSec > 0 && elapsedSec < parTimeSec ? 15 : 0;
    return {
      baseFare: Math.round(raw),
      speedBonus,
      total: Math.round(raw + speedBonus)
    };
  }
}
