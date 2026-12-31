/**
 * RoutePlanner.js
 * Pure shortest-path route planner over Gandhipuram's real OSM RoadNetworkLoader graph.
 * Uses a fast A* search to generate ordered [x, z] waypoints following real drivable streets
 * for both the circular minimap route line and the 3D yellow chevron guidance ribbon.
 */

export function snapPointToNode(nodesMap, x, z, maxSearch = Infinity) {
  let bestId = null;
  let bestD2 = maxSearch * maxSearch;
  for (const [id, node] of nodesMap.entries()) {
    if (!node.edges || node.edges.length === 0) continue;
    const d2 = (node.x - x) ** 2 + (node.z - z) ** 2;
    if (d2 < bestD2) {
      bestD2 = d2;
      bestId = id;
    }
  }
  return bestId;
}

/**
 * Computes shortest road path between two world coordinates on the OSM road graph.
 * Returns array of [x, z] points (including start and goal snaps).
 */
export function findRoadRoute(roadNetwork, startX, startZ, goalX, goalZ, maxIterations = 2400) {
  if (!roadNetwork || !roadNetwork.nodes || roadNetwork.nodes.size === 0) {
    return [[startX, startZ], [goalX, goalZ]];
  }

  const startId = snapPointToNode(roadNetwork.nodes, startX, startZ);
  const goalId = snapPointToNode(roadNetwork.nodes, goalX, goalZ);
  if (startId == null || goalId == null) {
    return [[startX, startZ], [goalX, goalZ]];
  }
  if (startId === goalId) {
    return [[startX, startZ], [goalX, goalZ]];
  }

  const goalNode = roadNetwork.nodes.get(goalId);
  const gScore = new Map([[startId, 0]]);
  const cameFrom = new Map();
  const closed = new Set();

  // Simple binary-free min-selection open set (fast on ~1-2k Gandhipuram nodes)
  const open = [{ id: startId, f: Math.hypot(goalNode.x - startX, goalNode.z - startZ) }];
  const openSet = new Set([startId]);

  let found = false;
  let iter = 0;
  let closestId = startId;
  let closestH = Math.hypot(goalNode.x - startX, goalNode.z - startZ);

  while (open.length > 0 && iter++ < maxIterations) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) {
      if (open[i].f < open[bestIdx].f) bestIdx = i;
    }
    const current = open.splice(bestIdx, 1)[0];
    openSet.delete(current.id);

    if (current.id === goalId) {
      found = true;
      break;
    }
    closed.add(current.id);

    const node = roadNetwork.nodes.get(current.id);
    if (!node) continue;
    const curG = gScore.get(current.id) ?? Infinity;

    const hNow = Math.hypot(goalNode.x - node.x, goalNode.z - node.z);
    if (hNow < closestH) {
      closestH = hNow;
      closestId = current.id;
    }

    for (const edge of node.edges) {
      const nextId = edge.to;
      if (closed.has(nextId)) continue;
      const nextNode = roadNetwork.nodes.get(nextId);
      if (!nextNode) continue;

      // Slightly prefer wider/major commercial roads like Cross Cut & 100 Feet Road
      const roadBias = edge.priority >= 7 ? 0.86 : edge.priority >= 5 ? 0.96 : 1.12;
      const tentativeG = curG + edge.len * roadBias;
      if (tentativeG < (gScore.get(nextId) ?? Infinity)) {
        cameFrom.set(nextId, current.id);
        gScore.set(nextId, tentativeG);
        const h = Math.hypot(goalNode.x - nextNode.x, goalNode.z - nextNode.z);
        const f = tentativeG + h;
        if (!openSet.has(nextId)) {
          open.push({ id: nextId, f });
          openSet.add(nextId);
        } else {
          const item = open.find((o) => o.id === nextId);
          if (item) item.f = f;
        }
      }
    }
  }

  const endId = found ? goalId : closestId;
  const rev = [];
  let cursor = endId;
  while (cursor != null) {
    const n = roadNetwork.nodes.get(cursor);
    if (n) rev.push([n.x, n.z]);
    if (cursor === startId) break;
    cursor = cameFrom.get(cursor);
  }
  rev.reverse();

  if (rev.length < 2) {
    return [[startX, startZ], [goalX, goalZ]];
  }

  // Smooth endpoints to exact auto/target positions
  rev[0] = [startX, startZ];
  rev.push([goalX, goalZ]);
  return simplifyCollinear(rev, 3.0);
}

/** Lightly removes tiny clustered duplicate points while preserving corners cleanly. */
export function simplifyCollinear(points, minSpacing = 3.0) {
  if (points.length <= 2) return points;
  const out = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const prev = out[out.length - 1];
    const curr = points[i];
    if (Math.hypot(curr[0] - prev[0], curr[1] - prev[1]) >= minSpacing) {
      out.push(curr);
    }
  }
  out.push(points[points.length - 1]);
  return out;
}

/**
 * Total polyline length in metres.
 */
export function computeRouteLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) {
    total += Math.hypot(points[i][0] - points[i - 1][0], points[i][1] - points[i - 1][1]);
  }
  return total;
}
