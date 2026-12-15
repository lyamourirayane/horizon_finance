import { AlertTriangle, ArrowDownRight, ArrowUpRight, CircleCheck, Receipt } from "lucide-react";
import type { Insight } from "@/lib/finance/budget";
import { formatDate, formatMAD, formatPercent } from "@/lib/format";
import type { Category, Transaction } from "@/lib/schemas/budget";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";
import { categoryName } from "@/config/presets";

const TONE = {
  neutral: "text-muted-foreground",
  positive: "text-positive",
  warning: "text-warning",
  negative: "text-negative",
} as const;

function describe(i: Insight, cats: Map<string, Category>, txs: Map<string, Transaction>) {
  const cat = i.categoryId ? cats.get(i.categoryId) : undefined;
  const name = cat ? categoryName(cat) : t("Catégorie");
  switch (i.kind) {
    case "category-over":
      return {
        icon: AlertTriangle,
        title: t("{name} : budget dépassé", { name }),
        detail: t("{ratio} au-delà de {budget}.", { ratio: formatPercent(i.ratio ?? 0, { decimals: 0, signed: true }), budget: formatMAD(cat?.monthlyBudget ?? 0, { decimals: 0 }) }),
      };
    case "budget-pace":
      return {
        icon: i.tone === "positive" ? CircleCheck : AlertTriangle,
        title: t("Vous êtes à {ratio} du budget à J-{days}", { ratio: formatPercent(i.ratio ?? 0, { decimals: 0 }), days: i.daysRemaining ?? 0 }),
        detail:
          i.tone === "negative"
            ? t("Budget déjà dépassé ce mois-ci.")
            : t(i.tone === "positive" ? "Projection fin de mois : {value}, dans le budget." : "Projection fin de mois : {value}, au-delà du budget.", { value: formatMAD(i.value ?? 0, { decimals: 0 }) }),
      };
    case "budget-result":
      return {
        icon: i.tone === "positive" ? CircleCheck : AlertTriangle,
        title: i.tone === "positive" ? t("Budget respecté") : t("Budget dépassé de {ratio}", { ratio: formatPercent((i.ratio ?? 1) - 1, { decimals: 0 }) }),
        detail: t("{value} dépensés, soit {ratio} du budget.", { value: formatMAD(i.value ?? 0, { decimals: 0 }), ratio: formatPercent(i.ratio ?? 0, { decimals: 0 }) }),
      };
    case "category-change":
      return {
        icon: (i.ratio ?? 0) > 0 ? ArrowUpRight : ArrowDownRight,
        title: t("{name} : {ratio} vs mois dernier", { name, ratio: formatPercent(i.ratio ?? 0, { decimals: 0, signed: true }) }),
        detail: t("À période comparable (même nombre de jours)."),
      };
    case "biggest-expense": {
      const tx = i.transactionId ? txs.get(i.transactionId) : undefined;
      return {
        icon: Receipt,
        title: t("Plus grosse dépense : {value}", { value: formatMAD(i.value ?? 0, { decimals: 0 }) }),
        detail: [name, tx?.note, tx && formatDate(tx.date)].filter(Boolean).join(" · "),
      };
    }
  }
}

export function Insights({ insights, categories, transactions }: { insights: Insight[]; categories: Map<string, Category>; transactions: Transaction[] }) {
  if (insights.length === 0) return null;
  const txMap = new Map(transactions.map((tx) => [tx.id, tx]));
  return (
    <section aria-label={t("Points clés du mois")} className="grid gap-4 md:grid-cols-3">
      {insights.map((i) => {
        const d = describe(i, categories, txMap);
        return (
          <div key={i.id} className="flex min-w-0 gap-4 rounded-xl border bg-card p-4">
            <d.icon className={cn("mt-1 size-4 shrink-0", TONE[i.tone])} aria-hidden="true" />
            <div className="min-w-0 space-y-1">
              <p className="text-base font-medium tabular">{d.title}</p>
              <p className="truncate text-sm text-muted-foreground tabular">{d.detail}</p>
            </div>
          </div>
        );
      })}
    </section>
  );
}
