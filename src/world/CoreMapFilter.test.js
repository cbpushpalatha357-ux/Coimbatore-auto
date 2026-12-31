import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildCoreGandhipuramDataset } from './CoreMapFilter.js';

test('CoreMapFilter trims unstructured alleys and keeps major Gandhipuram arteries', () => {
  const raw = JSON.parse(fs.readFileSync(new URL('../../public/data/gandhipuram.json', import.meta.url), 'utf8'));
  const core = buildCoreGandhipuramDataset(raw);

  assert.ok(core.roads.length < raw.roads.length * 0.4, `expected compact road graph, got ${core.roads.length}/${raw.roads.length}`);
  assert.ok(core.roads.length >= 100, `expected sufficient core arteries, got ${core.roads.length}`);
  assert.ok(core.buildings.length < raw.buildings.length, `expected scattered huts trimmed, got ${core.buildings.length}/${raw.buildings.length}`);
  assert.ok(core.buildings.length >= 500, `expected dense commercial corridor buildings, got ${core.buildings.length}`);

  const names = core.roads.map((r) => (r.name || '').toLowerCase()).join(' | ');
  for (const key of ['cross cut', 'nanjappa', 'sathy', '100 feet']) {
    assert.ok(names.includes(key), `missing major corridor: ${key}`);
  }
  const transit = core.buildings.filter((b) => b.category === 'transit');
  assert.ok(transit.length >= 1, 'transit landmarks must be preserved');
});

test('CoreMapFilter excludes tiny buildings and distant residential huts', () => {
  const sample = {
    meta: { boundary: { localBounds: { minX: -500, maxX: 500, minZ: -500, maxZ: 500 } } },
    roads: [
      { id: 'main', name: 'Cross Cut Road', priority: 7, points: [[-100, 0], [100, 0]] },
      { id: 'alley', name: '', priority: 3, points: [[300, 300], [340, 300]] }
    ],
    buildings: [
      { id: 'shop', category: 'commercial', areaM2: 120, centroid: [0, 15], outer: [[-5, 10], [5, 10], [5, 20], [-5, 20]] },
      { id: 'tiny', category: 'residential', areaM2: 12, centroid: [0, 8], outer: [[-1, 7], [1, 7], [1, 9], [-1, 9]] },
      { id: 'far', category: 'residential', areaM2: 90, centroid: [320, 320], outer: [[315, 315], [325, 315], [325, 325], [315, 325]] },
      { id: 'bus', category: 'transit', areaM2: 400, centroid: [320, -250], outer: [[300, -260], [340, -260], [340, -240], [300, -240]] }
    ],
    trafficNodes: [
      { id: 't1', pos: [10, 0] },
      { id: 't2', pos: [320, 300] }
    ],
    shops: [
      { id: 's1', pos: [10, 18] },
      { id: 's2', pos: [320, 300] }
    ]
  };
  const out = buildCoreGandhipuramDataset(sample);
  assert.deepEqual(out.roads.map((r) => r.id), ['main']);
  assert.deepEqual(out.buildings.map((b) => b.id), ['shop', 'bus']);
  assert.deepEqual(out.trafficNodes.map((n) => n.id), ['t1']);
  assert.deepEqual(out.shops.map((s) => s.id), ['s1']);
});
