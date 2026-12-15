import { describe, expect, it } from "vitest";
import { horizonProjection } from "@/lib/finance/horizon";
import { simulateCompound } from "@/lib/finance/compound";
import { parseInvestmentParams, toCompoundParams } from "@/lib/simulators/investment-params";

describe("horizonProjection", () => {
  it("aucun investissement : pas de projection", () => {
    expect(horizonProjection(0)).toBeNull();
  });

  it("projette et produit un lien qui reproduit le même résultat dans le simulateur", () => {
    const p = horizonProjection(2149.6)!;
    expect(p.monthly).toBe(2150);
    expect(p.href).toBe("/simulateur-investissement?versement=2150");
    expect(p.nominal).toBeGreaterThan(2150 * 240);
    expect(p.real).toBeLessThan(p.nominal);
    const form = parseInvestmentParams(new URL(p.href, "https://x").searchParams);
    expect(simulateCompound(toCompoundParams(form)).finalNominal).toBeCloseTo(p.nominal, 6);
  });
});
