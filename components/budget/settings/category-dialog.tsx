"use client";

import * as React from "react";
import { ToggleGroup } from "radix-ui";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CATEGORY_COLORS, categoryName } from "@/config/presets";
import { formatNumber, parseAmount } from "@/lib/format";
import { createId } from "@/lib/id";
import { categorySchema, firstIssue, TYPE_LABELS, type Category, type TransactionType } from "@/lib/schemas/budget";
import { cn } from "@/lib/utils";
import { CategoryIcon, ICON_KEYS } from "../category-icon";
import { t } from "@/lib/i18n";

export function CategoryDialog({
  open,
  onOpenChange,
  category,
  type,
  onSave,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Catégorie à modifier, ou null pour en créer une du type donné. */
  category: Category | null;
  type: TransactionType;
  onSave: (category: Category) => void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg">
        {open ? <CategoryForm key={category?.id ?? `new-${type}`} category={category} type={type} onSave={onSave} onCancel={() => onOpenChange(false)} /> : null}
      </DialogContent>
    </Dialog>
  );
}

function CategoryForm({ category, type, onSave, onCancel }: { category: Category | null; type: TransactionType; onSave: (c: Category) => void; onCancel: () => void }) {
  const [name, setName] = React.useState(category ? categoryName(category) : "");
  const [icon, setIcon] = React.useState(category?.icon ?? "ellipsis");
  const [color, setColor] = React.useState(category?.color ?? CATEGORY_COLORS[0]);
  const [budget, setBudget] = React.useState(category?.monthlyBudget ? formatNumber(category.monthlyBudget, { minDecimals: 0 }) : "");
  const [error, setError] = React.useState<string | null>(null);
  const catType = category?.type ?? type;

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const b = budget.trim() === "" ? undefined : (parseAmount(budget) ?? Number.NaN);
    const parsed = categorySchema.safeParse({
      id: category?.id ?? createId(),
      name,
      icon,
      color,
      type: catType,
      monthlyBudget: catType === "expense" ? b : undefined,
      archived: category?.archived ?? false,
    });
    if (!parsed.success) return setError(Number.isNaN(b) ? "Budget : nombre attendu" : firstIssue(parsed.error));
    onSave(parsed.data);
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      <DialogHeader>
        <DialogTitle>{category ? t("Modifier la catégorie") : t("Nouvelle catégorie")}</DialogTitle>
        <DialogDescription>{t("Type : {type}", { type: t(TYPE_LABELS[catType]) })}</DialogDescription>
      </DialogHeader>
      <Field id="cat-name" label={t("Nom")} error={error}>
        <Input id="cat-name" autoFocus maxLength={40} value={name} onChange={(e) => setName(e.target.value)} />
      </Field>
      {catType === "expense" ? (
        <Field id="cat-budget" label={t("Budget mensuel (MAD)")} hint={t("Facultatif : affiche une barre de progression pour cette catégorie.")}>
          <Input id="cat-budget" inputMode="decimal" value={budget} onChange={(e) => setBudget(e.target.value)} />
        </Field>
      ) : null}
      <div className="space-y-2">
        <Label id="cat-color-label">{t("Couleur")}</Label>
        <ToggleGroup.Root type="single" value={color} onValueChange={(v) => v && setColor(v)} aria-labelledby="cat-color-label" className="flex flex-wrap gap-2">
          {CATEGORY_COLORS.map((c) => (
            <ToggleGroup.Item
              key={c}
              value={c}
              aria-label={c}
              className="size-7 rounded-full border-2 border-transparent ring-offset-2 ring-offset-background data-[state=on]:ring-2 data-[state=on]:ring-foreground"
              style={{ backgroundColor: c }}
            />
          ))}
        </ToggleGroup.Root>
      </div>
      <div className="space-y-2">
        <Label id="cat-icon-label">{t("Icône")}</Label>
        <ToggleGroup.Root type="single" value={icon} onValueChange={(v) => v && setIcon(v)} aria-labelledby="cat-icon-label" className="grid max-h-40 grid-cols-8 gap-1 overflow-y-auto rounded-lg border p-2">
          {ICON_KEYS.map((k) => (
            <ToggleGroup.Item
              key={k}
              value={k}
              aria-label={k}
              className={cn("flex aspect-square items-center justify-center rounded-md text-muted-foreground hover:bg-accent", "data-[state=on]:bg-brand-soft data-[state=on]:text-foreground")}
              style={k === icon ? { color } : undefined}
            >
              <CategoryIcon icon={k} />
            </ToggleGroup.Item>
          ))}
        </ToggleGroup.Root>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onCancel}>
          {t("Annuler")}
        </Button>
        <Button type="submit">{t("Enregistrer")}</Button>
      </DialogFooter>
    </form>
  );
}
