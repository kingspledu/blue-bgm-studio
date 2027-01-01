/**
 * Auto-Indexer for Google Flow Tracks (Supports 1,200+ tracks)
 *
 * Usage:
 *   1. Put MP3/WAV/M4A files inside ./audio/
 *      Recommended filename format:
 *      <theme>_<mood>_<bpm>bpm_<inst|vocal>_<acc01>_<title>.mp3
 *      Example: realestate_morning_104bpm_inst_acc01_sunlit-terrace.mp3
 *   2. Run: node scripts/index-tracks.mjs
 *      Optional CDN base URL (for 1,200+ tracks hosted on Cloudflare R2 / GitHub Releases):
 *      node scripts/index-tracks.mjs --base-url https://cdn.example.com/blue-bgm
 */

import fs from 'node:fs';
import path from 'node:path';

const rootDir = process.cwd();
const audioDir = path.join(rootDir, 'audio');
const outFile = path.join(rootDir, 'data', 'tracks.json');

const args = process.argv.slice(2);
const baseIdx = args.indexOf('--base-url');
const baseUrl = baseIdx >= 0 && args[baseIdx + 1] ? args[baseIdx + 1].replace(/\/$/, '') : './audio';

const ALLOWED_EXT = new Set(['.mp3', '.wav', '.m4a', '.ogg']);

function parseFilename(filename, index) {
  const ext = path.extname(filename).toLowerCase();
  const stem = path.basename(filename, ext);
  const lower = stem.toLowerCase();

  let theme = 'daily';
  if (lower.includes('realestate') || lower.includes('estate') || lower.includes('home')) theme = 'realestate';
  else if (lower.includes('promo') || lower.includes('sale') || lower.includes('shop')) theme = 'promo';

  let mood = 'golden';
  if (lower.includes('morning') || lower.includes('sunny')) mood = 'morning';
  else if (lower.includes('breezy') || lower.includes('afternoon')) mood = 'breezy';
  else if (lower.includes('chic') || lower.includes('city') || lower.includes('night')) mood = 'chic';

  const bpmMatch = lower.match(/(\d{2,3})bpm/);
  const bpm = bpmMatch ? Number(bpmMatch[1]) : theme === 'promo' ? 112 : theme === 'realestate' ? 104 : 98;

  const hasVocal = lower.includes('vocal') || lower.includes('hum');
  const accMatch = lower.match(/(acc\d+)/);
  const account = accMatch ? accMatch[1].toUpperCase() : 'FLOW';

  const cleanTitle = stem
    .replace(/^(realestate|daily|promo)[_-]?/i, '')
    .replace(/(morning|breezy|golden|chic)[_-]?/i, '')
    .replace(/\d{2,3}bpm[_-]?/i, '')
    .replace(/(inst|vocal|hum)[_-]?/i, '')
    .replace(/acc\d+[_-]?/i, '')
    .replace(/[_-]+/g, ' ')
    .trim();

  return {
    id: `flow-${String(index + 1).padStart(4, '0')}`,
    title: cleanTitle ? cleanTitle.replace(/\b\w/g, (c) => c.toUpperCase()) : `Blue Flow #${index + 1}`,
    theme,
    mood,
    bpm,
    meter: theme === 'daily' ? '6/8' : '4/4',
    key: 'E',
    hasVocal,
    account,
    duration: 60,
    url: `${baseUrl}/${encodeURIComponent(filename)}`,
  };
}

if (!fs.existsSync(audioDir)) {
  fs.mkdirSync(audioDir, { recursive: true });
}

const files = fs
  .readdirSync(audioDir)
  .filter((f) => ALLOWED_EXT.has(path.extname(f).toLowerCase()))
  .sort();

const tracks = files.map((file, i) => parseFilename(file, i));

const payload = {
  version: '1.0.0',
  generatedAt: new Date().toISOString(),
  targetCapacity: 1200,
  totalExternalTracks: tracks.length,
  tracks,
};

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, JSON.stringify(payload, null, 2), 'utf8');

console.log(`✅ Indexed ${tracks.length} audio tracks into data/tracks.json (baseUrl: ${baseUrl})`);
