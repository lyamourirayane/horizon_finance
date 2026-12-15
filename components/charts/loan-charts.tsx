"use client";

import * as React from "react";
import { Area, CartesianGrid, Cell, ComposedChart, Line, Pie, PieChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import type { ScheduleRow } from "@/lib/finance/loan";
import { formatCompactMAD, formatMAD, formatPercent } from "@/lib/format";
import { cn } from "@/lib/utils";
import { AXIS_PROPS, ChartCard, ChartLegend, ChartTooltip, GRID_PROPS, useHiddenSeries, type LegendItem } from "./chart-kit";
import { t, tn } from "@/lib/i18n";

/** Couleurs partagées par le donut et le graphe d'échéancier (lisibles dans les deux thèmes). */
export const LOAN_COLORS = {
  principal: "var(--brand)",
  interest: "var(--chart-4)",
  vat: "var(--chart-neutral)",
  insurance: "var(--chart-2)",
  fees: "var(--chart-5)",
  remaining: "var(--foreground)",
} as const;

export interface CostSlice {
  key: keyof typeof LOAN_COLORS;
  label: string;
  value: number;
}

/** Donut sans libellés sur les secteurs : total au centre, détail dans la liste (légende cliquable). */
export function LoanCostDonut({ slices }: { slices: CostSlice[] }) {
  const { hidden, toggle } = useHiddenSeries();
  const visible = slices.filter((s) => s.value > 0);
  const shown = visible.filter((s) => !hidden.has(s.key));
  const grand = visible.reduce((a, s) => a + s.value, 0);
  const shownTotal = shown.reduce((a, s) => a + s.value, 0);

  return (
    <ChartCard title={t("Répartition du coût")} description={t("Tout ce que vous paierez, frais compris.")}>
      <div className="grid gap-6 md:grid-cols-[200px_minmax(0,1fr)] md:items-center">
        <div className="relative mx-auto size-48">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie data={shown} dataKey="value" nameKey="label" innerRadius="66%" outerRadius="100%" paddingAngle={shown.length > 1 ? 1.5 : 0} stroke="var(--card)" strokeWidth={1} isAnimationActive={false}>
                {shown.map((s) => (
                  <Cell key={s.key} fill={LOAN_COLORS[s.key]} />
                ))}
              </Pie>
              <Tooltip
                content={({ active, payload }) => {
                  const p = active ? (payload?.[0]?.payload as CostSlice | undefined) : undefined;
                  if (!p) return null;
                  return (
                    <ChartTooltip
                      title={p.label}
                      rows={[
                        { label: "Montant", value: formatMAD(p.value), color: LOAN_COLORS[p.key] },
                        { label: "Part du total", value: formatPercent(grand > 0 ? p.value / grand : 0, { decimals: 1 }) },
                      ]}
                    />
                  );
                }}
              />
            </PieChart>
          </ResponsiveContainer>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-xs text-muted-foreground">{hidden.size ? t("Sélection") : t("Total payé")}</span>
            <span className="text-base font-semibold tabular">{formatCompactMAD(shownTotal)}</span>
          </div>
        </div>
        <ul className="space-y-1" aria-label={t("Détail du coût (cliquer pour masquer / afficher)")}>
          {visible.map((s) => {
            const off = hidden.has(s.key);
            return (
              <li key={s.key}>
                <button
                  type="button"
                  aria-pressed={!off}
                  onClick={() => toggle(s.key)}
                  className={cn("flex w-full items-center gap-2 rounded-md px-2 py-2 text-left text-base transition-colors hover:bg-accent", off && "opacity-50")}
                >
                  <span className="size-2.5 shrink-0 rounded-full ring-1 ring-border" style={{ backgroundColor: LOAN_COLORS[s.key] }} aria-hidden="true" />
                  <span className={cn("min-w-0 flex-1 truncate", off && "line-through")}>{t(s.label)}</span>
                  <span className="w-12 shrink-0 text-right text-sm text-muted-foreground tabular">{formatPercent(grand > 0 ? s.value / grand : 0, { decimals: 1 })}</span>
                  <span className="shrink-0 text-right font-medium whitespace-nowrap tabular sm:w-28">{formatMAD(s.value, { decimals: 0 })}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    </ChartCard>
  );
}

interface SchedulePoint {
  n: number;
  principal: number;
  interest: number;
  vat: number;
  insurance: number;
  remaining: number;
  phase: ScheduleRow["phase"];
}

/** Composition de chaque échéance (aires empilées) + capital restant dû (axe de droite). */
export function LoanScheduleChart({ rows }: { rows: ScheduleRow[] }) {
  const { hidden, toggle } = useHiddenSeries();
  const data: SchedulePoint[] = React.useMemo(
    () => rows.map((r) => ({ n: r.n, principal: r.principal, interest: r.interest, vat: r.vat, insurance: r.insurance, remaining: r.remaining, phase: r.phase })),
    [rows],
  );
  const legend: LegendItem[] = [
    { key: "principal", label: "Capital", color: LOAN_COLORS.principal },
    { key: "interest", label: "Intérêts", color: LOAN_COLORS.interest },
    { key: "vat", label: "TVA", color: LOAN_COLORS.vat },
    { key: "insurance", label: "Assurance", color: LOAN_COLORS.insurance },
    { key: "remaining", label: "Capital restant dû", color: LOAN_COLORS.remaining, dashed: true },
  ];
  const hasVat = rows.some((r) => r.vat > 0);
  const hasInsurance = rows.some((r) => r.insurance > 0);
  const items = legend.filter((l) => (l.key !== "vat" || hasVat) && (l.key !== "insurance" || hasInsurance));
  const yearTicks = React.useMemo(() => {
    const step = rows.length > 180 ? 60 : rows.length > 60 ? 24 : 12;
    return rows.filter((r) => r.n % step === 0).map((r) => r.n);
  }, [rows]);

  return (
    <ChartCard title={t("Composition des échéances")} description={t("Part de capital et d'intérêts dans chaque mensualité ; en pointillés, le capital restant dû.")}>
      <ChartLegend items={items} hidden={hidden} onToggle={toggle} />
      <div className="mt-2 h-72">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
            <CartesianGrid {...GRID_PROPS} />
            <XAxis dataKey="n" {...AXIS_PROPS} ticks={yearTicks} tickFormatter={(n: number) => (n % 12 === 0 ? tn(n / 12, "{n} an", "{n} ans") : t("{n} m", { n }))} />
            <YAxis yAxisId="m" {...AXIS_PROPS} width={52} tickFormatter={(v: number) => formatCompactMAD(v, { currency: false })} />
            <YAxis yAxisId="crd" orientation="right" {...AXIS_PROPS} width={52} tickFormatter={(v: number) => formatCompactMAD(v, { currency: false })} hide={hidden.has("remaining")} />
            <Tooltip
              cursor={{ stroke: "var(--border)" }}
              content={({ active, payload }) => {
                const p = active ? (payload?.[0]?.payload as SchedulePoint | undefined) : undefined;
                if (!p) return null;
                const rowsTip = [
                  { label: "Capital", value: formatMAD(p.principal), color: LOAN_COLORS.principal },
                  { label: "Intérêts", value: formatMAD(p.interest), color: LOAN_COLORS.interest },
                  ...(hasVat ? [{ label: "TVA", value: formatMAD(p.vat), color: LOAN_COLORS.vat }] : []),
                  ...(hasInsurance ? [{ label: "Assurance", value: formatMAD(p.insurance), color: LOAN_COLORS.insurance }] : []),
                  { label: "Restant dû", value: formatMAD(p.remaining, { decimals: 0 }), color: LOAN_COLORS.remaining, dashed: true },
                ];
                return <ChartTooltip title={t(p.phase === "deferral" ? "Échéance n° {n} (différé)" : "Échéance n° {n}", { n: p.n })} rows={rowsTip} />;
              }}
            />
            {(["principal", "interest", "vat", "insurance"] as const).map((key) =>
              hidden.has(key) ? null : (
                <Area key={key} yAxisId="m" type="stepAfter" dataKey={key} stackId="payment" stroke={LOAN_COLORS[key]} fill={LOAN_COLORS[key]} fillOpacity={key === "principal" ? 0.3 : 0.45} strokeWidth={1} isAnimationActive={false} />
              ),
            )}
            {!hidden.has("remaining") ? (
              <Line yAxisId="crd" type="monotone" dataKey="remaining" stroke={LOAN_COLORS.remaining} strokeWidth={1.5} strokeDasharray="5 4" dot={false} isAnimationActive={false} />
            ) : null}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </ChartCard>
  );
}
