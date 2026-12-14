import { Kpi, type KpiTone } from "@/components/ui/kpi";
import { BudgetProgress } from "@/components/ui/progress";
import type { MonthSummary } from "@/lib/finance/budget";
import { formatMAD, formatPercent } from "@/lib/format";

const mad = (n: number) => formatMAD(n, { decimals: 0 });

export function KpiRow({ summary, savingsGoalPct }: { summary: MonthSummary; savingsGoalPct?: number }) {
  const { timing, budget } = summary;
  const isCurrent = timing.status === "current";
  const isPast = timing.status === "past";
  const isFuture = timing.status === "future";

  // Reste à dépenser
  let remainingHint: string;
  let remainingTone: KpiTone = "neutral";
  if (budget <= 0) remainingHint = "Aucun budget défini";
  else if (summary.remaining < 0) {
    remainingHint = `Budget dépassé de ${mad(-summary.remaining)}`;
    remainingTone = "negative";
  } else if (isPast) remainingHint = "Mois terminé";
  else remainingHint = `soit ${mad(summary.remainingPerDay ?? 0)}/jour jusqu'à la fin du mois`;

  // Projection
  const projRatio = budget > 0 ? summary.projection / budget - 1 : null;
  const projTone: KpiTone = projRatio === null ? "neutral" : projRatio > 0 ? "negative" : "positive";
  const projHint =
    projRatio === null
      ? isPast ? "Total du mois" : "Au rythme actuel"
      : projRatio > 0
        ? `${formatPercent(projRatio, { decimals: 0, signed: true })} au-delà du budget`
        : `${formatPercent(-projRatio, { decimals: 0 })} sous le budget`;

  // Épargne
  const goal = savingsGoalPct !== undefined ? savingsGoalPct / 100 : null;
  const rate = summary.savingsRate;
  const rateTone: KpiTone = rate === null || goal === null ? "neutral" : rate >= goal ? "positive" : rate < 0 ? "negative" : "warning";
  const rateHint = [
    goal !== null ? `Objectif ${formatPercent(goal, { decimals: 0 })}` : null,
    isCurrent ? "projeté" : null,
    summary.incomeIsEstimated ? "revenu estimé" : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const usage = summary.budgetUsage;

  return (
    <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
      <Kpi
        label={isFuture ? "Dépenses prévues" : "Dépensé ce mois"}
        value={mad(isFuture ? summary.planned : summary.spent)}
        hint={
          budget > 0
            ? `${formatPercent(usage ?? 0, { decimals: 0 })} de ${mad(budget)}${summary.planned > 0 && !isFuture ? ` · +${mad(summary.planned)} prévus` : ""}`
            : undefined
        }
        hintTone={usage !== null && usage > 1 ? "negative" : usage !== null && usage > 0.8 ? "warning" : "neutral"}
      >
        {budget > 0 ? <BudgetProgress ratio={usage ?? 0} label="Budget consommé" className="mt-1" /> : null}
      </Kpi>
      <Kpi label="Reste à dépenser" value={mad(summary.remaining)} hint={remainingHint} hintTone={remainingTone} />
      <Kpi
        label="Moyenne / jour"
        value={summary.avgPerDay === null ? "—" : mad(summary.avgPerDay)}
        hint={summary.avgPerDay === null ? "Mois pas encore commencé" : `sur ${timing.daysElapsed} jour${timing.daysElapsed > 1 ? "s" : ""} écoulé${timing.daysElapsed > 1 ? "s" : ""}`}
      />
      <Kpi label={isPast ? "Total du mois" : "Projection fin de mois"} value={mad(summary.projection)} hint={projHint} hintTone={projTone} />
      <Kpi
        label="Investi ce mois"
        value={mad(summary.invested)}
        hint={summary.income > 0 ? `${formatPercent(summary.invested / summary.income, { decimals: 0 })} des revenus` : undefined}
      />
      <Kpi label="Taux d'épargne" value={rate === null ? "—" : formatPercent(rate, { decimals: 0 })} hint={rateHint || undefined} hintTone={rateTone} />
    </div>
  );
}
