"use client";

import * as React from "react";
import { format, parseISO } from "date-fns";
import { fr } from "date-fns/locale";
import { TrendingUp } from "lucide-react";
import { calendarWeeks, heatmapCap, WEEKDAY_LABELS, type DayTotals, type MonthKey } from "@/lib/finance/budget";
import { formatDateLong, formatMAD, formatNumber, type ISODate } from "@/lib/format";
import type { Category } from "@/lib/schemas/budget";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

const MAX_DOTS = 4;

/**
 * Intensité de la heatmap (une seule teinte : l'accent), plafonnée au 90e centile (cf. heatmapCap)
 * puis en racine carrée pour garder du contraste entre petits et moyens jours.
 */
function heat(expense: number, max: number): React.CSSProperties | undefined {
  if (expense <= 0 || max <= 0) return undefined;
  const pct = 5 + 23 * Math.sqrt(Math.min(1, expense / max));
  return { backgroundColor: `color-mix(in oklab, var(--brand) ${pct.toFixed(1)}%, var(--card))` };
}

function dayLabel(d: DayTotals, isToday: boolean, isFuture: boolean): string {
  const parts = [formatDateLong(d.date)];
  if (isToday) parts.push(t("aujourd'hui"));
  if (d.expense > 0) parts.push(t(isFuture ? "{amount} prévus" : "{amount} dépensés", { amount: formatMAD(d.expense) }));
  if (d.investment > 0) parts.push(t("{amount} investis", { amount: formatMAD(d.investment) }));
  if (d.income > 0) parts.push(t("{amount} reçus", { amount: formatMAD(d.income) }));
  if (d.count === 0) parts.push(t("aucune opération"));
  return parts.join(", ");
}

export function MonthCalendar({
  month,
  days,
  today,
  categories,
  onSelectDay,
}: {
  month: MonthKey;
  days: DayTotals[];
  today: ISODate;
  categories: Map<string, Category>;
  onSelectDay: (date: ISODate) => void;
}) {
  const byDate = React.useMemo(() => new Map(days.map((d) => [d.date, d])), [days]);
  const max = React.useMemo(() => heatmapCap(days), [days]);
  const weeks = React.useMemo(() => calendarWeeks(month), [month]);

  const dots = (d: DayTotals) => {
    const ids = d.expenseCategoryIds;
    return (
      <span className="flex items-center gap-1" aria-hidden="true">
        {ids.slice(0, MAX_DOTS).map((id) => (
          <span key={id} className="size-1.5 rounded-full" style={{ backgroundColor: categories.get(id)?.color ?? "var(--chart-neutral)" }} />
        ))}
        {ids.length > MAX_DOTS ? <span className="text-[9px] leading-none text-muted-foreground">+{ids.length - MAX_DOTS}</span> : null}
      </span>
    );
  };

  return (
    <>
      {/* ≥ sm : grille lundi → dimanche */}
      <div className="hidden sm:block" role="group" aria-label={t("Calendrier du mois")}>
        <div className="grid grid-cols-7 gap-2 pb-2">
          {WEEKDAY_LABELS.map((l) => (
            <div key={l} aria-hidden="true" className="px-2 text-sm font-medium text-muted-foreground">
              {t(l)}
            </div>
          ))}
        </div>
        <div className="space-y-2">
          {weeks.map((week, wi) => (
            <div key={wi} className="grid grid-cols-7 gap-2">
              {week.map((date, di) => {
                if (!date) return <div key={di} className="min-h-22 rounded-lg" />;
                const d = byDate.get(date)!;
                const isToday = date === today;
                const isFuture = date > today;
                return (
                  <div key={date}>
                    <button
                      type="button"
                      onClick={() => onSelectDay(date)}
                      aria-label={dayLabel(d, isToday, isFuture)}
                      style={heat(d.expense, max)}
                      className={cn(
                        "group flex min-h-22 w-full flex-col justify-between rounded-xl border bg-card p-2 text-left transition-colors hover:border-foreground/30 lg:min-h-24",
                        isToday && "border-brand ring-1 ring-brand",
                        isFuture && "border-dashed",
                      )}
                    >
                      <span className="flex items-start justify-between">
                        <span
                          className={cn(
                            "inline-flex size-6 items-center justify-center rounded-md text-sm tabular",
                            isToday ? "bg-brand font-semibold text-brand-foreground" : isFuture ? "text-muted-foreground" : "font-medium",
                          )}
                        >
                          {Number(date.slice(8))}
                        </span>
                        {d.investment > 0 ? <TrendingUp className="size-3.5 text-brand" aria-hidden="true" /> : null}
                      </span>
                      <span className={cn("flex flex-col gap-1", isFuture && "opacity-60")}>
                        {d.expense > 0 ? (
                          <span className="text-sm font-medium tabular leading-none">{formatNumber(d.expense, { decimals: 0 })}</span>
                        ) : null}
                        {dots(d)}
                      </span>
                    </button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>

      {/* < sm : liste verticale de jours */}
      <ul className="divide-y rounded-lg border sm:hidden" aria-label={t("Jours du mois")}>
        {days.map((d) => {
          const isToday = d.date === today;
          const isFuture = d.date > today;
          return (
            <li key={d.date}>
              <button
                type="button"
                onClick={() => onSelectDay(d.date)}
                aria-label={dayLabel(d, isToday, isFuture)}
                className={cn("flex h-12 w-full items-center gap-4 px-4 text-left", isToday && "bg-brand-soft", isFuture && "text-muted-foreground")}
              >
                <span className="w-14 shrink-0 text-sm capitalize">
                  <span className={cn("block text-base tabular", isToday ? "font-semibold text-brand" : "font-medium")}>
                    {Number(d.date.slice(8))}
                  </span>
                  {format(parseISO(d.date), "EEE", { locale: fr })}
                </span>
                <span className="flex flex-1 items-center gap-2">
                  {dots(d)}
                  {d.investment > 0 ? <TrendingUp className="size-3.5 text-brand" aria-hidden="true" /> : null}
                </span>
                <span
                  className="h-1.5 w-10 shrink-0 rounded-full"
                  style={heat(d.expense, max) ?? { backgroundColor: "transparent" }}
                  aria-hidden="true"
                />
                <span className="w-24 shrink-0 text-right text-base tabular">
                  {d.expense > 0 ? formatMAD(d.expense, { decimals: 0 }) : <span className="text-muted-foreground">—</span>}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </>
  );
}
