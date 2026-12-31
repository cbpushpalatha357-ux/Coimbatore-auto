/**
 * DialogueBank.js
 * Authentic Coimbatore Gandhipuram passenger personas, Tamil road translations,
 * and lively ride banter mirroring the warm storytelling tone of Mumbai Auto.
 */

export const PASSENGERS = [
  { name: 'Karthik', ta: 'கார்த்திக்', line: 'Town buses are packed today! Need to reach quick, anna.', mood: 'hurry' },
  { name: 'Priya', ta: 'பிரியா', line: 'Silks shopping on Cross Cut Road—please drive smoothly!', mood: 'cheerful' },
  { name: 'Senthil', ta: 'செந்தில்', line: 'Carrying a ceiling fan and two boxes. Watch the bumps!', mood: 'careful' },
  { name: 'Divya', ta: 'திவ்யா', line: 'I love this golden hour light around Gandhipuram.', mood: 'calm' },
  { name: 'Muthu', ta: 'முத்து', line: 'My friends are waiting at the bakery. Step on it, boss!', mood: 'hurry' },
  { name: 'Lakshmi', ta: 'லட்சுமி', line: 'Only a short hop today, anna. Safe driving always.', mood: 'calm' },
  { name: 'Arun', ta: 'அருண்', line: 'Mirror is crowded? No tension, I am checking the left side.', mood: 'cheerful' },
  { name: 'Revathi', ta: 'ரேவதி', line: 'Running late for college! Cross Cut shortcut if you can.', mood: 'hurry' }
];

export const AMBIENT_LINES = [
  'Evening rush near Cross Cut Road. One smooth ride without a bump earns ₹20 more.',
  'Filter coffee smell from the corner stall makes every shift easier.',
  'Keep an eye on two-wheelers overtaking from the left side!',
  'Best hour of the day in Coimbatore. Even the potholes look golden.',
  'Town bus is turning wide ahead—honk once to give a heads up.'
];

export const BUMP_LINES = [
  'Careful, anna! My tea almost flew out!',
  'Whoa! Easy on the bumps, please.',
  'Ayiyo, my shopping bag bounced off the seat!',
  'Easy now, we have plenty of time!'
];

export const SMOOTH_LINES = [
  'Smooth ride, anna! Very comfortable.',
  'Did not feel a thing. I highly recommend this auto.',
  'You know every corner of Gandhipuram like your palm!',
  'Good driving—even the traffic signal turned green for us.'
];

export const DROPOFF_LINES = [
  'Super fast, anna! Keep the change and take care.',
  'Perfect stop right at the gate. Romba nandri!',
  'Reached on time! Best auto in Coimbatore.',
  'Thanks boss! Catch you on the next shift.'
];

const ROAD_TA_MAP = [
  [/cross\s*cut/i, 'கிராஸ் கட் சாலை'],
  [/100\s*feet/i, '100 அடி சாலை'],
  [/nanjappa/i, 'டாக்டர் நஞ்சப்பா சாலை'],
  [/sathy/i, 'சத்தி சாலை'],
  [/power\s*house/i, 'பவர் ஹவுஸ் சாலை'],
  [/avinashi/i, 'அவிநாசி சாலை'],
  [/gandhipuram/i, 'காந்திபுரம்'],
  [/street/i, 'தெரு'],
  [/tatabad/i, 'டாடாபாத்'],
  [/bharathiar/i, 'பாரதியார் சாலை'],
  [/ram\s*nagar/i, 'ராம் நகர்'],
  [/nehru/i, 'நேரு தெரு']
];

export function getTamilRoadName(englishName) {
  if (!englishName) return 'காந்திபுரம் சாலை';
  for (const [rx, ta] of ROAD_TA_MAP) {
    if (rx.test(englishName)) return ta;
  }
  return 'காந்திபுரம் சாலை';
}

export function pickRandom(list, seedIdx = null) {
  if (!list || list.length === 0) return '';
  if (seedIdx !== null) return list[Math.abs(seedIdx) % list.length];
  return list[Math.floor(Math.random() * list.length)];
}

export function formatShiftClock(baseHour, elapsedSec) {
  const totalMin = Math.floor(elapsedSec / 6); // 1 real sec = 10 game sec -> lively clock
  const h = baseHour + Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return `${h}:${String(m).padStart(2, '0')}`;
}

export function formatCountdown(remainingSec) {
  const s = Math.max(0, Math.floor(remainingSec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')} left`;
}
