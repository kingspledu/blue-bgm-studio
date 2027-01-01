/**
 * Blue BGM Studio - 365-Day Generative Catalog + 1,200+ External Track Loader
 */
import { mulberry32, hashString } from './audio-engine.js';

export const THEMES = {
  realestate: {
    id: 'realestate',
    label: '부동산 매물',
    emoji: '🏡',
    desc: '채광 좋은 프리미엄 공간 로망 & 신뢰감',
    bpmRange: [98, 108],
    meters: ['4/4', '6/8'],
    keys: ['E', 'G', 'D', 'C'],
    progs: [2, 0],
    brightness: 1.2,
  },
  daily: {
    id: 'daily',
    label: '일상 감성 브이로그',
    emoji: '☁️',
    desc: '〈Blue〉 DNA 최접근 · 따뜻하고 몽환적인 여유',
    bpmRange: [92, 104],
    meters: ['6/8', '6/8', '4/4'],
    keys: ['E', 'Ab', 'F', 'C'],
    progs: [0, 1],
    brightness: 1.0,
  },
  promo: {
    id: 'promo',
    label: '판매·홍보 브이로그',
    emoji: '✨',
    desc: '트렌디하고 설레는 구매 욕구 · 즉각 1초 훅',
    bpmRange: [106, 122],
    meters: ['4/4'],
    keys: ['G', 'D', 'E', 'F'],
    progs: [3, 2],
    brightness: 1.35,
  },
};

export const MOODS = [
  { id: 'morning', label: '상쾌한 아침', adj: 'Sunlit Morning', brightness: 1.28 },
  { id: 'golden', label: '따뜻한 노을', adj: 'Golden Hour', brightness: 1.05 },
  { id: 'breezy', label: '산뜻한 오후', adj: 'Breezy Afternoon', brightness: 1.18 },
  { id: 'chic', label: '세련된 시티', adj: 'Chic Twilight', brightness: 1.12 },
];

const POETIC_PREFIX = [
  'Sunlit', 'Velvet', 'Azure', 'Breezy', 'Golden', 'Clear', 'Soft', 'Morning',
  'Dreamy', 'Pastel', 'Silk', 'Radiant', 'Crisp', 'Airy', 'Cozy', 'Luminous',
];
const POETIC_NOUN = [
  'Balcony', 'Window', 'Horizon', 'Terrace', 'Daydream', 'Breeze', 'Skyline',
  'Sunlight', 'Drift', 'Glow', 'Cloud', 'Lounge', 'Sparkle', 'Moment', 'Wave', 'Bloom',
];

export function generate365DayCatalog() {
  const tracks = [];
  const themeKeys = ['realestate', 'daily', 'promo'];
  const hooks = ['riff', 'strum', 'hum'];

  for (let day = 1; day <= 365; day++) {
    const id = `blue-day-${String(day).padStart(3, '0')}`;
    const seed = hashString(`yung-kai-blue-2027-day-${day}`);
    const rng = mulberry32(seed);

    const themeId = themeKeys[(day - 1) % themeKeys.length];
    const theme = THEMES[themeId];
    const mood = MOODS[Math.floor(rng() * MOODS.length)];
    const bpm =
      theme.bpmRange[0] +
      Math.floor(rng() * (theme.bpmRange[1] - theme.bpmRange[0] + 1));
    const meter = theme.meters[Math.floor(rng() * theme.meters.length)];
    const key = theme.keys[Math.floor(rng() * theme.keys.length)];
    const progIndex = theme.progs[Math.floor(rng() * theme.progs.length)];
    const hasVocal = day % 2 === 0; // 50% Instrumental, 50% Airy Vocal BGM
    const hookStyle = hasVocal && rng() > 0.55 ? 'hum' : hooks[Math.floor(rng() * 2)];

    const title = `${POETIC_PREFIX[Math.floor(rng() * POETIC_PREFIX.length)]} ${
      POETIC_NOUN[Math.floor(rng() * POETIC_NOUN.length)]
    } #${String(day).padStart(3, '0')}`;

    tracks.push({
      id,
      day,
      title,
      theme: themeId,
      mood: mood.id,
      moodLabel: mood.label,
      bpm,
      meter,
      key,
      progIndex,
      seed,
      hookStyle,
      hasVocal,
      brightness: (theme.brightness + mood.brightness) / 2,
      duration: 60,
      sourceType: 'synth',
      badge: '365 내장 엔진',
      prompt: buildFlowPrompt({ themeId, mood, bpm, meter, hasVocal, hookStyle }),
    });
  }
  return tracks;
}

export function buildFlowPrompt({ themeId, mood, bpm, meter, hasVocal, hookStyle }) {
  const hookDesc =
    hookStyle === 'strum'
      ? 'immediate bright clean electric guitar chord strum and crisp groove right at 0:00'
      : hookStyle === 'hum'
      ? 'instant hook from second 0 with shimmering clean guitar and dreamy wordless vocal hum'
      : 'instant catchy clean electric guitar slide riff from the very first second';

  const themeMood =
    themeId === 'realestate'
      ? 'warm, luxurious, sunlit dream-home ambiance, uplifting and trustworthy'
      : themeId === 'promo'
      ? 'stylish, sparkling, feel-good trendy vibe that sparks joyful excitement'
      : 'tender, nostalgic, golden-hour romantic bedroom-pop warmth';

  const vocalPart = hasVocal
    ? 'Gentle, breathy, reverb-drenched background vocals softly tucked behind the instruments so it works smoothly as video BGM.'
    : 'Instrumental only, no vocals. Open uncluttered mid-range designed for voiceover.';

  return `Modern dreamy indie-pop and breezy bedroom-pop. ${hookDesc}, no slow fade-in. ${mood.adj}, ${themeMood}, never sad or sleepy. Clean Fender-style chorus electric guitar, glassy Rhodes chords, wide lush ambient synth pads, round warm bass, soft rimshot groove in ${meter} time at ${bpm} BPM. ${vocalPart}`;
}

export async function loadAllTracks() {
  let external = [];

  try {
    const res = await fetch('./data/tracks.json', { cache: 'no-cache' });
    if (res.ok) {
      const json = await res.json();
      if (Array.isArray(json.tracks)) {
        external = json.tracks.map((t, idx) => {
          const moodObj = MOODS.find((m) => m.id === t.mood) || MOODS[0];
          return {
            ...t,
            id: t.id || `flow-${idx + 1}`,
            sourceType: 'file',
            badge: t.account ? `Google Flow (${t.account})` : 'Google Flow 원음',
            moodLabel: moodObj.label,
            prompt:
              t.prompt ||
              buildFlowPrompt({
                themeId: t.theme || 'daily',
                mood: moodObj,
                bpm: t.bpm || 100,
                meter: t.meter || '4/4',
                hasVocal: !!t.hasVocal,
                hookStyle: t.hasVocal ? 'hum' : 'riff',
              }),
          };
        });
      }
    }
  } catch {
    // Offline fallback handled by Service Worker cache
  }

  // Only real studio-quality Google Flow tracks (no fake browser synth!)
  return external;
}

export function getTodayDayOfYear() {
  const now = new Date();
  const start = new Date(now.getFullYear(), 0, 0);
  const diff = now - start;
  return Math.max(1, Math.min(365, Math.floor(diff / (1000 * 60 * 60 * 24))));
}
