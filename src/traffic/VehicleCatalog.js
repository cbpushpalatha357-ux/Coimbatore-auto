/**
 * VehicleCatalog.js
 * Defines all 15 distinct AI vehicle archetypes driving Gandhipuram, Coimbatore
 * (zero DOM/Three deps so it can be unit-tested cleanly with node:test).
 */

export const VEHICLE_ARCHETYPES = [
  {
    key: 'tnstc_city_bus',
    label: 'TNSTC City Bus',
    targetLen: 9.0,
    radius: 4.7,
    halfW: 1.24,
    halfL: 4.5,
    speedMin: 5.2,
    speedMax: 7.4,
    weight: 4,
    source: 'glb',
    glbKey: 'bus',
    colors: [0x15803d, 0x166534, 0x0f766e]
  },
  {
    key: 'mofussil_bus',
    label: 'Express Mofussil Bus',
    targetLen: 9.3,
    radius: 4.85,
    halfW: 1.26,
    halfL: 4.65,
    speedMin: 5.8,
    speedMax: 8.2,
    weight: 3,
    source: 'glb',
    glbKey: 'bus',
    colors: [0xb91c1c, 0xca8a04, 0x1d4ed8, 0xc2410c]
  },
  {
    key: 'auto_yellow',
    label: 'Coimbatore Auto',
    targetLen: 2.6,
    radius: 1.55,
    halfW: 0.68,
    halfL: 1.32,
    speedMin: 6.4,
    speedMax: 9.0,
    weight: 14,
    source: 'glb',
    glbKey: 'auto',
    colors: [0xf4c414]
  },
  {
    key: 'auto_green',
    label: 'Share / E-Auto',
    targetLen: 2.7,
    radius: 1.6,
    halfW: 0.68,
    halfL: 1.35,
    speedMin: 6.0,
    speedMax: 8.6,
    weight: 7,
    source: 'glb',
    glbKey: 'auto',
    colors: [0x16a34a]
  },
  {
    key: 'hatchback',
    label: 'Hatchback Car',
    targetLen: 3.7,
    radius: 1.95,
    halfW: 0.84,
    halfL: 1.85,
    speedMin: 7.2,
    speedMax: 10.2,
    weight: 12,
    source: 'glb',
    glbKey: 'car_2',
    colors: [0xf8fafc, 0xcbd5e1, 0x991b1b, 0x1d4ed8, 0x475569, 0xd97706]
  },
  {
    key: 'sedan',
    label: 'Sedan / Taxi',
    targetLen: 4.15,
    radius: 2.15,
    halfW: 0.88,
    halfL: 2.08,
    speedMin: 7.6,
    speedMax: 10.8,
    weight: 10,
    source: 'glb',
    glbKey: 'car',
    colors: [0xf8fafc, 0x94a3b8, 0x1e293b, 0x7f1d1d, 0x0f766e, 0x3730a3]
  },
  {
    key: 'suv',
    label: 'Compact SUV',
    targetLen: 4.45,
    radius: 2.3,
    halfW: 0.96,
    halfL: 2.22,
    speedMin: 7.4,
    speedMax: 10.5,
    weight: 8,
    source: 'glb',
    glbKey: 'suv',
    colors: [0xf1f5f9, 0x18181b, 0x334155, 0x7f1d1d, 0x065f46, 0x92400e]
  },
  {
    key: 'van_omni',
    label: 'Passenger Van',
    targetLen: 4.25,
    radius: 2.2,
    halfW: 0.92,
    halfL: 2.12,
    speedMin: 6.6,
    speedMax: 9.2,
    weight: 6,
    source: 'glb',
    glbKey: 'van',
    colors: [0xf8fafc, 0xd1d5db, 0x1d4ed8, 0xf59e0b, 0x0f766e]
  },
  {
    key: 'motorcycle',
    label: 'Commuter Motorcycle',
    targetLen: 2.05,
    radius: 1.1,
    halfW: 0.42,
    halfL: 1.04,
    speedMin: 8.5,
    speedMax: 12.2,
    weight: 16,
    source: 'glb',
    glbKey: 'motorcycle',
    colors: [0x111827, 0x991b1b, 0x1d4ed8, 0x374151, 0x065f46]
  },
  {
    key: 'scooter',
    label: 'Step-Through Scooter',
    targetLen: 1.85,
    radius: 1.05,
    halfW: 0.4,
    halfL: 0.96,
    speedMin: 7.6,
    speedMax: 10.6,
    weight: 15,
    source: 'glb',
    glbKey: 'motorcycle',
    colors: [0xf8fafc, 0x475569, 0x991b1b, 0x1e40af, 0x0d9488, 0xfacc15]
  },
  {
    key: 'delivery_tempo',
    label: 'Mini Delivery Tempo',
    targetLen: 3.9,
    radius: 2.15,
    halfW: 0.88,
    halfL: 2.02,
    speedMin: 5.8,
    speedMax: 8.0,
    weight: 5,
    source: 'procedural',
    colors: [0xf8fafc, 0xfacc15, 0x0f766e, 0xea580c]
  },
  {
    key: 'cargo_truck',
    label: 'Box Cargo Truck',
    targetLen: 6.1,
    radius: 3.2,
    halfW: 1.15,
    halfL: 3.05,
    speedMin: 4.8,
    speedMax: 6.8,
    weight: 3,
    source: 'procedural',
    colors: [0xf59e0b, 0x1e40af, 0x9a3412, 0xe2e8f0]
  },
  {
    key: 'water_tanker',
    label: 'Municipal Water Tanker',
    targetLen: 6.6,
    radius: 3.45,
    halfW: 1.12,
    halfL: 3.3,
    speedMin: 4.5,
    speedMax: 6.2,
    weight: 2,
    source: 'procedural',
    colors: [0x0284c7, 0xe0f2fe]
  },
  {
    key: 'cycle_rickshaw',
    label: 'Goods Cycle Cart',
    targetLen: 2.55,
    radius: 1.35,
    halfW: 0.62,
    halfL: 1.28,
    speedMin: 2.4,
    speedMax: 3.6,
    weight: 3,
    source: 'procedural',
    colors: [0x15803d, 0x1d4ed8, 0xb45309]
  },
  {
    key: 'bicycle',
    label: 'Commuter Bicycle',
    targetLen: 1.75,
    radius: 0.9,
    halfW: 0.34,
    halfL: 0.88,
    speedMin: 2.8,
    speedMax: 4.5,
    weight: 4,
    source: 'procedural',
    colors: [0x18181b, 0x991b1b, 0x1e3a8a, 0x047857]
  }
];

export const VEHICLE_BY_KEY = new Map(VEHICLE_ARCHETYPES.map((v) => [v.key, v]));

/** Builds a deterministic weighted lookup pool so every archetype appears naturally. */
export function buildWeightedVehiclePool() {
  const pool = [];
  for (const spec of VEHICLE_ARCHETYPES) {
    for (let i = 0; i < spec.weight; i++) pool.push(spec.key);
  }
  return pool;
}

export function pickVehicleKey(index, weightedPool) {
  // First 15 slots guarantee all 15 distinct vehicle archetypes are present immediately!
  if (index < VEHICLE_ARCHETYPES.length) {
    return VEHICLE_ARCHETYPES[index].key;
  }
  const mix = (index * 37 + 11) % weightedPool.length;
  return weightedPool[mix];
}
