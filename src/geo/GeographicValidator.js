/**
 * GeographicValidator.js
 * Audits processed Gandhipuram geospatial data for topology, scale, landmark
 * coverage, one-way restrictions, building footprint quality, and licence metadata.
 */

const REQUIRED_ROADS = [
  { key: 'Cross Cut Road', pattern: /cross\s*cut/i },
  { key: '100 Feet Road', pattern: /100\s*feet/i },
  { key: 'Dr. Nanjappa Road', pattern: /nanjappa/i },
  { key: 'Bharathiar Road', pattern: /bharathi(a|y)ar/i },
  { key: 'Sathy Road', pattern: /sathy/i },
  { key: 'Power House Road', pattern: /power\s*house/i }
];

const REQUIRED_LANDMARKS = [
  { key: 'Gandhipuram Central Bus Stand', pattern: /central\s*bus\s*stand|mofussil\s*bus\s*stand/i },
  { key: 'Gandhipuram Town Bus Stand', pattern: /town\s*bus\s*stand/i },
  { key: 'Rajaji Statue', pattern: /rajaji\s*statue/i },
  { key: 'Power House', pattern: /power\s*house/i }
];

function pointInPolygon(x, z, poly) {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const xi = poly[i][0];
    const zi = poly[i][1];
    const xj = poly[j][0];
    const zj = poly[j][1];
    const intersect = zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi + 1e-12) + xi;
    if (intersect) inside = !inside;
  }
  return inside;
}

function buildRoadConnectivityReport(roads) {
  const adj = new Map();
  const nodeDegree = new Map();

  for (const r of roads) {
    const ids = r.nodeIds || [];
    for (let i = 0; i < ids.length; i++) {
      const id = ids[i];
      if (!adj.has(id)) adj.set(id, new Set());
      nodeDegree.set(id, (nodeDegree.get(id) || 0) + (i > 0 && i < ids.length - 1 ? 2 : 1));
      if (i > 0) {
        const prev = ids[i - 1];
        adj.get(id).add(prev);
        adj.get(prev).add(id);
      }
    }
  }

  // BFS connected components
  const visited = new Set();
  const componentSizes = [];
  for (const start of adj.keys()) {
    if (visited.has(start)) continue;
    let size = 0;
    const queue = [start];
    visited.add(start);
    while (queue.length > 0) {
      const cur = queue.pop();
      size++;
      for (const next of adj.get(cur) || []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    componentSizes.push(size);
  }
  componentSizes.sort((a, b) => b - a);

  let intersections = 0;
  let deadEnds = 0;
  for (const deg of nodeDegree.values()) {
    if (deg >= 3) intersections++;
    else if (deg === 1) deadEnds++;
  }

  const totalNodes = adj.size;
  const largestRatio = totalNodes > 0 ? componentSizes[0] / totalNodes : 0;

  return {
    totalGraphNodes: totalNodes,
    intersections,
    deadEnds,
    componentCount: componentSizes.length,
    largestComponentNodes: componentSizes[0] || 0,
    largestComponentSharePct: Number((largestRatio * 100).toFixed(1))
  };
}

export function validateGandhipuramDataset(dataset) {
  const errors = [];
  const warnings = [];
  const { meta, roads, buildings, landmarks, trafficNodes, elevation } = dataset;

  // 1. Attribution & boundary honesty
  if (!meta?.attribution || !meta.attribution.includes('OpenStreetMap')) {
    errors.push('Missing OpenStreetMap ODbL attribution metadata.');
  }

  // 2. Road coverage & connectivity
  const connectivity = buildRoadConnectivityReport(roads);
  if (roads.length < 50) {
    errors.push(`Too few drivable roads imported (${roads.length}).`);
  }
  if (connectivity.largestComponentSharePct < 80) {
    warnings.push(
      `Road graph largest connected component is ${connectivity.largestComponentSharePct}% (expected >= 80%).`
    );
  }

  const foundRoads = {};
  for (const req of REQUIRED_ROADS) {
    const matches = roads.filter((r) => req.pattern.test(r.name) || req.pattern.test(r.ref || ''));
    foundRoads[req.key] = {
      found: matches.length > 0,
      segments: matches.length,
      onewayYes: matches.filter((m) => m.oneway === 'yes').length,
      onewayReverse: matches.filter((m) => m.oneway === '-1').length,
      onewayNo: matches.filter((m) => m.oneway === 'no').length,
      onewayUnmapped: matches.filter((m) => m.oneway === 'unknown').length,
      explicitWidthCount: matches.filter((m) => m.widthSource === 'osm_width').length
    };
    if (matches.length === 0) {
      warnings.push(`Priority road not matched by OSM name: ${req.key}`);
    }
  }

  // One-way summary
  const onewaySummary = {
    yes: roads.filter((r) => r.oneway === 'yes').length,
    reverse: roads.filter((r) => r.oneway === '-1').length,
    no: roads.filter((r) => r.oneway === 'no').length,
    unmapped: roads.filter((r) => r.oneway === 'unknown').length
  };
  const bridgeWays = roads.filter((r) => r.bridge || r.layer > 0).length;

  // 3. Landmark coverage
  const allNamedFeatures = [
    ...landmarks.map((l) => l.name),
    ...trafficNodes.map((t) => t.name),
    ...roads.map((r) => r.name)
  ].filter(Boolean);

  const foundLandmarks = {};
  for (const req of REQUIRED_LANDMARKS) {
    const matched = landmarks.filter((l) => req.pattern.test(l.name));
    const fallbackMatched = allNamedFeatures.filter((n) => req.pattern.test(n));
    foundLandmarks[req.key] = {
      found: matched.length > 0 || fallbackMatched.length > 0,
      landmarkMatches: matched.length,
      totalNameMatches: fallbackMatched.length,
      sample: matched[0] ? { osmId: matched[0].osmId, name: matched[0].name, pos: matched[0].pos } : null
    };
    if (!foundLandmarks[req.key].found) {
      warnings.push(`Priority landmark missing: ${req.key}`);
    }
  }

  // 4. Building footprint quality & source transparency
  const heightSources = {
    osm_height: 0,
    osm_levels: 0,
    estimated_building_type: 0
  };
  const categories = {};
  let degenerateBuildings = 0;
  let totalAreaM2 = 0;

  for (const b of buildings) {
    heightSources[b.heightSource] = (heightSources[b.heightSource] || 0) + 1;
    categories[b.category] = (categories[b.category] || 0) + 1;
    totalAreaM2 += b.areaM2 || 0;
    if (!b.outer || b.outer.length < 3 || b.areaM2 < 2) {
      degenerateBuildings++;
    }
  }

  if (degenerateBuildings > 0) {
    warnings.push(`${degenerateBuildings} degenerate building footprints detected (< 3 vertices or < 2 m²).`);
  }

  // Quick spot-check: sample road points inside building footprints (major arterial overlap warning)
  let arterialPointInBuilding = 0;
  const majorRoads = roads.filter((r) => ['primary', 'secondary', 'trunk'].includes(r.highway) && !r.bridge && r.layer <= 0);
  for (const r of majorRoads) {
    for (let i = 0; i < r.points.length; i += 2) {
      const [rx, rz] = r.points[i];
      for (const b of buildings) {
        if (Math.abs(rx - b.centroid[0]) > 80 || Math.abs(rz - b.centroid[1]) > 80) continue;
        if (b.category === 'shed' || b.building === 'roof') continue;
        if (b.category === 'transit' && /bus stand/i.test(b.name || '')) continue;
        if (pointInPolygon(rx, rz, b.outer)) {
          arterialPointInBuilding++;
          break;
        }
      }
    }
  }

  // Full-map building-vertex clearance audit against ground road carriageways
  let encroachingBuildings = 0;
  const groundRoads = roads.filter((r) => !r.bridge && r.layer <= 0);
  for (const b of buildings) {
    if (b.category === 'transit' && /bus stand/i.test(b.name || '')) continue;
    let hits = false;
    for (const r of groundRoads) {
      const hw = r.widthM * 0.5;
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i];
        const c = r.points[i + 1];
        if (Math.abs(b.centroid[0] - (a[0] + c[0]) * 0.5) > 90 || Math.abs(b.centroid[1] - (a[1] + c[1]) * 0.5) > 90) continue;
        const abx = c[0] - a[0];
        const abz = c[1] - a[1];
        const len2 = abx * abx + abz * abz || 1;
        for (const [vx, vz] of b.outer) {
          const t = Math.max(0, Math.min(1, ((vx - a[0]) * abx + (vz - a[1]) * abz) / len2));
          if (Math.hypot(vx - (a[0] + t * abx), vz - (a[1] + t * abz)) < hw - 0.05) {
            hits = true;
            break;
          }
        }
        if (hits) break;
      }
      if (hits) break;
    }
    if (hits) encroachingBuildings++;
  }
  if (encroachingBuildings > 0) {
    warnings.push(`${encroachingBuildings} buildings still have vertices inside a road carriageway.`);
  }

  // 5. Cross Cut Road specific audit (requested explicitly in brief)
  const crossCutSegments = roads.filter((r) => /cross\s*cut/i.test(r.name));
  const crossCutAudit = {
    segmentCount: crossCutSegments.length,
    onewayBreakdown: {
      yes: crossCutSegments.filter((r) => r.oneway === 'yes').length,
      reverse: crossCutSegments.filter((r) => r.oneway === '-1').length,
      no: crossCutSegments.filter((r) => r.oneway === 'no').length,
      unmapped: crossCutSegments.filter((r) => r.oneway === 'unknown').length
    },
    note: 'Cross Cut Road one-way traffic in Coimbatore is enforced by Coimbatore City Police / District Gazette notices; unmapped segments must be cross-checked before locking Stage 8 AI traffic directions.'
  };

  const status = errors.length > 0 ? 'FAIL' : warnings.length > 0 ? 'PASS_WITH_WARNINGS' : 'PASS';

  return {
    status,
    checkedAt: new Date().toISOString(),
    boundary: {
      id: meta.boundary.id,
      isOfficialBoundary: meta.boundary.isOfficialBoundary,
      widthM: meta.boundary.localBounds?.widthM,
      heightM: meta.boundary.localBounds?.heightM,
      areaKm2: meta.boundary.localBounds?.areaKm2
    },
    elevation: elevation
      ? {
          source: elevation.source,
          minElevationM: elevation.minElevationM,
          maxElevationM: elevation.maxElevationM,
          reliefM: elevation.reliefM
        }
      : { source: 'unavailable' },
    roads: {
      totalDrivable: roads.length,
      totalFootwaysAndPaths: dataset.paths?.length || 0,
      bridgeOrElevatedSegments: bridgeWays,
      onewaySummary,
      connectivity,
      requiredRoadCoverage: foundRoads,
      crossCutAudit
    },
    buildings: {
      total: buildings.length,
      namedCount: buildings.filter((b) => Boolean(b.name)).length,
      totalFootprintAreaKm2: Number((totalAreaM2 / 1_000_000).toFixed(3)),
      heightSources,
      categories,
      degenerateCount: degenerateBuildings,
      arterialNodesInsideSolidBuilding: arterialPointInBuilding,
      encroachingOnRoadCarriageway: encroachingBuildings,
      roadClearanceAdjusted: meta.roadClearance?.adjustedBuildings ?? 0,
      removedOnRoadBuildings: meta.roadClearance?.removedOnRoadBuildings ?? 0
    },
    landmarks: {
      total: landmarks.length,
      requiredCoverage: foundLandmarks
    },
    shops: {
      total: dataset.shops?.length || 0,
      namedCount: (dataset.shops || []).filter((s) => Boolean(s.name)).length,
      tamilNamedCount: (dataset.shops || []).filter((s) => Boolean(s.nameTa)).length
    },
    trafficInfrastructure: {
      signals: trafficNodes.filter((n) => n.type === 'traffic_signals').length,
      crossings: trafficNodes.filter((n) => n.type === 'crossing').length,
      busStops: trafficNodes.filter((n) => n.type === 'bus_stop').length,
      roundabouts: trafficNodes.filter((n) => n.type === 'mini_roundabout').length,
      mappedTrees: dataset.trees?.length || 0,
      parksAndGardens: dataset.parks?.length || 0,
      parkingAreas: dataset.parking?.length || 0
    },
    errors,
    warnings
  };
}
