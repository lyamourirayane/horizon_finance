/**
 * Carte « Votre horizon » du budget : projette l'investissement mensuel moyen récent
 * avec les hypothèses par défaut du simulateur (7 %/an, 20 ans, inflation 2 %).
 */
import { simulateCompound } from "@/lib/finance/compound";
import {
  DEFAULT_INVESTMENT_FORM, investmentSimulatorHref, toCompoundParams,
} from "@/lib/simulators/investment-params";

export const HORIZON_RATE_PCT = 7;
export const HORIZON_YEARS = 20;

export interface HorizonProjection {
  monthly: number;
  nominal: number;
  real: number;
  href: string;
}

export function horizonProjection(averageMonthly: number): HorizonProjection | null {
  const monthly = Math.round(averageMonthly);
  if (monthly <= 0) return null;
  const form = { ...DEFAULT_INVESTMENT_FORM, initialCapital: 0, contribution: monthly, years: HORIZON_YEARS, ratePct: HORIZON_RATE_PCT };
  const result = simulateCompound(toCompoundParams(form));
  return {
    monthly,
    nominal: result.finalNominal,
    real: result.finalReal,
    href: investmentSimulatorHref({ contribution: monthly, years: HORIZON_YEARS, ratePct: HORIZON_RATE_PCT }),
  };
}
