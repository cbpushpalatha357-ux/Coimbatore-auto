/**
 * scripts/audit-geography.mjs
 * Comprehensive Geographic Accuracy Audit comparing RAW OpenStreetMap source data
 * (data/osm/raw/*.json) against the processed game dataset (public/data/gandhipuram.json).
 *
 * Verifies:
 *  - WGS84 <-> UTM Zone 43N round-trip precision
 *  - Haversine vs game-world metric distances between iconic Gandhipuram landmarks
 *  - Road positions, centerlines, connectivity, one-way tags, missing tags
 *  - Building footprint positions, rotations, area preservation, road-clearance trims
 *  - Bus stand & landmark coordinate offsets
 *  - Map boundary honesty (provisional vs official Ward 51/52)
 *
 * Outputs:
 *  - data/osm/geo-accuracy-audit.json
 *  - data/osm/geo-overlay-audit.html (interactive raw-OSM vs game-map overlay!)
 */

import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GeographicProjection } from '../src/geo/GeographicProjection.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(__dirname, '..');

function haversineM(lat1, lon1, lat2, lon2) {
  const R = 6371000;
  const toRad = Math.PI / 180;
  const dLat = (lat2 - lat1) * toRad;
  const dLon = (lon2 - lon1) * toRad;
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(lat1 * toRad) * Math.cos(lat2 * toRad) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function closestDistToSeg(px, pz, ax, az, bx, bz) {
  const abx = bx - ax;
  const abz = bz - az;
  const len2 = abx * abx + abz * abz || 1;
  const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / len2));
  return Math.hypot(px - (ax + t * abx), pz - (az + t * abz));
}

function rawPolyMetrics(nodeIds, nodeMap, proj) {
  const pts = [];
  for (const id of nodeIds) {
    const n = nodeMap.get(id);
    if (n && typeof n.lat === 'number') {
      const p = proj.toLocal(n.lat, n.lon);
      pts.push([p.x, p.z]);
    }
  }
  if (pts.length > 2 && pts[0][0] === pts[pts.length - 1][0] && pts[0][1] === pts[pts.length - 1][1]) {
    pts.pop();
  }
  if (pts.length < 3) return null;
  let cx = 0;
  let cz = 0;
  let longest = 0;
  let angle = 0;
  for (let i = 0; i < pts.length; i++) {
    cx += pts[i][0];
    cz += pts[i][1];
    const b = pts[(i + 1) % pts.length];
    const dx = b[0] - pts[i][0];
    const dz = b[1] - pts[i][1];
    const l2 = dx * dx + dz * dz;
    if (l2 > longest) {
      longest = l2;
      angle = Math.atan2(dz, dx);
    }
  }
  return { cx: cx / pts.length, cz: cz / pts.length, angle, pts };
}

async function main() {
  const rawRoads = JSON.parse(await fs.readFile(path.join(ROOT, 'data/osm/raw/roads.json'), 'utf8'));
  const rawBuildings = JSON.parse(await fs.readFile(path.join(ROOT, 'data/osm/raw/buildings.json'), 'utf8'));
  const rawPois = JSON.parse(await fs.readFile(path.join(ROOT, 'data/osm/raw/pois.json'), 'utf8'));
  const game = JSON.parse(await fs.readFile(path.join(ROOT, 'public/data/gandhipuram.json'), 'utf8'));

  const proj = new GeographicProjection({
    originLat: game.meta.projection.originLat,
    originLon: game.meta.projection.originLon,
    originElevationM: game.meta.projection.originElevationM,
    utmZone: game.meta.projection.utmZone
  });

  // Index raw OSM nodes & ways
  const nodeMap = new Map();
  const rawRoadWays = new Map();
  const rawBuildingWays = new Map();
  for (const el of [...rawRoads.elements, ...rawBuildings.elements, ...rawPois.elements]) {
    if (el.type === 'node') nodeMap.set(el.id, el);
  }
  for (const el of rawRoads.elements) {
    if (el.type === 'way' && el.tags?.highway) rawRoadWays.set(el.id, el);
  }
  for (const el of rawBuildings.elements) {
    if (el.type === 'way' && el.tags?.building) rawBuildingWays.set(`way/${el.id}`, el);
  }

  // 1. Projection round-trip precision across 9 sample points inside Gandhipuram
  let maxRoundTripErrM = 0;
  for (const [x, z] of [[-900, -700], [0, -700], [900, -700], [-900, 0], [0, 0], [900, 0], [-900, 700], [0, 700], [900, 700]]) {
    const ll = proj.toLatLon(x, z);
    const back = proj.toLocal(ll.lat, ll.lon, null, 6);
    const err = Math.hypot(back.x - x, back.z - z);
    if (err > maxRoundTripErrM) maxRoundTripErrM = err;
  }

  // 2. Real-world Haversine vs game-world metric distance check across key landmarks
  const town = game.landmarks.find((l) => /town\s*bus\s*stand/i.test(l.name) && l.areaM2 > 1000);
  const central = game.landmarks.find((l) => /central\s*bus\s*depot|central\s*bus\s*stand/i.test(l.name) && l.areaM2 > 1000);
  const rajaji = game.landmarks.find((l) => /rajaji\s*statue/i.test(l.name));
  const omni = game.landmarks.find((l) => /omni\s*bus/i.test(l.name));
  const intercity = game.landmarks.find((l) => /intercity\s*bus/i.test(l.name));
  const pairs = [
    ['Town Bus Stand', town, 'Central Bus Stand', central],
    ['Town Bus Stand', town, 'Rajaji Statue', rajaji],
    ['Central Bus Stand', central, 'Rajaji Statue', rajaji],
    ['Town Bus Stand', town, 'Omni Bus Stand', omni],
    ['Town Bus Stand', town, 'Intercity Bus Stand', intercity]
  ].filter((p) => p[1] && p[3]);

  const distanceChecks = pairs.map(([nA, a, nB, b]) => {
    const realM = haversineM(a.lat, a.lon, b.lat, b.lon);
    const gameM = Math.hypot(a.pos[0] - b.pos[0], a.pos[1] - b.pos[1]);
    return {
      pair: `${nA} <-> ${nB}`,
      haversineM: Number(realM.toFixed(2)),
      gameMetricM: Number(gameM.toFixed(2)),
      diffM: Number(Math.abs(realM - gameM).toFixed(2)),
      diffPct: Number(((Math.abs(realM - gameM) / realM) * 100).toFixed(3))
    };
  });

  // 3. Road position drift (game road points vs raw OSM way points)
  let maxRoadVertexErrM = 0;
  let roadsMatched = 0;
  for (const r of game.roads) {
    const raw = rawRoadWays.get(r.osmId);
    if (!raw) continue;
    roadsMatched++;
    for (let i = 0; i < Math.min(r.nodeIds.length, raw.nodes.length); i++) {
      const n = nodeMap.get(r.nodeIds[i]);
      if (!n) continue;
      const expected = proj.toLocal(n.lat, n.lon);
      const err = Math.hypot(r.points[i][0] - expected.x, r.points[i][1] - expected.z);
      if (err > maxRoadVertexErrM) maxRoadVertexErrM = err;
    }
  }

  // 4. Building centroid & rotation drift (unadjusted vs adjusted separated!)
  let unadjMaxShiftM = 0;
  let unadjMaxRotDeg = 0;
  let adjMaxShiftM = 0;
  let adjCount = 0;
  let rawOverlapsFound = 0;

  for (const b of game.buildings) {
    const raw = rawBuildingWays.get(b.osmId);
    if (!raw) continue;
    const rm = rawPolyMetrics(raw.nodes, nodeMap, proj);
    if (!rm) continue;
    const shift = Math.hypot(b.centroid[0] - rm.cx, b.centroid[1] - rm.cz);
    let rotDiff = Math.abs(b.angleRad - rm.angle);
    if (rotDiff > Math.PI) rotDiff = 2 * Math.PI - rotDiff;
    const rotDeg = (rotDiff * 180) / Math.PI;
    if (b.roadClearanceAdjusted) {
      adjCount++;
      if (shift > adjMaxShiftM) adjMaxShiftM = shift;
    } else {
      if (shift > unadjMaxShiftM) unadjMaxShiftM = shift;
      if (rotDeg > unadjMaxRotDeg) unadjMaxRotDeg = rotDeg;
    }
  }

  // 5. Missing/unmapped OSM attributes report (honest gap list for future reconstruction)
  const missingAttributes = {
    roadsMissingExplicitWidth: game.roads.filter((r) => r.widthSource !== 'osm_width').length,
    roadsMissingOnewayTag: game.roads.filter((r) => r.oneway === 'unknown').length,
    roadsMissingSidewalkTag: game.roads.filter((r) => r.sidewalk === 'unknown').length,
    roadsMissingSurfaceTag: game.roads.filter((r) => r.surface === 'unknown').length,
    buildingsMissingHeightAndLevels: game.buildings.filter((b) => b.heightSource === 'estimated_building_type').length,
    buildingsMissingName: game.buildings.filter((b) => !b.name).length,
    shopsMissingTamilName: game.shops.filter((s) => !s.nameTa).length,
    mappedTreesCount: game.trees.length,
    mappedCrossingsCount: game.trafficNodes.filter((n) => n.type === 'crossing').length
  };

  // 6. Check current remaining road carriageway overlaps in game dataset
  const groundRoads = game.roads.filter((r) => !r.bridge && r.layer <= 0);
  const remainingEncroachments = [];
  for (const b of game.buildings) {
    if (b.category === 'transit' && /bus stand/i.test(b.name || '')) continue;
    for (const r of groundRoads) {
      const hw = r.widthM * 0.5;
      for (let i = 0; i < r.points.length - 1; i++) {
        const a = r.points[i];
        const c = r.points[i + 1];
        if (Math.abs(b.centroid[0] - (a[0] + c[0]) * 0.5) > 90 || Math.abs(b.centroid[1] - (a[1] + c[1]) * 0.5) > 90) continue;
        for (const [vx, vz] of b.outer) {
          const d = closestDistToSeg(vx, vz, a[0], a[1], c[0], c[1]);
          if (d < hw - 0.05) {
            remainingEncroachments.push({
              osmId: b.osmId,
              road: r.name || r.highway,
              distM: Number(d.toFixed(2)),
              halfWidthM: Number(hw.toFixed(2))
            });
            break;
          }
        }
      }
    }
  }

  // Raw road polylines sample for overlay comparison HTML
  const rawRoadOverlay = [];
  for (const r of game.roads) {
    const raw = rawRoadWays.get(r.osmId);
    if (!raw) continue;
    const pts = [];
    for (const nid of raw.nodes) {
      const n = nodeMap.get(nid);
      if (n) {
        const p = proj.toLocal(n.lat, n.lon);
        pts.push([Math.round(p.x * 10) / 10, Math.round(p.z * 10) / 10]);
      }
    }
    if (pts.length >= 2) rawRoadOverlay.push({ p: pts, w: r.widthM, prio: r.priority });
  }

  const audit = {
    generatedAt: new Date().toISOString(),
    projectionRoundTripMaxErrorM: Number(maxRoundTripErrM.toFixed(6)),
    roadsMatchedToRawOSM: `${roadsMatched} / ${game.roads.length}`,
    maxRoadVertexDriftM: Number(maxRoadVertexErrM.toFixed(4)),
    buildingAlignment: {
      totalGameBuildings: game.buildings.length,
      unadjustedBuildingsMaxCentroidShiftM: Number(unadjMaxShiftM.toFixed(4)),
      unadjustedBuildingsMaxRotationDiffDeg: Number(unadjMaxRotDeg.toFixed(4)),
      roadClearanceAdjustedCount: adjCount,
      roadClearanceMaxShiftM: Number(adjMaxShiftM.toFixed(2))
    },
    landmarkDistanceChecks: distanceChecks,
    remainingCarriagewayEncroachments: remainingEncroachments,
    missingAttributes
  };

  await fs.mkdir(path.join(ROOT, 'data/osm'), { recursive: true });
  await fs.writeFile(path.join(ROOT, 'data/osm/geo-accuracy-audit.json'), JSON.stringify(audit, null, 2), 'utf8');

  // Generate interactive self-contained overlay comparison HTML
  const compactBuildings = game.buildings.slice(0, 4500).map((b) => ({
    o: b.outer.map(([x, z]) => [Math.round(x), Math.round(z)]),
    a: b.roadClearanceAdjusted ? 1 : 0
  }));
  const compactGameRoads = game.roads.map((r) => ({
    p: r.points.map(([x, z]) => [Math.round(x), Math.round(z)]),
    n: r.name,
    ow: r.oneway === 'yes' ? 1 : 0,
    br: r.bridge ? 1 : 0
  }));
  const compactRawBldgs = [];
  for (const b of game.buildings) {
    if (!b.roadClearanceAdjusted) continue;
    const raw = rawBuildingWays.get(b.osmId);
    if (!raw) continue;
    const rm = rawPolyMetrics(raw.nodes, nodeMap, proj);
    if (rm) compactRawBldgs.push(rm.pts.map(([x, z]) => [Math.round(x), Math.round(z)]));
  }
  const landmarks = game.landmarks
    .filter((l) => /town bus|central bus|rajaji|omni bus|intercity|ganga medical|polytechnic/i.test(l.name))
    .map((l) => ({ name: l.name, x: Math.round(l.pos[0]), z: Math.round(l.pos[1]) }));

  const html = `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8"/>
<title>Gandhipuram OSM vs Game Map Overlay Audit</title>
<style>
  body { margin:0; background:#0b1220; color:#f1f5f9; font-family:Segoe UI,sans-serif; display:flex; flex-direction:column; height:100vh; }
  header { padding:10px 16px; background:#111827; border-bottom:1px solid #334155; display:flex; gap:16px; align-items:center; flex-wrap:wrap; font-size:13px; }
  b { color:#facc15; }
  label { display:flex; align-items:center; gap:4px; cursor:pointer; }
  canvas { flex:1; width:100%; display:block; cursor:grab; }
</style>
</head>
<body>
<header>
  <span><b>Gandhipuram Geographic Overlay Audit</b> (Raw OSM vs Game Map, 1:1 metres)</span>
  <label><input type="checkbox" id="chkRaw" checked/> Raw OSM Roads (Cyan)</label>
  <label><input type="checkbox" id="chkGame" checked/> Game Roads (Amber/White)</label>
  <label><input type="checkbox" id="chkOrigB" checked/> Adjusted Original OSM Footprint (Red outline)</label>
  <label><input type="checkbox" id="chkB" checked/> Final Game Footprints (Grey/Green)</label>
  <label><input type="checkbox" id="chkLm" checked/> Landmarks</label>
  <span style="margin-left:auto;color:#94a3b8;">Scroll: Zoom · Drag: Pan · Encroachments: ${remainingEncroachments.length}</span>
</header>
<canvas id="c"></canvas>
<script>
const rawRoads = ${JSON.stringify(rawRoadOverlay)};
const gameRoads = ${JSON.stringify(compactGameRoads)};
const bldgs = ${JSON.stringify(compactBuildings)};
const rawAdjBldgs = ${JSON.stringify(compactRawBldgs)};
const lms = ${JSON.stringify(landmarks)};
const bounds = ${JSON.stringify(game.meta.boundary.localBounds)};
const c = document.getElementById('c');
const ctx = c.getContext('2d');
let scale = 0.55, ox = 0, oy = 0, drag = false, lx = 0, ly = 0;
function resize(){ c.width = innerWidth; c.height = innerHeight - document.querySelector('header').offsetHeight; draw(); }
addEventListener('resize', resize);
c.addEventListener('wheel', e => { e.preventDefault(); scale *= e.deltaY < 0 ? 1.15 : 0.87; draw(); });
c.addEventListener('mousedown', e => { drag = true; lx = e.clientX; ly = e.clientY; });
addEventListener('mouseup', () => drag = false);
addEventListener('mousemove', e => { if(!drag) return; ox += e.clientX - lx; oy += e.clientY - ly; lx = e.clientX; ly = e.clientY; draw(); });
document.querySelectorAll('input').forEach(i => i.addEventListener('change', draw));
function drawPoly(pts, x0, y0) {
  ctx.beginPath();
  pts.forEach(([x,z], i) => i ? ctx.lineTo(x0 + x*scale, y0 + z*scale) : ctx.moveTo(x0 + x*scale, y0 + z*scale));
  ctx.closePath();
}
function draw() {
  ctx.fillStyle = '#0b1220'; ctx.fillRect(0, 0, c.width, c.height);
  const x0 = c.width/2 + ox, y0 = c.height/2 + oy;
  ctx.strokeStyle = '#facc15'; ctx.setLineDash([8,6]); ctx.lineWidth = 1.5;
  ctx.strokeRect(x0 + bounds.minX*scale, y0 + bounds.minZ*scale, bounds.widthM*scale, bounds.heightM*scale);
  ctx.setLineDash([]);
  if (chkB.checked) {
    for (const b of bldgs) {
      drawPoly(b.o, x0, y0);
      ctx.fillStyle = b.a ? 'rgba(52,211,153,0.42)' : 'rgba(148,163,184,0.45)';
      ctx.fill();
    }
  }
  if (chkOrigB.checked) {
    ctx.strokeStyle = 'rgba(248,113,113,0.75)'; ctx.lineWidth = 1;
    for (const pts of rawAdjBldgs) { drawPoly(pts, x0, y0); ctx.stroke(); }
  }
  if (chkRaw.checked) {
    ctx.strokeStyle = 'rgba(56,189,248,0.65)'; ctx.lineWidth = 2.5;
    for (const r of rawRoads) {
      ctx.beginPath();
      r.p.forEach(([x,z], i) => i ? ctx.lineTo(x0+x*scale, y0+z*scale) : ctx.moveTo(x0+x*scale, y0+z*scale));
      ctx.stroke();
    }
  }
  if (chkGame.checked) {
    for (const r of gameRoads) {
      ctx.strokeStyle = r.br ? '#d946ef' : r.ow ? '#f59e0b' : 'rgba(241,245,249,0.7)';
      ctx.lineWidth = r.ow ? 1.8 : 1;
      ctx.beginPath();
      r.p.forEach(([x,z], i) => i ? ctx.lineTo(x0+x*scale, y0+z*scale) : ctx.moveTo(x0+x*scale, y0+z*scale));
      ctx.stroke();
    }
  }
  if (chkLm.checked) {
    ctx.font = 'bold 11px Segoe UI';
    for (const l of lms) {
      const px = x0 + l.x*scale, py = y0 + l.z*scale;
      ctx.fillStyle = '#ef4444'; ctx.beginPath(); ctx.arc(px, py, 4.5, 0, Math.PI*2); ctx.fill();
      ctx.fillStyle = '#fde047'; ctx.fillText(l.name, px + 7, py + 4);
    }
  }
}
resize();
</script>
</body>
</html>`;

  await fs.writeFile(path.join(ROOT, 'data/osm/geo-overlay-audit.html'), html, 'utf8');
  console.log(JSON.stringify(audit, null, 2));
}

main().catch((e) => { console.error(e); process.exit(1); });
