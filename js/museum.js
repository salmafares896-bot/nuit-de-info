/**
 * museum.js — Point d'entrée : le musée en 3D (CSS 3D, sans WebGL ni bibliothèque),
 * la caméra à la première personne, la visite guidée, l'accessibilité, le moniteur RAM
 * et le branchement du Mode Démolition.
 * ---------------------------------------------------------------------------
 * Le monde est construit UNE seule fois : un couloir de 5 segments (hall + 4 salles).
 * Chaque mur est découpé en 2 « travées ». Une travée est un seul plan 3D qui
 * contient des éléments 2D ordinaires : les pierres du mur, le lambris, les lettres
 * de la frise, les lampes, les tableaux et leurs cartels. Ce sont ces vrais éléments
 * du DOM qui deviennent les briques du casse-briques, et leurs dégâts restent visibles
 * pendant la visite (trous dans le mur, gravats au sol, tableaux fissurés ou disparus).
 *
 * La caméra est une transformation CSS sur `#rig`, animée par un ressort amorti
 * (lissage critique) via requestAnimationFrame, UNIQUEMENT pendant un mouvement.
 *
 * Repère du monde (px CSS) : x vers la droite, y vers le bas, z vers l'arrière.
 * On avance vers les z négatifs. Le couloir fait 1000 px de large et 640 de haut.
 */

import { ROOMS, WORKS, TOUR, KIND_LABELS, LOBBY } from './data.js';
import { artSVG, vista2046, initVista, vistaReady } from './art.js';
import { initTextures } from './textures.js';
import { podiumHTML, PODIUM_ARTS, POD_DIM } from './exhibits.js';
import { audio } from './audio.js';
import { createBreaker } from './breaker.js';
import { createGLView } from './glview.js';

const $ = (id) => document.getElementById(id);
const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ═══════════════════════ 1. Géométrie du musée ═══════════════════════ */

const HALF_W = 1400;         // demi-largeur des salles : de vraies galeries, podiums au milieu
const LOBBY_HW = 1600;       // demi-largeur du hall d'entrée, plus vaste encore
const HALF_H = 320;          // demi-hauteur des murs (sol à y = +320)
const LOBBY_L = 3200;
const ROOM_MIN_B = 1800;     // largeur minimale d'une travée (2 travées par mur)
const SLOT_W = 800;          // place d'un tableau le long du mur (un podium entre deux tableaux)
const START_Z = -600;
const WALK_SPEED = 1400;     // px/s quand on maintient une touche (× 2 avec Maj : on court)
const TURN_SPEED = 135;      // °/s quand on maintient ← → (ou Q D) : rotation directe, arrêt net
const MANUAL_SMOOTH = 0.06;  // marche au clavier / à la souris : la caméra colle à la commande
const TEXT_STEPS = [0.875, 1, 1.125, 1.25, 1.5, 1.75];
const RAM_BUDGET_MB = 300;
const ITEM_CENTER_Y = 270;   // centre vertical d'un tableau dans le repère du mur
const STONE_ROWS = 6;
const STONE_ZONE = 520;
const CEIL_Y = -HALF_H;      // les murs montent jusqu'au plafond (corniche à la jonction)

const store = {
  get(k, d) { try { const v = localStorage.getItem(k); return v === null ? d : JSON.parse(v); } catch { return d; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } },
};

/** Segments du couloir : hall puis 4 salles. */
const SEGMENTS = [];
{
  let z0 = 0;
  SEGMENTS.push({ kind: 'lobby', z0, L: LOBBY_L, hw: LOBBY_HW, hue: LOBBY.hue, name: LOBBY.title, short: 'Hall', num: 0 });
  z0 -= LOBBY_L;
  for (const r of ROOMS) {
    // La salle s'allonge avec sa collection : au plus un tableau tous les 400 px.
    const list = WORKS.filter((w) => w.room === r.id);
    const nP = list.filter((w) => PODIUM_ARTS.has(w.art)).length;
    const wall = Math.ceil((list.length - nP) / 2);   // tableaux du mur le plus garni (les podiums sont au milieu)
    const perBay = Math.ceil(wall / 2);
    const L = 2 * Math.max(ROOM_MIN_B, perBay * SLOT_W);
    SEGMENTS.push({ kind: 'room', z0, L, hw: HALF_W, hue: r.hue, name: r.title, short: r.short, num: r.num, room: r });
    z0 -= L;
  }
}
const END_Z = SEGMENTS[SEGMENTS.length - 1].z0 - SEGMENTS[SEGMENTS.length - 1].L;
const TOTAL_L = -END_Z;
const MIN_Z = -200;           // on peut reculer jusqu'à quelques pas de la verrière d'entrée
const MAX_Z = END_Z + 200;
const WALL_PAD = 120;        // distance minimale aux murs latéraux
const DOOR_HALF = 250;       // demi-largeur praticable d'une porte (ouverture : 600 px)
const DOOR_BAND = 130;       // on ne colle pas le nez au mur de séparation (hors de l'embrasure)
const DEG = Math.PI / 180;

function splitWords(text) {
  const w = text.split(' ');
  const h = Math.ceil(w.length / 2);
  return [w.slice(0, h).join(' '), w.slice(h).join(' ') || '·'];
}

/** Travées : 2 par mur. Elles sont les « niveaux » du Mode Démolition. */
const BAYS = [];
SEGMENTS.forEach((seg, s) => {
  for (const side of ['L', 'R']) {
    const friezes = seg.kind === 'lobby'
      ? (side === 'L' ? LOBBY.friezeLeft : LOBBY.friezeRight)
      : (seg.room.friezes ? seg.room.friezes.slice(side === 'L' ? 0 : 2) : side === 'L' ? [`SALLE ${seg.num}`, seg.short.toUpperCase()] : splitWords(seg.room.motto));
    for (let k = 0; k < 2; k++) {
      const B = seg.L / 2;
      BAYS.push({ seg: s, side, k, B, f0: k * B, zc: seg.z0 - (k + 0.5) * B, frieze: friezes[k], el: null, items: [], vista: null, rubble: null });
    }
  }
});
const hwOf = (s) => SEGMENTS[s].hw;
const bayOf = (s, side, k) => BAYS.find((b) => b.seg === s && b.side === side && b.k === k);

/** Objets accrochés aux murs (œuvres et panneaux), répartis par travée. */
const ITEMS = [];
/** Podiums : deux rangées de vitrines au milieu de la salle, une allée centrale libre entre elles,
 *  une allée de chaque côté pour regarder les tableaux. Chaque vitrine se place à mi-chemin
 *  entre deux tableaux du mur voisin : en allant d'un tableau à l'autre, on ne la traverse jamais. */
const POD_X = 520;           // distance des rangées de vitrines à l'axe de la salle
const POD_R = 165;           // rayon que la caméra ne traverse pas
const POD_OFF = 3200;        // au-delà, la vitrine n'est plus dessinée (trop petite pour être lue)
const POD_FAR = 1100;        // au-delà, la vitrine passe en version allégée (objet aplati, sans verre)
function placePodiums(s, list) {
  const seg = SEGMENTS[s];
  list.forEach((src, i) => {
    const side = i % 2 ? 'R' : 'L';
    // La place la plus éloignée des tableaux de ce mur (on passe devant eux sans frôler la vitrine),
    // loin des portes et des autres vitrines, et proche de la place « idéale » (salle répartie en parts égales).
    const zs = ITEMS.filter((it) => it.seg === s && it.side === side && !it.podium).map((it) => it.z);
    const taken = ITEMS.filter((it) => it.podium && it.seg === s && it.side === side).map((it) => it.z);
    const nth = Math.floor(i / 2);
    const per = Math.ceil(list.length / 2);
    const want = seg.z0 - seg.L * (nth + 0.5) / per;
    let z = want, best = -Infinity;
    for (let c = seg.z0 - 700; c >= seg.z0 - seg.L + 700; c -= 20) {
      const dPaint = zs.reduce((m, q) => Math.min(m, Math.abs(q - c)), 1e9);
      const dPod = taken.reduce((m, q) => Math.min(m, Math.abs(q - c)), 1e9);
      const score = Math.min(dPaint, 600) + Math.min(dPod, 1400) * 0.5 - Math.abs(c - want) * 0.12;
      if (score > best) { best = score; z = c; }
    }
    const it = { ...src, podium: true, seg: s, side, z, f: seg.z0 - z, bay: -1, px: side === 'R' ? POD_X : -POD_X };
    ITEMS.push(it);
  });
}
function layoutWall(s, side, list) {
  const n0 = Math.ceil(list.length / 2);
  [list.slice(0, n0), list.slice(n0)].forEach((part, k) => {
    const bay = bayOf(s, side, k);
    part.forEach((src, j) => {
      const f = bay.f0 + bay.B * (j + 0.5) / part.length;
      const it = { ...src, seg: s, side, f, z: SEGMENTS[s].z0 - f, bay: BAYS.indexOf(bay) };
      ITEMS.push(it);
      bay.items.push(it);
    });
  });
}
layoutWall(0, 'L', LOBBY.panels.filter((p) => p.side === 'L').map((p) => ({ ...p, type: 'panel' })));
layoutWall(0, 'R', LOBBY.panels.filter((p) => p.side === 'R').map((p) => ({ ...p, type: 'panel' })));
ROOMS.forEach((room, r) => {
  const works = WORKS.filter((w) => w.room === room.id).sort((a, b) => a.year - b.year);
  // Ordre chronologique en zigzag : gauche, droite, gauche…
  // Certaines inventions ne sont plus des tableaux : elles sont exposées en volume sur un podium.
  // Les tableaux aux murs (en zigzag chronologique) ; les inventions en volume au milieu de la salle.
  const mk = (w) => ({ ...w, type: 'work', text: w.cartel });
  const paintings = works.filter((w) => !PODIUM_ARTS.has(w.art));
  layoutWall(r + 1, 'L', paintings.filter((_, i) => i % 2 === 0).map(mk));
  layoutWall(r + 1, 'R', paintings.filter((_, i) => i % 2 === 1).map(mk));
  placePodiums(r + 1, works.filter((w) => PODIUM_ARTS.has(w.art)).map(mk));
});
// Ordre de promenade (et de tabulation) : par segment, puis par distance.
ITEMS.sort((a, b) => a.seg - b.seg || a.f - b.f || (a.side === 'L' ? -1 : 1));
ITEMS.forEach((it, i) => { it.idx = i; });
const PODS = ITEMS.filter((it) => it.podium);
/** Murs de séparation (là où sont les portes) : deux faces par passage, jouables aussi.
 *  Face « F » : vue depuis la salle d'avant ; face « B » : vue depuis la salle d'après.
 *  Les deux faces sont liées (`twin`) : une pierre cassée d'un côté l'est aussi de l'autre. */
const OPEN_HALF = 300;                      // demi-largeur de l'ouverture de porte
const OPEN_TOP = 2 * STONE_ZONE / STONE_ROWS; // haut de l'ouverture : deux rangs de pierres
for (let s = 1; s < SEGMENTS.length; s++) {
  const z = SEGMENTS[s].z0;
  const f = BAYS.length;
  BAYS.push({ seg: s - 1, kind: 'door', side: 'F', k: 0, gate: s, twin: f + 1, B: 2 * SEGMENTS[s - 1].hw, zc: z, el: null, items: [], vista: null, rubble: null });
  BAYS.push({ seg: s, kind: 'door', side: 'B', k: 0, gate: s, twin: f, B: 2 * SEGMENTS[s].hw, zc: z - 1, el: null, items: [], vista: null, rubble: null });
}
const gateOpen = new Uint8Array(SEGMENTS.length); // passage entièrement démoli : on circule partout
const ITEM_BY_ID = new Map(ITEMS.map((it) => [it.id, it]));
const TOUR_ORDER = ITEMS.filter((it) => it.type === 'work').sort((a, b) => a.year - b.year || a.seg - b.seg);
/** Tableau-portail du défi 2 : une œuvre (un vrai tableau) tirée au hasard à chaque visite, mise en valeur. */
const PORTALS = TOUR_ORDER.filter((it) => !it.podium);
const PORTAL_IDX = PORTALS[Math.floor(Math.random() * PORTALS.length)].idx;

/* ═══════════════════════ 2. Construction du DOM 3D (une seule fois) ═══════════════════════ */

const r1 = (n) => Math.round(n * 10) / 10;

/** Maçonnerie en appareil décalé : chaque pierre est une brique du jeu. */
function stonesHTML(B, door = false, cuts = [0, B]) {
  const cols = Math.round(B / 170);
  const w = B / cols;
  const h = STONE_ZONE / STONE_ROWS;
  const o0 = B / 2 - OPEN_HALF;
  const o1 = B / 2 + OPEN_HALF;
  // Découpe [a, b] autour de l'ouverture de la porte (les morceaux trop fins sont omis).
  const pieces = (a, b, cut) => {
    if (!cut || b <= o0 || a >= o1) return [[a, b]];
    const out = [];
    if (o0 - a > 24) out.push([a, o0]);
    if (b - o1 > 24) out.push([o1, b]);
    return out;
  };
  // Puis découpe aux limites des panneaux : chaque panneau est un calque 3D à part.
  const parts = cuts.slice(0, -1).map(() => '');
  const put = (a, b, html) => {
    for (let k = 0; k < parts.length; k++) {
      const p0 = Math.max(a, cuts[k]), p1 = Math.min(b, cuts[k + 1]);
      if (p1 - p0 > 1) parts[k] += html(p0 - cuts[k], p1 - p0);
    }
  };
  for (let r = 0; r < STONE_ROWS; r++) {
    const y = r1(r * h);
    const xs = [];
    if (r % 2 === 0) for (let c = 0; c <= cols; c++) xs.push(c * w);
    else { xs.push(0); for (let c = 0; c < cols; c++) xs.push(w / 2 + c * w); xs.push(B); }
    for (let i = 0; i < xs.length - 1; i++) {
      for (const [a, b] of pieces(xs[i], xs[i + 1], door && y + 1 >= OPEN_TOP)) {
        put(a, b, (l, ww) => `<i class="st" data-brick data-hp="1" data-c="5" style="left:${r1(l)}px;top:${y}px;width:${r1(ww)}px;height:${r1(h)}px"></i>`);
      }
    }
  }
  const n = Math.round(B / 200);
  const ww = B / n;
  for (let i = 0; i < n; i++) {
    for (const [a, b] of pieces(i * ww, (i + 1) * ww, door)) put(a, b, (l, wd) => `<i class="wn" data-brick data-hp="1" data-c="3" style="left:${r1(l)}px;width:${r1(wd)}px"></i>`);
  }
  return parts;
}

/**
 * Mur de porte en 5 panneaux (2 de chaque côté de la porte, 1 au-dessus), chacun un calque 3D.
 * Chrome ne dessine pas un calque dont l'image dépasse ~8 192 pixels : un seul plan de
 * 2 800 à 3 200 px, vu de près, disparaissait entièrement. Des panneaux de ≤ 650 px restent
 * sous cette limite même à quelques pas du mur.
 */
function doorPanels(B) {
  const o0 = B / 2 - OPEN_HALF, o1 = B / 2 + OPEN_HALF;
  const cuts = [0, Math.round(o0 / 2), o0, o1, Math.round((o1 + B) / 2), B];
  return stonesHTML(B, true, cuts).map((html, k) =>
    `<div class="masonry masonry--part" data-x="${cuts[k]}" aria-hidden="true" style="left:${cuts[k]}px;width:${cuts[k + 1] - cuts[k]}px">${html}</div>`).join('');
}

/** Une face de mur de séparation : maçonnerie percée d'une porte, encadrement et plaque. */
function doorBayHTML(bay, i) {
  const gate = SEGMENTS[bay.gate];
  const prev = SEGMENTS[bay.gate - 1];
  const prevName = prev.kind === 'lobby' ? "Hall d'accueil" : `Salle ${prev.num} · ${prev.name}`;
  const tf = bay.side === 'F' ? `translate3d(0,0,${bay.zc}px)` : `translate3d(0,0,${bay.zc}px) rotateY(180deg)`;
  const plaque = bay.side === 'F'
    ? `<button type="button" class="door-plaque" data-goto="${bay.gate}" data-brick data-hp="2" data-c="2"><small>Salle ${gate.num}</small>${esc(gate.name)}</button>`
    : `<button type="button" class="door-plaque" data-goto="${bay.gate - 1}" data-brick data-hp="2" data-c="2"><small>Retour</small>${esc(prevName)}</button>`;
  return `
  <div class="bay bay--D door-wall" data-bay="${i}" role="group" aria-label="Mur de la porte ${bay.side === 'F' ? `vers la salle ${gate.num}` : 'de retour'}"
    style="width:${bay.B}px;left:${-bay.B / 2}px;transform:${tf}">
    ${doorPanels(bay.B)}
    <div class="door-frame" aria-hidden="true" style="left:${bay.B / 2 - OPEN_HALF - 20}px;width:${2 * OPEN_HALF + 40}px"></div>
    ${plaque}
  </div>`;
}

function friezeHTML(text) {
  let out = '';
  for (const ch of text) {
    out += ch === ' ' ? '<span class="sp"></span>' : `<span data-brick data-hp="1" data-c="4">${esc(ch)}</span>`;
  }
  return out;
}

function itemHTML(it, bay) {
  const local = it.f - bay.f0;
  const x = it.side === 'L' ? local : bay.B - local;
  const seed = (it.year || 2046) * 31 + it.id.length * 7;
  const portal = it.idx === PORTAL_IDX;
  const label = it.type === 'work'
    ? `${it.title}, ${it.year}. ${KIND_LABELS[it.kind]}.${portal ? ' Tableau-portail du défi 2 !' : ''} S'approcher de l'œuvre.`
    : `Panneau : ${it.title}. S'approcher pour lire.`;
  return `
  <div class="item item--${it.type}${portal ? ' item--portal' : ''}${it.podium ? ' item--podium' : ''}" style="left:${r1(x)}px">
    ${portal ? '<span class="portal-badge" aria-hidden="true">Défi 2 · Entrez dans le tableau</span><span class="portal-glow" aria-hidden="true"></span>' : ''}
    <span class="lamp" data-brick data-hp="1" data-c="1"></span>
    ${it.podium ? '<span class="pod-niche" data-brick data-hp="1" data-c="2" aria-hidden="true"></span>' : `<button type="button" class="frame" data-brick data-hp="3" data-c="0" data-idx="${it.idx}" data-item="${it.id}" aria-label="${esc(label)}">${artSVG(it.art, seed)}</button>`}
    <p class="label" data-brick data-hp="1" data-c="2" aria-hidden="true">${it.year ? `<b>${it.year}</b>` : '<b>Hall</b>'}<span>${esc(it.title)}</span>${it.ephemeral ? '<em>Expo éphémère</em>' : ''}</p>
  </div>`;
}

function bayHTML(bay, i) {
  const seg = SEGMENTS[bay.seg];
  const x = bay.side === 'L' ? -seg.hw : seg.hw;
  const rot = bay.side === 'L' ? 90 : -90;
  const where = seg.kind === 'lobby' ? "Hall d'accueil" : `Salle ${seg.num}`;
  return `
  <div class="bay bay--${bay.side}" data-bay="${i}" role="group"
    aria-label="${where}, mur de ${bay.side === 'L' ? 'gauche' : 'droite'}, travée ${bay.k + 1}"
    style="width:${bay.B}px;left:${-bay.B / 2}px;transform:translate3d(${x}px,0,${bay.zc}px) rotateY(${rot}deg)">
    <div class="masonry" aria-hidden="true">${stonesHTML(bay.B)[0]}</div>
    <p class="frieze" aria-hidden="true">${friezeHTML(bay.frieze)}</p>
    ${bay.items.map((it) => itemHTML(it, bay)).join('')}
  </div>`;
}

function segmentHTML(seg, s) {
  const zc = seg.z0 - seg.L / 2;
  let html = `<section class="seg seg--${seg.kind}" data-seg="${s}" style="--h:${seg.hue}" aria-label="${esc(seg.kind === 'lobby' ? seg.name : `Salle ${seg.num} : ${seg.name}`)}">`;
  // Sol et plafond. Un aplat de couleur unie ne coûte presque rien à la carte graphique
  // (pas de texture à garder en mémoire) : le plafond, l'attique, le fond du sol et le tapis
  // en sont. Seules les dalles de parquet texturées proches du visiteur sont affichées
  // (voir `updateFloorTiles`) : au loin, l'aplat brun prend le relais.
  const W = 2 * seg.hw, T = 720;
  const flat = (cls, w, h, tf, extra = '') => `<div class="${cls}" style="left:${-w / 2}px;top:${-h / 2}px;width:${w}px;height:${h}px;transform:${tf}${extra}"></div>`;
  html += flat('floor-base', W, seg.L, `translate3d(0,${HALF_H}px,${zc}px) rotateX(90deg)`);
  // Plafond découpé en dalles de ≤ 700 px : un seul grand plan dépassait la limite de taille
  // des calques du navigateur et clignotait / disparaissait pendant la marche.
  for (let x0 = 0; x0 < W; x0 += 700) {
    for (let d0 = 0; d0 < seg.L; d0 += 700) {
      const w = Math.min(700, W - x0), h = Math.min(700, seg.L - d0);
      html += flat('ceiling', w + 4, h + 4, `translate3d(${-seg.hw + x0 + w / 2}px,${CEIL_Y}px,${seg.z0 - d0 - h / 2}px) rotateX(-90deg)`);
    }
  }
  // Plafond à caissons : poutres de bois en relief (dessous + deux flancs), en travers tous
  // les 800 px et en long à un tiers de chaque côté. Au cœur de chaque caisson, un plafonnier
  // rond (vasque lumineuse cerclée de laiton) et le halo qu'il pose sur l'enduit.
  const BD = 44, BW = 56;                  // retombée et largeur des poutres
  const beamX = [-W / 6, W / 6];
  const zs = [];
  for (let d = 300; d < seg.L; d += 800) zs.push(d);
  for (const d of zs) {
    const z = seg.z0 - d;
    html += flat('ceil-beam', W, BW, `translate3d(0,${CEIL_Y + BD}px,${z}px) rotateX(-90deg)`);
    html += flat('ceil-beam-side', W, BD, `translate3d(0,${CEIL_Y + BD / 2}px,${z + BW / 2}px)`);
    html += flat('ceil-beam-side', W, BD, `translate3d(0,${CEIL_Y + BD / 2}px,${z - BW / 2}px) rotateY(180deg)`);
  }
  for (const x of beamX) {
    html += flat('ceil-beam', BW, seg.L, `translate3d(${x}px,${CEIL_Y + BD - 0.5}px,${zc}px) rotateX(-90deg)`);
    html += flat('ceil-beam-side ceil-beam-side--long', seg.L, BD, `translate3d(${x + BW / 2}px,${CEIL_Y + BD / 2}px,${zc}px) rotateY(90deg)`);
    html += flat('ceil-beam-side ceil-beam-side--long', seg.L, BD, `translate3d(${x - BW / 2}px,${CEIL_Y + BD / 2}px,${zc}px) rotateY(-90deg)`);
  }
  // Un plafonnier au centre de chaque caisson (entre deux poutres transversales).
  const bounds = [0, ...zs, seg.L];
  for (let i = 0; i < bounds.length - 1; i++) {
    const a = bounds[i], b = bounds[i + 1];
    if (b - a < 500) continue;
    const z = seg.z0 - (a + b) / 2;
    for (const x of [-W / 3, 0, W / 3]) {
      html += flat('ceil-glow', 620, 620, `translate3d(${x}px,${CEIL_Y + 1}px,${z}px) rotateX(-90deg)`);
      html += flat('ceil-lamp', 150, 150, `translate3d(${x}px,${CEIL_Y + 6}px,${z}px) rotateX(-90deg)`);
    }
  }
  for (let x0 = 0; x0 < W; x0 += T) {
    for (let d0 = 0; d0 < seg.L; d0 += T) {
      const w = Math.min(T, W - x0), h = Math.min(T, seg.L - d0);
      const cx = -seg.hw + x0 + w / 2;
      const cz = seg.z0 - seg.L + d0 + h / 2;
      html += `<div class="floor" hidden data-cx="${cx}" data-cz="${cz}" style="left:${-w / 2}px;top:${-h / 2}px;width:${w}px;height:${h}px;transform:translate3d(${cx}px,${HALF_H - 0.5}px,${cz}px) rotateX(90deg);background-position:${-x0}px ${-d0}px"></div>`;
    }
  }
  html += flat('carpet', 720, seg.L, `translate3d(0,${HALF_H - 1}px,${zc}px) rotateX(90deg)`);
  html += flat('carpet-edge', 18, seg.L, `translate3d(-345px,${HALF_H - 1.5}px,${zc}px) rotateX(90deg)`);
  html += flat('carpet-edge', 18, seg.L, `translate3d(345px,${HALF_H - 1.5}px,${zc}px) rotateX(90deg)`);
  // Corniche : deux moulures en aplat (aucune texture) à la jonction des murs et du plafond.
  for (const [cls, h, y] of [['cornice', 30, CEIL_Y + 15], ['cornice-line', 6, CEIL_Y + 33]]) {
    html += flat(cls, seg.L, h, `translate3d(${-seg.hw + 3}px,${y}px,${zc}px) rotateY(90deg)`);
    html += flat(cls, seg.L, h, `translate3d(${seg.hw - 3}px,${y}px,${zc}px) rotateY(-90deg)`);
    html += flat(cls, W, h, `translate3d(0,${y}px,${seg.z0 - seg.L + 3}px)`);
    html += flat(cls, W, h, `translate3d(0,${y}px,${seg.z0 - 3}px) rotateY(180deg)`);
  }
  BAYS.forEach((bay, i) => { if (bay.seg === s) html += bay.kind === 'door' ? doorBayHTML(bay, i) : bayHTML(bay, i); });
  for (const it of PODS) {
    if (it.seg !== s) continue;
    const label = `${it.title}, ${it.year}. ${KIND_LABELS[it.kind]}, exposée en volume sur un podium. S'approcher de l'objet.`;
    html += `<div class="podium" data-idx="${it.idx}" style="transform:translate3d(${it.px}px,${HALF_H}px,${it.z}px) rotateY(${it.side === 'R' ? -90 : 90}deg)">${podiumHTML(it, esc(label), esc(it.title))}</div>`;
  }
  if (seg.kind === 'lobby') {
    // Rosace incrustée dans le sol, au centre du hall.
    html += `<div class="floor-rose" style="transform:translate3d(0,${HALF_H - 1}px,${-seg.L / 2}px) rotateX(90deg)" aria-hidden="true"><span>2006</span><span>2046</span></div>`;
    html += entryWallHTML(seg);
  }
  if (s === SEGMENTS.length - 1) {
    html += `<div class="end-wall" style="left:${-seg.hw}px;width:${2 * seg.hw}px;transform:translate3d(0,0,${END_Z}px)">
      <button type="button" class="exit-door" id="exitDoor"><span>Sortie</span><small>Retour en 2046</small></button>
    </div>`;
  }
  return html + '</section>';
}

/** Pavé 3D en faces CSS (gauche, droite, dessus, dessous, face avant), posé contre un mur :
 *  (x, y) coin haut-gauche, w × h de face, d d'épaisseur vers le visiteur, à partir de z. */
function box3(cls, x, y, w, h, d, z = 0, front = '') {
  const f = (c, fw, fh, tf) => `<i class="${c}" style="width:${fw}px;height:${fh}px;transform:${tf}"></i>`;
  return `<div class="b3 ${cls}" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;transform:translateZ(${z}px)">`
    + f('b3-l', d, h, 'rotateY(-90deg)')
    + f('b3-r', d, h, `translateX(${w}px) rotateY(-90deg)`)
    + f('b3-t', w, d, 'rotateX(90deg)')
    + f('b3-b', w, d, `translateY(${h}px) rotateX(90deg)`)
    + (front || f('b3-f', w, h, `translateZ(${d}px)`))
    + '</div>';
}

/** Lanterne de laiton sur potence (axe vertical en x = cx, coordonnées du mur d'entrée). */
function lanternHTML(cx) {
  return `<span class="ew-lglow" style="left:${cx - 150}px;top:${150}px" aria-hidden="true"></span>`
    + `<span class="ew-lplate" style="left:${cx - 14}px;top:216px" aria-hidden="true"></span>`
    + box3('ew-larm', cx - 4, 234, 8, 8, 58)
    + box3('ew-lfin', cx - 4, 220, 8, 12, 8, 52)
    + box3('ew-lroof', cx - 17, 232, 34, 12, 34, 39)
    + box3('ew-lcap', cx - 27, 244, 54, 10, 54, 29)
    + box3('ew-lbody', cx - 22, 254, 44, 68, 44, 34)
    + box3('ew-lcap', cx - 25, 322, 50, 8, 50, 31)
    + box3('ew-lfin', cx - 4, 330, 8, 14, 8, 52);
}

/** Mur d'entrée du hall (derrière le visiteur au départ), en volume : pierre de taille percée
 *  d'une arcade (ébrasement de 80 px), porte vitrée en retrait, pilastres, linteau gravé en
 *  saillie, deux lanternes sur potence ; dehors, 2046 en profondeur (terrasse, balustrade,
 *  nuages, paysage au loin) : la parallaxe en marchant donne la profondeur. Les panneaux du
 *  mur restent ≤ 700 px de large (un calque trop grand n'est plus dessiné par le navigateur). */
function entryWallHTML(seg) {
  const W = 2 * seg.hw, cx = W / 2;
  const a = 290, b = 130;                 // demi-axes de l'arc
  const x0 = cx - a, x1 = cx + a;         // baie : 580 px de large
  const top = 156, spring = top + b;      // sommet de l'arc, naissance de l'arc
  const D = 80;                           // épaisseur du mur (ébrasement)
  const piece = (x, y, w, h, extra = '') => `<span class="ew-part${extra}" style="left:${x}px;top:${y}px;bottom:auto;width:${w}px;height:${h}px;background-position:${-(x - (cx - 300))}px ${-y}px,${-(x - (cx - 300))}px ${-y}px,0 0;background-size:100% 640px,320px 160px,auto"></span>`;
  let h = '';
  for (const [l, r] of [[0, 700], [700, cx - 300], [cx + 300, W - 700], [W - 700, W]]) h += `<span class="ew-part" style="left:${l}px;width:${r - l}px"></span>`;
  // Autour de la baie : bandeau haut, deux montants, écoinçons découpés en arc.
  h += piece(cx - 300, 0, 600, top);
  h += piece(cx - 300, top, x0 - (cx - 300), 640 - top);
  h += piece(x1, top, cx + 300 - x1, 640 - top);
  h += piece(x0, top, 2 * a, b, ' ew-spandrel');
  // Ébrasement : tableaux droits, intrados de l'arc en facettes, seuil.
  const rev = (x, y, w, hh, tf) => `<i class="ew-reveal" style="left:${x}px;top:${y}px;width:${w}px;height:${hh}px;transform:${tf}"></i>`;
  h += rev(x0, spring, D, 640 - spring, 'rotateY(90deg)');
  h += rev(x1, spring, D, 640 - spring, 'rotateY(90deg)');
  const N = 16;
  for (let k = 0; k < N; k++) {
    const t0 = Math.PI * (1 - k / N), t1 = Math.PI * (1 - (k + 1) / N);
    const px = cx + a * Math.cos(t0), py = spring - b * Math.sin(t0);
    const qx = cx + a * Math.cos(t1), qy = spring - b * Math.sin(t1);
    const len = Math.hypot(qx - px, qy - py) + 0.8;
    const ang = Math.atan2(qy - py, qx - px) * 180 / Math.PI;
    h += rev(px.toFixed(1), py.toFixed(1), len.toFixed(1), D, `rotateZ(${ang.toFixed(2)}deg) rotateX(-90deg)`);
  }
  h += `<i class="ew-sill" style="left:${x0 - 6}px;top:640px;width:${2 * a + 12}px;height:${D}px;transform:rotateX(-90deg)"></i>`;
  // Encadrement mouluré de l'arc, sur le parement.
  h += `<span class="ew-arch ew-arch--out" style="left:${x0 - 13}px;top:${top - 13}px;width:${2 * a + 26}px;height:${640 - top + 13}px" aria-hidden="true"></span>`;
  h += `<span class="ew-arch" style="left:${x0 - 10}px;top:${top - 10}px;width:${2 * a + 20}px;height:${640 - top + 10}px" aria-hidden="true"></span>`;
  // Dehors : 2046 en profondeur (du plus loin au plus proche).
  h += `<div class="vista-scene ew-far" style="left:${cx - 3200}px;top:-1160px;width:6400px;height:1800px;transform:translateZ(${-(D + 900)}px)" aria-hidden="true"></div>`;
  h += `<div class="vista-clouds ew-far-clouds" style="left:${cx - 2200}px;top:-760px;width:4400px;height:560px;transform:translateZ(${-(D + 640)}px)" aria-hidden="true"></div>`;
  h += `<i class="ew-ground" style="left:${cx - 2400}px;top:640px;width:4800px;height:900px;transform:translateZ(${-D}px) rotateX(-90deg)"></i>`;
  h += `<i class="ew-balus" style="left:${cx - 2400}px;top:546px;width:4800px;height:94px;transform:translateZ(${-(D + 430)}px)"></i>`;
  // Porte vitrée, en retrait au fond de l'ébrasement.
  h += `<div class="ew-door" style="left:${x0}px;top:${top}px;transform:translateZ(${-D + 2}px)" aria-hidden="true"><div class="entry-glass"></div><span class="ew-leaves"></span></div>`;
  // Pilastres et linteau gravé, en saillie sur le parement.
  h += box3('ew-pil', x0 - 95, 140, 60, 500, 24) + box3('ew-pil', x1 + 35, 140, 60, 500, 24);
  h += box3('ew-pil-cap', x0 - 103, 132, 76, 14, 32) + box3('ew-pil-cap', x1 + 27, 132, 76, 14, 32);
  h += box3('ew-lintel', cx - 440, 14, 880, 118, 30, 0,
    `<p class="entry-plaque" style="width:880px;height:118px;transform:translateZ(30px)"><span class="ew-title">Entrée du musée</span><small>Dehors, c'est 2046</small></p>`);
  h += lanternHTML(cx - 480) + lanternHTML(cx + 480);
  return `<div class="entry-wall" style="left:${-seg.hw}px;width:${W}px;transform:translate3d(0,0,0) rotateY(180deg)">${h}</div>`;
}

let segEls = [];
let frames = [];

function buildWorld() {
  // La scène de 2046 : une image statique créée une fois, partagée par la verrière et les murs percés.
  initVista();
  initTextures();
  $('rig').innerHTML = SEGMENTS.map(segmentHTML).join('');
  segEls = Array.from(document.querySelectorAll('.seg'));
  floorTiles = Array.from(document.querySelectorAll('.floor[data-cx]'), (el) => ({ el, cx: Number(el.dataset.cx), cz: Number(el.dataset.cz) }));
  BAYS.forEach((bay, i) => { bay.el = document.querySelector(`.bay[data-bay="${i}"]`); });
  // Indexé par numéro d'œuvre (l'ordre du DOM n'est pas celui de la visite) : tableau ou podium.
  frames = [];
  document.querySelectorAll('.frame[data-idx], .podium[data-idx]').forEach((el) => { frames[Number(el.dataset.idx)] = el; });
}

function buildPlan() {
  const pt = ITEMS[PORTAL_IDX];
  let html = `<p class="plan-portal"><button type="button" class="plan-item" data-idx="${PORTAL_IDX}">Défi 2 : le tableau-portail est « ${esc(pt.title)} » (Salle ${SEGMENTS[pt.seg].num})</button></p>`;
  SEGMENTS.forEach((seg, s) => {
    const items = ITEMS.filter((it) => it.seg === s);
    html += `<section class="plan-room" style="--h:${seg.hue}">
      <h3><button type="button" class="plan-go" data-goto="${s}">${seg.kind === 'lobby' ? 'Hall d\'accueil' : `Salle ${seg.num} · ${esc(seg.name)}`}</button></h3>
      <ul>${items.map((it) => `<li><button type="button" class="plan-item" data-idx="${it.idx}">${it.year ? `<b>${it.year}</b> ` : ''}${esc(it.title)}</button></li>`).join('')}</ul>
    </section>`;
  });
  $('planList').innerHTML = html;

  $('minimap').innerHTML = SEGMENTS.map((seg, s) =>
    `<button type="button" class="mm-seg" data-goto="${s}" style="--h:${seg.hue};flex-grow:${seg.L}" aria-label="Aller : ${esc(seg.kind === 'lobby' ? seg.name : `Salle ${seg.num}, ${seg.name}`)}">${seg.kind === 'lobby' ? 'Hall' : seg.num}</button>`).join('')
    + '<span class="mm-dot" id="mmDot" aria-hidden="true"><span class="mm-arrow" id="mmArrow"></span></span>';
}

/* ═══════════════════════ 3. Caméra : ressort amorti ═══════════════════════ */

const cam = { x: 0, y: 0, z: START_Z, yaw: 0 };
/** Inclinaison de la tête (°) : positif = regarder vers le haut. Limitée à ±60°. */
let pitch = 0;
const setPitch = (p) => { pitch = Math.max(-60, Math.min(60, p)); };
const tgt = { x: 0, y: 0, z: START_Z, yaw: 0 };
const vel = { x: 0, y: 0, z: 0, yaw: 0 };
const SMOOTH = { x: 0.32, y: 0.32, z: 0.3, yaw: 0.26 };   // temps de lissage (s)
const MAXV = { x: 4000, y: 3000, z: 4200, yaw: 260 };    // vitesses max
let P = 700;                 // perspective CSS (px), proportionnelle à la hauteur d'écran
let walkDir = 0;             // -1 / 0 / +1 : reculer / avancer dans la direction du regard
let strafeDir = 0;           // -1 / 0 / +1 : pas de côté à gauche / à droite
let autoTravel = false;      // trajet automatique (plan, visite guidée) plutôt que marche libre
let turnDir = 0;             // -1 / 0 / +1 (← → maintenues)
let sprint = false;          // Maj maintenue : on court
let manual = true;           // commande directe (clavier, souris) : presque pas de lissage
let raf = 0;
let lastT = 0;
let bob = 0;
let bobAmp = 0;
let settleCb = null;
let curSeg = -1;
let demoBay = -1;            // travée cadrée par le Mode Démolition (-1 = visite)
let instantCam = false;      // réglage « Caméra instantanée » (accessibilité)
let rig;
/** Saut (Espace) : hauteur au-dessus du sol (px, vers le haut) et vitesse verticale. */
const jump = { y: 0, v: 0, land: 0 };
const JUMP_V = 760;          // vitesse au décollage (px/s) : ≈ 150 px de haut
const GRAVITY = 1900;        // px/s²

const clampZ = (z) => Math.max(MAX_Z, Math.min(MIN_Z, z));
/** Angle ramené dans ]-180, 180]. */
const wrap180 = (a) => a - 360 * Math.round(a / 360);
/** Équivalent de l'angle `a` le plus proche de `ref` : la tête tourne toujours par le plus court chemin. */
const nearAngle = (a, ref) => a + 360 * Math.round((ref - a) / 360);
/** Direction du couloir regardée : 0 = vers les salles, 180 = vers l'entrée. */
const heading = () => (Math.abs(wrap180(tgt.yaw)) > 90.5 ? 180 : 0);

/**
 * Marche libre avec collisions : murs latéraux (selon la largeur de la salle) et murs
 * de séparation, que l'on ne franchit que par l'embrasure de la porte. Si l'on bute
 * contre un mur, on glisse le long au lieu de s'arrêter net.
 */
function moveBy(dx, dz) {
  const ox = tgt.x;
  const oz = tgt.z;
  let x = ox + dx;
  let z = clampZ(oz + dz);
  for (let s = 1; s < SEGMENTS.length; s++) {
    const b = SEGMENTS[s].z0;
    const inNew = Math.abs(z - b) < DOOR_BAND;
    if (!inNew && (oz - b) * (z - b) > 0) continue;
    // Mur démoli : on passe sur toute la largeur de la salle la plus étroite.
    const half = gateOpen[s] ? Math.min(SEGMENTS[s - 1].hw, SEGMENTS[s].hw) - WALL_PAD : DOOR_HALF;
    if (Math.abs(oz - b) < DOOR_BAND) x = Math.max(-half, Math.min(half, x)); // dans l'embrasure
    else if (Math.abs(x) > half) z = oz > b ? b + DOOR_BAND : b - DOOR_BAND; // contre le mur
  }
  const hw = hwOf(segmentAt(z)) - WALL_PAD;
  x = Math.max(-hw, Math.min(hw, x));
  // Les podiums : on glisse autour, on ne passe pas au travers.
  for (const p of PODS) {
    const ddx = x - p.px, ddz = z - p.z;
    const d2 = ddx * ddx + ddz * ddz;
    if (d2 >= POD_R * POD_R) continue;
    const d = Math.sqrt(d2) || 1;
    x = Math.max(-hw, Math.min(hw, p.px + ddx / d * POD_R));
    // Coincé entre le podium et le mur : on reste du côté d'où l'on vient.
    const rx = x - p.px;
    if (rx * rx < POD_R * POD_R) {
      const side = Math.sign(oz - p.z) || Math.sign(ddz) || 1;
      z = p.z + side * Math.sqrt(POD_R * POD_R - rx * rx);
    }
  }
  tgt.x = Math.max(-hw, Math.min(hw, x));
  tgt.z = z;
}

/** Avance de `amount` px dans la direction du regard (négatif : recule). */
function moveForward(amount) {
  const a = tgt.yaw * DEG;
  moveBy(Math.sin(a) * amount, -Math.cos(a) * amount);
}

/**
 * Lissage critique (type « SmoothDamp ») : accélère et freine sans à-coup ni dépassement.
 * Écrit en place dans cam[k] et vel[k] : aucune allocation par frame.
 */
function damp(k, target, dt, smooth = SMOOTH[k]) {
  const omega = 2 / smooth;
  const x = omega * dt;
  const e = 1 / (1 + x + 0.48 * x * x + 0.235 * x * x * x);
  let change = cam[k] - target;
  const maxChange = MAXV[k] * smooth;
  change = Math.max(-maxChange, Math.min(maxChange, change));
  const t2 = cam[k] - change;
  const temp = (vel[k] + omega * change) * dt;
  vel[k] = (vel[k] - omega * temp) * e;
  let out = t2 + (change + temp) * e;
  if ((target - cam[k] > 0) === (out > target)) { out = target; vel[k] = 0; }
  cam[k] = out;
}

function setPerspective() {
  P = Math.round(window.innerHeight * 0.85);
  $('viewport').style.perspective = `${P}px`;
}

function applyCamera(bobY) {
  const a = cam.yaw * DEG;
  const x = cam.x + Math.sin(a) * impulse.f;
  const z = cam.z - Math.cos(a) * impulse.f;
  const roll = impulse.r ? `rotateZ(${impulse.r.toFixed(2)}deg) ` : '';
  const tf = `${roll}rotateX(${pitch.toFixed(2)}deg) rotateY(${cam.yaw.toFixed(3)}deg) translate3d(${(-x).toFixed(2)}px,${(-cam.y - bobY + jump.y).toFixed(2)}px,${(-z).toFixed(2)}px)`;
  // Le DOM suit toujours la caméra (clics et focus clavier) ; en mode WebGL il est invisible.
  rig.style.transform = `translateZ(${P}px) ${tf}`;
  if (glOn()) glv.render(tf, P);
}

/* Rendu WebGL (glview.js) : actif si le navigateur le permet, sinon le rendu CSS 3D d'origine. */
let glv = null;
const glOn = () => glv !== null && glv.mode === 'gl';
/** Contexte WebGL perdu : on continue la visite avec le rendu CSS 3D. */
function onGLLost() {
  if (!glv) return;
  console.warn('Contexte WebGL perdu : rendu CSS 3D utilisé.');
  glv.setMode('css');
  glv = null;
  if (!booting) { updateFloorTiles(true); applyCamera(0); }
}

function kick() {
  if (raf) return;
  lastT = performance.now();
  raf = requestAnimationFrame(tick);
}

/** Saute si l'on est au sol ; la caméra suit une parabole puis amortit la réception. */
function doJump() {
  if (jump.y > 0 || jump.v > 0 || mazeOpen || demoBay >= 0) return;
  jump.v = JUMP_V;
  jump.land = 0;
  if (state.focus >= 0 || state.tour.active) freeRoam();
  audio.play('jump');
  kick();
}

function updateJump(dt) {
  if (jump.v || jump.y > 0) {
    jump.v -= GRAVITY * dt;
    jump.y += jump.v * dt;
    if (jump.y <= 0) {
      jump.land = 1;           // réception : les genoux plient un instant
      jump.y = 0; jump.v = 0;
      audio.play('land');
    }
    return true;
  }
  if (jump.land > 0) {
    jump.land = Math.max(0, jump.land - dt * 5);
    jump.y = -12 * Math.sin(Math.PI * (1 - jump.land));   // creux de 12 px, en cloche
    return true;
  }
  jump.y = 0;
  return false;
}

function smoothstep(a, b, v) { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); }

function tick(now) {
  raf = 0;
  const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
  lastT = now;

  if (walkDir || strafeDir) {
    // Direction du regard pour avancer, perpendiculaire pour les pas de côté.
    const a = tgt.yaw * DEG;
    const k = WALK_SPEED * (sprint ? 2 : 1) * dt * (walkDir && strafeDir ? Math.SQRT1_2 : 1);
    moveBy((Math.sin(a) * walkDir + Math.cos(a) * strafeDir) * k, (-Math.cos(a) * walkDir + Math.sin(a) * strafeDir) * k);
  }
  if (turnDir) tgt.yaw += turnDir * TURN_SPEED * dt;

  if (instantCam) {
    Object.assign(cam, tgt);
    vel.x = vel.y = vel.z = vel.yaw = 0;
  } else {
    // Long trajet : on rejoint progressivement le milieu du couloir (pour passer les portes)
    // et on regarde dans le sens de la marche (vers le fond ou vers l'entrée) ;
    // le mélange est continu, donc sans à-coup.
    const w = demoBay >= 0 || !autoTravel ? 0 : smoothstep(450, 1100, Math.abs(tgt.z - cam.z));
    const travelYaw = nearAngle(tgt.z < cam.z ? 0 : 180, tgt.yaw);
    const m = manual && demoBay < 0 ? MANUAL_SMOOTH : undefined;
    damp('z', tgt.z, dt, m);
    damp('x', tgt.x * (1 - w), dt, m);
    damp('y', tgt.y * (1 - w), dt);
    // La tête suit la touche ou la souris (visée R) directement : ni inertie, ni glissade.
    if ((turnDir || mouseLook) && manual) { cam.yaw = tgt.yaw; vel.yaw = 0; }
    else damp('yaw', tgt.yaw + (travelYaw - tgt.yaw) * w, dt, m);
  }

  // Balancement de la marche, proportionnel à la vitesse.
  const walking = demoBay < 0 ? Math.min(1, Math.hypot(vel.x, vel.z) / (WALK_SPEED * 1.4)) : 0;
  bobAmp += (walking - bobAmp) * Math.min(1, dt * 6);
  bob += dt * 8.5 * (0.4 + walking);
  const striking = updateImpulse(now);
  const airborne = updateJump(dt);
  applyCamera(instantCam || reducedMotion.matches ? 0 : Math.sin(bob) * 3 * bobAmp);
  updateSegment();
  updateFloorTiles(false);
  updateMinimap();
  updateHint(false);

  // Étape intermédiaire presque atteinte : on file vers la suivante sans s'arrêter.
  if (route.length && Math.hypot(tgt.x - cam.x, tgt.z - cam.z) < 130) {
    const next = route.shift();
    tgt.x = next.x;
    tgt.z = next.z;
  }
  const settled = !striking && !airborne && !route.length && !walkDir && !strafeDir && !turnDir
    && Math.abs(tgt.z - cam.z) < 0.4 && Math.abs(tgt.x - cam.x) < 0.4
    && Math.abs(tgt.y - cam.y) < 0.4 && Math.abs(tgt.yaw - cam.yaw) < 0.03
    && Math.abs(vel.z) < 2 && Math.abs(vel.x) < 2 && Math.abs(vel.yaw) < 0.2;
  if (settled) {
    Object.assign(cam, tgt);
    vel.x = vel.y = vel.z = vel.yaw = 0;
    // Après plusieurs tours complets, on ramène l'angle dans ]-180, 180] (invisible à l'écran).
    const turns = 360 * Math.round(cam.yaw / 360);
    if (turns) { cam.yaw -= turns; tgt.yaw -= turns; }
    bobAmp = 0;
    applyCamera(0);
    updateHint(true);
    const cb = settleCb;
    settleCb = null;
    if (cb) cb();
    return; // plus de boucle : 0 % CPU à l'arrêt
  }
  raf = requestAnimationFrame(tick);
}

/** Le segment [a, b] passe-t-il à travers une vitrine ? */
function crossesPodium(ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1;
  for (const p of PODS) {
    const t = Math.max(0, Math.min(1, ((p.px - ax) * dx + (p.z - az) * dz) / l2));
    const ex = ax + dx * t - p.px, ez = az + dz * t - p.z;
    if (ex * ex + ez * ez < (POD_R - 15) * (POD_R - 15)) return true;
  }
  return false;
}
/** Profondeur à laquelle on peut rejoindre l'allée centrale depuis x sans frôler une vitrine. */
function aisleZ(z, x) {
  for (const p of PODS) {
    if (Math.sign(p.px) !== Math.sign(x) || Math.abs(x) < Math.abs(p.px) - POD_R) continue;
    if (Math.abs(p.z - z) < POD_R + 30) z = p.z + (z >= p.z ? 1 : -1) * (POD_R + 30);
  }
  return z;
}

// Trajet en plusieurs étapes : on rejoint l'allée centrale, on la longe, puis on va vers la cible.
// Les étapes s'enchaînent avant l'arrêt complet : le mouvement reste continu.
const route = [];
function moveTo({ x = 0, y = 0, z = tgt.z, yaw = 0 }, cb = null) {
  manual = false;
  z = clampZ(z);
  route.length = 0;
  if (demoBay < 0 && !instantCam && crossesPodium(cam.x, cam.z, x, z)) {
    if (Math.abs(cam.x) > POD_X - POD_R) route.push({ x: 0, z: aisleZ(cam.z, cam.x) });
    if (Math.abs(x) > POD_X - POD_R) route.push({ x: 0, z: aisleZ(z, x) });
  }
  route.push({ x, z });
  const first = route.shift();
  tgt.x = first.x; tgt.z = first.z; tgt.y = y; tgt.yaw = nearAngle(yaw, cam.yaw);
  autoTravel = true;
  settleCb = cb;
  kick();
}

function segmentAt(z) {
  for (let s = SEGMENTS.length - 1; s >= 0; s--) if (z <= SEGMENTS[s].z0) return s;
  return 0;
}

function cull() {
  segEls.forEach((el, i) => {
    // Visite : la salle courante et ses deux voisines (on voit la suivante par la porte,
    // la précédente en se retournant). Tout le reste est en display:none : rien à peindre.
    const peek = demoBay >= 0 && BAYS[demoBay].kind === 'door' ? (BAYS[demoBay].side === 'F' ? curSeg + 1 : curSeg - 1) : -9;
    // Salle voisine : seulement si l'on est à moins de 3 000 px de la porte commune
    // (au-delà, on ne la voit que de loin, par l'embrasure : un aplat suffit).
    const near = (i === curSeg + 1 && cam.z - SEGMENTS[i].z0 < 3000)
      || (i === curSeg - 1 && SEGMENTS[curSeg].z0 - cam.z < 3000);
    el.hidden = demoBay >= 0 ? i !== curSeg && i !== peek : i !== curSeg && !near;
    // Les nuages ne dérivent que dans la salle où l'on se trouve.
    el.classList.toggle('is-here', i === curSeg);
  });
}

/** Dalles de parquet : seules celles à moins de ~2 000 px du visiteur sont affichées.
 *  Recalculé seulement quand on change de case de 360 px : presque rien par image. */
let floorTiles = [];
let floorCell = '';
function updateFloorTiles(force) {
  // La case dépend aussi de l'orientation (pas de 30°) : on recalcule quand on tourne la tête.
  const cell = `${Math.round(cam.x / 360)},${Math.round(cam.z / 360)},${curSeg},${Math.round(cam.yaw / 30)}`;
  if (!force && cell === floorCell) return;
  floorCell = cell;
  if (curSeg >= 0) cull();   // la salle voisine apparaît quand on approche de la porte
  if (glv) return;           // WebGL : sol d'un seul tenant, vitrines toujours complètes
  const R2 = 1700 * 1700;
  // Direction du regard : ce qui est nettement derrière le visiteur n'est pas dessiné du tout
  // (le navigateur ne fait aucun « frustum culling » en CSS 3D : chaque plan coûte, même hors champ).
  const fx = Math.sin(cam.yaw * DEG), fz = -Math.cos(cam.yaw * DEG);
  const behind = (dx, dz, d, minD) => d > minD && (dx * fx + dz * fz) < -0.4 * d;
  for (const t of floorTiles) {
    const dx = t.cx - cam.x, dz = t.cz - cam.z;
    const d2 = dx * dx + dz * dz;
    const near = d2 < R2 && !behind(dx, dz, Math.sqrt(d2), 1100);
    if (t.el.hidden === near) t.el.hidden = !near;
    // Fondu vers l'aplat lointain (même teinte moyenne) : la limite du parquet ne se voit pas.
    const op = near ? String(Math.round(10 * (1 - smoothstep(1050, 1700, Math.sqrt(d2)))) / 10) : '';
    if (t.op !== op) { t.op = op; t.el.style.opacity = op === '1' ? '' : op; }
  }
  // Vitrines lointaines : l'objet est « aplati » en une seule image et le verre masqué.
  // Le GPU n'a plus à trier des dizaines de faces qui se croisent pour un objet minuscule.
  const F2 = POD_FAR * POD_FAR;
  for (const p of PODS) {
    const el = frames[p.idx];
    if (!el) continue;
    const dx = p.px - cam.x, dz = p.z - cam.z;
    const d2 = dx * dx + dz * dz;
    const focused = state.focus === p.idx;
    const far = d2 > F2 && !focused;
    // Vitrine derrière soi ou au bout d'une longue salle : retirée du rendu (≈ 50 faces 3D de moins chacune).
    const off = !focused && demoBay < 0 && (d2 > POD_OFF * POD_OFF || behind(dx, dz, Math.sqrt(d2), 700));
    if (el.classList.contains('is-far') !== far) el.classList.toggle('is-far', far);
    if (el.classList.contains('is-off') !== off) el.classList.toggle('is-off', off);
  }
}

function updateSegment() {
  const s = segmentAt(cam.z);
  if (s === curSeg) return;
  const first = curSeg < 0;
  curSeg = s;
  cull();
  const seg = SEGMENTS[s];
  $('whereKicker').textContent = seg.kind === 'lobby' ? 'Vous êtes dans le' : `Salle ${seg.num} ·`;
  $('whereName').textContent = seg.name;
  document.querySelectorAll('.mm-seg').forEach((b, i) => b.classList.toggle('is-here', i === s));
  if (first) return;
  audio.play('door');
  if (seg.kind === 'room' && state.focus < 0 && !state.tour.active && !breaker.isPlaying()) {
    const dmg = damageOfSegment(s);
    say(`Salle ${seg.num}, ${seg.name}. ${seg.room.intro}${dmg > 0.02 ? ` Bon, par contre ${Math.round(dmg * 100)} % des murs sont par terre. Quelqu'un s'est défoulé.` : ''}`);
  }
}

let mmDot, mmArrow;
let mmLeft = '';
let mmRot = '';
function updateMinimap() {
  // Écrit dans le DOM seulement si l'affichage change (pas d'invalidation de style à chaque image).
  const l = `${(Math.min(1, Math.max(0, -cam.z / TOTAL_L)) * 100).toFixed(1)}%`;
  const r = `rotate(${Math.round(cam.yaw)}deg)`;
  if (l !== mmLeft) mmDot.style.left = mmLeft = l;
  if (r !== mmRot) mmArrow.style.transform = mmRot = r;
}

/* ═══════════════════════ 4. S'approcher des œuvres ═══════════════════════ */

const state = {
  focus: -1,
  textStep: 1,
  voice: false,
  tour: { active: false, step: -1, auto: false, timer: 0 },
  speakTimer: 0,
};

/** Position de caméra pour regarder un objet de face, cartel à côté. */
function viewFor(it) {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const wide = vw >= 900;
  const s = (wide ? 0.4 : 0.32) * vh / 240;
  const d = P / s;
  const off = wide ? 0.2 * vw / s : 0;
  const y = -HALF_H + ITEM_CENTER_Y + (wide ? 20 : -0.1 * vh / s);
  const hw = hwOf(it.seg);
  if (it.podium) {
    // Objet en volume : on le regarde d'un peu plus loin, centré sur la vitrine.
    const sp = (wide ? 0.5 : 0.4) * vh / 330;
    const dp = P / sp;
    const offp = wide ? 0.2 * vw / sp : 0;
    const yp = HALF_H - 300 + (wide ? 10 : -0.1 * vh / sp);
    return it.side === 'R' ? { x: it.px - dp, y: yp, z: it.z + offp, yaw: 90 } : { x: it.px + dp, y: yp, z: it.z - offp, yaw: -90 };
  }
  if (it.side === 'R') return { x: hw - d, y, z: it.z + off, yaw: 90 };
  return { x: -hw + d, y, z: it.z - off, yaw: -90 };
}

function approach(idx, { speak = false } = {}) {
  const it = ITEMS[idx];
  if (!it) return;
  state.focus = idx;
  frames.forEach((f, i) => { if (f) f.classList.toggle('is-focus', i === idx); });
  moveTo(viewFor(it));
  showPanel(it);
  if (idx === PORTAL_IDX) say(`Celui-là, « ${it.title} », il brille bizarrement. C'est une porte. Cliquez sur « Entrer dans le tableau » et vous tombez dans le labyrinthe des inventions. Bonne chance.`);
  else if (speak) say(it.guide || it.text);
  audio.play('ui');
}

function releaseFocus() {
  if (state.focus < 0) return;
  state.focus = -1;
  frames.forEach((f) => { if (f) f.classList.remove('is-focus'); });
  $('panel').hidden = true;
  updateHint(true);
}

function itemCondition(it) {
  const f = frames[it.idx];
  if (it.podium) {
    if (f.classList.contains('is-toppled')) return { cls: 'lost', text: "Vitrine pulvérisée, objet renversé au pied du socle. « Restaurer » remet tout en place." };
    if (f.classList.contains('is-shattered')) return { cls: 'bad', text: "Vitrine brisée : l'alarme clignote et l'objet vacille sur son socle." };
    if (f.classList.contains('pc-1')) return { cls: 'warn', text: 'Verre de la vitrine fêlé.' };
    return null;
  }
  if (f.classList.contains('is-broken')) return { cls: 'lost', text: "Œuvre détruite pendant le Mode Démolition. Seule reste la trace du cadre au mur : restaurez la ligne temporelle pour la retrouver." };
  if (f.classList.contains('crack-2')) return { cls: 'bad', text: 'Œuvre gravement fissurée : un coup de plus et elle tombe.' };
  if (f.classList.contains('crack-1')) return { cls: 'warn', text: 'Cadre fissuré et décroché de travers.' };
  return null;
}

/* ═══════════════ 4 bis. Coups de poing et de pied dans les vitrines ═══════════════
 * F (ou le bouton « Poing ») : 1 point de dégât, portée courte, coup rapide.
 * G (ou « Pied ») : 2 points, un peu plus de portée, plus lent.
 * Dégâts cumulés par podium : 1 verre fêlé · 2 très fêlé · 3 la vitrine vole en éclats
 * · 4-5 l'objet vacille · 6 il tombe au sol · 9 le socle se fend. Tout reste
 * jusqu'à « Restaurer ». Aucun coût au repos : tout est déclenché par un coup.
 */
const STRIKES = {
  punch: { dmg: 1, cool: 360, label: 'Coup de poing' },
  kick: { dmg: 2, cool: 560, label: 'Coup de pied' },
};
const CONTACT_MS = { punch: 165, kick: 280 };   // instant où le coup touche (synchro avec l'animation CSS)
const STRIKE_STAND = 450;    // distance de garde au centre du podium
const POD_DMG = new Uint8Array(ITEMS.length);
let podsHit = 0;             // podiums abîmés (pour afficher « Restaurer »)
let wallsHit = 0;            // dégâts de la démolition (compteur du casse-briques)
let strikeReady = 0;
let joltFlip = false;
const syncRestore = () => { $('restoreBtn').hidden = wallsHit === 0 && podsHit === 0; };

/** Podium le plus en face du regard (cône de ±38°), à moins de `maxD` px. */
function podInFront(maxD, from = tgt) {
  const a = from.yaw * DEG, fx = Math.sin(a), fz = -Math.cos(a);
  const cosMax = Math.cos(38 * DEG);
  let best = null, bestScore = Infinity;
  for (const p of PODS) {
    const dx = p.px - from.x, dz = p.z - from.z;
    const d = Math.hypot(dx, dz) || 1;
    if (d > maxD) continue;
    const c = (dx * fx + dz * fz) / d;
    if (c < cosMax) continue;
    const score = d * (2.2 - c);
    if (score < bestScore) { bestScore = score; best = p; }
  }
  return best;
}

/** Bras ou jambe à l'écran (vue subjective), puis petite secousse de la caméra. */
function swing(kind) {
  const el = $('strike');
  el.classList.remove('is-punch', 'is-kick', 'is-left');
  void el.offsetWidth;                                   // relance l'animation
  joltFlip = !joltFlip;
  el.classList.add(kind === 'kick' ? 'is-kick' : 'is-punch');
  if (kind === 'punch' && joltFlip) el.classList.add('is-left');
  // Le corps suit le geste : la caméra recule (élan), plonge en avant, puis revient.
  if (!reducedMotion.matches && !instantCam) {
    impulse.t0 = performance.now();
    impulse.kind = kind;
    impulse.side = joltFlip ? 1 : -1;
    kick();
  }
}

/** Contact : éclair d'impact au centre de l'écran et secousse de la scène. */
const IMPACT_WORDS = { punch: ['POW !', 'PAF !', 'BIM !', 'VLAN !'], kick: ['BAM !', 'BOUM !', 'KRAK !'] };
function impactFx(kind) {
  const fx = $('impact');
  fx.classList.remove('is-on', 'is-big');
  void fx.offsetWidth;
  // Onomatopée et inclinaison au hasard : deux coups de suite ne se ressemblent pas.
  const words = kind === 'kick' ? IMPACT_WORDS.kick : IMPACT_WORDS.punch;
  const word = words[Math.floor(Math.random() * words.length)];
  $('impactWord').textContent = word;
  $('impactWord').previousElementSibling.textContent = word;   // ombre portée de l'onomatopée
  fx.style.setProperty('--tilt', `${(Math.random() * 30 - 15).toFixed(1)}deg`);
  fx.classList.add('is-on');
  if (kind === 'kick') fx.classList.add('is-big');
  if (!reducedMotion.matches) {
    const vp = $('viewport');
    vp.classList.remove('shake-a', 'shake-b');
    void vp.offsetWidth;
    vp.classList.add(joltFlip ? 'shake-a' : 'shake-b');
  }
}

/** Élan de la caméra pendant un coup : avant/arrière et roulis, la hauteur du regard ne bouge pas. */
const IMPULSE_MS = { punch: 340, kick: 520 };
const impulse = { t0: -1e9, kind: 'punch', side: 1, f: 0, r: 0 };
function updateImpulse(now) {
  const dur = IMPULSE_MS[impulse.kind];
  const t = (now - impulse.t0) / dur;
  if (t < 0 || t >= 1) { impulse.f = impulse.r = 0; return false; }
  const c = CONTACT_MS[impulse.kind] / dur;
  const big = impulse.kind === 'kick' ? 1.5 : 1;
  // élan en arrière jusqu'à 25 %, détente jusqu'au contact, retour amorti
  impulse.f = t < 0.25 ? -22 * big * (t / 0.25)
    : t < c ? -22 * big + (70 * big) * ((t - 0.25) / (c - 0.25)) ** 2
    : 48 * big * (1 - (t - c) / (1 - c)) ** 2;
  impulse.r = impulse.side * (impulse.kind === 'kick' ? 3.2 : 1.6) * Math.sin(Math.PI * t);
  return true;
}

/** Des éclats de verre jaillissent de la vitrine et retombent autour du socle. */
function shatterGlass(el) {
  const { H, VW, VH } = POD_DIM;
  const box = document.createElement('b');
  box.className = 'g pod-shards';
  const still = reducedMotion.matches || document.documentElement.classList.contains('still');
  const shards = [];
  for (let i = 0; i < 16; i++) {
    const side = i % 4;
    const u = (Math.random() - 0.5) * VW * 0.8;
    const y0 = -H - 20 - Math.random() * (VH - 40);
    const sx = side === 0 ? u : side === 1 ? -u : side === 2 ? VW / 2 : -VW / 2;
    const sz = side === 0 ? VW / 2 : side === 1 ? -VW / 2 : u;
    const ang = Math.atan2(sz, sx) + (Math.random() - 0.5) * 0.9;
    const rad = 120 + Math.random() * 150;
    const w = 18 + Math.random() * 40, h = 16 + Math.random() * 46;
    const sh = document.createElement('i');
    sh.className = 'f shard';
    sh.style.cssText = `width:${w | 0}px;height:${h | 0}px;margin:${-h / 2 | 0}px 0 0 ${-w / 2 | 0}px;clip-path:polygon(${Math.random() * 40 | 0}% 0,100% ${Math.random() * 50 | 0}%,${60 + Math.random() * 40 | 0}% 100%,0 ${50 + Math.random() * 50 | 0}%)`;
    const end = `translate3d(${(Math.cos(ang) * rad) | 0}px,-1.5px,${(Math.sin(ang) * rad) | 0}px) rotateX(90deg) rotateZ(${Math.random() * 360 | 0}deg)`;
    sh.style.transform = still ? end : `translate3d(${sx | 0}px,${y0 | 0}px,${sz | 0}px) rotateY(${side < 2 ? 0 : 90}deg)`;
    sh.style.transitionDelay = `${(Math.random() * 60) | 0}ms`;
    shards.push([sh, end]);
    box.appendChild(sh);
  }
  el.querySelector('.pod-in').appendChild(box);
  if (!still) {
    void box.offsetWidth;
    for (const [sh, end] of shards) sh.style.transform = end;
  }
}

/** Applique un coup au podium p. */
function hitPodium(p, kind) {
  const el = frames[p.idx];
  const before = POD_DMG[p.idx];
  const after = Math.min(12, before + STRIKES[kind].dmg);
  POD_DMG[p.idx] = after;
  if (before === 0) podsHit++;
  el.classList.toggle('pc-1', after >= 1);
  el.classList.toggle('pc-2', after >= 2);
  el.classList.toggle('is-loose', after >= 4);
  el.classList.toggle('is-wrecked', after >= 9);
  // secousse du podium (alternée pour pouvoir la relancer à chaque coup)
  el.classList.remove('jolt-a', 'jolt-b');
  void el.offsetWidth;
  el.classList.add(joltFlip ? 'jolt-a' : 'jolt-b');
  if (before < 3 && after >= 3) {
    el.classList.add('is-shattered');
    shatterGlass(el);
    audio.play('shatter');
    announce(`La vitrine de « ${p.title} » a volé en éclats.`);
  } else if (before < 6 && after >= 6) {
    el.classList.add('is-toppled');
    audio.play('collapse');
    announce(`« ${p.title} » est par terre.`);
  } else if (after >= 9 && before < 9) {
    audio.play('stone');
    announce('Le socle est fendu.');
  } else {
    audio.play(before < 3 ? 'crack' : 'punch');
  }
  if (state.focus === p.idx) showPanel(p);
  syncRestore();
  updateHint(true);
}

/** Frapper : si une vitrine est assez proche devant soi, on s'avance d'un pas et on frappe. */
function strike(kind) {
  if (mazeOpen || demoBay >= 0 || breaker.isPlaying()) return;
  const now = performance.now();
  if (now < strikeReady) return;
  strikeReady = now + STRIKES[kind].cool;
  // Vue rapprochée d'un objet : c'est lui que l'on vise ; sinon la vitrine devant soi.
  const p = state.focus >= 0 && ITEMS[state.focus].podium ? ITEMS[state.focus] : podInFront(1000);
  const still = reducedMotion.matches;
  swing(kind);
  audio.play('swoosh');
  if (!p) return;                // coup dans le vide : le geste seul
  // Fente : on se met en garde face à la vitrine (assez loin pour voir socle, verre et sol).
  freeRoam();
  const dx = p.px - tgt.x, dz = p.z - tgt.z;
  const d = Math.hypot(dx, dz) || 1;
  moveBy(-dx / d * STRIKE_STAND + p.px - tgt.x, -dz / d * STRIKE_STAND + p.z - tgt.z);
  tgt.yaw = nearAngle(Math.atan2(dx, -dz) / DEG, cam.yaw);
  kick();
  // Les dégâts tombent au moment où le poing (ou la botte) touche, pas avant.
  setTimeout(() => { impactFx(kind); hitPodium(p, kind); }, still ? 0 : CONTACT_MS[kind]);
}

function clearPodiums() {
  POD_DMG.fill(0);
  podsHit = 0;
  for (const p of PODS) {
    const el = frames[p.idx];
    el.classList.remove('pc-1', 'pc-2', 'is-shattered', 'is-loose', 'is-toppled', 'is-wrecked', 'jolt-a', 'jolt-b');
    const sh = el.querySelector('.pod-shards');
    if (sh) sh.remove();
  }
}

/* Viseur et aide contextuelle : ce que l'on peut faire avec ce que l'on regarde. */
let hintAt = 0;
let hintText = null;
function updateHint(force = false) {
  const now = performance.now();
  if (!force && now - hintAt < 140) return;
  hintAt = now;
  let text = '';
  let target = false;
  if (demoBay < 0 && !mazeOpen && $('panel').hidden && !(breaker && breaker.isPlaying())) {
    const p = state.focus >= 0 && ITEMS[state.focus].podium ? ITEMS[state.focus] : podInFront(1000, cam);
    if (p) {
      const dmg = POD_DMG[p.idx];
      target = Math.hypot(p.px - cam.x, p.z - cam.z) <= 1000;
      text = dmg >= 6 ? `« ${esc(p.title)} » est à terre · <kbd>F</kbd> <kbd>G</kbd> pour achever le socle`
        : `<kbd>F</kbd> poing · <kbd>G</kbd> pied · <kbd>Clic</kbd> examiner « ${esc(p.title)} »`;
    } else if (state.focus < 0) {
      const fwd = cam.yaw * DEG;
      const ahead = ITEMS.find((it) => !it.podium && Math.abs(it.z - (cam.z - Math.cos(fwd) * 600)) < 420 && it.seg === curSeg
        && (it.side === 'R' ? Math.sin(fwd) > 0.5 : Math.sin(fwd) < -0.5));
      if (ahead) text = `<kbd>Clic</kbd> regarder « ${esc(ahead.title)} »`;
    }
  }
  if (text !== hintText) {
    hintText = text;
    const h = $('ctxHint');
    h.innerHTML = text;
    h.hidden = !text;
  }
  $('crosshair').classList.toggle('is-target', target);
}

function showPanel(it) {
  $('panelYear').textContent = it.year ? String(it.year) : 'Hall';
  $('panelKind').textContent = it.type === 'work' ? KIND_LABELS[it.kind] : "Panneau d'accueil";
  $('panelKind').dataset.kind = it.kind || 'panel';
  $('panelEph').hidden = !it.ephemeral;
  $('panelTitle').textContent = it.title;
  const seg = SEGMENTS[it.seg];
  $('panelRoom').textContent = (seg.kind === 'lobby' ? "Hall d'accueil" : `Salle ${seg.num} · ${seg.name}`) + (it.by ? ` · Inventeur : ${it.by}` : '');
  $('panelEnter').hidden = it.idx !== PORTAL_IDX;
  $('panelText').textContent = it.text;
  const cond = itemCondition(it);
  $('panelState').hidden = !cond;
  if (cond) { $('panelState').textContent = cond.text; $('panelState').dataset.level = cond.cls; }
  $('panelListen').hidden = it.type !== 'work';
  $('panelPrev').disabled = it.idx === 0;
  $('panelNext').disabled = it.idx === ITEMS.length - 1;
  $('panel').hidden = false;
  updateHint(true);
}

/** Revenir au centre du couloir en gardant la direction du regard. */
function stepBack() {
  if (state.focus >= 0) {
    const it = ITEMS[state.focus];
    releaseFocus();
    moveTo({ z: it.z, yaw: it.side === 'L' ? -90 : 90 });
  } else {
    moveTo({ z: tgt.z, yaw: heading() });
  }
}

function walkToSegment(s) {
  if (state.tour.active) endTour(true);
  releaseFocus();
  const seg = SEGMENTS[s];
  moveTo({ z: s === 0 ? START_Z : seg.z0 - 300, yaw: 0 });
}

/** Reprendre la marche libre là où l'on est (après avoir regardé une œuvre de près). */
function freeRoam() {
  if (state.tour.active) endTour(true);
  releaseFocus();
  tgt.y = 0;
  autoTravel = false;
  settleCb = null;
  route.length = 0;
  manual = true;
  moveBy(0, 0);                // ramène dans la zone praticable si besoin
}

function look(delta) {
  freeRoam();
  const base = Math.round(tgt.yaw / 45) * 45;
  tgt.yaw = base + delta;      // rotation libre : on peut faire un tour complet
  kick();
}

/** Demi-tour : la tête pivote de 180° en douceur, par le ressort de la caméra. */
function uTurn() {
  freeRoam();
  walkDir = 0;
  strafeDir = 0;
  tgt.yaw = Math.round(tgt.yaw / 45) * 45 + 180;
  manual = false;              // le demi-tour reste un pivot doux
  kick();
  announce(heading() ? "Demi-tour : vous regardez vers l'entrée." : 'Demi-tour : vous regardez vers les salles.');
}

/** Marche libre : on avance là où l'on regarde (+1) ou on recule (-1). */
function startWalking(dir) {
  freeRoam();
  walkDir = dir;
  kick();
}

/** Pas de côté : -1 à gauche, +1 à droite, sans tourner la tête. */
/** Tourner la tête tant que la touche est maintenue ; on s'arrête net en la relâchant. */
function startTurn(dir) {
  freeRoam();
  turnDir = dir;
  kick();
}
/** On lâche la touche : quelques centimètres d'amorti, pas de glissade. */
function stopWalking() {
  walkDir = 0;
  strafeDir = 0;
  tgt.x = cam.x + (tgt.x - cam.x) * 0.25;
  tgt.z = cam.z + (tgt.z - cam.z) * 0.25;
  kick();
}
function stopTurn() {
  if (!turnDir) return;
  turnDir = 0;
  tgt.yaw = cam.yaw;           // pas d'élan : l'image s'arrête là où l'on a lâché
  vel.yaw = 0;
  kick();
}

/* ═══════════════════════ 5. Axel, le guide ═══════════════════════ */

let srToggle = false;
function announce(msg) {
  srToggle = !srToggle;
  $('srLive').textContent = msg + (srToggle ? ' ' : '');
}

function say(text) {
  $('bubble').textContent = text;
  const cur = $('curator');
  cur.classList.add('is-speaking');
  clearTimeout(state.speakTimer);
  state.speakTimer = setTimeout(() => cur.classList.remove('is-speaking'), Math.min(8000, 900 + text.length * 34));
  if (state.voice && 'speechSynthesis' in window) {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'fr-FR';
    // Axel : une voix masculine française si le système en propose une.
    const v = speechSynthesis.getVoices().filter((x) => x.lang.startsWith('fr'));
    const male = v.find((x) => /paul|thomas|henri|claude|nicolas|mathieu|male|homme/i.test(x.name));
    if (male || v[0]) u.voice = male || v[0];
    u.rate = 1.05;
    u.pitch = 0.95;
    speechSynthesis.speak(u);
  }
}

function startTour() {
  const t = state.tour;
  t.active = true;
  t.step = -1;
  $('tour').hidden = false;
  $('tourBtn').setAttribute('aria-pressed', 'true');
  setGuideOpen(true);
  renderTourStep();
  $('tourNext').focus();
}

function endTour(silent = false) {
  const t = state.tour;
  if (!t.active) return;
  t.active = false;
  setAuto(false);
  $('tour').hidden = true;
  $('tourBtn').setAttribute('aria-pressed', 'false');
  if (!silent) { say(TOUR.welcome); announce('Visite guidée terminée.'); }
}

function goTourStep(delta) {
  const t = state.tour;
  t.step = Math.max(-1, Math.min(TOUR_ORDER.length, t.step + delta));
  renderTourStep();
}

function renderTourStep() {
  const t = state.tour;
  const n = TOUR_ORDER.length;
  $('tourPrev').disabled = t.step <= -1;
  $('tourNext').disabled = t.step >= n;
  if (t.step === -1) {
    say(TOUR.intro);
    $('tourStep').textContent = `Introduction · ${n} œuvres de 2006 à 2046`;
  } else if (t.step === n) {
    releaseFocus();
    moveTo({ z: MAX_Z, yaw: 0 });
    say(TOUR.outro);
    $('tourStep').textContent = 'Fin de la visite';
    setAuto(false);
  } else {
    const it = TOUR_ORDER[t.step];
    approach(it.idx);
    const seg = SEGMENTS[it.seg];
    const cond = itemCondition(it);
    say(`${it.year}, salle ${seg.num}. « ${it.title} ». ${cond && cond.cls === 'lost' ? "Enfin, elle était là avant que quelqu'un casse le mur. " : ''}${it.guide}`);
    $('tourStep').textContent = `Étape ${t.step + 1} / ${n} · ${it.year}`;
  }
  $('tourBar').style.transform = `scaleX(${((t.step + 1) / (n + 1)).toFixed(3)})`;
  scheduleAuto();
}

function setAuto(on) {
  state.tour.auto = on;
  $('tourAuto').setAttribute('aria-pressed', String(on));
  clearTimeout(state.tour.timer);
  if (on) scheduleAuto();
}

function scheduleAuto() {
  const t = state.tour;
  clearTimeout(t.timer);
  if (!t.active || !t.auto || t.step >= TOUR_ORDER.length) return;
  t.timer = setTimeout(() => goTourStep(1), Math.max(6500, $('bubble').textContent.length * 58));
}

function setGuideOpen(open) {
  $('guide').classList.toggle('is-collapsed', !open);
  $('guideToggle').setAttribute('aria-expanded', String(open));
  $('guideToggle').setAttribute('aria-label', open ? "Replier l'audioguide" : "Déplier l'audioguide");
  $('guideToggle').textContent = open ? '–' : '+';
}

/* ═══════════════════════ 6. Accessibilité, menus ═══════════════════════ */

function setContrast(on, persist = true) {
  document.documentElement.classList.toggle('hc', on);
  $('contrastBtn').setAttribute('aria-pressed', String(on));
  if (persist) store.set('musee.hc', on);
  if (glv && !booting) glv.rebake(SEGMENTS.map((_, i) => i));
}

function setTextStep(step) {
  state.textStep = Math.max(0, Math.min(TEXT_STEPS.length - 1, step));
  const scale = TEXT_STEPS[state.textStep];
  document.documentElement.style.setProperty('--text-scale', String(scale));
  $('textSizeValue').textContent = `${Math.round(scale * 100)} %`;
  $('textDown').disabled = state.textStep === 0;
  $('textUp').disabled = state.textStep === TEXT_STEPS.length - 1;
  store.set('musee.text', state.textStep);
}

function renderSound() {
  const m = audio.isMuted();
  $('muteBtn').setAttribute('aria-pressed', String(!m));
  $('muteBtn').textContent = m ? 'Bruitages : coupés' : 'Bruitages : activés';
  const on = audio.isMusicOn();
  $('musicBtn').setAttribute('aria-pressed', String(on));
  $('musicBtn').textContent = on ? 'Musique : activée' : 'Musique : coupée';
}

function setVoice(on) {
  state.voice = on && 'speechSynthesis' in window;
  $('voiceBtn').setAttribute('aria-pressed', String(state.voice));
  $('voiceBtn').textContent = state.voice ? 'Audioguide vocal : activé' : 'Audioguide vocal : coupé';
  if (!state.voice && 'speechSynthesis' in window) speechSynthesis.cancel();
  store.set('musee.voice', state.voice);
}

/** Caméra fluide (défaut) ou instantanée. Si le système demande moins d'animations,
 *  la caméra reste fluide mais sans balancement de marche ni secousse. */
function setInstantCam(on) {
  instantCam = on;
  document.documentElement.classList.toggle('still', on);
  $('motionBtn').setAttribute('aria-pressed', String(on));
  $('motionBtn').textContent = on ? 'Caméra : instantanée' : 'Caméra : fluide';
  store.set('musee.instant', on);
}

function togglePopover(btnId, popId, force) {
  const pop = $(popId);
  const open = force ?? pop.hidden;
  pop.hidden = !open;
  $(btnId).setAttribute('aria-expanded', String(open));
  return open;
}

/* ═══════════════════════ 7. Moniteur RAM ═══════════════════════ */

/** Clignement des yeux d'Axel : une classe posée 140 ms toutes les 4 à 7 s,
 *  au lieu d'une animation CSS infinie qui redessinerait le personnage à chaque image. */
function startBlink() {
  const eyes = document.querySelector('.cur-eyes');
  const blink = () => {
    if (!document.hidden) {
      eyes.classList.add('is-blink');
      setTimeout(() => eyes.classList.remove('is-blink'), 140);
    }
    setTimeout(blink, 4000 + Math.random() * 3000);
  };
  setTimeout(blink, 4000);
}

function startRamMonitor() {
  const nodes = document.getElementsByTagName('*');
  const mem = performance.memory;
  let timer = 0;
  const tickRam = () => {
    if (mem && mem.usedJSHeapSize) {
      const used = mem.usedJSHeapSize / 1048576;
      $('ramValue').textContent = `RAM JS : ${used.toFixed(1)} Mo / ${RAM_BUDGET_MB} Mo`;
      $('ramBar').style.transform = `scaleX(${Math.min(1, used / RAM_BUDGET_MB).toFixed(3)})`;
    } else {
      $('ramValue').textContent = `RAM : non exposée · ${nodes.length} nœuds DOM`;
    }
  };
  const run = () => { clearInterval(timer); tickRam(); timer = setInterval(tickRam, 2000); };
  document.addEventListener('visibilitychange', () => { if (document.hidden) clearInterval(timer); else run(); });
  run();
}

/* ═══════════════════════ 8. Dégâts persistants et Mode Démolition ═══════════════════════ */

/** Part détruite de chaque travée (0 → 1), tenue à jour par le jeu. */
const bayDamage = new Float32Array(BAYS.length);

function damageOfSegment(s) {
  let sum = 0;
  let n = 0;
  BAYS.forEach((b, i) => { if (b.seg === s) { sum += bayDamage[i]; n++; } });
  return n ? sum / n : 0;
}

/** Vue sur 2046 derrière une travée trouée (créée seulement si nécessaire). */
function ensureVista(i) {
  const bay = BAYS[i];
  if (bay.kind === 'door') {
    // Un mur de porte plus large que la salle voisine : sur ses côtés, on voit dehors.
    const wide = bay.B > BAYS[bay.twin].B ? bay : BAYS[bay.twin];
    if (wide.vista || wide.B <= BAYS[wide.twin].B) return;
    const inner = BAYS[wide.twin].B / 2;
    const dz = wide.side === 'F' ? -40 : 40;
    const wrap = document.createElement('div');
    wrap.className = 'vista-wrap';
    for (const sgn of [-1, 1]) {
      const v = document.createElement('div');
      v.className = 'vista';
      const w = wide.B / 2 - inner + 700;
      v.style.cssText = `width:${w}px;left:${-w / 2}px;transform:translate3d(${sgn * (inner + w / 2)}px,-40px,${wide.zc + dz}px)${wide.side === 'F' ? '' : ' rotateY(180deg)'}`;
      v.innerHTML = vista2046(BAYS.indexOf(wide) * 530 + (sgn > 0 ? 900 : 0), w);
      wrap.appendChild(v);
    }
    segEls[wide.seg].appendChild(wrap);
    wide.vista = wrap;
    return;
  }
  if (bay.vista) return;
  const v = document.createElement('div');
  v.className = 'vista';
  const hw = hwOf(bay.seg);
  const x = bay.side === 'L' ? -hw - 220 : hw + 220;
  const w = bay.B + 520;
  v.classList.add('vista--side');
  v.style.cssText = `width:${w}px;left:${-w / 2}px;transform:translate3d(${x}px,-40px,${bay.zc}px) rotateY(${bay.side === 'L' ? 90 : -90}deg)`;
  v.innerHTML = vista2046(i * 530, w);
  segEls[bay.seg].appendChild(v);
  bay.vista = v;
}

/** Gravats au pied d'une travée : plus il y a de dégâts, plus le tas est gros. */
function ensureRubble(i, level) {
  const bay = BAYS[i];
  if (!bay.rubble) {
    const r = document.createElement('div');
    r.className = 'rubble';
    if (bay.kind === 'door') {
      // Au pied du mur de porte, du côté du joueur, en travers du couloir.
      const z = bay.zc + (bay.side === 'F' ? 75 : -75);
      r.style.cssText = `height:${bay.B}px;top:${-bay.B / 2}px;transform:translate3d(0,${HALF_H - 1}px,${z}px) rotateX(90deg) rotateZ(${bay.side === 'F' ? -90 : 90}deg)`;
    } else {
      const x = bay.side === 'L' ? -hwOf(bay.seg) + 75 : hwOf(bay.seg) - 75;
      r.style.cssText = `height:${bay.B}px;top:${-bay.B / 2}px;transform:translate3d(${x}px,${HALF_H - 1}px,${bay.zc}px) rotateX(90deg)${bay.side === 'R' ? ' rotateZ(180deg)' : ''}`;
    }
    segEls[bay.seg].appendChild(r);
    bay.rubble = r;
  }
  bay.rubble.dataset.level = String(level);
}

function onBayDamage(i, ratio, hole) {
  bayDamage[i] = ratio;
  // Derrière un mur de porte, on voit la salle voisine (et dehors sur les côtés d'un mur plus large).
  if (hole && (BAYS[i].kind !== 'door' || BAYS[i].B !== BAYS[BAYS[i].twin].B)) ensureVista(i);
  ensureRubble(i, ratio > 0.6 ? 3 : ratio > 0.25 ? 2 : 1);
  BAYS[i].el.classList.toggle('is-damaged', ratio > 0);
}

function clearDamage() {
  bayDamage.fill(0);
  for (const bay of BAYS) {
    if (bay.vista) { bay.vista.remove(); bay.vista = null; }
    if (bay.rubble) { bay.rubble.remove(); bay.rubble = null; }
    bay.el.classList.remove('is-damaged', 'is-breached');
  }
  document.querySelectorAll('.rim-t, .rim-b, .rim-l, .rim-r').forEach((el) => el.classList.remove(...RIMS));
  document.querySelectorAll('.frame.is-gone').forEach((el) => el.classList.remove('is-gone'));
  gateOpen.fill(0);
  clearPodiums();
  if (glv && demoBay < 0) glv.rebake(SEGMENTS.map((_, k) => k));
  else if (glv) rebakeAllOnExit = true;
  syncRestore();
  updateHint(true);
  if (state.focus >= 0) showPanel(ITEMS[state.focus]);
}

/**
 * Cadrage du Mode Démolition : la caméra se place face à la travée, parfaitement de face
 * (les briques sont lues comme des rectangles à l'écran), sous la barre du jeu.
 *  - Écran large : tout le mur est visible, aussi grand que possible (94 % de la largeur,
 *    au plus 56 % de la hauteur pour garder de l'élan à la balle).
 *  - Écran haut (téléphone) : le mur entier y serait minuscule ; on s'approche pour qu'il
 *    occupe au moins 27 % de la hauteur, quitte à n'en jouer que la partie centrale.
 * La caméra reste toujours à l'intérieur de la salle (jamais derrière le mur d'en face).
 */
function bayView(i) {
  const bay = BAYS[i];
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const hudEl = $('hud');
  const top = (hudEl && !hudEl.hidden ? hudEl.getBoundingClientRect().bottom : (vw < 700 ? 112 : 78)) + 14;
  const portrait = vh > vw * 1.05;
  // Le regard reste horizontal et à mi-hauteur du mur (y = 0) : l'œil reste dans la salle.
  // Le mur est donc centré sur l'horizon, aussi grand que possible entre la barre du jeu
  // et le bas de l'écran (marges symétriques). En portrait, il peut déborder sur les côtés
  // (les pierres hors champ sont ignorées par le jeu) pour rester lisible.
  const sH = Math.max(0.2, vh - 2 * top) / (2 * HALF_H);
  const sW = 0.94 * vw / bay.B;
  const s = portrait ? Math.max(sW, Math.min(sH, 0.3 * vh / (2 * HALF_H))) : Math.min(sH, sW);
  const seg = SEGMENTS[bay.seg];
  const dMax = bay.kind === 'door' ? seg.L - 300 : 2 * seg.hw - 160;
  const d = Math.min(P / s, dMax);
  const y = 0;
  if (bay.kind === 'door') return bay.side === 'F' ? { x: 0, y, z: bay.zc + d, yaw: 0 } : { x: 0, y, z: bay.zc - d, yaw: 180 };
  const hw = hwOf(bay.seg);
  return bay.side === 'R' ? { x: hw - d, y, z: bay.zc, yaw: 90 } : { x: -hw + d, y, z: bay.zc, yaw: -90 };
}

/** Position d'une pierre de mur de porte dans le repère du monde (x, y), lue dans son style. */
/** Rectangle d'une pierre dans le repère de sa travée, lu une seule fois dans son style. */
const rectCache = new WeakMap();
function stoneRect(el) {
  let r = rectCache.get(el);
  if (!r) {
    // Position dans le repère de la travée (un panneau de mur de porte a son propre décalage).
    const l = (parseFloat(el.style.left) || 0) + (Number(el.parentElement.dataset.x) || 0);
    const w = parseFloat(el.style.width) || el.offsetWidth;
    const t = el.style.top ? parseFloat(el.style.top) : 520;   // lambris : position fixée en CSS
    const h = el.style.height ? parseFloat(el.style.height) : 120;
    r = { x0: l, x1: l + w, y0: t, y1: t + h };
    rectCache.set(el, r);
  }
  return r;
}

/** Position d'une pierre de mur de porte dans le repère du monde (x, y). */
function wallRect(bay, el) {
  const r = stoneRect(el);
  const x0 = bay.side === 'F' ? r.x0 - bay.B / 2 : bay.B / 2 - r.x1;
  return { x0, x1: x0 + r.x1 - r.x0, y0: r.y0, y1: r.y1 };
}

const RIMS = ['rim-t', 'rim-b', 'rim-l', 'rim-r'];
const overlap = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

/** Épaisseur du mur : un trou montre la tranche des pierres restées en place autour de lui. */
function setRims(h, stones) {
  const r = stoneRect(h);
  let t = 0, b = 0, l = 0, rr = 0;
  for (const s of stones) {
    if (s === h || s.classList.contains('is-broken')) continue;
    const q = stoneRect(s);
    if (Math.abs(q.y1 - r.y0) < 2) t += overlap(r.x0, r.x1, q.x0, q.x1);
    else if (Math.abs(q.y0 - r.y1) < 2) b += overlap(r.x0, r.x1, q.x0, q.x1);
    else if (Math.abs(q.x1 - r.x0) < 2) l += overlap(r.y0, r.y1, q.y0, q.y1);
    else if (Math.abs(q.x0 - r.x1) < 2) rr += overlap(r.y0, r.y1, q.y0, q.y1);
  }
  const w = r.x1 - r.x0, hh = r.y1 - r.y0;
  const cl = h.classList;
  cl.toggle('rim-t', t > w * 0.4);
  cl.toggle('rim-b', b > w * 0.4);
  cl.toggle('rim-l', l > hh * 0.4);
  cl.toggle('rim-r', rr > hh * 0.4);
}

/** Après la chute d'une pierre : retouche la tranche du trou et des trous voisins. */
function updateRims(bayEl, el) {
  const stones = bayEl.querySelectorAll('.masonry > [data-brick]');
  const r = stoneRect(el);
  setRims(el, stones);
  for (const s of stones) {
    if (s === el || !s.classList.contains('is-broken')) continue;
    const q = stoneRect(s);
    if (q.x0 <= r.x1 + 2 && q.x1 >= r.x0 - 2 && q.y0 <= r.y1 + 2 && q.y1 >= r.y0 - 2) setRims(s, stones);
  }
}

/** Un mur a deux faces : ce qui tombe d'un côté tombe aussi de l'autre. */
function onBrick(i, el) {
  const bay = BAYS[i];
  if (!el.parentElement || !el.parentElement.classList.contains('masonry')) return;
  updateRims(bay.el, el);
  // La trace claire d'un tableau détruit ne flotte pas dans le vide : elle part avec la pierre.
  const ghosts = bay.el.querySelectorAll('.frame.is-broken:not(.is-gone)');
  if (ghosts.length) {
    const a = el.getBoundingClientRect();
    for (const f of ghosts) {
      const g = f.getBoundingClientRect();
      if (overlap(a.left, a.right, g.left, g.right) > 1 && overlap(a.top, a.bottom, g.top, g.bottom) > 1) f.classList.add('is-gone');
    }
  }
  if (bay.kind !== 'door') return;
  const tw = BAYS[bay.twin];
  const r = wallRect(bay, el);
  const stones = tw.el.querySelectorAll('.masonry > [data-brick]');
  let broken = 0;
  for (const st of stones) {
    if (!st.classList.contains('is-broken')) {
      const q = wallRect(tw, st);
      if (overlap(r.x0, r.x1, q.x0, q.x1) > 8 && overlap(r.y0, r.y1, q.y0, q.y1) > 8) {
        st.classList.add('is-broken');
        updateRims(tw.el, st);
      }
    }
    if (st.classList.contains('is-broken')) broken++;
  }
  bayDamage[bay.twin] = broken / stones.length;
  tw.el.classList.add('is-damaged');
  if (bay.B !== tw.B) ensureVista(i);
}

function onBreach(i) {
  const bay = BAYS[i];
  bay.el.classList.add('is-breached');
  if (bay.kind !== 'door') return;
  // Mur de porte abattu : l'autre face tombe aussi et le passage s'ouvre sur toute la largeur.
  const tw = BAYS[bay.twin];
  tw.el.querySelectorAll('[data-brick]').forEach((el) => el.classList.add('is-broken'));
  tw.el.classList.add('is-breached', 'is-damaged');
  bayDamage[bay.twin] = 1;
  ensureRubble(bay.twin, 3);
  gateOpen[bay.gate] = 1;
}

function frameBay(i, cb) {
  if (state.tour.active) endTour(true);
  releaseFocus();
  toggleMouseLook(false);
  setPitch(0);                 // le mur se cadre de face : regard horizontal
  togglePopover('planBtn', 'plan', false);
  togglePopover('a11yBtn', 'a11y', false);
  const bay = BAYS[i];
  const jump = segmentAt(cam.z) !== bay.seg;
  demoBay = i;
  // Les pierres du casse-briques sont de vrais éléments HTML : seul le mur en jeu (et ce qui
  // se trouve derrière : vue sur 2046, gravats, l'autre face d'un mur de porte) est affiché en
  // HTML, par-dessus le rendu WebGL qui continue de dessiner le reste. Aucun à-coup.
  if (glv) glv.setOverlay(overlayOf(i), [bay.seg]);
  document.body.classList.add('is-playing');
  BAYS.forEach((b, k) => b.el.classList.toggle('is-active', k === i));
  segEls.forEach((el) => el.classList.remove('is-demo', 'demo-L', 'demo-R', 'demo-F', 'demo-B'));
  segEls[bay.seg].classList.add('is-demo', `demo-${bay.side}`);
  const view = bayView(i);
  if (jump) { cam.z = view.z; vel.z = 0; }   // autre salle : on s'y place directement
  curSeg = -1;
  updateSegment();
  moveTo(view, cb);
}

/** Ce qui doit rester en HTML pendant une partie sur la travée i. */
function overlayOf(i) {
  const bay = BAYS[i];
  const list = [bay.el, bay.vista, bay.rubble];
  if (bay.kind === 'door') {
    const tw = BAYS[bay.twin];
    list.push(tw.el, tw.vista, tw.rubble);
  }
  return list.filter(Boolean);
}
let rebakeAllOnExit = false;   // « Restaurer » pendant une partie : tout le musée sera recuit à la sortie

function exitBay(i) {
  const bay = BAYS[i];
  demoBay = -1;
  document.body.classList.remove('is-playing');
  BAYS.forEach((b) => b.el.classList.remove('is-active'));
  segEls.forEach((el) => el.classList.remove('is-demo', 'demo-L', 'demo-R', 'demo-F', 'demo-B'));
  curSeg = -1;
  if (bay.kind === 'door') moveTo({ z: bay.zc + (bay.side === 'F' ? 520 : -520), yaw: bay.side === 'F' ? 0 : 180 });
  else moveTo({ z: bay.zc, yaw: bay.side === 'L' ? -90 : 90 });
  if (glv) {
    const segs = [bay.seg];
    if (bay.kind === 'door') segs.push(BAYS[bay.twin].seg);
    const all = rebakeAllOnExit;
    rebakeAllOnExit = false;
    // Le mur reste affiché en HTML pendant la recuisson, puis WebGL le reprend : pas de trou.
    glv.rebake(all ? SEGMENTS.map((_, k) => k) : segs).then(() => { if (demoBay < 0 && glv) { glv.setOverlay(null); applyCamera(0); } });
  }
  const dmg = bayDamage[i];
  if (dmg > 0) {
    say(dmg >= 1
      ? "Il n'y a plus de mur. On voit la ville de dehors. Le bouton « Restaurer » remet tout en place, heureusement."
      : `Ce mur est cassé à ${Math.round(dmg * 100)} %. Ça restera comme ça tant que personne ne restaure.`);
  }
  $('demoBtn').focus({ preventScroll: true });
}

/** Travée visée par le bouton « Démolir » : celle que l'on regarde. */
function bayInView() {
  const s = segmentAt(cam.z);
  const n = wrap180(cam.yaw);
  // Face à une porte (devant ou derrière soi) : c'est ce mur-là que l'on démolit.
  if (Math.abs(n) < 35 || Math.abs(n) > 145) {
    const want = Math.abs(n) < 35 ? 'F' : 'B';
    const d = BAYS.findIndex((b) => b.kind === 'door' && b.seg === s && b.side === want && !b.el.classList.contains('is-breached'));
    if (d >= 0) return d;
  }
  const side = n > 25 && n < 155 ? 'R' : 'L';
  let best = 0;
  let bestD = Infinity;
  BAYS.forEach((b, i) => {
    if (b.seg !== s || b.side !== side || b.kind === 'door') return;
    const d = Math.abs(b.zc - cam.z);
    if (d < bestD) { bestD = d; best = i; }
  });
  for (let k = 0; k < BAYS.length && BAYS[best].el.classList.contains('is-breached'); k++) best = (best + 1) % BAYS.length;
  return best;
}

/* ═══════════════════════ 9. Initialisation ═══════════════════════ */

let breaker;

/* ═══════════════════════ Défi 2 : entrer dans le tableau-portail ═══════════════════════ */

let mazeOpen = false;
/** On « plonge » dans le tableau (la caméra fonce vers la toile), puis le labyrinthe
 *  est chargé à la demande : son code n'est jamais téléchargé si l'on n'y entre pas. */
function enterMaze() {
  if (mazeOpen || breaker.isPlaying()) return;
  mazeOpen = true;
  const it = ITEMS[PORTAL_IDX];
  if (state.tour.active) endTour(true);
  walkDir = strafeDir = turnDir = 0;
  releaseFocus();
  audio.play('teleport');
  const hw = hwOf(it.seg);
  const dive = { x: it.side === 'R' ? hw - 150 : -hw + 150, y: -HALF_H + ITEM_CENTER_Y, z: it.z, yaw: it.side === 'R' ? 90 : -90 };
  const mod = import('./maze.js');
  moveTo(dive, () => {
    mod.then(({ openMaze }) => {
      openMaze({
        portalTitle: it.title,
        onExit() {
          mazeOpen = false;
          audio.setMusicMode('museum');
          approach(PORTAL_IDX);
          say("Vous revoilà. Le labyrinthe change à chaque fois, vous pouvez y retourner quand vous voulez.");
          $('panelEnter').focus({ preventScroll: true });
        },
      });
    }).catch(() => {
      mazeOpen = false;
      say("Le tableau ne s'ouvre pas. Rechargez la page et réessayez.");
    });
  });
}

function onKeyDown(e) {
  if (mazeOpen || booting) return;
  sprint = e.shiftKey;
  if (breaker.isPlaying() || e.ctrlKey || e.metaKey || e.altKey) return;
  const inMenu = e.target.closest && e.target.closest('.plan, .popover');
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if (k === 'Escape') {
    if (mouseLook) { setMouseLook(false); return; }
    if (!$('a11y').hidden) { togglePopover('a11yBtn', 'a11y', false); $('a11yBtn').focus(); return; }
    if (!$('plan').hidden) { togglePopover('planBtn', 'plan', false); $('planBtn').focus(); return; }
    stepBack();
    return;
  }
  if (inMenu || e.repeat) return;
  switch (k) {
    case 'ArrowUp': case 'z': case 'w': e.preventDefault(); startWalking(1); break;
    case 'ArrowDown': case 's': e.preventDefault(); startWalking(-1); break;
    case 'ArrowLeft': case 'q': case 'a': e.preventDefault(); startTurn(-1); break;
    case 'ArrowRight': case 'd': e.preventDefault(); startTurn(1); break;
    case 'x': case 'u': e.preventDefault(); uTurn(); break;
    case 'r': e.preventDefault(); toggleMouseLook(); break;
    case 'PageUp': case 'v': e.preventDefault(); setPitch(pitch + (k === 'v' ? -15 : 15)); applyCamera(0); kick(); break;
    case 'PageDown': e.preventDefault(); setPitch(pitch - 15); applyCamera(0); kick(); break;
    case 'c': case 'Home': e.preventDefault(); setPitch(0); applyCamera(0); kick(); break;
    case 'f': e.preventDefault(); strike('punch'); break;
    case 'g': e.preventDefault(); strike('kick'); break;
    case ' ':
      if (e.target.closest && e.target.closest('button, a, input, select, textarea, [contenteditable]')) break;
      e.preventDefault(); doJump(); break;
    default:
  }
}

function onKeyUp(e) {
  if (mazeOpen) return;
  sprint = e.shiftKey;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  if ((walkDir === 1 && (k === 'ArrowUp' || k === 'z' || k === 'w')) || (walkDir === -1 && (k === 'ArrowDown' || k === 's'))) stopWalking();
  if ((turnDir === -1 && (k === 'ArrowLeft' || k === 'q' || k === 'a')) || (turnDir === 1 && (k === 'ArrowRight' || k === 'd'))) stopTurn();
}

/* Visée à la souris (touche R) : le pointeur est capturé, la souris tourne la tête
   (gauche / droite) et lève ou baisse les yeux, comme dans un jeu à la première personne.
   Un viseur marque le centre ; un clic agit sur ce qu'il vise. R ou Échap pour libérer. */
let mouseLook = false;          // visée souris active (pointeur capturé, ou libre si refusé)
let setMouseLook = () => {};
function toggleMouseLook(force) { setMouseLook(force ?? !mouseLook); }

function bindMouseLook() {
  const vp = $('viewport');
  const aim = document.createElement('div');
  aim.className = 'aim';
  aim.hidden = true;
  aim.setAttribute('aria-hidden', 'true');
  aim.innerHTML = '<span class="aim-dot"></span><p class="aim-tip">Visée souris · R ou Échap pour libérer</p>';
  document.body.append(aim);
  setMouseLook = (on) => {
    if (on && breaker.isPlaying()) on = false;
    if (on === mouseLook) return;
    mouseLook = on;
    aim.hidden = !on;
    document.body.classList.toggle('is-aiming', on);
    if (on) {
      freeRoam();
      say('Visée souris : bougez la souris pour regarder autour de vous. R ou Échap pour libérer.');
      // Capture du pointeur si le navigateur l'accepte ; sinon la visée marche quand même,
      // curseur visible (le regard suit les mouvements de la souris).
      // Mouvement brut de la souris (sans l'accélération du système) : visée régulière.
      const plain = () => { try { const r = vp.requestPointerLock(); if (r && r.catch) r.catch(() => {}); } catch { /* visée libre */ } };
      try {
        const r = vp.requestPointerLock({ unadjustedMovement: true });
        if (r && r.catch) r.catch((err) => { if (err && err.name === 'NotSupportedError') plain(); });
      } catch { plain(); }
    } else if (document.pointerLockElement) document.exitPointerLock();
  };
  let wasLocked = false;
  document.addEventListener('pointerlockchange', () => {
    const locked = document.pointerLockElement === vp;
    if (wasLocked && !locked) setMouseLook(false);   // Échap libère la capture : on sort de la visée
    wasLocked = locked;
  });
  document.addEventListener('mousemove', (e) => {
    if (!mouseLook) return;
    if (breaker.isPlaying()) { setMouseLook(false); return; }
    const mx = e.movementX, my = e.movementY;
    // Certains navigateurs envoient un saut aberrant juste après la capture : on l'ignore.
    if (!mx && !my) return;
    if (Math.abs(mx) > 160 || Math.abs(my) > 160) return;
    manual = true;
    autoTravel = false;
    tgt.yaw += mx * 0.12;
    cam.yaw = tgt.yaw;
    vel.yaw = 0;
    setPitch(pitch - my * 0.1);
    kick();
  });
  // Clic en visée capturée : on agit sur ce qui se trouve sous le viseur (tableau, podium, porte).
  vp.addEventListener('click', (e) => {
    if (document.pointerLockElement !== vp || !e.isTrusted) return;
    e.stopImmediatePropagation();
    const el = document.elementsFromPoint(window.innerWidth / 2, window.innerHeight / 2)
      .find((n) => n.closest && n.closest('.frame, .podium, [data-goto], #exitDoor'));
    if (el) el.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  }, true);
}

function bindViewport() {
  const vp = $('viewport');
  bindMouseLook();
  // Un élément focalisé dans la scène 3D ne doit jamais faire défiler le conteneur.
  vp.addEventListener('scroll', () => { vp.scrollTop = 0; vp.scrollLeft = 0; });

  vp.addEventListener('wheel', (e) => {
    if (breaker.isPlaying()) return;
    e.preventDefault();
    freeRoam();
    moveForward(e.deltaY * 1.6);
    kick();
  }, { passive: false });

  // Glisser : horizontal = tourner la tête, vertical = marcher (souris et tactile).
  let drag = null;
  vp.addEventListener('pointerdown', (e) => {
    if (breaker.isPlaying() || e.button !== 0 || mouseLook) return;
    drag = { x: e.clientX, y: e.clientY, lastY: e.clientY, yaw: tgt.yaw, pitch, moved: false };
  });
  window.addEventListener('pointermove', (e) => {
    if (!drag) return;
    const dx = e.clientX - drag.x;
    const dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) < 8) return;
    if (!drag.moved) { drag.moved = true; freeRoam(); }
    tgt.yaw = nearAngle(drag.yaw - dx * 0.22, cam.yaw);
    setPitch(drag.pitch + dy * 0.18);   // glisser vers le bas = lever les yeux (comme on tire la vue)
    drag.lastY = e.clientY;
    kick();
  });
  const end = () => { drag = null; };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  vp.addEventListener('click', (e) => {
    const frame = e.target.closest('.frame, .podium');
    if (frame) {
      const idx = Number(frame.dataset.idx);
      if (idx === PORTAL_IDX && state.focus === idx) { enterMaze(); return; }
      if (state.tour.active) endTour(true);
      approach(idx);
      return;
    }
    const door = e.target.closest('[data-goto]');
    if (door) { walkToSegment(Number(door.dataset.goto)); return; }
    if (e.target.closest('#exitDoor')) {
      say("C'est la sortie. Merci d'être passé, et revenez quand vous voulez. Même si vous avez tout cassé.");
    }
  });
  vp.addEventListener('focusin', (e) => {
    const frame = e.target.closest('.frame, .pod-plaque');
    if (frame && Number(frame.dataset.idx) !== state.focus && !breaker.isPlaying()) {
      if (state.tour.active) endTour(true);
      approach(Number(frame.dataset.idx));
    }
  });
}

function bindWalkpad() {
  const pad = $('walkpad');
  pad.addEventListener('pointerdown', (e) => {
    const st = e.target.closest('[data-strike]');
    if (st) { strike(st.dataset.strike); return; }
    const b = e.target.closest('[data-move]');
    if (!b) return;
    const m = b.dataset.move;
    if (m === 'fwd') startWalking(1);
    else if (m === 'back') startWalking(-1);
    else if (m === 'turn') uTurn();
    else if (m === 'jump') doJump();
    else startTurn(m === 'left' ? -1 : 1);
  });
  const stop = () => { stopTurn(); if (walkDir || strafeDir) stopWalking(); };
  pad.addEventListener('pointerup', stop);
  pad.addEventListener('pointerleave', stop);
  pad.addEventListener('pointercancel', stop);
  pad.addEventListener('click', (e) => {
    const st = e.target.closest('[data-strike]');
    if (st && e.detail === 0) { strike(st.dataset.strike); return; }
    const b = e.target.closest('[data-move]');
    if (!b || e.detail !== 0) return;      // seulement l'activation clavier (Entrée / Espace)
    const m = b.dataset.move;
    if (m === 'turn') uTurn();
    else if (m === 'jump') doJump();
    else if (m === 'left' || m === 'right') look(m === 'left' ? -45 : 45);
    else { freeRoam(); moveForward(m === 'fwd' ? 450 : -450); kick(); }
  });
}

function init() {
  rig = $('rig');
  buildWorld();
  try { glv = createGLView({ viewport: $('viewport'), rig, onLost: onGLLost }); } catch { glv = null; }
  buildPlan();
  mmDot = $('mmDot');
  mmArrow = $('mmArrow');
  setPerspective();
  applyCamera(0);
  updateSegment();
  updateFloorTiles(true);
  updateMinimap();

  const hc = store.get('musee.hc', null);
  setContrast(hc === null ? window.matchMedia('(prefers-contrast: more)').matches : hc, hc !== null);
  setTextStep(store.get('musee.text', 1));
  setVoice(store.get('musee.voice', false));
  setInstantCam(store.get('musee.instant', false));
  renderSound();
  if (!audio.isSupported()) { $('muteBtn').disabled = true; $('musicBtn').disabled = true; }
  if (!('speechSynthesis' in window)) { $('voiceBtn').disabled = true; $('voiceBtn').textContent = 'Audioguide vocal : non supporté'; }

  // Les navigateurs exigent un geste avant tout son : on déverrouille au premier clic ou touche.
  const unlock = () => audio.unlock();
  window.addEventListener('pointerdown', unlock, { capture: true });
  window.addEventListener('keydown', unlock, { capture: true });

  bindViewport();
  bindWalkpad();
  window.addEventListener('keydown', onKeyDown);
  window.addEventListener('keyup', onKeyUp);
  window.addEventListener('blur', () => { walkDir = 0; strafeDir = 0; turnDir = 0; });

  // Menus
  $('planBtn').addEventListener('click', () => { if (togglePopover('planBtn', 'plan')) { togglePopover('a11yBtn', 'a11y', false); $('planList').focus(); } });
  $('planClose').addEventListener('click', () => { togglePopover('planBtn', 'plan', false); $('planBtn').focus(); });
  $('a11yBtn').addEventListener('click', () => { if (togglePopover('a11yBtn', 'a11y')) togglePopover('planBtn', 'plan', false); });
  $('planList').addEventListener('click', (e) => {
    const item = e.target.closest('.plan-item');
    const go = e.target.closest('.plan-go');
    if (!item && !go) return;
    togglePopover('planBtn', 'plan', false);
    if (item) { if (state.tour.active) endTour(true); approach(Number(item.dataset.idx)); $('panelTitle').focus(); }
    else walkToSegment(Number(go.dataset.goto));
  });
  $('minimap').addEventListener('click', (e) => {
    const b = e.target.closest('[data-goto]');
    if (b) walkToSegment(Number(b.dataset.goto));
  });

  // Accessibilité et son
  $('contrastBtn').addEventListener('click', () => {
    const on = !document.documentElement.classList.contains('hc');
    setContrast(on);
    announce(on ? 'Contraste élevé activé.' : 'Contraste élevé désactivé.');
  });
  $('textDown').addEventListener('click', () => setTextStep(state.textStep - 1));
  $('textUp').addEventListener('click', () => setTextStep(state.textStep + 1));
  $('muteBtn').addEventListener('click', () => { const m = audio.toggleMuted(); renderSound(); if (!m) audio.play('ui'); });
  $('musicBtn').addEventListener('click', () => { audio.toggleMusic(); renderSound(); });
  $('motionBtn').addEventListener('click', () => setInstantCam(!instantCam));
  $('voiceBtn').addEventListener('click', () => { setVoice(!state.voice); if (state.voice) say("C'est bon, je parle à voix haute maintenant."); });

  // Cartel
  $('panelEnter').addEventListener('click', enterMaze);
  $('panelListen').addEventListener('click', () => { const it = ITEMS[state.focus]; if (it) say(`« ${it.title} ». ${it.guide}`); });
  $('panelPrev').addEventListener('click', () => approach(state.focus - 1));
  $('panelNext').addEventListener('click', () => approach(state.focus + 1));
  $('panelBack').addEventListener('click', stepBack);
  $('panelTitle').tabIndex = -1;

  // Visite guidée
  $('tourBtn').addEventListener('click', () => { if (state.tour.active) endTour(); else startTour(); audio.play('ui'); });
  $('tourPrev').addEventListener('click', () => goTourStep(-1));
  $('tourNext').addEventListener('click', () => goTourStep(1));
  $('tourAuto').addEventListener('click', () => setAuto(!state.tour.auto));
  $('tourEnd').addEventListener('click', () => endTour());
  $('guideToggle').addEventListener('click', () => setGuideOpen($('guide').classList.contains('is-collapsed')));

  // Démolition
  breaker = createBreaker({
    bays: BAYS.map((b) => {
      const seg = SEGMENTS[b.seg];
      const where = seg.kind === 'lobby' ? 'Hall' : `Salle ${seg.num}`;
      if (b.kind === 'door') {
        const other = SEGMENTS[b.side === 'F' ? b.gate : b.gate - 1];
        return { el: b.el, door: true, label: `${where} · mur de la porte vers ${other.kind === 'lobby' ? 'le hall' : `la salle ${other.num}`}` };
      }
      return { el: b.el, label: `${where} · mur de ${b.side === 'L' ? 'gauche' : 'droite'} · travée ${b.k + 1}` };
    }),
    secretOf: (id) => (ITEM_BY_ID.get(id) || {}).secret,
    frameBay,
    exitBay,
    onBayDamage,
    onBreach,
    onBrick,
    onRestore: clearDamage,
    announce,
    onDamage(total) { wallsHit = total; syncRestore(); },
  });
  $('demoBtn').addEventListener('click', () => breaker.start(bayInView()));
  $('restoreBtn').addEventListener('click', () => { breaker.restore(); say("Tout est réparé. Les murs, les vitrines, tout. On fait comme si rien ne s'était passé."); });

  window.addEventListener('resize', () => {
    setPerspective();
    if (demoBay >= 0) moveTo(bayView(demoBay), () => breaker.remeasure());
    else if (state.focus >= 0) moveTo(viewFor(ITEMS[state.focus]));
    else applyCamera(0);
  });

  startRamMonitor();
  startBlink();
  preloadAll().then(() => { say(TOUR.welcome); updateHint(true); });
}

/* ═══════════════════════ Préchargement ═══════════════════════
   Tout est préparé derrière l'écran de chargement : textures et vues de 2046 décodées,
   labyrinthe téléchargé, et chaque salle affichée une fois sous plusieurs angles pour
   que le navigateur calcule styles, mise en page et images avant la visite. */
let booting = true;
const nextFrame = () => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));

async function preloadAll() {
  const bar = $('loaderBar');
  const txt = $('loaderText');
  const n = SEGMENTS.length + 2;
  let k = 0;
  const step = (label) => { k++; bar.style.transform = `scaleX(${Math.min(1, k / n)})`; txt.textContent = label; };
  if ($('loaderHelp')) $('loaderHelp').hidden = true;   // les scripts tournent : l'aide « file:// » est inutile
  txt.textContent = 'Peinture des murs et du parquet';
  await Promise.all([initTextures(), vistaReady()]);
  step('Ouverture du labyrinthe');
  try { await import('./maze.js'); } catch { /* il sera rechargé à l'entrée du tableau */ }
  if (glv && !(await glv.probe())) glv = null;
  if (glv) {
    // WebGL : chaque salle est cuite une fois en textures ; ensuite plus rien à préparer.
    try {
      await glv.bakeAll(segEls, (s) => step(`Installation : ${SEGMENTS[s].name}`));
      if (glv) glv.setMode('gl');
    } catch (err) {
      console.warn('Rendu WebGL indisponible, rendu CSS 3D utilisé.', err);
      if (glv) glv.setMode('css');
      glv = null;
    }
  }
  const home = { ...cam };
  for (let s = 0; glv === null && s < SEGMENTS.length; s++) {
    const seg = SEGMENTS[s];
    step(`Installation : ${seg.name}`);
    for (const [fz, yaw] of [[0.25, 0], [0.5, 90], [0.5, -90], [0.75, 180], [0.75, 0]]) {
      Object.assign(cam, { x: 0, y: 0, z: seg.z0 - seg.L * fz, yaw });
      curSeg = -1;           // « première entrée » : ni son de porte ni commentaire
      updateSegment();
      updateFloorTiles(true);
      applyCamera(0);
      await nextFrame();
    }
  }
  Object.assign(cam, home);
  Object.assign(tgt, home);
  curSeg = -1;
  updateSegment();
  updateFloorTiles(true);
  applyCamera(0);
  await nextFrame();
  step('Prêt');
  booting = false;
  const loader = $('loader');
  const go = $('loaderGo');
  go.hidden = false;
  go.focus({ preventScroll: true });
  await new Promise((r) => go.addEventListener('click', r, { once: true }));
  loader.classList.add('is-done');
  setTimeout(() => { loader.hidden = true; }, 450);
}

if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
else init();
