import test from 'node:test';
import assert from 'node:assert/strict';
import { TrafficSignalController } from './TrafficSignalController.js';
import { TrafficAI, checkCircleVsVehicleOBB } from './TrafficAI.js';
import { RoadNetworkLoader } from '../world/RoadNetworkLoader.js';

test('TrafficSignalController runs conflict-free EW/NS phases and stops red approaches', () => {
  const ctrl = new TrafficSignalController([{ type: 'traffic_signals', pos: [50, 0] }]);
  const ew0 = ctrl.getAxisState(0, 'ew', 0);
  const ns0 = ctrl.getAxisState(0, 'ns', 0);
  assert.notEqual(ew0, ns0, 'NS and EW axes should run opposite phases');

  // Vehicle approaching Eastbound (dx=+1) 10m before signal
  const edge = { ax: 0, az: 0, bx: 100, bz: 0, dx: 1, dz: 0, len: 100, widthM: 12, oneway: 'no' };
  const ewAt2 = ctrl.getAxisState(0, 'ew', 2);
  const redTime = ewAt2 === 'red' ? 2 : 14;
  const greenTime = ewAt2 === 'green' ? 2 : 14;
  assert.equal(ctrl.shouldStopAtSignal(edge, 40, redTime, 16), true, 'vehicle must stop before red signal');
  assert.equal(ctrl.shouldStopAtSignal(edge, 40, greenTime, 16), false, 'vehicle must proceed on green signal');
});

test('TrafficAI does not deadlock side-by-side vehicles and advances continuously', () => {
  const roads = [
    { id: 'r1', nodeIds: [1, 2], points: [[0, 0], [100, 0]], widthM: 14, priority: 7, name: 'Cross Cut Road', oneway: 'yes', layer: 0 },
    { id: 'r2', nodeIds: [2, 3], points: [[100, 0], [200, 0]], widthM: 14, priority: 7, name: 'Cross Cut Road', oneway: 'yes', layer: 0 }
  ];
  const rn = new RoadNetworkLoader(roads);
  const terrain = { sampleHeight: () => 0 };
  const edges = rn.getMajorSpawnEdges();

  const a = new TrafficAI(edges[0], 8, 'sedan', { radius: 2.1, halfW: 0.88, halfL: 2.08 }, 0xffffff, 0);
  const b = new TrafficAI(edges[0], 8, 'motorcycle', { radius: 1.05, halfW: 0.42, halfL: 1.04 }, 0xff0000, 1);
  a.t = 10; a.laneSlot = -1;
  b.t = 10; b.laneSlot = 1;
  a.currentOffset = a._targetLaneOffset();
  b.currentOffset = b._targetLaneOffset();
  a.x = 10; a.z = -a.currentOffset;
  b.x = 10; b.z = -b.currentOffset;

  for (let i = 0; i < 40; i++) {
    a.stepActive(0.05, rn, terrain, -100, -100, [a, b], edges, null, i * 0.05);
    b.stepActive(0.05, rn, terrain, -100, -100, [a, b], edges, null, i * 0.05);
  }
  assert.ok(a.t > 20, `expected vehicle A to advance smoothly, got t=${a.t}`);
  assert.ok(b.t > 20, `expected vehicle B to advance smoothly, got t=${b.t}`);
});

test('TrafficAI queues behind a stopped leader without overlapping bumpers', () => {
  const roads = [
    { id: 'r1', nodeIds: [1, 2], points: [[0, 0], [120, 0]], widthM: 14, priority: 7, name: 'Cross Cut Road', oneway: 'yes', layer: 0 }
  ];
  const rn = new RoadNetworkLoader(roads);
  const terrain = { sampleHeight: () => 0 };
  const edge = rn.getMajorSpawnEdges()[0];

  const leader = new TrafficAI(edge, 0, 'tnstc_city_bus', { radius: 4.7, halfW: 1.24, halfL: 4.5 }, 0xdc2626, 0);
  leader.t = 35; leader.speed = 0; leader.targetSpeed = 0;
  leader.currentOffset = 2.35;
  leader.x = 35; leader.z = -2.35;

  const follower = new TrafficAI(edge, 9, 'sedan', { radius: 2.1, halfW: 0.88, halfL: 2.08 }, 0x3b82f6, 1);
  follower.t = 12; follower.laneSlot = 0; follower.currentOffset = 2.35;
  follower.x = 12; follower.z = -2.35;
  // Force same-lane approach test (disable lane change by putting obstacles in other lanes)
  const blockerL = { x: 24, z: -2.55, halfW: 0.9, halfL: 2.1 };
  const blockerC = { x: 24, z: 0, halfW: 0.9, halfL: 2.1 };
  const blockerR = { x: 24, z: 2.55, halfW: 0.9, halfL: 2.1 };

  for (let i = 0; i < 120; i++) {
    follower.stepActive(0.05, rn, terrain, -100, -100, [leader, follower, blockerL, blockerC, blockerR], [edge], null, i * 0.05);
  }
  const gap = leader.x - follower.x;
  assert.ok(gap >= leader.halfL + follower.halfL + 1.0, `follower crashed into leader! gap=${gap.toFixed(2)}m`);
  assert.ok(follower.speed < 0.5, `follower should come to a stop in queue, speed=${follower.speed.toFixed(2)}`);
});

test('TrafficAI _isLaneClear checks exact left/right lane side correctly', () => {
  const edge = { ax: 0, az: 0, bx: 100, bz: 0, dx: 1, dz: 0, len: 100, widthM: 14, oneway: 'yes' };
  const self = new TrafficAI(edge, 8, 'sedan', { radius: 2.1, halfW: 0.88, halfL: 2.08 }, 0xffffff, 0);
  self.t = 30; self.currentOffset = 0; self.x = 30; self.z = 0;

  // Vehicle occupying LEFT lane (+2.55 offset -> z = -2.55)
  const onLeft = { x: 30, z: -2.55, halfW: 0.88, halfL: 2.08 };
  assert.equal(self._isLaneClear(2.55, [self, onLeft]), false, 'left lane (+2.55) must be detected as occupied');
  assert.equal(self._isLaneClear(-2.55, [self, onLeft]), true, 'right lane (-2.55) must remain clear');
});

test('checkCircleVsVehicleOBB removes invisible side wall next to a 9m bus', () => {
  // Bus heading Eastbound (+X): yaw = PI/2, centered at (20, 0), halfW=1.24, halfL=4.5
  const bus = { x: 20, z: 0, yaw: Math.PI / 2, halfW: 1.24, halfL: 4.5 };

  // Driving in adjacent lane 2.6m away sideways MUST be completely clear (old dummy circle blocked up to 5.5m!)
  const clearPass = checkCircleVsVehicleOBB(20, -2.6, 0.85, bus);
  assert.equal(clearPass.hit, false, 'adjacent lane beside a 9m bus must not trigger invisible wall');

  // Slight side scrape at 1.9m sideways registers hit with isSideGraze=true
  const sideGraze = checkCircleVsVehicleOBB(20, -1.9, 0.85, bus);
  assert.equal(sideGraze.hit, true);
  assert.equal(sideGraze.isSideGraze, true);

  // Head-on bumper hit ahead of bus nose (x = 20 + 4.5 + 0.5) registers isSideGraze=false
  const frontHit = checkCircleVsVehicleOBB(25.0, 0, 0.85, bus);
  assert.equal(frontHit.hit, true);
  assert.equal(frontHit.isSideGraze, false);
});

test('TrafficAI obeys red signal stop line before zebra crossing using front bumper', () => {
  const roads = [
    { id: 'r1', nodeIds: [1, 2], points: [[0, 0], [100, 0]], widthM: 14, priority: 7, name: 'Cross Cut Road', oneway: 'yes', layer: 0 }
  ];
  const rn = new RoadNetworkLoader(roads);
  const terrain = { sampleHeight: () => 0 };
  const edge = rn.getMajorSpawnEdges()[0];
  const ctrl = new TrafficSignalController([{ type: 'traffic_signals', pos: [60, 0] }]);
  const redTime = ctrl.getAxisState(0, 'ew', 1) === 'red' ? 1 : 11;

  const car = new TrafficAI(edge, 10, 'sedan', { radius: 2.1, halfW: 0.88, halfL: 2.08 }, 0x3b82f6, 0);
  car.t = 35; car.speed = 8;
  for (let i = 0; i < 60; i++) {
    car.stepActive(0.05, rn, terrain, -100, -100, [car], [edge], ctrl, redTime);
  }
  assert.ok(car.t + car.halfL < 60, `car front bumper crossed red signal stop line! front=${(car.t + car.halfL).toFixed(2)}`);
  assert.equal(car.speed, 0, 'car should stop cleanly at red light');
});

test('RoadNetworkLoader bridges clipped core-map dead-end nodes to nearest forward road', () => {
  const roads = [
    { id: 'r1', nodeIds: [1, 2], points: [[0, 0], [50, 0]], widthM: 12, priority: 7, name: 'Main A', oneway: 'yes', layer: 0 },
    // Intentionally different nodeId 99, only 12m away ahead
    { id: 'r2', nodeIds: [99, 100], points: [[62, 0], [140, 0]], widthM: 12, priority: 7, name: 'Main B', oneway: 'yes', layer: 0 }
  ];
  const rn = new RoadNetworkLoader(roads);
  const edgeA = rn.edges.find((e) => e.name === 'Main A');
  const nexts = rn.getNextEdges(edgeA);
  assert.equal(nexts.length, 1, 'dead-end must bridge to nearest forward edge');
  assert.equal(nexts[0].name, 'Main B');
});

