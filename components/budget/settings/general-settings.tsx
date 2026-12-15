"use client";

import * as React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { formatNumber, parseAmount } from "@/lib/format";
import { settingsSchema, type Settings } from "@/lib/schemas/budget";
import { useBudgetStore } from "@/lib/stores/budget-store";
import { t } from "@/lib/i18n";

type Errors = Partial<Record<"monthlyBudget" | "monthlyIncome" | "savingsGoalPct", string>>;

const show = (n: number | undefined) => (n === undefined ? "" : formatNumber(n, { minDecimals: 0 }));

export function GeneralSettings() {
  const settings = useBudgetStore((s) => s.settings)!;
  const saveSettings = useBudgetStore((s) => s.saveSettings);
  const [budget, setBudget] = React.useState(show(settings.monthlyBudget));
  const [income, setIncome] = React.useState(show(settings.monthlyIncome));
  const [goal, setGoal] = React.useState(show(settings.savingsGoalPct));
  const [errors, setErrors] = React.useState<Errors>({});
  const [saved, setSaved] = React.useState(false);

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const candidate: Settings = {
      ...settings,
      monthlyBudget: parseAmount(budget) ?? Number.NaN,
      monthlyIncome: parseAmount(income) ?? Number.NaN,
      savingsGoalPct: goal.trim() === "" ? undefined : (parseAmount(goal) ?? Number.NaN),
    };
    const parsed = settingsSchema.safeParse(candidate);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof Errors;
        next[key] ??= Number.isNaN(candidate[key] as number) ? "Nombre attendu" : issue.message;
      }
      setErrors(next);
      setSaved(false);
      return;
    }
    setErrors({});
    saveSettings(parsed.data);
    setSaved(true);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Budget et revenus")}</CardTitle>
        <CardDescription>{t("Le revenu sert au taux d'épargne quand aucun revenu n'est saisi pour le mois.")}</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} noValidate className="grid max-w-2xl gap-4 sm:grid-cols-3">
          <Field id="set-budget" label={t("Budget mensuel (MAD)")} error={errors.monthlyBudget}>
            <Input id="set-budget" inputMode="decimal" value={budget} onChange={(e) => { setBudget(e.target.value); setSaved(false); }} aria-invalid={Boolean(errors.monthlyBudget)} />
          </Field>
          <Field id="set-income" label={t("Revenu mensuel net (MAD)")} error={errors.monthlyIncome}>
            <Input id="set-income" inputMode="decimal" value={income} onChange={(e) => { setIncome(e.target.value); setSaved(false); }} aria-invalid={Boolean(errors.monthlyIncome)} />
          </Field>
          <Field id="set-goal" label={t("Objectif d'épargne (%)")} error={errors.savingsGoalPct} hint={t("Facultatif")}>
            <Input id="set-goal" inputMode="decimal" value={goal} onChange={(e) => { setGoal(e.target.value); setSaved(false); }} aria-invalid={Boolean(errors.savingsGoalPct)} />
          </Field>
          <div className="flex items-center gap-4 sm:col-span-3">
            <Button type="submit">{t("Enregistrer")}</Button>
            <span aria-live="polite" className="text-sm text-positive">{saved ? t("Enregistré.") : ""}</span>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
