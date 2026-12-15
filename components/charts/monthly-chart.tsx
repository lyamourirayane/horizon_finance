"use client";

import * as React from "react";
import { Bar, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { MonthlyPoint } from "@/lib/finance/budget";
import { capitalize, formatCompactMAD, formatMAD, formatMonthShort, formatMonthYear, formatPercent } from "@/lib/format";
import { AXIS_PROPS, ChartCard, ChartLegend, ChartTooltip, GRID_PROPS, useHiddenSeries, type LegendItem, type TooltipRow } from "./chart-kit";
import { t } from "@/lib/i18n";

const LEGEND: LegendItem[] = [
  { key: "expense", label: "Dépenses", color: "var(--chart-neutral)" },
  { key: "investment", label: "Investissements", color: "var(--brand)" },
  { key: "savingsRate", label: "Taux d'épargne", color: "var(--chart-2)" },
];

export function MonthlyChart({ data, selectedMonth }: { data: MonthlyPoint[]; selectedMonth: string }) {
  const { hidden, toggle } = useHiddenSeries();
  const rows = React.useMemo(() => data.map((d) => ({ ...d, label: capitalize(formatMonthShort(`${d.month}-01`)) })), [data]);
  const rates = data.map((d) => d.savingsRate).filter((r): r is number => r !== null);
  const minRate = Math.min(0, ...rates);
  return (
    <ChartCard title={t("Évolution sur 12 mois")} description={t("Consommation vs investissement, et taux d'épargne (axe de droite).")}>
      <ChartLegend items={LEGEND} hidden={hidden} onToggle={toggle} />
      <div className="mt-2 h-60">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={rows} margin={{ top: 8, right: 0, bottom: 0, left: 0 }} barGap={2}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="label" {...AXIS_PROPS} interval="preserveStartEnd" minTickGap={8} />
            <YAxis yAxisId="mad" {...AXIS_PROPS} width={52} tickFormatter={(v: number) => formatCompactMAD(v, { currency: false })} />
            <YAxis
              yAxisId="pct"
              orientation="right"
              {...AXIS_PROPS}
              width={44}
              domain={[Math.floor(minRate * 10) / 10, 1]}
              tickFormatter={(v: number) => formatPercent(v, { decimals: 0 })}
              hide={hidden.has("savingsRate")}
            />
            <Tooltip
              cursor={{ fill: "var(--muted)", opacity: 0.6 }}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as MonthlyPoint | undefined) : undefined;
                if (!p) return null;
                const r: TooltipRow[] = [];
                if (!hidden.has("expense")) r.push({ label: "Dépenses", value: formatMAD(p.expense), color: "var(--chart-neutral)" });
                if (!hidden.has("investment")) r.push({ label: "Investissements", value: formatMAD(p.investment), color: "var(--brand)" });
                r.push({ label: "Revenus", value: formatMAD(p.income) });
                if (!hidden.has("savingsRate")) r.push({ label: "Taux d'épargne", value: p.savingsRate === null ? "—" : formatPercent(p.savingsRate, { decimals: 1 }), color: "var(--chart-2)" });
                return <ChartTooltip title={formatMonthYear(`${p.month}-01`)} rows={r} />;
              }}
            />
            {!hidden.has("expense") ? (
              <Bar yAxisId="mad" dataKey="expense" fill="var(--chart-neutral)" radius={[3, 3, 0, 0]} maxBarSize={18} fillOpacity={0.9} />
            ) : null}
            {!hidden.has("investment") ? (
              <Bar yAxisId="mad" dataKey="investment" fill="var(--brand)" radius={[3, 3, 0, 0]} maxBarSize={18} />
            ) : null}
            {!hidden.has("savingsRate") ? (
              <Line yAxisId="pct" dataKey="savingsRate" stroke="var(--chart-2)" strokeWidth={2} dot={{ r: 2.5, strokeWidth: 0, fill: "var(--chart-2)" }} connectNulls={false} />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
      <p className="sr-only">{t("Mois sélectionné : {month}", { month: formatMonthYear(`${selectedMonth}-01`) })}</p>
    </ChartCard>
  );
}
