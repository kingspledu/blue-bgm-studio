/**
 * Blue BGM Studio - Main App Controller & Antigravity Automation API
 */
import { HybridBlueAudioEngine } from './audio-engine.js';
import { THEMES, loadAllTracks, getTodayDayOfYear } from './catalog.js';
import {
  saveOfflineSegment,
  listOfflineSegments,
  deleteOfflineSegment,
} from './offline-store.js';

const engine = new HybridBlueAudioEngine();
const PAGE_SIZE = 20;

const state = {
  allTracks: [],
  filtered: [],
  offlineItems: [],
  picks: new Set(JSON.parse(localStorage.getItem('blue_bgm_picks') || '[]')),
  currentTrack: null,
  shuffle: true,
  mode: 'listener', // 'listener' | 'studio'
  activeTab: 'all', // 'all' | 'picks' | 'offline'
  page: 1,
};

const $ = (id) => document.getElementById(id);

function showToast(msg) {
  const el = $('toast');
  el.textContent = msg;
  el.classList.remove('hidden');
  clearTimeout(showToast._t);
  showToast._t = setTimeout(() => el.classList.add('hidden'), 2600);
}

function fmtTime(sec) {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${m}:${String(r).padStart(2, '0')}`;
}

function updateOnlineStatus() {
  const badge = $('offline-badge');
  if (navigator.onLine) {
    badge.textContent = '● 온라인';
    badge.className = 'pill pill-ok';
  } else {
    badge.textContent = '● 오프라인 재생 모드';
    badge.className = 'pill pill-off';
  }
}

function setMode(mode) {
  state.mode = mode;
  $('btn-mode-listener').classList.toggle('active', mode === 'listener');
  $('btn-mode-studio').classList.toggle('active', mode === 'studio');
  $('studio-panel').classList.toggle('hidden', mode !== 'studio');
}

function updateMediaSession(track) {
  if (!('mediaSession' in navigator) || !track) return;
  const theme = THEMES[track.theme] || { label: 'Blue BGM' };
  navigator.mediaSession.metadata = new MediaMetadata({
    title: track.title,
    artist: `Blue BGM Studio · ${theme.label}`,
    album: `${track.bpm} BPM · ${track.hasVocal ? 'BGM 보컬' : '순수 연주곡'}`,
  });
  navigator.mediaSession.setActionHandler('play', () => playCurrent());
  navigator.mediaSession.setActionHandler('pause', () => pauseCurrent());
  navigator.mediaSession.setActionHandler('previoustrack', () => playRelative(-1));
  navigator.mediaSession.setActionHandler('nexttrack', () => playRelative(1));
}

function updateNowPlayingUI() {
  const t = state.currentTrack;
  if (!t) return;
  const theme = THEMES[t.theme] || { emoji: '🎵', label: t.theme || '커스텀' };

  $('now-theme-badge').textContent = `${theme.emoji} ${theme.label}`;
  $('now-source-badge').textContent = t.badge || '365 내장 엔진';
  $('now-title').textContent = t.title;
  const curBpm = engine.mixer.bpmOverride || t.bpm || 100;
  $('now-specs').textContent = `${curBpm} BPM · ${t.meter || '6/8'} · Key ${t.key || 'E'} · ${
    t.moodLabel || ''
  } · ${t.hasVocal ? 'BGM 보컬' : '순수 연주곡'}`;

  const isPicked = state.picks.has(getTrackKey(t)) || state.picks.has(t.id);
  $('btn-pick-fav').textContent = isPicked ? '★ 픽됨' : '☆ 픽하기';
  $('btn-pick-fav').classList.toggle('picked', isPicked);

  $('sl-bpm').value = curBpm;
  $('val-bpm').textContent = `${curBpm} BPM`;
  $('flow-prompt-text').value = t.prompt || '';

  updateSegmentHighlight();
  updateAIJsonPreview();
}

function updateSegmentHighlight() {
  const dur = Math.max(1, engine.duration);
  const leftPct = (engine.loopStart / dur) * 100;
  const widthPct = ((engine.loopEnd - engine.loopStart) / dur) * 100;
  $('segment-highlight').style.left = `${leftPct}%`;
  $('segment-highlight').style.width = `${Math.min(100 - leftPct, widthPct)}%`;
  $('in-seg-start').value = Math.floor(engine.loopStart);
  $('in-seg-end').value = Math.floor(engine.loopEnd);
  $('time-total').textContent = fmtTime(dur);
}

function updateAIJsonPreview() {
  const t = state.currentTrack;
  if (!t) return;
  const payload = {
    trackId: t.id,
    theme: t.theme,
    mood: t.mood,
    seed: t.seed || null,
    bpm: engine.mixer.bpmOverride || t.bpm,
    vocal: t.hasVocal && engine.mixer.vocal > 0.01,
    segment: { startSec: engine.loopStart, endSec: engine.loopEnd },
    mixer: {
      reverbWet: engine.mixer.reverbWet,
      voiceoverDuck: engine.mixer.voiceoverDuck,
      guitar: engine.mixer.guitar,
      rhodes: engine.mixer.rhodes,
      pad: engine.mixer.pad,
      bass: engine.mixer.bass,
      drums: engine.mixer.drums,
    },
    apiHint: 'await window.BlueBGM.renderWavSegment(0, 15)',
  };
  $('ai-json-preview').textContent = JSON.stringify(payload, null, 2);
}

async function selectTrack(track, autoPlay = true) {
  state.currentTrack = track;
  engine.mixer.bpmOverride = null;
  try {
    await engine.loadTrack(track);
    updateNowPlayingUI();
    updateMediaSession(track);
    renderTrackList();
    if (autoPlay) await playCurrent();
  } catch (err) {
    showToast(`로드 오류: ${err.message}`);
  }
}

async function playCurrent() {
  if (!state.currentTrack) return;
  await engine.play();
  $('btn-play').textContent = '⏸ 일시정지';
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'playing';
}

function pauseCurrent() {
  engine.stop(true);
  $('btn-play').textContent = '▶ 재생';
  if ('mediaSession' in navigator) navigator.mediaSession.playbackState = 'paused';
}

function playRelative(dir) {
  const list = state.activeTab === 'offline' ? state.offlineItems : state.filtered;
  if (!list.length) return;
  if (state.shuffle && dir > 0) {
    const next = list[Math.floor(Math.random() * list.length)];
    selectTrack(next, true);
    return;
  }
  const idx = list.findIndex((x) => x.id === state.currentTrack?.id);
  const nextIdx = (idx + dir + list.length) % list.length;
  selectTrack(list[nextIdx], true);
}

function applyFilters() {
  const q = $('search-input').value.trim().toLowerCase();
  const theme = $('filter-theme').value;
  const mood = $('filter-mood').value;
  const vocal = $('filter-vocal').value;
  const bpm = $('filter-bpm').value;

  let base = state.allTracks;
  if (state.activeTab === 'picks') {
    base = base.filter((t) => state.picks.has(getTrackKey(t)) || state.picks.has(t.id));
  }

  state.filtered = base.filter((t) => {
    if (theme !== 'all' && t.theme !== theme) return false;
    if (mood !== 'all' && t.mood !== mood) return false;
    if (vocal === 'inst' && t.hasVocal) return false;
    if (vocal === 'vocal' && !t.hasVocal) return false;
    if (bpm === 'slow' && t.bpm >= 100) return false;
    if (bpm === 'mid' && (t.bpm < 100 || t.bpm > 108)) return false;
    if (bpm === 'fast' && t.bpm <= 108) return false;
    if (q) {
      const hay = `${t.title} ${t.id} ${t.bpm} ${t.moodLabel || ''} ${t.badge || ''}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });

  state.page = 1;
  $('catalog-count').textContent = `${state.allTracks.length}곡`;
  $('picks-count').textContent = state.allTracks.filter((t) => state.picks.has(getTrackKey(t)) || state.picks.has(t.id)).length;
  renderTrackList();
}

function renderTrackList() {
  const container = $('track-list');
  container.innerHTML = '';

  if (state.activeTab === 'offline') {
    $('filter-bar').classList.add('hidden');
    $('pagination').classList.add('hidden');
    if (!state.offlineItems.length) {
      container.innerHTML =
        '<p class="helper-text" style="padding:18px;text-align:center;">아직 오프라인 저장된 구간이 없습니다. 상단에서 <strong>📥 구간 오프라인 저장</strong>을 눌러보세요!</p>';
      return;
    }
    state.offlineItems.forEach((item) => {
      const row = document.createElement('div');
      row.className = `track-row ${state.currentTrack?.id === item.id ? 'active' : ''}`;
      row.innerHTML = `
        <div class="track-row-left">
          <div class="track-play-ico">📥</div>
          <div>
            <div class="track-row-title">${item.title}</div>
            <div class="track-row-sub">오프라인 저장됨 · ${item.segLabel} · ${item.bpm} BPM</div>
          </div>
        </div>
        <div class="track-row-right">
          <button class="mini-btn dl-off">WAV</button>
          <button class="mini-btn danger del-off">삭제</button>
        </div>
      `;
      row.addEventListener('click', (e) => {
        if (e.target.classList.contains('dl-off')) {
          triggerDownload(item.blob, `${item.id}.wav`);
          return;
        }
        if (e.target.classList.contains('del-off')) {
          deleteOfflineSegment(item.id).then(refreshOfflineList);
          return;
        }
        selectTrack(item, true);
      });
      container.appendChild(row);
    });
    return;
  }

  $('filter-bar').classList.remove('hidden');
  $('pagination').classList.remove('hidden');

  const totalPages = Math.max(1, Math.ceil(state.filtered.length / PAGE_SIZE));
  state.page = Math.min(state.page, totalPages);
  const start = (state.page - 1) * PAGE_SIZE;
  const slice = state.filtered.slice(start, start + PAGE_SIZE);

  $('page-info').textContent = `${state.page} / ${totalPages} (${state.filtered.length}곡)`;

  if (!slice.length) {
    container.innerHTML =
      '<p class="helper-text" style="padding:18px;text-align:center;">조건에 맞는 곡이 없습니다. 필터를 조정해 보세요.</p>';
    return;
  }

  // In 'all' tab: unstarred (new) tracks ALWAYS appear at the top, starred (confirmed) tracks at the bottom
  let renderItems = slice;
  if (state.activeTab === 'all') {
    const newOnes = state.filtered.filter((t) => !(state.picks.has(getTrackKey(t)) || state.picks.has(t.id)));
    const pickedOnes = state.filtered.filter((t) => state.picks.has(getTrackKey(t)) || state.picks.has(t.id));
    const ordered = [...newOnes, ...pickedOnes];
    renderItems = ordered.slice(start, start + PAGE_SIZE);
  }

  let shownNewHeader = false;
  let shownPickedHeader = false;

  renderItems.forEach((t) => {
    const theme = THEMES[t.theme] || { emoji: '🎵', label: '커스텀' };
    const picked = state.picks.has(getTrackKey(t)) || state.picks.has(t.id);

    if (state.activeTab === 'all') {
      if (!picked && !shownNewHeader) {
        shownNewHeader = true;
        const div = document.createElement('div');
        div.className = 'list-divider';
        div.textContent = '✨ 신규 검수 대기곡 (위에서 바로 들어보세요)';
        container.appendChild(div);
      } else if (picked && !shownPickedHeader) {
        shownPickedHeader = true;
        const div = document.createElement('div');
        div.className = 'list-divider picked-div';
        div.textContent = '⭐ 픽 확정 완료곡';
        container.appendChild(div);
      }
    }

    const row = document.createElement('div');
    row.className = `track-row ${state.currentTrack?.id === t.id ? 'active' : ''}`;
    row.innerHTML = `
      <div class="track-row-left">
        <div class="track-play-ico">${state.currentTrack?.id === t.id && engine.isPlaying ? '🔊' : '▶'}</div>
        <div style="min-width:0">
          <div class="track-row-title">${t.title}</div>
          <div class="track-row-sub">${theme.emoji} ${theme.label} · ${t.bpm} BPM · ${t.moodLabel} · ${
            t.hasVocal ? '보컬BGM' : '연주곡'
          } · ${t.badge}</div>
        </div>
      </div>
      <div class="track-row-right">
        <button class="mini-btn pick-btn ${picked ? 'picked' : ''}">${picked ? '★' : '☆'}</button>
      </div>
    `;
    row.addEventListener('click', (e) => {
      if (e.target.classList.contains('pick-btn')) {
        togglePick(t);
        return;
      }
      selectTrack(t, true);
    });
    container.appendChild(row);
  });
}

const GITHUB_REPO = 'kingspledu/blue-bgm-studio';
const PICKS_FILE_PATH = 'data/picks.json';

function getTrackKey(track) {
  // Stable key based on filename slug so picks survive re-indexing!
  if (track.url) {
    const m = decodeURIComponent(track.url).match(/(hook\d+[^.]+|exp\d+[^.]+|new\d+[^.]+)/i);
    if (m) return m[1].toLowerCase();
  }
  return track.id;
}

async function loadServerPicks() {
  // Clean up legacy numeric flow-XXXX IDs from localStorage so un-starring always works cleanly
  [...state.picks].forEach((k) => {
    if (/^flow-\d+$/.test(k)) state.picks.delete(k);
  });
  try {
    const res = await fetch(`./data/picks.json?t=${Date.now()}`, { cache: 'no-cache' });
    if (!res.ok) return;
    const data = await res.json();
    if (Array.isArray(data.picks)) {
      data.picks.forEach((p) => state.picks.add(p));
    }
  } catch {}
  localStorage.setItem('blue_bgm_picks', JSON.stringify([...state.picks]));
}

async function syncPicksToGitHub() {
  const token = localStorage.getItem('blue_bgm_gh_token');
  if (!token) return false;
  try {
    const apiUrl = `https://api.github.com/repos/${GITHUB_REPO}/contents/${PICKS_FILE_PATH}`;
    let sha = undefined;
    const getRes = await fetch(apiUrl, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/vnd.github+json' },
    });
    if (getRes.ok) {
      const existing = await getRes.json();
      sha = existing.sha;
    }
    const bodyJson = JSON.stringify(
      {
        updatedAt: new Date().toISOString(),
        picks: [...state.picks],
      },
      null,
      2
    );
    const contentB64 = btoa(unescape(encodeURIComponent(bodyJson)));
    const putRes = await fetch(apiUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        Accept: 'application/vnd.github+json',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        message: 'Sync starred picks from Blue BGM Studio',
        content: contentB64,
        sha,
      }),
    });
    if (putRes.ok) {
      showToast('☁️ 별표 픽이 서버(GitHub)에 자동 저장되었습니다!');
      return true;
    }
  } catch {}
  return false;
}

function togglePick(trackOrId) {
  const key = typeof trackOrId === 'string' ? trackOrId : getTrackKey(trackOrId);
  const id = typeof trackOrId === 'string' ? trackOrId : trackOrId.id;
  const currentlyPicked = state.picks.has(key) || state.picks.has(id);
  if (currentlyPicked) {
    state.picks.delete(key);
    state.picks.delete(id);
  } else {
    state.picks.add(key);
  }
  localStorage.setItem('blue_bgm_picks', JSON.stringify([...state.picks]));
  $('picks-count').textContent = state.allTracks.filter((t) => state.picks.has(getTrackKey(t)) || state.picks.has(t.id)).length;
  updateNowPlayingUI();
  if (state.activeTab === 'picks') applyFilters();
  else renderTrackList();
  syncPicksToGitHub();
}

function triggerDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}

async function refreshOfflineList() {
  state.offlineItems = await listOfflineSegments();
  $('offline-count').textContent = state.offlineItems.length;
  if (state.activeTab === 'offline') renderTrackList();
}

function startVisualizer() {
  const canvas = $('visualizer');
  const ctx = canvas.getContext('2d');
  const draw = () => {
    requestAnimationFrame(draw);
    const w = canvas.width;
    const h = canvas.height;
    ctx.clearRect(0, 0, w, h);

    const data = engine.getFrequencyData();
    const bars = 48;
    const barW = w / bars;

    for (let i = 0; i < bars; i++) {
      const val = data && engine.isPlaying ? data[i] / 255 : 0.06 + Math.sin(Date.now() * 0.002 + i * 0.3) * 0.03;
      const barH = Math.max(4, val * (h - 14));
      const grad = ctx.createLinearGradient(0, h - barH, 0, h);
      grad.addColorStop(0, '#a78bfa');
      grad.addColorStop(1, '#38bdf8');
      ctx.fillStyle = grad;
      ctx.fillRect(i * barW + 2, h - barH, barW - 4, barH);
    }
  };
  draw();
}

// Parse URL params for Antigravity automated workflow
function applyUrlParams() {
  const p = new URLSearchParams(window.location.search);
  if (p.get('mode') === 'studio') setMode('studio');
  if (p.get('theme') && THEMES[p.get('theme')]) $('filter-theme').value = p.get('theme');
  if (p.get('mood')) $('filter-mood').value = p.get('mood');
  if (p.get('vocal') === 'off' || p.get('vocal') === 'inst') $('filter-vocal').value = 'inst';
  if (p.get('vocal') === 'on' || p.get('vocal') === 'vocal') $('filter-vocal').value = 'vocal';

  applyFilters();

  let target = null;
  if (p.get('id')) {
    target = state.allTracks.find((t) => t.id === p.get('id'));
  } else if (p.get('day')) {
    target = state.allTracks.find((t) => t.day === Number(p.get('day')));
  } else if (p.get('theme') || p.get('mood')) {
    target = state.filtered[0];
  } else {
    const today = getTodayDayOfYear();
    target = state.allTracks.find((t) => t.day === today) || state.allTracks[0];
  }

  if (target) {
    selectTrack(target, false).then(() => {
      if (p.get('bpm')) engine.applyMixer({ bpmOverride: Number(p.get('bpm')) });
      if (p.get('duration')) engine.setSegment(0, Number(p.get('duration')));
      if (p.get('duck') === '1') {
        $('chk-voiceover').checked = true;
        engine.applyMixer({ voiceoverDuck: true });
      }
      updateNowPlayingUI();
    });
  }
}

// Expose global API for Antigravity Video Editing Workflow
window.BlueBGM = {
  getTracks: () => state.allTracks,
  getCurrentTrack: () => state.currentTrack,
  selectByFilter: async ({ theme, mood, vocal, bpm, duration = 15, voiceoverDuck = true } = {}) => {
    const match =
      state.allTracks.find(
        (t) =>
          (!theme || t.theme === theme) &&
          (!mood || t.mood === mood) &&
          (vocal === undefined || t.hasVocal === vocal)
      ) || state.allTracks[0];
    await selectTrack(match, false);
    if (bpm) engine.applyMixer({ bpmOverride: bpm });
    engine.applyMixer({ voiceoverDuck });
    engine.setSegment(0, duration);
    updateNowPlayingUI();
    return match;
  },
  play: () => playCurrent(),
  pause: () => pauseCurrent(),
  shuffleNext: () => {
    state.shuffle = true;
    playRelative(1);
  },
  renderWavSegment: async (startSec = 0, endSec = 15) => {
    return await engine.renderSegmentWav(startSec, endSec);
  },
  downloadWavSegment: async (startSec = 0, endSec = 15, filename) => {
    const blob = await engine.renderSegmentWav(startSec, endSec);
    triggerDownload(blob, filename || `${state.currentTrack.id}_${startSec}-${endSec}s.wav`);
    return true;
  },
  exportConfig: () => JSON.parse($('ai-json-preview').textContent || '{}'),
};

function bindEvents() {
  window.addEventListener('online', updateOnlineStatus);
  window.addEventListener('offline', updateOnlineStatus);

  $('btn-force-refresh')?.addEventListener('click', async () => {
    showToast('🔄 최신 버전으로 새로고침 중...');
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.unregister()));
    }
    if ('caches' in window) {
      const keys = await caches.keys();
      await Promise.all(keys.map((k) => caches.delete(k)));
    }
    window.location.href = `${window.location.pathname}?v=${Date.now()}`;
  });

  $('btn-mode-listener').addEventListener('click', () => setMode('listener'));
  $('btn-mode-studio').addEventListener('click', () => setMode('studio'));

  $('btn-play').addEventListener('click', () => (engine.isPlaying ? pauseCurrent() : playCurrent()));
  $('btn-prev').addEventListener('click', () => playRelative(-1));
  $('btn-next').addEventListener('click', () => playRelative(1));
  $('btn-shuffle').classList.toggle('active', state.shuffle);
  $('btn-shuffle').addEventListener('click', () => {
    state.shuffle = !state.shuffle;
    $('btn-shuffle').classList.toggle('active', state.shuffle);
    showToast(state.shuffle ? '🔀 랜덤 재생 켜짐' : '순차 재생');
  });
  $('btn-today').addEventListener('click', () => {
    const today = getTodayDayOfYear();
    const t = state.allTracks.find((x) => x.day === today) || state.allTracks[0];
    selectTrack(t, true);
    showToast(`📅 오늘(Day ${today})의 추천 BGM`);
  });

  $('btn-pick-fav').addEventListener('click', () => {
    if (state.currentTrack) togglePick(state.currentTrack);
  });

  $('btn-sync-setup')?.addEventListener('click', async () => {
    const current = localStorage.getItem('blue_bgm_gh_token') || '';
    const token = prompt(
      'GitHub Personal Access Token (repo 권한)을 입력하면 별표(★) 클릭 시 서버(data/picks.json)에 자동 저장되어 모든 기기에서 동기화됩니다.\n(비우고 확인 시 연동 해제)',
      current
    );
    if (token === null) return;
    if (token.trim()) {
      localStorage.setItem('blue_bgm_gh_token', token.trim());
      const ok = await syncPicksToGitHub();
      if (!ok) showToast('⚠️ 토큰 확인 필요 (repo 권한이 있는 GitHub PAT)');
    } else {
      localStorage.removeItem('blue_bgm_gh_token');
      showToast('서버 자동 동기화 해제됨');
    }
  });

  $('btn-copy-picks')?.addEventListener('click', () => {
    const pickedTracks = state.allTracks.filter((t) => state.picks.has(getTrackKey(t)) || state.picks.has(t.id));
    const txt = pickedTracks.map((t, i) => `${i + 1}. ${t.title} (${t.bpm} BPM)`).join('\n');
    navigator.clipboard.writeText(txt || '별표 친 곡이 없습니다.');
    showToast(`📋 별표 친 ${pickedTracks.length}곡 목록 복사됨!`);
  });

  // Segment quick chips
  document.querySelectorAll('.seg-presets .chip').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.seg-presets .chip').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      if (btn.dataset.seg === 'full') {
        engine.setSegment(0, engine.duration, true);
        updateSegmentHighlight();
        updateAIJsonPreview();
        if (engine.isPlaying) engine.play(0);
        showToast('🎵 전체 완곡 재생 모드');
        return;
      }
      const [s, e] = btn.dataset.seg.split(',').map(Number);
      engine.setSegment(s, e, false);
      updateSegmentHighlight();
      updateAIJsonPreview();
      if (engine.isPlaying) engine.play(s);
    });
  });

  $('btn-apply-seg').addEventListener('click', () => {
    const s = Number($('in-seg-start').value) || 0;
    const e = Number($('in-seg-end').value) || 15;
    engine.setSegment(s, e);
    updateSegmentHighlight();
    updateAIJsonPreview();
    if (engine.isPlaying) engine.play(s);
    showToast(`구간 설정: ${s}초 ~ ${e}초`);
  });

  // Download Segment WAV
  $('btn-download-wav').addEventListener('click', async () => {
    if (!state.currentTrack) return;
    showToast('⏳ 구간 WAV 렌더링 중...');
    try {
      const s = Math.floor(engine.loopStart);
      const e = Math.floor(engine.loopEnd);
      const blob = await engine.renderSegmentWav(s, e);
      triggerDownload(blob, `${state.currentTrack.id}_${s}s-${e}s.wav`);
      showToast(`✅ ${s}~${e}초 WAV 다운로드 완료!`);
    } catch (err) {
      showToast(`렌더링 실패: ${err.message}`);
    }
  });

  // Save Segment to Offline Vault (IndexedDB)
  $('btn-save-offline').addEventListener('click', async () => {
    if (!state.currentTrack) return;
    showToast('⏳ 오프라인 보관함에 저장 중...');
    try {
      const s = Math.floor(engine.loopStart);
      const e = Math.floor(engine.loopEnd);
      const blob = await engine.renderSegmentWav(s, e);
      const id = `off-${state.currentTrack.id}-${s}-${e}`;
      await saveOfflineSegment({
        id,
        title: `${state.currentTrack.title} (${s}~${e}s)`,
        theme: state.currentTrack.theme,
        mood: state.currentTrack.mood,
        moodLabel: state.currentTrack.moodLabel,
        bpm: engine.mixer.bpmOverride || state.currentTrack.bpm,
        hasVocal: state.currentTrack.hasVocal,
        segLabel: `${s}초~${e}초`,
        badge: '오프라인 저장됨',
        blob,
      });
      await refreshOfflineList();
      showToast('✅ 오프라인 보관함 저장 완료! 인터넷 없이도 재생됩니다.');
    } catch (err) {
      showToast(`저장 실패: ${err.message}`);
    }
  });

  // Mixer sliders (Real-time Mastering DSP on Google Flow Audio)
  const bindSlider = (id, key, valId, fmt) => {
    const el = $(id);
    if (!el) return;
    el.addEventListener('input', (e) => {
      const v = Number(e.target.value);
      $(valId).textContent = fmt(v);
      if (key === 'bpmOverride') engine.applyMixer({ bpmOverride: v });
      else if (key === 'reverbWet') engine.applyMixer({ reverbWet: v / 100 });
      else engine.applyMixer({ [key]: v });
      updateNowPlayingUI();
    });
  };
  bindSlider('sl-bpm', 'bpmOverride', 'val-bpm', (v) => `${v} BPM`);
  bindSlider('sl-reverb', 'reverbWet', 'val-reverb', (v) => `${v}%`);
  bindSlider('sl-bass-eq', 'bassBoost', 'val-bass-eq', (v) => `${v > 0 ? '+' : ''}${v} dB`);
  bindSlider('sl-air-eq', 'airBoost', 'val-air-eq', (v) => `${v > 0 ? '+' : ''}${v} dB`);

  $('chk-voiceover').addEventListener('change', (e) => {
    engine.applyMixer({ voiceoverDuck: e.target.checked });
    updateAIJsonPreview();
    showToast(e.target.checked ? '🎙️ 내레이션 보호 EQ 켜짐' : '내레이션 보호 EQ 꺼짐');
  });

  // Local MP3/WAV Dropzone for testing Google Flow exports immediately
  const dz = $('dropzone');
  const fileIn = $('file-upload');
  dz.addEventListener('click', () => fileIn.click());
  dz.addEventListener('dragover', (e) => {
    e.preventDefault();
    dz.classList.add('dragover');
  });
  dz.addEventListener('dragleave', () => dz.classList.remove('dragover'));
  dz.addEventListener('drop', (e) => {
    e.preventDefault();
    dz.classList.remove('dragover');
    const file = e.dataTransfer.files[0];
    if (file) loadLocalAudioFile(file);
  });
  fileIn.addEventListener('change', (e) => {
    if (e.target.files[0]) loadLocalAudioFile(e.target.files[0]);
  });

  // Copy Flow Prompt & Shareable AI URL
  $('btn-copy-prompt').addEventListener('click', () => {
    navigator.clipboard.writeText($('flow-prompt-text').value);
    showToast('📋 Google Flow 확장 프롬프트 복사됨!');
  });
  $('btn-copy-url').addEventListener('click', () => {
    const t = state.currentTrack;
    if (!t) return;
    const url = new URL(window.location.href);
    url.search = new URLSearchParams({
      id: t.id,
      bpm: engine.mixer.bpmOverride || t.bpm,
      duration: Math.floor(engine.loopEnd - engine.loopStart),
      duck: engine.mixer.voiceoverDuck ? '1' : '0',
      mode: 'studio',
    }).toString();
    navigator.clipboard.writeText(url.toString());
    showToast('🔗 안티그래비티 연동 URL 복사됨!');
  });

  // Tabs & Filters
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');
      state.activeTab = btn.dataset.tab;
      if (state.activeTab === 'offline') refreshOfflineList();
      else applyFilters();
    });
  });

  ['search-input', 'filter-theme', 'filter-mood', 'filter-vocal', 'filter-bpm'].forEach((id) => {
    $(id).addEventListener('input', applyFilters);
  });

  $('btn-page-prev').addEventListener('click', () => {
    if (state.page > 1) {
      state.page--;
      renderTrackList();
    }
  });
  $('btn-page-next').addEventListener('click', () => {
    const total = Math.ceil(state.filtered.length / PAGE_SIZE);
    if (state.page < total) {
      state.page++;
      renderTrackList();
    }
  });
}

async function loadLocalAudioFile(file) {
  const customTrack = {
    id: `local-${Date.now()}`,
    title: file.name.replace(/\.[^.]+$/, ''),
    theme: 'daily',
    mood: 'golden',
    moodLabel: '로컬 파일',
    bpm: 100,
    meter: '4/4',
    key: 'E',
    hasVocal: true,
    badge: '내 업로드 음원',
    blob: file,
    prompt: $('flow-prompt-text').value,
  };
  await selectTrack(customTrack, true);
  showToast(`🎵 "${customTrack.title}" 로드 완료! 믹서와 구간 컷팅을 사용해 보세요.`);
}

async function init() {
  updateOnlineStatus();
  bindEvents();
  startVisualizer();

  engine.onTimeUpdate = (pos, dur) => {
    $('time-current').textContent = fmtTime(pos);
    $('progress-fill').style.width = `${Math.min(100, (pos / Math.max(1, dur)) * 100)}%`;
  };
  engine.onEnded = () => {
    playRelative(1);
  };

  state.allTracks = await loadAllTracks();
  await loadServerPicks();
  await refreshOfflineList();
  applyUrlParams();

  // Register Service Worker for true offline PWA capability
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('./sw.js').catch(() => {});
  }
}

init();
