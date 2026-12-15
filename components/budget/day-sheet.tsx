"use client";

import * as React from "react";
import { Copy, Pencil, Repeat, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { totalsByType } from "@/lib/finance/budget";
import { capitalize, formatDateLong, formatMAD, type ISODate } from "@/lib/format";
import { PAYMENT_LABELS, type Category, type Transaction } from "@/lib/schemas/budget";
import { useBudgetStore } from "@/lib/stores/budget-store";
import { cn } from "@/lib/utils";
import { CategoryBadge } from "./category-icon";
import { TransactionForm } from "./transaction-form";
import { t } from "@/lib/i18n";
import { categoryName } from "@/config/presets";

export interface DaySheetState {
  date: ISODate;
  editId?: string;
}

export function DaySheet({
  state,
  onOpenChange,
  categories,
}: {
  state: DaySheetState | null;
  onOpenChange: (state: DaySheetState | null) => void;
  categories: Category[];
}) {
  const transactions = useBudgetStore((s) => s.transactions);
  const today = useBudgetStore((s) => s.today);
  const { addTransaction, updateTransaction, deleteTransaction, duplicateTransaction, restoreTransaction } =
    useBudgetStore.getState();
  const [undo, setUndo] = React.useState<Transaction | null>(null);

  const date = state?.date;
  const dayTx = React.useMemo(
    () =>
      date
        ? transactions
            .filter((tx) => tx.date === date)
            .sort((a, b) => a.createdAt.localeCompare(b.createdAt))
        : [],
    [transactions, date],
  );
  const totals = totalsByType(dayTx);
  const editing = state?.editId ? transactions.find((tx) => tx.id === state.editId) : undefined;
  const catMap = React.useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  return (
    <Sheet
      open={state !== null}
      onOpenChange={(open) => {
        if (!open) {
          setUndo(null);
          onOpenChange(null);
        }
      }}
    >
      <SheetContent aria-describedby={date ? "day-sheet-desc" : undefined}>
        {date ? (
          <>
            <SheetHeader>
              <SheetTitle>{capitalize(formatDateLong(date))}</SheetTitle>
              <SheetDescription id="day-sheet-desc">
                {dayTx.length === 0
                  ? date > today
                    ? t("Jour à venir : vous pouvez y saisir une dépense prévue.")
                    : t("Aucune opération ce jour.")
                  : [
                      totals.expense > 0 && t("{amount} dépensés", { amount: formatMAD(totals.expense) }),
                      totals.investment > 0 && t("{amount} investis", { amount: formatMAD(totals.investment) }),
                      totals.income > 0 && t("{amount} reçus", { amount: formatMAD(totals.income) }),
                    ]
                      .filter(Boolean)
                      .join(" · ")}
              </SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-6 overflow-y-auto px-6 py-6">
              <TransactionForm
                key={editing?.id ?? `new-${date}`}
                date={date}
                categories={categories}
                editing={editing}
                onCancelEdit={() => onOpenChange({ date })}
                onSubmit={(input) => {
                  if (editing) {
                    updateTransaction(editing.id, input);
                    onOpenChange({ date: input.date });
                  } else {
                    addTransaction(input);
                  }
                }}
              />

              {undo ? (
                <div role="status" className="flex items-center justify-between rounded-lg border bg-subtle px-4 py-2 text-base">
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

              {dayTx.length > 0 ? (
                <section aria-label={t("Opérations du jour")} className="space-y-2">
                  <h3 className="text-sm font-medium text-muted-foreground">{t("Opérations du jour")}</h3>
                  <ul className="divide-y rounded-lg border">
                    {dayTx.map((tx) => {
                      const cat = catMap.get(tx.categoryId);
                      return (
                        <li key={tx.id} className={cn("flex items-center gap-4 px-4 py-2", tx.id === editing?.id && "bg-brand-soft")}>
                          <CategoryBadge icon={cat?.icon ?? "ellipsis"} color={cat?.color ?? "#78716c"} />
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-2 truncate text-base">
                              {cat ? categoryName(cat) : t("Catégorie supprimée")}
                              {tx.recurringId ? <Repeat className="size-3 text-muted-foreground" aria-label={t("Récurrent")} /> : null}
                            </p>
                            <p className="truncate text-sm text-muted-foreground">
                              {[tx.note, tx.paymentMethod && t(PAYMENT_LABELS[tx.paymentMethod])].filter(Boolean).join(" · ") || "—"}
                            </p>
                          </div>
                          <AmountText transaction={tx} />
                          <div className="flex shrink-0">
                            <IconAction label={t("Modifier")} onClick={() => onOpenChange({ date, editId: tx.id })}>
                              <Pencil />
                            </IconAction>
                            <IconAction label={t("Dupliquer")} onClick={() => duplicateTransaction(tx.id)}>
                              <Copy />
                            </IconAction>
                            <IconAction
                              label={t("Supprimer")}
                              onClick={() => {
                                const removed = deleteTransaction(tx.id);
                                if (removed) setUndo(removed);
                                if (tx.id === editing?.id) onOpenChange({ date });
                              }}
                            >
                              <Trash2 />
                            </IconAction>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ) : null}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function IconAction({ label, onClick, children }: { label: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <Button type="button" variant="ghost" size="icon-sm" onClick={onClick} aria-label={label} title={label} className="text-muted-foreground">
      {children}
    </Button>
  );
}

/** Montant signé et coloré : revenu en vert (+), investissement en accent, dépense neutre (−). */
export function AmountText({ transaction, className }: { transaction: Pick<Transaction, "amount" | "type">; className?: string }) {
  const { amount, type } = transaction;
  return (
    <span
      className={cn(
        "shrink-0 text-base font-medium tabular whitespace-nowrap",
        type === "income" && "text-positive",
        type === "investment" && "text-brand",
        className,
      )}
    >
      {type === "income" ? "+" : "−"}
      {formatMAD(amount)}
    </span>
  );
}
