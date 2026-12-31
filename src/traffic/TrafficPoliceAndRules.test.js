import test from 'node:test';
import assert from 'node:assert/strict';
import { TrafficSignalController } from './TrafficSignalController.js';
import { CoimbatoreTrafficRules } from './TrafficPoliceAndRules.js';

test('issues red-light e-Challan when crossing a red signal at speed and enforces cooldown', () => {
  const sig = new TrafficSignalController([{ type: 'traffic_signals', pos: [0, 0] }]);
  const rules = new CoimbatoreTrafficRules();

  // At t=12s, NS axis (heading north: 0 -> fz = -1) is RED (cycle=20, green<8.5, amber<10.2, red>=10.2)
  assert.equal(sig.getAxisState(0, 'ns', 12.0), 'red');

  const approach = { x: 0, z: 10, heading: 0, speed: 8, getSpeedKmh: () => 29 };
  const r1 = rules.evaluate(0.1, 12.0, approach, 'Cross Cut Road', sig);
  assert.equal(r1.violation, null);

  const cross = { x: 0, z: 3, heading: 0, speed: 8, getSpeedKmh: () => 29 };
  const r2 = rules.evaluate(0.1, 12.1, cross, 'Cross Cut Road', sig);
  assert.ok(r2.violation);
  assert.equal(r2.violation.type, 'red_light');
  assert.equal(r2.violation.fine, 100);

  // Immediately re-triggering should be blocked by cooldown
  rules.evaluate(0.1, 12.2, approach, 'Cross Cut Road', sig);
  const r3 = rules.evaluate(0.1, 12.3, cross, 'Cross Cut Road', sig);
  assert.equal(r3.violation, null);
});

test('does not fine player when crossing a green signal', () => {
  const sig = new TrafficSignalController([{ type: 'traffic_signals', pos: [0, 0] }]);
  const rules = new CoimbatoreTrafficRules();
  assert.equal(sig.getAxisState(0, 'ns', 2.0), 'green');

  rules.evaluate(0.1, 2.0, { x: 0, z: 10, heading: 0, speed: 8, getSpeedKmh: () => 29 }, 'Cross Cut Road', sig);
  const res = rules.evaluate(0.1, 2.1, { x: 0, z: 3, heading: 0, speed: 8, getSpeedKmh: () => 29 }, 'Cross Cut Road', sig);
  assert.equal(res.violation, null);
});

test('issues speeding fine after sustained overspeeding in commercial Gandhipuram zone', () => {
  const rules = new CoimbatoreTrafficRules();
  const fast = { x: 200, z: 200, heading: 0, speed: 18, getSpeedKmh: () => 64 };

  // Under 2s -> warning hint only, no fine yet
  const early = rules.evaluate(1.0, 1.0, fast, 'Cross Cut Road', null);
  assert.equal(early.violation, null);
  assert.ok(early.hint);

  // Cross 2.0s threshold -> fine issued
  const fined = rules.evaluate(1.2, 2.2, fast, 'Cross Cut Road', null);
  assert.ok(fined.violation);
  assert.equal(fined.violation.type, 'speed_limit');
  assert.equal(fined.violation.fine, 50);
  assert.equal(rules.totalFines, 50);
});
