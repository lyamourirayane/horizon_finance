"use client";

import * as React from "react";
import { Pause, Pencil, Play, Plus, Repeat, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatDate, formatMAD, formatNumber, parseAmount } from "@/lib/format";
import { createId } from "@/lib/id";
import { firstIssue, recurringRuleSchema, TYPE_LABELS, type Category, type RecurringRule, type TransactionType } from "@/lib/schemas/budget";
import { useBudgetStore } from "@/lib/stores/budget-store";
import { cn } from "@/lib/utils";
import { CategoryBadge } from "../category-icon";
import { ConfirmDialog } from "../confirm-dialog";
import { t } from "@/lib/i18n";
import { categoryName } from "@/config/presets";

export function RecurringManager() {
  const recurring = useBudgetStore((s) => s.recurring);
  const categories = useBudgetStore((s) => s.categories);
  const today = useBudgetStore((s) => s.today);
  const saveRecurring = useBudgetStore((s) => s.saveRecurring);
  const deleteRecurring = useBudgetStore((s) => s.deleteRecurring);
  const [editing, setEditing] = React.useState<RecurringRule | "new" | null>(null);
  const [toDelete, setToDelete] = React.useState<RecurringRule | null>(null);
  const catMap = React.useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const sorted = [...recurring].sort((a, b) => a.dayOfMonth - b.dayOfMonth);

  return (
    <Card>
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div className="space-y-1">
          <CardTitle>{t("Opérations récurrentes")}</CardTitle>
          <CardDescription className="text-sm">
            {t("Loyer, abonnements, salaire… Elles sont ajoutées automatiquement à l'ouverture de chaque mois, une seule fois.")}
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" /> {t("Ajouter")}
        </Button>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-10 text-center text-base text-muted-foreground">
            <Repeat className="size-4" aria-hidden="true" />
            {t("Aucune opération récurrente.")}
          </div>
        ) : (
          <ul className="divide-y rounded-lg border">
            {sorted.map((r) => {
              const cat = catMap.get(r.categoryId);
              return (
                <li key={r.id} className={cn("flex items-center gap-4 px-4 py-2", !r.active && "opacity-60")}>
                  <CategoryBadge icon={cat?.icon ?? "ellipsis"} color={cat?.color ?? "#78716c"} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-base">
                      {r.label}
                      {!r.active ? <span className="ml-2 rounded border px-2 py-1 text-xs text-muted-foreground">{t("En pause")}</span> : null}
                    </p>
                    <p className="truncate text-sm text-muted-foreground tabular">
                      {t(TYPE_LABELS[r.type])} · {cat ? categoryName(cat) : "—"} · {t("le {day} du mois", { day: r.dayOfMonth })}
                      {r.endDate ? ` · ${t("jusqu'au {date}", { date: formatDate(r.endDate) })}` : ""}
                    </p>
                  </div>
                  <span className="text-base font-medium tabular whitespace-nowrap">{formatMAD(r.amount)}</span>
                  <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={t(r.active ? "Mettre en pause {name}" : "Réactiver {name}", { name: r.label })} onClick={() => saveRecurring({ ...r, active: !r.active })}>
                    {r.active ? <Pause /> : <Play />}
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={t("Modifier {name}", { name: r.label })} onClick={() => setEditing(r)}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={t("Supprimer {name}", { name: r.label })} onClick={() => setToDelete(r)}>
                    <Trash2 />
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-lg">
          {editing !== null ? (
            <RecurringForm
              key={editing === "new" ? "new" : editing.id}
              rule={editing === "new" ? null : editing}
              categories={categories}
              today={today}
              onCancel={() => setEditing(null)}
              onSave={(r) => {
                saveRecurring(r);
                setEditing(null);
              }}
            />
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={toDelete !== null}
        onOpenChange={(o) => !o && setToDelete(null)}
        title={t("Supprimer cette opération récurrente ?")}
        description={t("Les occurrences passées sont conservées dans l'historique ; les occurrences à venir déjà prévues sont retirées.")}
        confirmLabel={t("Supprimer")}
        destructive
        onConfirm={() => {
          if (toDelete) deleteRecurring(toDelete.id);
        }}
      />
    </Card>
  );
}

function RecurringForm({ rule, categories, today, onSave, onCancel }: { rule: RecurringRule | null; categories: Category[]; today: string; onSave: (r: RecurringRule) => void; onCancel: () => void }) {
  const [type, setType] = React.useState<TransactionType>(rule?.type ?? "expense");
  const [label, setLabel] = React.useState(rule?.label ?? "");
  const [amount, setAmount] = React.useState(rule ? formatNumber(rule.amount, { minDecimals: 0 }) : "");
  const available = categories.filter((c) => c.type === type && (!c.archived || c.id === rule?.categoryId));
  const [categoryId, setCategoryId] = React.useState(rule?.categoryId ?? available[0]?.id ?? "");
  const [day, setDay] = React.useState(String(rule?.dayOfMonth ?? 1));
  const [startDate, setStartDate] = React.useState(rule?.startDate ?? `${today.slice(0, 7)}-01`);
  const [endDate, setEndDate] = React.useState(rule?.endDate ?? "");
  const [error, setError] = React.useState<string | null>(null);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const a = parseAmount(amount);
    if (a === null) return setError("Montant : nombre attendu");
    const parsed = recurringRuleSchema.safeParse({
      id: rule?.id ?? createId(),
      label,
      amount: a,
      type,
      categoryId,
      dayOfMonth: Number(day),
      startDate,
      endDate: endDate || undefined,
      active: rule?.active ?? true,
    });
    if (!parsed.success) return setError(firstIssue(parsed.error));
    onSave(parsed.data);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{rule ? t("Modifier l'opération récurrente") : t("Nouvelle opération récurrente")}</DialogTitle>
        <DialogDescription>{rule ? t("Les occurrences déjà créées ne sont pas modifiées.") : t("Elle sera ajoutée au mois en cours, puis à chaque mois que vous ouvrez.")}</DialogDescription>
      </DialogHeader>
      <Segmented
        label={t("Type")}
        value={type}
        className="w-full"
        onValueChange={(tx) => {
          setType(tx);
          setCategoryId(categories.find((c) => c.type === tx && !c.archived)?.id ?? "");
        }}
        options={(["expense", "investment", "income"] as const).map((tx) => ({ value: tx, label: t(TYPE_LABELS[tx]) }))}
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field id="rec-label" label={t("Libellé")}>
          <Input id="rec-label" autoFocus maxLength={60} placeholder={t("Ex. Loyer")} value={label} onChange={(e) => setLabel(e.target.value)} />
        </Field>
        <Field id="rec-amount" label={t("Montant (MAD)")}>
          <Input id="rec-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field id="rec-category" label={t("Catégorie")}>
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger id="rec-category">
              <SelectValue placeholder={t("Choisir…")} />
            </SelectTrigger>
            <SelectContent>
              {available.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {categoryName(c)}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id="rec-day" label={t("Jour du mois")} hint={t("31 = dernier jour des mois courts")}>
          <Input id="rec-day" type="number" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
        <Field id="rec-start" label={t("À partir du")}>
          <Input id="rec-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
        <Field id="rec-end" label={t("Jusqu'au (facultatif)")}>
          <Input id="rec-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </Field>
      </div>
      {error ? <p role="alert" className="text-sm text-negative">{error}</p> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("Annuler")}
        </Button>
        <Button type="submit">{t("Enregistrer")}</Button>
      </DialogFooter>
    </form>
  );
}
