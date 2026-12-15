import { Kpi, type KpiTone } from "@/components/ui/kpi";
import { BudgetProgress } from "@/components/ui/progress";
import type { MonthSummary } from "@/lib/finance/budget";
import { formatMAD, formatPercent } from "@/lib/format";
import { t, tn } from "@/lib/i18n";

const mad = (n: number) => formatMAD(n, { decimals: 0 });

export function KpiRow({ summary, savingsGoalPct }: { summary: MonthSummary; savingsGoalPct?: number }) {
  const { timing, budget } = summary;
  const isCurrent = timing.status === "current";
  const isPast = timing.status === "past";
  const isFuture = timing.status === "future";

  // Reste à dépenser
  let remainingHint: string;
  let remainingTone: KpiTone = "neutral";
  if (budget <= 0) remainingHint = t("Aucun budget défini");
  else if (summary.remaining < 0) {
    remainingHint = t("Budget dépassé de {amount}", { amount: mad(-summary.remaining) });
    remainingTone = "negative";
  } else if (isPast) remainingHint = t("Mois terminé");
  else remainingHint = t("soit {amount}/jour jusqu'à la fin du mois", { amount: mad(summary.remainingPerDay ?? 0) });

  // Projection
  const projRatio = budget > 0 ? summary.projection / budget - 1 : null;
  const projTone: KpiTone = projRatio === null ? "neutral" : projRatio > 0 ? "negative" : "positive";
  const projHint =
    projRatio === null
      ? isPast ? t("Total du mois") : t("Au rythme actuel")
      : projRatio > 0
        ? t("{ratio} au-delà du budget", { ratio: formatPercent(projRatio, { decimals: 0, signed: true }) })
        : t("{ratio} sous le budget", { ratio: formatPercent(-projRatio, { decimals: 0 }) });

  // Épargne
  const goal = savingsGoalPct !== undefined ? savingsGoalPct / 100 : null;
  const rate = summary.savingsRate;
  const rateTone: KpiTone = rate === null || goal === null ? "neutral" : rate >= goal ? "positive" : rate < 0 ? "negative" : "warning";
  const rateHint = [
    goal !== null ? t("Objectif {ratio}", { ratio: formatPercent(goal, { decimals: 0 }) }) : null,
    isCurrent ? t("projeté") : null,
    summary.incomeIsEstimated ? t("revenu estimé") : null,
  ]
    .filter(Boolean)
    .join(" · ");

  const usage = summary.budgetUsage;

  return (
    <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
      <Kpi
        label={isFuture ? t("Dépenses prévues") : t("Dépensé ce mois")}
        value={mad(isFuture ? summary.planned : summary.spent)}
        hint={
          budget > 0
            ? t("{ratio} de {budget}", { ratio: formatPercent(usage ?? 0, { decimals: 0 }), budget: mad(budget) }) + (summary.planned > 0 && !isFuture ? ` · ${t("+{amount} prévus", { amount: mad(summary.planned) })}` : "")
            : undefined
        }
        hintTone={usage !== null && usage > 1 ? "negative" : usage !== null && usage > 0.8 ? "warning" : "neutral"}
      >
        {budget > 0 ? <BudgetProgress ratio={usage ?? 0} label={t("Budget consommé")} className="mt-1" /> : null}
      </Kpi>
      <Kpi label={t("Reste à dépenser")} value={mad(summary.remaining)} hint={remainingHint} hintTone={remainingTone} />
      <Kpi
        label={t("Moyenne / jour")}
        value={summary.avgPerDay === null ? "—" : mad(summary.avgPerDay)}
        hint={summary.avgPerDay === null ? t("Mois pas encore commencé") : tn(timing.daysElapsed, "sur {n} jour écoulé", "sur {n} jours écoulés")}
      />
      <Kpi label={isPast ? t("Total du mois") : t("Projection fin de mois")} value={mad(summary.projection)} hint={projHint} hintTone={projTone} />
      <Kpi
        label={t("Investi ce mois")}
        value={mad(summary.invested)}
        hint={summary.income > 0 ? t("{ratio} des revenus", { ratio: formatPercent(summary.invested / summary.income, { decimals: 0 }) }) : undefined}
      />
      <Kpi label={t("Taux d'épargne")} value={rate === null ? "—" : formatPercent(rate, { decimals: 0 })} hint={rateHint || undefined} hintTone={rateTone} />
    </div>
  );
}
