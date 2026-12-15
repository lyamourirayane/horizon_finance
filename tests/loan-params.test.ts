import { describe, expect, it } from "vitest";
import {
  DEFAULT_LOAN_FORM, feesAmount, formFromPreset, loanFormSchema, toEarlyRepayment, toLoanParams,
} from "@/lib/simulators/loan-params";

describe("loan-params", () => {
  it("le formulaire par défaut est valide", () => {
    expect(loanFormSchema.safeParse(DEFAULT_LOAN_FORM).success).toBe(true);
  });

  it("le type ne change que les valeurs par défaut", () => {
    const conso = formFromPreset("consommation");
    expect(conso.amount).toBe(100_000);
    expect(conso.months).toBe(60);
    expect(loanFormSchema.safeParse(conso).success).toBe(true);
  });

  it("rejette montant négatif, durée nulle, taux hors bornes", () => {
    expect(loanFormSchema.safeParse({ ...DEFAULT_LOAN_FORM, amount: -1 }).success).toBe(false);
    expect(loanFormSchema.safeParse({ ...DEFAULT_LOAN_FORM, months: 0 }).success).toBe(false);
    expect(loanFormSchema.safeParse({ ...DEFAULT_LOAN_FORM, ratePct: 51 }).success).toBe(false);
    expect(loanFormSchema.safeParse({ ...DEFAULT_LOAN_FORM, fees: -10, feesUnit: "mad" }).success).toBe(false);
  });

  it("différé plus long que la durée : refusé", () => {
    const r = loanFormSchema.safeParse({ ...DEFAULT_LOAN_FORM, months: 12, deferralEnabled: true, deferralMonths: 12 });
    expect(r.success).toBe(false);
  });

  it("frais en % ou en MAD", () => {
    expect(feesAmount({ amount: 1_000_000, fees: 0.5, feesUnit: "pct" })).toBe(5000);
    expect(feesAmount({ amount: 1_000_000, fees: 3000, feesUnit: "mad" })).toBe(3000);
  });

  it("conversion vers le moteur", () => {
    const p = toLoanParams({ ...DEFAULT_LOAN_FORM, vatEnabled: false });
    expect(p.annualRate).toBeCloseTo(0.045, 12);
    expect(p.vatRate).toBe(0);
    expect(p.fees).toBe(5000);
    expect(p.deferralMonths).toBe(0);
    expect(toLoanParams({ ...DEFAULT_LOAN_FORM, deferralEnabled: true, deferralMonths: 6 }).deferralMonths).toBe(6);
  });

  it("remboursement anticipé borné à la phase d'amortissement", () => {
    expect(toEarlyRepayment(DEFAULT_LOAN_FORM)).toBeUndefined();
    const e = toEarlyRepayment({ ...DEFAULT_LOAN_FORM, earlyEnabled: true, earlyAfterMonth: 999 });
    expect(e?.afterMonth).toBe(239);
    const d = toEarlyRepayment({ ...DEFAULT_LOAN_FORM, earlyEnabled: true, earlyAfterMonth: 1, deferralEnabled: true, deferralMonths: 12 });
    expect(d?.afterMonth).toBe(13);
  });
});
