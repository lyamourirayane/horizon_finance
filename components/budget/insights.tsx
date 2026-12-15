import { AlertTriangle, ArrowDownRight, ArrowUpRight, CircleCheck, Receipt } from "lucide-react";
import type { Insight } from "@/lib/finance/budget";
import { formatDate, formatMAD, formatPercent } from "@/lib/format";
import type { Category, Transaction } from "@/lib/schemas/budget";
import { cn } from "@/lib/utils";

const TONE = {
  neutral: "text-muted-foreground",
  positive: "text-positive",
  warning: "text-warning",
  negative: "text-negative",
} as const;

function describe(i: Insight, cats: Map<string, Category>, txs: Map<string, Transaction>) {
  const cat = i.categoryId ? cats.get(i.categoryId) : undefined;
  const name = cat?.name ?? "Catégorie";
  switch (i.kind) {
    case "category-over":
      return {
        icon: AlertTriangle,
        title: `${name} : budget dépassé`,
        detail: `${formatPercent(i.ratio ?? 0, { decimals: 0, signed: true })} au-delà de ${formatMAD(cat?.monthlyBudget ?? 0, { decimals: 0 })}.`,
      };
    case "budget-pace":
      return {
        icon: i.tone === "positive" ? CircleCheck : AlertTriangle,
        title: `Vous êtes à ${formatPercent(i.ratio ?? 0, { decimals: 0 })} du budget à J-${i.daysRemaining}`,
        detail:
          i.tone === "negative"
            ? "Budget déjà dépassé ce mois-ci."
            : `Projection fin de mois : ${formatMAD(i.value ?? 0, { decimals: 0 })}${i.tone === "positive" ? ", dans le budget." : ", au-delà du budget."}`,
      };
    case "budget-result":
      return {
        icon: i.tone === "positive" ? CircleCheck : AlertTriangle,
        title: i.tone === "positive" ? "Budget respecté" : `Budget dépassé de ${formatPercent((i.ratio ?? 1) - 1, { decimals: 0 })}`,
        detail: `${formatMAD(i.value ?? 0, { decimals: 0 })} dépensés, soit ${formatPercent(i.ratio ?? 0, { decimals: 0 })} du budget.`,
      };
    case "category-change":
      return {
        icon: (i.ratio ?? 0) > 0 ? ArrowUpRight : ArrowDownRight,
        title: `${name} : ${formatPercent(i.ratio ?? 0, { decimals: 0, signed: true })} vs mois dernier`,
        detail: "À période comparable (même nombre de jours).",
      };
    case "biggest-expense": {
      const t = i.transactionId ? txs.get(i.transactionId) : undefined;
      return {
        icon: Receipt,
        title: `Plus grosse dépense : ${formatMAD(i.value ?? 0, { decimals: 0 })}`,
        detail: [name, t?.note, t && formatDate(t.date)].filter(Boolean).join(" · "),
      };
    }
  }
}

export function Insights({ insights, categories, transactions }: { insights: Insight[]; categories: Map<string, Category>; transactions: Transaction[] }) {
  if (insights.length === 0) return null;
  const txMap = new Map(transactions.map((t) => [t.id, t]));
  return (
    <section aria-label="Points clés du mois" className="grid gap-4 md:grid-cols-3">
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
