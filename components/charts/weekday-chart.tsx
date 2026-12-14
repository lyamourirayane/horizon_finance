"use client";

import * as React from "react";
import { Bar, BarChart, CartesianGrid, Cell, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { WeekdayPoint } from "@/lib/finance/budget";
import { formatCompactMAD, formatMAD } from "@/lib/format";
import { AXIS_PROPS, ChartCard, ChartTooltip, EmptyChart, GRID_PROPS } from "./chart-kit";

const FULL = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"];

export function WeekdayChart({ data }: { data: WeekdayPoint[] }) {
  const max = Math.max(...data.map((d) => d.average));
  return (
    <ChartCard title="Dépenses par jour de la semaine" description="Moyenne par jour sur 3 mois, hors dépenses récurrentes.">
      <div className="h-60">
        {max <= 0 ? (
          <EmptyChart>Pas encore assez de données.</EmptyChart>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid {...GRID_PROPS} />
              <XAxis dataKey="label" {...AXIS_PROPS} />
              <YAxis {...AXIS_PROPS} width={52} tickFormatter={(v: number) => formatCompactMAD(v, { currency: false })} />
              <Tooltip
                cursor={{ fill: "var(--muted)", opacity: 0.6 }}
                content={({ active, payload }) => {
                  const p = active ? (payload?.[0]?.payload as WeekdayPoint | undefined) : undefined;
                  if (!p) return null;
                  return (
                    <ChartTooltip
                      title={FULL[p.weekday - 1]}
                      rows={[{ label: "Moyenne", value: formatMAD(p.average) }, { label: "Total", value: formatMAD(p.total) }]}
                      footer={`Sur ${p.occurrences} ${FULL[p.weekday - 1].toLowerCase()}s`}
                    />
                  );
                }}
              />
              <Bar dataKey="average" radius={[3, 3, 0, 0]} maxBarSize={36}>
                {data.map((d) => (
                  <Cell key={d.weekday} fill={d.average === max ? "var(--brand)" : "var(--chart-neutral)"} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        )}
      </div>
    </ChartCard>
  );
}
