/**
 * Formatage Horizon (fr, Maroc).
 *
 * Pourquoi ne pas utiliser directement `Intl.NumberFormat("fr-MA")` ?
 * ICU formate fr-MA avec un point comme séparateur de milliers ("12.500,00 MAD"),
 * alors que la charte Horizon impose "12 500,00 MAD". Et les espaces produits par Intl
 * varient selon le moteur (Node / Chrome / Safari), ce qui casse l'hydratation SSR.
 * On délègue donc l'arrondi à Intl (correct, demi-supérieur sur la représentation décimale)
 * et on assemble nous-mêmes les séparateurs, de façon déterministe :
 *   - milliers  : espace fine insécable U+202F
 *   - décimales : virgule
 *   - avant "MAD" et "%" : espace insécable U+00A0
 *   - signe moins : "−" (U+2212, typographique)
 */
import { format as formatDateFns, isValid, parseISO } from "date-fns";
import { fr } from "date-fns/locale";

export const NNBSP = " ";
export const NBSP = " ";
export const MINUS = "−";
export const CURRENCY = "MAD";

const rawFormatters = new Map<string, Intl.NumberFormat>();

function rawFormatter(min: number, max: number): Intl.NumberFormat {
  const key = `${min}-${max}`;
  let f = rawFormatters.get(key);
  if (!f) {
    f = new Intl.NumberFormat("en-US", {
      useGrouping: false,
      minimumFractionDigits: min,
      maximumFractionDigits: max,
    });
    rawFormatters.set(key, f);
  }
  return f;
}

export interface NumberFormatOptions {
  /** Nombre de décimales (min = max). Défaut 2. */
  decimals?: number;
  /** Décimales minimales si différent de `decimals` (ex. 0 pour masquer ",00"). */
  minDecimals?: number;
  /** Afficher "+" devant les valeurs positives (variations). */
  signed?: boolean;
}

/** 1234567.5 → "1 234 567,50" */
export function formatNumber(value: number, options: NumberFormatOptions = {}): string {
  if (!Number.isFinite(value)) return "—";
  const decimals = options.decimals ?? 2;
  const minDecimals = options.minDecimals ?? decimals;
  const raw = rawFormatter(minDecimals, decimals).format(Math.abs(value)); // "1234567.50"
  const [intPart, fracPart] = raw.split(".");
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, NNBSP);
  const body = fracPart ? `${grouped},${fracPart}` : grouped;
  // Pas de "−0,00" : un montant arrondi à zéro n'a pas de signe.
  const isZero = /^[0.]+$/.test(raw);
  if (isZero) return body;
  if (value < 0) return `${MINUS}${body}`;
  return options.signed ? `+${body}` : body;
}

/** 12500 → "12 500,00 MAD" */
export function formatMAD(value: number, options: NumberFormatOptions = {}): string {
  if (!Number.isFinite(value)) return "—";
  return `${formatNumber(value, options)}${NBSP}${CURRENCY}`;
}

/**
 * Format compact pour axes de graphes et petites cartes.
 * 950 → "950 MAD" · 12 500 → "12,5 k MAD" · 1 250 000 → "1,25 M MAD" · 2,1e9 → "2,1 Md MAD"
 */
export function formatCompactMAD(value: number, options: { currency?: boolean } = {}): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const units: [number, string][] = [
    [1e9, "Md"],
    [1e6, "M"],
    [1e3, "k"],
  ];
  const suffix = options.currency === false ? "" : `${NBSP}${CURRENCY}`;
  for (const [threshold, unit] of units) {
    if (abs >= threshold) {
      const n = formatNumber(value / threshold, { decimals: 2, minDecimals: 0 });
      return `${n}${NBSP}${unit}${suffix}`;
    }
  }
  return `${formatNumber(value, { decimals: 0 })}${suffix}`;
}

/**
 * Pourcentage à partir d'un RATIO décimal : 0.0525 → "5,25 %".
 * Toute la couche finance manipule des ratios (0.05), jamais des "5".
 */
export function formatPercent(ratio: number, options: NumberFormatOptions = {}): string {
  if (!Number.isFinite(ratio)) return "—";
  return `${formatNumber(ratio * 100, { decimals: 2, ...options })}${NBSP}%`;
}

/**
 * Parse une saisie utilisateur en nombre. Accepte "12 500,50", "12500.50", "12.500,50", "1 000".
 * Retourne null si la saisie n'est pas un nombre.
 */
export function parseAmount(input: string): number | null {
  let s = input.trim().replace(/[\s  ]/g, "").replace(/MAD$/i, "").replace(MINUS, "-");
  if (s === "" || s === "-") return null;
  const lastComma = s.lastIndexOf(",");
  const lastDot = s.lastIndexOf(".");
  if (lastComma !== -1 && lastDot !== -1) {
    // Le dernier séparateur rencontré est le séparateur décimal.
    const decimalSep = lastComma > lastDot ? "," : ".";
    const groupSep = decimalSep === "," ? "." : ",";
    s = s.split(groupSep).join("").replace(decimalSep, ".");
  } else if (lastComma !== -1) {
    s = s.replace(",", ".");
  } else if (lastDot !== -1 && (s.match(/\./g)?.length ?? 0) > 1) {
    // "1.000.000" : points = milliers
    s = s.split(".").join("");
  }
  if (!/^-?\d+(\.\d+)?$/.test(s)) return null;
  const n = Number(s);
  return Number.isFinite(n) ? n : null;
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */

/**
 * Les dates métier sont des chaînes ISO "yyyy-MM-dd" sans heure ni fuseau.
 * `parseISO` de date-fns les interprète en heure LOCALE (pas UTC) : pas de décalage d'un jour.
 */
export type ISODate = string;

function toDate(input: Date | ISODate): Date {
  return typeof input === "string" ? parseISO(input) : input;
}

/** Date → "2026-12-14" (heure locale) */
export function toISODate(date: Date): ISODate {
  return formatDateFns(date, "yyyy-MM-dd");
}

export function isISODate(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && isValid(parseISO(value)) && toISODate(parseISO(value)) === value;
}

/** → "lun. 14 déc. 2026" */
export function formatDate(input: Date | ISODate): string {
  const d = toDate(input);
  if (!isValid(d)) return "—";
  return formatDateFns(d, "EEE d MMM yyyy", { locale: fr });
}

/** → "lundi 14 décembre 2026" */
export function formatDateLong(input: Date | ISODate): string {
  const d = toDate(input);
  if (!isValid(d)) return "—";
  return formatDateFns(d, "EEEE d MMMM yyyy", { locale: fr });
}

/** → "14 déc." */
export function formatDayMonth(input: Date | ISODate): string {
  const d = toDate(input);
  if (!isValid(d)) return "—";
  return formatDateFns(d, "d MMM", { locale: fr });
}

/** → "Décembre 2026" */
export function formatMonthYear(input: Date | ISODate): string {
  const d = toDate(input);
  if (!isValid(d)) return "—";
  return capitalize(formatDateFns(d, "MMMM yyyy", { locale: fr }));
}

/** → "déc. 26" (axes des graphes 12 mois) */
export function formatMonthShort(input: Date | ISODate): string {
  const d = toDate(input);
  if (!isValid(d)) return "—";
  return formatDateFns(d, "MMM yy", { locale: fr });
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
