/**
 * models.js — Les objets des vitrines en vrais volumes, pour le rendu WebGL.
 * ---------------------------------------------------------------------------
 * Chaque objet est construit par le code (aucun fichier 3D téléchargé) à partir de
 * quelques primitives lisses : boîte à coins arrondis, tour (profil de révolution),
 * tore, tube le long d'un chemin, polygone. Les normales sont calculées numériquement,
 * l'éclairage (lumière de musée, reflets, liseré, parties lumineuses) est fait par glview.js.
 *
 * Repère de construction : y vers le HAUT, l'objet posé en y = 0 au centre du socle.
 * Il est retourné (y vers le bas, comme le CSS) au moment de l'empaquetage.
 * Sommet : position (3), normale (3), couleur (3), opacité, émission, brillance = 12 flottants.
 * En rendu CSS (Safari, sans WebGL), exhibits.js garde ses objets en faces CSS.
 */

export const FLOATS = 12;
const TAU = Math.PI * 2;
const RAD = Math.PI / 180;

/** Couleur HSL (degrés, %, %) → [r, g, b] entre 0 et 1. */
function hsl(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)];
}
/** Matière : couleur (ou fonction de la position locale), émission, opacité, brillance. */
const mat = (c, { e = 0, a = 1, s = 0.35 } = {}) => ({ c, e, a, s });

const T = (x, y, z) => new DOMMatrix().translateSelf(x, y, z);
const RX = (d) => new DOMMatrix().rotateAxisAngleSelf(1, 0, 0, d);
const RY = (d) => new DOMMatrix().rotateAxisAngleSelf(0, 1, 0, d);
const RZ = (d) => new DOMMatrix().rotateAxisAngleSelf(0, 0, 1, d);
const chain = (...ms) => ms.reduce((a, b) => a.multiply(b));

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const lerp = (a, b, t) => a + (b - a) * t;

class Builder {
  constructor() { this.op = []; this.tr = []; this.M = new DOMMatrix(); this.stack = []; }

  at(tf, fn) { this.stack.push(this.M); this.M = this.M.multiply(tf); fn(); this.M = this.stack.pop(); return this; }

  vert(out, p, n, m) {
    const q = this.M.transformPoint(new DOMPoint(p[0], p[1], p[2], 1));
    const r = this.M.transformPoint(new DOMPoint(n[0], n[1], n[2], 0));
    const l = Math.hypot(r.x, r.y, r.z) || 1;
    const c = typeof m.c === 'function' ? m.c(p) : m.c;
    out.push(q.x, q.y, q.z, r.x / l, r.y / l, r.z / l, c[0], c[1], c[2], m.a, m.e, m.s);
  }

  /** Surface paramétrée (u, v) ∈ [0,1]² ; normales par différences finies. */
  surf(nu, nv, f, m) {
    const out = m.a < 0.99 ? this.tr : this.op;
    const cl = (x) => Math.min(1, Math.max(0, x));
    const at = (u, v) => f(cl(u), cl(v));
    const normal = (u, v) => {
      const e = 1e-3;
      let n = cross(sub(at(u + e, v), at(u - e, v)), sub(at(u, v + e), at(u, v - e)));
      if (Math.hypot(...n) < 1e-10) {     // pôle : on lit la normale un peu à côté
        const u2 = u < 0.5 ? u + 0.01 : u - 0.01;
        n = cross(sub(at(u2 + e, v), at(u2 - e, v)), sub(at(u2, v + e), at(u2, v - e)));
      }
      return n;
    };
    const P = [], N = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { P.push(f(i / nu, j / nv)); N.push(normal(i / nu, j / nv)); }
    const id = (i, j) => i * (nv + 1) + j;
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) {
      for (const k of [id(i, j), id(i + 1, j), id(i + 1, j + 1), id(i, j), id(i + 1, j + 1), id(i, j + 1)]) this.vert(out, P[k], N[k], m);
    }
    return this;
  }

  /** Polygone plan (convexe), normale plate. */
  poly(pts, m) {
    const out = m.a < 0.99 ? this.tr : this.op;
    const n = cross(sub(pts[1], pts[0]), sub(pts[2], pts[0]));
    for (let i = 1; i < pts.length - 1; i++) for (const p of [pts[0], pts[i], pts[i + 1]]) this.vert(out, p, n, m);
    return this;
  }

  /** Boîte à coins arrondis (rayon r), centrée en (x, y, z). */
  box(x, y, z, w, h, d, r, m, B = 3) {
    const hs = [w / 2, h / 2, d / 2];
    r = Math.max(0.3, Math.min(r, ...hs.map((v) => v - 0.01)));
    const samples = (hx) => {
      const s = [];
      for (let k = B; k >= 0; k--) s.push(-(hx - r) - r * Math.sin(k / B * Math.PI / 2));
      for (let k = 0; k <= B; k++) s.push((hx - r) + r * Math.sin(k / B * Math.PI / 2));
      return s;
    };
    const S = hs.map(samples);
    const n = S[0].length - 1;
    const pick = (arr, t) => { const f = t * n; const i = Math.min(n - 1, Math.floor(f)); return lerp(arr[i], arr[i + 1], f - i); };
    const round = (p) => {
      const inner = p.map((v, i) => Math.max(-(hs[i] - r), Math.min(hs[i] - r, v)));
      const dd = sub(p, inner); const l = Math.hypot(...dd) || 1;
      return [x + inner[0] + dd[0] / l * r, y + inner[1] + dd[1] / l * r, z + inner[2] + dd[2] / l * r];
    };
    for (let ax = 0; ax < 3; ax++) for (const sg of [-1, 1]) {
      const a1 = (ax + 1) % 3, a2 = (ax + 2) % 3;
      this.surf(n, n, (u, v) => { const p = [0, 0, 0]; p[ax] = sg * hs[ax]; p[a1] = pick(S[a1], u); p[a2] = pick(S[a2], v); return round(p); }, m);
    }
    return this;
  }

  /** Révolution d'un profil [[rayon, y], …] autour de l'axe y (secteur a0 → a1). */
  lathe(prof, m, { seg = 32, a0 = 0, a1 = TAU, mod } = {}) {
    const n = prof.length - 1;
    return this.surf(n, seg, (u, v) => {
      const t = u * n; const i = Math.min(n - 1, Math.floor(t)); const k = t - i;
      let r = lerp(prof[i][0], prof[i + 1][0], k), y = lerp(prof[i][1], prof[i + 1][1], k);
      const th = a0 + (a1 - a0) * v;
      if (mod) [r, y] = mod(r, y, th, u, v);
      return [r * Math.cos(th), y, r * Math.sin(th)];
    }, m);
  }

  /** Cylindre (ou tronc de cône si r2), base en y, bords adoucis (b). */
  cyl(x, y, z, r, h, m, { r2 = r, b = 0, seg = 28 } = {}) {
    const prof = [[0, 0]];
    const arc = (cx, cy, R, from, to) => { for (let i = 0; i <= 3; i++) { const a = lerp(from, to, i / 3); prof.push([cx + R * Math.cos(a), cy + R * Math.sin(a)]); } };
    if (b > 0) { arc(r - b, b, b, -Math.PI / 2, 0); arc(r2 - b, h - b, b, 0, Math.PI / 2); } else prof.push([r, 0], [r, 0], [r2, h], [r2, h]);
    prof.push([0, h]);
    return this.at(T(x, y, z), () => this.lathe(prof, m, { seg }));
  }

  /** Ellipsoïde (sphère si rx = ry = rz). */
  ell(x, y, z, rx, ry, rz, m, seg = 24) {
    return this.surf(Math.ceil(seg * 0.6), seg, (u, v) => {
      const a = Math.PI * u, th = TAU * v;
      return [x + rx * Math.sin(a) * Math.cos(th), y - ry * Math.cos(a), z + rz * Math.sin(a) * Math.sin(th)];
    }, m);
  }
  sph(x, y, z, r, m, seg = 20) { return this.ell(x, y, z, r, r, r, m, seg); }

  /** Tore dans le plan XZ : grand rayon R, section a (radiale) × b (verticale). */
  torus(R, a, m, { b = a, arc = TAU, seg = 48, sides = 10 } = {}) {
    return this.surf(seg, sides, (u, v) => {
      const th = arc * u, ph = TAU * v;
      const rr = R + a * Math.cos(ph);
      return [rr * Math.cos(th), b * Math.sin(ph), rr * Math.sin(th)];
    }, m);
  }

  /** Tube de rayon r le long d'une polyligne (repère transporté, sans vrille). */
  tube(pts, r, m, sides = 8) {
    const n = pts.length;
    const tan = pts.map((p, i) => { const d = sub(pts[Math.min(n - 1, i + 1)], pts[Math.max(0, i - 1)]); const l = Math.hypot(...d) || 1; return d.map((v) => v / l); });
    let ref = Math.abs(tan[0][1]) < 0.9 ? [0, 1, 0] : [1, 0, 0];
    const fr = tan.map((t) => {
      let N = cross(ref, t); const l = Math.hypot(...N) || 1; N = N.map((v) => v / l);
      const Bv = cross(t, N); ref = Bv;
      return [N, Bv];
    });
    return this.surf(n - 1, sides, (u, v) => {
      const f = u * (n - 1); const i = Math.min(n - 2, Math.floor(f)); const k = f - i;
      const c = [0, 1, 2].map((q) => lerp(pts[i][q], pts[i + 1][q], k));
      const [N, Bv] = fr[k < 0.5 ? i : i + 1];
      const ph = TAU * v;
      return c.map((cq, q) => cq + r * (Math.cos(ph) * N[q] + Math.sin(ph) * Bv[q]));
    }, m);
  }

  /** Prisme régulier à n pans (faces nettes), entre y0 et y1. */
  prism(n, R, y0, y1, side, top = side, bottom = side) {
    const p = (k, y) => { const a = (k + 0.5) * TAU / n; return [R * Math.cos(a), y, R * Math.sin(a)]; };
    for (let k = 0; k < n; k++) this.poly([p(k, y0), p(k + 1, y0), p(k + 1, y1), p(k, y1)], side);
    this.poly(Array.from({ length: n }, (_, k) => p(k, y1)), top);
    this.poly(Array.from({ length: n }, (_, k) => p(k, y0)), bottom);
    return this;
  }

  /** Empaquetage : opaques puis translucides, y retourné vers le bas (repère CSS). */
  pack() {
    const flip = (a) => { for (let i = 0; i < a.length; i += FLOATS) { a[i + 1] = -a[i + 1]; a[i + 4] = -a[i + 4]; } return a; };
    const data = flip(new Float32Array(this.op.concat(this.tr)));
    return { data, opN: this.op.length / FLOATS, trN: this.tr.length / FLOATS };
  }
}

/* ─────────────── Matières communes ─────────────── */
const STEEL = mat(hsl(210, 10, 66), { s: 1.2 });
const DARKSTEEL = mat(hsl(215, 12, 26), { s: 0.9 });
const GOLD = mat(hsl(42, 75, 52), { s: 1.4 });
const WOOD = mat(hsl(25, 45, 30), { s: 0.4 });
const glow = (h, s = 100, l = 62) => mat(hsl(h, s, l), { e: 1, s: 0 });

/* ─────────────── Les objets ─────────────── */
const MODELS = {
  /** Le Cube : cube de verre aux arêtes lumineuses, cœur doré incliné, socle d'acier. */
  cube(b) {
    b.box(0, 4, 0, 128, 8, 128, 2.5, DARKSTEEL);
    for (const a of [0, 90, 180, 270]) b.at(RY(a), () => b.box(0, 6, 64.4, 120, 2.2, 1.2, 0.5, glow(190)));
    b.at(T(0, 66, 0), () => {
      b.at(chain(RX(35), RZ(35)), () => {
        b.box(0, 0, 0, 46, 46, 46, 5, mat(hsl(42, 90, 55), { s: 1.4, e: 0.12 }));
        b.box(0, 0, 0, 62, 5, 5, 2, mat(hsl(190, 90, 72), { a: 0.6, e: 0.6 }));
        b.box(0, 0, 0, 5, 62, 5, 2, mat(hsl(190, 90, 72), { a: 0.6, e: 0.6 }));
      });
      const e = glow(188, 100, 74);
      for (const s1 of [-1, 1]) for (const s2 of [-1, 1]) {
        b.box(s1 * 55, s2 * 55, 0, 3, 3, 110, 1, e);
        b.box(s1 * 55, 0, s2 * 55, 3, 110, 3, 1, e);
        b.box(0, s1 * 55, s2 * 55, 110, 3, 3, 1, e);
      }
      b.box(0, 0, 0, 110, 110, 110, 3, mat(hsl(195, 80, 72), { a: 0.2, s: 1.6 }));
    });
  },

  /** Boîte Octogonale : carton à huit pans, couvercle à rebord, logo « 8 », pastille « chaud ». */
  octobox(b) {
    const card = mat(hsl(32, 45, 58), { s: 0.15 });
    b.at(chain(T(0, 46, 0), RX(22)), () => {
      b.prism(8, 80, -17, -13, mat(hsl(24, 30, 36), { s: 0.1 }));
      b.prism(8, 82, -13, 12, card, card);
      b.prism(8, 85, 12, 18, mat(hsl(28, 40, 48), { s: 0.15 }), mat(hsl(35, 52, 72), { s: 0.2 }));
      b.at(T(0, 18.2, 0), () => {
        const red = mat(hsl(6, 70, 42), { s: 0.3 });
        b.torus(30, 2.2, red, { b: 0.7 });
        b.at(T(0, 0, -9), () => b.torus(8, 2.6, red, { b: 0.8, seg: 24 }));
        b.at(T(0, 0, 10.5), () => b.torus(10, 2.8, red, { b: 0.8, seg: 24 }));
        for (const a of [0, 90, 180, 270]) b.at(RY(a), () => b.box(0, 0.3, 40, 2, 1, 9, 0.4, mat(hsl(25, 50, 30))));
      });
      b.at(chain(T(77.5, 0, 0), RZ(-90)), () => b.cyl(0, -1, 0, 11, 2.4, mat(hsl(4, 75, 52), { e: 0.15, s: 0.6 }), { b: 0.8 }));
    });
  },

  /** Parapluie Kosmo : canopée bombée à huit pans tendus, baleines, embout, poignée en J. */
  umbrella(b) {
    b.cyl(0, 22, 0, 2.6, 172, STEEL);
    b.cyl(0, 20, 0, 5.4, 42, WOOD, { b: 2 });
    const hook = [];
    for (let i = 0; i <= 14; i++) { const a = Math.PI + Math.PI * i / 14; hook.push([12 + 12 * Math.cos(a), 22 + 12 * Math.sin(a), 0]); }
    hook.push([24, 30, 0]);
    b.tube(hook, 5, WOOD, 10);
    b.sph(24, 30, 0, 5, WOOD);
    b.cyl(0, 136, 0, 6, 12, STEEL, { b: 2 });
    const R = 145, AMAX = Math.asin(104 / R), TOP = 194;
    const pos = (t, th) => {                // t = 0 au bord, 1 au sommet ; les pans s'affaissent entre deux baleines
      const a = AMAX * (1 - t);
      const sag = (1 - Math.cos(8 * th)) / 2 * (1 - t);
      const r = R * Math.sin(a) * (1 - 0.06 * sag);
      return [r, TOP - R * (1 - Math.cos(a)) - 7 * sag];
    };
    for (let k = 0; k < 8; k++) {
      const m = mat(k % 2 ? hsl(48, 88, 58) : hsl(262, 58, 50), { s: 0.5 });
      b.surf(10, 8, (u, v) => { const th = (k + v) * TAU / 8; const [r, y] = pos(u, th); return [r * Math.cos(th), y, r * Math.sin(th)]; }, m);
      const th = k * TAU / 8;
      const rib = [];
      for (let i = 0; i <= 10; i++) { const [r, y] = pos(i / 10, th); rib.push([r * 0.985 * Math.cos(th), y - 1.6, r * 0.985 * Math.sin(th)]); }
      b.tube(rib, 1.1, DARKSTEEL, 5);
      const [r0, y0] = pos(0, th);
      b.sph(r0 * Math.cos(th), y0, r0 * Math.sin(th), 2.6, GOLD, 10);
      b.tube([[0, 142, 0], [r0 * 0.45 * Math.cos(th), y0 + 14, r0 * 0.45 * Math.sin(th)]], 0.8, DARKSTEEL, 4);
    }
    b.cyl(0, 192, 0, 2.4, 14, STEEL);
    b.sph(0, 207, 0, 3.6, GOLD, 12);
  },

  /** Dé Fexora : dé aux coins arrondis et points creusés, sur son socle de recharge lumineux. */
  dice(b) {
    b.box(0, 5, 0, 110, 10, 110, 4, mat(hsl(220, 20, 17), { s: 0.8 }));
    b.at(T(0, 10.2, 0), () => { b.cyl(0, -0.4, 0, 33, 0.8, mat(hsl(140, 70, 30), { e: 0.45 })); b.torus(36, 1.8, glow(140, 85, 58), { b: 0.8 }); });
    b.box(0, 6, 55.3, 96, 1.6, 1, 0.4, glow(140, 85, 58));
    const S = 86, h = S / 2;
    const PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]], 5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };
    const FACES = [[RX(90), 1], [RX(-90), 6], [RZ(-90), 3], [RZ(90), 4], [new DOMMatrix(), 5], [RX(180), 2]];
    b.at(chain(T(0, 72, 0), RX(18), RY(28)), () => {
      b.box(0, 0, 0, S, S, S, 13, mat(hsl(40, 30, 95), { s: 0.9 }), 4);
      const pip = mat(hsl(220, 30, 12), { s: 1 });
      for (const [rot, n] of FACES) b.at(rot, () => {
        for (const [px, pz] of PIPS[n]) b.cyl((px - 50) * 0.8, h - 1.2, (pz - 50) * 0.8, 7.2, 1.5, n === 1 ? mat(hsl(4, 75, 45), { s: 1 }) : pip, { seg: 16 });
      });
    });
  },

  /** Le Park : maison dépliable, toit de tuiles, panneaux solaires, cheminée, jardin et arbre. */
  house(b) {
    b.box(0, 3, 0, 160, 6, 126, 2, mat(hsl(100, 40, 38), { s: 0.1 }));
    b.box(-4, 6.4, 56, 30, 1, 14, 0.4, mat(hsl(35, 20, 66)));
    const wall = mat(hsl(38, 40, 82), { s: 0.15 });
    b.box(0, 41, 0, 124, 70, 92, 1.5, wall);
    for (const s of [-1, 1]) b.poly([[s * 62.1, 76, -46], [s * 62.1, 76, 46], [s * 62.1, 122, 0]], mat(hsl(38, 36, 74), { s: 0.1 }));
    const win = mat(hsl(45, 85, 76), { e: 0.45, s: 1.2 });
    const frame = mat(hsl(38, 30, 94));
    for (const z of [46.4, -46.4]) for (const x of [-40, 40]) {
      b.box(x, 52, z, 24, 20, 1.4, 0.5, frame);
      b.box(x, 52, z + Math.sign(z) * 0.5, 20, 16, 1, 0.3, win);
      b.box(x, 52, z + Math.sign(z) * 1.1, 1.6, 16, 0.6, 0.3, frame);
    }
    for (const x of [62.4, -62.4]) { b.box(x, 50, 0, 1.4, 20, 24, 0.5, frame); b.box(x + Math.sign(x) * 0.5, 50, 0, 1, 16, 20, 0.3, win); }
    b.box(0, 23, 46.6, 22, 34, 1.6, 0.6, mat(hsl(200, 40, 28), { s: 0.6 }));
    b.sph(6.5, 22, 47.8, 1.6, GOLD, 8);
    b.box(0, 8, 53, 30, 4, 14, 1, mat(hsl(30, 15, 62)));
    for (const s of [1, -1]) b.at(chain(T(0, 98.5, s * 26.5), RX(s * 45)), () => {
      for (let i = 0; i < 6; i++) b.box(0, i * 0.4, -33 + i * 13.2, 138, 3, 14.5, 1, mat(hsl(8, 55, i % 2 ? 36 : 42), { s: 0.3 }));
      if (s > 0) {
        b.box(-18, 3.4, -4, 72, 2, 44, 1, mat(hsl(222, 60, 22), { s: 1.6 }));
        const line = mat(hsl(210, 25, 72), { s: 0.8 });
        for (const x of [-36, -18, 0, 18]) b.box(x - 18 + 18, 4.5, -4, 0.8, 0.4, 44, 0.2, line);
        b.box(-18, 4.5, -4, 72, 0.4, 0.8, 0.2, line);
      }
    });
    b.box(0, 124, 0, 140, 4.5, 4.5, 1.6, mat(hsl(8, 40, 26)));
    b.box(34, 118, -16, 16, 30, 16, 1, mat(hsl(10, 35, 42), { s: 0.2 }));
    b.box(34, 133.5, -16, 20, 3, 20, 1, mat(hsl(10, 20, 30)));
    b.cyl(-62, 6, 42, 3, 22, WOOD);
    const leaf = mat(hsl(120, 45, 34), { s: 0.2 });
    b.sph(-62, 38, 42, 15, leaf, 16); b.sph(-55, 46, 38, 10, mat(hsl(110, 45, 40), { s: 0.2 }), 14);
  },

  /** Cyber-Crunch : melon côtelé à circuits dorés, feuille, tige et diode. */
  melon(b) {
    const N = 16, CY = 57, RX0 = 58, RY0 = 55;
    for (let k = 0; k < N; k++) {
      const m = mat(k % 2 ? hsl(98, 48, 44) : hsl(108, 46, 28), { s: 0.7 });
      b.surf(16, 4, (u, v) => {
        const a = Math.PI * u, th = (k + v) * TAU / N;
        const rib = 1 - 0.035 * (2 * v - 1) ** 2;
        const r = RX0 * Math.sin(a) * rib;
        return [r * Math.cos(th), CY - RY0 * Math.cos(a), r * Math.sin(th)];
      }, m);
    }
    const g = mat(hsl(46, 90, 58), { e: 0.3, s: 1.4 });
    for (const a of [62, 90, 118]) b.at(T(0, CY - RY0 * Math.cos(a * RAD), 0), () => b.torus(RX0 * Math.sin(a * RAD) + 0.4, 1.3, g, { seg: 56, sides: 6 }));
    for (const th of [20, 110, 200, 290]) {
      const pts = [];
      for (let a = 40; a <= 140; a += 10) { const r = RX0 * Math.sin(a * RAD) + 0.6; pts.push([r * Math.cos(th * RAD), CY - RY0 * Math.cos(a * RAD), r * Math.sin(th * RAD)]); }
      b.tube(pts, 1.1, g, 5);
      b.sph(...pts[0], 2.6, g, 8); b.sph(...pts[pts.length - 1], 2.6, g, 8);
    }
    b.cyl(0, 110, 0, 3, 18, mat(hsl(95, 35, 26)), { r2: 2.2 });
    b.sph(0, 130, 0, 4, glow(160, 100, 62), 12);
    b.at(chain(T(17, 118, 0), RZ(18)), () => b.ell(0, 0, 0, 18, 1.8, 9, mat(hsl(110, 55, 36), { s: 0.5 }), 18));
  },

  /** Récif Modulaire : briques creuses empilées, coraux, algue, poissons et bulles. */
  reef(b) {
    b.box(0, 3, 0, 170, 6, 70, 2, mat(hsl(40, 45, 72), { s: 0.1 }));
    const C = [[195, 60, 50], [12, 75, 62], [175, 55, 48], [30, 80, 60], [200, 55, 40], [195, 60, 50]];
    const AT = [[-50, 29], [0, 29], [50, 29], [-25, 75], [25, 75], [0, 121]];
    AT.forEach(([x, y], i) => {
      const c = C[i];
      b.box(x, y, 0, 46, 46, 46, 4, mat(hsl(...c), { s: 0.4 }));
      b.cyl(x, y, 22, 8.5, 1.4, mat(hsl(200, 40, 10)), { seg: 18 });
      b.at(chain(T(x, y, 23.2), RX(90)), () => b.torus(10, 1.8, mat(hsl(c[0], c[1], c[2] + 14), { s: 0.6 }), { seg: 24, sides: 6 }));
    });
    const coral = (x, z, hue, sc) => {
      const m = mat(hsl(hue, 70, 60), { s: 0.4 });
      b.cyl(x, 144, z, 4.5 * sc, 28 * sc, m, { r2: 2.6 * sc, seg: 10 });
      for (const [a, ry, len] of [[34, 0, 18], [-30, 70, 16], [28, 160, 14], [-26, 250, 12]]) {
        b.at(chain(T(x, 144 + 14 * sc, z), RY(ry), RZ(a)), () => { b.cyl(0, 0, 0, 2.6 * sc, len * sc, m, { r2: 1.4 * sc, seg: 8 }); b.sph(0, len * sc, 0, 2 * sc, m, 8); });
      }
      b.sph(x, 144 + 28 * sc, z, 3 * sc, m, 8);
    };
    coral(-4, 2, 340, 1); coral(-14, -8, 18, 0.8);
    const weed = [];
    for (let i = 0; i <= 10; i++) weed.push([14 + 4 * Math.sin(i * 0.9), 144 + i * 4, 4 + 2 * Math.cos(i * 0.7)]);
    b.tube(weed, 1.8, mat(hsl(130, 55, 38)), 6);
    const fish = (x, y, z, ry, h) => b.at(chain(T(x, y, z), RY(ry)), () => {
      const m = mat(hsl(h, 90, 58), { s: 0.9 });
      b.ell(0, 0, 0, 15, 7.5, 4.5, m, 18);
      b.poly([[13, 0, 0], [24, 8, 0], [21, 0, 0]], m).poly([[13, 0, 0], [21, 0, 0], [24, -8, 0]], m);
      b.poly([[-2, 6, 0], [6, 11, 0], [8, 5, 0]], mat(hsl(h + 20, 90, 50)));
      for (const s of [-1, 1]) b.sph(-9, 1.8, s * 3.4, 1.6, mat(hsl(0, 0, 6), { s: 1.5 }), 8);
    });
    fish(-70, 110, 20, 20, 28); fish(66, 136, -10, 200, 190); fish(40, 60, 40, -30, 48);
    for (const [x, y, z, r] of [[-62, 128, 18, 2.4], [-58, 140, 16, 1.8], [-63, 150, 19, 1.3]]) b.sph(x, y, z, r, mat(hsl(195, 80, 85), { a: 0.45, s: 1.5 }), 10);
  },

  /** Casque Cinétique : coque ventilée, jonc, visière teintée, sangles et feu arrière. */
  helmet(b) {
    const C = 44, R = 62;
    const shell = mat(hsl(355, 72, 46), { s: 1.3 });
    const prof = [];
    for (let i = 0; i <= 14; i++) { const a = Math.PI / 2 * i / 14; prof.push([R * Math.sin(a), C + R * 0.92 * Math.cos(a)]); }
    b.lathe(prof, shell, { seg: 48 });
    b.lathe([[R, C], [R - 1, C - 18], [R - 5, C - 24]], mat(hsl(355, 55, 34), { s: 0.8 }), { seg: 24, a0: 200 * RAD, a1: 340 * RAD });
    b.at(T(0, C, 0), () => b.torus(R + 0.5, 3.2, mat(hsl(220, 10, 20), { s: 0.6 }), { b: 2.4, seg: 56 }));
    const vent = mat(hsl(355, 40, 14), { s: 0.3 });
    for (const xo of [-36, -18, 0, 18, 36]) {
      const rr = Math.sqrt(R * R - xo * xo) + 0.8, pts = [];
      for (let p = -62; p <= 62; p += 8) pts.push([xo, C + rr * 0.92 * Math.cos(p * RAD), rr * Math.sin(p * RAD)]);
      b.tube(pts, xo ? 2.4 : 3, xo ? vent : mat(hsl(220, 10, 24), { s: 1 }), 6);
    }
    b.box(0, 30, 0, 70, 30, 24, 6, mat(hsl(220, 10, 18), { s: 0.2 }));
    b.surf(6, 20, (u, v) => {
      const th = (35 + 110 * v) * RAD, y = C - 22 + 32 * u;
      const r = R + 5 - 10 * (u - 0.6) ** 2;
      return [r * Math.cos(th), y, r * Math.sin(th)];
    }, mat(hsl(192, 70, 40), { a: 0.72, s: 2, e: 0.08 }));
    for (const s of [-1, 1]) b.tube([[s * 52, C - 4, 18], [s * 36, 18, 24], [s * 10, 3, 28]], 1.6, mat(hsl(220, 10, 18)), 5);
    b.box(0, 3, 28, 14, 7, 6, 2, DARKSTEEL);
    b.at(chain(T(0, C + 20, -R + 4), RX(18)), () => b.box(0, 0, 0, 28, 7, 4, 2, glow(0, 100, 55)));
  },

  /** BraSleep : bracelet souple, écran lune et étoiles, fermoir doré. */
  band(b) {
    const R = 46;
    b.at(chain(T(0, 64, 0), RX(-62)), () => {
      b.surf(64, 12, (u, v) => {
        const th = TAU * u, ph = TAU * v;
        const sp = (x) => Math.sign(x) * Math.abs(x) ** 0.45;
        const rr = R + 3.6 * sp(Math.cos(ph));
        return [rr * Math.cos(th), 13 * sp(Math.sin(ph)), rr * Math.sin(th)];
      }, mat(hsl(252, 28, 30), { s: 0.7 }));
      for (let k = 1; k < 16; k++) { if (k === 8) continue; b.at(RY(-k * 22.5 + 90), () => b.box(0, 0, R + 3.6, 1.2, 24, 0.6, 0.3, mat(hsl(252, 22, 20)))); }
      b.at(T(0, 0, R + 3.4), () => {
        b.box(0, 0, 0, 36, 24, 3, 2.4, mat(hsl(238, 55, 12), { s: 1.6, e: 0.15 }));
        b.at(RX(90), () => {
          b.cyl(-3, 1.6, 0, 7, 0.6, glow(262, 80, 82), { seg: 24 });
          b.cyl(0.6, 1.9, -2.4, 6.4, 0.6, mat(hsl(238, 55, 12), { e: 0.15 }), { seg: 24 });
        });
        for (const [x, y] of [[9, 6], [13, -1], [7, -6]]) b.sph(x, y, 1.9, 0.9, glow(0, 0, 100), 6);
      });
      b.at(T(0, 0, -(R + 2.8)), () => b.box(0, 0, 0, 18, 30, 5, 1.8, GOLD));
    });
  },

  /** CrosKod III : moniteur à écran (tracé du pouls), boutons, antenne, capteur, pied. */
  pulse(b) {
    const grey = mat(hsl(200, 8, 72), { s: 0.8 });
    b.box(0, 5, 0, 70, 10, 56, 4, grey);
    b.cyl(0, 9, 0, 6.5, 10, grey);
    b.box(0, 52, 0, 108, 72, 40, 9, mat(hsl(200, 10, 90), { s: 0.9 }));
    b.box(0, 52, 19.6, 94, 58, 2, 5, mat(hsl(200, 10, 20), { s: 1 }));
    b.box(0, 52, 20.4, 86, 48, 1.2, 3, mat(hsl(180, 60, 10), { s: 1.6, e: 0.12 }));
    const path = [[0, 30], [30, 30], [36, 12], [44, 42], [50, 20], [55, 30], [100, 30]];
    b.tube(path.map(([x, y]) => [(x - 50) * 0.8, 52 + (25 - y) * 0.8, 21.4]), 1.1, glow(158, 100, 64), 5);
    for (const [x, w] of [[30, 4], [35, 4]]) b.box(x, 66, 21.2, w, 7, 0.6, 0.3, glow(158, 100, 64));
    b.box(-31, 66, 21.2, 14, 5, 0.6, 0.3, glow(44, 100, 66));
    [[-30, 140, 45], [-14, 45, 55], [2, 0, 55]].forEach(([x, h, l]) => b.box(x, 89.5, 0, 10, 5, 10, 2, mat(hsl(h, 70, l), { s: 0.9, e: 0.1 })));
    b.cyl(40, 86, 0, 2, 42, STEEL);
    b.sph(40, 130, 0, 5, glow(0, 85, 58), 12);
    b.at(chain(T(54, 52, 0), RZ(-90)), () => { b.cyl(0, -1, 0, 12, 2.6, STEEL, { b: 0.8 }); b.cyl(0, 0.6, 0, 6.5, 1.4, mat(hsl(180, 60, 70), { e: 0.5 }), { seg: 18 }); });
  },

  /** Cyclosphère : véhicule protégé par quatre anneaux et une ceinture dorée. */
  cyclo(b) {
    b.cyl(0, 0, 0, 16, 9, DARKSTEEL, { b: 2.5 });
    const ring = mat(hsl(190, 80, 58), { s: 1.4, e: 0.15 });
    b.at(T(0, 84, 0), () => {
      for (let i = 0; i < 4; i++) b.at(chain(RY(i * 45), RX(90)), () => b.torus(74, 3, ring, { seg: 64, sides: 8 }));
      b.torus(74, 3.4, mat(hsl(45, 90, 56), { s: 1.4, e: 0.1 }), { seg: 64, sides: 8 });
    });
    b.box(0, 80, 0, 34, 26, 64, 9, mat(hsl(212, 60, 44), { s: 1.3 }));
    b.box(0, 98, -4, 30, 14, 34, 6, mat(hsl(200, 60, 72), { a: 0.6, s: 2 }));
    for (const x of [-9, 9]) b.box(x, 80, 31.6, 7, 4, 1.4, 1, glow(48, 100, 72));
    for (const x of [-9, 9]) b.box(x, 80, -31.6, 7, 3, 1.4, 1, glow(0, 100, 52));
    for (const [x, z] of [[-18.9, 22], [18.9, 22], [-18.9, -22], [18.9, -22]]) b.at(chain(T(x, 66, z), RZ(90)), () => {
      b.cyl(0, -4, 0, 11, 8, mat(hsl(0, 0, 10), { s: 0.3 }), { b: 2.5 });
      b.cyl(0, -4.6, 0, 5, 9.2, STEEL, { seg: 14 });
    });
  },

  /** Sky-Drone Express : coque, bras en croix, rotors carénés, diodes et colis suspendu. */
  drone(b) {
    b.at(RX(8), () => {
      b.box(0, 96, 0, 52, 20, 52, 8, mat(hsl(215, 14, 26), { s: 1.2 }));
      b.ell(0, 106, 0, 19, 6, 19, mat(hsl(215, 14, 34), { s: 1.4 }));
      b.box(0, 82, 0, 30, 10, 30, 3, mat(hsl(45, 90, 55), { s: 0.8 }));
      b.sph(0, 96, 25, 6, mat(hsl(0, 0, 6), { s: 2 }), 14);
      b.sph(0, 96, 30.4, 2.4, glow(200, 90, 70), 8);
      b.at(chain(T(0, 100, 0), RY(45)), () => { b.box(0, 0, 0, 170, 6, 8, 2.5, DARKSTEEL); b.box(0, 0, 0, 8, 6, 170, 2.5, DARKSTEEL); });
      [[60, 60], [-60, 60], [60, -60], [-60, -60]].forEach(([x, z], i) => {
        b.cyl(x, 97, z, 6, 13, mat(hsl(215, 10, 18), { s: 1 }), { b: 1.5 });
        b.sph(x, 111, z, 3, STEEL, 10);
        for (const a of [0, 180]) b.at(chain(T(x, 111, z), RY(30 + i * 40 + a)), () => b.box(14, 0, 0, 28, 1.5, 6, 0.6, mat(hsl(215, 10, 30), { s: 0.8 })));
        b.at(T(x, 111, z), () => {
          b.torus(30, 1.4, mat(hsl(200, 20, 88), { s: 1.2 }), { b: 2.4, seg: 40, sides: 6 });
          b.cyl(0, -0.2, 0, 29, 0.4, mat(hsl(200, 60, 85), { a: 0.16, s: 0 }), { seg: 32 });
        });
        b.sph(x, 94, z, 2.6, glow(i % 2 ? 140 : 0, 100, 55), 8);
      });
      const cable = mat(hsl(0, 0, 70), { s: 1 });
      for (const x of [-12, 12]) b.tube([[x, 82, 0], [x, 48, 0]], 0.8, cable, 4);
      const card = mat(hsl(32, 45, 56), { s: 0.1 });
      b.box(0, 32, 0, 44, 32, 36, 1.5, card);
      const tape = mat(hsl(40, 30, 82), { s: 0.5 });
      b.box(0, 48.2, 0, 7, 0.6, 36.6, 0.2, tape); b.box(0, 32, 18.2, 7, 32, 0.6, 0.2, tape); b.box(0, 32, -18.2, 7, 32, 0.6, 0.2, tape);
    });
  },

  /** Power Shoes : semelle lumineuse sur ressorts, tige rembourrée, lacets croisés. */
  shoe(b) {
    const one = () => {
      const spring = mat(hsl(48, 25, 72), { s: 1.4 });
      for (const z of [-40, 36]) {
        const pts = [];
        for (let i = 0; i <= 48; i++) { const a = i / 48 * 4 * TAU; pts.push([9 * Math.cos(a), 2 + 17 * i / 48, z + 9 * Math.sin(a)]); }
        b.tube(pts, 1.6, spring, 6);
      }
      b.box(0, 27, 0, 54, 14, 128, 6, mat(hsl(190, 80, 48), { s: 0.7 }));
      for (const s of [-1, 1]) b.box(s * 27.4, 25, 0, 1.2, 3, 118, 0.5, glow(190, 100, 66));
      b.box(0, 36, 0, 52, 5, 124, 2.4, mat(hsl(0, 0, 94), { s: 0.4 }));
      const red = mat(hsl(355, 70, 50), { s: 0.8 });
      b.box(0, 59, -20, 50, 44, 80, 14, red);
      b.ell(0, 40, 24, 25, 16, 38, mat(hsl(355, 70, 55), { s: 0.8 }), 22);
      b.ell(0, 41, 50, 22, 9, 12, mat(hsl(0, 0, 92), { s: 0.6 }), 16);
      b.at(T(0, 80, -36), () => b.torus(15, 4, mat(hsl(355, 50, 30), { s: 0.4 }), { b: 3, seg: 24, sides: 8 }));
      b.ell(0, 80.5, -36, 13, 1, 13, mat(hsl(0, 0, 8)), 14);
      b.at(chain(T(0, 76, 10), RX(-28)), () => b.box(0, 0, 0, 30, 5, 30, 2.5, mat(hsl(355, 60, 62), { s: 0.5 })));
      const lace = mat(hsl(0, 0, 97), { s: 0.6 });
      for (let i = 0; i < 4; i++) {
        const z = -6 + i * 7, y = 81 - i * 2.4;
        b.tube([[-18, y, z], [0, y + 1.5, z + 3.5], [18, y, z + 7]], 1.3, lace, 5);
        b.tube([[18, y, z], [0, y + 1.5, z + 3.5], [-18, y, z + 7]], 1.3, lace, 5);
      }
      b.box(0, 70, -60.5, 14, 26, 4, 2, mat(hsl(190, 80, 48), { s: 0.7 }));
    };
    b.at(T(-34, 0, 0), one);
    b.at(chain(RY(-14), T(34, 0, 0)), one);
  },
};

const cache = new Map();
export const hasModel = (art) => Object.prototype.hasOwnProperty.call(MODELS, art);
/** Maillage empaqueté d'un objet (construit une seule fois). */
export function buildModel(art) {
  if (!hasModel(art)) return null;
  if (!cache.has(art)) { const b = new Builder(); MODELS[art](b); cache.set(art, b.pack()); }
  return cache.get(art);
}
