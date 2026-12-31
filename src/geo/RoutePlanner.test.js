import test from 'node:test';
import assert from 'node:assert/strict';
import { findRoadRoute, computeRouteLength, simplifyCollinear } from './RoutePlanner.js';
import { getTamilRoadName, formatCountdown } from '../missions/DialogueBank.js';

function makeMockNetwork() {
  const nodes = new Map([
    [1, { id: 1, x: 0, z: 0, edges: [] }],
    [2, { id: 2, x: 50, z: 0, edges: [] }],
    [3, { id: 3, x: 100, z: 0, edges: [] }],
    [4, { id: 4, x: 100, z: 60, edges: [] }],
    [5, { id: 5, x: 50, z: 120, edges: [] }]
  ]);
  const addEdge = (a, b, priority = 6) => {
    const na = nodes.get(a);
    const nb = nodes.get(b);
    const len = Math.hypot(nb.x - na.x, nb.z - na.z);
    na.edges.push({ from: a, to: b, len, priority });
    nb.edges.push({ from: b, to: a, len, priority });
  };
  addEdge(1, 2, 7);
  addEdge(2, 3, 7);
  addEdge(3, 4, 7);
  addEdge(1, 5, 3);
  addEdge(5, 4, 3);
  return { nodes };
}

test('findRoadRoute finds shortest street path along major corridor', () => {
  const net = makeMockNetwork();
  const route = findRoadRoute(net, 0, 0, 100, 60);
  assert.ok(route.length >= 3);
  assert.deepEqual(route[0], [0, 0]);
  assert.deepEqual(route[route.length - 1], [100, 60]);
  const len = computeRouteLength(route);
  assert.ok(len >= 150 && len <= 170);
});

test('simplifyCollinear removes closely spaced points while preserving ends', () => {
  const pts = [[0, 0], [1, 0], [2, 0], [10, 0], [20, 0]];
  const out = simplifyCollinear(pts, 4);
  assert.deepEqual(out, [[0, 0], [10, 0], [20, 0]]);
});

test('Tamil road lookup & countdown formatting work accurately', () => {
  assert.equal(getTamilRoadName('Cross Cut Road'), 'கிராஸ் கட் சாலை');
  assert.equal(getTamilRoadName('100 Feet Road'), '100 அடி சாலை');
  assert.equal(formatCountdown(502), '8:22 left');
  assert.equal(formatCountdown(-5), '0:00 left');
});
