"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { shiftMonth, type MonthKey } from "@/lib/finance/budget";
import { formatMonthYear } from "@/lib/format";
import { t } from "@/lib/i18n";

export function MonthSwitcher({
  month,
  currentMonth,
  onChange,
}: {
  month: MonthKey;
  currentMonth: MonthKey;
  onChange: (month: MonthKey) => void;
}) {
  return (
    <div className="flex items-center gap-1">
      <Button variant="ghost" size="icon-sm" onClick={() => onChange(shiftMonth(month, -1))} aria-label={t("Mois précédent")}>
        <ChevronLeft />
      </Button>
      <h1 className="min-w-40 text-center text-xl font-semibold tracking-tight tabular sm:text-2xl" aria-live="polite">
        {formatMonthYear(`${month}-01`)}
      </h1>
      <Button variant="ghost" size="icon-sm" onClick={() => onChange(shiftMonth(month, 1))} aria-label={t("Mois suivant")}>
        <ChevronRight />
      </Button>
      {month !== currentMonth ? (
        <Button variant="outline" size="sm" className="ml-2" onClick={() => onChange(currentMonth)}>
          {t("Aujourd'hui")}
        </Button>
      ) : null}
    </div>
  );
}
