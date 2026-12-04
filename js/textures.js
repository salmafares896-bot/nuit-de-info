/**
 * Textures procédurales (aucune image externe, donc libres de droits) :
 * peintes une seule fois sur un petit canevas, puis servies comme images
 * (blob PNG) via des variables CSS. Le navigateur les rastérise une fois,
 * le GPU les répète : aucun coût par image affichée.
 *
 * Style « dessin animé réaliste » : de grands aplats peints, quelques touches
 * de pinceau, des contours nets ; pas de bruit photographique.
 *
 *   --tx-stone   pierre calcaire : taches douces, éclats et pores (voile transparent)
 *   --tx-floor   parquet de chêne : lames, joints marqués, fil du bois au trait
 *   --tx-wood    fil du bois des lambris (voile transparent)
 *   --tx-ashlar  appareil de pierre de taille du mur d'entrée (voile transparent)
 */

let done = false;

/** Générateur pseudo-aléatoire déterministe : la même texture à chaque visite. */
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function canvas(w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')];
}

/** Dessine `fn` neuf fois décalé d'une période : la texture se raccorde sans couture. */
function tiled(g, W, H, fn) {
  for (const dx of [-W, 0, W]) for (const dy of [-H, 0, H]) {
    g.save(); g.translate(dx, dy); fn(); g.restore();
  }
}

/** Pierre calcaire peinte : voile transparent posé sur la teinte de chaque salle. */
function stone() {
  const S = 256;
  const [c, g] = canvas(S, S);
  const r = rng(2046);
  // Grandes taches de lavis, claires ou chaudes, aux bords doux.
  for (let i = 0; i < 16; i++) {
    const x = r() * S, y = r() * S, rx = 28 + r() * 60, ry = rx * (0.5 + r() * 0.4);
    const light = r() < 0.5;
    const grd = g.createRadialGradient(0, 0, 0, 0, 0, 1);
    grd.addColorStop(0, light ? 'rgba(255,250,235,.22)' : 'rgba(150,110,70,.12)');
    grd.addColorStop(0.7, light ? 'rgba(255,250,235,.1)' : 'rgba(150,110,70,.05)');
    grd.addColorStop(1, 'rgba(0,0,0,0)');
    const a = r() * Math.PI;
    tiled(g, S, S, () => {
      g.translate(x, y); g.rotate(a); g.scale(rx, ry);
      g.fillStyle = grd;
      g.beginPath(); g.arc(0, 0, 1, 0, Math.PI * 2); g.fill();
    });
  }
  // Coups de pinceau horizontaux, très légers (la pierre a été taillée).
  g.lineCap = 'round';
  for (let i = 0; i < 22; i++) {
    const x = r() * S, y = r() * S, l = 20 + r() * 50;
    g.strokeStyle = r() < 0.6 ? 'rgba(255,255,245,.14)' : 'rgba(120,90,60,.08)';
    g.lineWidth = 2 + r() * 4;
    tiled(g, S, S, () => { g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + (r() - 0.5) * 4, x + l, y); g.stroke(); });
  }
  // Éclats : petits arcs sombres soulignés d'une lumière, façon trait de dessin.
  for (let i = 0; i < 9; i++) {
    const x = r() * S, y = r() * S, w = 4 + r() * 8, a = r() * Math.PI;
    tiled(g, S, S, () => {
      g.translate(x, y); g.rotate(a);
      g.strokeStyle = 'rgba(90,65,40,.35)'; g.lineWidth = 1.4;
      g.beginPath(); g.arc(0, 0, w, 0.2, Math.PI - 0.2); g.stroke();
      g.strokeStyle = 'rgba(255,255,255,.35)';
      g.beginPath(); g.arc(0, -1.5, w, 0.3, Math.PI - 0.3); g.stroke();
    });
  }
  // Pores du calcaire.
  for (let i = 0; i < 260; i++) {
    g.fillStyle = `rgba(110,80,50,${0.1 + r() * 0.14})`;
    const x = r() * S, y = r() * S, s = 0.8 + r() * 1.4;
    g.beginPath(); g.ellipse(x, y, s, s * 0.8, 0, 0, Math.PI * 2); g.fill();
  }
  return c;
}

/** Parquet de chêne peint : deux lames de 60 px, joints nets, fil du bois au trait. */
function floor() {
  const W = 120, H = 720;
  const [c, g] = canvas(W, H);
  const r = rng(1789);
  const tones = ['#a86f3e', '#b57a45', '#9d6637', '#b07443', '#a26a3a', '#ba804b'];
  g.lineCap = 'round';
  for (let p = 0; p < 2; p++) {
    const x0 = p * 60;
    const cuts = p === 0 ? [0, 250, 480, 720] : [0, 120, 370, 600, 720];
    for (let k = 0; k < cuts.length - 1; k++) {
      const y0 = cuts[k], y1 = cuts[k + 1];
      g.fillStyle = tones[(p * 3 + k) % tones.length];
      g.fillRect(x0, y0, 60, y1 - y0);
      // ombre propre en bas de la planche, lumière en haut (cel-shading)
      g.fillStyle = 'rgba(60,30,10,.12)';
      g.fillRect(x0, y0, 60, y1 - y0);
      g.fillStyle = 'rgba(255,225,180,.14)';
      g.fillRect(x0 + 6, y0, 14, y1 - y0);
      // Fil du bois : quelques longues courbes, comme tracées au pinceau.
      for (let l = 0; l < 5; l++) {
        const bx = x0 + 8 + r() * 44;
        const amp = 1 + r() * 3, f = 0.008 + r() * 0.012, ph = r() * 6;
        g.strokeStyle = `rgba(80,42,16,${0.22 + r() * 0.15})`;
        g.lineWidth = 1 + r() * 0.8;
        g.beginPath();
        for (let y = y0 + 6; y <= y1 - 6; y += 10) {
          const x = bx + Math.sin(y * f + ph) * amp;
          if (y === y0 + 6) g.moveTo(x, y); else g.lineTo(x, y);
        }
        g.stroke();
      }
      // Un nœud dessiné (ovale cerné) sur certaines planches.
      if (r() < 0.45) {
        const nx = x0 + 16 + r() * 28, ny = y0 + 30 + r() * (y1 - y0 - 60);
        g.fillStyle = 'rgba(90,48,20,.45)';
        g.strokeStyle = 'rgba(70,36,14,.55)';
        g.lineWidth = 1.2;
        g.beginPath(); g.ellipse(nx, ny, 4, 7, 0, 0, Math.PI * 2); g.fill();
        g.beginPath(); g.ellipse(nx, ny, 7, 12, 0, 0, Math.PI * 2); g.stroke();
      }
      // Joint de bout, bien net.
      g.fillStyle = '#4a2a12';
      g.fillRect(x0, y0, 60, 2);
    }
    // Joint entre les lames.
    g.fillStyle = '#4a2a12';
    g.fillRect(x0 + 58, 0, 2, H);
  }
  return c;
}

/** Fil du bois des lambris : quelques longues veines (voile transparent). */
function wood() {
  const W = 256, H = 120;
  const [c, g] = canvas(W, H);
  const r = rng(42);
  g.lineCap = 'round';
  for (let l = 0; l < 11; l++) {
    const by = 8 + r() * (H - 16);
    const amp = 1 + r() * 2.5, f = (2 * Math.PI * (1 + ((r() * 2) | 0))) / W, ph = r() * 6;
    g.strokeStyle = r() < 0.7 ? `rgba(50,28,10,${0.16 + r() * 0.12})` : `rgba(255,235,200,${0.12 + r() * 0.08})`;
    g.lineWidth = 1 + r() * 1.2;
    g.beginPath();
    for (let x = 0; x <= W; x += 8) {
      const y = by + Math.sin(x * f + ph) * amp;
      if (x === 0) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
  }
  return c;
}

/** Pierre de taille : deux assises décalées, joints cernés, arêtes éclairées, éclats. */
function ashlar() {
  const W = 320, H = 160, C = 80;
  const [c, g] = canvas(W, H);
  const r = rng(1889);
  for (let row = 0; row < 2; row++) {
    const y0 = row * C;
    const off = row ? 80 : 0;
    for (let k = -1; k < 2; k++) {
      const x0 = off + k * 160;
      // teinte légèrement différente par bloc
      g.fillStyle = r() < 0.5 ? `rgba(255,250,235,${0.08 + r() * 0.1})` : `rgba(120,90,60,${0.04 + r() * 0.06})`;
      g.fillRect(x0, y0, 160, C);
      // voile doux dans le bloc
      for (let i = 0; i < 3; i++) {
        const grd = g.createRadialGradient(x0 + 20 + r() * 120, y0 + 10 + r() * 60, 0, x0 + 80, y0 + 40, 70);
        grd.addColorStop(0, 'rgba(255,252,240,.16)');
        grd.addColorStop(1, 'rgba(255,252,240,0)');
        g.fillStyle = grd;
        g.fillRect(x0, y0, 160, C);
      }
      // arête éclairée en haut et à gauche, ombre en bas et à droite
      g.fillStyle = 'rgba(255,255,248,.5)';
      g.fillRect(x0 + 3, y0 + 3, 154, 4);
      g.fillRect(x0 + 3, y0 + 3, 3, C - 6);
      g.fillStyle = 'rgba(70,48,25,.2)';
      g.fillRect(x0 + 3, y0 + C - 9, 154, 6);
      g.fillRect(x0 + 151, y0 + 3, 6, C - 6);
      // joints
      g.fillStyle = 'rgba(70,55,40,.6)';
      g.fillRect(x0, y0, 3, C);
      g.fillRect(x0, y0, 160, 3);
      // un ou deux éclats dessinés
      const n = r() < 0.6 ? 1 : 2;
      for (let i = 0; i < n; i++) {
        const ex = x0 + 20 + r() * 120, ey = y0 + 15 + r() * 50, w = 4 + r() * 7;
        g.strokeStyle = 'rgba(90,65,40,.4)'; g.lineWidth = 1.4;
        g.beginPath(); g.arc(ex, ey, w, 0.2, Math.PI - 0.2); g.stroke();
        g.strokeStyle = 'rgba(255,255,255,.4)';
        g.beginPath(); g.arc(ex, ey - 1.5, w, 0.3, Math.PI - 0.3); g.stroke();
      }
    }
  }
  for (let i = 0; i < 220; i++) {
    g.fillStyle = `rgba(110,80,50,${0.08 + r() * 0.12})`;
    g.beginPath(); g.arc(r() * W, r() * H, 0.7 + r() * 1.2, 0, Math.PI * 2); g.fill();
  }
  return c;
}

/** Peint les textures puis les publie comme variables CSS.
 *  Renvoie une promesse résolue quand toutes les images sont décodées et prêtes à l'emploi. */
let ready = null;
/** Les mêmes textures en data URL (pour la cuisson WebGL : une image SVG ne lit pas les blob:). */
export const TEX_DATA = {};
export function initTextures() {
  if (ready) return ready;
  done = true;
  const root = document.documentElement.style;
  const jobs = { stone, floor, wood, ashlar };
  ready = Promise.all(Object.keys(jobs).map((name) => new Promise((resolve) => {
    const c = jobs[name]();
    // Copie data: pour le rendu WebGL (recopiée dans chaque planche cuite) : WebP, 4 fois plus
    // léger que le PNG et toujours transparent ; PNG si le navigateur ne sait pas l'encoder.
    const webp = c.toDataURL('image/webp', 0.9);
    TEX_DATA[name] = webp.startsWith('data:image/webp') ? webp : c.toDataURL('image/png');
    c.toBlob((b) => {
      c.width = c.height = 0; // libère la mémoire du canevas
      if (!b) { resolve(); return; }
      const url = URL.createObjectURL(b);
      const img = new Image();
      img.src = url;
      // Décodée d'avance : la première fois qu'un mur l'affiche, rien à attendre.
      img.decode().catch(() => {}).then(() => { root.setProperty(`--tx-${name}`, `url("${url}")`); resolve(); });
    });
  })));
  return ready;
}
