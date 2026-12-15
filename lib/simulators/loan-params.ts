/**
 * Formulaire du simulateur de crédit (unités d'interface : %, MAD, mois/années) ⇄ moteur (ratios).
 * Validation Zod : montants ≥ 0, durée > 0, taux dans les bornes, cohérence différé / durée.
 */
import { z } from "zod";
import { DEFAULT_LOAN_VAT_PCT, LOAN_PRESETS, type LoanType } from "@/config/presets";
import type { DeferralType, EarlyRepayment, EarlyRepaymentMode, InsuranceBase, LoanParams } from "@/lib/finance/loan";

export type DurationUnit = "months" | "years";
export type FeesUnit = "mad" | "pct";

export interface LoanForm {
  loanType: LoanType;
  amount: number;
  downPayment: number;
  /** Durée totale en mois (source de vérité) ; l'unité ne change que l'affichage. */
  months: number;
  durationUnit: DurationUnit;
  ratePct: number;
  fees: number;
  feesUnit: FeesUnit;
  insurancePct: number;
  insuranceBase: InsuranceBase;
  vatEnabled: boolean;
  vatPct: number;
  deferralEnabled: boolean;
  deferralMonths: number;
  deferralType: DeferralType;
  /** Revenu mensuel net (0 = non renseigné). */
  income: number;
  earlyEnabled: boolean;
  earlyAmount: number;
  earlyAfterMonth: number;
  earlyMode: EarlyRepaymentMode;
}

export const LOAN_LIMITS = {
  amount: { min: 1000, max: 100_000_000 },
  downPayment: { min: 0, max: 100_000_000 },
  months: { min: 1, max: 360 },
  rate: { min: 0, max: 50 },
  feesMad: { min: 0, max: 10_000_000 },
  feesPct: { min: 0, max: 10 },
  insurance: { min: 0, max: 5 },
  vat: { min: 0, max: 30 },
  deferral: { min: 1, max: 60 },
  income: { min: 0, max: 100_000_000 },
} as const;

export function formFromPreset(type: LoanType, keep?: Partial<LoanForm>): LoanForm {
  const p = LOAN_PRESETS[type];
  return {
    loanType: type,
    amount: p.amount,
    downPayment: 0,
    months: p.years * 12,
    durationUnit: "years",
    ratePct: p.ratePct,
    fees: p.feesPct,
    feesUnit: "pct",
    insurancePct: p.insurancePct,
    insuranceBase: p.insuranceBase,
    vatEnabled: true,
    vatPct: DEFAULT_LOAN_VAT_PCT,
    deferralEnabled: false,
    deferralMonths: 6,
    deferralType: "partial",
    income: 0,
    earlyEnabled: false,
    earlyAmount: Math.round(p.amount / 5),
    earlyAfterMonth: Math.min(60, Math.floor((p.years * 12) / 2)),
    earlyMode: "reduce-duration",
    ...keep,
  };
}

export const DEFAULT_LOAN_FORM = formFromPreset("immobilier");

const between = (min: number, max: number, message: string) =>
  z.number({ error: "Nombre attendu" }).refine((n) => Number.isFinite(n) && n >= min && n <= max, { message });

export const loanFormSchema = z
  .object({
    loanType: z.enum(["immobilier", "consommation", "auto"]),
    amount: between(LOAN_LIMITS.amount.min, LOAN_LIMITS.amount.max, "Montant entre 1 000 et 100 000 000 MAD"),
    downPayment: between(0, LOAN_LIMITS.downPayment.max, "L'apport ne peut pas être négatif"),
    months: z.number().int("Durée en mois entiers").min(1, "La durée doit être supérieure à 0").max(LOAN_LIMITS.months.max, "30 ans maximum"),
    durationUnit: z.enum(["months", "years"]),
    ratePct: between(LOAN_LIMITS.rate.min, LOAN_LIMITS.rate.max, "Taux entre 0 et 50 %"),
    fees: z.number().min(0, "Les frais ne peuvent pas être négatifs"),
    feesUnit: z.enum(["mad", "pct"]),
    insurancePct: between(0, LOAN_LIMITS.insurance.max, "Assurance entre 0 et 5 %"),
    insuranceBase: z.enum(["initial", "remaining"]),
    vatEnabled: z.boolean(),
    vatPct: between(0, LOAN_LIMITS.vat.max, "TVA entre 0 et 30 %"),
    deferralEnabled: z.boolean(),
    deferralMonths: z.number().int().min(0),
    deferralType: z.enum(["partial", "total"]),
    income: z.number().min(0, "Le revenu ne peut pas être négatif"),
    earlyEnabled: z.boolean(),
    earlyAmount: z.number().min(0),
    earlyAfterMonth: z.number().int().min(0),
    earlyMode: z.enum(["reduce-duration", "reduce-payment"]),
  })
  .superRefine((f, ctx) => {
    if (f.feesUnit === "pct" && f.fees > LOAN_LIMITS.feesPct.max) ctx.addIssue({ code: "custom", path: ["fees"], message: "10 % maximum" });
    if (feesAmount(f) >= f.amount) ctx.addIssue({ code: "custom", path: ["fees"], message: "Les frais doivent être inférieurs au montant emprunté" });
    if (f.deferralEnabled && f.deferralMonths >= f.months) ctx.addIssue({ code: "custom", path: ["deferralMonths"], message: "Le différé doit être plus court que la durée" });
  });

export function feesAmount(form: Pick<LoanForm, "fees" | "feesUnit" | "amount">): number {
  return form.feesUnit === "pct" ? (form.amount * form.fees) / 100 : form.fees;
}

export function deferralOf(form: LoanForm): number {
  return form.deferralEnabled ? Math.min(form.deferralMonths, form.months - 1) : 0;
}

/** Formulaire → paramètres du moteur. Suppose un formulaire valide (le composant ne propage que des valeurs valides). */
export function toLoanParams(form: LoanForm): LoanParams {
  return {
    principal: form.amount,
    months: form.months,
    annualRate: form.ratePct / 100,
    fees: feesAmount(form),
    insuranceRate: form.insurancePct / 100,
    insuranceBase: form.insuranceBase,
    vatRate: form.vatEnabled ? form.vatPct / 100 : 0,
    deferralMonths: deferralOf(form),
    deferralType: form.deferralType,
  };
}

/** Remboursement anticipé borné à la phase d'amortissement (après le différé, avant la dernière échéance). */
export function toEarlyRepayment(form: LoanForm): EarlyRepayment | undefined {
  if (!form.earlyEnabled || form.earlyAmount <= 0) return undefined;
  const first = deferralOf(form) + 1;
  const afterMonth = Math.min(Math.max(form.earlyAfterMonth, first), form.months - 1);
  if (afterMonth < first) return undefined;
  return { afterMonth, amount: form.earlyAmount, mode: form.earlyMode };
}
