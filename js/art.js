/**
 * art.js — Illustrations SVG procédurales (zéro image bitmap).
 * Chaque œuvre est dessinée par du code à partir d'un motif et d'une graine
 * déterministe : même œuvre → même dessin, ≈ 6 Ko pour 30 tableaux.
 */

/** Générateur pseudo-aléatoire déterministe (Park-Miller) : même œuvre → même dessin. */
function seeded(seed) {
  let s = (seed % 2147483646) + 1;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}
const f1 = (n) => n.toFixed(1);

function polar(cx, cy, r, a) { return `${f1(cx + Math.cos(a) * r)} ${f1(cy + Math.sin(a) * r)}`; }

function hexPath(cx, cy, r) {
  let p = '';
  for (let i = 0; i < 6; i++) p += (i ? 'L' : 'M') + polar(cx, cy, r, Math.PI / 3 * i + Math.PI / 6);
  return p + 'Z';
}

const MOTIFS = {
  globe: () => `<circle class="d" cx="60" cy="38" r="25"/><g class="s"><circle cx="60" cy="38" r="25"/><ellipse cx="60" cy="38" rx="25" ry="9"/><ellipse cx="60" cy="38" rx="11" ry="25"/></g><path class="gs" d="M14 70c14-6 24 6 38 0s24-6 38 0 14 4 18 2"/>`,
  ozone: () => `<circle class="d" cx="60" cy="54" r="16"/><circle class="s" cx="60" cy="54" r="16"/><path class="gs" d="M24 54a36 36 0 0 1 72 0" stroke-dasharray="5 5"/><path class="s" d="M53 54l5 5 9-10"/><circle class="g" cx="96" cy="16" r="6"/>`,
  atom: () => `<g class="s"><ellipse cx="60" cy="40" rx="32" ry="11"/><ellipse cx="60" cy="40" rx="32" ry="11" transform="rotate(60 60 40)"/><ellipse cx="60" cy="40" rx="32" ry="11" transform="rotate(-60 60 40)"/></g><circle class="g" cx="60" cy="40" r="6"/><circle class="f" cx="92" cy="40" r="3"/>`,
  wave: () => {
    let s = '';
    for (let i = 0; i < 3; i++) s += `<path class="${i === 1 ? 'gs' : 's'}" d="M-6 ${38 + i * 12}q12-9 24 0t24 0t24 0t24 0t24 0t24 0"/>`;
    return s + '<path class="f" d="M64 22c6-6 14-6 18 0-4 6-12 6-18 0zm18 0l7-5v10z"/>';
  },
  city: (rnd) => {
    let s = '';
    for (let i = 0; i < 6; i++) {
      const x = 8 + i * 18;
      const h = 20 + Math.floor(rnd() * 30);
      s += `<rect class="d" x="${x}" y="${70 - h}" width="13" height="${h}" rx="2"/><circle class="g" cx="${x + 6.5}" cy="${67 - h}" r="${6 + Math.floor(rnd() * 3)}"/>`;
    }
    return s + '<path class="s" d="M4 70h112"/>';
  },
  coral: () => `<path class="s" d="M60 72V44M60 56L46 44V30M46 44l-10-6M60 50l14-14V22M74 36l10-4M90 72V56l7-8M90 62l-8-6"/><g class="g"><circle cx="46" cy="28" r="4"/><circle cx="35" cy="37" r="3"/><circle cx="74" cy="20" r="4"/><circle cx="85" cy="31" r="3"/><circle cx="98" cy="46" r="3"/><circle cx="81" cy="55" r="3"/></g><path class="gs" d="M8 74h104"/>`,
  sun: () => {
    let r = '';
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; r += `M${polar(60, 38, 20, a)}L${polar(60, 38, 29, a)}`; }
    return `<path class="s" d="${r}"/><circle class="g" cx="60" cy="38" r="14"/><circle class="s" cx="60" cy="38" r="14"/><path class="gs" d="M10 74h100M22 74v-6M98 74v-6M60 74v-6"/>`;
  },
  shield: () => {
    const d = 'M60 10l26 9v18c0 17-11 28-26 34-15-6-26-17-26-34V19z';
    return `<path class="d" d="${d}"/><path class="s" d="${d}"/><path class="gs" d="M48 40l8 8 16-17"/>`;
  },
  dna: () => {
    let a = '', b = '', rungs = '';
    for (let x = 16; x <= 104; x += 4) {
      const t = (x - 16) / 88 * Math.PI * 3;
      const y1 = 40 + Math.sin(t) * 16;
      const y2 = 40 - Math.sin(t) * 16;
      a += (x === 16 ? 'M' : 'L') + x + ' ' + f1(y1);
      b += (x === 16 ? 'M' : 'L') + x + ' ' + f1(y2);
      if ((x - 16) % 8 === 0) rungs += `M${x} ${f1(y1)}L${x} ${f1(y2)}`;
    }
    return `<path class="gs" d="${rungs}"/><path class="s" d="${a}${b}"/>`;
  },
  vial: () => `<rect class="d" x="48" y="16" width="24" height="54" rx="6"/><rect class="g" x="48" y="42" width="24" height="28" rx="6"/><rect class="s" x="48" y="16" width="24" height="54" rx="6"/><rect class="f" x="45" y="10" width="30" height="8" rx="2"/><path class="gs" d="M86 18c6 4-6 8 0 12s-6 8 0 12-6 8 0 12-6 8 0 12"/>`,
  cell: () => `<ellipse class="d" cx="48" cy="38" rx="22" ry="18"/><ellipse class="s" cx="48" cy="38" rx="22" ry="18"/><ellipse class="g" cx="48" cy="38" rx="9" ry="6"/><ellipse class="d" cx="86" cy="50" rx="15" ry="12"/><ellipse class="s" cx="86" cy="50" rx="15" ry="12"/><ellipse class="g" cx="86" cy="50" rx="6" ry="4"/><path class="gs" d="M14 70l8-6 6 4 8-8"/>`,
  virus: () => {
    let p = '';
    for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; p += `M${polar(60, 40, 14, a)}L${polar(60, 40, 21, a)}`; }
    return `<circle class="d" cx="60" cy="40" r="14"/><path class="s" d="${p}"/><circle class="s" cx="60" cy="40" r="14"/><circle class="gs" cx="60" cy="40" r="31" stroke-dasharray="6 5"/>`;
  },
  brain: () => {
    const d = 'M60 16c-8-6-22-2-24 8-10 2-14 14-8 22-4 10 4 20 14 18 4 8 16 8 18 0z';
    return `<path class="d" d="${d}"/><path class="s" d="${d}M60 16v48"/><path class="gs" d="M60 28h18l6-6h10M60 40h26M60 52h18l6 6h10"/><g class="g"><circle cx="97" cy="22" r="3"/><circle cx="89" cy="40" r="3"/><circle cx="97" cy="58" r="3"/></g>`;
  },
  rover: () => `<path class="gs" d="M4 72c20-6 40 2 60-2s36-4 52 0"/><rect class="d" x="36" y="38" width="48" height="16" rx="3"/><rect class="s" x="36" y="38" width="48" height="16" rx="3"/><path class="s" d="M44 38V22h10M54 18h8v8h-8z"/><g class="g"><circle cx="42" cy="62" r="6"/><circle cx="60" cy="62" r="6"/><circle cx="78" cy="62" r="6"/></g>`,
  rocket: () => {
    const d = 'M60 8c10 10 12 26 10 44H50c-2-18 0-34 10-44z';
    return `<path class="d" d="${d}"/><path class="s" d="${d}M50 44l-8 12M70 44l8 12"/><circle class="g" cx="60" cy="28" r="4"/><path class="g" d="M54 54h12l-6 12z"/><path class="gs" d="M30 72h60"/>`;
  },
  hex: () => {
    const R = 9, dx = Math.sqrt(3) * R, dy = 1.5 * R;
    const centers = [[0, 0], [dx, 0], [-dx, 0], [dx / 2, -dy], [-dx / 2, -dy], [dx / 2, dy], [-dx / 2, dy]];
    let p = '';
    for (const [x, y] of centers) p += hexPath(60 + x, 40 + y, R - 0.8);
    return `<path class="g" d="${p}"/><path class="s" d="${p}"/><path class="gs" d="M28 72L44 58M92 72L76 58M60 14V6"/>`;
  },
  asteroid: () => {
    const d = 'M70 24l14 4 8 12-4 14-14 6-14-4-6-14 4-12z';
    return `<path class="d" d="${d}"/><path class="s" d="${d}"/><circle class="s" cx="72" cy="40" r="4"/><path class="gs" d="M14 16l38 18" stroke-dasharray="4 4"/><rect class="g" x="6" y="10" width="9" height="9" rx="1"/>`;
  },
  orbit: (rnd) => {
    let debris = '';
    for (let i = 0; i < 9; i++) debris += `<circle class="f" cx="${f1(10 + rnd() * 100)}" cy="${f1(8 + rnd() * 30)}" r="1.6"/>`;
    return `<circle class="d" cx="38" cy="60" r="22"/><circle class="s" cx="38" cy="60" r="22"/><ellipse class="gs" cx="60" cy="44" rx="54" ry="16" transform="rotate(-14 60 44)"/>${debris}<path class="g" d="M94 16l12 5-12 5z"/><path class="s" d="M94 21H84"/>`;
  },
  moon: () => `<path class="d" d="M0 80V62c30-10 90-10 120 0v18z"/><path class="s" d="M0 62c30-10 90-10 120 0"/><path class="g" d="M44 57a16 16 0 0 1 32 0z"/><path class="s" d="M44 57a16 16 0 0 1 32 0M82 56V40M78 40h8"/><ellipse class="s" cx="18" cy="70" rx="7" ry="2"/><ellipse class="s" cx="100" cy="72" rx="6" ry="2"/><circle class="f" cx="94" cy="20" r="9"/><circle class="bg" cx="98" cy="17" r="8"/>`,
  sail: () => {
    const d = 'M42 14l44 10-10 44-44-10z';
    return `<path class="d" d="${d}"/><path class="s" d="${d}M42 14l34 54M86 24L32 58"/><circle class="g" cx="12" cy="12" r="7"/><path class="gs" d="M22 15l14 5M20 22l11 8M26 9l14 2"/><circle class="f" cx="59" cy="41" r="3"/>`;
  },
  usb: () => `<rect class="d" x="22" y="28" width="58" height="24" rx="5"/><rect class="s" x="22" y="28" width="58" height="24" rx="5"/><rect class="s" x="80" y="32" width="18" height="16" rx="1"/><g class="g"><rect x="86" y="36" width="5" height="3"/><rect x="86" y="41" width="5" height="3"/></g><text class="lbl" x="54" y="43">1 Go</text><circle class="gs" cx="30" cy="40" r="3"/>`,
  phone: () => {
    let keys = '';
    for (let r = 0; r < 4; r++) for (let c = 0; c < 3; c++) keys += `<rect x="${48 + c * 9}" y="${48 + r * 6.5}" width="6" height="4" rx="1"/>`;
    return `<rect class="d" x="42" y="4" width="36" height="36" rx="5"/><rect class="s" x="42" y="4" width="36" height="36" rx="5"/><rect class="g" x="48" y="10" width="24" height="22" rx="2"/><rect class="d" x="42" y="42" width="36" height="34" rx="5"/><rect class="s" x="42" y="42" width="36" height="34" rx="5"/><g class="f">${keys}</g><path class="gs" d="M84 14c4 3 4 9 0 12M90 10c7 5 7 15 0 20"/>`;
  },
  disc: () => `<circle class="d" cx="60" cy="36" r="28"/><circle class="s" cx="60" cy="36" r="28"/><circle class="gs" cx="60" cy="36" r="20" stroke-dasharray="2 4"/><circle class="s" cx="60" cy="36" r="8"/><circle class="bg" cx="60" cy="36" r="4"/><path class="gs" d="M44 18c6-4 14-4 20-2"/><text class="lbl" x="60" y="76">Vacances 2008</text>`,
  heart: () => {
    const d = 'M60 62C30 44 30 20 46 18c8-1 12 4 14 8 2-4 6-9 14-8 16 2 16 26-14 44z';
    return `<path class="d" d="${d}"/><path class="s" d="${d}"/><path class="g" d="M84 50s6 8 6 12a6 6 0 0 1-12 0c0-4 6-12 6-12z"/><path class="gs" d="M8 72h22l4-6 4 10 4-4h70"/>`;
  },
  bug: () => `<ellipse class="d" cx="60" cy="46" rx="14" ry="18"/><circle class="d" cx="60" cy="24" r="7"/><path class="s" d="M46 38l-12-6M46 48H32M46 58l-12 6M74 38l12-6M74 48h14M74 58l12 6M56 18l-6-8M64 18l6-8M60 30v34"/><ellipse class="s" cx="60" cy="46" rx="14" ry="18"/><circle class="s" cx="60" cy="24" r="7"/><path class="gs" d="M90 20l6 6 12-14"/>`,
  clock: () => {
    let ticks = '';
    for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; ticks += `M${polar(60, 34, 19, a)}L${polar(60, 34, 22, a)}`; }
    return `<circle class="d" cx="60" cy="34" r="25"/><circle class="s" cx="60" cy="34" r="25"/><path class="gs" d="${ticks}"/><path class="s" d="M60 34V18M60 34l10 6"/><circle class="g" cx="60" cy="34" r="3"/><text class="lbl" x="60" y="74">03:14:07 UTC</text>`;
  },
  drop: () => {
    const d = 'M48 22h24v6c6 4 8 8 8 14v26a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6V42c0-6 2-10 8-14z';
    return `<path class="d" d="${d}"/><path class="s" d="${d}"/><rect class="f" x="50" y="14" width="20" height="8" rx="2"/><path class="g" d="M60 42s8 9 8 14a8 8 0 0 1-16 0c0-5 8-14 8-14z"/><circle class="f" cx="98" cy="16" r="6"/><circle class="bg" cx="101" cy="14" r="5"/>`;
  },
  glasses: () => `<circle class="d" cx="40" cy="48" r="15"/><circle class="d" cx="80" cy="48" r="15"/><circle class="s" cx="40" cy="48" r="15"/><circle class="s" cx="80" cy="48" r="15"/><path class="s" d="M55 46c2-3 8-3 10 0M25 44l-12-6M95 44l12-6"/><rect class="g" x="26" y="8" width="68" height="16" rx="4"/><text class="lbl" x="60" y="19" style="fill:#000">Bonjour !</text>`,
  wrench: () => `<rect class="d" x="16" y="10" width="44" height="60" rx="4"/><rect class="s" x="16" y="10" width="44" height="60" rx="4"/><path class="gs" d="M24 24h28M24 32h20M24 40h24"/><circle class="g" cx="38" cy="56" r="7"/><path class="s" style="stroke-width:6" d="M70 70l22-22"/><circle class="d" cx="96" cy="42" r="11"/><circle class="s" cx="96" cy="42" r="11"/><rect class="bg" x="93" y="27" width="6" height="13"/>`,
  /* ── Concours des inventions 2020 → 2044 ── */
  umbrella: () => `<path class="d" d="M24 42a36 30 0 0 1 72 0z"/><path class="s" d="M24 42a36 30 0 0 1 72 0zM48 42a12 10 0 0 1 24 0M60 12v52a7 7 0 0 1-14 0"/><text class="lbl" x="98" y="70" style="font-size:16px">?</text><circle class="g" cx="60" cy="12" r="3"/>`,
  cube: () => `<path class="d" d="M60 12l30 14v32L60 72 30 58V26z"/><path class="g" d="M60 12l30 14-30 14-30-14z"/><path class="s" d="M60 12l30 14v32L60 72 30 58V26zM30 26l30 14 30-14M60 40v32"/>`,
  octobox: () => { const p = []; for (let i = 0; i < 8; i++) p.push(polar(60, 42, 30, Math.PI / 4 * i + Math.PI / 8)); const d = `M${p.join('L')}Z`; let cut = ''; for (let i = 0; i < 4; i++) cut += `M${polar(60, 42, 28, Math.PI / 4 * i)}L${polar(60, 42, 28, Math.PI / 4 * i + Math.PI)}`; return `<path class="d" d="${d}"/><circle class="g" cx="60" cy="42" r="22"/><path class="s" d="${d}${cut}"/><circle class="f" cx="52" cy="36" r="3"/><circle class="f" cx="68" cy="48" r="3"/>`; },
  pulse: () => `<rect class="d" x="14" y="16" width="92" height="50" rx="8"/><rect class="s" x="14" y="16" width="92" height="50" rx="8"/><path class="gs" d="M20 44h20l6-14 8 26 8-20 5 8h33"/><text class="lbl" x="92" y="28">III</text>`,
  net: () => `<path class="gs" d="M4 20c20 6 30-6 50 0s30 6 62 0"/><path class="s" d="M70 30l30 10-8 26-34-6zM74 40l22 8M70 50l26 6M80 32l-6 30M90 36l-4 28"/><rect class="d" x="18" y="48" width="34" height="18" rx="8"/><rect class="s" x="18" y="48" width="34" height="18" rx="8"/><circle class="g" cx="30" cy="57" r="3"/><path class="s" d="M52 56l14-4"/>`,
  band: () => `<ellipse class="d" cx="60" cy="40" rx="34" ry="24"/><ellipse class="s" cx="60" cy="40" rx="34" ry="24"/><rect class="bg" x="40" y="30" width="40" height="20" rx="4"/><rect class="s" x="40" y="30" width="40" height="20" rx="4"/><text class="lbl" x="60" y="44">14 h ?</text><text class="lbl" x="96" y="16" style="font-size:12px">z z</text>`,
  fight: () => `<path class="g" d="M60 10l6 20 20-6-14 16 16 12-20 0 2 20-10-16-10 16 2-20-20 0 16-12-14-16 20 6z"/><path class="s" d="M60 10l6 20 20-6-14 16 16 12-20 0 2 20-10-16-10 16 2-20-20 0 16-12-14-16 20 6z"/><path class="gs" d="M10 70l20-12M110 70L90 58"/>`,
  shoe: () => `<path class="d" d="M18 56c0-14 6-26 18-26l8 10c10 2 28 4 40 10 10 4 18 8 18 14v4H18z"/><path class="s" d="M18 56c0-14 6-26 18-26l8 10c10 2 28 4 40 10 10 4 18 8 18 14v4H18zM18 62h84"/><path class="gs" d="M30 70l6-6M50 70l6-6M70 70l6-6M90 70l6-6"/><path class="g" d="M58 26l-6 12h8l-6 12 14-16h-8l6-8z"/>`,
  house: () => `<path class="d" d="M24 66V38l20-14 20 14v28z"/><path class="s" d="M24 66V38l20-14 20 14v28zM38 66V52h12v14"/><path class="gs" d="M64 46l14-6 14 6v20H64M78 40v26" stroke-dasharray="4 3"/><path class="s" d="M8 66h104"/>`,
  cyclo: () => `<circle class="d" cx="60" cy="42" r="28"/><circle class="s" cx="60" cy="42" r="28"/><circle class="gs" cx="60" cy="42" r="34" stroke-dasharray="3 5"/><path class="s" d="M44 50a10 10 0 1 0 0 .1M76 50a10 10 0 1 0 0 .1M44 50l10-16h10l12 16M54 34h-6"/><text class="lbl" x="104" y="16">18,5</text>`,
  rail: () => `<path class="s" d="M10 70L50 20M110 70L70 20M30 70L56 20M90 70L64 20"/><path class="gs" d="M22 56h76M30 46h60M38 36h44M46 28h28"/><rect class="g" x="50" y="34" width="20" height="14" rx="3"/>`,
  scan: () => `<rect class="d" x="44" y="40" width="32" height="26" rx="3"/><rect class="s" x="44" y="40" width="32" height="26" rx="3"/><path class="g" d="M20 14l20 26h40l20-26z" opacity=".55"/><path class="s" d="M14 10h22M84 10h22"/><rect class="f" x="36" y="8" width="48" height="6" rx="2"/><text class="lbl" x="60" y="76">origine ?</text>`,
  tramp: () => `<ellipse class="d" cx="60" cy="62" rx="40" ry="8"/><ellipse class="s" cx="60" cy="62" rx="40" ry="8"/><path class="s" d="M26 66v10M94 66v10M60 70v6"/><circle class="g" cx="60" cy="22" r="7"/><path class="gs" d="M60 32v16M48 40l12-6 12 6M60 48l-8 8M60 48l8 8"/><text class="lbl" x="96" y="20">zbouing</text>`,
  melon: () => `<ellipse class="d" cx="60" cy="44" rx="34" ry="26"/><path class="gs" d="M60 18v52M44 20c-8 14-8 34 0 48M76 20c8 14 8 34 0 48M34 28c-6 10-6 22 0 32M86 28c6 10 6 22 0 32"/><ellipse class="s" cx="60" cy="44" rx="34" ry="26"/><path class="s" d="M60 18c0-6 4-10 10-10"/><text class="lbl" x="104" y="74">€</text>`,
  algae: () => `<path class="gs" d="M30 76c-8-14 8-22 0-36s6-22 0-32M50 76c-6-12 8-18 2-30s4-20 0-28M70 76c-6-14 8-20 0-34"/><rect class="d" x="80" y="30" width="22" height="40" rx="4"/><rect class="s" x="80" y="30" width="22" height="40" rx="4"/><rect class="g" x="80" y="46" width="22" height="24" rx="4"/><path class="s" d="M86 30v-8h10v8"/>`,
  skin: () => `<circle class="g" cx="60" cy="14" r="7"/><path class="d" d="M44 24h32l6 24-8 2-4-14v38H50V36l-4 14-8-2z"/><path class="s" d="M44 24h32l6 24-8 2-4-14v38H50V36l-4 14-8-2zM60 36v36"/><path class="gs" d="M20 30c4 4 4 8 0 12M100 30c-4 4-4 8 0 12M14 26c6 6 6 14 0 20M106 26c-6 6-6 14 0 20"/>`,
  dice: () => `<rect class="d" x="36" y="16" width="48" height="48" rx="9"/><rect class="s" x="36" y="16" width="48" height="48" rx="9"/><g class="g"><circle cx="48" cy="28" r="4"/><circle cx="72" cy="28" r="4"/><circle cx="60" cy="40" r="4"/><circle cx="48" cy="52" r="4"/><circle cx="72" cy="52" r="4"/></g><path class="gs" d="M92 22l6 6 12-14"/>`,
  helmet: () => `<path class="d" d="M28 58c0-24 14-40 34-40s32 16 32 34v6H72l-4-10H28z"/><path class="s" d="M28 58c0-24 14-40 34-40s32 16 32 34v6H72l-4-10H28zM62 18v30M40 30c8-4 16-4 22 0"/><path class="gs" d="M14 64h92" stroke-dasharray="6 4"/><ellipse class="g" cx="60" cy="72" rx="12" ry="4"/>`,
  oven: () => `<rect class="d" x="24" y="14" width="72" height="56" rx="6"/><rect class="s" x="24" y="14" width="72" height="56" rx="6"/><rect class="bg" x="32" y="28" width="56" height="34" rx="3"/><path class="gs" d="M38 54c6-4 12 4 18 0s12 4 18 0 8-2 10 0"/><path class="g" d="M44 36h32l-4 8H48z"/><g class="f"><circle cx="34" cy="21" r="3"/><circle cx="44" cy="21" r="3"/></g>`,
  muscle: () => `<path class="d" d="M20 60c10-10 16-30 30-32 12-2 16 10 26 8 10-2 20 6 24 16 2 6-4 10-10 8H28c-6 0-10 4-8 0z"/><path class="s" d="M20 60c10-10 16-30 30-32 12-2 16 10 26 8 10-2 20 6 24 16 2 6-4 10-10 8H28c-6 0-10 4-8 0z"/><path class="g" d="M58 14l-6 12h8l-6 12 14-16h-8l6-8z"/><path class="gs" d="M14 72h92"/>`,
  drone: () => `<rect class="d" x="44" y="34" width="32" height="14" rx="5"/><rect class="s" x="44" y="34" width="32" height="14" rx="5"/><path class="s" d="M44 38L28 30M76 38l16-8M44 44l-16 8M76 44l16 8"/><g class="gs"><ellipse cx="26" cy="28" rx="12" ry="3"/><ellipse cx="94" cy="28" rx="12" ry="3"/><ellipse cx="26" cy="54" rx="12" ry="3"/><ellipse cx="94" cy="54" rx="12" ry="3"/></g><rect class="g" x="52" y="52" width="16" height="12" rx="2"/><path class="s" d="M60 48v4"/>`,
  gecko: () => `<path class="gs" d="M96 8v72"/><path class="d" d="M58 18c8 0 12 6 12 14v14c0 10 4 16 10 22H40c6-6 8-12 8-22V32c0-8 2-14 10-14z"/><path class="s" d="M58 18c8 0 12 6 12 14v14c0 10 4 16 10 22H40c6-6 8-12 8-22V32c0-8 2-14 10-14zM48 32l-10-8M70 32l10-8"/><g class="g"><circle cx="38" cy="22" r="4"/><circle cx="82" cy="22" r="4"/><circle cx="34" cy="66" r="4"/><circle cx="86" cy="66" r="4"/></g><path class="gs" d="M90 40c4-4 8-4 12 0"/>`,
  radar: () => `<circle class="d" cx="50" cy="44" r="30"/><g class="gs"><circle cx="50" cy="44" r="30"/><circle cx="50" cy="44" r="20"/><circle cx="50" cy="44" r="10"/></g><path class="g" d="M50 44L74 26a30 30 0 0 1 6 18z" opacity=".7"/><g class="f"><circle cx="62" cy="34" r="3"/><circle cx="40" cy="56" r="3"/><circle cx="66" cy="52" r="3"/></g><rect class="s" x="98" y="10" width="10" height="66"/><text class="lbl" x="60" y="76">≈ 3 pers.</text>`,
  reef: () => `<g class="d"><rect x="20" y="52" width="26" height="14"/><rect x="48" y="52" width="26" height="14"/><rect x="76" y="52" width="26" height="14"/><rect x="34" y="36" width="26" height="14"/><rect x="62" y="36" width="26" height="14"/><rect x="48" y="20" width="26" height="14"/></g><g class="s"><rect x="20" y="52" width="26" height="14"/><rect x="48" y="52" width="26" height="14"/><rect x="76" y="52" width="26" height="14"/><rect x="34" y="36" width="26" height="14"/><rect x="62" y="36" width="26" height="14"/><rect x="48" y="20" width="26" height="14"/></g><path class="g" d="M14 30c4-4 8-4 12 0-4 4-8 4-12 0zM26 30l4-3v6z"/><path class="gs" d="M4 74h112"/>`,
  handle: () => `<rect class="d" x="30" y="8" width="50" height="68" rx="2"/><rect class="s" x="30" y="8" width="50" height="68" rx="2"/><rect class="g" x="66" y="40" width="8" height="12" rx="3"/><path class="gs" d="M96 30c6 6 6 18 0 24M104 24c10 10 10 26 0 36"/><circle class="f" cx="55" cy="22" r="5"/><path class="s" d="M48 22c4-6 10-6 14 0-4 6-10 6-14 0z"/>`,
};

export function artSVG(motif, seed) {
  const rnd = seeded(seed);
  let stars = '';
  for (let i = 0; i < 7; i++) stars += `<circle class="t" cx="${f1(4 + rnd() * 112)}" cy="${f1(3 + rnd() * 26)}" r="${f1(0.6 + rnd())}"/>`;
  const body = (MOTIFS[motif] || MOTIFS.globe)(rnd);
  return `<svg class="art" viewBox="0 0 120 80" focusable="false" aria-hidden="true"><rect class="bg" width="120" height="80"/>${stars}${body}</svg>`;
}

/* ═══════════════════════ Vue sur 2046 (derrière les murs percés) ═══════════════════════
 * Un paysage « solarpunk » original, dessiné entièrement par le code : ciel, soleil,
 * nuages qui dérivent, montagnes en plans successifs, ville-forêt avec terrasses
 * plantées et panneaux solaires, éoliennes qui tournent, tramway aérien, dirigeable,
 * oiseaux, rivière scintillante, prairie fleurie, cerfs-volants.
 *
 * Optimisation : la scène (≈ 900 formes) n'est JAMAIS dans le DOM. Elle est
 * sérialisée une fois en image SVG statique (URL blob) que le navigateur rastérise
 * et met en cache ; chaque vue n'est qu'un <div> avec cette image en fond (2 nœuds).
 * Seuls les nuages bougent : un calque à part, animé en `transform`, donc par le
 * compositeur (aucun repeint, aucun travail JavaScript). La scène fait 3200 px de
 * large : chaque travée en montre une portion différente.
 */

const VW = 3200;
const VH = 900;
const HORIZON = 560;

function vistaScene() {
  const rnd = seeded(2046);
  const R = (a, b) => a + rnd() * (b - a);
  let out = '';

  // Ciel, halo du soleil, soleil
  out += `<rect width="${VW}" height="${VH}" fill="url(#v-sky)"/>`;
  out += `<circle cx="2250" cy="250" r="520" fill="url(#v-glow)"/>`;
  out += `<circle cx="2250" cy="250" r="92" fill="#fff7df"/>`;

  // Dirigeable solaire
  out += `<g transform="translate(1150 170)"><ellipse rx="120" ry="38" fill="#f4efe4"/><path d="M-120 0h240" stroke="#e0b860" stroke-width="6"/>`
    + `<path d="M-60-34v68M0-38v76M60-34v68" stroke="#d7cfbf" stroke-width="3"/><rect x="-40" y="34" width="80" height="20" rx="8" fill="#3f6f8f"/>`
    + `<rect x="-60" y="-44" width="120" height="10" rx="4" fill="#2d4f7a"/></g>`;

  // Montagnes lointaines puis collines (perspective atmosphérique)
  out += `<path d="M0 470L180 360 330 430 520 300 700 420 900 330 1120 440 1320 320 1500 410 1720 300 1940 420 2160 340 2380 430 2600 320 2820 420 3000 350 3200 430V${VH}H0z" fill="#a9c9dc"/>`;
  out += `<path d="M0 520Q300 430 620 500T1240 490T1880 500T2520 480T3200 500V${VH}H0z" fill="#9cc7a8"/>`;

  // Ville lointaine (silhouettes pâles)
  for (let x = 20; x < VW; x += R(40, 70)) {
    const h = R(40, 140);
    out += `<rect x="${f1(x)}" y="${f1(HORIZON - h)}" width="${f1(R(24, 44))}" height="${f1(h)}" rx="6" fill="#b8d3e2"/>`;
  }

  // Éoliennes sur les collines
  for (let i = 0; i < 7; i++) {
    const x = 180 + i * 450 + R(-60, 60);
    const y = R(430, 480);
    const h = R(90, 130);
    out += `<path d="M${f1(x)} ${f1(y + h)}L${f1(x - 3)} ${f1(y)}h6z" fill="#f6f3ec"/>`
      + `<g transform="translate(${f1(x)} ${f1(y)})"><g><path d="M0 0L-4-58 0-64 4-58zM0 0L52 26 54 33 47 34zM0 0L-47 34-54 33-52 26z" fill="#f6f3ec"/><circle r="5" fill="#d9d3c6"/></g></g>`;
  }

  // Ville-forêt : tours vitrées, terrasses plantées, toits solaires, dômes
  const towers = [];
  for (let x = 40; x < VW - 60; x += R(120, 200)) towers.push(x);
  for (const x of towers) {
    const w = R(70, 120);
    const h = R(200, 400);
    const top = HORIZON + 60 - h;
    const hue = Math.floor(R(185, 215));
    out += `<rect x="${f1(x)}" y="${f1(top)}" width="${f1(w)}" height="${f1(h)}" rx="14" fill="hsl(${hue} 32% ${f1(R(70, 82))}%)"/>`;
    out += `<rect x="${f1(x + 8)}" y="${f1(top + 10)}" width="${f1(w - 16)}" height="${f1(h - 20)}" rx="8" fill="url(#v-win)"/>`;
    // Terrasses plantées tous les ~55 px
    for (let y = top + 50; y < HORIZON + 30; y += R(48, 64)) {
      const left = rnd() < 0.5;
      out += `<rect x="${f1(left ? x - 10 : x + w * 0.4)}" y="${f1(y)}" width="${f1(w * 0.6 + 10)}" height="7" rx="3" fill="#e9e4d8"/>`;
      for (let k = 0; k < 3; k++) {
        out += `<circle cx="${f1((left ? x - 4 : x + w * 0.45) + k * w * 0.2)}" cy="${f1(y - 6)}" r="${f1(R(9, 15))}" fill="hsl(${Math.floor(R(105, 140))} 45% ${f1(R(36, 50))}%)"/>`;
      }
    }
    // Toit : panneaux solaires, jardin ou dôme de verre
    const roof = rnd();
    if (roof < 0.4) {
      out += `<path d="M${f1(x + 6)} ${f1(top - 4)}l${f1(w * 0.4)}-16v16zM${f1(x + w * 0.5)} ${f1(top - 4)}l${f1(w * 0.4)}-16v16z" fill="#2c4f86"/>`;
    } else if (roof < 0.75) {
      for (let k = 0; k < 4; k++) out += `<circle cx="${f1(x + 10 + k * (w - 20) / 3)}" cy="${f1(top - 6)}" r="${f1(R(12, 20))}" fill="hsl(${Math.floor(R(100, 135))} 50% ${f1(R(34, 46))}%)"/>`;
    } else {
      out += `<path d="M${f1(x + 6)} ${f1(top + 2)}a${f1(w / 2 - 6)} ${f1(w / 2 - 6)} 0 0 1 ${f1(w - 12)} 0z" fill="#d9f0f6" stroke="#ffffff" stroke-width="3" opacity=".9"/>`;
    }
  }

  // Tramway aérien sur son viaduc
  out += `<path d="M0 640H${VW}" stroke="#eae4d6" stroke-width="14"/>`;
  for (let x = 60; x < VW; x += 220) out += `<rect x="${x}" y="646" width="14" height="110" fill="#dcd5c4"/>`;
  out += `<g transform="translate(1720 604)"><rect width="260" height="32" rx="16" fill="#ff7a59"/><rect x="14" y="7" width="232" height="12" rx="6" fill="#ffe2cf"/><rect y="26" width="260" height="6" rx="3" fill="#c9503a"/></g>`;

  // Rivière et scintillements
  out += `<path d="M0 760Q400 730 800 760T1600 755T2400 765T3200 752V820Q2800 810 2400 825T1600 815T800 828T0 818z" fill="url(#v-river)"/>`;
  for (let i = 0; i < 26; i++) {
    const x = R(0, VW);
    const y = R(768, 812);
    out += `<path d="M${f1(x)} ${f1(y)}h${f1(R(20, 60))}" stroke="#ffffff" stroke-width="3" stroke-linecap="round" opacity=".5"/>`;
  }

  // Prairie au premier plan, piste cyclable, arbres, fleurs
  out += `<path d="M0 800Q500 780 1000 805T2000 800T3200 798V${VH}H0z" fill="url(#v-meadow)"/>`;
  out += `<path d="M0 870Q800 820 1600 860T3200 846" stroke="#efe3c4" stroke-width="16" fill="none" opacity=".9"/>`;
  for (let i = 0; i < 22; i++) {
    const x = R(0, VW);
    const y = R(800, 860);
    const r = R(26, 48);
    out += `<rect x="${f1(x - 4)}" y="${f1(y - r * 0.4)}" width="8" height="${f1(r * 0.9)}" fill="#6b4a2c"/>`
      + `<circle cx="${f1(x)}" cy="${f1(y - r * 0.7)}" r="${f1(r)}" fill="hsl(${Math.floor(R(95, 140))} 45% ${f1(R(30, 42))}%)"/>`
      + `<circle cx="${f1(x - r * 0.3)}" cy="${f1(y - r)}" r="${f1(r * 0.5)}" fill="hsl(${Math.floor(R(95, 140))} 50% ${f1(R(44, 54))}%)"/>`;
  }
  const flowerColors = ['#ffd84d', '#ff8fb1', '#ffffff', '#b99cff', '#ff7a59'];
  for (let i = 0; i < 160; i++) {
    out += `<circle cx="${f1(R(0, VW))}" cy="${f1(R(815, 895))}" r="${f1(R(2, 4.5))}" fill="${flowerColors[i % flowerColors.length]}"/>`;
  }

  // Cerfs-volants et oiseaux
  for (let i = 0; i < 4; i++) {
    const x = 300 + i * 800 + R(-100, 100);
    const y = R(330, 460);
    const c = flowerColors[(i + 1) % flowerColors.length];
    out += `<g><path d="M${f1(x)} ${f1(y)}l22 30-22 34-22-34z" fill="${c}"/><path d="M${f1(x)} ${f1(y + 64)}q20 40-10 80t10 90" stroke="#fff" stroke-width="2" fill="none"/></g>`;
  }
  for (let i = 0; i < 12; i++) {
    const x = R(0, VW);
    const y = R(120, 340);
    out += `<path d="M${f1(x)} ${f1(y)}q8-8 16 0q8-8 16 0" stroke="#4a5a68" stroke-width="2.5" fill="none" stroke-linecap="round"/>`;
  }

  // Brume légère sur l'horizon : donne de la profondeur
  out += `<rect y="${HORIZON - 120}" width="${VW}" height="200" fill="url(#v-haze)"/>`;
  return out;
}

const DEFS = `<defs>
<linearGradient id="v-sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4fa6e0"/><stop offset=".45" stop-color="#9fd6f2"/><stop offset=".62" stop-color="#ffe6c2"/><stop offset=".75" stop-color="#ffd3a6"/></linearGradient>
<radialGradient id="v-glow"><stop offset="0" stop-color="#fff2c8" stop-opacity=".95"/><stop offset=".35" stop-color="#ffe2a8" stop-opacity=".45"/><stop offset="1" stop-color="#ffe2a8" stop-opacity="0"/></radialGradient>
<linearGradient id="v-river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7fc7e8"/><stop offset="1" stop-color="#4f9fc6"/></linearGradient>
<linearGradient id="v-meadow" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#7cc777"/><stop offset="1" stop-color="#4c9a52"/></linearGradient>
<linearGradient id="v-haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#fff" stop-opacity="0"/><stop offset=".6" stop-color="#fff4e2" stop-opacity=".35"/><stop offset="1" stop-color="#fff" stop-opacity="0"/></linearGradient>
<pattern id="v-win" width="16" height="20" patternUnits="userSpaceOnUse"><rect width="16" height="20" fill="#cfe6ef"/><rect x="2" y="3" width="12" height="12" rx="2" fill="#eaf6fa"/></pattern>
</defs>`;

/** Bande de nuages (1600 × 300, fond transparent), répétée et déplacée par le compositeur. */
function cloudsSVG() {
  const rnd = seeded(46);
  const R = (a, b) => a + rnd() * (b - a);
  let out = '';
  for (let i = 0; i < 6; i++) {
    const x = 120 + i * 260 + R(-50, 50);
    const y = R(70, 230);
    const s = R(0.7, 1.4);
    out += `<g opacity="${f1(R(0.6, 0.9))}" transform="translate(${f1(x)} ${f1(y)}) scale(${f1(s)})">`
      + '<ellipse rx="90" ry="26"/><ellipse cx="-40" cy="-14" rx="46" ry="30"/><ellipse cx="30" cy="-22" rx="56" ry="38"/><ellipse cx="70" cy="-4" rx="40" ry="22"/></g>';
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1600" height="300" viewBox="0 0 1600 300" fill="#fff">${out}</svg>`;
}

let urls = null;
/** Mêmes images en data URL : utilisables à l'intérieur d'une image SVG (cuisson WebGL, voir glview.js). */
export const VISTA_DATA = {};
/**
 * Crée (une seule fois) les deux images de 2046 et les expose en variables CSS
 * `--vista-scene` et `--vista-clouds`. Les chaînes SVG sont libérées aussitôt.
 */
export function initVista() {
  if (urls) return;
  const blob = (svg) => URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
  const data = (svg) => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  const scene = `<svg xmlns="http://www.w3.org/2000/svg" width="${VW}" height="${VH}" viewBox="0 0 ${VW} ${VH}">${DEFS}${vistaScene()}</svg>`;
  const clouds = cloudsSVG();
  urls = { scene: blob(scene), clouds: blob(clouds) };
  VISTA_DATA.scene = data(scene);
  VISTA_DATA.clouds = data(clouds);
  const root = document.documentElement.style;
  root.setProperty('--vista-scene', `url("${urls.scene}")`);
  root.setProperty('--vista-clouds', `url("${urls.clouds}")`);
}

/** Décode d'avance les images de 2046 (verrière, murs percés, tableau-portail). */
export function vistaReady() {
  initVista();
  return Promise.all([urls.scene, urls.clouds].map((u) => { const i = new Image(); i.src = u; return i.decode().catch(() => {}); }));
}

/** Contenu d'une vue sur 2046 : la scène fixe (décalée selon `offset`) et le calque des nuages. */
export function vista2046(offset = 0, viewW = 1600) {
  const x = Math.round(offset % Math.max(1, VW - viewW));
  return `<div class="vista-scene" style="background-position:${-x}px 0"></div><div class="vista-clouds"></div>`;
}
