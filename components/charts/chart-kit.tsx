"use client";

import * as React from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

/** Props d'axes communes : pas de ligne d'axe, ticks discrets, couleur lisible dans les 2 thèmes. */
export const AXIS_PROPS = {
  axisLine: false,
  tickLine: false,
  tick: { fill: "var(--chart-text)", fontSize: 12, fontFamily: "var(--font-fragment-mono)" },
} as const;

export const GRID_PROPS = { stroke: "var(--chart-grid)", vertical: false } as const;

export function ChartCard({
  title,
  description,
  actions,
  className,
  children,
}: {
  title: string;
  description?: string;
  actions?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <Card className={cn("flex min-w-0 flex-col", className)}>
      <CardHeader className="gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-1">
          <CardTitle>{title}</CardTitle>
          {description ? <CardDescription className="text-sm">{description}</CardDescription> : null}
        </div>
        {actions}
      </CardHeader>
      <CardContent className="flex-1">{children}</CardContent>
    </Card>
  );
}

export interface TooltipRow {
  label: string;
  value: string;
  color?: string;
  dashed?: boolean;
}

/** Contenu de tooltip uniforme (fond popover, texte formaté). */
export function ChartTooltip({ title, rows, footer }: { title: string; rows: TooltipRow[]; footer?: string }) {
  if (rows.length === 0) return null;
  return (
    <div className="min-w-40 rounded-xl border bg-popover px-4 py-2 text-sm text-popover-foreground shadow-float">
      <p className="mb-2 font-medium">{t(title)}</p>
      <ul className="space-y-1">
        {rows.map((r) => (
          <li key={r.label} className="flex items-center justify-between gap-4">
            <span className="flex items-center gap-2 text-muted-foreground">
              {r.color ? (
                <span
                  className="inline-block h-0.5 w-3 rounded-full"
                  style={r.dashed ? { borderTop: `2px dashed ${r.color}` } : { backgroundColor: r.color, height: 8, width: 8 }}
                />
              ) : null}
              {t(r.label)}
            </span>
            <span className="font-medium tabular">{r.value}</span>
          </li>
        ))}
      </ul>
      {footer ? <p className="mt-2 border-t pt-2 text-muted-foreground">{t(footer)}</p> : null}
    </div>
  );
}

export interface LegendItem {
  key: string;
  label: string;
  color: string;
  dashed?: boolean;
}

/** Légende cliquable : chaque entrée masque / affiche sa série (aria-pressed). */
export function ChartLegend({
  items,
  hidden,
  onToggle,
}: {
  items: LegendItem[];
  hidden: ReadonlySet<string>;
  onToggle: (key: string) => void;
}) {
  return (
    <div className="flex flex-wrap items-center gap-x-1 gap-y-1">
      {items.map((it) => {
        const off = hidden.has(it.key);
        return (
          <button
            key={it.key}
            type="button"
            aria-pressed={!off}
            onClick={() => onToggle(it.key)}
            className={cn(
              "inline-flex items-center gap-2 rounded-md px-2 py-1 text-sm transition-colors hover:bg-accent",
              off ? "text-muted-foreground line-through opacity-60" : "text-foreground",
            )}
          >
            <span
              aria-hidden="true"
              className="inline-block w-3"
              style={it.dashed ? { borderTop: `2px dashed ${it.color}` } : { backgroundColor: it.color, height: 8, borderRadius: 2 }}
            />
            {t(it.label)}
          </button>
        );
      })}
    </div>
  );
}

export function useHiddenSeries() {
  const [hidden, setHidden] = React.useState<ReadonlySet<string>>(new Set());
  const toggle = React.useCallback((key: string) => {
    setHidden((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);
  return { hidden, toggle };
}

export function EmptyChart({ children }: { children: React.ReactNode }) {
  return <div className="flex h-full min-h-48 items-center justify-center text-base text-muted-foreground">{children}</div>;
}
