"use client";

import * as React from "react";
import { t, tn } from "@/lib/i18n";
import { CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ComparisonPoint } from "@/lib/finance/compound";
import { formatCompactMAD, formatMAD } from "@/lib/format";
import { AXIS_PROPS, ChartTooltip, GRID_PROPS } from "./chart-kit";

export interface ComparisonSeries {
  id: string;
  label: string;
  color: string;
  dash?: string;
  emphasis?: boolean;
}

export function ComparisonChart({ data, series }: { data: ComparisonPoint[]; series: ComparisonSeries[] }) {
  return (
    <div className="h-60">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <CartesianGrid {...GRID_PROPS} />
          <XAxis dataKey="year" {...AXIS_PROPS} interval="preserveStartEnd" minTickGap={20} tickFormatter={(y: number) => tn(y, "{n} an", "{n} ans")} />
          <YAxis {...AXIS_PROPS} width={56} tickFormatter={(v: number) => formatCompactMAD(v, { currency: false })} />
          <Tooltip
            cursor={{ stroke: "var(--border)" }}
            content={({ active, payload }) => {
              const p = active ? (payload?.[0]?.payload as ComparisonPoint | undefined) : undefined;
              if (!p) return null;
              const rows = [...series]
                .sort((a, b) => p[b.id] - p[a.id])
                .map((s) => ({ label: s.label, value: formatMAD(p[s.id], { decimals: 0 }), color: s.color, dashed: Boolean(s.dash) }));
              return <ChartTooltip title={p.year === 0 ? t("Aujourd'hui") : tn(p.year, "Après {n} an", "Après {n} ans")} rows={rows} />;
            }}
          />
          {series.map((s) => (
            <Line
              key={s.id}
              type="monotone"
              dataKey={s.id}
              name={s.label}
              stroke={s.color}
              strokeWidth={s.emphasis ? 2.5 : 1.75}
              strokeDasharray={s.dash}
              dot={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}
