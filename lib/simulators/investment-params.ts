/**
 * Paramètres du simulateur d'investissement ⇄ query string (simulation partageable).
 *
 * Clés en français lisibles : ?capital=10000&versement=1500&duree=25&taux=7&ref=masi…
 * Chaque paramètre est validé SÉPARÉMENT : une valeur invalide ou trafiquée retombe sur
 * sa valeur par défaut sans casser les autres. Les valeurs par défaut ne sont pas écrites
 * dans l'URL (URL courte).
 *
 * Utilisé aussi en phase 4 par la carte « Votre horizon » du budget pour pré-remplir le simulateur.
 */
import { z } from "zod";
import {
  CUSTOM_REFERENCE_ID, DEFAULT_COMPARE_IDS, DEFAULT_INFLATION_PCT, INVESTMENT_REFERENCES, MAX_COMPARE,
} from "@/config/presets";
import type {
  CompoundParams, CompoundingFrequency, ContributionFrequency, ContributionTiming, RateConvention,
} from "@/lib/finance/compound";

/** État du formulaire, en unités d'interface (pourcentages). */
export interface InvestmentForm {
  initialCapital: number;
  contribution: number;
  contributionFrequency: ContributionFrequency;
  timing: ContributionTiming;
  years: number;
  /** Taux annuel en % (7 = 7 %). */
  ratePct: number;
  referenceId: string;
  contributionGrowthPct: number;
  compounding: CompoundingFrequency;
  rateConvention: RateConvention;
  adjustInflation: boolean;
  inflationPct: number;
  compareIds: string[];
}

const masi = INVESTMENT_REFERENCES.find((r) => r.id === "masi")!;

export const DEFAULT_INVESTMENT_FORM: InvestmentForm = {
  initialCapital: 0,
  contribution: 1000,
  contributionFrequency: "monthly",
  timing: "end",
  years: 20,
  ratePct: masi.taux,
  referenceId: masi.id,
  contributionGrowthPct: 0,
  compounding: "monthly",
  rateConvention: "actuarial",
  adjustInflation: true,
  inflationPct: DEFAULT_INFLATION_PCT,
  compareIds: [...DEFAULT_COMPARE_IDS],
};

/** Bornes de validation (partagées par l'UI et le parseur d'URL). */
export const LIMITS = {
  amount: { min: 0, max: 1_000_000_000 },
  years: { min: 1, max: 50 },
  rate: { min: -5, max: 50 },
  growth: { min: -20, max: 50 },
  inflation: { min: -5, max: 50 },
} as const;

const num = (min: number, max: number) => z.coerce.number().refine((n) => Number.isFinite(n) && n >= min && n <= max);

export const investmentFormSchema = z.object({
  initialCapital: num(LIMITS.amount.min, LIMITS.amount.max),
  contribution: num(LIMITS.amount.min, LIMITS.amount.max),
  contributionFrequency: z.enum(["monthly", "annual"]),
  timing: z.enum(["start", "end"]),
  years: num(LIMITS.years.min, LIMITS.years.max).refine(Number.isInteger),
  ratePct: num(LIMITS.rate.min, LIMITS.rate.max),
  referenceId: z.string(),
  contributionGrowthPct: num(LIMITS.growth.min, LIMITS.growth.max),
  compounding: z.enum(["monthly", "annual"]),
  rateConvention: z.enum(["actuarial", "proportional"]),
  adjustInflation: z.boolean(),
  inflationPct: num(LIMITS.inflation.min, LIMITS.inflation.max),
  compareIds: z.array(z.string()).max(MAX_COMPARE),
});

/** Codecs : champ du formulaire ⇄ (clé d'URL, valeur texte). */
const ENUMS = {
  contributionFrequency: { monthly: "mensuel", annual: "annuel" },
  timing: { start: "debut", end: "fin" },
  compounding: { monthly: "mensuelle", annual: "annuelle" },
  rateConvention: { actuarial: "actuariel", proportional: "proportionnel" },
} as const;

const NUMERIC_KEYS = {
  initialCapital: "capital",
  contribution: "versement",
  years: "duree",
  ratePct: "taux",
  contributionGrowthPct: "hausse",
} as const;

const ENUM_KEYS = {
  contributionFrequency: "freq",
  timing: "moment",
  compounding: "cap",
  rateConvention: "conv",
} as const;

function invert<T extends Record<string, string>>(o: T): Record<string, keyof T> {
  return Object.fromEntries(Object.entries(o).map(([k, v]) => [v, k])) as Record<string, keyof T>;
}

/** Arrondi d'affichage dans l'URL : évite "7.000000000001". */
const clean = (n: number) => String(Math.round(n * 10000) / 10000);

type Readable = { get(key: string): string | null };

export function parseInvestmentParams(search: Readable): InvestmentForm {
  const form: InvestmentForm = { ...DEFAULT_INVESTMENT_FORM, compareIds: [...DEFAULT_INVESTMENT_FORM.compareIds] };
  const shape = investmentFormSchema.shape;

  for (const [field, key] of Object.entries(NUMERIC_KEYS) as [keyof typeof NUMERIC_KEYS, string][]) {
    const raw = search.get(key);
    if (raw === null || raw.trim() === "") continue;
    const parsed = shape[field].safeParse(raw.replace(",", "."));
    if (parsed.success) form[field] = parsed.data;
  }

  for (const [field, key] of Object.entries(ENUM_KEYS) as [keyof typeof ENUM_KEYS, string][]) {
    const raw = search.get(key);
    const value = raw ? invert(ENUMS[field])[raw] : undefined;
    if (value) (form as unknown as Record<string, string>)[field] = value as string;
  }

  // Inflation : "non" = désactivée, sinon un taux en %.
  const inflation = search.get("inflation");
  if (inflation === "non") form.adjustInflation = false;
  else if (inflation !== null) {
    const parsed = shape.inflationPct.safeParse(inflation.replace(",", "."));
    if (parsed.success) form.inflationPct = parsed.data;
  }

  // Référence : cohérente avec le taux, sinon "personnalisé".
  const refId = search.get("ref");
  const ref = INVESTMENT_REFERENCES.find((r) => r.id === refId);
  if (ref && search.get("taux") === null) form.ratePct = ref.taux;
  form.referenceId = ref && ref.taux === form.ratePct ? ref.id : matchReference(form.ratePct);

  const compare = search.get("comparer");
  if (compare !== null) {
    const known = new Set(INVESTMENT_REFERENCES.map((r) => r.id));
    form.compareIds = [...new Set(compare.split(",").filter((id) => known.has(id)))].slice(0, MAX_COMPARE);
  }
  return form;
}

/** Référence dont le taux correspond exactement, sinon "custom". */
export function matchReference(ratePct: number): string {
  return INVESTMENT_REFERENCES.find((r) => r.taux === ratePct)?.id ?? CUSTOM_REFERENCE_ID;
}

export function serializeInvestmentParams(form: InvestmentForm): URLSearchParams {
  const d = DEFAULT_INVESTMENT_FORM;
  const out = new URLSearchParams();
  for (const [field, key] of Object.entries(NUMERIC_KEYS) as [keyof typeof NUMERIC_KEYS, string][]) {
    if (form[field] !== d[field]) out.set(key, clean(form[field]));
  }
  if (form.referenceId !== CUSTOM_REFERENCE_ID && form.referenceId !== d.referenceId) out.set("ref", form.referenceId);
  for (const [field, key] of Object.entries(ENUM_KEYS) as [keyof typeof ENUM_KEYS, string][]) {
    if (form[field] !== d[field]) out.set(key, (ENUMS[field] as Record<string, string>)[form[field]]);
  }
  if (!form.adjustInflation) out.set("inflation", "non");
  else if (form.inflationPct !== d.inflationPct) out.set("inflation", clean(form.inflationPct));
  if (form.compareIds.join(",") !== d.compareIds.join(",")) out.set("comparer", form.compareIds.join(","));
  return out;
}

/** Formulaire (unités UI) → paramètres du moteur (ratios). */
export function toCompoundParams(form: InvestmentForm): CompoundParams {
  return {
    initialCapital: form.initialCapital,
    contribution: form.contribution,
    contributionFrequency: form.contributionFrequency,
    timing: form.timing,
    years: form.years,
    annualRate: form.ratePct / 100,
    contributionGrowth: form.contributionGrowthPct / 100,
    compounding: form.compounding,
    rateConvention: form.rateConvention,
    inflationRate: form.adjustInflation ? form.inflationPct / 100 : 0,
  };
}

/** Lien vers le simulateur pré-rempli (utilisé par la carte « Votre horizon », phase 4). */
export function investmentSimulatorHref(partial: Partial<InvestmentForm>): string {
  const form = { ...DEFAULT_INVESTMENT_FORM, ...partial };
  if (partial.ratePct !== undefined && partial.referenceId === undefined) form.referenceId = matchReference(partial.ratePct);
  const qs = serializeInvestmentParams(form).toString();
  return qs ? `/simulateur-investissement?${qs}` : "/simulateur-investissement";
}
