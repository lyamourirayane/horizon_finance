import * as React from "react";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

export type KpiTone = "neutral" | "positive" | "negative" | "warning";

const toneClass: Record<KpiTone, string> = {
  neutral: "text-muted-foreground",
  positive: "text-positive",
  negative: "text-negative",
  warning: "text-warning",
};

export interface KpiProps extends React.ComponentProps<"div"> {
  /** Libellé discret au-dessus */
  label: string;
  /** Gros chiffre (déjà formaté) */
  value: React.ReactNode;
  /** Variation / précision en petit en dessous */
  hint?: React.ReactNode;
  hintTone?: KpiTone;
  /** Contenu additionnel (ex. barre de progression) */
  children?: React.ReactNode;
}

/** Carte KPI : libellé mono (Fragment Mono) · gros chiffre tabulaire · variation en petit. */
export function Kpi({ label, value, hint, hintTone = "neutral", className, children, ...props }: KpiProps) {
  return (
    <div className={cn("flex flex-col gap-2 rounded-xl border bg-card p-4 sm:p-6", className)} {...props}>
      <p className="eyebrow text-muted-foreground">{t(label)}</p>
      <p className="font-display text-2xl tabular sm:text-3xl">{value}</p>
      {hint ? <p className={cn("text-sm tabular", toneClass[hintTone])}>{typeof hint === "string" ? t(hint) : hint}</p> : null}
      {children}
    </div>
  );
}
