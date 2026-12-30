/**
 * scripts/import-gandhipuram.mjs
 * Dedicated build-time geographic data import pipeline for Gandhipuram, Coimbatore.
 *
 * Fetches real OpenStreetMap data via Overpass API + Copernicus DEM elevation via
 * Open-Meteo, caches raw JSON in data/osm/raw/, parses into local metric coordinates
 * (UTM Zone 43N relative to OSM suburb node/295998158), validates topology & coverage,
 * and outputs:
 *   - public/data/gandhipuram.json      (runtime dataset consumed by Three.js)
 *   - public/data/gandhipuram-meta.json (compact metadata & validation summary)
 *   - data/osm/validation-report.json   (full audit report)
 *
 * Usage:
 *   npm run import:osm        (fetches live if missing or stale; pass --refresh to force)
 *   npm run validate:geo      (offline re-parse & re-validation from cached raw files)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

import { GeographicProjection } from '../src/geo/GeographicProjection.js';
import { DEFAULT_GANDHIPURAM_BOUNDARY, MapBoundary } from '../src/geo/MapBoundary.js';
import {
  buildBuildingQuery,
  buildPOIAndLanduseQuery,
  buildRoadQuery,
  buildWardBoundaryQuery,
  fetchElevationGrid,
  fetchOverpass
} from '../src/geo/OSMImporter.js';
import { parseOSMDataset } from '../src/geo/OSMParser.js';
import { validateGandhipuramDataset } from '../src/geo/GeographicValidator.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');
const RAW_DIR = path.join(ROOT, 'data', 'osm', 'raw');
const REPORT_PATH = path.join(ROOT, 'data', 'osm', 'validation-report.json');
const OUT_DIR = path.join(ROOT, 'public', 'data');
const DATASET_PATH = path.join(OUT_DIR, 'gandhipuram.json');
const META_PATH = path.join(OUT_DIR, 'gandhipuram-meta.json');

const args = new Set(process.argv.slice(2));
const OFFLINE = args.has('--offline');
const REFRESH = args.has('--refresh');

async function exists(filePath) {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

async function readJson(filePath) {
  return JSON.parse(await fs.readFile(filePath, 'utf8'));
}

async function writeJson(filePath, data, pretty = false) {
  await fs.mkdir(path.dirname(filePath), { recursive: true });
  await fs.writeFile(filePath, pretty ? JSON.stringify(data, null, 2) : JSON.stringify(data), 'utf8');
}

async function fetchOrLoad(name, fetcher) {
  const filePath = path.join(RAW_DIR, `${name}.json`);
  if (!REFRESH && (await exists(filePath))) {
    const cached = await readJson(filePath);
    console.log(`  [cache] ${name}.json (${cached.elements?.length ?? cached.samples?.length ?? 0} records)`);
    return cached;
  }
  if (OFFLINE) {
    throw new Error(`Offline mode requested, but cached file is missing: ${filePath}`);
  }
  console.log(`  [fetch] ${name}...`);
  const data = await fetcher();
  await writeJson(filePath, data, false);
  const count = data.elements?.length ?? data.samples?.length ?? 0;
  console.log(`  [saved] ${name}.json (${count} records)`);
  return data;
}

async function main() {
  console.log('=== Gandhipuram OSM Geographic Import Pipeline ===');
  console.log(`Mode: ${OFFLINE ? 'OFFLINE' : REFRESH ? 'REFRESH' : 'FETCH_OR_CACHE'}`);

  const tempProj = new GeographicProjection({
    originLat: DEFAULT_GANDHIPURAM_BOUNDARY.origin.lat,
    originLon: DEFAULT_GANDHIPURAM_BOUNDARY.origin.lon,
    originElevationM: 425,
    utmZone: 43
  });
  const boundary = new MapBoundary(DEFAULT_GANDHIPURAM_BOUNDARY, tempProj);
  const coreBBox = boundary.toOverpassBBox({ includeContextMargin: false });
  const contextBBox = boundary.toOverpassBBox({ includeContextMargin: true });

  console.log(`Boundary: ${boundary.label} (isOfficialBoundary=${boundary.isOfficialBoundary})`);
  console.log(`Core bbox (S,W,N,E): ${coreBBox}`);
  console.log(`Context bbox (roads): ${contextBBox}`);
  console.log(
    `Metric size: ${boundary.localBounds.widthM} m x ${boundary.localBounds.heightM} m (${boundary.localBounds.areaKm2} km²)`
  );

  // 1. Fetch/load elevation first so we can anchor originElevationM to the real DEM value
  const elevationData = await fetchOrLoad('elevation', () =>
    fetchElevationGrid(boundary.bbox, { cols: 10, rows: 8 })
  );

  // Bilinear sample at origin lat/lon for exact local origin elevation
  let originElevM = 425;
  if (elevationData?.samples?.length) {
    let best = elevationData.samples[0];
    let bestD = Infinity;
    for (const s of elevationData.samples) {
      const d = (s.lat - boundary.origin.lat) ** 2 + (s.lon - boundary.origin.lon) ** 2;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    originElevM = best.elevationM;
  }

  const projection = new GeographicProjection({
    originLat: DEFAULT_GANDHIPURAM_BOUNDARY.origin.lat,
    originLon: DEFAULT_GANDHIPURAM_BOUNDARY.origin.lon,
    originElevationM: originElevM,
    utmZone: 43
  });
  boundary.localBounds = boundary.computeLocalBounds(projection);

  // 2. Fetch/load Overpass layers (with polite pause between live calls)
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const needsFetch = async (name) => REFRESH || !(await exists(path.join(RAW_DIR, `${name}.json`)));

  const roadData = await fetchOrLoad('roads', async () => {
    const { data, endpoint } = await fetchOverpass(buildRoadQuery(contextBBox));
    console.log(`    via ${endpoint}`);
    return data;
  });

  if (!OFFLINE && (await needsFetch('buildings'))) await sleep(1200);
  const buildingData = await fetchOrLoad('buildings', async () => {
    const { data, endpoint } = await fetchOverpass(buildBuildingQuery(coreBBox));
    console.log(`    via ${endpoint}`);
    return data;
  });

  if (!OFFLINE && (await needsFetch('pois'))) await sleep(1200);
  const poiData = await fetchOrLoad('pois', async () => {
    const { data, endpoint } = await fetchOverpass(buildPOIAndLanduseQuery(coreBBox));
    console.log(`    via ${endpoint}`);
    return data;
  });

  if (!OFFLINE && (await needsFetch('wards'))) await sleep(1200);
  const wardIds = boundary.referenceWardRelations.map((w) => w.id);
  const wardData = await fetchOrLoad('wards', async () => {
    const { data, endpoint } = await fetchOverpass(buildWardBoundaryQuery(wardIds));
    console.log(`    via ${endpoint}`);
    return data;
  });

  // 3. Parse raw OSM into normalized metric dataset
  console.log('Parsing raw OSM features into local UTM Zone 43N metres...');
  const dataset = parseOSMDataset({
    roadData,
    buildingData,
    poiData,
    wardData,
    elevationData,
    projection,
    boundary
  });

  // 4. Validate dataset
  console.log('Running GeographicValidator...');
  const report = validateGandhipuramDataset(dataset);
  dataset.meta.validationStatus = report.status;

  // 5. Save outputs
  await writeJson(DATASET_PATH, dataset, false);
  await writeJson(REPORT_PATH, report, true);
  await writeJson(
    META_PATH,
    {
      ...dataset.meta,
      validation: {
        status: report.status,
        warnings: report.warnings,
        errors: report.errors,
        roads: report.roads,
        buildings: report.buildings,
        landmarks: report.landmarks,
        elevation: report.elevation,
        trafficInfrastructure: report.trafficInfrastructure
      }
    },
    true
  );

  const stat = await fs.stat(DATASET_PATH);
  console.log(`\nSaved ${path.relative(ROOT, DATASET_PATH)} (${(stat.size / 1024).toFixed(1)} KB)`);
  console.log(`Saved ${path.relative(ROOT, REPORT_PATH)}`);
  console.log('\n--- VALIDATION SUMMARY ---');
  console.log(`Status: ${report.status}`);
  console.log(`Origin Elevation: ${originElevM} m (range ${report.elevation.minElevationM}–${report.elevation.maxElevationM} m, relief ${report.elevation.reliefM} m)`);
  console.log(`Drivable roads: ${report.roads.totalDrivable} | Footways/paths: ${report.roads.totalFootwaysAndPaths} | Bridges/elevated: ${report.roads.bridgeOrElevatedSegments}`);
  console.log(`Road connectivity: ${report.roads.connectivity.largestComponentSharePct}% connected | ${report.roads.connectivity.intersections} intersections | ${report.roads.connectivity.componentCount} components`);
  console.log(`One-way tags: yes=${report.roads.onewaySummary.yes}, reverse=${report.roads.onewaySummary.reverse}, no=${report.roads.onewaySummary.no}, unmapped=${report.roads.onewaySummary.unmapped}`);
  console.log(`Cross Cut Road: ${report.roads.crossCutAudit.segmentCount} segments`, report.roads.crossCutAudit.onewayBreakdown);
  console.log(`Buildings: ${report.buildings.total} (${report.buildings.namedCount} named, ${report.buildings.totalFootprintAreaKm2} km² footprint)`);
  console.log('Height sources:', report.buildings.heightSources);
  console.log('Building categories:', report.buildings.categories);
  console.log('Required landmarks:', Object.fromEntries(Object.entries(report.landmarks.requiredCoverage).map(([k, v]) => [k, v.found ? 'OK' : 'MISSING'])));
  console.log('Required roads:', Object.fromEntries(Object.entries(report.roads.requiredRoadCoverage).map(([k, v]) => [k, v.found ? `OK (${v.segments})` : 'MISSING'])));
  console.log(`Shops: ${report.shops.total} (${report.shops.namedCount} named, ${report.shops.tamilNamedCount} Tamil names)`);
  console.log(`Signals: ${report.trafficInfrastructure.signals} | Crossings: ${report.trafficInfrastructure.crossings} | Bus stops: ${report.trafficInfrastructure.busStops} | Trees: ${report.trafficInfrastructure.mappedTrees}`);

  if (report.warnings.length > 0) {
    console.log('\nWarnings:');
    for (const w of report.warnings) console.log(`  - ${w}`);
  }
  if (report.errors.length > 0) {
    console.error('\nErrors:');
    for (const e of report.errors) console.error(`  - ${e}`);
    process.exit(1);
  }
}

main().catch((err) => {
  console.error('IMPORT FAILED:', err);
  process.exit(1);
});
