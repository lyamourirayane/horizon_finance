/**
 * Internationalisation minimale (sans dépendance) — style gettext.
 *
 * Les textes sont écrits en français dans le code (langue source historique du projet) et passés à `t()` :
 *   t("Ajouter une opération")            → "Add a transaction" en anglais
 *   t("Dans {n} ans", { n: 5 })           → "In 5 years"
 * Le dictionaire anglais (`./en.ts`) est la seule table : une clé absente retombe sur le français,
 * et un test (tests/i18n.test.ts) vérifie qu'AUCUN `t("…")` du code n'est sans traduction.
 *
 * La langue courante est une variable de module, synchronisée par `LocaleProvider`, qui remonte
 * l'arbre React quand elle change : tous les `t()` et formats (nombres, dates) sont recalculés.
 */
import { EN } from "./en";

export type Locale = "en" | "fr";
export const LOCALES: Locale[] = ["en", "fr"];
export const DEFAULT_LOCALE: Locale = "en";

let current: Locale = DEFAULT_LOCALE;

export function getLocale(): Locale {
  return current;
}

export function setCurrentLocale(locale: Locale) {
  current = locale;
}

export type Vars = Record<string, string | number>;

function interpolate(message: string, vars?: Vars): string {
  if (!vars) return message;
  return message.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
}

/** Traduit un texte source (français) dans la langue courante. */
export function t(source: string, vars?: Vars): string {
  const message = current === "fr" ? source : (EN[source] ?? source);
  return interpolate(message, vars);
}

/** Pluriel simple : tn(n, "{n} opération", "{n} opérations"). */
export function tn(n: number, one: string, other: string, vars?: Vars): string {
  return t(Math.abs(n) >= 2 ? other : one, { n, ...vars });
}

/** Choix explicite par langue, pour les rares textes structurés différemment. */
export function pick<T>(values: Record<Locale, T>): T {
  return values[current];
}
