/**
 * CoreMapFilter.js
 * Filters the raw OSM Gandhipuram dataset down to a clean, structured,
 * game-ready core road network and commercial building blocks (matching the
 * user's schematic Gandhipuram map — removing unstructured tiny side alleys
 * and distant scattered residential shacks).
 * Pure JS (zero DOM/Three deps) so it can be unit-tested via node:test.
 */

const MAJOR_NAME_RE =
  /cross\s*cut|100\s*feet|nanjappa|bharathiy|power\s*house|powerhouse|sathy|sathi|sanganoor|rathinapuri|radhakrishnan|sastri|alagappa|vkk\s*menon|patel|balasundaram|gandhipuram\s*flyover|siddhapudur|raju\s*naidu|vivekan|tank\s*road|krishnasamy|sivananda|north\s*coimbatore|avinashi|mettupalayam/i;

function minDistToRoadSq(px, pz, coreRoads) {
  let best = Infinity;
  for (let i = 0; i < coreRoads.length; i++) {
    const pts = coreRoads[i].points;
    for (let j = 0; j < pts.length - 1; j++) {
      const ax = pts[j][0];
      const az = pts[j][1];
      const bx = pts[j + 1][0];
      const bz = pts[j + 1][1];
      const abx = bx - ax;
      const abz = bz - az;
      const l2 = abx * abx + abz * abz || 1;
      const t = Math.max(0, Math.min(1, ((px - ax) * abx + (pz - az) * abz) / l2));
      const dx = px - (ax + t * abx);
      const dz = pz - (az + t * abz);
      const d2 = dx * dx + dz * dz;
      if (d2 < best) best = d2;
    }
  }
  return best;
}

export function buildCoreGandhipuramDataset(dataset) {
  // Keep only structured arterial, flyover, and major named Gandhipuram roads
  const coreRoads = (dataset.roads || []).filter(
    (r) =>
      r.points &&
      r.points.length >= 2 &&
      (r.priority >= 5 || MAJOR_NAME_RE.test(r.name || ''))
  );

  // Keep structured buildings along the core arterial corridors (no scattered huts)
  const maxDistSq = 74 * 74;
  const coreBuildings = (dataset.buildings || []).filter((b) => {
    if (!b.outer || b.outer.length < 3 || !b.centroid) return false;
    if ((b.areaM2 || 0) < 28) return false;
    if (b.category === 'transit' || b.category === 'religious' || b.category === 'civic' || b.category === 'commercial') {
      return true;
    }
    return minDistToRoadSq(b.centroid[0], b.centroid[1], coreRoads) <= maxDistSq;
  });

  // Ensure traffic nodes & shops stay anchored to the core road grid
  const nodeDistSq = 45 * 45;
  const coreTrafficNodes = (dataset.trafficNodes || []).filter(
    (n) => n.pos && minDistToRoadSq(n.pos[0], n.pos[1], coreRoads) <= nodeDistSq
  );

  const coreShops = (dataset.shops || []).filter(
    (s) => s.pos && minDistToRoadSq(s.pos[0], s.pos[1], coreRoads) <= 65 * 65
  );

  return {
    ...dataset,
    roads: coreRoads,
    buildings: coreBuildings,
    trafficNodes: coreTrafficNodes,
    shops: coreShops
  };
}
