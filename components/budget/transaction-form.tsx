"use client";

import * as React from "react";
import { ToggleGroup } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { formatMAD, formatNumber, parseAmount, type ISODate } from "@/lib/format";
import {
  firstIssue, PAYMENT_LABELS, PAYMENT_METHODS, transactionInputSchema, TYPE_LABELS,
  type Category, type PaymentMethod, type Transaction, type TransactionInput, type TransactionType,
} from "@/lib/schemas/budget";
import { cn } from "@/lib/utils";
import { CategoryIcon } from "./category-icon";
import { t } from "@/lib/i18n";
import { categoryName } from "@/config/presets";

const NO_METHOD = "none";

export interface TransactionFormProps {
  date: ISODate;
  categories: Category[];
  /** Transaction à modifier ; absente = mode ajout. */
  editing?: Transaction;
  onSubmit: (input: TransactionInput) => void;
  onCancelEdit?: () => void;
}

/**
 * Saisie ultra rapide : montant (autofocus) → catégorie (grille d'icônes) → Entrée.
 * En mode ajout, le formulaire reste ouvert, garde type / catégorie / moyen de paiement,
 * vide montant et note, et remet le focus sur le montant pour enchaîner.
 */
export function TransactionForm({ date, categories, editing, onSubmit, onCancelEdit }: TransactionFormProps) {
  const active = categories.filter((c) => !c.archived || c.id === editing?.categoryId);
  const firstOf = (type: TransactionType) => active.find((c) => c.type === type)?.id ?? "";

  const [type, setType] = React.useState<TransactionType>(editing?.type ?? "expense");
  const [amount, setAmount] = React.useState(editing ? formatNumber(editing.amount, { minDecimals: 0 }) : "");
  const [categoryId, setCategoryId] = React.useState(editing?.categoryId ?? firstOf("expense"));
  const [txDate, setTxDate] = React.useState<ISODate>(editing?.date ?? date);
  const [note, setNote] = React.useState(editing?.note ?? "");
  const [method, setMethod] = React.useState<PaymentMethod | typeof NO_METHOD>(editing?.paymentMethod ?? NO_METHOD);
  const [error, setError] = React.useState<string | null>(null);
  const [lastAdded, setLastAdded] = React.useState<string | null>(null);
  const amountRef = React.useRef<HTMLInputElement>(null);

  const visible = active.filter((c) => c.type === type);

  function changeType(next: TransactionType) {
    setType(next);
    if (!active.some((c) => c.id === categoryId && c.type === next)) setCategoryId(firstOf(next));
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const parsedAmount = parseAmount(amount);
    const candidate = {
      date: txDate,
      amount: parsedAmount ?? Number.NaN,
      type,
      categoryId,
      note: note.trim() || undefined,
      paymentMethod: method === NO_METHOD ? undefined : method,
    };
    if (parsedAmount === null) {
      setError(t("Saisissez un montant."));
      amountRef.current?.focus();
      return;
    }
    const parsed = transactionInputSchema.safeParse(candidate);
    if (!parsed.success) {
      setError(firstIssue(parsed.error));
      amountRef.current?.focus();
      return;
    }
    setError(null);
    onSubmit(parsed.data);
    if (!editing) {
      const cat = active.find((c) => c.id === categoryId);
      setLastAdded(`${t("{amount} ajoutés", { amount: formatMAD(parsed.data.amount) })} · ${cat ? categoryName(cat) : ""}`);
      setAmount("");
      setNote("");
      amountRef.current?.focus();
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate aria-label={editing ? t("Modifier l'opération") : t("Ajouter une opération")}>
      <Segmented
        label={t("Type d'opération")}
        value={type}
        onValueChange={changeType}
        className="w-full"
        options={(["expense", "investment", "income"] as const).map((tx) => ({ value: tx, label: t(TYPE_LABELS[tx]) }))}
      />

      <Field id="tx-amount" label={t("Montant (MAD)")} error={error}>
        <Input
          id="tx-amount"
          ref={amountRef}
          autoFocus
          inputMode="decimal"
          autoComplete="off"
          placeholder="0,00"
          value={amount}
          onChange={(e) => {
            setAmount(e.target.value);
            setLastAdded(null);
          }}
          aria-invalid={Boolean(error)}
          aria-describedby={error ? "tx-amount-error" : undefined}
          className="h-12 text-2xl font-semibold tracking-tight"
        />
      </Field>

      <div className="space-y-2">
        <Label id="tx-category-label">{t("Catégorie")}</Label>
        {visible.length === 0 ? (
          <p className="text-base text-muted-foreground">{t("Aucune catégorie active pour ce type. Ajoutez-en une dans les paramètres.")}</p>
        ) : (
          <ToggleGroup.Root
            type="single"
            value={categoryId}
            onValueChange={(v) => v && setCategoryId(v)}
            aria-labelledby="tx-category-label"
            className="grid grid-cols-3 gap-2 sm:grid-cols-4"
          >
            {visible.map((c) => (
              <ToggleGroup.Item
                key={c.id}
                value={c.id}
                title={categoryName(c)}
                className={cn(
                  "flex min-h-16 flex-col items-center justify-center gap-1 rounded-lg border px-1 py-2 text-center text-xs leading-tight transition-colors",
                  "text-muted-foreground hover:bg-accent hover:text-foreground",
                  "data-[state=on]:border-brand data-[state=on]:bg-brand-soft data-[state=on]:text-foreground",
                )}
              >
                <span style={{ color: c.color }}>
                  <CategoryIcon icon={c.icon} className="size-4.5" />
                </span>
                <span className="line-clamp-2">{categoryName(c)}</span>
              </ToggleGroup.Item>
            ))}
          </ToggleGroup.Root>
        )}
      </div>

      <div className="grid grid-cols-2 gap-4">
        <Field id="tx-date" label={t("Date")}>
          <Input id="tx-date" type="date" value={txDate} onChange={(e) => e.target.value && setTxDate(e.target.value)} />
        </Field>
        <Field id="tx-method" label={t("Moyen de paiement")}>
          <Select value={method} onValueChange={(v) => setMethod(v as PaymentMethod | typeof NO_METHOD)}>
            <SelectTrigger id="tx-method">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={NO_METHOD}>{t("Non précisé")}</SelectItem>
              {PAYMENT_METHODS.map((m) => (
                <SelectItem key={m} value={m}>
                  {t(PAYMENT_LABELS[m])}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
      </div>

      <Field id="tx-note" label={t("Note (facultatif)")}>
        <Input id="tx-note" maxLength={200} placeholder={t("Ex. Marché, déjeuner…")} value={note} onChange={(e) => setNote(e.target.value)} />
      </Field>

      <div className="flex items-center gap-2">
        <Button type="submit" className="flex-1">
          {editing ? t("Enregistrer") : t("Ajouter")}
          <kbd className="ml-1 hidden rounded border border-brand-foreground/30 px-1 text-xs font-normal sm:inline">{t("Entrée")}</kbd>
        </Button>
        {editing && onCancelEdit ? (
          <Button type="button" variant="outline" onClick={onCancelEdit}>
            {t("Annuler")}
          </Button>
        ) : null}
      </div>
      <p aria-live="polite" className="min-h-4 text-sm text-positive">
        {lastAdded}
      </p>
    </form>
  );
}
