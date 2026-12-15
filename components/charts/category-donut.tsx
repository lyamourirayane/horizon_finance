"use client";

import * as React from "react";
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from "recharts";
import { BudgetProgress } from "@/components/ui/progress";
import { CategoryIcon } from "@/components/budget/category-icon";
import type { CategoryTotal } from "@/lib/finance/budget";
import { formatCompactMAD, formatMAD, formatPercent } from "@/lib/format";
import type { Category } from "@/lib/schemas/budget";
import { cn } from "@/lib/utils";
import { ChartCard, ChartTooltip, EmptyChart, useHiddenSeries } from "./chart-kit";
import { t } from "@/lib/i18n";
import { categoryName } from "@/config/presets";

/**
 * Donut sans libellés sur les secteurs (illisibles en thème sombre et sur petits secteurs) :
 * le total est au centre en texte HTML, le détail dans la liste à côté, qui sert aussi de légende cliquable.
 */
export function CategoryDonut({ totals, categories }: { totals: CategoryTotal[]; categories: Map<string, Category> }) {
  const { hidden, toggle } = useHiddenSeries();
  const shown = totals.filter((tx) => !hidden.has(tx.categoryId));
  const shownTotal = shown.reduce((a, tx) => a + tx.total, 0);
  const grand = totals.reduce((a, tx) => a + tx.total, 0);

  return (
    <ChartCard title={t("Répartition par catégorie")} description={t("Dépenses réalisées et prévues du mois.")}>
      {totals.length === 0 ? (
        <EmptyChart>{t("Aucune dépense ce mois-ci.")}</EmptyChart>
      ) : (
        <div className="grid gap-6 md:grid-cols-[200px_minmax(0,1fr)] md:items-center">
          <div className="relative mx-auto size-48">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={shown}
                  dataKey="total"
                  nameKey="categoryId"
                  innerRadius="66%"
                  outerRadius="100%"
                  paddingAngle={shown.length > 1 ? 1.5 : 0}
                  stroke="var(--card)"
                  strokeWidth={1}
                  isAnimationActive={false}
                >
                  {shown.map((tx) => (
                    <Cell key={tx.categoryId} fill={categories.get(tx.categoryId)?.color ?? "var(--chart-neutral)"} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    const p = active ? (payload?.[0]?.payload as CategoryTotal | undefined) : undefined;
                    if (!p) return null;
                    const cat = categories.get(p.categoryId);
                    return (
                      <ChartTooltip
                        title={cat ? categoryName(cat) : t("Catégorie supprimée")}
                        rows={[
                          { label: "Montant", value: formatMAD(p.total), color: cat?.color },
                          { label: "Part", value: formatPercent(p.share, { decimals: 1 }) },
                        ]}
                      />
                    );
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="text-xs text-muted-foreground">{hidden.size ? t("Sélection") : t("Total")}</span>
              <span className="text-base font-semibold tabular">{formatCompactMAD(shownTotal)}</span>
            </div>
          </div>

          <ul className="space-y-1" aria-label={t("Détail par catégorie (cliquer pour masquer / afficher)")}>
            {totals.map((tx) => {
              const cat = categories.get(tx.categoryId);
              const off = hidden.has(tx.categoryId);
              const budget = cat?.monthlyBudget;
              return (
                <li key={tx.categoryId}>
                  <button
                    type="button"
                    aria-pressed={!off}
                    onClick={() => toggle(tx.categoryId)}
                    className={cn("w-full rounded-md px-2 py-2 text-left transition-colors hover:bg-accent", off && "opacity-50")}
                  >
                    <span className="flex items-center gap-2 text-base">
                      <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: cat?.color ?? "var(--chart-neutral)" }} aria-hidden="true" />
                      <CategoryIcon icon={cat?.icon ?? "ellipsis"} className="size-3.5 text-muted-foreground" />
                      <span className={cn("min-w-0 flex-1 truncate", off && "line-through")}>{cat ? categoryName(cat) : t("Catégorie supprimée")}</span>
                      <span className="hidden w-12 text-right text-sm text-muted-foreground tabular sm:inline">{formatPercent(grand > 0 ? tx.total / grand : 0, { decimals: 0 })}</span>
                      <span className="w-24 shrink-0 text-right font-medium tabular sm:w-28">{formatMAD(tx.total, { decimals: 0 })}</span>
                    </span>
                    {budget ? (
                      <span className="mt-1 flex items-center gap-2 pl-[1.625rem]">
                        <BudgetProgress ratio={tx.total / budget} label={t("{name} : {ratio} du budget", { name: cat ? categoryName(cat) : "", ratio: formatPercent(tx.total / budget, { decimals: 0 }) })} className="flex-1" />
                        <span className={cn("w-24 shrink-0 text-right text-xs tabular sm:w-28", tx.total > budget ? "text-negative" : "text-muted-foreground")}>
                          / {formatMAD(budget, { decimals: 0 })}
                        </span>
                      </span>
                    ) : null}
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </ChartCard>
  );
}
