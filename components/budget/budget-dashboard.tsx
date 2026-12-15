"use client";

import * as React from "react";
import Link from "next/link";
import { Plus, Settings2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { CategoryDonut } from "@/components/charts/category-donut";
import { CumulativeChart } from "@/components/charts/cumulative-chart";
import { MonthlyChart } from "@/components/charts/monthly-chart";
import { WeekdayChart } from "@/components/charts/weekday-chart";
import {
  computeInsights, cumulativeSeries, inMonth, monthOf, monthSummary, monthlySeries, totalsByCategory, totalsByDay, weekdayAverages,
} from "@/lib/finance/budget";
import { useBudgetStore } from "@/lib/stores/budget-store";
import type { Transaction } from "@/lib/schemas/budget";
import { DaySheet, type DaySheetState } from "./day-sheet";
import { HorizonCard } from "./horizon-card";
import { Insights } from "./insights";
import { KpiRow } from "./kpi-row";
import { MonthCalendar } from "./month-calendar";
import { MonthSwitcher } from "./month-switcher";
import { TransactionsTable } from "./transactions-table";
import { t } from "@/lib/i18n";

function isTypingTarget(target: EventTarget | null) {
  if (!(target instanceof HTMLElement)) return false;
  return target.isContentEditable || ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName) || target.getAttribute("role") === "combobox";
}

export function BudgetDashboard() {
  const transactions = useBudgetStore((s) => s.transactions);
  const categories = useBudgetStore((s) => s.categories);
  const settings = useBudgetStore((s) => s.settings)!;
  const month = useBudgetStore((s) => s.month);
  const today = useBudgetStore((s) => s.today);
  const setMonth = useBudgetStore((s) => s.setMonth);
  const deleteTransaction = useBudgetStore((s) => s.deleteTransaction);
  const restoreTransaction = useBudgetStore((s) => s.restoreTransaction);

  const [sheet, setSheet] = React.useState<DaySheetState | null>(null);
  const [undo, setUndo] = React.useState<Transaction | null>(null);

  const currentMonth = monthOf(today);
  const catMap = React.useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  // Toutes les séries dérivées : recalculées uniquement si les données ou le mois changent.
  const summary = React.useMemo(() => monthSummary(transactions, month, today, settings), [transactions, month, today, settings]);
  const days = React.useMemo(() => totalsByDay(transactions, month), [transactions, month]);
  const cumulative = React.useMemo(() => cumulativeSeries(transactions, month, today, settings.monthlyBudget), [transactions, month, today, settings.monthlyBudget]);
  const monthly = React.useMemo(() => monthlySeries(transactions, month, 12), [transactions, month]);
  const byCategory = React.useMemo(() => totalsByCategory(inMonth(transactions, month)), [transactions, month]);
  const weekdays = React.useMemo(() => weekdayAverages(transactions, month, today, 3), [transactions, month, today]);
  const insights = React.useMemo(() => computeInsights(transactions, categories, month, today, settings), [transactions, categories, month, today, settings]);

  const openAdd = React.useCallback(() => {
    setSheet({ date: month === currentMonth ? today : `${month}-01` });
  }, [month, currentMonth, today]);

  // Raccourci clavier N : nouvelle opération.
  React.useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== "n" || e.metaKey || e.ctrlKey || e.altKey || e.repeat) return;
      if (isTypingTarget(e.target) || document.querySelector('[role="dialog"]')) return;
      e.preventDefault();
      openAdd();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [openAdd]);

  React.useEffect(() => {
    if (!undo) return;
    const id = window.setTimeout(() => setUndo(null), 6000);
    return () => window.clearTimeout(id);
  }, [undo]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <MonthSwitcher month={month} currentMonth={currentMonth} onChange={setMonth} />
        <div className="flex items-center gap-2">
          <Button variant="ghost" size="icon" asChild>
            <Link href="/budget/parametres" aria-label={t("Paramètres du budget")} title={t("Paramètres")}>
              <Settings2 />
            </Link>
          </Button>
          <Button onClick={openAdd} aria-keyshortcuts="N">
            <Plus aria-hidden="true" />
            {t("Ajouter")}
            <kbd className="ml-1 hidden rounded border border-brand-foreground/30 px-1 text-xs font-normal sm:inline">{t("N")}</kbd>
          </Button>
        </div>
      </div>

      <KpiRow summary={summary} savingsGoalPct={settings.savingsGoalPct} />

      <Insights insights={insights} categories={catMap} transactions={transactions} />

      <HorizonCard transactions={transactions} currentMonth={currentMonth} />

      <section aria-label={t("Calendrier")}>
        <MonthCalendar month={month} days={days} today={today} categories={catMap} onSelectDay={(date) => setSheet({ date })} />
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <CumulativeChart data={cumulative} budget={settings.monthlyBudget} />
        <MonthlyChart data={monthly} selectedMonth={month} />
      </div>
      <div className="grid gap-4 lg:grid-cols-[3fr_2fr]">
        <CategoryDonut totals={byCategory} categories={catMap} />
        <WeekdayChart data={weekdays} />
      </div>

      <TransactionsTable
        transactions={transactions}
        month={month}
        categories={categories}
        onEdit={(tx) => setSheet({ date: tx.date, editId: tx.id })}
        onDelete={(tx) => {
          const removed = deleteTransaction(tx.id);
          if (removed) setUndo(removed);
        }}
      />

      <DaySheet state={sheet} onOpenChange={setSheet} categories={categories} />

      {undo ? (
        <div role="status" className="fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-sm items-center justify-between gap-4 rounded-lg border bg-popover px-4 py-2 text-base shadow-sm md:bottom-6">
          <span>{t("Opération supprimée.")}</span>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => {
              restoreTransaction(undo);
              setUndo(null);
            }}
          >
            {t("Annuler")}
          </Button>
        </div>
      ) : null}
    </div>
  );
}
