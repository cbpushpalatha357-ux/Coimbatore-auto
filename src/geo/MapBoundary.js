/**
 * MapBoundary.js
 * Configurable geographic boundary for Gandhipuram, Coimbatore.
 *
 * IMPORTANT: OpenStreetMap does NOT contain a dedicated administrative boundary
 * relation named "Gandhipuram". Gandhipuram spans portions of Coimbatore
 * Corporation Ward 51 (relation/7901576) and Ward 52 (relation/7901575).
 *
 * Therefore, the active gameplay boundary below is explicitly flagged as a
 * PROVISIONAL configurable bounding box (`isOfficialBoundary: false`) sized to
 * enclose every priority Gandhipuram feature while remaining lightweight for
 * Intel Core i5-6400 / integrated graphics hardware.
 */

import { GANDHIPURAM_DEFAULT_ORIGIN } from './GeographicProjection.js';

export const DEFAULT_GANDHIPURAM_BOUNDARY = {
  id: 'provisional-gandhipuram-core',
  label: 'Gandhipuram Core (Provisional Simulation Boundary)',
  isOfficialBoundary: false,
  boundaryNote:
    'Configurable provisional rectangle enclosing OSM suburb node/295998158, Cross Cut Road, 100 Feet Road, Dr. Nanjappa Road, Bharathiar Road, Sathy Road corridor, Central/Mofussil Bus Stand, Town Bus Stand, Rajaji Statue, and Power House area. Official Ward 51 & Ward 52 boundaries are stored separately for reference.',
  origin: {
    lat: GANDHIPURAM_DEFAULT_ORIGIN.lat,
    lon: GANDHIPURAM_DEFAULT_ORIGIN.lon,
    osmSource: GANDHIPURAM_DEFAULT_ORIGIN.osmSource
  },
  // WGS84 bbox [south, west, north, east]
  bbox: {
    south: 11.0110,
    west: 76.9565,
    north: 11.0245,
    east: 76.9745
  },
  // Extra halo fetched strictly for continuous edge-road context (not clipped abruptly)
  contextMarginDeg: 0.0012,
  referenceWardRelations: [
    { id: 7901576, name: 'Ward 51', role: 'West/South Gandhipuram & Tatabad/Power House side' },
    { id: 7901575, name: 'Ward 52', role: 'Central/North Gandhipuram & Cross Cut Road side' }
  ]
};

export class MapBoundary {
  /**
   * @param {object} config
   * @param {import('./GeographicProjection.js').GeographicProjection} projection
   */
  constructor(config = DEFAULT_GANDHIPURAM_BOUNDARY, projection = null) {
    this.id = config.id;
    this.label = config.label;
    this.isOfficialBoundary = Boolean(config.isOfficialBoundary);
    this.boundaryNote = config.boundaryNote || '';
    this.origin = config.origin;
    this.bbox = { ...config.bbox };
    this.contextMarginDeg = config.contextMarginDeg ?? 0.001;
    this.referenceWardRelations = config.referenceWardRelations || [];
    this.localBounds = projection ? this.computeLocalBounds(projection) : null;
  }

  /** Returns Overpass-formatted bbox string: "south,west,north,east". */
  toOverpassBBox({ includeContextMargin = false } = {}) {
    const m = includeContextMargin ? this.contextMarginDeg : 0;
    return [
      (this.bbox.south - m).toFixed(6),
      (this.bbox.west - m).toFixed(6),
      (this.bbox.north + m).toFixed(6),
      (this.bbox.east + m).toFixed(6)
    ].join(',');
  }

  computeLocalBounds(projection) {
    const sw = projection.toLocal(this.bbox.south, this.bbox.west);
    const ne = projection.toLocal(this.bbox.north, this.bbox.east);
    const minX = Math.min(sw.x, ne.x);
    const maxX = Math.max(sw.x, ne.x);
    const minZ = Math.min(sw.z, ne.z); // North
    const maxZ = Math.max(sw.z, ne.z); // South
    const widthM = Math.round((maxX - minX) * 100) / 100;
    const heightM = Math.round((maxZ - minZ) * 100) / 100;
    return {
      minX,
      maxX,
      minZ,
      maxZ,
      widthM,
      heightM,
      areaKm2: Number(((widthM * heightM) / 1_000_000).toFixed(3))
    };
  }

  containsLatLon(lat, lon, padDeg = 0) {
    return (
      lat >= this.bbox.south - padDeg &&
      lat <= this.bbox.north + padDeg &&
      lon >= this.bbox.west - padDeg &&
      lon <= this.bbox.east + padDeg
    );
  }

  containsLocal(x, z, padM = 0) {
    if (!this.localBounds) throw new Error('MapBoundary localBounds not initialized.');
    return (
      x >= this.localBounds.minX - padM &&
      x <= this.localBounds.maxX + padM &&
      z >= this.localBounds.minZ - padM &&
      z <= this.localBounds.maxZ + padM
    );
  }

  toJSON() {
    return {
      id: this.id,
      label: this.label,
      isOfficialBoundary: this.isOfficialBoundary,
      boundaryNote: this.boundaryNote,
      origin: this.origin,
      bbox: this.bbox,
      contextMarginDeg: this.contextMarginDeg,
      localBounds: this.localBounds,
      referenceWardRelations: this.referenceWardRelations
    };
  }
}
