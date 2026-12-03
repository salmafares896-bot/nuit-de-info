/**
 * maze.js — Défi 2 : « Le Labyrinthe des Inventions ».
 * ---------------------------------------------------------------------------
 * On y entre par le tableau-portail du musée. Un labyrinthe 2D vu de dessus,
 * généré à chaque partie, avec 25 portes : une par invention primée (2020 → 2044).
 * Chaque porte a un effet (points, vitesse, commandes inversées, téléportation,
 * tirs différents, sons bizarres…) qui CHANGE au fil du temps, et certaines portes
 * ne révèlent rien de leur nature. Des séquences de portes déclenchent des effets
 * secrets (voir le README). On peut tirer sur les murs : les murs de briques
 * cèdent (raccourci), les murs porteurs coûtent du temps.
 *
 * Optimisation : module chargé à la demande (import dynamique), décor fixe dessiné
 * une seule fois sur un canvas hors écran, pools pré-alloués (tirs, particules,
 * textes), boucle arrêtée en pause / onglet caché, DOM retiré en sortie.
 */

import { audio } from './audio.js';

/* ═══════════════════════ Inventions et effets ═══════════════════════ */

// glyph : symbole dessiné sur la porte. mystery : la porte n'affiche qu'un « ? ».
const INVENTIONS = [
  { key: 'kosmo', name: 'Parapluie Kosmo', year: 2020, by: 'Kosdinor', glyph: '☂', fx: ['random'], mystery: true },
  { key: 'cube', name: 'Le Cube', year: 2021, by: 'J. Prototype', glyph: '■', fx: ['bonus', 'malus'], mystery: true },
  { key: 'octo', name: 'Boîte Octogonale', year: 2022, by: 'Tibiano', glyph: '⯃', fx: ['jackpot', 'bonus'] },
  { key: 'croskod', name: 'CrosKod III', year: 2023, by: 'Kosdinor', glyph: '♥', fx: ['heal', 'scan'] },
  { key: 'futurbleu', name: 'Futur Bleu', year: 2024, by: 'Azur', glyph: '≈', fx: ['freeze'] },
  { key: 'brasleep', name: 'BraSleep', year: 2025, by: 'L. Sommeil', glyph: 'z', fx: ['slow', 'clocklie'] },
  { key: 'anime', name: 'Ultime Anime Fight', year: 2026, by: 'Otaku-Tech', glyph: '✦', fx: ['triple', 'shake'] },
  { key: 'shoes', name: 'Power Shoes', year: 2027, by: 'Frouard', glyph: '⚡', fx: ['speed'] },
  { key: 'park', name: 'Le Park', year: 2028, by: 'Urban Modular', glyph: '⌂', fx: ['shield', 'teleport'] },
  { key: 'cyclo', name: 'Cyclosphere', year: 2029, by: 'Frouard', glyph: '◎', fx: ['shield'] },
  { key: 'flexirail', name: 'Flexi Rail', year: 2030, by: 'S. Akerbon', glyph: '⇋', fx: ['teleport', 'invert'] },
  { key: 'scanneur', name: 'Scanneur Pro-Info', year: 2031, by: 'Kosdinor', glyph: '⌕', fx: ['scan'] },
  { key: 'trampo', name: 'Trampo-Zbouing', year: 2032, by: 'Urban Modular', glyph: '⤒', fx: ['bounce'] },
  { key: 'cybercrunch', name: 'Cyber-Crunch', year: 2033, by: 'Melon Musk', glyph: '◐', fx: ['invpoints', 'jackpot'] },
  { key: 'algofuel', name: 'Algo-Fuel', year: 2034, by: 'Verdalga', glyph: '♒', fx: ['rapid', 'speed'] },
  { key: 'recif', name: 'Récif Modulaire', year: 2035, by: 'Azur', glyph: '▦', fx: ['heal', 'freeze'] },
  { key: 'skin', name: 'Kinetic Skin', year: 2036, by: 'Tibiano', glyph: '◍', fx: ['speed', 'double'] },
  { key: 'fexora', name: 'Dé Fexora', year: 2037, by: 'Sikopla', glyph: '⚄', fx: ['random'], mystery: true },
  { key: 'casque', name: 'Casque Cinétique', year: 2038, by: 'Valmont', glyph: '⛑', fx: ['shield', 'bonus'] },
  { key: 'four', name: 'Four à Impulsion', year: 2039, by: 'Tibiano', glyph: '♨', fx: ['weird', 'double'] },
  { key: 'supra', name: 'Supra Medical', year: 2040, by: 'PS Heal', glyph: '✚', fx: ['heal'] },
  { key: 'poignee', name: 'Poignée Sans Contact', year: 2041, by: 'Kosdinor', glyph: '⊙', fx: ['invert', 'bonus'] },
  { key: 'skydrone', name: 'Sky-Drone Express', year: 2042, by: 'K. Lehman', glyph: '✈', fx: ['lift'] },
  { key: 'gecko', name: 'Gecko-Grip', year: 2043, by: 'Studio Gloups', glyph: '✋', fx: ['ghost'] },
  { key: 'radar', name: 'Radar de Foule', year: 2044, by: 'S. Bilcord', glyph: '◉', fx: ['radar'] },
];

// good : bonus / bad : piège (pour la couleur du message et « Soin »)
const FX = {
  bonus: { label: '+100 points', good: true },
  jackpot: { label: '+250 points', good: true },
  malus: { label: '−100 points', good: false },
  speed: { label: 'Vitesse ×1,6', good: true, ms: 8000 },
  slow: { label: 'Somnolence : ralenti', good: false, ms: 6000 },
  clocklie: { label: 'Le chrono ment…', good: false, ms: 10000 },
  shield: { label: 'Bouclier', good: true, ms: 10000 },
  teleport: { label: 'Téléportation !', good: null },
  lift: { label: 'Le drone vous dépose près de la sortie', good: true },
  invert: { label: 'Commandes inversées !', good: false, ms: 8000 },
  invpoints: { label: 'Points inversés !', good: false, ms: 12000 },
  double: { label: 'Points ×2', good: true, ms: 15000 },
  triple: { label: 'Tir triple', good: true, ms: 15000 },
  rapid: { label: 'Tir rapide', good: true, ms: 12000 },
  bounce: { label: 'Tirs rebondissants', good: true, ms: 15000 },
  ghost: { label: 'Traverse-murailles', good: true, ms: 5000 },
  scan: { label: 'Scanner : effets des portes révélés', good: true, ms: 15000 },
  radar: { label: 'Radar : gardiens et sortie repérés', good: true, ms: 12000 },
  freeze: { label: 'Gardiens figés', good: true, ms: 8000 },
  heal: { label: 'Soin : malus effacés (+50)', good: true },
  weird: { label: 'Sons… surprenants', good: null, ms: 15000 },
  shake: { label: 'On sent les coups ! (+50)', good: null, ms: 1500 },
  random: { label: 'Hasard certifié…', good: null },
};
const RANDOMABLE = Object.keys(FX).filter((k) => k !== 'random');

const MODES = {
  classique: { label: 'Classique', bots: 3, fog: true, phase: 20 },
  chaos: { label: 'Chaos', bots: 5, fog: true, phase: 8 },
  zen: { label: 'Zen', bots: 0, fog: false, phase: 25 },
};

/* ═══════════════════════ Constantes ═══════════════════════ */

const CW = 15;                 // cellules en largeur
const CH = 10;                 // cellules en hauteur
const TW = CW * 2 + 1;         // tuiles
const TH = CH * 2 + 1;
const FLOOR = 0;
const WALL = 1;                // mur porteur (indestructible)
const BRICK = 2;               // mur de briques (destructible)
const DOOR = 3;
const EXIT = 4;
const P_R = 0.3;               // rayon du joueur (en tuiles)
const P_SPEED = 4.6;           // tuiles / s
const BOT_SPEED = 2.5;
const SHOT_SPEED = 15;
const BOT_SHOT_SPEED = 8;
const MAX_SHOTS = 48;
const MAX_PARTS = 400;
const MAX_POPS = 10;
const STORE_KEY = 'musee.labyrinthe.v1';
const NAME_KEY = 'musee.labyrinthe.pseudo';

/* ═══════════════════════ Pools (aucune allocation en jeu) ═══════════════════════ */

const shots = Array.from({ length: MAX_SHOTS }, () => ({ on: false, x: 0, y: 0, vx: 0, vy: 0, bot: false, bounces: 0, life: 0 }));
const pX = new Float32Array(MAX_PARTS);
const pY = new Float32Array(MAX_PARTS);
const pVX = new Float32Array(MAX_PARTS);
const pVY = new Float32Array(MAX_PARTS);
const pL = new Float32Array(MAX_PARTS);
const pC = new Uint8Array(MAX_PARTS);
let pN = 0;
const PART_COLORS = ['#e8c37a', '#c8735a', '#9fe7ff', '#ff8fb1', '#ffffff'];
const pops = Array.from({ length: MAX_POPS }, () => ({ t: 0, x: 0, y: 0, txt: '', col: '#fff' }));

function spawn(x, y, n, col) {
  for (let i = 0; i < n && pN < MAX_PARTS; i++) {
    const a = Math.random() * 6.283;
    const v = 1 + Math.random() * 4;
    pX[pN] = x; pY[pN] = y; pVX[pN] = Math.cos(a) * v; pVY[pN] = Math.sin(a) * v; pL[pN] = 0.4 + Math.random() * 0.5; pC[pN] = col;
    pN++;
  }
}

/* ═══════════════════════ Outils ═══════════════════════ */

const rand = (n) => Math.floor(Math.random() * n);
function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
function fmtTime(s) { const m = Math.floor(s / 60); return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`; }

function loadScores() { try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch { return []; } }
function saveScores(list) { try { localStorage.setItem(STORE_KEY, JSON.stringify(list.slice(-200))); } catch { /* privé */ } }

/* ═══════════════════════ Génération du labyrinthe ═══════════════════════ */

function generate() {
  const g = new Uint8Array(TW * TH).fill(WALL);
  const fake = new Uint8Array(TW * TH);       // murs porteurs déguisés en briques (piège)
  const seen = new Uint8Array(CW * CH);
  const stack = [0];
  seen[0] = 1;
  g[TW + 1] = FLOOR;
  while (stack.length) {
    const c = stack[stack.length - 1];
    const cx = c % CW;
    const cy = (c / CW) | 0;
    const opts = [];
    if (cx > 0 && !seen[c - 1]) opts.push(-1, 0);
    if (cx < CW - 1 && !seen[c + 1]) opts.push(1, 0);
    if (cy > 0 && !seen[c - CW]) opts.push(0, -1);
    if (cy < CH - 1 && !seen[c + CW]) opts.push(0, 1);
    if (!opts.length) { stack.pop(); continue; }
    const k = rand(opts.length / 2) * 2;
    const dx = opts[k];
    const dy = opts[k + 1];
    const n = c + dx + dy * CW;
    seen[n] = 1;
    const tx = cx * 2 + 1;
    const ty = cy * 2 + 1;
    g[(ty + dy) * TW + tx + dx] = FLOOR;
    g[(ty + dy * 2) * TW + tx + dx * 2] = FLOOR;
    stack.push(n);
  }
  // Quelques boucles (plusieurs chemins) puis des murs de briques destructibles.
  for (let y = 1; y < TH - 1; y++) {
    for (let x = 1; x < TW - 1; x++) {
      if (g[y * TW + x] !== WALL || (x % 2 === 0 && y % 2 === 0) || (x % 2 === 1 && y % 2 === 1)) continue;
      const r = Math.random();
      if (r < 0.07) g[y * TW + x] = FLOOR;
      else if (r < 0.37) g[y * TW + x] = BRICK;
      else if (r < 0.47) fake[y * TW + x] = 1;
    }
  }
  g[(TH - 2) * TW + TW - 2] = EXIT;
  return { g, fake };
}

/** 25 portes sur des passages, espacées, loin du départ. */
function placeDoors(g) {
  const cand = [];
  for (let y = 1; y < TH - 1; y++) {
    for (let x = 1; x < TW - 1; x++) {
      if (g[y * TW + x] !== FLOOR || (x % 2) === (y % 2)) continue;
      if (x + y < 5 || (TW - x) + (TH - y) < 5) continue;
      cand.push(x, y);
    }
  }
  const idx = shuffle(Array.from({ length: cand.length / 2 }, (_, i) => i));
  const chosen = [];
  for (let gap = 4; gap >= 1 && chosen.length < INVENTIONS.length; gap--) {
    for (const i of idx) {
      if (chosen.length >= INVENTIONS.length) break;
      const x = cand[i * 2];
      const y = cand[i * 2 + 1];
      if (chosen.some((d) => d.x === x && d.y === y || Math.abs(d.x - x) + Math.abs(d.y - y) < gap)) continue;
      chosen.push({ x, y });
    }
  }
  const invs = shuffle(INVENTIONS.slice());
  return chosen.map((p, i) => {
    g[p.y * TW + p.x] = DOOR;
    return { ...p, inv: invs[i], k: rand(4), last: -99 };
  });
}

/* ═══════════════════════ Ouverture du jeu ═══════════════════════ */

export function openMaze({ onExit, portalTitle = '' }) {
  /* ── DOM (créé à l'ouverture, retiré à la fermeture) ── */
  const root = document.createElement('section');
  root.className = 'maze';
  root.setAttribute('role', 'dialog');
  root.setAttribute('aria-modal', 'true');
  root.setAttribute('aria-label', 'Défi 2 : le Labyrinthe des Inventions');
  root.innerHTML = `
    <header class="mz-hud">
      <p class="mz-title">Labyrinthe des Inventions <small id="mzMode"></small></p>
      <dl class="mz-stats">
        <div><dt>Temps</dt><dd id="mzTime">0:00</dd></div>
        <div><dt>Score</dt><dd id="mzScore">0</dd></div>
        <div><dt>Portes</dt><dd id="mzDoors">0 / 25</dd></div>
        <div><dt>Tirs</dt><dd id="mzShots">0</dd></div>
        <div><dt>Clics</dt><dd id="mzClicks">0</dd></div>
      </dl>
      <div class="mz-actions">
        <button type="button" class="btn btn--sm" id="mzViewBtn" title="Touche V">Vue d’ensemble</button>
        <button type="button" class="btn btn--sm" id="mzHelpBtn">Aide</button>
        <button type="button" class="btn btn--sm" id="mzPauseBtn">Pause</button>
        <button type="button" class="btn btn--sm" id="mzQuitBtn">Retour au musée</button>
      </div>
    </header>
    <p class="mz-fx" id="mzFx" aria-live="polite"></p>
    <canvas class="mz-canvas" id="mzCanvas" aria-hidden="true"></canvas>
    <ul class="mz-legend" aria-label="Légende">
      <li><i class="lg lg--you"></i>Vous</li>
      <li><i class="lg lg--door"></i>Porte (effet changeant)</li>
      <li><i class="lg lg--done"></i>Porte franchie</li>
      <li><i class="lg lg--brick"></i>Briques : à tirer (certaines sont fausses !)</li>
      <li><i class="lg lg--bot"></i>Gardien</li>
      <li><i class="lg lg--exit"></i>Sortie</li>
    </ul>
    <div class="mz-screen" id="mzScreen"></div>
    <p class="sr-only" id="mzLive" aria-live="assertive"></p>`;
  document.body.appendChild(root);
  document.body.classList.add('is-maze');

  const $ = (id) => root.querySelector(`#${id}`);
  const canvas = $('mzCanvas');
  const ctx = canvas.getContext('2d');
  const bg = document.createElement('canvas');     // décor fixe
  const bgx = bg.getContext('2d');
  // Brouillard « avec mémoire » : 2 cellules par tuile, agrandies et lissées par le GPU.
  // Une image de 62 × 42 pixels suffit : un seul drawImage par image affichée.
  const FR = 2;
  const fog = document.createElement('canvas');
  fog.width = TW * FR;
  fog.height = TH * FR;
  const fogx = fog.getContext('2d');
  const fogImg = fogx.createImageData(fog.width, fog.height);
  const seen = new Uint8Array(fog.width * fog.height);
  let fogAt = { x: -99, y: -99 };
  let doorsDirty = true;   // les portes sont peintes dans le décor fixe : repeint seulement si elles changent
  let lastScan = false;
  const screen = $('mzScreen');
  const ui = { time: $('mzTime'), score: $('mzScore'), doors: $('mzDoors'), shots: $('mzShots'), clicks: $('mzClicks'), fx: $('mzFx') };
  const shown = { time: '', score: -1, doors: '', shots: -1, clicks: -1, fx: '' };
  const ac = new AbortController();
  const on = (el, ev, fn, opt) => el.addEventListener(ev, fn, { signal: ac.signal, ...opt });

  /* ── État de la partie ── */
  let mode = 'classique';
  let pseudo = (() => { try { return localStorage.getItem(NAME_KEY) || ''; } catch { return ''; } })();
  let grid;
  let fake;
  let doors = [];
  let doorAt = new Int16Array(TW * TH);
  let bots = [];
  const player = { x: 1.5, y: 1.5, fx: 1, fy: 0, tile: -1 };
  let playing = false;
  let paused = false;
  let raf = 0;
  let lastT = 0;
  let time = 0;
  let penalty = 0;
  let points = 0;
  let shotsFired = 0;
  let clicks = 0;
  let crossings = 0;
  let unique = new Set();
  let history = [];
  let secrets = new Set();
  let cubeCount = 0;
  let permaScan = false;
  let speedBonus = 1;
  let cooldown = 0;
  let phase = 0;
  let phaseT = 0;
  let shakeT = 0;
  let hurtT = 0;
  let contactT = 0;                // délai entre deux contacts avec un gardien
  let guideUntil = 0;              // flèche vers la sortie
  const until = {};                // effets temporaires : nom → fin (secondes de jeu)
  const keys = { l: false, r: false, u: false, d: false };
  let ts = 24;                     // taille d'une tuile en px
  let ox = 0;
  let oy = 0;
  // Vue rapprochée (grandes tuiles, la caméra suit le joueur) ou vue d'ensemble (touche V).
  let overview = false;
  const view = { l: 0, t: 0, r: 0, b: 0 };
  let vw = 0;
  let vh = 0;
  let dpr = 1;

  const active = (fx) => (until[fx] || 0) > time;
  const pmode = () => MODES[mode];

  /* ── Mise en page ── */
  function resize() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    const top = root.querySelector('.mz-hud').offsetHeight + 34;
    const bottom = root.querySelector('.mz-legend').offsetHeight + 10;
    view.l = 12; view.r = vw - 12; view.t = top; view.b = vh - bottom;
    const fit = Math.max(10, Math.floor(Math.min((view.r - view.l) / TW, (view.b - view.t) / TH)));
    // Rapproché : environ 17 × 11 tuiles à l'écran, jamais plus petit que la vue d'ensemble.
    const near = Math.max(fit, Math.min(52, Math.floor(Math.min((view.r - view.l) / 17, (view.b - view.t) / 11))));
    ts = overview ? fit : near;
    follow(true);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    if (grid) drawStatic();
    if (!playing) render();
  }

  /** Brouillard : clair autour du joueur, à demi voilé là où l'on est déjà passé, noir ailleurs.
   *  Recalculé seulement quand le joueur s'est déplacé d'un quart de tuile. */
  function updateFog(force) {
    if (!force && Math.abs(player.x - fogAt.x) < 0.25 && Math.abs(player.y - fogAt.y) < 0.25) return;
    fogAt = { x: player.x, y: player.y };
    const W = fog.width, H = fog.height, px = player.x * FR, py = player.y * FR;
    const R0 = 1.9 * FR, R1 = 4.4 * FR, MEM = 3.4 * FR;
    const data = fogImg.data;
    for (let y = 0; y < H; y++) {
      for (let x = 0; x < W; x++) {
        const k = y * W + x;
        const d = Math.hypot(x + 0.5 - px, y + 0.5 - py);
        if (d < MEM) seen[k] = 1;
        const t = d <= R0 ? 0 : d >= R1 ? 1 : (d - R0) / (R1 - R0);
        const vis = t * t * (3 - 2 * t);
        const a = seen[k] ? Math.min(vis, 0.55) : vis * 0.92;
        const o = k * 4;
        data[o] = 14; data[o + 1] = 11; data[o + 2] = 8; data[o + 3] = a * 255;
      }
    }
    fogx.putImageData(fogImg, 0, 0);
  }

  /** Portes : chambranle sombre, panneau coloré, grand symbole ; coche dorée une fois franchie. */
  function drawDoors(scan) {
    const g = bgx;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    for (const d of doors) {
      const px = d.x * ts, py = d.y * ts;
      const done = unique.has(d.inv.key);
      const hue = 20 + (d.inv.year - 2020) * 12;
      // ombre et chambranle
      g.fillStyle = 'rgba(0,0,0,.35)';
      g.fillRect(px + ts * 0.1, py + ts * 0.14, ts * 0.86, ts * 0.86);
      g.fillStyle = '#1b1510';
      g.fillRect(px + ts * 0.04, py + ts * 0.04, ts * 0.92, ts * 0.92);
      // panneau
      g.fillStyle = d.inv.mystery && !scan ? '#6b6676' : `hsl(${hue} ${done ? 30 : 68}% ${done ? 40 : 46}%)`;
      g.fillRect(px + ts * 0.12, py + ts * 0.12, ts * 0.76, ts * 0.76);
      g.fillStyle = 'rgba(255,255,255,.22)';
      g.fillRect(px + ts * 0.12, py + ts * 0.12, ts * 0.76, ts * 0.1);
      // symbole
      g.font = `700 ${Math.round(ts * 0.56)}px system-ui, sans-serif`;
      g.lineWidth = Math.max(2, ts * 0.1);
      g.strokeStyle = 'rgba(0,0,0,.55)';
      const glyph = d.inv.mystery && !scan ? '?' : d.inv.glyph;
      g.strokeText(glyph, px + ts / 2, py + ts / 2 + 1);
      g.fillStyle = '#fffaf0';
      g.fillText(glyph, px + ts / 2, py + ts / 2 + 1);
      if (done) { // pastille « déjà franchie »
        const cx = px + ts * 0.86, cy = py + ts * 0.14, r = Math.max(3, ts * 0.17);
        g.fillStyle = '#ffd77a';
        g.beginPath(); g.arc(cx, cy, r, 0, 6.283); g.fill();
        g.strokeStyle = '#3a2410';
        g.lineWidth = Math.max(1, ts * 0.06);
        g.beginPath(); g.moveTo(cx - r * 0.5, cy); g.lineTo(cx - r * 0.1, cy + r * 0.45); g.lineTo(cx + r * 0.55, cy - r * 0.45); g.stroke();
      }
    }
  }

  /** Décor fixe : sol en marbre, murs porteurs, briques. Redessiné seulement quand un mur tombe. */
  /* Tuiles pré-rendues une fois par taille : le décor se dessine ensuite par simples copies. */
  let spr = null;
  function sprite(draw, seed) {
    const c = document.createElement('canvas');
    c.width = c.height = Math.max(1, Math.round(ts * dpr));
    const g = c.getContext('2d');
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    let st = seed;
    const r = () => { st = (st * 16807) % 2147483647; return st / 2147483647; };
    draw(g, ts, r);
    return c;
  }
  function marble(base, vein) {
    return (g, s, r) => {
      g.fillStyle = base;
      g.fillRect(0, 0, s, s);
      for (let i = 0; i < 5; i++) { // nuages
        const x = r() * s, y = r() * s, rad = s * (0.3 + r() * 0.4);
        const grd = g.createRadialGradient(x, y, 0, x, y, rad);
        grd.addColorStop(0, r() < 0.5 ? 'rgba(255,255,255,.35)' : 'rgba(120,100,70,.08)');
        grd.addColorStop(1, 'rgba(0,0,0,0)');
        g.fillStyle = grd;
        g.fillRect(0, 0, s, s);
      }
      g.strokeStyle = vein;
      g.lineWidth = Math.max(0.5, s * 0.025);
      g.beginPath();
      let x = r() * s, y = 0;
      g.moveTo(x, y);
      while (y < s) { x += (r() - 0.5) * s * 0.35; y += s * 0.2; g.lineTo(x, y); }
      g.stroke();
      // joint biseauté
      g.fillStyle = 'rgba(255,255,255,.5)';
      g.fillRect(0, 0, s, 1);
      g.fillRect(0, 0, 1, s);
      g.fillStyle = 'rgba(90,70,45,.22)';
      g.fillRect(0, s - 1, s, 1);
      g.fillRect(s - 1, 0, 1, s);
    };
  }
  /** Mur porteur vu de dessus : bloc de pierre taillée en relief (arêtes éclairées en haut
   *  à gauche, ombrées en bas à droite), joints d'appareil, couronnement de laiton. */
  function stoneWall(g, s, r) {
    g.fillStyle = '#3d3124';
    g.fillRect(0, 0, s, s);
    const b = Math.max(1, s * 0.12);
    // dessus du bloc
    const top = g.createLinearGradient(0, 0, s, s);
    top.addColorStop(0, '#76624a');
    top.addColorStop(1, '#5a4a37');
    g.fillStyle = top;
    g.fillRect(b, b, s - 2 * b, s - 2 * b);
    // biseaux
    g.fillStyle = '#8c7658';
    g.beginPath(); g.moveTo(0, 0); g.lineTo(s, 0); g.lineTo(s - b, b); g.lineTo(b, b); g.lineTo(b, s - b); g.lineTo(0, s); g.closePath(); g.fill();
    g.fillStyle = '#2a2018';
    g.beginPath(); g.moveTo(s, s); g.lineTo(0, s); g.lineTo(b, s - b); g.lineTo(s - b, s - b); g.lineTo(s - b, b); g.lineTo(s, 0); g.closePath(); g.fill();
    // joints de l'appareil sur le dessus
    g.strokeStyle = 'rgba(30,22,14,.55)';
    g.lineWidth = Math.max(0.6, s * 0.03);
    g.beginPath();
    g.moveTo(b, s / 2); g.lineTo(s - b, s / 2);
    g.moveTo(s * 0.55, b); g.lineTo(s * 0.55, s / 2);
    g.moveTo(s * 0.3, s / 2); g.lineTo(s * 0.3, s - b);
    g.stroke();
    g.strokeStyle = 'rgba(255,235,200,.18)';
    g.beginPath();
    g.moveTo(b, s / 2 + g.lineWidth); g.lineTo(s - b, s / 2 + g.lineWidth);
    g.stroke();
    // quelques éclats
    for (let i = 0; i < 4; i++) {
      g.fillStyle = r() < 0.5 ? 'rgba(255,235,200,.14)' : 'rgba(0,0,0,.16)';
      g.beginPath(); g.arc(b + r() * (s - 2 * b), b + r() * (s - 2 * b), Math.max(0.6, s * 0.04), 0, 6.283); g.fill();
    }
    // couronnement de laiton
    g.fillStyle = '#c9a45c';
    g.fillRect(0, 0, s, Math.max(1, s * 0.06));
    g.fillStyle = 'rgba(255,240,200,.5)';
    g.fillRect(0, 0, s, Math.max(0.5, s * 0.02));
  }
  function bricks(real) {
    return (g, s, r) => {
      g.fillStyle = real ? '#e9cfa8' : '#d9c3a3'; // mortier
      g.fillRect(0, 0, s, s);
      const h = s / 3, m = Math.max(0.8, s * 0.05);
      const tones = real ? ['#a65a3f', '#b0623f', '#9a5038', '#a85d44'] : ['#9b5a44', '#965843', '#a0614a'];
      for (let row = 0; row < 3; row++) {
        const off = row % 2 ? -s / 4 : s / 4;
        for (let k = -1; k < 3; k++) {
          const x0 = off + k * s / 2 + m / 2, y0 = row * h + m / 2, w = s / 2 - m, hh = h - m;
          g.fillStyle = tones[(r() * tones.length) | 0];
          g.fillRect(x0, y0, w, hh);
          g.fillStyle = 'rgba(255,220,180,.22)';
          g.fillRect(x0, y0, w, Math.max(0.6, hh * 0.18));
          g.fillStyle = 'rgba(40,15,5,.25)';
          g.fillRect(x0, y0 + hh * 0.8, w, hh * 0.2);
        }
      }
      if (real) { // fissure discrète : l'œil attentif repère les vrais murs fragiles
        g.strokeStyle = 'rgba(40,20,10,.6)';
        g.lineWidth = Math.max(1, s * 0.05);
        g.beginPath();
        g.moveTo(s * 0.3, s * 0.15); g.lineTo(s * 0.45, s * 0.45); g.lineTo(s * 0.38, s * 0.7);
        g.stroke();
      }
    };
  }
  function shade(vertical) {
    return (g, s) => {
      const grd = vertical ? g.createLinearGradient(0, 0, 0, s * 0.45) : g.createLinearGradient(0, 0, s * 0.45, 0);
      grd.addColorStop(0, 'rgba(40,28,14,.32)');
      grd.addColorStop(1, 'rgba(40,28,14,0)');
      g.fillStyle = grd;
      g.fillRect(0, 0, s, s);
    };
  }
  function buildSprites() {
    const key = `${ts}|${dpr}`;
    if (spr && spr.key === key) return;
    spr = {
      key,
      floor: [marble('#f3ecdf', 'rgba(150,125,90,.28)'), marble('#e9e1d0', 'rgba(140,115,80,.3)')]
        .flatMap((f, i) => [sprite(f, 11 + i), sprite(f, 97 + i), sprite(f, 433 + i)]),
      wall: sprite(stoneWall, 5),
      brick: sprite(bricks(true), 17),
      fakeBrick: sprite(bricks(false), 23),
      shTop: sprite(shade(true), 1),
      shLeft: sprite(shade(false), 1),
    };
  }

  function drawStatic() {
    const w = Math.round(ts * TW * dpr), h = Math.round(ts * TH * dpr);
    if (bg.width !== w || bg.height !== h) { bg.width = w; bg.height = h; } // pas de réallocation inutile
    bgx.setTransform(1, 0, 0, 1, 0, 0);
    buildSprites();
    const solid = (x, y) => { const t = grid[y * TW + x]; return t === WALL || t === BRICK; };
    for (let y = 0; y < TH; y++) {
      for (let x = 0; x < TW; x++) {
        const t = grid[y * TW + x];
        const px = Math.round(x * ts * dpr);
        const py = Math.round(y * ts * dpr);
        const S = Math.round((x + 1) * ts * dpr) - px;   // pas de jour entre deux tuiles
        if (t === WALL || t === BRICK) {
          bgx.drawImage(t === BRICK ? spr.brick : fake[y * TW + x] ? spr.fakeBrick : spr.wall, px, py, S, S);
        } else {
          const v = ((x * 7 + y * 13) % 3) + ((x + y) % 2) * 3;
          bgx.drawImage(spr.floor[v], px, py, S, S);
          // Ombre portée des murs voisins (lumière venant d'en haut à gauche).
          if (y > 0 && solid(x, y - 1)) bgx.drawImage(spr.shTop, px, py, S, S);
          if (x > 0 && solid(x - 1, y)) bgx.drawImage(spr.shLeft, px, py, S, S);
        }
      }
    }
    drawDoors(lastScan);
    doorsDirty = false;
  }

  /* ── Partie ── */
  function newGame() {
    ({ g: grid, fake } = generate());
    doors = placeDoors(grid);
    doorAt = new Int16Array(TW * TH).fill(-1);
    doors.forEach((d, i) => { doorAt[d.y * TW + d.x] = i; });
    bots = [];
    for (let i = 0; i < pmode().bots; i++) bots.push(makeBot(i));
    player.x = 1.5; player.y = 1.5; player.fx = 1; player.fy = 0; player.tile = TW + 1;
    seen.fill(0);
    doorsDirty = true;
    updateFog(true);
    follow(true);
    time = 0; penalty = 0; points = 0; shotsFired = 0; clicks = 0; crossings = 0;
    unique = new Set(); history = []; secrets = new Set(); cubeCount = 0; permaScan = false; speedBonus = 1;
    cooldown = 0; phase = 0; phaseT = 0; shakeT = 0; hurtT = 0; guideUntil = 0;
    for (const k of Object.keys(until)) delete until[k];
    for (const s of shots) s.on = false;
    for (const p of pops) p.t = 0;
    pN = 0;
    audio.setWeird(false);
    drawStatic();
    $('mzMode').textContent = `· ${pmode().label}`;
  }

  function makeBot(i) {
    // Les gardiens partent loin du joueur.
    let cx;
    let cy;
    do { cx = 4 + rand(CW - 4); cy = rand(CH); } while (cx + cy < 8);
    return { x: cx * 2 + 1.5, y: cy * 2 + 1.5, tx: cx * 2 + 1.5, ty: cy * 2 + 1.5, dx: 0, dy: 0, cd: 1 + i * 0.4, off: 0 };
  }

  const tileAt = (x, y) => (x < 0 || y < 0 || x >= TW || y >= TH ? WALL : grid[(y | 0) * TW + (x | 0)]);
  const isBorder = (x, y) => x <= 0 || y <= 0 || x >= TW - 1 || y >= TH - 1;

  function blocked(x, y) {
    const t = tileAt(x, y);
    if (t !== WALL && t !== BRICK) return false;
    return !(active('ghost') && !isBorder(x | 0, y | 0));
  }

  function hitsWall(x, y) {
    return blocked(x - P_R, y - P_R) || blocked(x + P_R, y - P_R) || blocked(x - P_R, y + P_R) || blocked(x + P_R, y + P_R);
  }

  function addPoints(n, x, y) {
    let v = n;
    if (n > 0) v *= (active('double') ? 2 : 1) * (active('tibiano') ? 3 : 1);
    if (active('invpoints')) v = -v;
    points += Math.round(v);
    if (x !== undefined) popup(x, y, `${v >= 0 ? '+' : ''}${Math.round(v)}`, v >= 0 ? '#ffe9a6' : '#ff8f8f');
  }

  function popup(x, y, txt, col = '#fff') {
    let p = pops[0];
    for (const q of pops) { if (q.t <= 0) { p = q; break; } if (q.t < p.t) p = q; }
    // Les messages qui naissent au même endroit s'empilent au lieu de se chevaucher.
    for (const q of pops) if (q !== p && q.t > 1.2 && Math.abs(q.x - x) < 3 && Math.abs(q.y - y) < 0.6) y = q.y - 0.6;
    p.t = 1.6; p.x = x; p.y = y; p.txt = txt; p.col = col;
  }

  function say(msg) {
    $('mzLive').textContent = msg;
  }

  function randomFloor(near) {
    for (let k = 0; k < 400; k++) {
      const cx = rand(CW);
      const cy = rand(CH);
      if (near && (CW - 1 - cx) + (CH - 1 - cy) > 6) continue;
      if (!near && cx + cy < 3) continue;
      return { x: cx * 2 + 1.5, y: cy * 2 + 1.5 };
    }
    return { x: 1.5, y: 1.5 };
  }

  function teleport(near) {
    spawn(player.x, player.y, 24, 2);
    const p = randomFloor(near);
    player.x = p.x; player.y = p.y; player.tile = (p.y | 0) * TW + (p.x | 0);
    updateFog(true);
    spawn(player.x, player.y, 24, 2);
    audio.play('teleport');
  }

  /** Applique un effet de porte. */
  function applyFx(fx, d) {
    const x = d ? d.x + 0.5 : player.x;
    const y = d ? d.y + 0.5 : player.y;
    if (fx === 'random') { applyFx(RANDOMABLE[rand(RANDOMABLE.length)], d); return; }
    const def = FX[fx];
    if (def.ms) until[fx] = time + def.ms / 1000;
    switch (fx) {
      case 'bonus': addPoints(100, x, y); break;
      case 'jackpot': addPoints(250, x, y); break;
      case 'malus': addPoints(-100, x, y); break;
      case 'teleport': teleport(false); break;
      case 'lift': teleport(true); break;
      case 'heal':
        for (const k of ['slow', 'clocklie', 'invert', 'invpoints', 'weird']) delete until[k];
        audio.setWeird(false);
        addPoints(50, x, y);
        break;
      case 'weird': audio.setWeird(true); break;
      case 'shake': shakeT = 0.6; addPoints(50, x, y); break;
      case 'radar': guideUntil = Math.max(guideUntil, time + def.ms / 1000); break;
      default:
    }
    if (fx === 'speed' || fx === 'slow') { if (fx === 'speed') delete until.slow; else delete until.speed; }
    popup(x, y - 0.8, def.label, def.good === false ? '#ff9c8a' : def.good ? '#9ff0c8' : '#d8c8ff');
    audio.play(def.good === false ? 'lose' : fx === 'weird' ? 'bonus' : def.good ? 'bonus' : 'door');
    say(def.label);
  }

  const doorFx = (d) => d.inv.fx[(phase + d.k) % d.inv.fx.length];

  function crossDoor(i) {
    const d = doors[i];
    if (time - d.last < 3) return;
    d.last = time;
    crossings++;
    const first = !unique.has(d.inv.key);
    unique.add(d.inv.key);
    if (first) { addPoints(20); doorsDirty = true; }
    history.push(d.inv);
    if (history.length > 6) history.shift();
    popup(d.x + 0.5, d.y - 0.2, `${d.inv.name} (${d.inv.year})`, '#f6e2b0');
    applyFx(doorFx(d), d);
    if (d.inv.key === 'cube') cubeCount++;
    checkSecrets();
  }

  /** Séquences secrètes (résumées dans le README pour le jury). */
  function checkSecrets() {
    const h = history;
    const n = h.length;
    const last = (k) => h.slice(-k).map((v) => v.key);
    const unlock = (id, label, fn) => {
      fn();
      if (!secrets.has(id)) { secrets.add(id); addPoints(150); }
      popup(player.x, player.y - 1.6, `★ ${label}`, '#ffd76a');
      audio.play('win');
      say(`Séquence secrète : ${label}`);
    };
    const l2 = last(2);
    const l3 = last(3);
    if (n >= 2 && l2.includes('shoes') && l2.includes('cyclo')) {
      unlock('frouard', 'Signature Frouard : vitesse + bouclier', () => { until.speed = time + 12; until.shield = time + 12; addPoints(300); });
    }
    if (n >= 2 && l2[0] === 'shoes' && l2[1] === 'skin') {
      unlock('evolution', 'Évolution : Power Shoes → Kinetic Skin (vitesse +15 % pour la partie)', () => { speedBonus = 1.15; });
    }
    if (n >= 3 && ['octo', 'skin', 'four'].every((k) => l3.includes(k))) {
      unlock('tibiano', 'Famille Tibiano : points ×3 pendant 25 s', () => { until.tibiano = time + 25; });
    }
    if (n >= 3 && h.slice(-3).every((v) => v.by === 'Kosdinor')) {
      unlock('kosdinor', 'Collection Kosdinor : +500 et la sortie vous est indiquée', () => { addPoints(500); guideUntil = time + 25; });
    }
    if (n >= 2 && l2[0] === 'futurbleu' && l2[1] === 'recif') {
      unlock('azur', 'Collectif Azur : gardiens figés 15 s', () => { until.freeze = time + 15; });
    }
    if (n >= 2 && h[n - 2].year === 2020 && h[n - 1].year === 2044) {
      unlock('boucle', 'De 2020 à 2044 : direction la sortie !', () => teleport(true));
    }
    if (n >= 4 && h[n - 4].year < h[n - 3].year && h[n - 3].year < h[n - 2].year && h[n - 2].year < h[n - 1].year) {
      unlock('chrono', 'Quatre portes dans l’ordre chronologique : +400', () => addPoints(400));
    }
    if (cubeCount === 3 && !permaScan) {
      unlock('cube', 'Le Cube revient à chaque présentation : toutes les portes révélées', () => { permaScan = true; });
    }
  }

  /* ── Tirs ── */
  function fire(dx, dy) {
    if (!playing || paused || cooldown > 0) return;
    const len = Math.hypot(dx, dy) || 1;
    const ux = dx / len;
    const uy = dy / len;
    const spread = active('triple') ? [-0.22, 0, 0.22] : [0];
    for (const a of spread) {
      const c = Math.cos(a);
      const s = Math.sin(a);
      shoot(player.x, player.y, (ux * c - uy * s) * SHOT_SPEED, (ux * s + uy * c) * SHOT_SPEED, false);
    }
    shotsFired++;
    cooldown = active('rapid') ? 0.11 : 0.32;
    audio.play('laser');
  }

  function shoot(x, y, vx, vy, bot) {
    const s = shots.find((k) => !k.on);
    if (!s) return;
    s.on = true; s.x = x; s.y = y; s.vx = vx; s.vy = vy; s.bot = bot; s.life = 2.5;
    s.bounces = !bot && active('bounce') ? 3 : 0;
  }

  function updateShots(dt) {
    for (const s of shots) {
      if (!s.on) continue;
      s.life -= dt;
      if (s.life <= 0) { s.on = false; continue; }
      const steps = 3;
      for (let k = 0; k < steps && s.on; k++) {
        const nx = s.x + s.vx * dt / steps;
        const ny = s.y + s.vy * dt / steps;
        const tx = nx | 0;
        const ty = ny | 0;
        const t = tileAt(nx, ny);
        if (t === WALL || t === BRICK) {
          if (s.bounces > 0) {
            s.bounces--;
            if ((s.x | 0) !== tx) s.vx = -s.vx;
            if ((s.y | 0) !== ty) s.vy = -s.vy;
            if ((s.x | 0) === tx && (s.y | 0) === ty) { s.vx = -s.vx; s.vy = -s.vy; }
            audio.play('wall');
            continue;
          }
          s.on = false;
          if (s.bot) { spawn(s.x, s.y, 4, 3); continue; }
          if (t === BRICK && !isBorder(tx, ty)) {
            grid[ty * TW + tx] = FLOOR;
            drawStatic();
            spawn(tx + 0.5, ty + 0.5, 26, 1);
            addPoints(10, tx + 0.5, ty + 0.5);
            audio.play('stone');
          } else {
            penalty += 2;
            spawn(s.x, s.y, 8, 0);
            popup(s.x, s.y, 'Mur porteur ! +2 s', '#ffb08a');
            audio.play('wall');
          }
          continue;
        }
        s.x = nx;
        s.y = ny;
        if (s.bot) {
          if (Math.hypot(s.x - player.x, s.y - player.y) < 0.45) { s.on = false; hurt(); }
        } else {
          for (const b of bots) {
            if (b.off > 0) continue;
            if (Math.hypot(s.x - b.x, s.y - b.y) < 0.5) {
              s.on = false;
              b.off = 10;
              spawn(b.x, b.y, 30, 3);
              addPoints(75, b.x, b.y);
              audio.play('shatter');
              break;
            }
          }
        }
      }
    }
  }

  function hurt() {
    if (contactT > 0) return;        // invulnérable 1,5 s après une touche
    contactT = 1.5;
    if (active('shield')) { audio.play('wall'); popup(player.x, player.y - 0.6, 'Bouclier !', '#9ff0c8'); return; }
    addPoints(-40, player.x, player.y);
    penalty += 3;
    hurtT = 0.5;
    audio.play('crack');
    say('Touché par un gardien : −40 points et +3 secondes.');
  }

  /* ── Gardiens ── */
  function updateBots(dt) {
    const frozen = active('freeze');
    for (const b of bots) {
      if (b.off > 0) {
        b.off -= dt;
        if (b.off <= 0) { const p = randomFloor(false); b.x = b.tx = p.x; b.y = b.ty = p.y; b.dx = b.dy = 0; }
        continue;
      }
      if (frozen) continue;
      const dx = b.tx - b.x;
      const dy = b.ty - b.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.05) {
        // Au centre d'une cellule : choisir une direction (éviter le demi-tour).
        b.x = b.tx; b.y = b.ty;
        const opts = [];
        for (const [ax, ay] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          const wt = tileAt(b.x + ax, b.y + ay);
          if (wt === WALL || wt === BRICK || tileAt(b.x + ax * 2, b.y + ay * 2) === WALL) continue;
          if (ax === -b.dx && ay === -b.dy) continue;
          opts.push(ax, ay);
        }
        if (!opts.length) { b.dx = -b.dx; b.dy = -b.dy; } else { const k = rand(opts.length / 2) * 2; b.dx = opts[k]; b.dy = opts[k + 1]; }
        if (b.dx || b.dy) { b.tx = b.x + b.dx * 2; b.ty = b.y + b.dy * 2; }
      } else {
        const v = Math.min(dist, BOT_SPEED * (mode === 'chaos' ? 1.25 : 1) * dt);
        b.x += dx / dist * v;
        b.y += dy / dist * v;
      }
      // Tir si le joueur est aligné, proche et visible.
      b.cd -= dt;
      if (b.cd <= 0) {
        const ax = player.x - b.x;
        const ay = player.y - b.y;
        const aligned = Math.abs(ax) < 0.5 || Math.abs(ay) < 0.5;
        if (aligned && Math.hypot(ax, ay) < 8 && clearLine(b.x, b.y, player.x, player.y)) {
          shoot(b.x, b.y, ax / Math.hypot(ax, ay) * BOT_SHOT_SPEED, ay / Math.hypot(ax, ay) * BOT_SHOT_SPEED, true);
          b.cd = mode === 'chaos' ? 1.1 : 1.7;
          audio.play('bounce');
        } else b.cd = 0.25;
      }
      if (Math.hypot(b.x - player.x, b.y - player.y) < 0.6) hurt();
    }
  }

  function clearLine(x0, y0, x1, y1) {
    const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 3);
    for (let i = 1; i < n; i++) {
      const t = tileAt(x0 + (x1 - x0) * i / n, y0 + (y1 - y0) * i / n);
      if (t === WALL || t === BRICK) return false;
    }
    return true;
  }

  /* ── Boucle ── */
  function update(dt) {
    time += dt;
    cooldown -= dt;
    if (shakeT > 0) shakeT -= dt;
    if (hurtT > 0) hurtT -= dt;
    if (contactT > 0) contactT -= dt;
    phaseT += dt;
    if (phaseT >= pmode().phase) {
      phaseT = 0;
      phase++;
      popup(player.x, player.y - 1.2, 'Les portes changent d’effet…', '#d8c8ff');
      audio.play('rewind');
    }
    if (!active('weird')) audio.setWeird(false);

    // Déplacement (commandes éventuellement inversées)
    let ix = (keys.r ? 1 : 0) - (keys.l ? 1 : 0);
    let iy = (keys.d ? 1 : 0) - (keys.u ? 1 : 0);
    if (active('invert')) { ix = -ix; iy = -iy; }
    if (ix || iy) {
      const len = Math.hypot(ix, iy);
      player.fx = ix / len;
      player.fy = iy / len;
      const sp = P_SPEED * speedBonus * (active('speed') ? 1.6 : 1) * (active('slow') ? 0.55 : 1) * dt;
      const nx = player.x + player.fx * sp;
      if (!hitsWall(nx, player.y)) player.x = nx;
      const ny = player.y + player.fy * sp;
      if (!hitsWall(player.x, ny)) player.y = ny;
    }
    // Fin du traverse-murailles à l'intérieur d'un mur : on prolonge un peu.
    if (until.ghost && until.ghost <= time && hitsWall(player.x, player.y)) until.ghost = time + 0.2;

    const tile = (player.y | 0) * TW + (player.x | 0);
    if (tile !== player.tile) {
      player.tile = tile;
      if (doorAt[tile] >= 0) crossDoor(doorAt[tile]);
      if (grid[tile] === EXIT) { finish(); return; }
    }

    updateShots(dt);
    updateBots(dt);
    for (let i = 0; i < pN;) {
      pL[i] -= dt;
      if (pL[i] <= 0) { const j = --pN; pX[i] = pX[j]; pY[i] = pY[j]; pVX[i] = pVX[j]; pVY[i] = pVY[j]; pL[i] = pL[j]; pC[i] = pC[j]; continue; }
      pX[i] += pVX[i] * dt; pY[i] += pVY[i] * dt; pVX[i] *= 0.92; pVY[i] *= 0.92;
      i++;
    }
    for (const p of pops) if (p.t > 0) { p.t -= dt; p.y -= 0.6 * dt; }
  }

  /** Caméra : centrée sur le joueur, sans jamais montrer de vide au-delà des bords du labyrinthe. */
  function follow(snap) {
    const axis = (size, lo, hi, p) => {
      if (size <= hi - lo) return Math.floor(lo + (hi - lo - size) / 2);
      return Math.min(lo, Math.max(hi - size, (lo + hi) / 2 - p));
    };
    const tx = axis(ts * TW, view.l, view.r, player.x * ts);
    const ty = axis(ts * TH, view.t, view.b, player.y * ts);
    if (snap) { ox = Math.round(tx); oy = Math.round(ty); return; }
    ox = Math.round(ox + (tx - ox) * 0.18);
    oy = Math.round(oy + (ty - oy) * 0.18);
  }
  function toggleView() {
    overview = !overview;
    $('mzViewBtn').textContent = overview ? 'Vue rapprochée' : 'Vue d’ensemble';
    resize();
  }

  const X = (tx) => ox + tx * ts;
  const Y = (ty) => oy + ty * ts;

  function render() {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = '#16130f';
    ctx.fillRect(0, 0, vw, vh);
    if (!grid) return;
    if (playing) follow(false);
    ctx.save();
    ctx.beginPath();
    ctx.rect(view.l - 4, view.t - 4, view.r - view.l + 8, view.b - view.t + 8);
    ctx.clip();
    if (shakeT > 0 || hurtT > 0) ctx.translate((Math.random() - 0.5) * 8, (Math.random() - 0.5) * 8);
    ctx.drawImage(bg, ox, oy, ts * TW, ts * TH);

    // Sortie : dalle dorée, drapeau et inscription, avec un halo qui respire
    const ex = X(TW - 2);
    const ey = Y(TH - 2);
    const pulse = 0.5 + 0.5 * Math.sin(time * 3);
    ctx.fillStyle = `rgba(255,215,122,${0.25 + 0.25 * pulse})`;
    ctx.beginPath();
    ctx.arc(ex + ts / 2, ey + ts / 2, ts * (0.75 + 0.15 * pulse), 0, 6.283);
    ctx.fill();
    ctx.fillStyle = '#ffd77a';
    ctx.fillRect(ex + ts * 0.08, ey + ts * 0.08, ts * 0.84, ts * 0.84);
    ctx.strokeStyle = '#3a2410';
    ctx.lineWidth = Math.max(1.5, ts * 0.08);
    ctx.strokeRect(ex + ts * 0.08, ey + ts * 0.08, ts * 0.84, ts * 0.84);
    ctx.beginPath(); // drapeau
    ctx.moveTo(ex + ts * 0.32, ey + ts * 0.82); ctx.lineTo(ex + ts * 0.32, ey + ts * 0.2);
    ctx.stroke();
    ctx.fillStyle = '#2f8f5b';
    ctx.beginPath();
    ctx.moveTo(ex + ts * 0.34, ey + ts * 0.2); ctx.lineTo(ex + ts * 0.78, ey + ts * 0.33); ctx.lineTo(ex + ts * 0.34, ey + ts * 0.48);
    ctx.fill();

    // Portes (calque pré-rendu)
    const scan = permaScan || active('scan');
    if (scan !== lastScan) { lastScan = scan; doorsDirty = true; }
    if (doorsDirty) drawStatic();

    // Tirs, gardiens, joueur, particules
    for (const s of shots) {
      if (!s.on) continue;
      ctx.fillStyle = s.bot ? '#ff5a5a' : '#7ff5ff';
      ctx.beginPath();
      ctx.arc(X(s.x), Y(s.y), Math.max(2, ts * 0.12), 0, 6.283);
      ctx.fill();
    }
    for (const b of bots) if (b.off <= 0) drawBot(b);
    drawPlayer();
    for (let i = 0; i < pN; i++) {
      ctx.globalAlpha = Math.min(1, pL[i] * 2);
      ctx.fillStyle = PART_COLORS[pC[i]];
      ctx.fillRect(X(pX[i]) - 2, Y(pY[i]) - 2, 4, 4);
    }
    ctx.globalAlpha = 1;

    // Brouillard (sauf mode Zen) : on voit autour de soi, et l'on se souvient d'où l'on est passé.
    if (pmode().fog) {
      updateFog(false);
      ctx.imageSmoothingEnabled = true;
      ctx.drawImage(fog, ox, oy, ts * TW, ts * TH);
    }
    // La sortie reste repérable à travers le brouillard
    ctx.font = `800 ${Math.max(10, Math.round(ts * 0.42))}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,.8)';
    ctx.strokeText('SORTIE', ex + ts / 2, ey - ts * 0.35);
    ctx.fillStyle = '#ffd77a';
    ctx.fillText('SORTIE', ex + ts / 2, ey - ts * 0.35);
    if (pmode().fog) {
      ctx.globalAlpha = 0.55 + 0.35 * pulse;
      ctx.strokeStyle = '#ffd77a';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(ex + ts / 2, ey + ts / 2, ts * 0.5, 0, 6.283);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Radar : gardiens visibles à travers le brouillard
    if (active('radar')) for (const b of bots) if (b.off <= 0) { ctx.strokeStyle = '#ff6b6b'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(X(b.x), Y(b.y), ts * 0.55, 0, 6.283); ctx.stroke(); }
    // Scanner : effet actuel de chaque porte
    if (scan) {
      ctx.font = `600 ${Math.max(9, Math.round(ts * 0.32))}px system-ui, sans-serif`;
      for (const d of doors) {
        const fx = FX[doorFx(d)];
        ctx.fillStyle = fx.good === false ? '#ff9c8a' : fx.good ? '#9ff0c8' : '#d8c8ff';
        ctx.fillText(fx.label.split(' :')[0], X(d.x + 0.5), Y(d.y - 0.15));
      }
    }
    // Flèche vers la sortie
    if (guideUntil > time) {
      const a = Math.atan2(TH - 1.5 - player.y, TW - 1.5 - player.x);
      const px = X(player.x) + Math.cos(a) * ts * 1.1;
      const py = Y(player.y) + Math.sin(a) * ts * 1.1;
      ctx.save();
      ctx.translate(px, py);
      ctx.rotate(a);
      ctx.fillStyle = '#ffd77a';
      ctx.beginPath();
      ctx.moveTo(ts * 0.45, 0); ctx.lineTo(-ts * 0.25, -ts * 0.28); ctx.lineTo(-ts * 0.25, ts * 0.28);
      ctx.fill();
      ctx.restore();
    }

    // Textes flottants
    ctx.font = `700 ${Math.max(11, Math.round(ts * 0.42))}px system-ui, sans-serif`;
    ctx.lineWidth = 3;
    ctx.strokeStyle = 'rgba(0,0,0,.75)';
    for (const p of pops) {
      if (p.t <= 0) continue;
      ctx.globalAlpha = Math.min(1, p.t);
      ctx.fillStyle = p.col;
      ctx.strokeText(p.txt, X(p.x), Y(p.y));
      ctx.fillText(p.txt, X(p.x), Y(p.y));
    }
    ctx.globalAlpha = 1;
    ctx.restore();
    if (hurtT > 0) { ctx.fillStyle = `rgba(255,60,60,${hurtT * 0.4})`; ctx.fillRect(-10, -10, vw + 20, vh + 20); }
  }

  /** Le visiteur vu de dessus : ombre, épaules, bras qui balancent, tête et cheveux,
   *  orienté dans la direction de tir ; petite flèche lumineuse devant lui. */
  let stride = 0;
  function drawPlayer() {
    const px = X(player.x);
    const py = Y(player.y);
    const r = ts * P_R;
    const fx = player.fx, fy = player.fy;
    const ang = Math.atan2(fy, fx);
    const moving = keys.l || keys.r || keys.u || keys.d;
    if (moving) stride += 0.25;
    const swing = moving ? Math.sin(stride) * r * 0.35 : 0;
    if (active('shield')) { ctx.strokeStyle = '#9ff0c8'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(px, py, r * 1.9, 0, 6.283); ctx.stroke(); }
    ctx.globalAlpha = active('ghost') ? 0.5 : 1;
    // ombre portée
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.ellipse(px + r * 0.25, py + r * 0.3, r * 1.35, r * 1.2, 0, 0, 6.283); ctx.fill();
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(ang);
    ctx.lineWidth = Math.max(1.2, r * 0.16);
    ctx.strokeStyle = '#1a120a';
    // bras (balancement opposé)
    ctx.fillStyle = '#f0c49c';
    ctx.beginPath(); ctx.arc(swing, -r * 1.05, r * 0.3, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.arc(-swing, r * 1.05, r * 0.3, 0, 6.283); ctx.fill(); ctx.stroke();
    // épaules (blouson bleu)
    const body = ctx.createLinearGradient(0, -r, 0, r);
    body.addColorStop(0, '#3d5a92'); body.addColorStop(0.5, '#2f4a7c'); body.addColorStop(1, '#22365c');
    ctx.fillStyle = body;
    ctx.beginPath(); ctx.ellipse(0, 0, r * 0.62, r * 1.05, 0, 0, 6.283); ctx.fill(); ctx.stroke();
    // tête et cheveux
    ctx.fillStyle = '#f0c49c';
    ctx.beginPath(); ctx.arc(r * 0.12, 0, r * 0.52, 0, 6.283); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#4a2c18';
    ctx.beginPath(); ctx.arc(r * 0.02, 0, r * 0.5, Math.PI * 0.55, Math.PI * 1.45); ctx.closePath(); ctx.fill();
    // flèche de visée
    ctx.fillStyle = '#7ff5ff';
    ctx.strokeStyle = '#0b2a40';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(r * 2.3, 0); ctx.lineTo(r * 1.5, -r * 0.5); ctx.lineTo(r * 1.5, r * 0.5);
    ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  /** Gardien : petit robot rond en métal, visière rouge tournée vers sa direction, antenne. */
  function drawBot(b) {
    const px = X(b.x);
    const py = Y(b.y);
    const r = ts * 0.34;
    const frozen = active('freeze');
    ctx.fillStyle = 'rgba(0,0,0,.28)';
    ctx.beginPath(); ctx.ellipse(px + r * 0.25, py + r * 0.3, r * 1.15, r * 1.05, 0, 0, 6.283); ctx.fill();
    const g = ctx.createRadialGradient(px - r * 0.4, py - r * 0.4, r * 0.1, px, py, r * 1.1);
    g.addColorStop(0, frozen ? '#e6f6ff' : '#f2f2f2');
    g.addColorStop(0.6, frozen ? '#8fd3ff' : '#a9adb5');
    g.addColorStop(1, frozen ? '#4a8fc0' : '#5b6068');
    ctx.fillStyle = g;
    ctx.strokeStyle = '#1a120a';
    ctx.lineWidth = Math.max(1.2, ts * 0.05);
    ctx.beginPath(); ctx.arc(px, py, r * 1.05, 0, 6.283); ctx.fill(); ctx.stroke();
    const a = b.dx || b.dy ? Math.atan2(b.dy, b.dx) : Math.PI / 2;
    ctx.save();
    ctx.translate(px, py);
    ctx.rotate(a);
    ctx.fillStyle = '#2a0808';
    ctx.beginPath(); ctx.arc(0, 0, r * 0.78, -0.75, 0.75); ctx.arc(0, 0, r * 0.36, 0.75, -0.75, true); ctx.closePath(); ctx.fill();
    ctx.fillStyle = frozen ? '#bfe9ff' : '#ff4b3a';
    ctx.beginPath(); ctx.arc(r * 0.58, 0, r * 0.16, 0, 6.283); ctx.fill();
    ctx.restore();
    ctx.fillStyle = '#c9a45c';
    ctx.beginPath(); ctx.arc(px - r * 0.2, py - r * 0.2, r * 0.18, 0, 6.283); ctx.fill(); ctx.stroke();
  }

  function frame(now) {
    raf = 0;
    if (!playing || paused) return;
    const dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    update(dt);
    if (!playing) return;
    render();
    updateHud();
    raf = requestAnimationFrame(frame);
  }

  function updateHud() {
    const total = time + penalty;
    const t = active('clocklie') ? `${10 + rand(14)}:${String(rand(60)).padStart(2, '0')}:00` : fmtTime(total);
    if (shown.time !== t) ui.time.textContent = shown.time = t;
    if (shown.score !== points) ui.score.textContent = String(shown.score = points);
    const dd = `${unique.size} / ${doors.length}`;
    if (shown.doors !== dd) ui.doors.textContent = shown.doors = dd;
    if (shown.shots !== shotsFired) ui.shots.textContent = String(shown.shots = shotsFired);
    if (shown.clicks !== clicks) ui.clicks.textContent = String(shown.clicks = clicks);
    let fx = '';
    for (const k in until) if (until[k] > time && FX[k]) fx += `${fx ? ' · ' : ''}${FX[k].label} ${Math.ceil(until[k] - time)} s`;
    if (until.tibiano > time) fx += `${fx ? ' · ' : ''}Famille Tibiano ×3 ${Math.ceil(until.tibiano - time)} s`;
    if (shown.fx !== fx) ui.fx.textContent = shown.fx = fx;
  }

  /* ── Écrans ── */
  function showScreen(html) {
    screen.innerHTML = html;
    screen.hidden = false;
    const f = screen.querySelector('[autofocus], input, button');
    if (f) f.focus();
  }
  function hideScreen() { screen.hidden = true; screen.innerHTML = ''; }

  function startScreen() {
    playing = false;
    showScreen(`
      <div class="mz-card">
        <p class="mz-kicker">Défi 2 · vous êtes entré dans le tableau${portalTitle ? ` « ${esc(portalTitle)} »` : ''}</p>
        <h2>Le Labyrinthe des Inventions</h2>
        <p>Vingt-cinq portes, une par invention primée de 2020 à 2044. Chacune peut tout changer : points, vitesse, commandes, tirs, téléportation… et leurs effets <strong>changent avec le temps</strong>. Trouvez la sortie <span class="mz-exit">⇲</span> le plus vite possible.</p>
        <label class="mz-field">Votre pseudo <input id="mzName" maxlength="16" autocomplete="nickname" value="${esc(pseudo)}" placeholder="Visiteur 2046"></label>
        <fieldset class="mz-modes"><legend>Mode</legend>
          ${Object.entries(MODES).map(([k, m]) => `<label><input type="radio" name="mzMode" value="${k}" ${k === mode ? 'checked' : ''}> ${m.label}</label>`).join('')}
        </fieldset>
        <div class="mz-btns">
          <button type="button" class="btn btn--gold" data-act="play">Jouer ▶</button>
          <button type="button" class="btn" data-act="help">Aide</button>
          <button type="button" class="btn" data-act="board">Classements</button>
          <button type="button" class="btn" data-act="quit">Retour au musée</button>
        </div>
      </div>`);
  }

  function helpScreen(back) {
    showScreen(`
      <div class="mz-card mz-card--wide">
        <h2>Comment jouer</h2>
        <ul class="mz-help">
          <li><b>Se déplacer :</b> flèches ou Z Q S D (W A S D). <b>Tirer :</b> Espace (dans la direction du regard) ou clic (vers la souris). <b>Pause :</b> P. <b>Vue d’ensemble / rapprochée :</b> V. <b>Quitter :</b> Échap.</li>
          <li><b>Portes :</b> chacune porte le symbole d'une invention. La franchir déclenche son effet actuel. Les effets <b>tournent</b> régulièrement (20 s en Classique, 8 s en Chaos). Les portes grises <b>?</b> ne révèlent rien.</li>
          <li><b>Murs :</b> les murs de <b>briques</b> cèdent sous les tirs (+10, raccourci !). Les <b>murs porteurs</b> résistent et coûtent <b>+2 s</b>. Certains murs porteurs sont déguisés en briques : regardez bien les fissures.</li>
          <li><b>Gardiens</b> (triangles rouges) : ils tirent quand vous êtes alignés. Touché : −40 points et +3 s. Un tir les désactive 10 s (+75).</li>
          <li><b>Score final :</b> points + bonus de temps + 20 par porte différente franchie. Classements par score, temps, portes et clics.</li>
          <li><b>Secrets :</b> certaines <b>suites de portes</b> déclenchent des effets spéciaux. Indice : les inventeurs se reconnaissent entre eux… et l'histoire aime l'ordre chronologique.</li>
          <li><b>Modes :</b> Classique (3 gardiens, brouillard), Chaos (5 gardiens, effets qui tournent vite), Zen (sans gardiens ni brouillard).</li>
        </ul>
        <div class="mz-btns"><button type="button" class="btn btn--gold" data-act="${back}">Compris</button></div>
      </div>`);
  }

  let boardSort = 'score';
  function boardScreen(back) {
    const list = loadScores().filter((s) => s.mode === mode);
    const sorters = {
      score: { label: 'Score', fn: (a, b) => b.score - a.score },
      time: { label: 'Temps', fn: (a, b) => a.time - b.time },
      doors: { label: 'Portes', fn: (a, b) => b.doors - a.doors || a.time - b.time },
      clicks: { label: 'Moins de clics', fn: (a, b) => a.clicks - b.clicks || a.time - b.time },
    };
    const rows = list.slice().sort(sorters[boardSort].fn).slice(0, 10);
    showScreen(`
      <div class="mz-card mz-card--wide">
        <h2>Classements · ${MODES[mode].label}</h2>
        <div class="mz-tabs" role="group" aria-label="Critère de classement">
          ${Object.entries(sorters).map(([k, s]) => `<button type="button" class="btn btn--sm ${k === boardSort ? 'btn--gold' : ''}" data-sort="${k}" aria-pressed="${k === boardSort}">${s.label}</button>`).join('')}
        </div>
        ${rows.length ? `<table class="mz-table"><thead><tr><th>#</th><th>Pseudo</th><th>Score</th><th>Temps</th><th>Portes</th><th>Tirs</th><th>Clics</th><th>Secrets</th></tr></thead><tbody>
          ${rows.map((r, i) => `<tr><td>${i + 1}</td><td>${esc(r.name)}</td><td>${r.score}</td><td>${fmtTime(r.time)}</td><td>${r.doors}</td><td>${r.shots}</td><td>${r.clicks}</td><td>${r.secrets}</td></tr>`).join('')}
        </tbody></table>` : '<p>Aucune partie terminée dans ce mode pour l\'instant. À vous d\'ouvrir le bal !</p>'}
        <p class="mz-note">Classements enregistrés sur cet appareil (navigateur).</p>
        <div class="mz-btns"><button type="button" class="btn btn--gold" data-act="${back}">Retour</button></div>
      </div>`);
  }

  function readStartForm() {
    const n = screen.querySelector('#mzName');
    if (n) { pseudo = n.value.trim().slice(0, 16) || 'Visiteur 2046'; try { localStorage.setItem(NAME_KEY, pseudo); } catch { /* privé */ } }
    const m = screen.querySelector('input[name="mzMode"]:checked');
    if (m) mode = m.value;
  }

  function play() {
    readStartForm();
    newGame();
    hideScreen();
    playing = true;
    paused = false;
    audio.setMusicMode('game');
    audio.play('start');
    say(`Partie lancée en mode ${pmode().label}. Trouvez la sortie en bas à droite.`);
    canvas.focus();
    lastT = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function togglePause(force) {
    if (!playing) return;
    paused = force ?? !paused;
    if (paused) {
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      showScreen(`<div class="mz-card"><h2>Pause</h2><div class="mz-btns">
        <button type="button" class="btn btn--gold" data-act="resume">Reprendre</button>
        <button type="button" class="btn" data-act="helpPause">Aide</button>
        <button type="button" class="btn" data-act="restart">Recommencer</button>
        <button type="button" class="btn" data-act="quit">Retour au musée</button></div></div>`);
    } else {
      hideScreen();
      lastT = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  function finish() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    audio.setWeird(false);
    const total = time + penalty;
    const timeBonus = Math.max(0, Math.round((420 - total) * 5));
    const doorBonus = unique.size * 20;
    const score = points + timeBonus + doorBonus;
    const rec = { name: pseudo || 'Visiteur 2046', mode, score, time: Math.round(total), doors: unique.size, crossings, shots: shotsFired, clicks, secrets: secrets.size, date: Date.now() };
    const all = loadScores();
    all.push(rec);
    saveScores(all);
    const sameMode = all.filter((s) => s.mode === mode);
    const rank = sameMode.filter((s) => s.score > score).length + 1;
    audio.play('win');
    render();
    showScreen(`
      <div class="mz-card">
        <p class="mz-kicker">Sortie trouvée !</p>
        <h2>${score} points</h2>
        <ul class="mz-result">
          <li>Points en jeu : <b>${points}</b></li>
          <li>Temps : <b>${fmtTime(total)}</b> (dont ${Math.round(penalty)} s de pénalités) → bonus <b>${timeBonus}</b></li>
          <li>Portes différentes : <b>${unique.size} / ${doors.length}</b> (${crossings} passages) → bonus <b>${doorBonus}</b></li>
          <li>Tirs : <b>${shotsFired}</b> · Clics : <b>${clicks}</b> · Séquences secrètes : <b>${secrets.size}</b></li>
        </ul>
        <p>Classement ${MODES[mode].label} : <b>${rank}${rank === 1 ? 'er' : 'e'}</b> sur ${sameMode.length}.</p>
        <div class="mz-btns">
          <button type="button" class="btn btn--gold" data-act="restart">Rejouer</button>
          <button type="button" class="btn" data-act="boardEnd">Classements</button>
          <button type="button" class="btn" data-act="quit">Retour au musée</button>
        </div>
      </div>`);
    say(`Sortie trouvée ! ${score} points, ${rank}e au classement.`);
  }

  /* ── Entrées ── */
  function setKey(k, v) {
    switch (k) {
      case 'ArrowLeft': case 'q': case 'a': keys.l = v; return true;
      case 'ArrowRight': case 'd': keys.r = v; return true;
      case 'ArrowUp': case 'z': case 'w': keys.u = v; return true;
      case 'ArrowDown': case 's': keys.d = v; return true;
      default: return false;
    }
  }
  on(window, 'keydown', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (e.target && e.target.tagName === 'INPUT') { if (k === 'Enter') play(); return; }
    e.stopImmediatePropagation();
    if (k === 'Escape') { e.preventDefault(); if (playing && !paused) togglePause(true); else close(); return; }
    if (!playing) return;
    if (k === 'p') { e.preventDefault(); togglePause(); return; }
    if (k === 'v') { e.preventDefault(); toggleView(); return; }
    if (paused) return;
    if (setKey(k, true)) { e.preventDefault(); return; }
    if (k === ' ' || k === 'Enter') { e.preventDefault(); if (!e.repeat || active('rapid')) fire(player.fx, player.fy); }
  }, { capture: true });
  on(window, 'keyup', (e) => {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    setKey(k, false);
  }, { capture: true });
  on(window, 'blur', () => { keys.l = keys.r = keys.u = keys.d = false; });
  on(canvas, 'pointerdown', (e) => {
    if (!playing || paused) return;
    clicks++;
    const tx = (e.clientX - ox) / ts;
    const ty = (e.clientY - oy) / ts;
    const dx = tx - player.x;
    const dy = ty - player.y;
    if (Math.hypot(dx, dy) > 0.2) { player.fx = dx / Math.hypot(dx, dy); player.fy = dy / Math.hypot(dx, dy); }
    fire(dx, dy);
  });
  on(root, 'click', (e) => {
    const b = e.target.closest('[data-act], [data-sort]');
    if (!b) return;
    if (b.dataset.sort) { boardSort = b.dataset.sort; boardScreen(screen.querySelector('[data-act]').dataset.act); return; }
    const act = b.dataset.act;
    if (act === 'play') play();
    else if (act === 'help') { readStartForm(); helpScreen('back'); }
    else if (act === 'helpPause') helpScreen('pauseBack');
    else if (act === 'pauseBack') togglePause(true);
    else if (act === 'board') { readStartForm(); boardScreen('back'); }
    else if (act === 'boardEnd') boardScreen('endBack');
    else if (act === 'endBack' || act === 'back') startScreen();
    else if (act === 'resume') togglePause(false);
    else if (act === 'restart') play();
    else if (act === 'quit') close();
  });
  on($('mzHelpBtn'), 'click', () => { if (playing) { togglePause(true); helpScreen('pauseBack'); } else helpScreen('back'); });
  on($('mzPauseBtn'), 'click', () => togglePause());
  on($('mzViewBtn'), 'click', (e) => { toggleView(); e.currentTarget.blur(); });
  on($('mzQuitBtn'), 'click', () => close());
  on(window, 'resize', resize);
  on(document, 'visibilitychange', () => { if (document.hidden && playing && !paused) togglePause(true); });

  function close() {
    playing = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    ac.abort();
    audio.setWeird(false);
    canvas.width = canvas.height = bg.width = bg.height = fog.width = fog.height = 0; // libère les tampons
    for (const s of shots) s.on = false;
    pN = 0;
    spr = null;
    root.remove();
    document.body.classList.remove('is-maze');
    onExit();
  }

  resize();
  startScreen();
  return { close };
}
