"use client";

import * as React from "react";
import { Collapsible } from "radix-ui";
import { ChevronDown, Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { CUSTOM_REFERENCE_ID, INVESTMENT_REFERENCES } from "@/config/presets";
import { formatNumber, formatPercent } from "@/lib/format";
import { fisherRealRate } from "@/lib/finance/compound";
import { LIMITS, matchReference, type InvestmentForm } from "@/lib/simulators/investment-params";
import { cn } from "@/lib/utils";

type Update = <K extends keyof InvestmentForm>(key: K, value: InvestmentForm[K]) => void;
type Errors = Partial<Record<keyof InvestmentForm, string | null>>;

export function InvestmentInputs({ form, update, onPatch }: { form: InvestmentForm; update: Update; onPatch: (patch: Partial<InvestmentForm>) => void }) {
  const [errors, setErrors] = React.useState<Errors>({});
  const rateRef = React.useRef<HTMLInputElement>(null);
  const err = (key: keyof InvestmentForm) => (e: string | null) => setErrors((prev) => (prev[key] === e ? prev : { ...prev, [key]: e }));
  const periodLabel = form.contributionFrequency === "monthly" ? "mois" : "année";

  return (
    <Card>
      <CardContent className="space-y-7 p-5">
        {/* Épargne */}
        <section className="space-y-4" aria-labelledby="sec-epargne">
          <h2 id="sec-epargne" className="text-sm font-medium">Votre épargne</h2>
          <Field id="inv-capital" label="Capital initial" error={errors.initialCapital}>
            <NumberInput id="inv-capital" suffix="MAD" value={form.initialCapital} min={LIMITS.amount.min} max={LIMITS.amount.max} onValueChange={(v) => update("initialCapital", v)} onErrorChange={err("initialCapital")} />
          </Field>
          <Field id="inv-contribution" label="Versement" error={errors.contribution}>
            <div className="flex flex-col gap-2 sm:flex-row lg:flex-col xl:flex-row">
              <NumberInput id="inv-contribution" suffix="MAD" value={form.contribution} min={LIMITS.amount.min} max={LIMITS.amount.max} onValueChange={(v) => update("contribution", v)} onErrorChange={err("contribution")} />
              <Segmented
                label="Fréquence des versements"
                value={form.contributionFrequency}
                onValueChange={(v) => update("contributionFrequency", v)}
                className="shrink-0"
                options={[
                  { value: "monthly", label: "Par mois" },
                  { value: "annual", label: "Par an" },
                ]}
              />
            </div>
          </Field>
          <div className="space-y-1.5">
            <p id="inv-timing-label" className="text-xs font-medium text-muted-foreground">Moment du versement</p>
            <Segmented
              label="Moment du versement"
              value={form.timing}
              onValueChange={(v) => update("timing", v)}
              className="w-full"
              options={[
                { value: "start", label: `Début de ${periodLabel}` },
                { value: "end", label: `Fin de ${periodLabel}` },
              ]}
            />
          </div>
          <Field id="inv-years" label="Durée" error={errors.years}>
            <div className="flex items-center gap-3">
              <Slider
                aria-label="Durée en années"
                min={LIMITS.years.min}
                max={LIMITS.years.max}
                step={1}
                value={[form.years]}
                onValueChange={([v]) => update("years", v)}
              />
              <NumberInput id="inv-years" className="w-24" suffix="ans" integer decimals={0} value={form.years} min={LIMITS.years.min} max={LIMITS.years.max} onValueChange={(v) => update("years", v)} onErrorChange={err("years")} />
            </div>
          </Field>
        </section>

        {/* Rendement */}
        <section className="space-y-4" aria-labelledby="sec-rendement">
          <h2 id="sec-rendement" className="text-sm font-medium">Rendement</h2>
          <Field id="inv-rate" label="Taux d'intérêt annuel moyen" error={errors.ratePct}>
            <NumberInput
              id="inv-rate"
              ref={rateRef}
              suffix="%"
              value={form.ratePct}
              min={LIMITS.rate.min}
              max={LIMITS.rate.max}
              onValueChange={(v) => onPatch({ ratePct: v, referenceId: matchReference(v) })}
              onErrorChange={err("ratePct")}
            />
          </Field>
          <div className="space-y-2">
            <p className="text-xs font-medium text-muted-foreground" id="inv-refs-label">Références</p>
            <div role="group" aria-labelledby="inv-refs-label" className="flex flex-wrap gap-1.5">
              {INVESTMENT_REFERENCES.map((r) => (
                <Tooltip key={r.id}>
                  <TooltipTrigger asChild>
                    <button
                      type="button"
                      aria-pressed={form.referenceId === r.id}
                      onClick={() => onPatch({ ratePct: r.taux, referenceId: r.id })}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs transition-colors hover:bg-accent",
                        form.referenceId === r.id && "border-brand bg-brand-soft font-medium text-foreground",
                      )}
                    >
                      {r.label}
                      <span className="text-muted-foreground tabular">{formatNumber(r.taux, { decimals: 2, minDecimals: 0 })} %</span>
                    </button>
                  </TooltipTrigger>
                  <TooltipContent className="max-w-64 space-y-1">
                    <p>{r.description}</p>
                    <p className="text-muted-foreground">Source : {r.source}</p>
                  </TooltipContent>
                </Tooltip>
              ))}
              <button
                type="button"
                aria-pressed={form.referenceId === CUSTOM_REFERENCE_ID}
                onClick={() => {
                  onPatch({ referenceId: CUSTOM_REFERENCE_ID });
                  rateRef.current?.focus();
                }}
                className={cn(
                  "rounded-md border px-2.5 py-1 text-xs transition-colors hover:bg-accent",
                  form.referenceId === CUSTOM_REFERENCE_ID && "border-brand bg-brand-soft font-medium text-foreground",
                )}
              >
                Personnalisé
              </button>
            </div>
            <p className="flex items-start gap-1.5 text-[11px] text-muted-foreground">
              <Info className="mt-px size-3 shrink-0" aria-hidden="true" />
              Rendements passés indicatifs, non garantis. Taux nominaux, avant impôts et frais.
            </p>
          </div>
        </section>

        {/* Inflation */}
        <section className="space-y-4" aria-labelledby="sec-inflation">
          <div className="flex items-center justify-between gap-3">
            <h2 id="sec-inflation" className="text-sm font-medium">
              <label htmlFor="inv-adjust">Ajuster à l&apos;inflation</label>
            </h2>
            <Switch id="inv-adjust" checked={form.adjustInflation} onCheckedChange={(v) => update("adjustInflation", v)} />
          </div>
          {form.adjustInflation ? (
            <Field
              id="inv-inflation"
              label="Inflation annuelle"
              error={errors.inflationPct}
              hint={`Taux réel (Fisher) : ${formatPercent(fisherRealRate(form.ratePct / 100, form.inflationPct / 100))}`}
            >
              <NumberInput id="inv-inflation" suffix="%" value={form.inflationPct} min={LIMITS.inflation.min} max={LIMITS.inflation.max} onValueChange={(v) => update("inflationPct", v)} onErrorChange={err("inflationPct")} />
            </Field>
          ) : (
            <p className="text-xs text-muted-foreground">Les montants sont affichés en MAD courants, sans correction du pouvoir d&apos;achat.</p>
          )}
        </section>

        {/* Avancé */}
        <Collapsible.Root className="border-t pt-4">
          <Collapsible.Trigger className="group flex w-full items-center justify-between rounded-md text-sm font-medium">
            Options avancées
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
          </Collapsible.Trigger>
          <Collapsible.Content className="space-y-4 pt-4">
            <Field id="inv-growth" label="Augmentation annuelle des versements" error={errors.contributionGrowthPct} hint="Ex. 3 % : vos versements suivent vos hausses de salaire.">
              <NumberInput id="inv-growth" suffix="%/an" value={form.contributionGrowthPct} min={LIMITS.growth.min} max={LIMITS.growth.max} onValueChange={(v) => update("contributionGrowthPct", v)} onErrorChange={err("contributionGrowthPct")} />
            </Field>
            <div className="space-y-1.5">
              <p className="text-xs font-medium text-muted-foreground">Capitalisation des intérêts</p>
              <Segmented
                label="Capitalisation des intérêts"
                value={form.compounding}
                onValueChange={(v) => update("compounding", v)}
                className="w-full"
                options={[
                  { value: "monthly", label: "Mensuelle" },
                  { value: "annual", label: "Annuelle" },
                ]}
              />
            </div>
            {form.compounding === "monthly" ? (
              <div className="space-y-1.5">
                <p className="text-xs font-medium text-muted-foreground">Taux mensuel</p>
                <Segmented
                  label="Convention du taux mensuel"
                  value={form.rateConvention}
                  onValueChange={(v) => update("rateConvention", v)}
                  className="w-full"
                  options={[
                    { value: "actuarial", label: "Actuariel" },
                    { value: "proportional", label: "Proportionnel" },
                  ]}
                />
                <p className="text-[11px] text-muted-foreground tabular">
                  {form.rateConvention === "actuarial"
                    ? `(1 + r)^(1/12) − 1 = ${formatPercent(Math.pow(1 + form.ratePct / 100, 1 / 12) - 1, { decimals: 3 })} par mois : l'année rapporte exactement ${formatPercent(form.ratePct / 100)}.`
                    : `r / 12 = ${formatPercent(form.ratePct / 1200, { decimals: 3 })} par mois, soit ${formatPercent(Math.pow(1 + form.ratePct / 1200, 12) - 1)} effectifs par an : surestime le résultat.`}
                </p>
              </div>
            ) : null}
          </Collapsible.Content>
        </Collapsible.Root>
      </CardContent>
    </Card>
  );
}
