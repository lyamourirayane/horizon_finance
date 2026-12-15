"use client";

import * as React from "react";
import { Collapsible } from "radix-ui";
import { ChevronDown } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { NumberInput } from "@/components/ui/number-input";
import { Segmented } from "@/components/ui/segmented";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import type { LoanType } from "@/config/presets";
import { formatMAD } from "@/lib/format";
import { LOAN_LIMITS, feesAmount, type LoanForm } from "@/lib/simulators/loan-params";
import { t } from "@/lib/i18n";

type Update = <K extends keyof LoanForm>(key: K, value: LoanForm[K]) => void;
type Errors = Partial<Record<keyof LoanForm, string | null>>;

export function LoanInputs({ form, update, onTypeChange }: { form: LoanForm; update: Update; onTypeChange: (type: LoanType) => void }) {
  const [errors, setErrors] = React.useState<Errors>({});
  const err = (key: keyof LoanForm) => (e: string | null) => setErrors((prev) => (prev[key] === e ? prev : { ...prev, [key]: e }));
  const years = form.durationUnit === "years";
  const durationValue = years ? form.months / 12 : form.months;
  const maxDuration = years ? LOAN_LIMITS.months.max / 12 : LOAN_LIMITS.months.max;
  const fees = feesAmount(form);
  const feesTooHigh = fees >= form.amount;

  return (
    <Card>
      <CardContent className="space-y-8 p-6">
        <section className="space-y-4" aria-labelledby="sec-pret">
          <h2 id="sec-pret" className="text-base font-medium">{t("Votre prêt")}</h2>
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{t("Type de crédit")}</p>
            <Segmented
              label={t("Type de crédit")}
              value={form.loanType}
              onValueChange={onTypeChange}
              className="w-full"
              options={[
                { value: "immobilier", label: "Immobilier" },
                { value: "consommation", label: "Consommation" },
                { value: "auto", label: "Auto" },
              ]}
            />
            <p className="text-xs text-muted-foreground">{t("Le type ne change que les valeurs par défaut (indicatives).")}</p>
          </div>

          <Field id="loan-amount" label={t("Montant emprunté")} error={errors.amount}>
            <NumberInput id="loan-amount" suffix="MAD" decimals={0} value={form.amount} min={LOAN_LIMITS.amount.min} max={LOAN_LIMITS.amount.max} onValueChange={(v) => update("amount", v)} onErrorChange={err("amount")} />
          </Field>

          <Field
            id="loan-down"
            label={t("Apport personnel (optionnel)")}
            error={errors.downPayment}
            hint={form.downPayment > 0 ? t("Prix total du bien : {amount}", { amount: formatMAD(form.amount + form.downPayment, { decimals: 0 }) }) : undefined}
          >
            <NumberInput id="loan-down" suffix="MAD" decimals={0} value={form.downPayment} min={LOAN_LIMITS.downPayment.min} max={LOAN_LIMITS.downPayment.max} onValueChange={(v) => update("downPayment", v)} onErrorChange={err("downPayment")} />
          </Field>

          <Field id="loan-duration" label={t("Durée")} error={errors.months}>
            <div className="flex items-center gap-2">
              <NumberInput
                id="loan-duration"
                integer
                decimals={0}
                suffix={years ? "ans" : "mois"}
                value={durationValue}
                min={1}
                max={maxDuration}
                onValueChange={(v) => update("months", years ? v * 12 : v)}
                onErrorChange={err("months")}
              />
              <Segmented
                label={t("Unité de durée")}
                value={form.durationUnit}
                onValueChange={(u) => {
                  // Passage en années : arrondi à l'année la plus proche (au moins 1).
                  if (u === "years") update("months", Math.max(12, Math.round(form.months / 12) * 12));
                  update("durationUnit", u);
                }}
                className="shrink-0"
                options={[
                  { value: "years", label: "Ans" },
                  { value: "months", label: "Mois" },
                ]}
              />
            </div>
          </Field>

          <Field id="loan-rate" label={t("Taux nominal annuel")} error={errors.ratePct}>
            <div className="flex items-center gap-4">
              <Slider aria-label={t("Taux nominal annuel")} min={0} max={15} step={0.05} value={[Math.min(form.ratePct, 15)]} onValueChange={([v]) => update("ratePct", Math.round(v * 100) / 100)} />
              <NumberInput id="loan-rate" className="w-28" suffix="%" value={form.ratePct} min={LOAN_LIMITS.rate.min} max={LOAN_LIMITS.rate.max} onValueChange={(v) => update("ratePct", v)} onErrorChange={err("ratePct")} />
            </div>
          </Field>
        </section>

        <section className="space-y-4" aria-labelledby="sec-frais">
          <h2 id="sec-frais" className="text-base font-medium">{t("Frais et assurance")}</h2>
          <Field
            id="loan-fees"
            label={t("Frais de dossier")}
            error={errors.fees ?? (feesTooHigh ? "Les frais doivent être inférieurs au montant emprunté" : null)}
            hint={form.feesUnit === "pct" ? t("Soit {amount}", { amount: formatMAD(fees, { decimals: 0 }) }) : undefined}
          >
            <div className="flex items-center gap-2">
              <NumberInput
                id="loan-fees"
                suffix={form.feesUnit === "pct" ? "%" : "MAD"}
                value={form.fees}
                min={0}
                max={form.feesUnit === "pct" ? LOAN_LIMITS.feesPct.max : LOAN_LIMITS.feesMad.max}
                onValueChange={(v) => update("fees", v)}
                onErrorChange={err("fees")}
              />
              <Segmented
                label={t("Unité des frais")}
                value={form.feesUnit}
                onValueChange={(u) => {
                  // Conversion pour garder le même montant.
                  update("fees", u === "pct" ? Math.round((fees / form.amount) * 10000) / 100 : Math.round(fees));
                  update("feesUnit", u);
                }}
                className="shrink-0"
                options={[
                  { value: "pct", label: "%" },
                  { value: "mad", label: "MAD" },
                ]}
              />
            </div>
          </Field>

          <Field id="loan-insurance" label={t("Assurance emprunteur (taux annuel)")} error={errors.insurancePct}>
            <NumberInput id="loan-insurance" suffix="%/an" decimals={3} value={form.insurancePct} min={LOAN_LIMITS.insurance.min} max={LOAN_LIMITS.insurance.max} onValueChange={(v) => update("insurancePct", v)} onErrorChange={err("insurancePct")} />
          </Field>
          <div className="space-y-2">
            <p className="text-sm font-medium text-muted-foreground">{t("Assurance calculée sur")}</p>
            <Segmented
              label={t("Base de calcul de l'assurance")}
              value={form.insuranceBase}
              onValueChange={(v) => update("insuranceBase", v)}
              className="w-full"
              options={[
                { value: "initial", label: "Capital initial" },
                { value: "remaining", label: "Capital restant dû" },
              ]}
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="loan-vat-on" className="text-base">{t("TVA sur les intérêts")}</label>
              <Switch id="loan-vat-on" checked={form.vatEnabled} onCheckedChange={(v) => update("vatEnabled", v)} />
            </div>
            {form.vatEnabled ? (
              <Field id="loan-vat" label={t("Taux de TVA")} error={errors.vatPct} hint={t("10 % au Maroc, appliqués aux intérêts de chaque échéance.")}>
                <NumberInput id="loan-vat" suffix="%" value={form.vatPct} min={LOAN_LIMITS.vat.min} max={LOAN_LIMITS.vat.max} onValueChange={(v) => update("vatPct", v)} onErrorChange={err("vatPct")} />
              </Field>
            ) : null}
          </div>
        </section>

        <section className="space-y-4" aria-labelledby="sec-revenu">
          <h2 id="sec-revenu" className="text-base font-medium">{t("Capacité d'emprunt")}</h2>
          <Field id="loan-income" label={t("Revenu mensuel net (optionnel)")} error={errors.income} hint={t("Pour calculer votre taux d'endettement (seuil usuel : 40 %).")}>
            <NumberInput id="loan-income" suffix="MAD" decimals={0} value={form.income} min={LOAN_LIMITS.income.min} max={LOAN_LIMITS.income.max} onValueChange={(v) => update("income", v)} onErrorChange={err("income")} />
          </Field>
        </section>

        <Collapsible.Root className="border-t pt-4" defaultOpen={form.deferralEnabled}>
          <Collapsible.Trigger className="group flex w-full items-center justify-between rounded-md text-base font-medium">
            {t("Différé de remboursement")}
            <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
          </Collapsible.Trigger>
          <Collapsible.Content className="space-y-4 pt-4">
            <div className="flex items-center justify-between gap-4">
              <label htmlFor="loan-deferral-on" className="text-base">{t("Activer un différé")}</label>
              <Switch id="loan-deferral-on" checked={form.deferralEnabled} onCheckedChange={(v) => update("deferralEnabled", v)} />
            </div>
            {form.deferralEnabled ? (
              <>
                <Field id="loan-deferral" label={t("Durée du différé (incluse dans la durée totale)")} error={errors.deferralMonths ?? (form.deferralMonths >= form.months ? "Le différé doit être plus court que la durée" : null)}>
                  <NumberInput id="loan-deferral" integer decimals={0} suffix={t("mois")} value={form.deferralMonths} min={LOAN_LIMITS.deferral.min} max={Math.min(LOAN_LIMITS.deferral.max, form.months - 1)} onValueChange={(v) => update("deferralMonths", v)} onErrorChange={err("deferralMonths")} />
                </Field>
                <Segmented
                  label={t("Type de différé")}
                  value={form.deferralType}
                  onValueChange={(v) => update("deferralType", v)}
                  className="w-full"
                  options={[
                    { value: "partial", label: "Partiel" },
                    { value: "total", label: "Total" },
                  ]}
                />
                <p className="text-xs text-muted-foreground">
                  {form.deferralType === "partial"
                    ? t("Partiel : vous ne payez que les intérêts (et l'assurance), le capital ne baisse pas.")
                    : t("Total : vous ne payez que l'assurance, les intérêts s'ajoutent au capital (capitalisation).")}
                </p>
              </>
            ) : null}
          </Collapsible.Content>
        </Collapsible.Root>
      </CardContent>
    </Card>
  );
}
