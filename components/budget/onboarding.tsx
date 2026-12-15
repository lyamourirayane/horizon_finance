"use client";

import * as React from "react";
import { Check, Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { DEFAULT_CATEGORIES, DEFAULT_SETTINGS, TYPE_ORDER } from "@/config/presets";
import { formatMAD, formatPercent, parseAmount } from "@/lib/format";
import { firstIssue, settingsSchema } from "@/lib/schemas/budget";
import { useBudgetStore } from "@/lib/stores/budget-store";
import { cn } from "@/lib/utils";
import { CategoryBadge } from "./category-icon";

const STEPS = ["Revenu", "Budget", "Catégories"] as const;
const GROUP_TITLES = { expense: "Dépenses", investment: "Investissements", income: "Revenus" } as const;

/** Premier lancement : revenu → budget → catégories. */
export function Onboarding() {
  const completeOnboarding = useBudgetStore((s) => s.completeOnboarding);
  const loadDemo = useBudgetStore((s) => s.loadDemo);
  const [step, setStep] = React.useState(0);
  const [income, setIncome] = React.useState("");
  const [budget, setBudget] = React.useState("");
  const [goal, setGoal] = React.useState(String(DEFAULT_SETTINGS.savingsGoalPct ?? 20));
  const [enabled, setEnabled] = React.useState<Set<string>>(() => new Set(DEFAULT_CATEGORIES.map((c) => c.id)));
  const [error, setError] = React.useState<string | null>(null);
  const headingRef = React.useRef<HTMLHeadingElement>(null);

  const incomeValue = parseAmount(income);
  const budgetValue = parseAmount(budget);

  function next(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (step === 0) {
      if (incomeValue === null || incomeValue < 0) return setError("Indiquez un revenu mensuel (0 si variable).");
      if (!budget && incomeValue > 0) setBudget(String(Math.round((incomeValue * 0.7) / 100) * 100));
      return setStep(1);
    }
    if (step === 1) {
      if (budgetValue === null || budgetValue < 0) return setError("Indiquez un budget mensuel de dépenses.");
      const g = parseAmount(goal);
      if (g === null || g < 0 || g > 100) return setError("L'objectif d'épargne doit être entre 0 et 100 %.");
      return setStep(2);
    }
    if (enabled.size === 0) return setError("Gardez au moins une catégorie.");
    const parsed = settingsSchema.safeParse({
      currency: "MAD",
      monthlyIncome: incomeValue,
      monthlyBudget: budgetValue,
      weekStartsOn: 1,
      savingsGoalPct: parseAmount(goal) ?? undefined,
    });
    if (!parsed.success) return setError(firstIssue(parsed.error));
    void completeOnboarding(parsed.data, [...enabled]);
  }

  function toggle(id: string) {
    setEnabled((prev) => {
      const nextSet = new Set(prev);
      if (nextSet.has(id)) nextSet.delete(id);
      else nextSet.add(id);
      return nextSet;
    });
  }

  return (
    <div className="mx-auto max-w-xl py-4 sm:py-10">
      <ol className="mb-8 flex items-center gap-2 text-sm" aria-label="Étapes">
        {STEPS.map((label, i) => (
          <li key={label} className="flex flex-1 flex-col gap-2" aria-current={i === step ? "step" : undefined}>
            <span className={cn("h-1 rounded-full", i <= step ? "bg-brand" : "bg-muted")} />
            <span className={i === step ? "font-medium text-foreground" : "text-muted-foreground"}>
              {i + 1}. {label}
            </span>
          </li>
        ))}
      </ol>

      <form onSubmit={next} className="space-y-6" noValidate>
        {step === 0 && (
          <section className="space-y-6">
            <Header ref={headingRef} title="Bienvenue sur Horizon" text="Commençons par votre revenu mensuel net. Il sert au calcul du taux d'épargne quand aucun revenu n'est saisi." />
            <Field id="ob-income" label="Revenu mensuel net (MAD)" error={error}>
              <Input id="ob-income" inputMode="decimal" autoFocus placeholder="15 000" value={income} onChange={(e) => setIncome(e.target.value)} aria-invalid={Boolean(error)} />
            </Field>
          </section>
        )}
        {step === 1 && (
          <section className="space-y-6">
            <Header ref={headingRef} title="Votre budget de dépenses" text="Le plafond mensuel de vos dépenses de consommation (hors investissements)." />
            <Field id="ob-budget" label="Budget mensuel (MAD)" error={error} hint={incomeValue ? `Soit ${formatPercent((budgetValue ?? 0) / incomeValue, { decimals: 0 })} de votre revenu de ${formatMAD(incomeValue, { decimals: 0 })}.` : undefined}>
              <Input id="ob-budget" inputMode="decimal" autoFocus value={budget} onChange={(e) => setBudget(e.target.value)} aria-invalid={Boolean(error)} />
            </Field>
            <Field id="ob-goal" label="Objectif d'épargne (% du revenu)" hint="Facultatif. Affiché à côté de votre taux d'épargne.">
              <Input id="ob-goal" inputMode="decimal" value={goal} onChange={(e) => setGoal(e.target.value)} />
            </Field>
          </section>
        )}
        {step === 2 && (
          <section className="space-y-6">
            <Header ref={headingRef} title="Vos catégories" text="Décochez celles qui ne vous concernent pas. Vous pourrez les modifier à tout moment dans les paramètres." />
            {TYPE_ORDER.map((type) => (
              <fieldset key={type} className="space-y-2">
                <legend className="mb-2 text-sm font-medium text-muted-foreground">{GROUP_TITLES[type]}</legend>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {DEFAULT_CATEGORIES.filter((c) => c.type === type).map((c) => {
                    const on = enabled.has(c.id);
                    return (
                      <button
                        key={c.id}
                        type="button"
                        role="checkbox"
                        aria-checked={on}
                        onClick={() => toggle(c.id)}
                        className={cn(
                          "flex items-center gap-4 rounded-lg border px-4 py-2 text-left text-base transition-colors",
                          on ? "border-foreground/25 bg-card" : "bg-transparent text-muted-foreground opacity-70",
                        )}
                      >
                        <CategoryBadge icon={c.icon} color={c.color} />
                        <span className="flex-1">{c.name}</span>
                        <span className={cn("flex size-4 items-center justify-center rounded border", on && "border-brand bg-brand text-brand-foreground")}>
                          {on ? <Check className="size-3" aria-hidden="true" /> : null}
                        </span>
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            ))}
            {error ? <p role="alert" className="text-sm text-negative">{error}</p> : null}
          </section>
        )}

        <div className="flex items-center justify-between gap-4 border-t pt-6">
          {step > 0 ? (
            <Button type="button" variant="ghost" onClick={() => { setError(null); setStep(step - 1); }}>
              Précédent
            </Button>
          ) : (
            <Button type="button" variant="link" className="px-0" onClick={() => void loadDemo()}>
              <Sparkles aria-hidden="true" />
              Explorer avec des données de démo
            </Button>
          )}
          <Button type="submit">{step === STEPS.length - 1 ? "Commencer" : "Continuer"}</Button>
        </div>
      </form>
    </div>
  );
}

const Header = React.forwardRef<HTMLHeadingElement, { title: string; text: string }>(function Header({ title, text }, ref) {
  return (
    <div className="space-y-2">
      <h1 ref={ref} tabIndex={-1} className="text-xl font-semibold tracking-tight outline-none">
        {title}
      </h1>
      <p className="text-base text-muted-foreground">{text}</p>
    </div>
  );
});
