/**
 * Formatage Horizon — anglais (par défaut) et français, toujours en MAD.
 *   en : "12,500.00 MAD" · "5.25%" · "Mon, Dec 14, 2026"
 *   fr : "12 500,00 MAD" · "5,25 %" · "lun. 14 déc. 2026"
 * La langue vient de `getLocale()` (lib/i18n), sauf si `locale` est passé explicitement.
 *
 * Notes sur le français :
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
import { enUS, fr } from "date-fns/locale";
import { getLocale, type Locale } from "@/lib/i18n";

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
  /** Langue (défaut : langue courante de l'interface). */
  locale?: Locale;
}

const SEPARATORS: Record<Locale, { group: string; decimal: string }> = {
  en: { group: ",", decimal: "." },
  fr: { group: NNBSP, decimal: "," },
};

/** 1234567.5 → "1,234,567.50" (en) · "1 234 567,50" (fr) */
export function formatNumber(value: number, options: NumberFormatOptions = {}): string {
  if (!Number.isFinite(value)) return "—";
  const decimals = options.decimals ?? 2;
  const minDecimals = options.minDecimals ?? decimals;
  const raw = rawFormatter(minDecimals, decimals).format(Math.abs(value)); // "1234567.50"
  const [intPart, fracPart] = raw.split(".");
  const sep = SEPARATORS[options.locale ?? getLocale()];
  const grouped = intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep.group);
  const body = fracPart ? `${grouped}${sep.decimal}${fracPart}` : grouped;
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
export function formatCompactMAD(value: number, options: { currency?: boolean; locale?: Locale } = {}): string {
  if (!Number.isFinite(value)) return "—";
  const abs = Math.abs(value);
  const locale = options.locale ?? getLocale();
  const units: [number, string][] = [
    [1e9, locale === "fr" ? "Md" : "B"],
    [1e6, "M"],
    [1e3, "k"],
  ];
  const suffix = options.currency === false ? "" : `${NBSP}${CURRENCY}`;
  // fr : "12,5 k MAD" (espace avant l'unité) · en : "12.5k MAD"
  const gap = locale === "fr" ? NBSP : "";
  for (const [threshold, unit] of units) {
    if (abs >= threshold) {
      const n = formatNumber(value / threshold, { decimals: 2, minDecimals: 0, locale });
      return `${n}${gap}${unit}${suffix}`;
    }
  }
  return `${formatNumber(value, { decimals: 0, locale })}${suffix}`;
}

/**
 * Pourcentage à partir d'un RATIO décimal : 0.0525 → "5,25 %".
 * Toute la couche finance manipule des ratios (0.05), jamais des "5".
 */
export function formatPercent(ratio: number, options: NumberFormatOptions = {}): string {
  if (!Number.isFinite(ratio)) return "—";
  const locale = options.locale ?? getLocale();
  return `${formatNumber(ratio * 100, { decimals: 2, ...options, locale })}${locale === "fr" ? NBSP : ""}%`;
}

/**
 * Parse une saisie utilisateur en nombre. Accepte "12 500,50", "12500.50", "12.500,50", "1 000".
 * Retourne null si la saisie n'est pas un nombre.
 */
export function parseAmount(input: string, locale: Locale = getLocale()): number | null {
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
    // en : "1,500" ou "1,250,000" = milliers ; sinon la virgule est décimale ("1,5").
    s = locale === "en" && /^-?\d{1,3}(,\d{3})+$/.test(s) ? s.split(",").join("") : s.replace(",", ".");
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

const DATE_PATTERNS = {
  date: { fr: "EEE d MMM yyyy", en: "EEE, MMM d, yyyy" },
  long: { fr: "EEEE d MMMM yyyy", en: "EEEE, MMMM d, yyyy" },
  dayMonth: { fr: "d MMM", en: "MMM d" },
  monthYear: { fr: "MMMM yyyy", en: "MMMM yyyy" },
  monthShort: { fr: "MMM yy", en: "MMM yy" },
} as const;

function formatWith(input: Date | ISODate, kind: keyof typeof DATE_PATTERNS, locale: Locale = getLocale()): string {
  const d = toDate(input);
  if (!isValid(d)) return "—";
  return formatDateFns(d, DATE_PATTERNS[kind][locale], { locale: locale === "fr" ? fr : enUS });
}

/** → "Mon, Dec 14, 2026" · "lun. 14 déc. 2026" */
export function formatDate(input: Date | ISODate, locale?: Locale): string {
  return formatWith(input, "date", locale);
}

/** → "Monday, December 14, 2026" · "lundi 14 décembre 2026" */
export function formatDateLong(input: Date | ISODate, locale?: Locale): string {
  return formatWith(input, "long", locale);
}

/** → "Dec 14" · "14 déc." */
export function formatDayMonth(input: Date | ISODate, locale?: Locale): string {
  return formatWith(input, "dayMonth", locale);
}

/** → "December 2026" · "Décembre 2026" */
export function formatMonthYear(input: Date | ISODate, locale?: Locale): string {
  return capitalize(formatWith(input, "monthYear", locale));
}

/** → "Dec 26" · "déc. 26" (axes des graphes 12 mois) */
export function formatMonthShort(input: Date | ISODate, locale?: Locale): string {
  return formatWith(input, "monthShort", locale);
}

/** Jours de la semaine courts, lundi en premier. */
export function weekdayShortNames(locale: Locale = getLocale()): string[] {
  return locale === "fr" ? ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"] : ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
}

export function capitalize(s: string): string {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
