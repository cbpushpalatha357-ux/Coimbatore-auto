import test from 'node:test';
import assert from 'node:assert/strict';
import { getPedestrianCatalog, VARIANT_COUNT } from './PedestrianCatalog.js';
import { VEHICLE_ARCHETYPES, buildWeightedVehiclePool, pickVehicleKey } from '../traffic/VehicleCatalog.js';

test('PedestrianCatalog generates 500 richly varied South Indian variants', () => {
  const cat = getPedestrianCatalog();
  assert.equal(cat.length, VARIANT_COUNT);
  assert.equal(cat.length, 500);

  const archetypes = new Set();
  const skins = new Set();
  const primaries = new Set();
  const signatures = new Set();

  for (const v of cat) {
    assert.ok(v.heightScale >= 0.85 && v.heightScale <= 1.15, `Invalid height ${v.heightScale}`);
    assert.ok(v.buildScale >= 0.85 && v.buildScale <= 1.2, `Invalid build ${v.buildScale}`);
    archetypes.add(v.archetype);
    skins.add(v.skinHex);
    primaries.add(v.primaryHex);
    signatures.add(`${v.archetype}|${v.skinHex}|${v.hairHex}|${v.primaryHex}|${v.secondaryHex}|${v.accessory}|${v.hairStyle}`);
  }

  assert.ok(archetypes.size >= 8, 'Expected at least 8 distinct attire archetypes');
  assert.ok(skins.size >= 6, 'Expected at least 6 distinct South Indian skin tones');
  assert.ok(primaries.size >= 16, 'Expected at least 16 distinct clothing colors');
  assert.ok(signatures.size >= 380, `Expected high uniqueness across 500 variants, got ${signatures.size}`);
});

test('VehicleCatalog defines 15 distinct AI vehicle archetypes all represented immediately', () => {
  assert.equal(VEHICLE_ARCHETYPES.length, 15);
  const pool = buildWeightedVehiclePool();
  assert.ok(pool.length >= 100);

  const first15 = new Set();
  for (let i = 0; i < 15; i++) {
    first15.add(pickVehicleKey(i, pool));
  }
  assert.equal(first15.size, 15, 'First 15 spawned itineraries must cover all 15 vehicle archetypes');

  for (const v of VEHICLE_ARCHETYPES) {
    assert.ok(v.radius > 0.5 && v.radius < 6, `Invalid radius for ${v.key}`);
    assert.ok(v.speedMin > 0 && v.speedMax > v.speedMin, `Invalid speed range for ${v.key}`);
    assert.ok(v.colors.length >= 1, `Missing colors for ${v.key}`);
  }
});
