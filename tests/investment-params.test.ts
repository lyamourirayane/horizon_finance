import { describe, expect, it } from "vitest";
import {
  DEFAULT_INVESTMENT_FORM, investmentSimulatorHref, parseInvestmentParams, serializeInvestmentParams, toCompoundParams,
} from "@/lib/simulators/investment-params";

const parse = (qs: string) => parseInvestmentParams(new URLSearchParams(qs));

describe("paramètres d'URL du simulateur", () => {
  it("URL vide → valeurs par défaut ; défauts → URL vide", () => {
    expect(parse("")).toEqual(DEFAULT_INVESTMENT_FORM);
    expect(serializeInvestmentParams(DEFAULT_INVESTMENT_FORM).toString()).toBe("");
  });

  it("aller-retour complet", () => {
    const form = {
      ...DEFAULT_INVESTMENT_FORM,
      initialCapital: 25_000,
      contribution: 1500.5,
      contributionFrequency: "annual" as const,
      timing: "start" as const,
      years: 30,
      ratePct: 6.25,
      referenceId: "custom",
      contributionGrowthPct: 3,
      compounding: "annual" as const,
      rateConvention: "proportional" as const,
      inflationPct: 3.5,
      compareIds: ["bdt", "masi"],
    };
    const qs = serializeInvestmentParams(form).toString();
    expect(qs).toContain("taux=6.25");
    expect(qs).toContain("freq=annuel");
    expect(parse(qs)).toEqual(form);
  });

  it("inflation désactivée", () => {
    const form = { ...DEFAULT_INVESTMENT_FORM, adjustInflation: false };
    expect(serializeInvestmentParams(form).toString()).toBe("inflation=non");
    expect(parse("inflation=non").adjustInflation).toBe(false);
  });

  it("valeurs invalides ou trafiquées → défaut, sans casser le reste", () => {
    const f = parse("duree=999&taux=abc&capital=-5&versement=2000&freq=hebdo&comparer=masi,inconnu,masi,bdt,opcvm,sp500");
    expect(f.years).toBe(20);
    expect(f.ratePct).toBe(7);
    expect(f.initialCapital).toBe(0);
    expect(f.contribution).toBe(2000);
    expect(f.contributionFrequency).toBe("monthly");
    expect(f.compareIds).toEqual(["masi", "bdt", "opcvm"]);
    expect(parse("duree=12.5").years).toBe(20); // années entières
  });

  it("référence seule → applique son taux ; taux incohérent → personnalisé", () => {
    expect(parse("ref=sp500")).toMatchObject({ ratePct: 10, referenceId: "sp500" });
    expect(parse("ref=sp500&taux=8")).toMatchObject({ ratePct: 8, referenceId: "custom" });
    expect(parse("taux=5")).toMatchObject({ referenceId: "opcvm" });
    expect(parse("taux=5,5")).toMatchObject({ ratePct: 5.5 });
  });

  it("conversion en ratios pour le moteur", () => {
    const p = toCompoundParams({ ...DEFAULT_INVESTMENT_FORM, ratePct: 7, inflationPct: 2, contributionGrowthPct: 3 });
    expect(p.annualRate).toBe(0.07);
    expect(p.inflationRate).toBe(0.02);
    expect(p.contributionGrowth).toBe(0.03);
    expect(toCompoundParams({ ...DEFAULT_INVESTMENT_FORM, adjustInflation: false }).inflationRate).toBe(0);
  });

  it("lien pré-rempli pour la carte « Votre horizon »", () => {
    expect(investmentSimulatorHref({ contribution: 2150, years: 20, ratePct: 7 })).toBe("/simulateur-investissement?versement=2150");
    expect(investmentSimulatorHref({})).toBe("/simulateur-investissement");
  });
});
