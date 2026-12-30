/**
 * OSMParser.js
 * Parses raw OpenStreetMap Overpass JSON payloads into normalized, local-metric
 * geospatial features for Gandhipuram, Coimbatore.
 *
 * Strictly separates mapped OSM attributes from estimated fallback attributes:
 * - widthSource: 'osm_width' | 'osm_lanes' | 'estimated_highway_class'
 * - heightSource: 'osm_height' | 'osm_levels' | 'estimated_building_type'
 * - onewaySource: 'osm' | 'unmapped'
 */

const ROAD_CLASS_DEFAULTS = {
  trunk: { widthM: 15.0, lanes: 4, priority: 10 },
  trunk_link: { widthM: 6.5, lanes: 2, priority: 9 },
  primary: { widthM: 11.5, lanes: 2, priority: 9 },
  primary_link: { widthM: 6.0, lanes: 2, priority: 8 },
  secondary: { widthM: 9.5, lanes: 2, priority: 7 },
  secondary_link: { widthM: 5.5, lanes: 2, priority: 6 },
  tertiary: { widthM: 7.5, lanes: 2, priority: 5 },
  tertiary_link: { widthM: 5.0, lanes: 2, priority: 4 },
  unclassified: { widthM: 5.2, lanes: 2, priority: 3 },
  residential: { widthM: 4.6, lanes: 2, priority: 3 },
  service: { widthM: 3.8, lanes: 1, priority: 2 },
  living_street: { widthM: 4.0, lanes: 1, priority: 2 },
  bus_guideway: { widthM: 6.5, lanes: 2, priority: 4 },
  pedestrian: { widthM: 3.5, lanes: 0, priority: 1 },
  footway: { widthM: 1.8, lanes: 0, priority: 0 },
  path: { widthM: 1.6, lanes: 0, priority: 0 },
  steps: { widthM: 1.8, lanes: 0, priority: 0 },
  cycleway: { widthM: 2.0, lanes: 0, priority: 0 }
};

const DRIVABLE_HIGHWAYS = new Set([
  'trunk',
  'trunk_link',
  'primary',
  'primary_link',
  'secondary',
  'secondary_link',
  'tertiary',
  'tertiary_link',
  'unclassified',
  'residential',
  'service',
  'living_street',
  'bus_guideway'
]);

const FOOT_HIGHWAYS = new Set(['pedestrian', 'footway', 'path', 'steps', 'cycleway']);

const BUILDING_LEVEL_HEIGHT_M = 3.2;
const GROUND_FLOOR_COMMERCIAL_EXTRA_M = 0.8;

const DEFAULT_LEVELS_BY_TYPE = {
  commercial: 3,
  retail: 2,
  mall: 4,
  office: 4,
  hotel: 4,
  hospital: 4,
  college: 3,
  school: 2,
  university: 3,
  apartments: 4,
  residential: 2,
  house: 2,
  detached: 2,
  terrace: 2,
  temple: 2,
  church: 2,
  mosque: 2,
  place_of_worship: 2,
  public: 2,
  civic: 2,
  industrial: 2,
  warehouse: 2,
  roof: 1,
  shed: 1,
  kiosk: 1,
  parking: 3,
  service: 1,
  yes: 2
};

function parseNumericMeters(raw) {
  if (!raw || typeof raw !== 'string') return null;
  const cleaned = raw.trim().toLowerCase();
  const match = cleaned.match(/^(\d+(?:\.\d+)?)\s*(m|meter|meters|ft|feet)?$/);
  if (!match) return null;
  const val = parseFloat(match[1]);
  if (!Number.isFinite(val) || val <= 0) return null;
  if (match[2] === 'ft' || match[2] === 'feet') return val * 0.3048;
  return val;
}

function parsePositiveNumber(raw) {
  if (!raw) return null;
  const val = parseFloat(String(raw).trim());
  return Number.isFinite(val) && val > 0 ? val : null;
}

function normalizeOneway(tags) {
  const ow = tags.oneway;
  if (ow === 'yes' || ow === 'true' || ow === '1') return { oneway: 'yes', onewaySource: 'osm' };
  if (ow === '-1' || ow === 'reverse') return { oneway: '-1', onewaySource: 'osm' };
  if (ow === 'no' || ow === 'false' || ow === '0') return { oneway: 'no', onewaySource: 'osm' };
  if (tags.junction === 'roundabout' || tags.junction === 'circular') {
    return { oneway: 'yes', onewaySource: 'osm_roundabout' };
  }
  return { oneway: 'unknown', onewaySource: 'unmapped' };
}

function polygonAreaSigned(pts) {
  let area = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    area += a[0] * b[1] - b[0] * a[1];
  }
  return area * 0.5;
}

function stripClosingPoint(ring) {
  if (ring.length > 2) {
    const first = ring[0];
    const last = ring[ring.length - 1];
    if (first[0] === last[0] && first[1] === last[1]) {
      return ring.slice(0, -1);
    }
  }
  return ring;
}

function computePolygonMetrics(ring) {
  const pts = stripClosingPoint(ring);
  if (pts.length < 3) return null;
  const signedArea = polygonAreaSigned(pts);
  const areaM2 = Math.abs(signedArea);
  if (areaM2 < 2.0) return null;

  let cx = 0;
  let cz = 0;
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [x, z] of pts) {
    cx += x;
    cz += z;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (z < minZ) minZ = z;
    if (z > maxZ) maxZ = z;
  }
  cx /= pts.length;
  cz /= pts.length;

  // Estimate dominant facade angle from longest edge
  let longestLenSq = 0;
  let angleRad = 0;
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i];
    const b = pts[(i + 1) % pts.length];
    const dx = b[0] - a[0];
    const dz = b[1] - a[1];
    const lenSq = dx * dx + dz * dz;
    if (lenSq > longestLenSq) {
      longestLenSq = lenSq;
      angleRad = Math.atan2(dz, dx);
    }
  }

  return {
    areaM2: Math.round(areaM2 * 10) / 10,
    centroid: [Math.round(cx * 100) / 100, Math.round(cz * 100) / 100],
    bbox: [minX, minZ, maxX, maxZ],
    widthApproxM: Math.round((maxX - minX) * 10) / 10,
    depthApproxM: Math.round((maxZ - minZ) * 10) / 10,
    angleRad: Number(angleRad.toFixed(4)),
    // Ensure consistent CCW winding in (x, z)
    outer: signedArea < 0 ? [...pts].reverse() : pts
  };
}

function classifyBuildingCategory(tags, areaM2) {
  const b = (tags.building || '').toLowerCase();
  const use = (tags['building:use'] || '').toLowerCase();
  const shop = tags.shop || '';
  const amenity = (tags.amenity || '').toLowerCase();

  if (b === 'temple' || b === 'church' || b === 'mosque' || b === 'shrine' || amenity === 'place_of_worship') {
    return 'religious';
  }
  if (amenity === 'bus_station' || b === 'transportation' || b === 'train_station') {
    return 'transit';
  }
  if (amenity === 'hospital' || amenity === 'clinic' || amenity === 'school' || amenity === 'college' || amenity === 'university' || amenity === 'police' || amenity === 'bank') {
    return 'civic';
  }
  if (shop || b === 'retail' || b === 'commercial' || b === 'mall' || b === 'supermarket' || use.includes('commercial') || use.includes('retail')) {
    return 'commercial';
  }
  if (b === 'hotel' || b === 'office' || use.includes('office')) {
    return 'commercial';
  }
  if (b === 'apartments' || b === 'residential' || b === 'house' || b === 'detached' || b === 'terrace' || use === 'residential') {
    return 'residential';
  }
  if (b === 'industrial' || b === 'warehouse' || b === 'service') {
    return 'industrial';
  }
  if (b === 'roof' || b === 'shed' || b === 'kiosk' || b === 'carport') {
    return 'shed';
  }
  // Heuristic only when OSM has building=yes without use tags:
  if (areaM2 > 180) return 'mixed_use';
  return 'residential';
}

function estimateBuildingHeight(tags, category) {
  const explicitH = parseNumericMeters(tags.height);
  if (explicitH !== null) {
    return {
      heightM: Math.round(explicitH * 100) / 100,
      levels: parsePositiveNumber(tags['building:levels']) || Math.max(1, Math.round(explicitH / BUILDING_LEVEL_HEIGHT_M)),
      heightSource: 'osm_height'
    };
  }

  const levels = parsePositiveNumber(tags['building:levels']);
  if (levels !== null) {
    const extra = category === 'commercial' || category === 'mixed_use' ? GROUND_FLOOR_COMMERCIAL_EXTRA_M : 0;
    const h = levels * BUILDING_LEVEL_HEIGHT_M + extra;
    return {
      heightM: Math.round(h * 100) / 100,
      levels,
      heightSource: 'osm_levels'
    };
  }

  const bType = (tags.building || 'yes').toLowerCase();
  let estLevels = DEFAULT_LEVELS_BY_TYPE[bType] ?? (category === 'commercial' || category === 'mixed_use' ? 3 : 2);
  if (bType === 'yes' && category === 'mixed_use') estLevels = 3;
  const extra = category === 'commercial' || category === 'mixed_use' ? GROUND_FLOOR_COMMERCIAL_EXTRA_M : 0;
  return {
    heightM: Math.round((estLevels * BUILDING_LEVEL_HEIGHT_M + extra) * 100) / 100,
    levels: estLevels,
    heightSource: 'estimated_building_type'
  };
}

/** Stitches OSM relation outer/inner member way node-lists into closed rings. */
function stitchMemberRings(members, wayMap, role) {
  const segments = [];
  for (const m of members) {
    if (m.type !== 'way' || (m.role || 'outer') !== role) continue;
    const way = wayMap.get(m.ref);
    if (way && Array.isArray(way.nodes) && way.nodes.length >= 2) {
      segments.push([...way.nodes]);
    }
  }
  const rings = [];
  while (segments.length > 0) {
    let ring = segments.shift();
    let changed = true;
    while (changed && ring[0] !== ring[ring.length - 1]) {
      changed = false;
      const tail = ring[ring.length - 1];
      const head = ring[0];
      for (let i = 0; i < segments.length; i++) {
        const seg = segments[i];
        if (seg[0] === tail) {
          ring = ring.concat(seg.slice(1));
          segments.splice(i, 1);
          changed = true;
          break;
        }
        if (seg[seg.length - 1] === tail) {
          ring = ring.concat(seg.slice(0, -1).reverse());
          segments.splice(i, 1);
          changed = true;
          break;
        }
        if (seg[seg.length - 1] === head) {
          ring = seg.slice(0, -1).concat(ring);
          segments.splice(i, 1);
          changed = true;
          break;
        }
        if (seg[0] === head) {
          ring = seg.slice(1).reverse().concat(ring);
          segments.splice(i, 1);
          changed = true;
          break;
        }
      }
    }
    if (ring.length >= 4 && ring[0] === ring[ring.length - 1]) {
      rings.push(ring);
    }
  }
  return rings;
}

function indexElements(rawPayloads) {
  const nodes = new Map();
  const ways = new Map();
  const relations = new Map();

  for (const payload of rawPayloads) {
    if (!payload || !Array.isArray(payload.elements)) continue;
    for (const el of payload.elements) {
      if (el.type === 'node') {
        const existing = nodes.get(el.id);
        nodes.set(el.id, existing ? { ...existing, ...el, tags: { ...(existing.tags || {}), ...(el.tags || {}) } } : el);
      } else if (el.type === 'way') {
        const existing = ways.get(el.id);
        ways.set(el.id, existing ? { ...existing, ...el, tags: { ...(existing.tags || {}), ...(el.tags || {}) } } : el);
      } else if (el.type === 'relation') {
        const existing = relations.get(el.id);
        relations.set(el.id, existing ? { ...existing, ...el, tags: { ...(existing.tags || {}), ...(el.tags || {}) } } : el);
      }
    }
  }
  return { nodes, ways, relations };
}

function wayNodesToLocal(nodeIds, nodes, projection) {
  const coords = [];
  const validNodeIds = [];
  for (const nid of nodeIds) {
    const n = nodes.get(nid);
    if (!n || typeof n.lat !== 'number' || typeof n.lon !== 'number') continue;
    const p = projection.toLocal(n.lat, n.lon);
    coords.push([p.x, p.z]);
    validNodeIds.push(nid);
  }
  return { coords, validNodeIds };
}

function closestPointOnSegment(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz;
  if (len2 < 1e-8) return { x: ax, z: az, dist: Math.hypot(px - ax, pz - az) };
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
  const qx = ax + t * abx;
  const qz = az + t * abz;
  return { x: qx, z: qz, dist: Math.hypot(px - qx, pz - qz) };
}

/**
 * Full-map road clearance solver:
 * Real OSM building footprints in Indian cities often have 1–4 m satellite-trace
 * offsets relative to GPS road centerlines, which causes corners of buildings to
 * stick into carriageways and sidewalks when extruded to 3D.
 *
 * Keeps real footprints in place while:
 *  - Removing tiny/sliver footprints whose centroids lie directly inside a road corridor.
 *  - Pushing/trimming encroaching building vertices smoothly behind the road/footpath
 *    curb line (preserving building shape away from the road & logging adjustments).
 */
function enforceRoadClearance(buildings, roads) {
  const bucketSize = 32;
  const grid = new Map();
  const groundRoads = roads.filter((r) => !r.bridge && r.layer <= 0 && r.points.length >= 2);

  for (const r of groundRoads) {
    const hasFootpath = r.priority >= 6 && r.widthM >= 8.5;
    const halfClear = r.widthM * 0.5 + (hasFootpath ? 1.5 : 0.65);
    for (let i = 0; i < r.points.length - 1; i++) {
      const a = r.points[i];
      const b = r.points[i + 1];
      const seg = {
        ax: a[0],
        az: a[1],
        bx: b[0],
        bz: b[1],
        halfClear,
        priority: r.priority
      };
      const gx0 = Math.floor((Math.min(a[0], b[0]) - halfClear) / bucketSize);
      const gx1 = Math.floor((Math.max(a[0], b[0]) + halfClear) / bucketSize);
      const gz0 = Math.floor((Math.min(a[1], b[1]) - halfClear) / bucketSize);
      const gz1 = Math.floor((Math.max(a[1], b[1]) + halfClear) / bucketSize);
      for (let gx = gx0; gx <= gx1; gx++) {
        for (let gz = gz0; gz <= gz1; gz++) {
          const key = `${gx},${gz}`;
          if (!grid.has(key)) grid.set(key, []);
          grid.get(key).push(seg);
        }
      }
    }
  }

  const getNearbySegs = (x, z) => {
    const gx = Math.floor(x / bucketSize);
    const gz = Math.floor(z / bucketSize);
    const seen = new Set();
    const list = [];
    for (let dx = -1; dx <= 1; dx++) {
      for (let dz = -1; dz <= 1; dz++) {
        const bucket = grid.get(`${gx + dx},${gz + dz}`);
        if (!bucket) continue;
        for (const seg of bucket) {
          if (!seen.has(seg)) {
            seen.add(seg);
            list.push(seg);
          }
        }
      }
    }
    return list;
  };

  const kept = [];
  let adjustedCount = 0;
  let removedCount = 0;

  for (const b of buildings) {
    // Keep custom-reconstructed bus stand footprints untouched
    if (b.category === 'transit' && /bus stand/i.test(b.name || '')) {
      kept.push(b);
      continue;
    }

    const origCx = b.centroid[0];
    const origCz = b.centroid[1];

    // Check if centroid sits directly on a road corridor (small road-straddling huts/porches)
    let centroidOnRoad = false;
    for (const seg of getNearbySegs(origCx, origCz)) {
      const cp = closestPointOnSegment(origCx, origCz, seg.ax, seg.az, seg.bx, seg.bz);
      if (cp.dist < seg.halfClear * 0.92 && b.areaM2 < 140) {
        centroidOnRoad = true;
        break;
      }
    }
    if (centroidOnRoad) {
      removedCount++;
      continue;
    }

    // Clone & iteratively push encroaching vertices strictly outside every nearby road corridor
    let pts = b.outer.map(([x, z]) => [x, z]);
    let modified = false;

    for (let pass = 0; pass < 6; pass++) {
      let anyPassMove = false;
      for (let i = 0; i < pts.length; i++) {
        let [vx, vz] = pts[i];
        const segs = getNearbySegs(vx, vz);
        for (const seg of segs) {
          const cp = closestPointOnSegment(vx, vz, seg.ax, seg.az, seg.bx, seg.bz);
          const minClear = seg.halfClear + 0.12;
          if (cp.dist < minClear) {
            // Pick outward direction consistent with the building's centroid side of the road
            const cpx = closestPointOnSegment(origCx, origCz, seg.ax, seg.az, seg.bx, seg.bz);
            let nx = origCx - cpx.x;
            let nz = origCz - cpx.z;
            let nLen = Math.hypot(nx, nz);
            if (nLen < 0.05) {
              nx = vx - cp.x;
              nz = vz - cp.z;
              nLen = Math.hypot(nx, nz);
            }
            if (nLen < 0.05) continue;
            nx /= nLen;
            nz /= nLen;
            vx = Math.round((cp.x + nx * minClear) * 100) / 100;
            vz = Math.round((cp.z + nz * minClear) * 100) / 100;
            pts[i] = [vx, vz];
            modified = true;
            anyPassMove = true;
          }
        }
      }
      if (!anyPassMove) break;
    }

    // Also catch any long facade edge whose midpoint still cuts across a road edge
    let extraPts = [];
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const c = pts[(i + 1) % pts.length];
      extraPts.push(a);
      const edgeLen = Math.hypot(c[0] - a[0], c[1] - a[1]);
      if (edgeLen > 7) {
        const samples = Math.min(4, Math.floor(edgeLen / 5));
        for (let s = 1; s < samples; s++) {
          const t = s / samples;
          let mx = a[0] + (c[0] - a[0]) * t;
          let mz = a[1] + (c[1] - a[1]) * t;
          let pushed = false;
          for (const seg of getNearbySegs(mx, mz)) {
            const cp = closestPointOnSegment(mx, mz, seg.ax, seg.az, seg.bx, seg.bz);
            const minClear = seg.halfClear + 0.12;
            if (cp.dist < minClear) {
              const cpx = closestPointOnSegment(origCx, origCz, seg.ax, seg.az, seg.bx, seg.bz);
              let nx = origCx - cpx.x;
              let nz = origCz - cpx.z;
              let nLen = Math.hypot(nx, nz) || 1;
              mx = Math.round((cp.x + (nx / nLen) * minClear) * 100) / 100;
              mz = Math.round((cp.z + (nz / nLen) * minClear) * 100) / 100;
              pushed = true;
              modified = true;
            }
          }
          if (pushed) extraPts.push([mx, mz]);
        }
      }
    }
    pts = extraPts;

    if (modified) {
      const metrics = computePolygonMetrics(pts);
      if (!metrics || metrics.areaM2 < 10.0) {
        removedCount++;
        continue;
      }
      // Verify final adjusted centroid AND every vertex clear of road carriageways
      let stillOnRoad = false;
      for (const seg of getNearbySegs(metrics.centroid[0], metrics.centroid[1])) {
        const cp = closestPointOnSegment(metrics.centroid[0], metrics.centroid[1], seg.ax, seg.az, seg.bx, seg.bz);
        if (cp.dist < seg.halfClear * 0.85) {
          stillOnRoad = true;
          break;
        }
      }
      if (!stillOnRoad) {
        // Drop rare squeezed sliver trapped between opposing parallel alleys
        for (const [vx, vz] of metrics.outer) {
          for (const seg of getNearbySegs(vx, vz)) {
            const cp = closestPointOnSegment(vx, vz, seg.ax, seg.az, seg.bx, seg.bz);
            const roadHW = seg.halfClear - (seg.priority >= 6 ? 1.5 : 0.65);
            if (cp.dist < roadHW - 0.05) {
              stillOnRoad = true;
              break;
            }
          }
          if (stillOnRoad) break;
        }
      }
      if (stillOnRoad) {
        removedCount++;
        continue;
      }
      adjustedCount++;
      kept.push({
        ...b,
        outer: metrics.outer,
        holes: [], // avoid self-crossing holes after vertex trimming
        centroid: metrics.centroid,
        areaM2: metrics.areaM2,
        widthApproxM: metrics.widthApproxM,
        depthApproxM: metrics.depthApproxM,
        angleRad: metrics.angleRad,
        roadClearanceAdjusted: true
      });
    } else {
      kept.push(b);
    }
  }

  return { buildings: kept, adjustedCount, removedCount };
}

/**
 * Main parser: turns cached raw Overpass payloads into structured Gandhipuram JSON.
 */
export function parseOSMDataset({
  roadData,
  buildingData,
  poiData,
  wardData,
  elevationData,
  projection,
  boundary
}) {
  const { nodes, ways, relations } = indexElements([roadData, buildingData, poiData, wardData]);

  const roads = [];
  const paths = [];
  const buildings = [];
  const landmarks = [];
  const shops = [];
  const landuse = [];
  const parks = [];
  const parking = [];
  const trafficNodes = [];
  const trees = [];
  const wards = [];
  const seenBuildingWayIds = new Set();

  // 1. Parse Roads & Footways
  for (const way of ways.values()) {
    const tags = way.tags || {};
    if (!tags.highway) continue;
    const cls = tags.highway;
    const { coords, validNodeIds } = wayNodesToLocal(way.nodes || [], nodes, projection);
    if (coords.length < 2) continue;

    // Keep ways that intersect the boundary (or within context margin)
    const touches = coords.some(([x, z]) => boundary.containsLocal(x, z, 150));
    if (!touches) continue;

    const defaults = ROAD_CLASS_DEFAULTS[cls] || { widthM: 6.0, lanes: 2, priority: 2 };
    const explicitWidth = parseNumericMeters(tags.width);
    const explicitLanes = parsePositiveNumber(tags.lanes);
    let widthM = defaults.widthM;
    let widthSource = 'estimated_highway_class';
    if (explicitWidth !== null) {
      widthM = Math.round(explicitWidth * 100) / 100;
      widthSource = 'osm_width';
    } else if (explicitLanes !== null) {
      widthM = Math.round(explicitLanes * 3.25 * 100) / 100;
      widthSource = 'osm_lanes';
    }

    const { oneway, onewaySource } = normalizeOneway(tags);
    const layer = parseInt(tags.layer || '0', 10) || 0;
    const isBridge = tags.bridge === 'yes' || tags.bridge === 'viaduct' || tags.man_made === 'bridge';

    const record = {
      osmId: way.id,
      highway: cls,
      name: tags.name || '',
      nameTa: tags['name:ta'] || '',
      ref: tags.ref || '',
      nodeIds: validNodeIds,
      points: coords,
      widthM,
      widthSource,
      lanes: explicitLanes || defaults.lanes,
      lanesSource: explicitLanes !== null ? 'osm' : 'estimated_highway_class',
      oneway,
      onewaySource,
      surface: tags.surface || 'unknown',
      maxspeed: tags.maxspeed || null,
      bridge: isBridge,
      layer,
      sidewalk: tags.sidewalk || 'unknown',
      junction: tags.junction || null,
      priority: defaults.priority,
      insideCore: coords.some(([x, z]) => boundary.containsLocal(x, z, 0))
    };

    if (DRIVABLE_HIGHWAYS.has(cls)) {
      roads.push(record);
    } else if (FOOT_HIGHWAYS.has(cls)) {
      paths.push(record);
    }
  }

  // 2. Parse Traffic & Transit Nodes (signals, crossings, bus stops, lights)
  for (const node of nodes.values()) {
    const tags = node.tags || {};
    if (typeof node.lat !== 'number' || typeof node.lon !== 'number') continue;
    const local = projection.toLocal(node.lat, node.lon);
    if (!boundary.containsLocal(local.x, local.z, 80)) continue;

    if (
      tags.highway === 'traffic_signals' ||
      tags.highway === 'crossing' ||
      tags.highway === 'bus_stop' ||
      tags.highway === 'mini_roundabout' ||
      tags.highway === 'turning_circle' ||
      tags.highway === 'street_lamp'
    ) {
      trafficNodes.push({
        osmId: node.id,
        type: tags.highway,
        name: tags.name || '',
        crossing: tags.crossing || null,
        pos: [local.x, local.z],
        lat: node.lat,
        lon: node.lon
      });
    }

    if (tags.natural === 'tree') {
      trees.push({
        osmId: node.id,
        species: tags.species || tags.genus || null,
        leafType: tags.leaf_type || null,
        pos: [local.x, local.z]
      });
    }

    if (tags.shop) {
      shops.push({
        osmId: `node/${node.id}`,
        shop: tags.shop,
        name: tags.name || '',
        nameTa: tags['name:ta'] || '',
        brand: tags.brand || '',
        street: tags['addr:street'] || '',
        pos: [local.x, local.z],
        lat: node.lat,
        lon: node.lon
      });
    }

    const isLandmarkNode =
      tags.place ||
      tags.historic ||
      tags.memorial ||
      tags.tourism === 'attraction' ||
      tags.amenity === 'bus_station' ||
      tags.amenity === 'place_of_worship' ||
      tags.amenity === 'hospital' ||
      tags.amenity === 'fuel' ||
      tags.power === 'substation' ||
      tags.power === 'station' ||
      /rajaji|power house|gandhipuram/i.test(tags.name || '');

    if (isLandmarkNode && tags.highway !== 'bus_stop') {
      landmarks.push({
        osmId: `node/${node.id}`,
        kind:
          tags.historic || tags.memorial
            ? 'monument'
            : tags.amenity || tags.power || tags.place || tags.tourism || 'landmark',
        name: tags.name || '',
        nameTa: tags['name:ta'] || '',
        geometryType: 'point',
        pos: [local.x, local.z],
        lat: node.lat,
        lon: node.lon,
        tags: {
          amenity: tags.amenity || null,
          place: tags.place || null,
          historic: tags.historic || null,
          power: tags.power || null
        }
      });
    }
  }

  // 3. Parse Building Multipolygon Relations first (mark outer/inner ways consumed)
  for (const rel of relations.values()) {
    const tags = rel.tags || {};
    if (!tags.building && !tags['building:part']) continue;
    const outerRings = stitchMemberRings(rel.members || [], ways, 'outer');
    const innerRings = stitchMemberRings(rel.members || [], ways, 'inner');
    if (outerRings.length === 0) continue;

    for (const m of rel.members || []) {
      if (m.type === 'way') seenBuildingWayIds.add(m.ref);
    }

    const { coords: outerLocal } = wayNodesToLocal(outerRings[0], nodes, projection);
    const metrics = computePolygonMetrics(outerLocal);
    if (!metrics) continue;
    if (!boundary.containsLocal(metrics.centroid[0], metrics.centroid[1], 100)) continue;

    const holes = innerRings
      .map((ir) => wayNodesToLocal(ir, nodes, projection).coords)
      .map((pts) => stripClosingPoint(pts))
      .filter((pts) => pts.length >= 3);

    const category = classifyBuildingCategory(tags, metrics.areaM2);
    const heightInfo = estimateBuildingHeight(tags, category);

    buildings.push({
      osmId: `relation/${rel.id}`,
      building: tags.building || 'yes',
      use: tags['building:use'] || null,
      category,
      name: tags.name || '',
      nameTa: tags['name:ta'] || '',
      shop: tags.shop || null,
      amenity: tags.amenity || null,
      street: tags['addr:street'] || null,
      outer: metrics.outer,
      holes,
      centroid: metrics.centroid,
      areaM2: metrics.areaM2,
      widthApproxM: metrics.widthApproxM,
      depthApproxM: metrics.depthApproxM,
      angleRad: metrics.angleRad,
      ...heightInfo,
      insideCore: boundary.containsLocal(metrics.centroid[0], metrics.centroid[1], 0)
    });
  }

  // 4. Parse Building Ways, Landuse, Parks, Parking, Landmark Polygons
  for (const way of ways.values()) {
    const tags = way.tags || {};
    const { coords } = wayNodesToLocal(way.nodes || [], nodes, projection);
    if (coords.length < 3) continue;

    const isClosed =
      way.nodes && way.nodes.length >= 4 && way.nodes[0] === way.nodes[way.nodes.length - 1];

    if (tags.building && !seenBuildingWayIds.has(way.id) && isClosed) {
      const metrics = computePolygonMetrics(coords);
      if (metrics && boundary.containsLocal(metrics.centroid[0], metrics.centroid[1], 100)) {
        const category = classifyBuildingCategory(tags, metrics.areaM2);
        const heightInfo = estimateBuildingHeight(tags, category);
        buildings.push({
          osmId: `way/${way.id}`,
          building: tags.building,
          use: tags['building:use'] || null,
          category,
          name: tags.name || '',
          nameTa: tags['name:ta'] || '',
          shop: tags.shop || null,
          amenity: tags.amenity || null,
          street: tags['addr:street'] || null,
          outer: metrics.outer,
          holes: [],
          centroid: metrics.centroid,
          areaM2: metrics.areaM2,
          widthApproxM: metrics.widthApproxM,
          depthApproxM: metrics.depthApproxM,
          angleRad: metrics.angleRad,
          ...heightInfo,
          insideCore: boundary.containsLocal(metrics.centroid[0], metrics.centroid[1], 0)
        });

        // Also register major landmark buildings (e.g., bus stations, temples, hospitals, substations)
        // in landmarks[] so Stage 6 landmark reconstruction and missions can locate them directly.
        if (
          tags.amenity === 'bus_station' ||
          tags.power === 'substation' ||
          tags.power === 'station' ||
          /gandhipuram.*bus|rajaji|power house/i.test(tags.name || '')
        ) {
          const ll = projection.toLatLon(metrics.centroid[0], metrics.centroid[1]);
          landmarks.push({
            osmId: `way/${way.id}`,
            kind: tags.amenity || tags.power || tags.building || 'landmark',
            name: tags.name || '',
            nameTa: tags['name:ta'] || '',
            geometryType: 'polygon',
            polygon: metrics.outer,
            pos: metrics.centroid,
            areaM2: metrics.areaM2,
            lat: Number(ll.lat.toFixed(6)),
            lon: Number(ll.lon.toFixed(6))
          });
        }
      }
      continue;
    }

    if (!isClosed) continue;
    const metrics = computePolygonMetrics(coords);
    if (!metrics || !boundary.containsLocal(metrics.centroid[0], metrics.centroid[1], 120)) continue;

    if (
      tags.amenity === 'bus_station' ||
      tags.power === 'substation' ||
      tags.power === 'station' ||
      tags.amenity === 'place_of_worship' ||
      tags.amenity === 'hospital' ||
      tags.amenity === 'school' ||
      tags.amenity === 'college' ||
      /gandhipuram.*bus|rajaji|power house/i.test(tags.name || '')
    ) {
      const ll = projection.toLatLon(metrics.centroid[0], metrics.centroid[1]);
      landmarks.push({
        osmId: `way/${way.id}`,
        kind: tags.amenity || tags.power || tags.leisure || 'landmark',
        name: tags.name || '',
        nameTa: tags['name:ta'] || '',
        geometryType: 'polygon',
        polygon: metrics.outer,
        pos: metrics.centroid,
        areaM2: metrics.areaM2,
        lat: Number(ll.lat.toFixed(6)),
        lon: Number(ll.lon.toFixed(6))
      });
    }

    if (tags.amenity === 'parking' || tags.amenity === 'motorcycle_parking') {
      parking.push({
        osmId: `way/${way.id}`,
        type: tags.amenity,
        name: tags.name || '',
        polygon: metrics.outer,
        centroid: metrics.centroid,
        areaM2: metrics.areaM2
      });
    } else if (tags.leisure === 'park' || tags.leisure === 'garden' || tags.landuse === 'grass') {
      parks.push({
        osmId: `way/${way.id}`,
        name: tags.name || '',
        type: tags.leisure || tags.landuse,
        polygon: metrics.outer,
        centroid: metrics.centroid,
        areaM2: metrics.areaM2
      });
    } else if (tags.landuse) {
      landuse.push({
        osmId: `way/${way.id}`,
        landuse: tags.landuse,
        name: tags.name || '',
        polygon: metrics.outer,
        areaM2: metrics.areaM2
      });
    }

    if (tags.shop) {
      shops.push({
        osmId: `way/${way.id}`,
        shop: tags.shop,
        name: tags.name || '',
        nameTa: tags['name:ta'] || '',
        brand: tags.brand || '',
        street: tags['addr:street'] || '',
        pos: metrics.centroid
      });
    }
  }

  // 5. Parse Official Ward Boundary Relations (reference only)
  for (const rel of relations.values()) {
    const tags = rel.tags || {};
    if (tags.boundary !== 'administrative') continue;
    const outerRings = stitchMemberRings(rel.members || [], ways, 'outer');
    if (outerRings.length === 0) continue;
    const polygons = outerRings
      .map((ring) => wayNodesToLocal(ring, nodes, projection).coords)
      .filter((pts) => pts.length >= 4);
    if (polygons.length > 0) {
      wards.push({
        osmId: `relation/${rel.id}`,
        name: tags.name || `Ward ${rel.id}`,
        adminLevel: tags.admin_level || null,
        polygons
      });
    }
  }

  // 6. Enforce full-map building-to-road clearance (prevents buildings encroaching onto roads/footpaths)
  const clearanceResult = enforceRoadClearance(buildings, roads);
  const finalBuildings = clearanceResult.buildings;

  // 7. Normalize Elevation Grid into local delta metres
  let elevation = null;
  if (elevationData && Array.isArray(elevationData.samples)) {
    const vals = elevationData.samples.map((s) => s.elevationM);
    const minM = Math.min(...vals);
    const maxM = Math.max(...vals);
    elevation = {
      source: elevationData.source,
      cols: elevationData.cols,
      rows: elevationData.rows,
      originElevationM: projection.originElevationM,
      minElevationM: minM,
      maxElevationM: maxM,
      reliefM: Math.round((maxM - minM) * 10) / 10,
      samples: elevationData.samples.map((s) => {
        const p = projection.toLocal(s.lat, s.lon, s.elevationM);
        return [p.x, p.y, p.z, s.elevationM];
      })
    };
  }

  return {
    meta: {
      schemaVersion: 1,
      location: 'Gandhipuram, Coimbatore, Tamil Nadu, India',
      attribution: 'Data © OpenStreetMap contributors, ODbL 1.0 (https://www.openstreetmap.org/copyright)',
      generatedAt: new Date().toISOString(),
      projection: projection.toJSON(),
      boundary: boundary.toJSON(),
      roadClearance: {
        adjustedBuildings: clearanceResult.adjustedCount,
        removedOnRoadBuildings: clearanceResult.removedCount
      },
      counts: {
        roads: roads.length,
        paths: paths.length,
        buildings: finalBuildings.length,
        landmarks: landmarks.length,
        shops: shops.length,
        trafficNodes: trafficNodes.length,
        parks: parks.length,
        parking: parking.length,
        landuse: landuse.length,
        trees: trees.length,
        wards: wards.length
      }
    },
    elevation,
    wards,
    landuse,
    parks,
    parking,
    roads,
    paths,
    buildings: finalBuildings,
    landmarks,
    shops,
    trafficNodes,
    trees
  };
}
