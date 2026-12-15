"use client";

import * as React from "react";
import { Area, CartesianGrid, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { GrowthPoint } from "@/lib/finance/compound";
import { formatCompactMAD, formatMAD, formatPercent } from "@/lib/format";
import { AXIS_PROPS, ChartCard, ChartLegend, ChartTooltip, GRID_PROPS, useHiddenSeries, type LegendItem, type TooltipRow } from "./chart-kit";
import { t, tn } from "@/lib/i18n";

export function GrowthChart({ data, showReal }: { data: GrowthPoint[]; showReal: boolean }) {
  const { hidden, toggle } = useHiddenSeries();
  const legend: LegendItem[] = [
    { key: "contributed", label: "Versements cumulés", color: "var(--chart-neutral)" },
    { key: "interest", label: "Intérêts cumulés", color: "var(--brand)" },
    ...(showReal ? [{ key: "real", label: "Capital réel (pouvoir d'achat)", color: "var(--chart-2)", dashed: true }] : []),
  ];
  return (
    <ChartCard title={t("Évolution du capital")} description={t("Capital nominal = versements + intérêts. En pointillés : sa valeur en MAD d'aujourd'hui.")}>
      <ChartLegend items={legend} hidden={hidden} onToggle={toggle} />
      <div className="mt-2 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="year" {...AXIS_PROPS} interval="preserveStartEnd" minTickGap={20} tickFormatter={(y: number) => tn(y, "{n} an", "{n} ans")} />
            <YAxis {...AXIS_PROPS} width={56} tickFormatter={(v: number) => formatCompactMAD(v, { currency: false })} />
            <Tooltip
              cursor={{ stroke: "var(--border)" }}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as GrowthPoint | undefined) : undefined;
                if (!p) return null;
                const rows: TooltipRow[] = [
                  { label: "Versements", value: formatMAD(p.contributed, { decimals: 0 }), color: "var(--chart-neutral)" },
                  { label: "Intérêts", value: formatMAD(p.interest, { decimals: 0 }), color: "var(--brand)" },
                  { label: "Capital total", value: formatMAD(p.nominal, { decimals: 0 }) },
                ];
                if (showReal) rows.push({ label: "Pouvoir d'achat", value: formatMAD(p.real, { decimals: 0 }), color: "var(--chart-2)", dashed: true });
                return (
                  <ChartTooltip
                    title={p.year === 0 ? t("Aujourd'hui") : tn(p.year, "Après {n} an", "Après {n} ans")}
                    rows={rows}
                    footer={p.nominal > 0 && p.interest > 0 ? t("Intérêts : {pct} du capital", { pct: formatPercent(p.interest / p.nominal, { decimals: 0 }) }) : undefined}
                  />
                );
              }}
            />
            {!hidden.has("contributed") ? (
              <Area type="monotone" dataKey="contributed" stackId="capital" stroke="var(--chart-neutral)" fill="var(--chart-neutral)" fillOpacity={0.35} strokeWidth={1.5} isAnimationActive={false} />
            ) : null}
            {!hidden.has("interest") ? (
              <Area type="monotone" dataKey="interest" stackId="capital" stroke="var(--brand)" fill="var(--brand)" fillOpacity={0.22} strokeWidth={1.5} isAnimationActive={false} />
            ) : null}
            {showReal && !hidden.has("real") ? (
              <Line type="monotone" dataKey="real" stroke="var(--chart-2)" strokeWidth={2} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
