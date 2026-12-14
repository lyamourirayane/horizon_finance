import { cn } from "@/lib/utils";
import { BUDGET_DANGER_RATIO, BUDGET_WARNING_RATIO } from "@/config/presets";

/** Barre de progression de budget : accent, orange > 80 %, rouge > 100 %. */
export function BudgetProgress({ ratio, label, className }: { ratio: number; label: string; className?: string }) {
  const pct = Math.max(0, Math.min(ratio, 1)) * 100;
  const tone = ratio > BUDGET_DANGER_RATIO ? "bg-negative" : ratio > BUDGET_WARNING_RATIO ? "bg-warning" : "bg-brand";
  return (
    <div
      role="progressbar"
      aria-label={label}
      aria-valuemin={0}
      aria-valuemax={100}
      aria-valuenow={Math.round(ratio * 100)}
      className={cn("h-1.5 w-full overflow-hidden rounded-full bg-muted", className)}
    >
      <div className={cn("h-full rounded-full transition-[width]", tone)} style={{ width: `${pct}%` }} />
    </div>
  );
}
