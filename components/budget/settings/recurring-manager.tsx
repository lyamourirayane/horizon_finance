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
      <CardHeader className="flex-row items-start justify-between gap-3">
        <div className="space-y-1">
          <CardTitle>Opérations récurrentes</CardTitle>
          <CardDescription className="text-xs">
            Loyer, abonnements, salaire… Elles sont ajoutées automatiquement à l&apos;ouverture de chaque mois, une seule fois.
          </CardDescription>
        </div>
        <Button size="sm" variant="outline" onClick={() => setEditing("new")}>
          <Plus aria-hidden="true" /> Ajouter
        </Button>
      </CardHeader>
      <CardContent>
        {sorted.length === 0 ? (
          <div className="flex flex-col items-center gap-2 rounded-lg border border-dashed py-10 text-center text-sm text-muted-foreground">
            <Repeat className="size-4" aria-hidden="true" />
            Aucune opération récurrente.
          </div>
        ) : (
          <ul className="divide-y rounded-lg border">
            {sorted.map((r) => {
              const cat = catMap.get(r.categoryId);
              return (
                <li key={r.id} className={cn("flex items-center gap-3 px-3 py-2", !r.active && "opacity-60")}>
                  <CategoryBadge icon={cat?.icon ?? "ellipsis"} color={cat?.color ?? "#78716c"} />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm">
                      {r.label}
                      {!r.active ? <span className="ml-2 rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">En pause</span> : null}
                    </p>
                    <p className="truncate text-xs text-muted-foreground tabular">
                      {TYPE_LABELS[r.type]} · {cat?.name ?? "—"} · le {r.dayOfMonth} du mois
                      {r.endDate ? ` · jusqu'au ${formatDate(r.endDate)}` : ""}
                    </p>
                  </div>
                  <span className="text-sm font-medium tabular whitespace-nowrap">{formatMAD(r.amount)}</span>
                  <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={r.active ? `Mettre en pause ${r.label}` : `Réactiver ${r.label}`} onClick={() => saveRecurring({ ...r, active: !r.active })}>
                    {r.active ? <Pause /> : <Play />}
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Modifier ${r.label}`} onClick={() => setEditing(r)}>
                    <Pencil />
                  </Button>
                  <Button variant="ghost" size="icon-sm" className="text-muted-foreground" aria-label={`Supprimer ${r.label}`} onClick={() => setToDelete(r)}>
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
        title="Supprimer cette opération récurrente ?"
        description="Les occurrences passées sont conservées dans l'historique ; les occurrences à venir déjà prévues sont retirées."
        confirmLabel="Supprimer"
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
        <DialogTitle>{rule ? "Modifier l'opération récurrente" : "Nouvelle opération récurrente"}</DialogTitle>
        <DialogDescription>{rule ? "Les occurrences déjà créées ne sont pas modifiées." : "Elle sera ajoutée au mois en cours, puis à chaque mois que vous ouvrez."}</DialogDescription>
      </DialogHeader>
      <Segmented
        label="Type"
        value={type}
        className="w-full"
        onValueChange={(t) => {
          setType(t);
          setCategoryId(categories.find((c) => c.type === t && !c.archived)?.id ?? "");
        }}
        options={(["expense", "investment", "income"] as const).map((t) => ({ value: t, label: TYPE_LABELS[t] }))}
      />
      <div className="grid gap-3 sm:grid-cols-2">
        <Field id="rec-label" label="Libellé">
          <Input id="rec-label" autoFocus maxLength={60} placeholder="Ex. Loyer" value={label} onChange={(e) => setLabel(e.target.value)} />
        </Field>
        <Field id="rec-amount" label="Montant (MAD)">
          <Input id="rec-amount" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value)} />
        </Field>
        <Field id="rec-category" label="Catégorie">
          <Select value={categoryId} onValueChange={setCategoryId}>
            <SelectTrigger id="rec-category">
              <SelectValue placeholder="Choisir…" />
            </SelectTrigger>
            <SelectContent>
              {available.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field id="rec-day" label="Jour du mois" hint="31 = dernier jour des mois courts">
          <Input id="rec-day" type="number" min={1} max={31} value={day} onChange={(e) => setDay(e.target.value)} />
        </Field>
        <Field id="rec-start" label="À partir du">
          <Input id="rec-start" type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        </Field>
        <Field id="rec-end" label="Jusqu'au (facultatif)">
          <Input id="rec-end" type="date" value={endDate} onChange={(e) => setEndDate(e.target.value)} />
        </Field>
      </div>
      {error ? <p role="alert" className="text-xs text-negative">{error}</p> : null}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          Annuler
        </Button>
        <Button type="submit">Enregistrer</Button>
      </DialogFooter>
    </form>
  );
}
