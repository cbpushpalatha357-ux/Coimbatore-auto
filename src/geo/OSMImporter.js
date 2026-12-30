/**
 * OSMImporter.js
 * Shared OpenStreetMap / Overpass QL query builder and browser-safe cached loader.
 *
 * - Build-time (Node): scripts/import-gandhipuram.mjs fetches Overpass + Open-Meteo
 *   elevation, caches raw JSON in data/osm/raw/, parses, validates, and writes
 *   public/data/gandhipuram.json.
 * - Runtime (Browser): OSMImporter.loadCachedDataset() loads the pre-processed local
 *   JSON so the game NEVER spams Overpass on startup.
 */

export const OVERPASS_ENDPOINTS = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter'
];

export const OSM_ATTRIBUTION = 'Data © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)';

/** Builds Overpass QL query for all roads, footways, signals, crossings, and bridges. */
export function buildRoadQuery(bboxStr) {
  return `[out:json][timeout:60];
(
  way["highway"](${bboxStr});
  node["highway"~"traffic_signals|crossing|bus_stop|mini_roundabout|turning_circle|street_lamp"](${bboxStr});
  node["amenity"="bus_station"](${bboxStr});
  way["amenity"="bus_station"](${bboxStr});
  way["man_made"="bridge"](${bboxStr});
  way["public_transport"="platform"](${bboxStr});
);
out body;
>;
out skel qt;`;
}

/** Builds Overpass QL query for all building footprints and building multipolygons. */
export function buildBuildingQuery(bboxStr) {
  return `[out:json][timeout:60];
(
  way["building"](${bboxStr});
  relation["building"](${bboxStr});
  way["building:part"](${bboxStr});
);
out body;
>;
out skel qt;`;
}

/** Builds Overpass QL query for shops, amenities, landmarks, landuse, parking, parks, trees. */
export function buildPOIAndLanduseQuery(bboxStr) {
  return `[out:json][timeout:60];
(
  node["shop"](${bboxStr});
  way["shop"](${bboxStr});
  node["amenity"](${bboxStr});
  way["amenity"](${bboxStr});
  node["tourism"](${bboxStr});
  node["historic"](${bboxStr});
  node["memorial"](${bboxStr});
  node["power"](${bboxStr});
  way["power"](${bboxStr});
  way["landuse"](${bboxStr});
  way["leisure"](${bboxStr});
  node["natural"="tree"](${bboxStr});
  way["natural"](${bboxStr});
  node["place"](${bboxStr});
);
out body;
>;
out skel qt;`;
}

/** Builds Overpass QL query for official Coimbatore Corporation Ward boundary relations. */
export function buildWardBoundaryQuery(relationIds = [7901575, 7901576]) {
  const relLines = relationIds.map((id) => `  relation(${id});`).join('\n');
  return `[out:json][timeout:45];
(
${relLines}
);
out body;
>;
out skel qt;`;
}

/** Executes an Overpass QL query with mirror failover (intended for Node build script). */
export async function fetchOverpass(query, { timeoutMs = 60000, userAgent = 'CoimbatoreAutoSimulator/0.1 (build-time OSM cache)' } = {}) {
  let lastError = null;
  for (const endpoint of OVERPASS_ENDPOINTS) {
    try {
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
          'User-Agent': userAgent
        },
        body: 'data=' + encodeURIComponent(query),
        signal: AbortSignal.timeout(timeoutMs)
      });
      if (!response.ok) {
        throw new Error(`HTTP ${response.status} from ${endpoint}`);
      }
      const data = await response.json();
      if (!data || !Array.isArray(data.elements)) {
        throw new Error(`Invalid Overpass payload from ${endpoint}`);
      }
      return { data, endpoint };
    } catch (err) {
      lastError = err;
    }
  }
  throw new Error(`All Overpass endpoints failed. Last error: ${lastError?.message || 'unknown'}`);
}

/**
 * Fetches a regular elevation grid from Open-Meteo Elevation API (Copernicus DEM GLO-90).
 * Batches <= 100 points per HTTP call to stay polite and reliable.
 */
export async function fetchElevationGrid(bbox, { cols = 10, rows = 8 } = {}) {
  const points = [];
  for (let r = 0; r < rows; r++) {
    const v = rows === 1 ? 0.5 : r / (rows - 1);
    const lat = bbox.south + v * (bbox.north - bbox.south);
    for (let c = 0; c < cols; c++) {
      const u = cols === 1 ? 0.5 : c / (cols - 1);
      const lon = bbox.west + u * (bbox.east - bbox.west);
      points.push({ lat: Number(lat.toFixed(6)), lon: Number(lon.toFixed(6)) });
    }
  }

  const elevations = [];
  const batchSize = 80;
  for (let i = 0; i < points.length; i += batchSize) {
    const batch = points.slice(i, i + batchSize);
    const latStr = batch.map((p) => p.lat).join(',');
    const lonStr = batch.map((p) => p.lon).join(',');
    const url = `https://api.open-meteo.com/v1/elevation?latitude=${latStr}&longitude=${lonStr}`;
    const res = await fetch(url, {
      headers: { 'User-Agent': 'CoimbatoreAutoSimulator/0.1 (build-time DEM cache)' },
      signal: AbortSignal.timeout(20000)
    });
    if (!res.ok) throw new Error(`Open-Meteo elevation HTTP ${res.status}`);
    const json = await res.json();
    if (!Array.isArray(json.elevation) || json.elevation.length !== batch.length) {
      throw new Error('Unexpected elevation API response length');
    }
    elevations.push(...json.elevation);
  }

  return {
    source: 'Open-Meteo Elevation API (Copernicus DEM GLO-90, ~90m)',
    cols,
    rows,
    bbox,
    samples: points.map((p, idx) => ({ lat: p.lat, lon: p.lon, elevationM: elevations[idx] }))
  };
}

/** Browser-side loader for the pre-imported and validated Gandhipuram dataset. */
export class OSMImporter {
  static async loadCachedDataset(url = '/data/gandhipuram.json') {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) {
      throw new Error(
        `Failed to load cached OSM dataset at ${url} (HTTP ${res.status}). Run "npm run import:osm" first.`
      );
    }
    return res.json();
  }

  static async loadCachedMetadata(url = '/data/gandhipuram-meta.json') {
    const res = await fetch(url, { cache: 'no-cache' });
    if (!res.ok) return null;
    return res.json();
  }
}
