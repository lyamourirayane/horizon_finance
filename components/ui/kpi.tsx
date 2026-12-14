import * as React from "react";
import { cn } from "@/lib/utils";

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

/** Carte KPI : libellé discret · gros chiffre tabulaire · variation en petit. */
export function Kpi({ label, value, hint, hintTone = "neutral", className, children, ...props }: KpiProps) {
  return (
    <div className={cn("flex flex-col gap-1.5 rounded-lg border bg-card p-4 sm:p-5", className)} {...props}>
      <p className="text-xs font-medium text-muted-foreground">{label}</p>
      <p className="text-xl font-semibold tracking-tight tabular sm:text-2xl">{value}</p>
      {hint ? <p className={cn("text-xs tabular", toneClass[hintTone])}>{hint}</p> : null}
      {children}
    </div>
  );
}
