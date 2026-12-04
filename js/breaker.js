/**
 * breaker.js — Mode Démolition : un casse-briques joué sur les murs du musée 3D.
 * ---------------------------------------------------------------------------
 * - La caméra recule et cadre une travée de mur, de face. Les vrais éléments du DOM
 *   de cette travée deviennent les briques : pierres de la maçonnerie, panneaux du
 *   lambris, lettres de la frise, lampes, tableaux (3 coups) et cartels.
 * - Les objets accrochés PROTÈGENT les pierres derrière eux : il faut d'abord
 *   décrocher un tableau pour pouvoir percer le mur à cet endroit.
 * - Chaque pierre cassée ouvre un vrai trou dans le mur : on y voit la ville de 2046,
 *   et les gravats s'entassent au sol. Ces dégâts RESTENT pendant la visite.
 * - Les rectangles projetés sont lus une seule fois, quand la caméra s'immobilise.
 *
 * Mémoire : pools pré-alloués (balles, traînées, capsules, textes, particules en
 * Float32Array), aucune allocation dans la boucle, rAF arrêté hors jeu, en pause ou
 * onglet caché, écouteurs retirés d'un seul abort(), canvas ramené à 0×0 en sortie.
 */

import { ANECDOTES } from './data.js';
import { audio } from './audio.js';

const MAX_PARTICLES = 600;
const MAX_BALLS = 6;
const MAX_CAPS = 5;
const MAX_POPS = 12;
const TRAIL = 8;
const BALL_R = 7;
const PADDLE_H = 22;          // = .rope { height }
const PADDLE_BOTTOM = 26;     // = .rope { bottom }
const KEY_SPEED = 950;        // px/s
const WIDE_MS = 12000;
const PIERCE_MS = 6000;
const SLOW_MS = 8000;
const CAPS_SPEED = 160;       // px/s
const CAPS_W = 44;
const CAPS_H = 22;
const TOAST_MS = 4400;
const MIN_VY = 0.38;          // part minimale de vitesse verticale (évite les balles « horizontales »)

const PW_MULTI = 0;
const PW_WIDE = 1;
const PW_PIERCE = 2;
const PW_SLOW = 3;
const POWER_NAMES = ['Multi-billes', 'Cordon élargi', 'Balle perforante', 'Ralenti'];
const POWER_GLYPHS = ['×3', '↔', '⚡', '◷'];
const POWER_COLORS = ['#7fe0c4', '#f2c46b', '#ff8fb1', '#9fc3ff'];
const POWER_WEIGHTS = [0.33, 0.29, 0.22, 0.16];

// Couleurs des éclats selon data-c : cadre, lampe, cartel, lambris, lettre, pierre.
const PALETTE = ['#c9a45c', '#fff1b8', '#f6f1e7', '#a8977b', '#e2bd6b', '#d8cfbf'];
const PALETTE_HC = ['#ffff00', '#ffffff', '#ffffff', '#00ffff', '#ffff00', '#ffffff'];
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

/* ── Pool de particules (Structure of Arrays) : zéro allocation par particule ── */
const pX = new Float32Array(MAX_PARTICLES);
const pY = new Float32Array(MAX_PARTICLES);
const pVX = new Float32Array(MAX_PARTICLES);
const pVY = new Float32Array(MAX_PARTICLES);
const pLife = new Float32Array(MAX_PARTICLES);
const pTtl = new Float32Array(MAX_PARTICLES);
const pSize = new Float32Array(MAX_PARTICLES);
const pCol = new Uint8Array(MAX_PARTICLES);
let pCount = 0;

function spawn(x, y, vx, vy, ttl, size, col) {
  if (pCount >= MAX_PARTICLES) return;
  const i = pCount++;
  pX[i] = x; pY[i] = y; pVX[i] = vx; pVY[i] = vy; pLife[i] = ttl; pTtl[i] = ttl; pSize[i] = size; pCol[i] = col;
}

function updateParticles(dt, floorY) {
  for (let i = 0; i < pCount;) {
    pLife[i] -= dt;
    if (pLife[i] <= 0) {
      const j = --pCount; // suppression O(1) : la dernière particule prend la place
      pX[i] = pX[j]; pY[i] = pY[j]; pVX[i] = pVX[j]; pVY[i] = pVY[j];
      pLife[i] = pLife[j]; pTtl[i] = pTtl[j]; pSize[i] = pSize[j]; pCol[i] = pCol[j];
      continue;
    }
    pVY[i] += 1100 * dt;
    pX[i] += pVX[i] * dt;
    pY[i] += pVY[i] * dt;
    if (pY[i] > floorY && pVY[i] > 0) { pY[i] = floorY; pVY[i] *= -0.3; pVX[i] *= 0.6; } // les gravats rebondissent au sol
    i++;
  }
}

const balls = Array.from({ length: MAX_BALLS }, () => ({
  x: 0, y: 0, vx: 0, vy: 0, on: false, stuck: false, trail: new Float32Array(TRAIL * 2), head: 0, filled: 0,
}));
const caps = Array.from({ length: MAX_CAPS }, () => ({ x: 0, y: 0, type: 0, on: false }));
const pops = Array.from({ length: MAX_POPS }, () => ({ x: 0, y: 0, t: 0, txt: '' }));

function makeBallSprite() {
  const c = document.createElement('canvas');
  const s = BALL_R * 6;
  c.width = c.height = s;
  const g = c.getContext('2d');
  const grad = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.22, 'rgba(255,236,170,1)');
  grad.addColorStop(0.36, 'rgba(255,190,90,.8)');
  grad.addColorStop(1, 'rgba(255,150,60,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, s, s);
  return c;
}

function pickPower() {
  let r = Math.random();
  for (let i = 0; i < POWER_WEIGHTS.length; i++) { r -= POWER_WEIGHTS[i]; if (r <= 0) return i; }
  return 0;
}

export function createBreaker({ bays, secretOf, frameBay, exitBay, onBayDamage, onBreach, onBrick, onRestore, announce, onDamage }) {
  const $ = (id) => document.getElementById(id);
  const canvas = $('playfield');
  const ctx = canvas.getContext('2d');
  const rope = $('rope');
  const ropePath = rope.querySelector('.rope-svg path');
  const hud = $('hud');
  const help = $('hudHelp');
  const msg = $('gameMsg');
  const toast = $('toast');
  const viewport = $('viewport');
  const sprite = makeBallSprite();
  const hudEls = {
    score: $('hudScore'), combo: $('hudCombo'), left: $('hudLeft'),
    power: $('hudPower'), wall: $('hudWall'), best: $('hudBest'),
  };

  let playing = false;
  let ready = false;          // briques mesurées, caméra immobile
  let paused = false;
  let over = false;
  let raf = 0;
  let lastT = 0;
  let ac = null;
  let bayIdx = 0;
  let bricks = [];
  let left = 0;
  let totalInBay = 1;
  let brokenAtStart = 0;
  let score = 0;
  let best = readBest();
  let combo = 0;
  let destroyedTotal = 0;
  let destroyedBay = 0;
  let vw = 0;
  let vh = 0;
  let dpr = 1;
  let bx0 = 0;
  let bx1 = 0;
  let topLimit = 70;
  let floorY = 0;
  let baseSpeed = 450;
  let padX = 0;
  let padPrev = 0;
  let padVel = 0;
  let padW = 150;
  let padTarget = 0;
  let pointerDrive = false;     // souris / doigt : la raquette suit directement, sans retard
  // Le cordon est tendu ; il se creuse là où la balle le frappe, puis vibre et se retend.
  const dip = { x: 50, y: 0, v: 0, drawn: '' };
  let keyL = false;
  let keyR = false;
  let wideUntil = 0;
  let pierceUntil = 0;
  let slowUntil = 0;
  let toastTimer = 0;
  let introT = 0;
  let shakeFlip = false;
  let msgKind = '';
  const shown = { score: -1, combo: -1, left: -1, power: '', wall: '', best: -1 };

  function readBest() { try { return Number(localStorage.getItem('musee.best')) || 0; } catch { return 0; } }
  function saveBest() { if (score > best) { best = score; try { localStorage.setItem('musee.best', String(best)); } catch { /* privé */ } } }

  /* ── Mesure des briques et des protections ── */
  function measure() {
    const bay = bays[bayIdx].el;
    const all = bay.querySelectorAll('[data-brick]');
    totalInBay = all.length || 1;
    bricks = [];
    for (const el of all) {
      if (el.classList.contains('is-broken')) continue;
      const r = el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2) continue;
      // Hors de l'écran (mur plus large que l'écran d'un téléphone) : pas en jeu cette fois-ci.
      if (r.right < 6 || r.left > vw - 6) continue;
      const max = Number(el.dataset.hp || 1);
      const c = Number(el.dataset.c || 0);
      bricks.push({
        el, x: r.left, y: r.top, w: r.width, h: r.height,
        hp: el.dataset.left ? Number(el.dataset.left) : max, max, c,
        wall: c === 3 || c === 5, item: el.dataset.item || '', cover: 0, covers: [],
      });
    }
    // Un objet encore accroché protège les pierres qu'il recouvre.
    for (let i = 0; i < bricks.length; i++) {
      const o = bricks[i];
      if (o.wall) continue;
      for (let j = 0; j < bricks.length; j++) {
        const s = bricks[j];
        if (!s.wall) continue;
        if (o.x + 3 < s.x + s.w && o.x + o.w - 3 > s.x && o.y + 3 < s.y + s.h && o.y + o.h - 3 > s.y) { s.cover++; o.covers.push(j); }
      }
    }
    left = bricks.length;
    brokenAtStart = totalInBay - left;
    destroyedBay = 0;
    const box = bay.getBoundingClientRect();
    bx0 = Math.max(0, box.left);
    bx1 = Math.min(vw, box.right);
    topLimit = Math.max(box.top, hud.getBoundingClientRect().bottom + 2);
    floorY = vh - PADDLE_BOTTOM - 2;
    setPadWidth();
    padX = padTarget = Math.max(bx0, Math.min(bx1 - padW, padX));
    ready = true;
    if (left === 0) wallCleared();
  }

  function resizeCanvas() {
    vw = window.innerWidth;
    vh = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    canvas.width = Math.round(vw * dpr);
    canvas.height = Math.round(vh * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    baseSpeed = Math.max(380, Math.min(650, vh * 0.66));   // ~15 % plus lente qu'avant : plus jouable
    // La hauteur de la palette suit le CSS (zone de sécurité des téléphones, aide sur 2 lignes).
    const b = rope.hidden ? NaN : parseFloat(getComputedStyle(rope).bottom);
    if (b >= 0) ropeBottom = b;
    setPadWidth();
  }

  function setPadWidth() {
    const base = Math.max(110, Math.min(190, (bx1 - bx0 || vw) * 0.15));
    padW = performance.now() < wideUntil ? base * 1.6 : base;
    rope.style.width = `${padW}px`;
  }

  let ropeBottom = PADDLE_BOTTOM;
  const padY = () => vh - ropeBottom - PADDLE_H;

  function resetBalls() {
    for (const b of balls) b.on = false;
    for (const c of caps) c.on = false;
    const b = balls[0];
    b.on = true; b.stuck = true; b.filled = 0;
    b.x = padX + padW / 2; b.y = padY() - BALL_R - 1;
    b.vx = 0; b.vy = 0;
    combo = 0;
  }

  function curSpeed() {
    const ramp = 1 + Math.min(0.25, destroyedBay * 0.005);
    return baseSpeed * ramp * (performance.now() < slowUntil ? 0.68 : 1);
  }

  function launch() {
    if (!ready || paused || over) return;
    for (const b of balls) {
      if (b.on && b.stuck) {
        b.stuck = false;
        // L'élan du cordon oriente le tir.
        const a = Math.max(-0.6, Math.min(0.6, padVel * 0.0007 + (Math.random() - 0.5) * 0.2));
        const v = curSpeed();
        b.vx = Math.sin(a) * v;
        b.vy = -Math.cos(a) * v;
        audio.play('start');
      }
    }
  }

  /* ── Briques ── */
  const mult = () => 1 + Math.min(combo, 30) * 0.1;

  function hitAnim(el) {
    const a = el.classList.contains('hit-a');
    el.classList.toggle('hit-a', !a);
    el.classList.toggle('hit-b', a);
  }

  function shake() {
    if (reducedMotion.matches) return;
    shakeFlip = !shakeFlip;
    viewport.classList.toggle('shake-a', shakeFlip);
    viewport.classList.toggle('shake-b', !shakeFlip);
  }

  function popup(x, y, txt) {
    let p = pops[0];
    for (const q of pops) { if (q.t <= 0) { p = q; break; } if (q.t < p.t) p = q; }
    p.x = x; p.y = y; p.t = 0.9; p.txt = txt;
  }

  function damage(br) {
    br.hp -= 1;
    combo++;
    const pts = Math.round(10 * mult());
    score += pts;
    if (br.hp <= 0) { destroy(br); return; }
    br.el.dataset.left = String(br.hp);
    br.el.classList.add(br.hp <= br.max / 2 ? 'crack-2' : 'crack-1');
    hitAnim(br.el);
    for (let k = 0; k < 6; k++) spawn(br.x + Math.random() * br.w, br.y + br.h * Math.random(), (Math.random() - 0.5) * 200, -Math.random() * 160, 0.4, 2 + Math.random() * 2, br.c);
    audio.play('crack');
  }

  function destroy(br) {
    br.hp = 0;
    br.el.classList.add('is-broken');
    br.el.classList.remove('hit-a', 'hit-b');
    br.el.removeAttribute('data-left');
    for (const j of br.covers) bricks[j].cover--;
    onBrick(bayIdx, br.el);
    left--;
    destroyedTotal++;
    destroyedBay++;
    const pts = Math.round((br.wall ? 25 : 40 * br.max) * mult());
    score += pts;
    const cx = br.x + br.w / 2;
    const cy = br.y + br.h / 2;
    popup(cx, cy, `+${pts}`);
    audio.play(br.wall ? 'stone' : 'shatter');
    if (!br.wall) shake();
    const n = reducedMotion.matches ? 6 : Math.min(36, 8 + Math.round(br.w * br.h / 700));
    for (let k = 0; k < n; k++) {
      spawn(br.x + Math.random() * br.w, br.y + Math.random() * br.h,
        (Math.random() - 0.5) * 460, -Math.random() * 340 - 40,
        0.7 + Math.random() * 0.7, 2 + Math.random() * (br.wall ? 6 : 4), br.c);
    }
    const chance = br.c === 1 ? 0.5 : br.wall ? 0.05 : 0.12;
    if (Math.random() < chance) dropCapsule(cx, cy);
    if (br.item) {
      const secret = secretOf(br.item);
      showToast(secret ? 'Archive secrète de 2046' : 'Anecdote de 2046', secret || ANECDOTES[Math.floor(Math.random() * ANECDOTES.length)]);
    } else if (Math.random() < 0.03) {
      showToast('Anecdote de 2046', ANECDOTES[Math.floor(Math.random() * ANECDOTES.length)]);
    }
    onBayDamage(bayIdx, (brokenAtStart + destroyedBay) / totalInBay, br.wall);
    onDamage(destroyedTotal);
    if (left <= 0) wallCleared();
  }

  function keepVertical(b, v) {
    // Empêche les trajectoires presque horizontales qui feraient durer la partie.
    if (Math.abs(b.vy) < v * MIN_VY) {
      b.vy = (b.vy < 0 ? -1 : 1) * v * MIN_VY;
      b.vx = Math.sign(b.vx || 1) * Math.sqrt(Math.max(0, v * v - b.vy * b.vy));
    }
  }

  function collideBricks(b) {
    const pierce = performance.now() < pierceUntil;
    for (let i = 0; i < bricks.length; i++) {
      const br = bricks[i];
      if (br.hp <= 0 || br.cover > 0) continue;
      const cx = b.x < br.x ? br.x : b.x > br.x + br.w ? br.x + br.w : b.x;
      const cy = b.y < br.y ? br.y : b.y > br.y + br.h ? br.y + br.h : b.y;
      const dx = b.x - cx;
      const dy = b.y - cy;
      if (dx * dx + dy * dy > BALL_R * BALL_R) continue;
      if (pierce) { destroy(br); continue; }
      if (dx === 0 && dy === 0) {
        b.vy = -b.vy;
      } else if (Math.abs(dx) > Math.abs(dy)) {
        b.vx = Math.sign(dx) * Math.abs(b.vx);
        b.x = cx + Math.sign(dx) * (BALL_R + 0.5);
      } else {
        b.vy = Math.sign(dy) * Math.abs(b.vy);
        b.y = cy + Math.sign(dy) * (BALL_R + 0.5);
      }
      damage(br);
      return; // une brique par sous-pas
    }
  }

  /* ── Bonus ── */
  function dropCapsule(x, y) {
    const c = caps.find((k) => !k.on);
    if (!c) return;
    c.on = true; c.x = x - CAPS_W / 2; c.y = y; c.type = pickPower();
  }

  function applyPower(type) {
    const now = performance.now();
    if (type === PW_MULTI) {
      const src = balls.find((b) => b.on && !b.stuck) || balls.find((b) => b.on) || balls[0];
      const v = curSpeed();
      let added = 0;
      for (const b of balls) {
        if (b.on || added >= 2) continue;
        const a = added ? -0.55 : 0.55;
        b.on = true; b.stuck = false; b.filled = 0; b.x = src.x; b.y = src.y;
        b.vx = Math.sin(a) * v; b.vy = -Math.cos(a) * v;
        added++;
      }
    } else if (type === PW_WIDE) { wideUntil = now + WIDE_MS; setPadWidth(); }
    else if (type === PW_PIERCE) pierceUntil = now + PIERCE_MS;
    else if (type === PW_SLOW) slowUntil = now + SLOW_MS;
    audio.play('bonus');
    popup(padX + padW / 2, padY() - 24, POWER_NAMES[type]);
    announce(`Bonus : ${POWER_NAMES[type]}.`);
  }

  /* ── Boucle ── */
  function update(dt) {
    const now = performance.now();
    if (wideUntil && now > wideUntil) { wideUntil = 0; setPadWidth(); }
    if (introT > 0) introT -= dt;

    if (keyL) padTarget -= KEY_SPEED * dt;
    if (keyR) padTarget += KEY_SPEED * dt;
    padTarget = Math.max(bx0, Math.min(bx1 - padW, padTarget));
    padPrev = padX;
    padX = pointerDrive ? padTarget : padX + (padTarget - padX) * Math.min(1, dt * 30);
    padVel = (padX - padPrev) / dt;
    rope.style.transform = `translate3d(${padX.toFixed(1)}px,0,0)`;
    dip.v += (-420 * dip.y - 16 * dip.v) * dt;
    dip.y += dip.v * dt;
    if (Math.abs(dip.y) < 0.05 && Math.abs(dip.v) < 0.5) { dip.y = 0; dip.v = 0; }
    const d = `M0 4Q${dip.x.toFixed(0)} ${(6 + 2 * dip.y).toFixed(1)} 100 4`;
    if (d !== dip.drawn) { dip.drawn = d; ropePath.setAttribute('d', d); }

    const py = padY();
    const v = curSpeed();
    let alive = 0;
    for (const b of balls) {
      if (!b.on) continue;
      alive++;
      if (b.stuck) { b.x = padX + padW / 2; b.y = py - BALL_R - 1; continue; }
      const cur = Math.hypot(b.vx, b.vy) || 1;
      b.vx = b.vx / cur * v;
      b.vy = b.vy / cur * v;
      const steps = Math.max(1, Math.ceil(v * dt / (BALL_R * 0.7)));
      const sdt = dt / steps;
      for (let s = 0; s < steps && b.on; s++) {
        b.x += b.vx * sdt;
        b.y += b.vy * sdt;
        if (b.x < bx0 + BALL_R) { b.x = bx0 + BALL_R; b.vx = Math.abs(b.vx); audio.play('wall'); }
        else if (b.x > bx1 - BALL_R) { b.x = bx1 - BALL_R; b.vx = -Math.abs(b.vx); audio.play('wall'); }
        if (b.y < topLimit + BALL_R) { b.y = topLimit + BALL_R; b.vy = Math.abs(b.vy); audio.play('wall'); }
        // Le cordon de sécurité : l'angle dépend du point d'impact et de l'élan.
        if (b.vy > 0 && b.y + BALL_R >= py && b.y - BALL_R <= py + PADDLE_H && b.x >= padX - BALL_R && b.x <= padX + padW + BALL_R) {
          const rel = Math.max(-1, Math.min(1, (b.x - (padX + padW / 2)) / (padW / 2)));
          const ang = Math.max(-1.1, Math.min(1.1, rel * 1.0 + padVel * 0.00025));
          b.vx = Math.sin(ang) * v;
          b.vy = -Math.cos(ang) * v;
          b.y = py - BALL_R - 0.5;
          dip.x = 50 + rel * 46;
          dip.v = 75;
          combo = 0;
          audio.play('bounce');
        }
        if (b.y > vh + BALL_R * 2) { b.on = false; alive--; break; }
        collideBricks(b);
        keepVertical(b, v);
        if (!playing || over) return;
      }
      // traînée (tampon circulaire pré-alloué)
      b.trail[b.head * 2] = b.x;
      b.trail[b.head * 2 + 1] = b.y;
      b.head = (b.head + 1) % TRAIL;
      if (b.filled < TRAIL) b.filled++;
    }

    for (const c of caps) {
      if (!c.on) continue;
      c.y += CAPS_SPEED * dt;
      if (c.y + CAPS_H >= py && c.y <= py + PADDLE_H && c.x + CAPS_W >= padX && c.x <= padX + padW) { c.on = false; applyPower(c.type); }
      else if (c.y > vh) c.on = false;
    }
    for (const p of pops) if (p.t > 0) { p.t -= dt; p.y -= 40 * dt; }
    updateParticles(dt, floorY);
    if (alive <= 0) ballLost();
  }

  function roundRect(x, y, w, h, r) {
    ctx.beginPath();
    if (ctx.roundRect) ctx.roundRect(x, y, w, h, r); else ctx.rect(x, y, w, h);
  }

  function render() {
    ctx.clearRect(0, 0, vw, vh);
    const hc = document.documentElement.classList.contains('hc');
    const pal = hc ? PALETTE_HC : PALETTE;

    // Limites de l'aire de jeu : deux colonnes de laiton aux bords de la travée.
    ctx.fillStyle = hc ? '#ffff00' : 'rgba(201,164,92,.75)';
    ctx.fillRect(bx0 - 4, topLimit, 4, vh - topLimit);
    ctx.fillRect(bx1, topLimit, 4, vh - topLimit);

    for (let i = 0; i < pCount; i++) {
      ctx.globalAlpha = Math.min(1, pLife[i] / pTtl[i] * 1.5);
      ctx.fillStyle = pal[pCol[i]];
      ctx.fillRect(pX[i], pY[i], pSize[i], pSize[i]);
    }
    ctx.globalAlpha = 1;

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '800 13px system-ui, sans-serif';
    for (const c of caps) {
      if (!c.on) continue;
      ctx.fillStyle = POWER_COLORS[c.type];
      roundRect(c.x, c.y, CAPS_W, CAPS_H, 11);
      ctx.fill();
      ctx.strokeStyle = 'rgba(0,0,0,.35)';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.fillStyle = '#1b1510';
      ctx.fillText(POWER_GLYPHS[c.type], c.x + CAPS_W / 2, c.y + CAPS_H / 2 + 1);
    }

    const pierce = performance.now() < pierceUntil;
    for (const b of balls) {
      if (!b.on) continue;
      for (let k = 0; k < b.filled; k++) {
        const idx = (b.head - 1 - k + TRAIL * 2) % TRAIL;
        ctx.globalAlpha = 0.35 * (1 - k / TRAIL);
        ctx.fillStyle = pierce ? '#ff8fb1' : '#ffd27a';
        ctx.beginPath();
        ctx.arc(b.trail[idx * 2], b.trail[idx * 2 + 1], BALL_R * (1 - k / (TRAIL + 2)), 0, 6.283);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.drawImage(sprite, b.x - sprite.width / 2, b.y - sprite.height / 2);
    }

    ctx.font = '800 16px system-ui, sans-serif';
    for (const p of pops) {
      if (p.t <= 0) continue;
      ctx.globalAlpha = Math.min(1, p.t * 2);
      ctx.fillStyle = hc ? '#ffffff' : '#fff1b8';
      ctx.strokeStyle = 'rgba(0,0,0,.6)';
      ctx.lineWidth = 3;
      ctx.strokeText(p.txt, p.x, p.y);
      ctx.fillText(p.txt, p.x, p.y);
    }
    ctx.globalAlpha = 1;

    if (introT > 0) {
      ctx.globalAlpha = Math.min(1, introT);
      ctx.font = '600 22px Georgia, serif';
      ctx.fillStyle = '#fff6dc';
      ctx.strokeStyle = 'rgba(0,0,0,.7)';
      ctx.lineWidth = 4;
      const t = bays[bayIdx].label;
      const y = vh * 0.72;
      ctx.strokeText(t, (bx0 + bx1) / 2, y);
      ctx.fillText(t, (bx0 + bx1) / 2, y);
      ctx.font = '600 14px system-ui, sans-serif';
      const sub = 'Espace ou clic pour lancer · décrochez les œuvres pour percer le mur';
      ctx.strokeText(sub, (bx0 + bx1) / 2, y + 28);
      ctx.fillText(sub, (bx0 + bx1) / 2, y + 28);
      ctx.globalAlpha = 1;
    }
  }

  function frame(now) {
    raf = 0;
    if (!playing || paused || over || !ready) return;
    const dt = Math.min(0.033, (now - lastT) / 1000);
    lastT = now;
    update(dt);
    if (!playing) return;
    render();
    updateHud();
    if (!paused && !over) raf = requestAnimationFrame(frame);
  }

  function wake() {
    if (raf || !playing) return;
    lastT = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function sleep() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  /* ── Interface ── */
  function updateHud() {
    const now = performance.now();
    const power = now < pierceUntil ? '⚡ Perforante' : now < slowUntil ? '◷ Ralenti' : wideUntil ? '↔ Cordon élargi' : '';
    const wallTxt = `${bays[bayIdx].label} — ${bayIdx + 1} / ${bays.length}`;
    if (shown.score !== score) hudEls.score.textContent = String(shown.score = score);
    if (shown.combo !== combo) { shown.combo = combo; hudEls.combo.textContent = `×${mult().toFixed(1)}`; }
    if (shown.left !== left) hudEls.left.textContent = String(shown.left = left);
    if (shown.power !== power) hudEls.power.textContent = shown.power = power;
    if (shown.wall !== wallTxt) hudEls.wall.textContent = shown.wall = wallTxt;
    const b = Math.max(best, score);
    if (shown.best !== b) hudEls.best.textContent = String(shown.best = b);
  }

  function showToast(title, text) {
    $('toastTitle').textContent = title;
    $('toastText').textContent = text;
    toast.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('is-on'), TOAST_MS);
  }

  function nextBay() {
    for (let k = 1; k <= bays.length; k++) {
      const i = (bayIdx + k) % bays.length;
      if (!bays[i].el.classList.contains('is-breached')) return i;
    }
    return -1;
  }

  function showMsg(kind, title, text, primary) {
    msgKind = kind;
    $('gameMsgTitle').textContent = title;
    $('gameMsgText').textContent = text;
    $('msgPrimary').textContent = primary;
    msg.hidden = false;
    toast.classList.remove('is-on');
    $('msgPrimary').focus();
    announce(`${title}. ${text}`);
  }

  function hideMsg() { msg.hidden = true; msgKind = ''; }

  function togglePause(force) {
    if (!playing || over) return;
    paused = force ?? !paused;
    $('hudPause').setAttribute('aria-pressed', String(paused));
    if (paused) { sleep(); showMsg('pause', 'Pause', 'Le musée retient son souffle.', 'Reprendre'); }
    else { hideMsg(); wake(); }
  }

  function wallCleared() {
    over = true;
    sleep();
    onBreach(bayIdx);
    onBayDamage(bayIdx, 1, true);
    audio.play('collapse');
    setTimeout(() => audio.play('win'), 500);
    saveBest();
    render();
    updateHud();
    const n = nextBay();
    const standing = bays.filter((b) => !b.el.classList.contains('is-breached')).length;
    if (n >= 0) {
      showMsg('next', 'Mur percé !', `${bays[bayIdx].door ? 'Le mur de la porte s’est effondré : la salle voisine s’ouvre en grand.' : 'Le mur s’est effondré : la ville de 2046 apparaît.'} Score : ${score}. Encore ${standing} travée${standing > 1 ? 's' : ''} debout.`, 'Travée suivante ▶');
    } else {
      showMsg('done', 'Musée entièrement démoli !', `Les ${bays.length} travées sont tombées. Score final : ${score} (record : ${best}).`, 'Tout restaurer et rejouer');
    }
  }

  /** Pas de vies : une balle perdue revient simplement sur le cordon (le combo retombe). */
  function ballLost() {
    audio.play('lose');
    popup(padX + padW / 2, padY() - 24, 'Balle perdue');
    announce('Balle perdue : elle revient sur le cordon.');
    resetBalls();
  }

  function onMsgPrimary() {
    const kind = msgKind;
    hideMsg();
    if (kind === 'pause') { togglePause(false); return; }
    if (kind === 'next') { goToBay(nextBay()); return; }
    if (kind === 'done') { restore(); score = 0; goToBay(0); }
  }

  function goToBay(i) {
    sleep();
    ready = false;
    over = false;
    paused = false;
    bayIdx = i;
    pCount = 0;
    for (const p of pops) p.t = 0;
    ctx.clearRect(0, 0, vw, vh);
    updateHud();
    frameBay(i, () => {
      resizeCanvas();
      measure();
      if (over) return;
      resetBalls();
      introT = 2.4;
      wake();
    });
  }

  /* ── Restauration (disponible à tout moment) ── */
  function restore() {
    document.querySelectorAll('[data-brick].is-broken, [data-brick].crack-1, [data-brick].crack-2, [data-left]').forEach((el) => {
      el.classList.remove('is-broken', 'crack-1', 'crack-2', 'hit-a', 'hit-b');
      el.removeAttribute('data-left');
    });
    onRestore();
    destroyedTotal = 0;
    onDamage(0);
    audio.play('rewind');
    announce('Ligne temporelle restaurée : le musée est intact.');
    if (playing && ready) {
      pCount = 0;
      measure();
      if (!over && !paused) resetBalls();
    }
  }

  /* ── Entrées ── */
  function isUi(t) { return t && t.closest && t.closest('button, .hud, .game-msg'); }

  function onKeyDown(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'Escape') { e.preventDefault(); stop(); return; }
    if (k === 'p') { e.preventDefault(); togglePause(); return; }
    if (k === 'ArrowLeft' || k === 'q' || k === 'a') { keyL = true; pointerDrive = false; e.preventDefault(); }
    else if (k === 'ArrowRight' || k === 'd') { keyR = true; pointerDrive = false; e.preventDefault(); }
    else if ((k === ' ' || k === 'ArrowUp' || k === 'Enter') && !isUi(e.target)) { e.preventDefault(); launch(); }
  }
  function onKeyUp(e) {
    const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (k === 'ArrowLeft' || k === 'q' || k === 'a') keyL = false;
    else if (k === 'ArrowRight' || k === 'd') keyR = false;
  }
  function onPointerMove(e) {
    if (isUi(e.target) && e.pointerType === 'mouse') return;
    padTarget = e.clientX - padW / 2;
    pointerDrive = true;
  }
  function onPointerDown(e) { if (!isUi(e.target)) { padTarget = e.clientX - padW / 2; pointerDrive = true; launch(); } }
  function onVisibility() { if (document.hidden && playing && !paused && !over) togglePause(true); }
  function onWheel(e) { e.preventDefault(); }

  /* ── Démarrer / arrêter ── */
  function start(i) {
    if (playing) return;
    playing = true;
    paused = false;
    over = false;
    ready = false;
    score = 0;
    wideUntil = pierceUntil = slowUntil = 0;
    keyL = keyR = false;
    hud.hidden = false;
    help.hidden = false;
    rope.hidden = false;
    canvas.classList.add('is-on');
    resizeCanvas();
    padX = padTarget = (vw - padW) / 2;
    rope.style.transform = `translate3d(${padX}px,0,0)`;
    audio.setMusicMode('game');

    ac = new AbortController();
    const o = { signal: ac.signal };
    window.addEventListener('keydown', onKeyDown, o);
    window.addEventListener('keyup', onKeyUp, o);
    window.addEventListener('pointermove', onPointerMove, o);
    canvas.addEventListener('pointerdown', onPointerDown, o);
    window.addEventListener('wheel', onWheel, { signal: ac.signal, passive: false });
    document.addEventListener('visibilitychange', onVisibility, o);
    window.addEventListener('blur', () => { keyL = keyR = false; }, o);
    $('hudPause').addEventListener('click', () => togglePause(), o);
    $('hudQuit').addEventListener('click', stop, o);
    $('hudRestore').addEventListener('click', restore, o);
    $('msgPrimary').addEventListener('click', onMsgPrimary, o);
    $('msgRestore').addEventListener('click', () => {
      hideMsg();
      restore();
      if (over || paused) { over = false; paused = false; measure(); resetBalls(); introT = 2; wake(); }
    }, o);
    $('msgQuit').addEventListener('click', stop, o);

    if (document.activeElement && document.activeElement.blur) document.activeElement.blur();
    announce('Mode Démolition. Le cordon de sécurité devient votre raquette. Flèches gauche et droite pour bouger, Espace pour lancer, Échap pour revenir à la visite.');
    goToBay(i);
  }

  function stop() {
    if (!playing) return;
    playing = false;
    ready = false;
    sleep();
    saveBest();
    hideMsg();
    ac.abort();
    ac = null;
    hud.hidden = true;
    help.hidden = true;
    rope.hidden = true;
    canvas.classList.remove('is-on');
    canvas.width = canvas.height = 0; // libère le tampon de pixels
    pCount = 0;
    for (const b of balls) b.on = false;
    for (const c of caps) c.on = false;
    for (const p of pops) p.t = 0;
    toast.classList.remove('is-on');
    viewport.classList.remove('shake-a', 'shake-b');
    audio.setMusicMode('museum');
    exitBay(bayIdx);
  }

  return {
    start,
    stop,
    restore,
    isPlaying: () => playing,
    remeasure() {
      if (!playing || !ready) return;
      resizeCanvas();
      measure();
      for (const b of balls) if (b.on && (b.y > vh || b.x < bx0 || b.x > bx1)) { b.x = (bx0 + bx1) / 2; b.y = vh * 0.6; }
    },
  };
}
