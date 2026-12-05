// okhsl.ts — OKHSL ⇄ sRGB (Björn Ottosson, 2021, algorithme de référence `ok_color.h`).
// Le sens sRGB → OKHSL est recopié de svlbh-audit-rn/src/okhsl.ts (1676ca1, port de SVLBHOKHSL.swift du socle) ;
// le sens OKHSL → sRGB (okhsl_to_srgb, toe_inv) est ajouté ici pour le gradient linéaire à complémentarité
// du décodeur des srotas (Patrick 05.12.2026, 37 Arteriole/Venous junction). Pur : aucun import.

export interface Okhsl {
  h: number; // 0…360
  s: number; // 0…1
  l: number; // 0…1
}

/** `#RRGGBB` → composantes 0…255, ou `null` si le hex est illisible. */
export function rgb8(hex: string): [number, number, number] | null {
  let s = hex.trim();
  if (s.startsWith('#')) s = s.slice(1);
  if (!/^[0-9a-fA-F]{6}$/.test(s)) return null;
  const v = parseInt(s, 16);
  return [(v >> 16) & 0xff, (v >> 8) & 0xff, v & 0xff];
}

/** `#RRGGBB` → OKHSL. `null` si le hex est illisible. */
export function okhslDepuisHex(hex: string): Okhsl | null {
  const c = rgb8(hex);
  if (c == null) return null;
  return okhslDepuisSRGB(c[0] / 255, c[1] / 255, c[2] / 255);
}

export function okhslDepuisSRGB(r: number, g: number, b: number): Okhsl {
  const [L, a, bb] = linearSRGBToOKLab(lin(r), lin(g), lin(b));
  const C = Math.sqrt(a * a + bb * bb);
  if (!(C > 1e-7)) return { h: 0, s: 0, l: toe(L) };
  const a_ = a / C;
  const b_ = bb / C;
  let h = 0.5 + (0.5 * Math.atan2(-bb, -a)) / Math.PI;
  h = h - Math.floor(h);
  const [C0, Cmid, Cmax] = getCs(L, a_, b_);
  const mid = 0.8;
  const midInv = 1.25;
  let s: number;
  if (C < Cmid) {
    const k1 = mid * C0;
    const k2 = 1 - k1 / Cmid;
    const t = C / (k1 + k2 * C);
    s = t * mid;
  } else {
    const k0 = Cmid;
    const k1 = ((1 - mid) * Cmid * Cmid * midInv * midInv) / C0;
    const k2 = 1 - k1 / (Cmax - Cmid);
    const t = (C - k0) / (k1 + k2 * (C - k0));
    s = mid + (1 - mid) * t;
  }
  return { h: h * 360, s: Math.min(Math.max(s, 0), 1), l: Math.min(Math.max(toe(L), 0), 1) };
}

// ── Référence Ottosson ──────────────────────────────────────────────────────────────────────────

function lin(x: number): number {
  return x >= 0.04045 ? Math.pow((x + 0.055) / 1.055, 2.4) : x / 12.92;
}

function toe(x: number): number {
  const k1 = 0.206;
  const k2 = 0.03;
  const k3 = (1 + k1) / (1 + k2);
  return 0.5 * (k3 * x - k1 + Math.sqrt((k3 * x - k1) * (k3 * x - k1) + 4 * k2 * k3 * x));
}

function linearSRGBToOKLab(r: number, g: number, b: number): [number, number, number] {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

function oklabToLinearSRGB(L: number, a: number, b: number): [number, number, number] {
  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
}

function computeMaxSaturation(a: number, b: number): number {
  let k0: number, k1: number, k2: number, k3: number, k4: number, wl: number, wm: number, ws: number;
  if (-1.88170328 * a - 0.80936493 * b > 1) {
    k0 = 1.19086277; k1 = 1.76576728; k2 = 0.59662641; k3 = 0.75515197; k4 = 0.56771245;
    wl = 4.0767416621; wm = -3.3077115913; ws = 0.2309699292;
  } else if (1.81444104 * a - 1.19445276 * b > 1) {
    k0 = 0.73956515; k1 = -0.45954404; k2 = 0.08285427; k3 = 0.1254107; k4 = 0.14503204;
    wl = -1.2684380046; wm = 2.6097574011; ws = -0.3413193965;
  } else {
    k0 = 1.35733652; k1 = -0.00915799; k2 = -1.1513021; k3 = -0.50559606; k4 = 0.00692167;
    wl = -0.0041960863; wm = -0.7034186147; ws = 1.707614701;
  }
  let S = k0 + k1 * a + k2 * b + k3 * a * a + k4 * a * b;
  const kl = 0.3963377774 * a + 0.2158037573 * b;
  const km = -0.1055613458 * a - 0.0638541728 * b;
  const ks = -0.0894841775 * a - 1.291485548 * b;
  const l_ = 1 + S * kl;
  const m_ = 1 + S * km;
  const s_ = 1 + S * ks;
  const l = l_ * l_ * l_;
  const m = m_ * m_ * m_;
  const s = s_ * s_ * s_;
  const ldS = 3 * kl * l_ * l_;
  const mdS = 3 * km * m_ * m_;
  const sdS = 3 * ks * s_ * s_;
  const ldS2 = 6 * kl * kl * l_;
  const mdS2 = 6 * km * km * m_;
  const sdS2 = 6 * ks * ks * s_;
  const f = wl * l + wm * m + ws * s;
  const f1 = wl * ldS + wm * mdS + ws * sdS;
  const f2 = wl * ldS2 + wm * mdS2 + ws * sdS2;
  S = S - (f * f1) / (f1 * f1 - 0.5 * f * f2);
  return S;
}

function findCusp(a: number, b: number): { L: number; C: number } {
  const Scusp = computeMaxSaturation(a, b);
  const [r, g, bl] = oklabToLinearSRGB(1, Scusp * a, Scusp * b);
  const Lcusp = Math.cbrt(1 / Math.max(r, g, bl));
  return { L: Lcusp, C: Lcusp * Scusp };
}

function findGamutIntersection(a: number, b: number, L1: number, C1: number, L0: number, cusp: { L: number; C: number }): number {
  let t: number;
  if ((L1 - L0) * cusp.C - (cusp.L - L0) * C1 <= 0) {
    t = (cusp.C * L0) / (C1 * cusp.L + cusp.C * (L0 - L1));
  } else {
    t = (cusp.C * (L0 - 1)) / (C1 * (cusp.L - 1) + cusp.C * (L0 - L1));
    const dL = L1 - L0;
    const dC = C1;
    const kl = 0.3963377774 * a + 0.2158037573 * b;
    const km = -0.1055613458 * a - 0.0638541728 * b;
    const ks = -0.0894841775 * a - 1.291485548 * b;
    const ldt = dL + dC * kl;
    const mdt = dL + dC * km;
    const sdt = dL + dC * ks;
    const L = L0 * (1 - t) + t * L1;
    const C = t * C1;
    const l_ = L + C * kl;
    const m_ = L + C * km;
    const s_ = L + C * ks;
    const l = l_ * l_ * l_;
    const m = m_ * m_ * m_;
    const s = s_ * s_ * s_;
    const ldt1 = 3 * ldt * l_ * l_;
    const mdt1 = 3 * mdt * m_ * m_;
    const sdt1 = 3 * sdt * s_ * s_;
    const ldt2 = 6 * ldt * ldt * l_;
    const mdt2 = 6 * mdt * mdt * m_;
    const sdt2 = 6 * sdt * sdt * s_;
    const step = (c0: number, c1: number, c2: number): number => {
      const v = c0 * l + c1 * m + c2 * s - 1;
      const v1 = c0 * ldt1 + c1 * mdt1 + c2 * sdt1;
      const v2 = c0 * ldt2 + c1 * mdt2 + c2 * sdt2;
      const u = v1 / (v1 * v1 - 0.5 * v * v2);
      const tv = -v * u;
      return u >= 0 ? tv : Number.MAX_VALUE;
    };
    const tr = step(4.0767416621, -3.3077115913, 0.2309699292);
    const tg = step(-1.2684380046, 2.6097574011, -0.3413193965);
    const tb = step(-0.0041960863, -0.7034186147, 1.707614701);
    t += Math.min(tr, Math.min(tg, tb));
  }
  return t;
}

function getCs(L: number, a_: number, b_: number): [number, number, number] {
  const cusp = findCusp(a_, b_);
  const Cmax = findGamutIntersection(a_, b_, L, 1, L, cusp);
  const Smax = cusp.C / cusp.L;
  const Tmax = cusp.C / (1 - cusp.L);
  const k = Cmax / Math.min(L * Smax, (1 - L) * Tmax);
  const Smid =
    0.11516993 +
    1 /
      (7.4477897 +
        4.1590124 * b_ +
        a_ * (-2.19557347 + 1.75198401 * b_ + a_ * (-2.13704948 - 10.02301043 * b_ + a_ * (-4.24894561 + 5.38770819 * b_ + 4.69891013 * a_))));
  const Tmid =
    0.11239642 +
    1 /
      (1.6132032 -
        0.68124379 * b_ +
        a_ * (0.40370612 + 0.90148123 * b_ + a_ * (-0.27087943 + 0.6122399 * b_ + a_ * (0.00299215 - 0.45399568 * b_ - 0.14661872 * a_))));
  let Ca = L * Smid;
  let Cb = (1 - L) * Tmid;
  const Cmid = 0.9 * k * Math.sqrt(Math.sqrt(1 / (1 / (Ca * Ca * Ca * Ca) + 1 / (Cb * Cb * Cb * Cb))));
  Ca = L * 0.4;
  Cb = (1 - L) * 0.8;
  const C0 = Math.sqrt(1 / (1 / (Ca * Ca) + 1 / (Cb * Cb)));
  return [C0, Cmid, Cmax];
}

// ── Sens inverse : OKHSL → sRGB (ok_color.h, okhsl_to_srgb) ─────────────────────────────────────

function toeInv(x: number): number {
  const k1 = 0.206;
  const k2 = 0.03;
  const k3 = (1 + k1) / (1 + k2);
  return (x * x + k1 * x) / (k3 * (x + k2));
}

function srgbTransfer(a: number): number {
  return a <= 0.0031308 ? 12.92 * a : 1.055 * Math.pow(a, 1 / 2.4) - 0.055;
}

/** OKHSL → composantes sRGB 0…1. */
export function okhslVersSRGB(c: Okhsl): [number, number, number] {
  const h = (((c.h % 360) + 360) % 360) / 360;
  const s = Math.min(Math.max(c.s, 0), 1);
  const l = Math.min(Math.max(c.l, 0), 1);
  if (l >= 1) return [1, 1, 1];
  if (l <= 0) return [0, 0, 0];
  const a_ = Math.cos(2 * Math.PI * h);
  const b_ = Math.sin(2 * Math.PI * h);
  const L = toeInv(l);
  let C = 0;
  if (s > 0) {
    const [C0, Cmid, Cmax] = getCs(L, a_, b_);
    const mid = 0.8;
    const midInv = 1.25;
    if (s < mid) {
      const t = midInv * s;
      const k1 = mid * C0;
      const k2 = 1 - k1 / Cmid;
      C = (t * k1) / (1 - k2 * t);
    } else {
      const t = (s - mid) / (1 - mid);
      const k0 = Cmid;
      const k1 = ((1 - mid) * Cmid * Cmid * midInv * midInv) / C0;
      const k2 = 1 - k1 / (Cmax - Cmid);
      C = k0 + (t * k1) / (1 - k2 * t);
    }
  }
  const [r, g, b] = oklabToLinearSRGB(L, C * a_, C * b_);
  return [srgbTransfer(r), srgbTransfer(g), srgbTransfer(b)];
}

/** OKHSL → `#RRGGBB`. */
export function okhslVersHex(c: Okhsl): string {
  return "#" + okhslVersSRGB(c).map((x) => Math.round(Math.min(Math.max(x, 0), 1) * 255).toString(16).padStart(2, "0").toUpperCase()).join("");
}

/** Gradient linéaire OKHSL d'une teinte vers sa complémentaire : la teinte avance de 0 à +180°,
 *  saturation et luminosité gardées ; `pas` teintes, la première est la teinte de départ. */
export function gradientComplementaire(hex: string, pas = 9): string[] {
  const o = okhslDepuisHex(hex);
  if (!o) return [];
  return Array.from({ length: pas }, (_, i) => (i === 0 ? "#" + hex.replace("#", "").toUpperCase() : okhslVersHex({ h: o.h + (180 * i) / (pas - 1), s: o.s, l: o.l })));
}
