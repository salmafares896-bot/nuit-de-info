/**
 * glview.js — Rendu WebGL 2 du musée (sans bibliothèque, sans fichier téléchargé).
 * ---------------------------------------------------------------------------
 * Le musée reste décrit en HTML / CSS 3D par museum.js : c'est la « maquette ».
 * Ce module la « cuit » une fois en textures, puis la dessine avec la carte graphique :
 *
 *  1. Relevé : on parcourt la scène CSS 3D. Chaque plan plat (un élément dont le parent
 *     est en `preserve-3d`) devient une « feuille » : sa matrice 3D monde est recomposée
 *     à partir des styles calculés (position, transform, transform-origin).
 *  2. Cuisson : les feuilles unies deviennent de simples aplats de couleur ; les autres sont
 *     photographiées en lot : une image SVG <foreignObject> contient les éléments HTML
 *     clonés avec la feuille de style du site, le navigateur la dessine dans un canevas,
 *     et ce canevas devient une texture. Rien n'est téléchargé : tout vient du code.
 *  3. Rendu : quelques appels de dessin par image, tampon de profondeur, mipmaps et
 *     filtrage anisotrope (plus de scintillement ni de plafond qui disparaît).
 *
 * Les éléments HTML restent en place, invisibles (`visibility: hidden`), mais leurs
 * boutons gardent le clic et le focus clavier : accessibilité et clics inchangés.
 * Le Mode Démolition repasse temporairement au rendu CSS (les pierres sont des éléments
 * HTML animés), puis la salle est recuite avec ses dégâts.
 *
 * Repère : celui de museum.js (px CSS, x à droite, y vers le bas, z vers le visiteur).
 */

import { TEX_DATA } from './textures.js';
import { VISTA_DATA } from './art.js';
import { buildModel, hasModel, FLOATS as MF } from './models.js';

const PAGE = 4096;            // côté maximal d'une planche de cuisson
const OWN = 1024;             // au-delà, la feuille a sa propre texture (bords nets, aucune couture)
const GAP = 8;                // marge transparente entre deux feuilles d'une même planche
// Appareil modeste (peu de mémoire, téléphone) : textures plus légères pour ménager la carte graphique.
const LOW = (navigator.deviceMemory && navigator.deviceMemory <= 4) || matchMedia('(pointer: coarse)').matches;
const S_WALL = LOW ? 0.5 : 0.75;   // densité des grands murs de pierre (texels par px CSS)
const S_HI = LOW ? 1 : 1.5;        // densité des œuvres, cartels, objets : lisibles de près
const NEAR = 20;
const FAR = 60000;
const LAYER_BIAS = 4e-6;      // départage des plans coplanaires (ordre du DOM, comme le CSS)
const TRANSLUCENT = '.glass, .pod-halo, .pod-shadow, .shard, .portal-glow, .rubble, .vista-clouds, .ew-door, .ew-lglow';
const ITEM_PAD = 120;         // halo, badge et ombre portée d'une œuvre débordent de sa boîte

const VS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec2 aUV;
layout(location=2) in vec4 aCol;
layout(location=3) in float aLayer;
uniform mat4 uView;
uniform mat4 uProj;
out vec2 vUV;
out vec4 vCol;
void main() {
  vec4 v = uView * vec4(aPos, 1.0);
  v.xyz *= 1.0 - aLayer * ${LAYER_BIAS.toExponential()};
  gl_Position = uProj * v;
  vUV = aUV;
  vCol = aCol;
}`;
const FS = `#version 300 es
precision mediump float;
uniform sampler2D uTex;
uniform float uCut;
in vec2 vUV;
in vec4 vCol;
out vec4 o;
void main() {
  vec4 c = texture(uTex, vUV) * vCol;
  if (c.a < uCut) discard;
  o = c;
}`;

// Objets des vitrines : vrais volumes éclairés (lumière de musée, reflets, liseré, diodes).
const MVS = `#version 300 es
layout(location=0) in vec3 aPos;
layout(location=1) in vec3 aNrm;
layout(location=2) in vec4 aCol;
layout(location=3) in vec2 aMat;
uniform mat4 uModel;
uniform mat4 uView;
uniform mat4 uProj;
out vec3 vP;
out vec3 vN;
out vec4 vC;
out vec2 vM;
void main() {
  mat4 mv = uView * uModel;
  vec4 v = mv * vec4(aPos, 1.0);
  vP = v.xyz;
  vN = mat3(mv) * aNrm;
  vC = aCol;
  vM = aMat;
  gl_Position = uProj * v;
}`;
const MFS = `#version 300 es
precision highp float;
uniform vec3 uL;
uniform vec3 uUp;
uniform float uCut;
in vec3 vP;
in vec3 vN;
in vec4 vC;
in vec2 vM;
out vec4 o;
void main() {
  vec3 N = normalize(vN);
  vec3 V = normalize(-vP);
  if (dot(N, V) < 0.0) N = -N;
  float hemi = 0.5 + 0.5 * dot(N, uUp);
  vec3 amb = mix(vec3(0.16, 0.13, 0.11), vec3(0.5, 0.47, 0.42), hemi);
  float d = max(dot(N, uL), 0.0);
  float fill = max(dot(N, V), 0.0) * 0.22;
  vec3 H = normalize(uL + V);
  float sp = pow(max(dot(N, H), 0.0), 40.0) * vM.y * 0.55;
  float rim = pow(1.0 - max(dot(N, V), 0.0), 3.0) * 0.28;
  vec3 c = vC.rgb * (amb + fill + d * vec3(1.0, 0.92, 0.78) * 0.85) + sp * vec3(1.0, 0.95, 0.85) + rim * vec3(1.0, 0.88, 0.65) * (0.4 + vM.y * 0.3);
  c = mix(c, vC.rgb * 1.2 + 0.05, vM.x);
  float a = clamp(vC.a + sp * 0.6 + rim * (1.0 - vC.a), 0.0, 1.0);
  if (a < uCut) discard;
  o = vec4(c * a, a);
}`;

/* ─────────────────────────── Lecture de la scène CSS ─────────────────────────── */

const num = (v, d = 0) => { const n = parseFloat(v); return Number.isFinite(n) ? n : d; };

function rgba(str) {
  const m = str.match(/rgba?\(([^)]+)\)/);
  if (!m) return [0, 0, 0, 0];
  const p = m[1].split(/[\s,/]+/).filter(Boolean).map(Number);
  return [p[0] / 255, p[1] / 255, p[2] / 255, p.length > 3 ? p[3] : 1];
}

/** Matrice locale d'un élément dans le repère de son parent (comme le fait le moteur CSS). */
function localMatrix(el, cs) {
  const o = cs.transformOrigin.split(' ');
  const ox = num(o[0]), oy = num(o[1]), oz = num(o[2]);
  // Position exacte (au dixième de pixel) ; offsetLeft arrondirait et ouvrirait des fentes.
  const abs = cs.position === 'absolute';
  const x = abs && cs.left !== 'auto' ? num(cs.left) + num(cs.marginLeft) : el.offsetLeft;
  const y = abs && cs.top !== 'auto' ? num(cs.top) + num(cs.marginTop) : el.offsetTop;
  const m = new DOMMatrix().translateSelf(x + ox, y + oy, oz);
  if (cs.transform !== 'none') m.multiplySelf(new DOMMatrix(cs.transform));
  return m.translateSelf(-ox, -oy, -oz);
}

function boxSize(el, cs) {
  const w = num(cs.width, NaN), h = num(cs.height, NaN);
  return [Number.isFinite(w) ? w : el.offsetWidth, Number.isFinite(h) ? h : el.offsetHeight];
}

function paintsSelf(cs) {
  return rgba(cs.backgroundColor)[3] > 0 || cs.backgroundImage !== 'none' || cs.boxShadow !== 'none' || num(cs.borderTopWidth) > 0;
}

const noPseudo = (el, p) => { const c = getComputedStyle(el, p).content; return c === 'none' || c === 'normal'; };

/** Une feuille sans contenu ni décor : un aplat de couleur suffit (aucune texture). */
function solidColor(el, cs) {
  if (el.childElementCount || el.textContent.trim()) return null;
  if (cs.backgroundImage !== 'none' || cs.boxShadow !== 'none' || cs.clipPath !== 'none' || cs.filter !== 'none') return null;
  if (num(cs.borderTopWidth) || num(cs.borderRightWidth) || num(cs.borderBottomWidth) || num(cs.borderLeftWidth)) return null;
  if (num(cs.borderTopLeftRadius) || num(cs.borderTopRightRadius) || num(cs.borderBottomLeftRadius) || num(cs.borderBottomRightRadius)) return null;
  if (!noPseudo(el, '::before') || !noPseudo(el, '::after')) return null;
  return rgba(cs.backgroundColor);
}

/* ─────────────────────────── Le moteur ─────────────────────────── */

export function createGLView({ viewport, rig, onLost }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'gl-view';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.hidden = true;
  const gl = canvas.getContext('webgl2', { antialias: true, alpha: false, powerPreference: 'high-performance' });
  if (!gl) return null;
  viewport.prepend(canvas);
  // Taille définitive dès la création : redimensionner le canevas après la cuisson bloquait ~1,5 s.
  { const dpr0 = Math.min(2, window.devicePixelRatio || 1); canvas.width = Math.round(window.innerWidth * dpr0); canvas.height = Math.round(window.innerHeight * dpr0); }
  // Contexte perdu (pilote réinitialisé, appli mise en arrière-plan sur mobile…) : sans ce repli,
  // le musée resterait noir. On rend la main au rendu CSS 3D, toujours présent dans le DOM.
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    mode = 'css';
    viewport.classList.remove('gl-on');
    canvas.hidden = true;
    if (onLost) onLost();
  });

  // ── Programme ──
  const sh = (type, src) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  };
  const prog = gl.createProgram();
  gl.attachShader(prog, sh(gl.VERTEX_SHADER, VS));
  gl.attachShader(prog, sh(gl.FRAGMENT_SHADER, FS));
  gl.linkProgram(prog);
  if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) return null;
  const uView = gl.getUniformLocation(prog, 'uView');
  const uProj = gl.getUniformLocation(prog, 'uProj');
  const uCut = gl.getUniformLocation(prog, 'uCut');
  const uTex = gl.getUniformLocation(prog, 'uTex');
  const mprog = gl.createProgram();
  gl.attachShader(mprog, sh(gl.VERTEX_SHADER, MVS));
  gl.attachShader(mprog, sh(gl.FRAGMENT_SHADER, MFS));
  gl.linkProgram(mprog);
  if (!gl.getProgramParameter(mprog, gl.LINK_STATUS)) return null;
  const mu = Object.fromEntries(['uModel', 'uView', 'uProj', 'uL', 'uUp', 'uCut'].map((n) => [n, gl.getUniformLocation(mprog, n)]));
  const meshes = new Map();
  /** Maillage d'un objet envoyé une fois à la carte graphique, partagé par ses vitrines. */
  function mesh(art) {
    if (meshes.has(art)) return meshes.get(art);
    const m = buildModel(art);
    let g = null;
    if (m) {
      g = { vao: gl.createVertexArray(), vbo: gl.createBuffer(), opN: m.opN, trN: m.trN };
      gl.bindVertexArray(g.vao);
      gl.bindBuffer(gl.ARRAY_BUFFER, g.vbo);
      gl.bufferData(gl.ARRAY_BUFFER, m.data, gl.STATIC_DRAW);
      const S = MF * 4;
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
      gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 3, gl.FLOAT, false, S, 12);
      gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, S, 24);
      gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 2, gl.FLOAT, false, S, 40);
      gl.bindVertexArray(null);
    }
    meshes.set(art, g);
    return g;
  }
  // Les maillages (~400 000 sommets en tout, ~1 s de calcul) sont construits après l'ouverture,
  // un objet par tâche, en commençant par ceux qui sont à l'écran : le démarrage ne les attend pas.
  const meshQueue = [];
  let meshTimer = 0;
  function pumpMeshes() {
    meshTimer = 0;
    const art = meshQueue.shift();
    if (art !== undefined && !meshes.has(art)) { mesh(art); requestDraw(); }
    // Une image s'affiche entre deux objets (des tâches enchaînées sans pause figeaient l'écran).
    if (meshQueue.length) meshTimer = requestAnimationFrame(() => setTimeout(pumpMeshes, 0));
  }
  function wantMesh(art, urgent) {
    if (meshes.has(art)) return;
    const i = meshQueue.indexOf(art);
    if (i >= 0) { if (!urgent || i === 0) return; meshQueue.splice(i, 1); }
    if (urgent) meshQueue.unshift(art); else meshQueue.push(art);
    if (!meshTimer) meshTimer = requestAnimationFrame(() => setTimeout(pumpMeshes, 0));
  }
  /** Maillage s'il est prêt ; sinon il est mis en file (la vitrine reste vide un instant). */
  function readyMesh(art) {
    const g = meshes.get(art);
    if (g === undefined) wantMesh(art, true);
    return g || null;
  }
  const aniso = gl.getExtension('EXT_texture_filter_anisotropic');
  const maxAniso = aniso ? Math.min(8, gl.getParameter(aniso.MAX_TEXTURE_MAX_ANISOTROPY_EXT)) : 0;

  function texture(src, { repeat = false, maxLevel = 1000 } = {}) {
    const t = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, t);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
    const wrap = repeat ? gl.REPEAT : gl.CLAMP_TO_EDGE;
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, wrap);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, maxLevel);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    if (maxAniso) gl.texParameterf(gl.TEXTURE_2D, aniso.TEXTURE_MAX_ANISOTROPY_EXT, maxAniso);
    gl.generateMipmap(gl.TEXTURE_2D);
    return t;
  }
  const white = gl.createTexture();
  gl.bindTexture(gl.TEXTURE_2D, white);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
  let floorTex = null;

  // ── Feuille de style injectée dans les images de cuisson ──
  let cssText = '';
  async function loadCSS() {
    if (cssText) return;
    const sheet = [...document.styleSheets].find((s) => s.href && s.href.includes('style.css'));
    let txt = '';
    try { txt = [...sheet.cssRules].map((r) => r.cssText).join('\n'); } catch { /* feuille inaccessible */ }
    if (!txt) txt = await (await fetch('css/style.css')).text();
    cssText = txt.replace(/html\.hc/g, '.bk-hc').replace(/html\.still/g, '.bk-still')
      + `
.bk-root { position: relative; overflow: hidden; font-family: var(--sans); color: var(--cream); -webkit-font-smoothing: antialiased; }
.bk-root *, .bk-root *::before, .bk-root *::after { animation: none !important; transition: none !important; }
.bk-wrap { position: absolute; overflow: hidden; }
.bk-scale { position: relative; transform-origin: 0 0; }
.bk-anc { position: static !important; transform: none !important; display: block !important; width: auto !important; height: auto !important; margin: 0 !important; padding: 0 !important; border: 0 !important; background: none !important; box-shadow: none !important; opacity: 1 !important; visibility: visible !important; filter: none !important; }`;
  }

  /** Images (textures, vue sur 2046) à embarquer dans une planche. Une planche SVG ne peut rien
   *  charger : chaque image y est recopiée en entier et décodée à nouveau. Avant, chacune des
   *  ~35 planches portait les 6 images (≈ 480 Ko) : c'était l'essentiel du temps de démarrage. */
  function imageVars() {
    const v = Object.entries(TEX_DATA).map(([k, url]) => [`--tx-${k}`, url]);
    if (VISTA_DATA.scene) v.push(['--vista-scene', VISTA_DATA.scene], ['--vista-clouds', VISTA_DATA.clouds]);
    // Sur la page, ces variables pointent vers des adresses blob: (plus légères) ; c'est elles que
    // l'on retrouve dans les styles calculés. Dans une planche, on met la version data: équivalente.
    const ds = document.documentElement.style;
    return v.filter(([, url]) => url).map(([name, url]) => {
      const live = (ds.getPropertyValue(name).match(/url\(["']?([^"')]+)/) || [])[1];
      return { name, url, keys: live ? [live, url.slice(-48)] : [url.slice(-48)] };
    });
  }
  /** Variables d'image réellement utilisées par une feuille (elle, ses enfants, ::before / ::after). */
  function leafImages(leaf, vars) {
    if (leaf.imgs) return leaf.imgs;
    const used = new Set();
    const look = (cs) => {
      const bg = cs.backgroundImage;
      if (bg && bg.includes('url(')) for (const x of vars) if (!used.has(x.name) && x.keys.some((k) => bg.includes(k))) used.add(x.name);
    };
    for (const n of [leaf.el, ...leaf.el.querySelectorAll('*')]) {
      look(getComputedStyle(n));
      look(getComputedStyle(n, '::before'));
      look(getComputedStyle(n, '::after'));
    }
    leaf.imgs = used;
    return used;
  }
  /** Feuille de style d'une planche : chaque image utilisée y est écrite une seule fois, dans ses
   *  règles. (Passée par une variable CSS, la chaîne de ~200 Ko était recopiée et relue pour chaque
   *  élément qui s'en sert : des centaines de fois par planche.) Les images inutilisées sont retirées. */
  function pageCSS(page) {
    const vars = imageVars();
    const used = new Set();
    for (const it of page.items) for (const n of leafImages(it.leaf, vars)) used.add(n);
    const byName = new Map(vars.map((x) => [x.name, x.url]));
    return cssText.replace(/var\((--(?:tx|vista)-[a-z]+)(?:\s*,\s*none)?\)/g, (m, name) =>
      (used.has(name) && byName.has(name) ? `url("${byName.get(name)}")` : 'none'));
  }
  function rootVars() {
    const v = [];
    const ds = document.documentElement.style;
    for (const p of ds) if (p.startsWith('--') && !p.startsWith('--tx-') && !p.startsWith('--vista-')) v.push(`${p}:${ds.getPropertyValue(p)}`);
    return v.join(';').replace(/"/g, "'");
  }

  /** Copie de la feuille et de ses ancêtres (classes et variables seulement) : mêmes sélecteurs CSS. */
  function shell(leaf) {
    const { el, w, h, pad, selfOnly } = leaf;
    let node = el.cloneNode(!selfOnly);
    node.removeAttribute('id');
    node.style.cssText += `;position:absolute!important;left:${pad}px!important;top:${pad}px!important;right:auto!important;bottom:auto!important;width:${w}px!important;height:${h}px!important;margin:0!important;transform:none!important;opacity:1!important;visibility:visible!important`;
    for (let a = el.parentElement; a && a !== rig; a = a.parentElement) {
      const c = a.cloneNode(false);
      c.removeAttribute('id');
      const vars = [...a.style].filter((p) => p.startsWith('--')).map((p) => `${p}:${a.style.getPropertyValue(p)}`).join(';');
      c.setAttribute('style', vars);
      c.classList.add('bk-anc');
      c.appendChild(node);
      node = c;
    }
    return node;
  }

  const ser = new XMLSerializer();
  const pageCanvas = document.createElement('canvas');
  const pageCtx = pageCanvas.getContext('2d', { willReadFrequently: false });

  /** Dessine une planche (plusieurs feuilles) en une seule image. */
  async function renderPage(page) {
    const flags = `${document.documentElement.classList.contains('hc') ? ' bk-hc' : ''}${document.documentElement.classList.contains('still') ? ' bk-still' : ''}`;
    let body = '';
    for (const it of page.items) {
      const bw = it.leaf.w + 2 * it.leaf.pad, bh = it.leaf.h + 2 * it.leaf.pad;
      body += `<div class="bk-wrap" style="left:${it.x}px;top:${it.y}px;width:${it.sw}px;height:${it.sh}px"><div class="bk-scale" style="width:${bw}px;height:${bh}px;transform:scale(${it.s})">${ser.serializeToString(shell(it.leaf))}</div></div>`;
    }
    const css = pageCSS(page).replace(/&/g, '&amp;').replace(/</g, '&lt;');
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${page.w}" height="${page.h}"><foreignObject x="0" y="0" width="${page.w}" height="${page.h}"><div xmlns="http://www.w3.org/1999/xhtml" class="bk-root${flags}" style="${rootVars()};width:${page.w}px;height:${page.h}px"><style>${css}</style>${body}</div></foreignObject></svg>`;
    // Adresse data: obligatoire : une image SVG blob: avec foreignObject « salit » le canevas (Chrome).
    const img = new Image();
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    await img.decode();
    pageCanvas.width = page.w;
    pageCanvas.height = page.h;
    pageCtx.clearRect(0, 0, page.w, page.h);
    pageCtx.drawImage(img, 0, 0);
    return pageCanvas;
  }

  /** Range les feuilles texturées en planches (rangées de hauteur décroissante). */
  function pack(leaves) {
    const pages = [];
    let page = null, x = 0, y = 0, rowH = 0;
    const sorted = leaves.slice().sort((a, b) => b.sh - a.sh);
    for (const leaf of sorted) {
      const w = leaf.sw + GAP, h = leaf.sh + GAP;
      if (!page || x + w > PAGE) { x = 0; y += rowH; rowH = 0; }
      if (!page || y + h > PAGE) { page = { items: [], w: 0, h: 0 }; pages.push(page); x = 0; y = 0; rowH = 0; }
      page.items.push({ leaf, x, y, sw: leaf.sw, sh: leaf.sh, s: leaf.s });
      x += w;
      rowH = Math.max(rowH, h);
      page.w = Math.max(page.w, x);
      page.h = Math.max(page.h, y + rowH);
    }
    return pages;
  }

  /* ── Unités : une par salle (sans ses vitrines) + une par vitrine (animée à part) ── */
  const units = [];
  let hc = false;
  const overlaid = new Set();     // éléments affichés en HTML au-dessus du rendu (mur en jeu)
  const podHidden = new Set();    // salles dont les vitrines sont masquées (partie en cours)

  function makeLeaf(el, M, cs, layer, { selfOnly = false, scale = S_HI, pad = 0 } = {}) {
    const [w, h] = boxSize(el, cs);
    if (!(w > 0.5 && h > 0.5)) return null;
    const op = num(cs.opacity, 1);
    if (op < 0.004) return null;
    const solid = selfOnly ? null : solidColor(el, cs);
    if (solid && solid[3] < 0.004) return null;
    const leaf = { el, M, w, h, layer, selfOnly, pad, op, solid, floor: false, s: 1, sw: 0, sh: 0, tex: null, uv: null };
    leaf.translucent = op < 0.99 || (solid && solid[3] < 0.99) || el.matches(TRANSLUCENT);
    if (el.classList.contains('floor-base') && !hc) { leaf.floor = true; leaf.solid = null; return leaf; }
    if (!solid) {
      let s = scale;
      if (w * h > 600000) s = Math.min(s, S_WALL);
      s = Math.min(s, (PAGE - GAP) / (w + 2 * pad), (PAGE - GAP) / (h + 2 * pad));
      leaf.s = s;
      leaf.sw = Math.ceil((w + 2 * pad) * s);
      leaf.sh = Math.ceil((h + 2 * pad) * s);
    }
    return leaf;
  }

  /** Parcourt un conteneur 3D et collecte ses feuilles. */
  function walk(container, M, out, opts) {
    let k = 0;
    for (const el of container.children) {
      if (el === canvas) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none' || el.classList.contains('floor')) continue;
      if (opts.onPodium && el.classList.contains('podium')) { opts.onPodium(el, M, k++); continue; }
      const m = M.multiply(localMatrix(el, cs));
      // L'objet de la vitrine est un vrai volume (models.js) : on ne garde que sa matrice.
      if (opts.onSpin && el.classList.contains('pod-spin') && hasModel(el.dataset.art)) { opts.onSpin(el, m); k++; continue; }
      if (cs.transformStyle === 'preserve-3d' || (opts.onSpin && el.classList.contains('g'))) {
        if (paintsSelf(cs)) { const l = makeLeaf(el, m, cs, k, { selfOnly: true }); if (l) out.push(l); }
        walk(el, m, out, opts);
      } else if (el.classList.contains('bay')) {
        // Travée : ses enfants deviennent des feuilles séparées, chacune à sa densité
        // (pierres à S_WALL, œuvres et cartels nets à S_HI), décollées d'un pixel du mur.
        let j = 0;
        for (const ch of el.children) {
          const c2 = getComputedStyle(ch);
          if (c2.display === 'none') continue;
          const m2 = m.multiply(localMatrix(ch, c2)).translateSelf(0, 0, j * 1.2);
          const wall = ch.classList.contains('masonry') || ch.classList.contains('frieze');
          const l = makeLeaf(ch, m2, c2, k + j, { scale: wall ? S_WALL : S_HI, pad: ch.classList.contains('item') ? ITEM_PAD : 0 });
          if (l) out.push(l);
          j++;
        }
      } else {
        // Halos des plafonniers : de simples dégradés, une petite texture suffit (mémoire).
        const cl = el.classList;
        const sc = cl.contains('ceil-glow') ? 0.15 : cl.contains('ceil-lamp') ? 0.7 : cl.contains('masonry--part') || cl.contains('ew-part') ? S_WALL : S_HI;
        const l = makeLeaf(el, m, cs, k, { scale: sc });
        if (l) out.push(l);
      }
      k++;
    }
  }

  /** Les feuilles d'une unité, relevées dans l'état actuel du DOM. */
  function survey(unit) {
    const leaves = [];
    if (unit.kind === 'seg') {
      const seg = unit.el;
      const m = localMatrix(seg, getComputedStyle(seg));
      let p = 0;
      walk(seg, m, leaves, {
        onPodium: (el, M) => {
          let u = units.find((x) => x.el === el);
          if (!u) { u = newUnit('pod', el, unit.seg); watchPodium(u); }
          u.base = M;
          p++;
        },
      });
    } else {
      const cs = getComputedStyle(unit.el);
      const m = unit.base.multiply(localMatrix(unit.el, cs));
      unit.spinM = null;
      walk(unit.el, m, leaves, { onSpin: (el, M) => { unit.spinM = M; unit.art = el.dataset.art; } });
    }
    return leaves;
  }

  function newUnit(kind, el, seg) {
    const u = { kind, el, seg, leaves: [], textures: [], vao: gl.createVertexArray(), vbo: gl.createBuffer(), ranges: [], trans: [], data: null, base: null, busy: null, again: false, dirty: false };
    units.push(u);
    return u;
  }

  /** Fait apparaître le DOM de la salle (le temps d'un relevé synchrone : aucune image n'est peinte entre-temps). */
  function withVisible(unit, fn) {
    const segEl = unit.kind === 'seg' ? unit.el : unit.el.closest('.seg');
    const wasHidden = segEl.hidden;
    const glOn = viewport.classList.contains('gl-on');
    segEl.hidden = false;
    if (glOn) viewport.classList.remove('gl-on');
    try { return fn(); } finally {
      if (glOn) viewport.classList.add('gl-on');
      segEl.hidden = wasHidden;
    }
  }

  /** Cuisson complète d'une unité : relevé, photos des feuilles, géométrie. */
  async function bake(unit) {
    if (unit.busy) { unit.again = true; return unit.busy; }
    unit.busy = (async () => {
      do {
        unit.again = false;
        await loadCSS();
        hc = document.documentElement.classList.contains('hc');
        const leaves = withVisible(unit, () => survey(unit));
        for (const l of leaves) if (!l.el.classList.contains('gl-leaf')) l.el.classList.add('gl-leaf');
        const tex = leaves.filter((l) => !l.solid && !l.floor);
        const big = tex.filter((l) => l.sw > OWN || l.sh > OWN);
        const small = tex.filter((l) => l.sw <= OWN && l.sh <= OWN);
        const textures = [];
        const breathe = () => new Promise((r) => setTimeout(r, 0));   // laisse passer une image entre deux planches
        for (const page of pack(big)) {
          await breathe();
          const pc = await renderPage(page);
          for (const it of page.items) {
            const c = document.createElement('canvas');
            c.width = it.sw; c.height = it.sh;
            c.getContext('2d').drawImage(pc, it.x, it.y, it.sw, it.sh, 0, 0, it.sw, it.sh);
            const t = texture(c);
            textures.push(t);
            it.leaf.tex = t;
            it.leaf.uv = [0, 0, 1, 1];
          }
        }
        for (const page of pack(small)) {
          await breathe();
          const pc = await renderPage(page);
          const c = document.createElement('canvas');
          c.width = page.w; c.height = page.h;
          c.getContext('2d').drawImage(pc, 0, 0);
          const t = texture(c, { maxLevel: 3 });
          textures.push(t);
          for (const it of page.items) {
            it.leaf.tex = t;
            // Un demi-texel de retrait : on ne lit jamais la marge transparente voisine.
            it.leaf.uv = [(it.x + 0.5) / page.w, (it.y + 0.5) / page.h, (it.x + it.sw - 0.5) / page.w, (it.y + it.sh - 0.5) / page.h];
          }
        }
        if (leaves.some((l) => l.floor) && !floorTex && TEX_DATA.floor) {
          const img = new Image();
          img.src = TEX_DATA.floor;
          await img.decode();
          floorTex = texture(img, { repeat: true });
        }
        for (const t of unit.textures) gl.deleteTexture(t);
        unit.textures = textures;
        unit.leaves = leaves;
        build(unit);
      } while (unit.again);
      unit.busy = null;
      requestDraw();
    })();
    return unit.busy;
  }

  /* ── Géométrie ── */
  const FLOATS = 10;
  function quad(arr, o, leaf) {
    const { M, w, h, pad } = leaf;
    const x0 = -pad, y0 = -pad, x1 = w + pad, y1 = h + pad;
    let u0, v0, u1, v1;
    if (leaf.floor) { u0 = x0 / 120; v0 = y0 / 720; u1 = x1 / 120; v1 = y1 / 720; }
    else if (leaf.uv) [u0, v0, u1, v1] = leaf.uv;
    else { u0 = v0 = 0; u1 = v1 = 1; }
    let r = leaf.op, g = leaf.op, b = leaf.op, a = leaf.op;
    if (leaf.solid) { const [cr, cg, cb, ca] = leaf.solid; a = ca * leaf.op; r = cr * a; g = cg * a; b = cb * a; }
    const P = [[x0, y0, u0, v0], [x1, y0, u1, v0], [x1, y1, u1, v1], [x0, y0, u0, v0], [x1, y1, u1, v1], [x0, y1, u0, v1]];
    for (const [x, y, u, v] of P) {
      const p = M.transformPoint(new DOMPoint(x, y, 0, 1));
      arr[o++] = p.x; arr[o++] = p.y; arr[o++] = p.z;
      arr[o++] = u; arr[o++] = v;
      arr[o++] = r; arr[o++] = g; arr[o++] = b; arr[o++] = a;
      arr[o++] = leaf.layer;
    }
    return o;
  }
  const texOf = (l) => (l.floor ? floorTex : l.tex || white);

  function build(unit) {
    // Murs en jeu (Mode Démolition) : dessinés en HTML par-dessus, on ne les dessine pas ici.
    const shown = unit.kind === 'seg' && overlaid.size ? unit.leaves.filter((l) => !l.el.closest('.gl-overlay')) : unit.leaves;
    const op = shown.filter((l) => !l.translucent);
    const tr = shown.filter((l) => l.translucent);
    // Opaques regroupées par texture (dans l'ordre du DOM à l'intérieur d'un groupe).
    const groups = new Map();
    for (const l of op) { const t = texOf(l); if (!groups.has(t)) groups.set(t, []); groups.get(t).push(l); }
    const order = [...groups.values()].flat().concat(tr);
    const arr = new Float32Array(order.length * 6 * FLOATS);
    let o = 0;
    unit.ranges = [];
    unit.trans = [];
    let first = 0;
    for (const [t, list] of groups) {
      for (const l of list) o = quad(arr, o, l);
      unit.ranges.push({ tex: t, first, count: list.length * 6 });
      first += list.length * 6;
    }
    for (const l of tr) {
      o = quad(arr, o, l);
      const c = l.M.transformPoint(new DOMPoint(l.w / 2, l.h / 2, 0, 1));
      unit.trans.push({ tex: texOf(l), first, count: 6, c: [c.x, c.y, c.z], unit });
      first += 6;
    }
    unit.order = order;
    unit.data = arr;
    gl.bindVertexArray(unit.vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, unit.vbo);
    gl.bufferData(gl.ARRAY_BUFFER, arr, unit.kind === 'pod' ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    const S = FLOATS * 4;
    gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 3, gl.FLOAT, false, S, 0);
    gl.enableVertexAttribArray(1); gl.vertexAttribPointer(1, 2, gl.FLOAT, false, S, 12);
    gl.enableVertexAttribArray(2); gl.vertexAttribPointer(2, 4, gl.FLOAT, false, S, 20);
    gl.enableVertexAttribArray(3); gl.vertexAttribPointer(3, 1, gl.FLOAT, false, S, 36);
    gl.bindVertexArray(null);
  }

  /** Vitrine animée (secousse, objet qui tourne ou tombe, éclats) : on relit seulement les matrices. */
  function refreshMatrices(unit) {
    const fresh = withVisible(unit, () => survey(unit));
    if (fresh.length !== unit.leaves.length || fresh.some((l, i) => l.el !== unit.leaves[i].el)) { unit.dirty = true; return; }
    fresh.forEach((l, i) => { unit.leaves[i].M = l.M; });
    let o = 0;
    for (const l of unit.order) o = quad(unit.data, o, l);
    const tr = unit.order.filter((l) => l.translucent);
    tr.forEach((l, i) => { const c = l.M.transformPoint(new DOMPoint(l.w / 2, l.h / 2, 0, 1)); unit.trans[i].c = [c.x, c.y, c.z]; });
    gl.bindBuffer(gl.ARRAY_BUFFER, unit.vbo);
    gl.bufferSubData(gl.ARRAY_BUFFER, 0, unit.data);
  }

  function watchPodium(unit) {
    let t = 0;
    const strip = (v) => (v || '').split(/\s+/).filter((c) => c && c !== 'gl-leaf').sort().join(' ');
    new MutationObserver((recs) => {
      // Nos propres marques (classe gl-leaf) ne comptent pas comme un changement.
      if (recs.every((r) => r.type === 'attributes' && strip(r.oldValue) === strip(r.target.getAttribute('class')))) return;
      clearTimeout(t);
      t = setTimeout(() => bake(unit), 30);
      requestDraw();
    }).observe(unit.el, { attributes: true, attributeFilter: ['class'], attributeOldValue: true, childList: true, subtree: true });
  }

  /* ── Rendu ── */
  let view = new DOMMatrix();
  let P = 700;
  let mode = 'css';
  let W = 0, H = 0;
  const proj = new Float32Array(16);
  let raf = 0;

  function resize() {
    W = viewport.clientWidth; H = viewport.clientHeight;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const bw = Math.round(W * dpr), bh = Math.round(H * dpr);
    if (canvas.width !== bw || canvas.height !== bh) { canvas.width = bw; canvas.height = bh; }
  }

  function draw() {
    raf = 0;
    if (mode !== 'gl' || document.hidden) return;
    resize();
    if (!W || !H) return;
    proj.fill(0);
    proj[0] = 2 * P / W;
    proj[5] = -2 * P / H;
    proj[10] = (FAR + NEAR) / (NEAR - FAR);
    proj[11] = -1;
    proj[14] = 2 * FAR * NEAR / (NEAR - FAR);

    // Vitrines en mouvement : matrices relues à chaque image tant que dure l'animation.
    let animating = false;
    for (const u of units) {
      if (u.kind !== 'pod' || !u.order || u.busy) continue;
      if (u.el.getAnimations({ subtree: true }).length) { refreshMatrices(u); animating = true; }
    }

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0.07, 0.06, 0.045, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(uView, false, view.toFloat32Array());
    gl.uniformMatrix4fv(uProj, false, proj);
    gl.uniform1i(uTex, 0);
    gl.activeTexture(gl.TEXTURE0);
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);

    // 1. Surfaces opaques (les pixels transparents d'une texture sont écartés : les trous restent des trous).
    gl.depthMask(true);
    gl.uniform1f(uCut, 0.04);
    const trans = [];
    for (const u of units) {
      if (!u.order || (u.kind === 'pod' && podHidden.has(u.seg))) continue;
      gl.bindVertexArray(u.vao);
      for (const r of u.ranges) { gl.bindTexture(gl.TEXTURE_2D, r.tex); gl.drawArrays(gl.TRIANGLES, r.first, r.count); }
      for (const t of u.trans) trans.push(t);
    }
    // 1 bis. Objets des vitrines, éclairés (lumière du plafond, un peu vers les visiteurs).
    const models = units.filter((u) => u.kind === 'pod' && u.order && u.spinM && !podHidden.has(u.seg) && readyMesh(u.art));
    if (models.length) {
      gl.useProgram(mprog);
      gl.uniformMatrix4fv(mu.uView, false, view.toFloat32Array());
      gl.uniformMatrix4fv(mu.uProj, false, proj);
      const dir = (x, y, z) => { const p = view.transformPoint(new DOMPoint(x, y, z, 0)); const l = Math.hypot(p.x, p.y, p.z) || 1; return [p.x / l, p.y / l, p.z / l]; };
      gl.uniform3fv(mu.uL, dir(0.35, -1, 0.5));
      gl.uniform3fv(mu.uUp, dir(0, -1, 0));
      gl.uniform1f(mu.uCut, 0.04);
      for (const u of models) {
        const g = readyMesh(u.art);
        gl.uniformMatrix4fv(mu.uModel, false, u.spinM.toFloat32Array());
        gl.bindVertexArray(g.vao);
        gl.drawArrays(gl.TRIANGLES, 0, g.opN);
        if (g.trN) trans.push({ model: g, M: u.spinM, c: [u.spinM.m41, u.spinM.m42 - 80, u.spinM.m43] });
      }
      gl.useProgram(prog);
    }
    // 2. Verre, halos, gravats : du plus lointain au plus proche, sans écrire la profondeur.
    if (trans.length) {
      const e = view;
      for (const t of trans) t.d = e.m13 * t.c[0] + e.m23 * t.c[1] + e.m33 * t.c[2] + e.m43;
      trans.sort((a, b) => a.d - b.d);
      gl.depthMask(false);
      gl.uniform1f(uCut, 0.003);
      let cur = prog;
      for (const t of trans) {
        if (t.model) {
          if (cur !== mprog) { gl.useProgram(mprog); gl.uniform1f(mu.uCut, 0.003); cur = mprog; }
          gl.uniformMatrix4fv(mu.uModel, false, t.M.toFloat32Array());
          gl.bindVertexArray(t.model.vao);
          gl.drawArrays(gl.TRIANGLES, t.model.opN, t.model.trN);
          continue;
        }
        if (cur !== prog) { gl.useProgram(prog); cur = prog; }
        gl.bindVertexArray(t.unit.vao);
        gl.bindTexture(gl.TEXTURE_2D, t.tex);
        gl.drawArrays(gl.TRIANGLES, t.first, t.count);
      }
      gl.depthMask(true);
    }
    gl.bindVertexArray(null);
    for (const u of units) if (u.dirty && !u.busy) { u.dirty = false; bake(u); }
    if (animating || units.some((u) => u.busy)) requestDraw();
  }

  function requestDraw() {
    if (!raf && mode === 'gl') raf = requestAnimationFrame(draw);
  }

  document.addEventListener('visibilitychange', () => { if (!document.hidden) requestDraw(); });

  /** Le navigateur sait-il photographier du HTML dans une texture ? (Safari : non → rendu CSS). */
  async function probe() {
    try {
      const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="4" height="4"><foreignObject width="4" height="4"><div xmlns="http://www.w3.org/1999/xhtml" style="width:4px;height:4px;background:#f00"></div></foreignObject></svg>';
      const img = new Image();
      img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
      await img.decode();
      const c = document.createElement('canvas');
      c.width = c.height = 4;
      const g = c.getContext('2d');
      g.drawImage(img, 0, 0);
      const px = g.getImageData(1, 1, 1, 1).data;
      return px[0] > 200 && px[3] > 200;
    } catch { return false; }
  }

  return {
    probe,
    /** Cuisson de toutes les salles (écran de chargement). */
    async bakeAll(segEls, onStep) {
      units.length = 0;
      for (let s = 0; s < segEls.length; s++) {
        const u = newUnit('seg', segEls[s], s);
        await bake(u);
        for (const p of units.filter((x) => x.kind === 'pod' && x.seg === s)) await bake(p);
        if (onStep) onStep(s);
      }
    },
    /** Recuit des salles dont le DOM a changé (dégâts, restauration, contraste…). */
    async rebake(segIdx) {
      const list = units.filter((u) => segIdx.includes(u.seg));
      for (const u of list) if (u.kind === 'seg') await bake(u);
      for (const u of units.filter((x) => x.kind === 'pod' && segIdx.includes(x.seg))) await bake(u);
    },
    /**
     * Mode Démolition sans quitter WebGL : les éléments donnés (le mur en jeu, sa vue sur 2046,
     * ses gravats) sont affichés en HTML par-dessus le rendu, et retirés du dessin WebGL ;
     * les vitrines des salles données sont masquées. `setOverlay(null)` rend tout à WebGL.
     */
    setOverlay(els, podSegs = []) {
      const segs = new Set();
      const segOf = (el) => { const sg = el.closest('.seg'); return sg ? units.find((u) => u.kind === 'seg' && u.el === sg) : null; };
      for (const el of overlaid) { el.classList.remove('gl-overlay'); const u = segOf(el); if (u) segs.add(u); }
      overlaid.clear();
      for (const el of els || []) { if (!el) continue; el.classList.add('gl-overlay'); overlaid.add(el); const u = segOf(el); if (u) segs.add(u); }
      podHidden.clear();
      for (const sg of podSegs) podHidden.add(sg);
      for (const u of segs) if (u.order) build(u);
      requestDraw();
    },
    setMode(m) {
      mode = m;
      if (m === 'gl') for (const u of units) if (u.kind === 'pod' && u.art) wantMesh(u.art, false);
      viewport.classList.toggle('gl-on', m === 'gl');
      canvas.hidden = m !== 'gl';
      requestDraw();
    },
    get mode() { return mode; },
    /** Caméra : la même transformation que celle du CSS (sans le translateZ(P) initial). */
    render(tf, perspective) {
      view = new DOMMatrix(tf);
      P = perspective;
      if (mode === 'gl') { if (raf) { cancelAnimationFrame(raf); raf = 0; } draw(); }
    },
    requestDraw,
    stats() {
      let px = 0, n = 0;
      for (const u of units) for (const l of u.leaves) { n++; if (l.sw) px += l.sw * l.sh; }
      return { units: units.length, leaves: n, texels: px };
    },
  };
}
