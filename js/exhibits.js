/**
 * exhibits.js — Inventions exposées en volume sur des podiums (CSS 3D pur).
 * ---------------------------------------------------------------------------
 * Chaque objet est assemblé à partir de quelques primitives : boîtes, prismes,
 * disques, anneaux, cônes. Une « face » est un simple élément HTML transformé
 * en 3D : pas de WebGL, pas de maillage, pas de texture téléchargée.
 * Un objet compte 5 à 25 faces ; le DOM est construit une seule fois.
 *
 * Repère local : origine au centre du dessus du socle, y vers le bas (donc
 * l'objet est en y négatif), z vers le visiteur.
 */

const r1 = (n) => Math.round(n * 10) / 10;

/** Une face : centrée sur l'origine, puis placée par `tf`. */
function face(w, h, tf, bg, extra = '', cls = '') {
  return `<i class="f${cls ? ` ${cls}` : ''}" style="width:${r1(w)}px;height:${r1(h)}px;margin:${r1(-h / 2)}px 0 0 ${r1(-w / 2)}px;transform:${tf};background:${bg}${extra ? `;${extra}` : ''}"></i>`;
}

/** Groupe 3D positionné. */
function grp(tf, inner) {
  return `<b class="g" style="transform:${tf}">${inner}</b>`;
}

/** Couleur ombrée : le dessus plus clair, les côtés plus sombres (lumière zénithale). */
const hsl = (h, s, l, a = 1) => `hsl(${h} ${s}% ${Math.max(0, Math.min(100, l))}%${a < 1 ? ` / ${a}` : ''})`;

/** Boîte (parallélépipède) de centre (x, y, z). `bg` peut remplacer les fonds par face. */
function box(w, h, d, [H, S, L], { x = 0, y = 0, z = 0, top, front, bottom = false, alpha = 1, extra = '' } = {}) {
  const c = (dl) => hsl(H, S, L + dl, alpha);
  let out = '';
  out += face(w, h, `translate3d(${x}px,${y}px,${z + d / 2}px)`, front || c(0), extra);
  out += face(w, h, `translate3d(${x}px,${y}px,${z - d / 2}px) rotateY(180deg)`, c(-14), extra);
  out += face(d, h, `translate3d(${x + w / 2}px,${y}px,${z}px) rotateY(90deg)`, c(-8), extra);
  out += face(d, h, `translate3d(${x - w / 2}px,${y}px,${z}px) rotateY(-90deg)`, c(-10), extra);
  out += face(w, d, `translate3d(${x}px,${y - h / 2}px,${z}px) rotateX(90deg)`, top || c(10), extra);
  if (bottom) out += face(w, d, `translate3d(${x}px,${y + h / 2}px,${z}px) rotateX(-90deg)`, c(-20), extra);
  return out;
}

/** Prisme régulier à n côtés (axe vertical). */
function prism(n, r, h, [H, S, L], { y = 0, top } = {}) {
  const a = Math.PI / n;
  const side = 2 * r * Math.sin(a);
  const ap = r * Math.cos(a);
  let out = '';
  for (let i = 0; i < n; i++) {
    out += face(side, h, `translate3d(0,${y}px,0) rotateY(${r1(i * 360 / n + 180 / n)}deg) translateZ(${r1(ap)}px)`, hsl(H, S, L - 6 + 10 * Math.cos(i * 2 * a)));
  }
  const pts = [];
  for (let i = 0; i < n; i++) {
    const t = i * 2 * a;
    pts.push(`${r1(50 + 50 * Math.cos(t))}% ${r1(50 + 50 * Math.sin(t))}%`);
  }
  out += face(2 * r, 2 * r, `translate3d(0,${y - h / 2}px,0) rotateX(90deg) rotateZ(${180 / n}deg)`, top || hsl(H, S, L + 10), `clip-path:polygon(${pts.join(',')})`);
  return out;
}

/** Disque (ou anneau si `ring` > 0) dans le plan vertical, tourné de `ry` autour de l'axe y. */
function disc(r, bg, { x = 0, y = 0, z = 0, ry = 0, rx = 0, ring = 0, half = false } = {}) {
  const extra = `border-radius:50%${ring ? `;box-shadow:inset 0 0 0 ${ring}px ${bg}` : ''}${half ? ';clip-path:inset(0 0 50% 0)' : ''}`;
  return face(2 * r, 2 * r, `translate3d(${x}px,${y}px,${z}px) rotateY(${ry}deg) rotateX(${rx}deg)`, ring ? 'transparent' : bg, extra, 'dbl');
}

/** Cône ouvert vers le bas (canopée de parapluie), sommet en (0, y). */
function cone(n, r, h, colors, y) {
  const a = Math.PI / n;
  const base = 2 * r * Math.sin(a);
  const ap = r * Math.cos(a);
  const slant = Math.hypot(h, ap);
  const tilt = Math.acos(h / slant) * 180 / Math.PI;
  let out = '';
  for (let i = 0; i < n; i++) {
    // origine en haut au centre : le sommet ; la face s'incline vers l'extérieur
    out += `<i class="f dbl" style="width:${r1(base)}px;height:${r1(slant)}px;margin-left:${r1(-base / 2)}px;transform-origin:50% 0;transform:translate3d(0,${y}px,0) rotateY(${r1(i * 360 / n)}deg) rotateX(${r1(tilt)}deg);background:${colors[i % colors.length]};clip-path:polygon(50% 0,100% 100%,0 100%)"></i>`;
  }
  return out;
}

/** Faces d'un dé : points noirs en dégradés radiaux. */
function pips(n) {
  const P = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] }[n];
  return P.map(([x, y]) => `radial-gradient(circle at ${x}% ${y}%, #1b1b2a 0 9%, transparent 10%)`).join(',') + ',linear-gradient(135deg,#fdfcf7,#dcd8cc)';
}

/** Image SVG en ligne (guillemets doubles uniquement à l'intérieur). */
const svg = (s) => `url('data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" ${s}</svg>`)}')`;

/** Baleines d'une canopée conique : arêtes fines entre les pans. */
function ribs(n, r, h, y, color) {
  const a = Math.PI / n;
  const len = Math.hypot(h, r);
  const tilt = Math.atan2(r, h) * 180 / Math.PI;
  let out = '';
  for (let i = 0; i < n; i++) {
    out += `<i class="f dbl" style="width:3px;height:${r1(len + 4)}px;margin-left:-1.5px;transform-origin:50% 0;transform:translate3d(0,${y}px,0) rotateY(${r1(i * 360 / n + 180 / n)}deg) rotateX(${r1(tilt)}deg);background:${color}"></i>`;
  }
  return out;
}

/** Bande lumineuse très fine (LED, liseré) : une face double, sans volume. */
const led = (w, h, tf, color) => face(w, h, tf, color, `box-shadow:0 0 10px ${color}`, 'dbl');

/* ─────────────── Les objets ─────────────── */

const OBJECTS = {
  /** Le Cube (2021) : un cube de verre lumineux, un cube plein en son cœur, sur un socle d'acier. */
  cube() {
    const glass = 'linear-gradient(135deg, hsl(190 90% 75% / .35), hsl(200 90% 55% / .18))';
    const core = (n) => `linear-gradient(135deg, hsl(45 95% ${62 + n}%), hsl(30 90% ${44 + n}%))`;
    return box(128, 8, 128, [215, 12, 28], { y: -4 })
      + led(128, 3, 'translate3d(0,-8px,64.5px)', 'hsl(190 100% 70%)')
      + box(110, 110, 110, [195, 80, 60], { y: -64, front: glass, top: glass, extra: 'box-shadow:inset 0 0 0 2px hsl(190 100% 85% / .8), 0 0 24px hsl(190 100% 70% / .35)', alpha: 0.22 })
      + grp('translate3d(0,-64px,0) rotateX(35deg) rotateZ(35deg)', box(46, 46, 46, [45, 90, 55], { front: core(6), top: core(14) })
        + box(60, 6, 6, [190, 90, 70], { alpha: 0.6 }) + box(6, 60, 6, [190, 90, 70], { alpha: 0.6 }));
  },
  /** Boîte Octogonale (2022) : la boîte à pizza à huit côtés, couvercle et logo « 8 ». */
  octobox() {
    const lid = `${svg('viewBox="0 0 100 100"><circle cx="50" cy="50" r="30" fill="none" stroke="#b5301f" stroke-width="4"/><text x="50" y="66" font-family="Georgia,serif" font-size="46" font-weight="700" text-anchor="middle" fill="#b5301f">8</text><path d="M14 50h8M78 50h8M50 14v8M50 78v8" stroke="#7a4a22" stroke-width="2"/>')} center / 100% 100% no-repeat, radial-gradient(circle, hsl(36 55% 76%), hsl(32 45% 64%))`;
    return grp('translate3d(0,-44px,0) rotateX(-22deg)',
      prism(8, 82, 30, [32, 45, 58], { y: 0, top: lid })
      + prism(8, 84, 6, [28, 40, 46], { y: -15 })        // rebord du couvercle
      + prism(8, 80, 4, [24, 30, 34], { y: 17 }))         // fond, plus sombre
      + disc(18, 'hsl(4 70% 52%)', { x: 74, y: -46, z: 28, ry: 70 }); // pastille « chaud »
  },
  /** Parapluie Kosmo (2020) : canopée à huit pans, baleines, embout, coulisse et poignée en J. */
  umbrella() {
    const steel = [210, 8, 62];
    return box(5, 168, 5, steel, { y: -86 })
      + box(10, 12, 10, [210, 8, 48], { y: -136 })          // coulisse sous la canopée
      + box(8, 40, 8, [25, 40, 30], { y: -14 })             // poignée (bois)
      + box(26, 8, 8, [25, 40, 30], { y: 4, x: 11 })
      + box(8, 16, 8, [25, 40, 30], { y: -4, x: 24 })
      + cone(8, 104, 50, ['hsl(262 60% 52%)', 'hsl(48 90% 60%)'], -176)
      + ribs(8, 104, 50, -176, 'hsl(220 10% 25%)')
      + box(4, 22, 4, steel, { y: -184 })                    // embout
      + disc(4, 'hsl(48 90% 70%)', { y: -196, rx: 90 });
  },
  /** Dé Fexora (2037) : un dé électronique certifié non truqué, sur son socle de recharge. */
  dice() {
    const s = 86;
    const f = (tf, n) => face(s, s, tf, pips(n), 'border-radius:14px;box-shadow:inset 0 0 0 2px rgba(0,0,0,.08), inset 0 -6px 10px rgba(0,0,0,.08)');
    return box(110, 10, 110, [220, 20, 18], { y: -5, top: 'radial-gradient(circle, hsl(140 80% 55% / .55) 0 30%, hsl(220 20% 22%) 60%)' })
      + led(110, 2, 'translate3d(0,-9px,55.5px)', 'hsl(140 80% 55%)')
      + grp('translate3d(0,-70px,0) rotateX(-18deg) rotateY(28deg)',
        f(`translateZ(${s / 2}px)`, 1) + f(`rotateY(180deg) translateZ(${s / 2}px)`, 6) + f(`rotateY(90deg) translateZ(${s / 2}px)`, 3)
        + f(`rotateY(-90deg) translateZ(${s / 2}px)`, 4) + f(`rotateX(90deg) translateZ(${s / 2}px)`, 5) + f(`rotateX(-90deg) translateZ(${s / 2}px)`, 2));
  },
  /** Le Park (2028) : la maison qui se déplie en dix minutes (jardin, cheminée, panneaux solaires). */
  house() {
    const roof = 'repeating-linear-gradient(0deg, hsl(8 55% 42%) 0 8px, hsl(8 55% 34%) 8px 10px)';
    const solar = 'repeating-linear-gradient(90deg, transparent 0 15px, hsl(210 30% 70% / .6) 15px 16px), repeating-linear-gradient(0deg, transparent 0 13px, hsl(210 30% 70% / .6) 13px 14px), linear-gradient(135deg, hsl(220 60% 30%), hsl(220 70% 18%))';
    const win = (x) => `linear-gradient(hsl(38 30% 92%), hsl(38 30% 92%)) ${x} 30% / 2px 18px no-repeat, linear-gradient(hsl(48 90% 75%), hsl(200 60% 70%)) ${x} 30% / 22px 18px no-repeat`;
    const front = `radial-gradient(circle, hsl(45 80% 60%) 0 2px, transparent 3px) 54% 82% / 100% 100% no-repeat, linear-gradient(hsl(200 40% 30%), hsl(200 40% 30%)) 50% 100% / 22px 42px no-repeat, ${win('18%')}, ${win('82%')}, hsl(38 40% 82%)`;
    const side = `${win('50%')}, hsl(38 34% 72%)`;
    const slope = Math.hypot(48, 48);
    return box(160, 6, 126, [100, 40, 38], { y: -3, top: 'radial-gradient(circle at 30% 70%, hsl(100 45% 46%), hsl(100 40% 34%))' })
      + box(124, 70, 92, [38, 40, 82], { y: -41, front })
      + face(92, 70, 'translate3d(62.5px,-41px,0) rotateY(90deg)', side)
      + face(92, 70, 'translate3d(-62.5px,-41px,0) rotateY(-90deg)', side)
      + face(132, slope, 'translate3d(0,-100px,23px) rotateX(45deg)', roof)
      + face(72, 44, 'translate3d(-18px,-100.5px,24px) rotateX(45deg)', solar, 'box-shadow:0 0 0 2px hsl(210 10% 70%)')
      + face(132, slope, 'translate3d(0,-100px,-23px) rotateY(180deg) rotateX(45deg)', roof)
      + face(92, 46, 'translate3d(62px,-99px,0) rotateY(90deg)', hsl(38, 35, 72), 'clip-path:polygon(50% 0,100% 100%,0 100%)')
      + face(92, 46, 'translate3d(-62px,-99px,0) rotateY(-90deg)', hsl(38, 35, 70), 'clip-path:polygon(50% 0,100% 100%,0 100%)')
      + box(16, 34, 16, [8, 30, 40], { x: 34, y: -124, z: -14 })
      + box(110, 3, 3, [8, 40, 28], { y: -124 })                 // faîtage
      + box(30, 4, 14, [30, 15, 62], { y: -8, z: 53 });          // perron
  },
  /** Cyber-Crunch (2033) : le melon high-tech, circuits dorés, feuille et tige LED. */
  melon() {
    const skin = 'repeating-linear-gradient(0deg, transparent 0 17px, hsl(48 90% 62% / .55) 17px 18px), repeating-linear-gradient(90deg, hsl(105 45% 30%) 0 9px, hsl(95 50% 46%) 9px 20px)';
    let out = '';
    for (let i = 0; i < 8; i++) out += disc(58, skin, { y: -60, ry: i * 22.5 });
    out += disc(58, 'radial-gradient(circle, hsl(30 90% 65%) 0 50%, hsl(48 90% 62%) 51% 53%, hsl(95 45% 40%) 55%)', { y: -60, rx: 90 });
    return out + disc(40, 'radial-gradient(circle, rgba(0,0,0,.35), transparent 70%)', { y: -1, rx: 90 })
      + box(5, 18, 5, [100, 40, 30], { y: -124 })
      + led(5, 6, 'translate3d(0,-135px,0)', 'hsl(160 100% 60%)')
      + face(34, 18, 'translate3d(16px,-126px,0) rotateX(80deg) rotateZ(-20deg)', 'radial-gradient(ellipse at 30% 50%, hsl(110 60% 45%), hsl(110 55% 30%))', 'border-radius:0 100% 0 100%', 'dbl');
  },
  /** Récif Modulaire (2035) : un habitat marin qui se monte comme des briques, coraux et poissons. */
  reef() {
    const c = [[195, 60, 50], [12, 75, 62], [175, 55, 48], [30, 80, 60], [200, 55, 40]];
    const at = [[-50, -29, 0], [0, -29, 0], [50, -29, 0], [-25, -75, 0], [25, -75, 0], [0, -121, 0]];
    const hole = (col) => `radial-gradient(circle, hsl(200 40% 12%) 0 28%, hsl(200 30% 30%) 30% 33%, transparent 35%), ${hsl(...col)}`;
    const fish = (x, y, z, ry, h) => face(30, 16, `translate3d(${x}px,${y}px,${z}px) rotateY(${ry}deg)`, `radial-gradient(circle at 26% 40%, #111 0 2px, transparent 3px), linear-gradient(90deg, hsl(${h} 90% 60%), hsl(${h + 20} 90% 50%))`, 'clip-path:polygon(0 50%,30% 0,72% 15%,100% 0,88% 50%,100% 100%,72% 85%,30% 100%)', 'dbl');
    const coral = (x, z, h) => cone(5, 10, 34, [`hsl(${h} 70% 62%)`, `hsl(${h} 70% 52%)`], -178).replace(/translate3d\(0,/g, `translate3d(${x}px,`).replace(/,-178px,0\)/g, `,-178px,${z}px)`);
    return box(170, 6, 70, [42, 45, 70], { y: -3, top: 'radial-gradient(circle at 40% 60%, hsl(42 50% 78%), hsl(38 45% 62%))' })
      + at.map(([x, y, z], i) => box(46, 46, 46, c[i % c.length], { x, y, z, front: hole(c[i % c.length]) })).join('')
      + coral(0, 0, 340) + coral(-12, 8, 18)
      + face(4, 40, 'translate3d(14px,-164px,0) rotateZ(14deg)', 'hsl(330 70% 60%)', '', 'dbl')
      + fish(-70, -110, 20, 20, 28) + fish(66, -136, -10, 200, 190) + fish(40, -60, 40, -30, 48);
  },
  /** Casque Cinétique (2038) : dôme ventilé, visière, mentonnière et feu arrière. */
  helmet() {
    let out = '';
    const shell = 'repeating-linear-gradient(90deg, transparent 0 22px, hsl(355 50% 18% / .7) 22px 26px), linear-gradient(hsl(355 70% 50%), hsl(355 70% 34%))';
    for (let i = 0; i < 8; i++) out += disc(62, shell, { y: -46, ry: i * 22.5, half: true });
    out += disc(62, 'hsl(355 60% 30%)', { y: -46, rx: 90 });
    out += disc(64, 'hsl(220 10% 22%)', { y: -46, rx: 90, ring: 4 });
    out += box(70, 40, 20, [220, 10, 25], { y: -28 });
    out += face(96, 30, 'translate3d(0,-72px,52px) rotateX(-15deg)', 'linear-gradient(hsl(200 60% 20% / .85), hsl(190 80% 55% / .75))', 'border-radius:10px;box-shadow:inset 0 3px 0 hsl(190 90% 85% / .6)', 'dbl');
    out += face(8, 50, 'translate3d(-40px,-22px,30px) rotateY(-30deg)', 'hsl(220 10% 18%)', '', 'dbl');
    out += face(8, 50, 'translate3d(40px,-22px,30px) rotateY(30deg)', 'hsl(220 10% 18%)', '', 'dbl');
    out += box(14, 8, 8, [220, 10, 30], { y: 3, z: 30 });
    out += led(26, 7, 'translate3d(0,-60px,-62px) rotateY(180deg)', 'hsl(0 100% 55%)');
    return out;
  },
  /** BraSleep (2025) : le bracelet qui mesure le sommeil (écran lune, fermoir). */
  band() {
    const n = 16, r = 46, w = 2 * Math.PI * r / n + 1;
    let ring = '';
    for (let i = 0; i < n; i++) {
      const bg = i === 0 ? 'linear-gradient(hsl(230 60% 18%), hsl(260 60% 30%))' : `repeating-linear-gradient(0deg, transparent 0 6px, hsl(250 20% 20% / .5) 6px 7px), ${hsl(250, 30, 30 + 6 * Math.cos(i * 2 * Math.PI / n))}`;
      ring += face(w, 26, `rotateY(${i * 360 / n}deg) translateZ(${r}px)`, bg, '', 'dbl');
    }
    ring += face(34, 22, `translateZ(${r + 1.5}px)`, `${svg('viewBox="0 0 34 22"><path d="M15 4a7 7 0 1 0 7 10 6 6 0 0 1-7-10z" fill="#c8b6ff"/><circle cx="26" cy="6" r="1.2" fill="#fff"/><circle cx="29" cy="12" r="0.9" fill="#fff"/>')} center / 100% 100% no-repeat, radial-gradient(circle, hsl(270 70% 30%), hsl(240 60% 12%))`, 'border-radius:4px;box-shadow:0 0 12px hsl(270 90% 70% / .7)', 'dbl');
    ring += grp(`rotateY(180deg) translateZ(${r + 2}px)`, box(18, 30, 5, [45, 30, 70]));
    return grp('translate3d(0,-64px,0) rotateX(62deg)', ring)
      + disc(40, 'radial-gradient(circle, rgba(0,0,0,.3), transparent 70%)', { y: -1, rx: 90 });
  },
  /** CrosKod III (2023) : il mesure pouls, température, respiration (écran, boutons, capteur, pied). */
  pulse() {
    const screen = `${svg('viewBox="0 0 100 50"><rect width="100" height="50" rx="4" fill="#0b2a2a"/><path d="M0 30h30l6-18 8 30 6-22 5 10h45" fill="none" stroke="#5dffc4" stroke-width="3"/><text x="94" y="12" font-family="monospace" font-size="9" text-anchor="end" fill="#5dffc4">72</text><text x="6" y="12" font-family="monospace" font-size="7" fill="#ffd46b">37,2°</text>')} center / 84% 74% no-repeat, linear-gradient(hsl(0 0% 94%), hsl(0 0% 84%))`;
    return box(108, 72, 40, [200, 10, 88], { y: -52, front: screen })
      + box(70, 10, 56, [200, 10, 70], { y: -5 })                    // pied
      + box(12, 18, 12, [200, 10, 74], { y: -19 })
      + box(10, 5, 10, [140, 60, 45], { y: -90.5, x: -30 })
      + box(10, 5, 10, [45, 80, 55], { y: -90.5, x: -14 })
      + box(10, 5, 10, [0, 70, 55], { y: -90.5, x: 2 })
      + box(4, 40, 4, [200, 10, 60], { y: -108, x: 40 })
      + disc(6, 'hsl(0 80% 60%)', { y: -130, x: 40 })
      + disc(12, 'radial-gradient(circle, hsl(180 60% 70%) 0 40%, hsl(200 10% 40%) 45%)', { x: 54.5, y: -52, ry: 90 });
  },
  /** Cyclosphère (2029) : la coque anti-crash autour du véhicule (quatre anneaux, roues, vitres). */
  cyclo() {
    let out = '';
    for (let i = 0; i < 4; i++) out += disc(74, 'hsl(190 80% 60% / .9)', { y: -84, ry: i * 45, ring: 5 });
    out += disc(74, 'hsl(45 90% 60% / .9)', { y: -84, rx: 90, ring: 5 });
    const wheel = 'radial-gradient(circle, hsl(0 0% 70%) 0 22%, hsl(0 0% 10%) 24% 60%, transparent 62%)';
    for (const [x, z] of [[-18, 22], [18, 22], [-18, -22], [18, -22]]) out += disc(11, wheel, { x: x * 1.05, y: -66, z, ry: 90 });
    const glass = 'linear-gradient(hsl(200 60% 70% / .9), hsl(210 50% 40% / .9))';
    out += box(34, 26, 64, [210, 50, 45], { y: -80 })
      + box(30, 14, 34, [210, 40, 55], { y: -99, z: -4, front: glass })
      + led(28, 3, 'translate3d(0,-78px,32.5px)', 'hsl(48 100% 70%)');
    return out + disc(56, 'radial-gradient(circle, rgba(0,0,0,.35), transparent 70%)', { y: -1, rx: 90 });
  },
  /** Sky-Drone Express (2042) : corps, bras en croix, quatre rotors, LED et colis suspendu. */
  drone() {
    let out = box(52, 20, 52, [215, 15, 30], { y: -96 }) + box(30, 10, 30, [45, 90, 55], { y: -81 });
    out += disc(8, 'radial-gradient(circle, hsl(200 90% 70%) 0 30%, #111 40%)', { y: -96, z: 26.5 });
    out += grp('translate3d(0,-100px,0) rotateY(45deg)', box(170, 6, 8, [215, 10, 22]) + box(8, 6, 170, [215, 10, 22]));
    const colors = ['hsl(0 100% 55%)', 'hsl(140 100% 50%)', 'hsl(0 100% 55%)', 'hsl(140 100% 50%)'];
    [[60, 60], [-60, 60], [60, -60], [-60, -60]].forEach(([x, z], i) => {
      out += box(8, 10, 8, [215, 10, 18], { x, z, y: -106 })
        + disc(30, 'hsl(200 80% 80% / .3)', { x, z, y: -112, rx: 90 }) + disc(30, 'hsl(200 30% 90% / .9)', { x, z, y: -112, rx: 90, ring: 2 })
        + face(56, 4, `translate3d(${x}px,-113px,${z}px) rotateX(90deg) rotateZ(${30 + i * 40}deg)`, 'hsl(215 10% 30%)', '', 'dbl')
        + led(6, 4, `translate3d(${x}px,-102px,${z}px) rotateY(${x * z > 0 ? 45 : -45}deg)`, colors[i]);
    });
    // colis suspendu par deux câbles
    out += face(1.5, 28, 'translate3d(-12px,-62px,0)', 'hsl(0 0% 70%)', '', 'dbl') + face(1.5, 28, 'translate3d(12px,-62px,0)', 'hsl(0 0% 70%)', '', 'dbl');
    out += box(44, 32, 36, [32, 45, 52], { y: -32, top: 'linear-gradient(90deg, transparent 44%, hsl(40 30% 82%) 44% 56%, transparent 56%), hsl(32 45% 60%)', front: 'linear-gradient(90deg, transparent 44%, hsl(40 30% 82%) 44% 56%, transparent 56%), hsl(32 45% 52%)' });
    return grp('rotateX(-10deg)', out);
  },
  /** Power Shoes (2027) : une paire de chaussures cinétiques (ressorts au talon, liseré lumineux). */
  shoe() {
    const one = (x) => {
      let s = box(54, 14, 128, [190, 80, 50], { x, y: -27, top: hsl(190, 60, 70) })
        + box(50, 44, 76, [355, 70, 52], { x, y: -56, z: -22 })
        + box(50, 20, 40, [355, 70, 58], { x, y: -44, z: 38 })
        + face(50, 10, `translate3d(${x}px,-67px,20px) rotateX(90deg)`, 'repeating-linear-gradient(90deg, #fff 0 4px, transparent 4px 9px)')
        + led(128, 3, `translate3d(${x + 27.5}px,-24px,0) rotateY(90deg)`, 'hsl(190 100% 65%)')
        + led(128, 3, `translate3d(${x - 27.5}px,-24px,0) rotateY(-90deg)`, 'hsl(190 100% 65%)');
      // ressorts sous le talon et sous la pointe
      for (const z of [-40, 36]) for (let k = 0; k < 4; k++) s += disc(12, 'hsl(48 30% 70%)', { x, y: -4 - k * 4.5, z, rx: 90, ring: 2.5 });
      return s;
    };
    return one(-34) + grp('rotateY(-14deg)', one(34));
  },
};

/** Liste des inventions exposées en volume (clés d'illustration de data.js). */
export const PODIUM_ARTS = new Set(Object.keys(OBJECTS));

/** Dimensions du socle et de la vitrine (reprises par museum.js pour les éclats de verre). */
export const POD_DIM = { W: 200, H: 190, D: 200, VW: 176, VH: 230 };

/**
 * Le podium complet : socle en marbre (plinthe sombre, liseré doré), halo au sol,
 * vitrine de verre à montants de laiton, objet (avec son ombre portée), plaque.
 * Structure pensée pour la casse : .pod-glass (le verre, qui vole en éclats),
 * .pod-obj > .pod-wob > .pod-spin (l'objet, qui vacille puis tombe), .plinth (le socle).
 */
export function podiumHTML(it, labelText, titleText) {
  const { W, H, D, VW, VH } = POD_DIM;
  const marble = 'var(--tx-stone, none) 0 0 / 256px 256px, linear-gradient(180deg, hsl(var(--h) 14% 30%), hsl(var(--h) 14% 20%))';
  const top = 'var(--tx-stone, none) 0 0 / 256px 256px, hsl(var(--h) 12% 34%)';
  // Ombrage des faces par un voile sombre superposé plutôt que `filter: brightness()` :
  // un filtre CSS crée une surface de rendu à part pour chaque face, très coûteuse en 3D.
  const shade = (bg, k) => `linear-gradient(rgba(0,0,0,${(1 - k).toFixed(2)}),rgba(0,0,0,${(1 - k).toFixed(2)})), ${bg}`;
  const gold = 'box-shadow:inset 0 6px 0 #c9a45c, inset 0 -18px 0 rgba(0,0,0,.4), inset 0 -20px 0 #8a6a32';
  // socle : 4 faces + dessus (le podium est au milieu de la salle : on en fait le tour)
  let out = face(W, H, `translate3d(0,${-H / 2}px,${D / 2}px)`, marble, gold, 'plinth');
  out += face(W, H, `translate3d(0,${-H / 2}px,${-D / 2}px) rotateY(180deg)`, shade(marble, .66), gold, 'plinth');
  out += face(D, H, `translate3d(${W / 2}px,${-H / 2}px,0) rotateY(90deg)`, shade(marble, .8), gold, 'plinth');
  out += face(D, H, `translate3d(${-W / 2}px,${-H / 2}px,0) rotateY(-90deg)`, shade(marble, .72), gold, 'plinth');
  // Plinthe (base plus large) et corniche moulurée : le socle a enfin un profil de musée.
  const ring = (w, h, y, bg, extra) => {
    const hw = w / 2;
    return face(w, h, `translate3d(0,${y}px,${hw}px)`, bg, extra, 'plinth')
      + face(w, h, `translate3d(0,${y}px,${-hw}px) rotateY(180deg)`, shade(bg, .66), extra, 'plinth')
      + face(w, h, `translate3d(${hw}px,${y}px,0) rotateY(90deg)`, shade(bg, .8), extra, 'plinth')
      + face(w, h, `translate3d(${-hw}px,${y}px,0) rotateY(-90deg)`, shade(bg, .72), extra, 'plinth');
  };
  const dark = 'linear-gradient(180deg, hsl(var(--h) 12% 18%), hsl(var(--h) 12% 11%))';
  out += ring(W + 32, 26, -13, dark, 'box-shadow:inset 0 3px 0 #8a6a32, inset 0 5px 0 rgba(255,240,200,.25)');
  out += face(W + 32, D + 32, 'translate3d(0,-26px,0) rotateX(90deg)', dark, 'box-shadow:inset 0 0 0 2px #8a6a32', 'plinth');
  out += ring(W + 20, 16, -H + 8, 'linear-gradient(180deg, #e8c77a, #c9a45c 40%, #8a6a32)', 'box-shadow:inset 0 -2px 0 rgba(0,0,0,.35)');
  out += face(W + 20, D + 20, `translate3d(0,${-H}px,0) rotateX(90deg)`, top, 'box-shadow:inset 0 0 0 4px #c9a45c, inset 0 0 0 7px rgba(0,0,0,.25)', 'plinth');
  // halo de lumière au sol, ombre douce de l'objet sur le socle
  out += face(380, 380, 'translate3d(0,-1px,0) rotateX(90deg)', 'radial-gradient(circle, hsl(45 90% 75% / .35), transparent 65%)', '', 'dbl pod-halo');
  out += face(150, 150, `translate3d(0,${-H - 1}px,0) rotateX(90deg)`, 'radial-gradient(circle, rgba(0,0,0,.4), transparent 62%)', '', 'pod-shadow');
  // vitrine de verre et ses montants de laiton
  const top2 = -H - VH / 2;
  const glass = 'linear-gradient(115deg, rgba(255,255,255,.16), rgba(200,230,255,.05) 40%, rgba(255,255,255,.1))';
  const edge = 'box-shadow:inset 0 0 0 1.5px rgba(255,255,255,.35)';
  let g = face(VW, VH, `translate3d(0,${top2}px,${VW / 2}px)`, glass, edge, 'glass');
  g += face(VW, VH, `translate3d(0,${top2}px,${-VW / 2}px)`, glass, edge, 'glass');
  g += face(VW, VH, `translate3d(${VW / 2}px,${top2}px,0) rotateY(90deg)`, glass, edge, 'glass');
  g += face(VW, VH, `translate3d(${-VW / 2}px,${top2}px,0) rotateY(-90deg)`, glass, edge, 'glass');
  g += face(VW, VW, `translate3d(0,${-H - VH}px,0) rotateX(90deg)`, 'rgba(255,255,255,.07)', edge, 'glass');
  out += `<b class="g pod-glass">${g}</b>`;
  for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]]) {
    out += face(5, VH, `translate3d(${x * VW / 2}px,${top2}px,${z * VW / 2}px) rotateY(45deg)`, 'linear-gradient(90deg, #8a6a32, #e8c77a, #8a6a32)', '', 'dbl pod-post');
  }
  // l'objet, posé sur le socle, légèrement de trois quarts ; il tourne quand on le regarde
  out += `<b class="g pod-obj" style="transform:translate3d(0,${-H - 2}px,0) rotateY(-28deg)"><b class="g pod-wob"><b class="g pod-spin" data-art="${it.art}">${OBJECTS[it.art]()}</b></b></b>`;
  return `<div class="pod-in">${out}</div>`
    + `<button type="button" class="pod-plaque" data-idx="${it.idx}" aria-label="${labelText}" style="transform:translate3d(-70px,-150px,${D / 2 + 1}px)"><b>${it.year}</b><span>${titleText}</span></button>`;
}
