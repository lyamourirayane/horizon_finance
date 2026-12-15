"use client";

import * as React from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { CumulativePoint } from "@/lib/finance/budget";
import { formatCompactMAD, formatDayMonth, formatMAD } from "@/lib/format";
import { AXIS_PROPS, ChartCard, ChartLegend, ChartTooltip, GRID_PROPS, useHiddenSeries, type LegendItem } from "./chart-kit";
import { t } from "@/lib/i18n";

const LEGEND: LegendItem[] = [
  { key: "actual", label: "Dépenses cumulées", color: "var(--brand)" },
  { key: "ideal", label: "Budget linéaire", color: "var(--chart-neutral)", dashed: true },
  { key: "excess", label: "Dépassement", color: "var(--negative)" },
];

export function CumulativeChart({ data, budget }: { data: CumulativePoint[]; budget: number }) {
  const { hidden, toggle } = useHiddenSeries();
  return (
    <ChartCard
      title={t("Cumul des dépenses du mois")}
      description={budget > 0 ? t("Comparé à un rythme régulier jusqu'à {amount}.", { amount: formatMAD(budget, { decimals: 0 }) }) : t("Définissez un budget pour afficher la droite idéale.")}
    >
      <ChartLegend items={budget > 0 ? LEGEND : LEGEND.slice(0, 1)} hidden={hidden} onToggle={toggle} />
      <div className="mt-2 h-60">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="day" {...AXIS_PROPS} interval="preserveStartEnd" minTickGap={16} />
            <YAxis {...AXIS_PROPS} width={52} tickFormatter={(v: number) => formatCompactMAD(v, { currency: false })} />
            <Tooltip
              cursor={{ stroke: "var(--border)" }}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as CumulativePoint | undefined) : undefined;
                if (!p) return null;
                const rows = [];
                if (p.actual !== null && !hidden.has("actual")) rows.push({ label: "Réel", value: formatMAD(p.actual), color: "var(--brand)" });
                if (budget > 0 && !hidden.has("ideal")) rows.push({ label: "Budget linéaire", value: formatMAD(p.ideal), color: "var(--chart-neutral)", dashed: true });
                const gap = p.actual !== null && budget > 0 ? p.actual - p.ideal : null;
                return (
                  <ChartTooltip
                    title={formatDayMonth(p.date)}
                    rows={rows}
                    footer={gap === null ? undefined : gap > 0 ? t("{amount} au-dessus du rythme", { amount: formatMAD(gap) }) : t("{amount} sous le rythme", { amount: formatMAD(-gap) })}
                  />
                );
              }}
            />
            {budget > 0 && !hidden.has("excess") ? (
              <Area dataKey="excess" stroke="none" fill="var(--negative)" fillOpacity={0.14} isAnimationActive={false} activeDot={false} />
            ) : null}
            {budget > 0 && !hidden.has("ideal") ? (
              <Line dataKey="ideal" stroke="var(--chart-neutral)" strokeWidth={1.5} strokeDasharray="4 4" dot={false} activeDot={false} isAnimationActive={false} />
            ) : null}
            {!hidden.has("actual") ? (
              <Line dataKey="actual" stroke="var(--brand)" strokeWidth={2} dot={false} activeDot={{ r: 3.5 }} connectNulls={false} />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
