/**
 * GeographicProjection.js
 * WGS84 (EPSG:4326) <-> UTM Zone 43N (EPSG:32643) <-> Local metric Three.js world space.
 *
 * Coordinate convention (right-handed Y-up, 1 world unit = 1 metre):
 *   +X = East  (delta Easting in metres)
 *   +Y = Up    (delta elevation in metres relative to originElevationM)
 *   +Z = South (-delta Northing in metres, so North is -Z for unmirrored top-down maps)
 *
 * Coimbatore (11.01827° N, 76.96777° E) lies in UTM Zone 43N (central meridian 75° E).
 */

const WGS84_A = 6378137.0;
const WGS84_F = 1 / 298.257223563;
const WGS84_E2 = 2 * WGS84_F - WGS84_F * WGS84_F;
const WGS84_EP2 = WGS84_E2 / (1 - WGS84_E2);
const UTM_K0 = 0.9996;
const UTM_FALSE_EASTING = 500000.0;
const DEG2RAD = Math.PI / 180;
const RAD2DEG = 180 / Math.PI;

export function latLonToUTM(latDeg, lonDeg, zone = 43) {
  const lat = latDeg * DEG2RAD;
  const lon = lonDeg * DEG2RAD;
  const lon0 = ((zone - 1) * 6 - 180 + 3) * DEG2RAD;

  const sinLat = Math.sin(lat);
  const cosLat = Math.cos(lat);
  const tanLat = Math.tan(lat);

  const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinLat * sinLat);
  const T = tanLat * tanLat;
  const C = WGS84_EP2 * cosLat * cosLat;
  const A = cosLat * (lon - lon0);

  const e2 = WGS84_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const M =
    WGS84_A *
    ((1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256) * lat -
      ((3 * e2) / 8 + (3 * e4) / 32 + (45 * e6) / 1024) * Math.sin(2 * lat) +
      ((15 * e4) / 256 + (45 * e6) / 1024) * Math.sin(4 * lat) -
      ((35 * e6) / 3072) * Math.sin(6 * lat));

  const A2 = A * A;
  const A3 = A2 * A;
  const A4 = A3 * A;
  const A5 = A4 * A;
  const A6 = A5 * A;

  const easting =
    UTM_FALSE_EASTING +
    UTM_K0 *
      N *
      (A + ((1 - T + C) * A3) / 6 + ((5 - 18 * T + T * T + 72 * C - 58 * WGS84_EP2) * A5) / 120);

  let northing =
    UTM_K0 *
    (M +
      N *
        tanLat *
        (A2 / 2 +
          ((5 - T + 9 * C + 4 * C * C) * A4) / 24 +
          ((61 - 58 * T + T * T + 600 * C - 330 * WGS84_EP2) * A6) / 720));

  if (latDeg < 0) northing += 10000000.0;

  return { easting, northing, zone, hemisphere: latDeg >= 0 ? 'N' : 'S' };
}

export function utmToLatLon(easting, northing, zone = 43, hemisphere = 'N') {
  const x = easting - UTM_FALSE_EASTING;
  const y = hemisphere === 'S' ? northing - 10000000.0 : northing;

  const e2 = WGS84_E2;
  const e4 = e2 * e2;
  const e6 = e4 * e2;
  const e1 = (1 - Math.sqrt(1 - e2)) / (1 + Math.sqrt(1 - e2));

  const M = y / UTM_K0;
  const mu = M / (WGS84_A * (1 - e2 / 4 - (3 * e4) / 64 - (5 * e6) / 256));

  const phi1 =
    mu +
    ((3 * e1) / 2 - (27 * e1 ** 3) / 32) * Math.sin(2 * mu) +
    ((21 * e1 * e1) / 16 - (55 * e1 ** 4) / 32) * Math.sin(4 * mu) +
    ((151 * e1 ** 3) / 96) * Math.sin(6 * mu) +
    ((1097 * e1 ** 4) / 512) * Math.sin(8 * mu);

  const sin1 = Math.sin(phi1);
  const cos1 = Math.cos(phi1);
  const tan1 = Math.tan(phi1);

  const N1 = WGS84_A / Math.sqrt(1 - e2 * sin1 * sin1);
  const T1 = tan1 * tan1;
  const C1 = WGS84_EP2 * cos1 * cos1;
  const R1 = (WGS84_A * (1 - e2)) / Math.pow(1 - e2 * sin1 * sin1, 1.5);
  const D = x / (N1 * UTM_K0);

  const D2 = D * D;
  const D3 = D2 * D;
  const D4 = D3 * D;
  const D5 = D4 * D;
  const D6 = D5 * D;

  const lat =
    phi1 -
    ((N1 * tan1) / R1) *
      (D2 / 2 -
        ((5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * WGS84_EP2) * D4) / 24 +
        ((61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * WGS84_EP2 - 3 * C1 * C1) * D6) / 720);

  const lon0 = ((zone - 1) * 6 - 180 + 3) * DEG2RAD;
  const lon =
    lon0 +
    (D -
      ((1 + 2 * T1 + C1) * D3) / 6 +
      ((5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * WGS84_EP2 + 24 * T1 * T1) * D5) / 120) /
      cos1;

  return { lat: lat * RAD2DEG, lon: lon * RAD2DEG };
}

export class GeographicProjection {
  /**
   * @param {object} config
   * @param {number} config.originLat
   * @param {number} config.originLon
   * @param {number} [config.originElevationM=425]
   * @param {number} [config.utmZone=43]
   */
  constructor({ originLat, originLon, originElevationM = 425, utmZone = 43 }) {
    this.originLat = originLat;
    this.originLon = originLon;
    this.originElevationM = originElevationM;
    this.utmZone = utmZone;
    this.crs = `EPSG:${32600 + utmZone}`;
    this.originUTM = latLonToUTM(originLat, originLon, utmZone);
  }

  /**
   * Projects WGS84 lat/lon (and optional elevation) to local Three.js metres.
   * Rounds to 0.01 m (1 cm) by default to keep serialized datasets compact without visual drift.
   */
  toLocal(lat, lon, elevationM = null, precision = 2) {
    const utm = latLonToUTM(lat, lon, this.utmZone);
    const factor = 10 ** precision;
    const x = Math.round((utm.easting - this.originUTM.easting) * factor) / factor;
    const z = Math.round(-(utm.northing - this.originUTM.northing) * factor) / factor;
    if (elevationM === null || elevationM === undefined) {
      return { x, z };
    }
    const y = Math.round((elevationM - this.originElevationM) * factor) / factor;
    return { x, y, z };
  }

  /** Inverse projection from local Three.js metres back to WGS84 lat/lon. */
  toLatLon(x, z) {
    const easting = this.originUTM.easting + x;
    const northing = this.originUTM.northing - z;
    return utmToLatLon(easting, northing, this.utmZone, 'N');
  }

  /** Computes signed ground distance in metres using local UTM coordinates. */
  distanceMeters(lat1, lon1, lat2, lon2) {
    const a = latLonToUTM(lat1, lon1, this.utmZone);
    const b = latLonToUTM(lat2, lon2, this.utmZone);
    return Math.hypot(b.easting - a.easting, b.northing - a.northing);
  }

  toJSON() {
    return {
      crs: this.crs,
      utmZone: this.utmZone,
      originLat: this.originLat,
      originLon: this.originLon,
      originElevationM: this.originElevationM,
      originUTM: {
        easting: Number(this.originUTM.easting.toFixed(3)),
        northing: Number(this.originUTM.northing.toFixed(3))
      },
      axes: { x: 'East (+m)', y: 'Up (+m)', z: 'South (+m, North is -Z)' }
    };
  }
}

export const GANDHIPURAM_DEFAULT_ORIGIN = {
  lat: 11.0182714,
  lon: 76.9677744,
  osmSource: 'node/295998158 (place=suburb, name=Gandhipuram)',
  utmZone: 43
};
