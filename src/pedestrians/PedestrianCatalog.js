/**
 * PedestrianCatalog.js
 * Deterministic generator for 500 distinct South Indian pedestrian variants
 * (zero DOM/Three dependencies so it can be unit-tested directly with node:test).
 *
 * Combines authentic Tamil Nadu attire archetypes (sarees with zari borders,
 * salwar/churidar, crisp veshtis/dhotis, shirts/trousers, office formals,
 * student uniforms, street vendors), varied skin tones, natural hair styles,
 * body proportions, and everyday street accessories.
 */

export const VARIANT_COUNT = 500;

export const SKIN_TONES = [
  0x6b3f23, 0x7a4828, 0x8a5430, 0x99613a,
  0xa86f46, 0xb67e55, 0xc38e66, 0x744224
];

export const HAIR_COLORS = [
  0x0c0a09, // jet black
  0x181310, // soft black
  0x261c16, // dark espresso
  0x57534e  // salt & pepper / elder grey
];

export const SAREE_PALETTES = [
  { main: 0xb91c1c, border: 0xfacc15, blouse: 0x7f1d1d }, // crimson silk + gold zari
  { main: 0x0f766e, border: 0xf59e0b, blouse: 0x115e59 }, // peacock teal
  { main: 0x7e22ce, border: 0xfde047, blouse: 0x581c87 }, // royal purple
  { main: 0x1d4ed8, border: 0xeab308, blouse: 0x1e3a8a }, // Kanchipuram blue
  { main: 0xc2410c, border: 0xfde68a, blouse: 0x9a3412 }, // burnt saffron
  { main: 0x15803d, border: 0xfbbf24, blouse: 0x14532d }, // parrot green
  { main: 0xbe185d, border: 0xfde047, blouse: 0x831843 }, // rani magenta
  { main: 0xd97706, border: 0x7f1d1d, blouse: 0x92400e }, // turmeric gold
  { main: 0x0369a1, border: 0xf8fafc, blouse: 0x0c4a6e }, // cerulean cotton
  { main: 0x9f1239, border: 0xf59e0b, blouse: 0x881337 }, // maroon silk
  { main: 0x4d7c0f, border: 0xfde047, blouse: 0x365314 }, // lime kanjivaram
  { main: 0xe2e8f0, border: 0xd97706, blouse: 0x92400e }  // kasavu cream + gold
];

export const KURTI_COLORS = [
  0xec4899, 0x06b6d4, 0xf97316, 0x8b5cf6, 0x10b981,
  0xe11d48, 0x3b82f6, 0xeab308, 0x14b8a6, 0xf43f5e,
  0x84cc16, 0xd946ef, 0x0ea5e9, 0xf59e0b
];

export const SHIRT_COLORS = [
  0xf8fafc, 0x93c5fd, 0x2563eb, 0xdc2626, 0x059669,
  0xf59e0b, 0x475569, 0x0d9488, 0x7c3aed, 0xea580c,
  0x64748b, 0x15803d, 0xbe123c, 0x1e3a8a, 0xfef08a,
  0x0f766e, 0xd6d3d1, 0x38bdf8, 0x92400e, 0x3730a3
];

export const PANT_COLORS = [
  0x1e293b, 0x334155, 0x1f2937, 0x3f2e21, 0x0f172a,
  0x4b5563, 0x1e3a5f, 0x57534e, 0x78350f, 0x27272a
];

export const ACCENT_COLORS = [
  0x7c2d12, 0x1e293b, 0x0f766e, 0x991b1b, 0xf59e0b, 0x1d4ed8, 0xe2e8f0, 0x4c1d95
];

const ARCHETYPES = [
  'woman_saree',
  'woman_saree',
  'woman_salwar',
  'woman_salwar',
  'woman_student',
  'woman_elder',
  'man_shirt',
  'man_shirt',
  'man_tshirt',
  'man_veshti',
  'man_office',
  'man_student',
  'man_elder',
  'vendor'
];

const ACCESSORIES_FEMALE = ['none', 'sling_bag', 'shopping_bag', 'dupatta', 'umbrella', 'jasmine_flowers'];
const ACCESSORIES_MALE = ['none', 'backpack', 'shopping_bag', 'shoulder_towel', 'umbrella', 'sling_bag'];
const HAIR_FEMALE = ['bun', 'braid', 'ponytail'];
const HAIR_MALE = ['short', 'parted', 'balding'];

function mulHash(n) {
  let x = (n + 1) * 2654435761;
  x ^= x >>> 16;
  x = Math.imul(x, 0x45d9f3b);
  x ^= x >>> 16;
  return x >>> 0;
}

/**
 * Deterministically builds a single South Indian pedestrian visual descriptor.
 * @param {number} idx 0..VARIANT_COUNT-1
 */
export function buildVariant(idx) {
  const id = ((idx % VARIANT_COUNT) + VARIANT_COUNT) % VARIANT_COUNT;
  const h1 = mulHash(id * 7 + 13);
  const h2 = mulHash(id * 11 + 29);
  const h3 = mulHash(id * 17 + 53);

  const archetype = ARCHETYPES[id % ARCHETYPES.length];
  const isFemale = archetype.startsWith('woman_');
  const isElder = archetype.endsWith('_elder');
  const isStudent = archetype.endsWith('_student');

  const skinHex = SKIN_TONES[(h1 + id) % SKIN_TONES.length];
  const hairHex = isElder ? HAIR_COLORS[3] : HAIR_COLORS[(h2 >> 3) % 3];
  const hairStyle = isFemale
    ? HAIR_FEMALE[(h1 >> 4) % HAIR_FEMALE.length]
    : isElder
      ? 'balding'
      : HAIR_MALE[(h1 >> 4) % 2];

  let primaryHex = SHIRT_COLORS[(h1 >> 6) % SHIRT_COLORS.length];
  let secondaryHex = PANT_COLORS[(h2 >> 5) % PANT_COLORS.length];
  let trimHex = ACCENT_COLORS[(h3 >> 4) % ACCENT_COLORS.length];
  let lowerStyle = 'trousers'; // 'trousers' | 'saree_drape' | 'veshti' | 'skirt'

  if (archetype === 'woman_saree' || archetype === 'woman_elder') {
    const sp = SAREE_PALETTES[(h1 + Math.floor(id / ARCHETYPES.length)) % SAREE_PALETTES.length];
    primaryHex = sp.main;
    secondaryHex = sp.blouse;
    trimHex = sp.border;
    lowerStyle = 'saree_drape';
  } else if (archetype === 'woman_salwar' || archetype === 'woman_student') {
    primaryHex = isStudent
      ? [0x38bdf8, 0xf8fafc, 0x0ea5e9, 0x1e40af, 0xf472b6][(h1 >> 2) % 5]
      : KURTI_COLORS[(h1 + id) % KURTI_COLORS.length];
    secondaryHex = isStudent ? 0x1e293b : PANT_COLORS[(h2 >> 4) % PANT_COLORS.length];
    trimHex = ACCENT_COLORS[(h3 >> 2) % ACCENT_COLORS.length];
    lowerStyle = 'skirt';
  } else if (archetype === 'man_veshti') {
    primaryHex = [0xf8fafc, 0x93c5fd, 0xfef3c7, 0xd1fae5, 0xe2e8f0][(h1 >> 2) % 5];
    secondaryHex = 0xf5f5f0; // crisp white veshti
    trimHex = (h3 & 1) === 0 ? 0xf59e0b : 0x991b1b; // gold or maroon border
    lowerStyle = 'veshti';
  } else if (archetype === 'man_office') {
    primaryHex = [0xf8fafc, 0xbae6fd, 0xe2e8f0, 0x93c5fd, 0xc7d2fe, 0xfde68a][(h1 >> 3) % 6];
    secondaryHex = [0x0f172a, 0x1e293b, 0x334155, 0x27272a][(h2 >> 2) % 4];
    trimHex = 0x111827;
  } else if (archetype === 'man_student') {
    primaryHex = [0xf8fafc, 0x2563eb, 0x0ea5e9, 0x16a34a, 0xea580c, 0xe11d48][(h1 >> 3) % 6];
    secondaryHex = [0x1e3a5f, 0x1f2937, 0x334155][(h2 >> 2) % 3];
    trimHex = 0x0f172a;
  } else if (archetype === 'vendor') {
    primaryHex = [0x0f766e, 0xb45309, 0x1d4ed8, 0x9a3412, 0x4d7c0f][(h1 >> 3) % 5];
    secondaryHex = (h2 & 1) === 0 ? 0x3f2e21 : 0x0f766e; // lungi or dark pant
    trimHex = 0xfef3c7;
    lowerStyle = (h2 & 1) === 0 ? 'veshti' : 'trousers';
  } else if (archetype === 'man_tshirt') {
    primaryHex = KURTI_COLORS[(h1 + id * 3) % KURTI_COLORS.length];
    secondaryHex = [0x1e3a8a, 0x1e293b, 0x334155, 0x44403c][(h2 >> 2) % 4];
  }

  let accessory = isFemale
    ? ACCESSORIES_FEMALE[(h3 >> 6) % ACCESSORIES_FEMALE.length]
    : ACCESSORIES_MALE[(h3 >> 6) % ACCESSORIES_MALE.length];
  if (isStudent) accessory = 'backpack';
  if (archetype === 'man_veshti' && (h3 & 3) === 0) accessory = 'shoulder_towel';
  if (archetype === 'woman_saree' && (h3 & 3) === 1) accessory = 'jasmine_flowers';

  const baseH = isFemale ? 0.94 : 1.0;
  const heightScale = Number((baseH + (((h2 & 0xff) / 255) * 0.16 - 0.06)).toFixed(3));
  const buildScale = Number((0.90 + (((h3 & 0xff) / 255) * 0.24)).toFixed(3));

  const glbFamily = isFemale ? 'woman' : 'man';
  const glbIdx = id % 4; // maps to man_1..4 or woman_1..4

  // Shift hue subtly inside [0, 1] for unique recoloring on every GLB clone
  const tintStrength = 0.28 + ((h1 % 100) / 100) * 0.36;

  return {
    id,
    archetype,
    isFemale,
    isElder,
    isStudent,
    lowerStyle,
    skinHex,
    hairHex,
    hairStyle,
    primaryHex,
    secondaryHex,
    trimHex,
    accessory,
    heightScale,
    buildScale,
    glbFamily,
    glbIdx,
    tintStrength
  };
}

let _cachedCatalog = null;

/**
 * Returns the full 500-variant South Indian pedestrian catalog (cached singleton).
 */
export function getPedestrianCatalog() {
  if (!_cachedCatalog) {
    _cachedCatalog = Array.from({ length: VARIANT_COUNT }, (_, i) => buildVariant(i));
  }
  return _cachedCatalog;
}
