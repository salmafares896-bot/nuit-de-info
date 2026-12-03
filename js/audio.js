/**
 * audio.js — Bruitages et musique 100 % synthétisés (Web Audio API).
 * ---------------------------------------------------------------------------
 * Aucun fichier audio : chaque son et chaque note de musique est fabriqué par du
 * code (oscillateurs + bruit filtré). La musique est une composition originale
 * générée à la volée : aucun droit d'auteur tiers, rien à télécharger.
 *
 * - Le contexte audio est créé au PREMIER geste de l'utilisateur (clic, touche) :
 *   les navigateurs bloquent tout son démarré sans geste.
 * - Chaîne : sons → bus « effets » / bus « musique » → compresseur → sortie.
 * - Chaque nœud est déconnecté dans `onended` : le moteur audio le libère.
 * - Un seul buffer de bruit (0,5 s) est partagé par tous les sons.
 * - Onglet caché, ou tout coupé : le contexte est suspendu (0 % CPU audio).
 */

const KEY_MUTED = 'musee.sfx.off';
const KEY_MUSIC = 'musee.music.off';
const MIN_GAP_MS = 30;

let ctx = null;
let master = null;
let sfxBus = null;
let musicBus = null;
let noiseBuffer = null;
let muted = read(KEY_MUTED);
let musicOff = read(KEY_MUSIC);
let musicMode = 'museum';      // 'museum' | 'game'
let unlocked = false;
let pitchMul = 1;              // effet « sons surprenants » du labyrinthe

function read(k) { try { return localStorage.getItem(k) === '1'; } catch { return false; } }
function write(k, v) { try { localStorage.setItem(k, v ? '1' : '0'); } catch { /* stockage indisponible */ } }

const lastPlayed = Object.create(null);

function ensureContext() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    ctx = new AC({ latencyHint: 'interactive' });
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14;
    comp.ratio.value = 4;
    master = ctx.createGain();
    master.gain.value = 0.9;
    sfxBus = ctx.createGain();
    sfxBus.gain.value = 0.85;
    musicBus = ctx.createGain();
    musicBus.gain.value = 0.32;
    sfxBus.connect(master);
    musicBus.connect(master);
    master.connect(comp);
    comp.connect(ctx.destination);

    const len = Math.floor(ctx.sampleRate * 0.5);
    noiseBuffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state === 'suspended' && !document.hidden) ctx.resume();
  return ctx;
}

/* ═════════════════ Briques de synthèse ═════════════════ */

function env(g, t, peak, attack, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

function tone(bus, type, f0, f1, dur, vol, delay = 0, attack = 0.006, cutoff = 0) {
  const t = Math.max(ctx.currentTime, ctx.currentTime + delay);
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  const m = bus === sfxBus ? pitchMul : 1;
  osc.frequency.setValueAtTime(f0 * m, t);
  if (f1 !== f0 || m !== 1) osc.frequency.exponentialRampToValueAtTime(f1 * m * (m !== 1 ? 0.6 : 1), t + dur);
  env(g, t, vol, attack, dur);
  let filter = null;
  if (cutoff) {
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff;
    osc.connect(filter);
    filter.connect(g);
  } else {
    osc.connect(g);
  }
  g.connect(bus);
  osc.start(t);
  osc.stop(t + dur + 0.05);
  osc.onended = () => { osc.disconnect(); g.disconnect(); if (filter) filter.disconnect(); };
}

function noise(bus, dur, vol, freq, q, delay = 0, type = 'bandpass') {
  const t = Math.max(ctx.currentTime, ctx.currentTime + delay);
  const src = ctx.createBufferSource();
  const f = ctx.createBiquadFilter();
  const g = ctx.createGain();
  src.buffer = noiseBuffer;
  f.type = type;
  f.frequency.value = freq;
  f.Q.value = q;
  env(g, t, vol, 0.004, dur);
  src.connect(f);
  f.connect(g);
  g.connect(bus);
  src.start(t, Math.random() * 0.3, dur + 0.05);
  src.onended = () => { src.disconnect(); f.disconnect(); g.disconnect(); };
}

/* ═════════════════ Bruitages ═════════════════ */

const SOUNDS = {
  bounce() { tone(sfxBus, 'square', 330, 520, 0.09, 0.35, 0, 0.004, 2400); },
  wall() { tone(sfxBus, 'triangle', 260, 240, 0.06, 0.25); },
  crack() { noise(sfxBus, 0.08, 0.6, 2400, 3); tone(sfxBus, 'square', 220, 110, 0.07, 0.18, 0, 0.004, 1800); },
  stone() { noise(sfxBus, 0.16, 0.7, 900, 1.2); tone(sfxBus, 'sine', 140, 60, 0.18, 0.45); },
  shatter() { noise(sfxBus, 0.35, 0.8, 3200, 0.7); tone(sfxBus, 'triangle', 1400, 300, 0.25, 0.22); tone(sfxBus, 'sine', 90, 40, 0.3, 0.5); },
  bonus() {
    const n = [523, 659, 784, 1047];
    for (let i = 0; i < n.length; i++) tone(sfxBus, 'triangle', n[i], n[i], 0.12, 0.35, i * 0.06);
  },
  lose() { tone(sfxBus, 'sawtooth', 380, 60, 0.7, 0.3, 0, 0.01, 1500); },
  win() {
    const n = [523, 659, 784, 1047, 784, 1047, 1319];
    for (let i = 0; i < n.length; i++) tone(sfxBus, 'square', n[i], n[i], 0.16, 0.18, i * 0.1, 0.005, 3000);
  },
  collapse() { noise(sfxBus, 1.2, 0.9, 400, 0.6, 0, 'lowpass'); tone(sfxBus, 'sine', 70, 30, 1.1, 0.6); },
  start() { tone(sfxBus, 'sine', 200, 900, 0.3, 0.4); noise(sfxBus, 0.25, 0.25, 1600, 0.8); },
  rewind() { tone(sfxBus, 'sine', 1200, 160, 0.7, 0.35); tone(sfxBus, 'triangle', 1600, 240, 0.7, 0.15, 0.05); },
  ui() { tone(sfxBus, 'sine', 880, 880, 0.08, 0.25); },
  laser() { tone(sfxBus, 'sawtooth', 1400, 380, 0.12, 0.16, 0, 0.003, 4000); },
  teleport() { tone(sfxBus, 'sine', 300, 1800, 0.35, 0.3); tone(sfxBus, 'triangle', 1800, 300, 0.35, 0.18, 0.12); },
  swoosh() { noise(sfxBus, 0.16, 0.22, 1400, 0.9); },
  jump() { noise(sfxBus, 0.12, 0.12, 900, 0.8); },
  land() { noise(sfxBus, 0.09, 0.35, 260, 1, 0, 'lowpass'); tone(sfxBus, 'sine', 110, 60, 0.1, 0.3); },
  punch() { noise(sfxBus, 0.1, 0.7, 700, 1.4); tone(sfxBus, 'sine', 160, 55, 0.16, 0.55); },
  door() { tone(sfxBus, 'sine', 587, 587, 0.5, 0.22, 0, 0.01); tone(sfxBus, 'sine', 880, 880, 0.7, 0.18, 0.12, 0.01); },
};

/* ═════════════════ Musique générative (composition originale) ═════════════════ */

const midi = (n) => 440 * Math.pow(2, (n - 69) / 12);
// Grille d'accords en ré majeur (notes MIDI) : Dmaj9, Bm7, Gmaj7, A6.
const CHORDS = [
  [50, 57, 62, 66, 69, 73],
  [47, 54, 59, 62, 66, 69],
  [43, 50, 55, 59, 62, 66],
  [45, 52, 57, 61, 64, 69],
];
let musicTimer = 0;
let nextTime = 0;
let step = 0;

function scheduleMuseum(t, s) {
  // 1 pas = une noire à 60 BPM ; un accord tous les 4 pas, nappe douce + boîte à musique.
  const d = t - ctx.currentTime;
  const chord = CHORDS[Math.floor(s / 4) % CHORDS.length];
  if (s % 4 === 0) {
    for (let i = 0; i < 4; i++) tone(musicBus, i ? 'sine' : 'triangle', midi(chord[i]), midi(chord[i]), 4.6, 0.09, d, 1.4, 900);
  }
  if (Math.random() < 0.7) {
    const n = chord[2 + Math.floor(Math.random() * 4)] + 12;
    tone(musicBus, 'triangle', midi(n), midi(n), 1.6, 0.07, d + (Math.random() < 0.3 ? 0.5 : 0), 0.005, 3000);
  }
}

function scheduleGame(t, s) {
  // 1 pas = une croche à 128 BPM ; un accord par mesure : basse, grosse caisse, charleston, arpège.
  const d = t - ctx.currentTime;
  const chord = CHORDS[Math.floor(s / 8) % CHORDS.length];
  if (s % 2 === 0) tone(musicBus, 'square', midi(chord[0] - 12), midi(chord[0] - 12), 0.2, 0.22, d, 0.005, 500);
  else noise(musicBus, 0.04, 0.12, 7000, 1, d, 'highpass');
  if (s % 8 === 0 || s % 8 === 3 || s % 8 === 6) tone(musicBus, 'sine', 110, 45, 0.18, 0.5, d);
  const arp = chord[2 + (s % 4)] + 12;
  tone(musicBus, 'triangle', midi(arp), midi(arp), 0.16, 0.08, d, 0.004, 2600);
}

function musicTick() {
  if (!ctx || ctx.state !== 'running') return;
  const stepDur = musicMode === 'game' ? 60 / 128 / 2 : 1;
  if (nextTime < ctx.currentTime) nextTime = ctx.currentTime + 0.05; // après une suspension
  while (nextTime < ctx.currentTime + 0.35) {
    if (musicMode === 'game') scheduleGame(nextTime, step);
    else scheduleMuseum(nextTime, step);
    nextTime += stepDur;
    step++;
  }
}

function startMusic() {
  if (musicOff || !ctx || musicTimer) return;
  nextTime = ctx.currentTime + 0.1;
  step = 0;
  musicTimer = setInterval(musicTick, 120);
}

function stopMusic() {
  clearInterval(musicTimer);
  musicTimer = 0;
}

function syncSuspend() {
  if (!ctx) return;
  const idle = document.hidden || (muted && musicOff);
  if (idle && ctx.state === 'running') ctx.suspend();
  else if (!idle && ctx.state === 'suspended') ctx.resume();
}

document.addEventListener('visibilitychange', syncSuspend);

export const audio = {
  /** À appeler depuis un geste (clic, touche) : crée le contexte et lance la musique. */
  unlock() {
    if (!this.isSupported() || (muted && musicOff)) return;
    ensureContext();
    if (!unlocked) { unlocked = true; startMusic(); }
  },
  play(name) {
    if (muted || !ctx) return;
    const now = performance.now();
    if (now - (lastPlayed[name] || 0) < MIN_GAP_MS) return;
    lastPlayed[name] = now;
    if (ctx.state === 'suspended') ensureContext();
    SOUNDS[name]();
  },
  isMuted() { return muted; },
  toggleMuted() {
    muted = !muted;
    write(KEY_MUTED, muted);
    if (!muted) this.unlock();
    syncSuspend();
    return muted;
  },
  isMusicOn() { return !musicOff; },
  toggleMusic() {
    musicOff = !musicOff;
    write(KEY_MUSIC, musicOff);
    if (musicOff) stopMusic();
    else { this.unlock(); startMusic(); }
    syncSuspend();
    return !musicOff;
  },
  setMusicMode(mode) {
    if (mode === musicMode) return;
    musicMode = mode;
    step = 0;
    if (ctx) nextTime = ctx.currentTime + 0.15;
  },
  /** Labyrinthe : sons « surprenants » (hauteur décalée, glissando). */
  setWeird(on) { pitchMul = on ? 1.9 : 1; },
  /** État pour le diagnostic (console) : 'none' | 'running' | 'suspended'. */
  state() { return ctx ? ctx.state : 'none'; },
  isSupported() { return !!(window.AudioContext || window.webkitAudioContext); },
};
