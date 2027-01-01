/**
 * Blue BGM Studio - Hybrid Web Audio Engine
 * 1) Deterministic 365-day Generative "Blue" DNA Synth Engine (0-1s Instant Hook)
 * 2) External Audio File (Google Flow MP3/WAV) Playback & Real-time DSP Mixer
 * 3) OfflineAudioContext Fast Segment WAV Renderer (for Shorts/Reels & Offline Cache)
 */

// Seeded PRNG (Mulberry32) for deterministic 365-day & infinite variations
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(str) {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

const MIDI_TO_FREQ = (m) => 440 * Math.pow(2, (m - 69) / 12);

// Musical scales & "Blue" signature chord progressions (IV - V - I - vi7, etc.)
const KEY_ROOTS = {
  E: 64,
  F: 65,
  G: 67,
  Ab: 68,
  C: 60,
  D: 62,
};

// Intervals relative to major tonic (0 = I)
const PROGRESSIONS = [
  // Classic Blue: IV - V - I - vi7
  [
    { root: 5, notes: [0, 4, 7, 11] },  // IVmaj7
    { root: 7, notes: [0, 4, 7, 11] },  // V (warm)
    { root: 0, notes: [0, 4, 7, 11] },  // Imaj7
    { root: 9, notes: [0, 3, 7, 10] },  // vi7
  ],
  // Blue Chorus lift: IV - V - III7 - vi7
  [
    { root: 5, notes: [0, 4, 7, 11] },
    { root: 7, notes: [0, 4, 7, 10] },
    { root: 4, notes: [0, 4, 7, 10] },  // III7 (secondary dominant pull)
    { root: 9, notes: [0, 3, 7, 10] },
  ],
  // Sunny Real-Estate: Imaj7 - IVmaj7 - iii7 - vi7
  [
    { root: 0, notes: [0, 4, 7, 11] },
    { root: 5, notes: [0, 4, 7, 11] },
    { root: 4, notes: [0, 3, 7, 10] },
    { root: 9, notes: [0, 3, 7, 10] },
  ],
  // Trendy Promo: ii7 - V9 - Imaj7 - IVmaj7
  [
    { root: 2, notes: [0, 3, 7, 10] },
    { root: 7, notes: [0, 4, 7, 10] },
    { root: 0, notes: [0, 4, 7, 11] },
    { root: 5, notes: [0, 4, 7, 11] },
  ],
];

// Create lush stereo impulse response for dreamy reverb
function createReverbImpulse(ctx, duration = 2.4, decay = 2.6) {
  const rate = ctx.sampleRate;
  const length = Math.floor(rate * duration);
  const impulse = ctx.createBuffer(2, length, rate);
  for (let ch = 0; ch < 2; ch++) {
    const data = impulse.getChannelData(ch);
    for (let i = 0; i < length; i++) {
      const env = Math.pow(1 - i / length, decay);
      data[i] = (Math.random() * 2 - 1) * env;
    }
  }
  return impulse;
}

// Encode AudioBuffer to 16-bit PCM WAV Blob
export function audioBufferToWav(buffer) {
  const numCh = buffer.numberOfChannels;
  const sampleRate = buffer.sampleRate;
  const format = 1; // PCM
  const bitDepth = 16;
  const samples = buffer.length;
  const blockAlign = (numCh * bitDepth) / 8;
  const byteRate = sampleRate * blockAlign;
  const dataSize = samples * blockAlign;
  const arrayBuffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(arrayBuffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numCh, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, byteRate, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitDepth, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  const channels = [];
  for (let c = 0; c < numCh; c++) channels.push(buffer.getChannelData(c));

  for (let i = 0; i < samples; i++) {
    for (let c = 0; c < numCh; c++) {
      let s = Math.max(-1, Math.min(1, channels[c][i]));
      view.setInt16(offset, s < 0 ? s * 0x8000 : s * 0x7fff, true);
      offset += 2;
    }
  }
  return new Blob([arrayBuffer], { type: 'audio/wav' });
}

// Schedule a single musical bar of "Blue" DNA on any AudioContext or OfflineAudioContext
function scheduleBar(ctx, destNodes, barIndex, barStartTime, params) {
  const {
    bpm,
    meter, // '6/8' or '4/4'
    keyRoot,
    progIndex,
    seed,
    hookStyle, // 'riff' | 'strum' | 'hum'
    vocalEnabled,
    moodBrightness, // 0.5 ~ 1.5
  } = params;

  const prog = PROGRESSIONS[progIndex % PROGRESSIONS.length];
  const chord = prog[barIndex % prog.length];
  const beatDur = 60 / bpm;
  const stepsPerBar = meter === '6/8' ? 6 : 8;
  const stepDur = meter === '6/8' ? beatDur * 0.5 : beatDur * 0.5;
  const barDur = stepsPerBar * stepDur;
  const rng = mulberry32((seed + barIndex * 9973) >>> 0);

  const rootMidi = keyRoot + chord.root;
  const chordMidis = chord.notes.map((n) => rootMidi + n);

  // 1. DREAMY WIDE SYNTH PAD (lush stereo blanket)
  {
    const padGain = ctx.createGain();
    padGain.gain.setValueAtTime(0.001, barStartTime);
    padGain.gain.linearRampToValueAtTime(0.11, barStartTime + 0.08); // Fast attack for 0-1s hook
    padGain.gain.setValueAtTime(0.10, barStartTime + barDur - 0.15);
    padGain.gain.linearRampToValueAtTime(0.001, barStartTime + barDur + 0.05);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 1100 * moodBrightness;

    padGain.connect(lp);
    lp.connect(destNodes.pad);

    chordMidis.forEach((m, idx) => {
      const osc = ctx.createOscillator();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.value = MIDI_TO_FREQ(m - 12);
      osc.detune.value = (idx - 1.5) * 6; // Subtle analog warmth
      osc.connect(padGain);
      osc.start(barStartTime);
      osc.stop(barStartTime + barDur + 0.08);
    });
  }

  // 2. WARM ROUND BASS (Mono heartbeat)
  {
    const bassNotes = meter === '6/8' ? [0, 3] : [0, 3, 4, 6];
    bassNotes.forEach((step, idx) => {
      if (idx > 0 && rng() < 0.25) return;
      const t = barStartTime + step * stepDur;
      const dur = stepDur * 2.4;
      const osc = ctx.createOscillator();
      osc.type = 'sine';
      const subOsc = ctx.createOscillator();
      subOsc.type = 'triangle';

      const bassMidi = rootMidi - 24 + (idx === bassNotes.length - 1 && rng() > 0.6 ? 7 : 0);
      osc.frequency.setValueAtTime(MIDI_TO_FREQ(bassMidi), t);
      subOsc.frequency.setValueAtTime(MIDI_TO_FREQ(bassMidi), t);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 320;

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.001, t);
      g.gain.linearRampToValueAtTime(0.32, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);

      osc.connect(lp);
      subOsc.connect(lp);
      lp.connect(g);
      g.connect(destNodes.bass);

      osc.start(t);
      subOsc.start(t);
      osc.stop(t + dur + 0.05);
      subOsc.stop(t + dur + 0.05);
    });
  }

  // 3. CLEAN FENDER-STYLE ELECTRIC GUITAR (Instant 0-1s Hook Riff & Arpeggio)
  {
    const isIntroHook = barIndex === 0;
    for (let s = 0; s < stepsPerBar; s++) {
      // Ensure immediate 0.0s hook on step 0, 1, 2
      const playChance = isIntroHook && s < 4 ? 1.0 : hookStyle === 'strum' ? 0.85 : 0.78;
      if (rng() > playChance && s !== 0) continue;

      const t = barStartTime + s * stepDur;
      const noteIdx = (s + (barIndex % 2)) % chordMidis.length;
      const octaveLift = s === 2 || s === 5 ? 12 : 0;
      let midi = chordMidis[noteIdx] + octaveLift;

      // Signature upward slide on beat 3/4 like Yung Kai - Blue intro
      const doSlide = (isIntroHook && s === 2) || (s === stepsPerBar - 1 && rng() > 0.45);

      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'triangle';
      osc2.type = 'sine';

      const freqStart = MIDI_TO_FREQ(midi);
      const freqTarget = doSlide ? MIDI_TO_FREQ(midi + 2) : freqStart;

      osc1.frequency.setValueAtTime(freqStart, t);
      osc2.frequency.setValueAtTime(freqStart * 2, t); // Clean guitar harmonic shimmer
      if (doSlide) {
        osc1.frequency.exponentialRampToValueAtTime(freqTarget, t + stepDur * 0.65);
        osc2.frequency.exponentialRampToValueAtTime(freqTarget * 2, t + stepDur * 0.65);
      }

      const pluckGain = ctx.createGain();
      const peak = s === 0 ? 0.24 : 0.17;
      pluckGain.gain.setValueAtTime(0.001, t);
      pluckGain.gain.linearRampToValueAtTime(peak, t + 0.008);
      pluckGain.gain.exponentialRampToValueAtTime(0.001, t + stepDur * 2.2);

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3600 * moodBrightness, t);
      filter.frequency.exponentialRampToValueAtTime(1200, t + stepDur * 1.8);

      const o2Gain = ctx.createGain();
      o2Gain.gain.value = 0.22;

      osc1.connect(filter);
      osc2.connect(o2Gain);
      o2Gain.connect(filter);
      filter.connect(pluckGain);
      pluckGain.connect(destNodes.guitar);

      osc1.start(t);
      osc2.start(t);
      osc1.stop(t + stepDur * 2.3);
      osc2.stop(t + stepDur * 2.3);
    }
  }

  // 4. GLASSY RHODES ELECTRIC PIANO (Sunlit chords)
  {
    const chordHits = meter === '6/8' ? [0, 3] : [0, 4];
    chordHits.forEach((step) => {
      const t = barStartTime + step * stepDur;
      chordMidis.forEach((m, i) => {
        const strumOffset = i * 0.018; // Lush rolled chord
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.value = MIDI_TO_FREQ(m);

        const tine = ctx.createOscillator();
        tine.type = 'sine';
        tine.frequency.value = MIDI_TO_FREQ(m) * 4;
        const tineG = ctx.createGain();
        tineG.gain.setValueAtTime(0.05, t + strumOffset);
        tineG.gain.exponentialRampToValueAtTime(0.0001, t + strumOffset + 0.14);

        const g = ctx.createGain();
        g.gain.setValueAtTime(0.001, t + strumOffset);
        g.gain.linearRampToValueAtTime(0.09, t + strumOffset + 0.012);
        g.gain.exponentialRampToValueAtTime(0.001, t + strumOffset + stepDur * 3.2);

        osc.connect(g);
        tine.connect(tineG);
        tineG.connect(g);
        g.connect(destNodes.rhodes);

        osc.start(t + strumOffset);
        tine.start(t + strumOffset);
        osc.stop(t + strumOffset + stepDur * 3.3);
        tine.stop(t + strumOffset + stepDur * 3.3);
      });
    });
  }

  // 5. SOFT ORGANIC DRUMS (Warm Kick, Woody Rimshot, Breezy Shaker)
  {
    for (let s = 0; s < stepsPerBar; s++) {
      const t = barStartTime + s * stepDur;
      const isKick = meter === '6/8' ? s === 0 : s === 0 || s === 5;
      const isRim = meter === '6/8' ? s === 3 : s === 2 || s === 6;

      if (isKick) {
        const osc = ctx.createOscillator();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(115, t);
        osc.frequency.exponentialRampToValueAtTime(42, t + 0.12);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.38, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.18);
        osc.connect(g);
        g.connect(destNodes.drums);
        osc.start(t);
        osc.stop(t + 0.2);
      }

      if (isRim) {
        const osc = ctx.createOscillator();
        osc.type = 'triangle';
        osc.frequency.setValueAtTime(820, t);
        osc.frequency.exponentialRampToValueAtTime(280, t + 0.03);
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.18, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.055);
        osc.connect(g);
        g.connect(destNodes.drums);
        osc.start(t);
        osc.stop(t + 0.06);
      }

      // Soft airy shaker on every step
      {
        const bufSize = Math.floor(ctx.sampleRate * 0.035);
        const noiseBuf = ctx.createBuffer(1, bufSize, ctx.sampleRate);
        const d = noiseBuf.getChannelData(0);
        for (let i = 0; i < bufSize; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / bufSize);
        const src = ctx.createBufferSource();
        src.buffer = noiseBuf;
        const hp = ctx.createBiquadFilter();
        hp.type = 'highpass';
        hp.frequency.value = 6500;
        const g = ctx.createGain();
        g.gain.value = s % 2 === 0 ? 0.045 : 0.025;
        src.connect(hp);
        hp.connect(g);
        g.connect(destNodes.drums);
        src.start(t);
      }
    }
  }

  // 6. AIRY VOCAL HUM LAYER (Optional dreamy wordless background vocal)
  if (vocalEnabled) {
    const humStart = barStartTime + (barIndex === 0 && hookStyle === 'hum' ? 0 : stepDur);
    const humDur = barDur * 0.72;
    const humMidi = chordMidis[2] + 12; // Airy upper 5th/7th

    const osc = ctx.createOscillator();
    osc.type = 'sine';
    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(MIDI_TO_FREQ(humMidi), humStart);
    osc2.frequency.setValueAtTime(MIDI_TO_FREQ(humMidi), humStart);

    // Subtle human vibrato
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.2;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 2.8;
    lfo.connect(lfoGain);
    lfoGain.connect(osc.frequency);
    lfoGain.connect(osc2.frequency);

    // Vowel "Ooh/Ahh" formant filter
    const formant = ctx.createBiquadFilter();
    formant.type = 'bandpass';
    formant.frequency.value = 950;
    formant.Q.value = 2.2;

    const g = ctx.createGain();
    g.gain.setValueAtTime(0.001, humStart);
    g.gain.linearRampToValueAtTime(0.16, humStart + 0.22);
    g.gain.setValueAtTime(0.14, humStart + humDur - 0.25);
    g.gain.exponentialRampToValueAtTime(0.001, humStart + humDur);

    osc.connect(formant);
    osc2.connect(formant);
    formant.connect(g);
    g.connect(destNodes.vocal);

    osc.start(humStart);
    osc2.start(humStart);
    lfo.start(humStart);
    osc.stop(humStart + humDur + 0.05);
    osc2.stop(humStart + humDur + 0.05);
    lfo.stop(humStart + humDur + 0.05);
  }
}

export class HybridBlueAudioEngine {
  constructor() {
    this.ctx = null;
    this.isPlaying = false;
    this.currentTrack = null;
    this.mode = 'synth'; // 'synth' | 'file'
    this.audioBuffer = null; // For external MP3/WAV tracks
    this.fileSource = null;

    // Mixer State
    this.mixer = {
      master: 0.85,
      guitar: 0.85,
      rhodes: 0.7,
      pad: 0.65,
      bass: 0.75,
      drums: 0.65,
      vocal: 0.6,
      reverbWet: 0.0,
      bassBoost: 0, // -12 to +12 dB
      airBoost: 0,  // -12 to +12 dB
      voiceoverDuck: false, // Carves 1kHz-3.8kHz for narration clarity
      bpmOverride: null,
    };

    // Transport & A-B Segment Loop
    this.loopStart = 0;
    this.loopEnd = 0; // 0 = full track
    this.segmentMode = false; // false = full track play + auto-next, true = A-B loop
    this.duration = 60;
    this.startTimeOffset = 0;
    this.playStartCtxTime = 0;
    this.schedulerTimer = null;
    this.nextBarTime = 0;
    this.currentBar = 0;

    // Keep-alive audio element for mobile background play & Media Session
    this.bgAudioEl = null;
    this.mediaDest = null;

    // Nodes
    this.nodes = {};
    this.analyser = null;
    this.onTimeUpdate = null;
    this.onEnded = null;
    this.rafId = null;
  }

  async ensureContext() {
    if (!this.ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AudioCtx();
      this._buildGraph(this.ctx, this.nodes);
      // Single clean output path (prevents double-audio slapback/reverb echo)
      this.nodes.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      await this.ctx.resume();
    }
  }

  _buildGraph(ctx, targetNodes) {
    targetNodes.master = ctx.createGain();
    targetNodes.master.gain.value = this.mixer.master;

    // Mastering EQ: Low Shelf (Bass Warmth) + High Shelf (Air Shimmer) + Voiceover Notch
    targetNodes.lowEq = ctx.createBiquadFilter();
    targetNodes.lowEq.type = 'lowshelf';
    targetNodes.lowEq.frequency.value = 140;
    targetNodes.lowEq.gain.value = this.mixer.bassBoost || 0;

    targetNodes.highEq = ctx.createBiquadFilter();
    targetNodes.highEq.type = 'highshelf';
    targetNodes.highEq.frequency.value = 8500;
    targetNodes.highEq.gain.value = this.mixer.airBoost || 0;

    // Voiceover-friendly EQ (gentle notch at 2.2kHz when enabled)
    targetNodes.voEq = ctx.createBiquadFilter();
    targetNodes.voEq.type = 'peaking';
    targetNodes.voEq.frequency.value = 2200;
    targetNodes.voEq.Q.value = 0.9;
    targetNodes.voEq.gain.value = this.mixer.voiceoverDuck ? -7.5 : 0;

    // Reverb bus
    targetNodes.reverb = ctx.createConvolver();
    targetNodes.reverb.buffer = createReverbImpulse(ctx, 2.3, 2.5);
    targetNodes.reverbWet = ctx.createGain();
    targetNodes.reverbWet.gain.value = this.mixer.reverbWet;
    targetNodes.dryBus = ctx.createGain();
    targetNodes.dryBus.gain.value = 1.0;

    // Stem buses
    ['guitar', 'rhodes', 'pad', 'bass', 'drums', 'vocal', 'fileBus'].forEach((name) => {
      const g = ctx.createGain();
      g.gain.value = this.mixer[name] ?? 0.95;
      targetNodes[name] = g;
      g.connect(targetNodes.dryBus);
      if (name !== 'bass' && name !== 'drums') {
        g.connect(targetNodes.reverb);
      }
    });

    targetNodes.reverb.connect(targetNodes.reverbWet);
    targetNodes.dryBus.connect(targetNodes.lowEq);
    targetNodes.reverbWet.connect(targetNodes.lowEq);
    targetNodes.lowEq.connect(targetNodes.highEq);
    targetNodes.highEq.connect(targetNodes.voEq);

    if (ctx === this.ctx) {
      this.analyser = ctx.createAnalyser();
      this.analyser.fftSize = 128;
      targetNodes.voEq.connect(this.analyser);
      this.analyser.connect(targetNodes.master);
    } else {
      targetNodes.voEq.connect(targetNodes.master);
    }
  }

  applyMixer(partial) {
    Object.assign(this.mixer, partial);
    if (!this.ctx || !this.nodes.master) return;
    const now = this.ctx.currentTime;
    ['master', 'guitar', 'rhodes', 'pad', 'bass', 'drums', 'vocal'].forEach((k) => {
      if (partial[k] !== undefined && this.nodes[k]) {
        this.nodes[k].gain.setTargetAtTime(this.mixer[k], now, 0.03);
      }
    });
    if (partial.reverbWet !== undefined && this.nodes.reverbWet) {
      this.nodes.reverbWet.gain.setTargetAtTime(this.mixer.reverbWet, now, 0.03);
    }
    if (partial.bassBoost !== undefined && this.nodes.lowEq) {
      this.nodes.lowEq.gain.setTargetAtTime(this.mixer.bassBoost, now, 0.03);
    }
    if (partial.airBoost !== undefined && this.nodes.highEq) {
      this.nodes.highEq.gain.setTargetAtTime(this.mixer.airBoost, now, 0.03);
    }
    if (partial.voiceoverDuck !== undefined && this.nodes.voEq) {
      this.nodes.voEq.gain.setTargetAtTime(this.mixer.voiceoverDuck ? -7.5 : 0, now, 0.04);
    }
    if (partial.bpmOverride !== undefined && this.mode === 'file' && this.fileSource && this.currentTrack) {
      const baseBpm = this.currentTrack.bpm || 100;
      const rate = Math.max(0.75, Math.min(1.35, (this.mixer.bpmOverride || baseBpm) / baseBpm));
      this.fileSource.playbackRate.setTargetAtTime(rate, now, 0.05);
    }
  }

  async loadTrack(track) {
    this.stop();
    this.currentTrack = track;
    this.duration = track.duration || 60;
    this.loopStart = 0;
    this.loopEnd = Math.min(30, this.duration);
    this.audioBuffer = null;

    if (track.sourceType === 'file' && track.url) {
      this.mode = 'file';
      await this.ensureContext();
      const res = await fetch(track.url);
      if (!res.ok) throw new Error(`오디오 파일을 불러올 수 없습니다: ${track.url}`);
      const arr = await res.arrayBuffer();
      this.audioBuffer = await this.ctx.decodeAudioData(arr);
      this.duration = Math.floor(this.audioBuffer.duration);
      this.loopStart = 0;
      this.loopEnd = this.duration;
      this.segmentMode = false;
    } else if (track.blob) {
      this.mode = 'file';
      await this.ensureContext();
      const arr = await track.blob.arrayBuffer();
      this.audioBuffer = await this.ctx.decodeAudioData(arr);
      this.duration = Math.floor(this.audioBuffer.duration);
      this.loopStart = 0;
      this.loopEnd = this.duration;
      this.segmentMode = false;
    } else {
      this.mode = 'synth';
    }
  }

  _getSynthParams() {
    const t = this.currentTrack;
    const bpm = this.mixer.bpmOverride || t.bpm || 100;
    return {
      bpm,
      meter: t.meter || '6/8',
      keyRoot: KEY_ROOTS[t.key] || 64,
      progIndex: t.progIndex ?? 0,
      seed: t.seed ?? hashString(t.id),
      hookStyle: t.hookStyle || 'riff',
      vocalEnabled: t.hasVocal && this.mixer.vocal > 0.01,
      moodBrightness: t.brightness || 1.0,
    };
  }

  async play(startOffset = null) {
    if (!this.currentTrack) return;
    await this.ensureContext();
    this.stop(true);

    const offset = startOffset !== null ? startOffset : this.loopStart;
    this.startTimeOffset = offset;
    this.playStartCtxTime = this.ctx.currentTime;
    this.isPlaying = true;

    if (this.bgAudioEl) {
      this.bgAudioEl.play().catch(() => {});
    }

    if (this.mode === 'file' && this.audioBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.audioBuffer;
      const baseBpm = this.currentTrack.bpm || 100;
      const targetBpm = this.mixer.bpmOverride || baseBpm;
      src.playbackRate.value = Math.max(0.75, Math.min(1.35, targetBpm / baseBpm));
      src.loop = this.segmentMode;
      if (this.segmentMode) {
        src.loopStart = this.loopStart;
        src.loopEnd = Math.min(this.loopEnd, this.audioBuffer.duration);
      } else {
        src.onended = () => {
          if (this.isPlaying && this.fileSource === src) {
            this.isPlaying = false;
            cancelAnimationFrame(this.rafId);
            if (this.onEnded) this.onEnded();
          }
        };
      }
      src.connect(this.nodes.fileBus);
      src.start(0, offset);
      this.fileSource = src;
    } else {
      // Generative Real-time Scheduler (Immediate 0.0s hook!)
      this.currentBar = Math.floor(offset / 2);
      this.nextBarTime = this.ctx.currentTime + 0.02;
      this._scheduleAhead();
      this.schedulerTimer = setInterval(() => this._scheduleAhead(), 120);
    }

    this._startTicker();
  }

  _scheduleAhead() {
    if (!this.isPlaying || !this.ctx || this.mode !== 'synth') return;
    const params = this._getSynthParams();
    const stepsPerBar = params.meter === '6/8' ? 6 : 8;
    const barDur = stepsPerBar * (60 / params.bpm) * 0.5;

    while (this.nextBarTime < this.ctx.currentTime + 0.6) {
      scheduleBar(this.ctx, this.nodes, this.currentBar, this.nextBarTime, params);
      this.nextBarTime += barDur;
      this.currentBar++;
    }
  }

  _startTicker() {
    cancelAnimationFrame(this.rafId);
    const tick = () => {
      if (!this.isPlaying) return;
      const baseBpm = this.currentTrack?.bpm || 100;
      const rate = this.mode === 'file' ? Math.max(0.75, Math.min(1.35, (this.mixer.bpmOverride || baseBpm) / baseBpm)) : 1;
      const elapsed = (this.ctx.currentTime - this.playStartCtxTime) * rate;
      let pos;
      if (this.segmentMode) {
        const segLen = Math.max(1, this.loopEnd - this.loopStart);
        pos = this.loopStart + (elapsed % segLen);
      } else {
        pos = Math.min(this.duration, this.startTimeOffset + elapsed);
      }
      if (this.onTimeUpdate) this.onTimeUpdate(pos, this.duration);
      this.rafId = requestAnimationFrame(tick);
    };
    this.rafId = requestAnimationFrame(tick);
  }

  stop(keepOffset = false) {
    this.isPlaying = false;
    if (this.schedulerTimer) {
      clearInterval(this.schedulerTimer);
      this.schedulerTimer = null;
    }
    if (this.fileSource) {
      try {
        this.fileSource.stop();
        this.fileSource.disconnect();
      } catch {}
      this.fileSource = null;
    }
    if (this.bgAudioEl) {
      try {
        this.bgAudioEl.pause();
      } catch {}
    }
    cancelAnimationFrame(this.rafId);
    if (!keepOffset) this.startTimeOffset = 0;
  }

  setSegment(startSec, endSec, isFull = false) {
    if (isFull) {
      this.segmentMode = false;
      this.loopStart = 0;
      this.loopEnd = this.duration;
    } else {
      this.segmentMode = true;
      this.loopStart = Math.max(0, startSec);
      this.loopEnd = Math.max(this.loopStart + 3, Math.min(endSec, this.duration));
    }
    if (this.isPlaying && this.mode === 'file' && this.fileSource) {
      this.fileSource.loop = this.segmentMode;
      if (this.segmentMode) {
        this.fileSource.loopStart = this.loopStart;
        this.fileSource.loopEnd = Math.min(this.loopEnd, this.audioBuffer.duration);
      }
    }
  }

  // Fast Offline WAV Rendering for Segment Download & Offline Cache
  async renderSegmentWav(startSec = 0, endSec = 15) {
    if (!this.currentTrack) throw new Error('트랙이 선택되지 않았습니다.');
    const segDur = Math.max(3, Math.min(180, endSec - startSec));
    const sampleRate = 44100;
    const offlineCtx = new OfflineAudioContext(2, Math.floor(sampleRate * segDur), sampleRate);
    const offNodes = {};
    this._buildGraph(offlineCtx, offNodes);
    offNodes.master.connect(offlineCtx.destination);

    // Smooth 0.35s fade-out at the very end for seamless Shorts/Reels cut
    offNodes.master.gain.setValueAtTime(this.mixer.master, Math.max(0, segDur - 0.35));
    offNodes.master.gain.linearRampToValueAtTime(0.001, segDur);

    if (this.mode === 'file' && this.audioBuffer) {
      const src = offlineCtx.createBufferSource();
      src.buffer = this.audioBuffer;
      const baseBpm = this.currentTrack.bpm || 100;
      const targetBpm = this.mixer.bpmOverride || baseBpm;
      src.playbackRate.value = Math.max(0.75, Math.min(1.35, targetBpm / baseBpm));
      src.connect(offNodes.fileBus);
      src.start(0, startSec, segDur);
    } else {
      const params = this._getSynthParams();
      const stepsPerBar = params.meter === '6/8' ? 6 : 8;
      const barDur = stepsPerBar * (60 / params.bpm) * 0.5;
      const startBar = Math.floor(startSec / barDur);
      let t = 0;
      let bar = startBar;
      while (t < segDur) {
        scheduleBar(offlineCtx, offNodes, bar, t, params);
        t += barDur;
        bar++;
      }
    }

    const renderedBuffer = await offlineCtx.startRendering();
    return audioBufferToWav(renderedBuffer);
  }

  getFrequencyData() {
    if (!this.analyser) return null;
    const arr = new Uint8Array(this.analyser.frequencyBinCount);
    this.analyser.getByteFrequencyData(arr);
    return arr;
  }
}
