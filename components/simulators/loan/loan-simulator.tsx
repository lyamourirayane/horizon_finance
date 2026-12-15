"use client";

import * as React from "react";
import { Collapsible } from "radix-ui";
import { addMonths, startOfMonth } from "date-fns";
import { AlertTriangle, ChevronDown, ChevronLeft, ChevronRight, Download, RotateCcw } from "lucide-react";
import { LoanCostDonut, LoanScheduleChart, type CostSlice } from "@/components/charts/loan-charts";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Field } from "@/components/ui/field";
import { Kpi } from "@/components/ui/kpi";
import { NumberInput } from "@/components/ui/number-input";
import { Segmented } from "@/components/ui/segmented";
import { Switch } from "@/components/ui/switch";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import type { LoanType } from "@/config/presets";
import { CSV_BOM, toCSV } from "@/lib/csv";
import { downloadFile } from "@/lib/download";
import { DEBT_RATIO_LIMIT, debtRatio, earlyRepaymentImpact, summarizeLoan, type LoanSummary, type ScheduleRow } from "@/lib/finance/loan";
import { formatDate, formatMAD, formatNumber, formatPercent, toISODate } from "@/lib/format";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import {
  DEFAULT_LOAN_FORM, LOAN_LIMITS, deferralOf, formFromPreset, loanFormSchema, toEarlyRepayment, toLoanParams, type LoanForm,
} from "@/lib/simulators/loan-params";
import { cn } from "@/lib/utils";
import { LoanInputs } from "./loan-inputs";
import { t, tn } from "@/lib/i18n";

const mad = (n: number) => formatMAD(n, { decimals: 2 });
const mad0 = (n: number) => formatMAD(n, { decimals: 0 });
/** Cellules du tableau : sans « MAD » (indiqué dans l'en-tête) pour rester compact. */
const cell = (n: number) => formatNumber(n, { decimals: 2, minDecimals: 2 });

function durationLabel(months: number): string {
  const y = Math.floor(months / 12);
  const m = months % 12;
  const parts = [y ? tn(y, "{n} an", "{n} ans") : "", m ? t("{n} mois", { n: m }) : ""].filter(Boolean);
  return parts.join(` ${t("et")} `) || t("{n} mois", { n: 0 });
}

export function LoanSimulator() {
  const [form, setForm] = React.useState<LoanForm>(DEFAULT_LOAN_FORM);
  const update = React.useCallback(<K extends keyof LoanForm>(key: K, value: LoanForm[K]) => setForm((f) => ({ ...f, [key]: value })), []);
  const changeType = React.useCallback(
    (type: LoanType) => setForm((f) => formFromPreset(type, { income: f.income, durationUnit: f.durationUnit })),
    [],
  );

  const debounced = useDebouncedValue(form, 150);
  const validation = React.useMemo(() => loanFormSchema.safeParse(debounced), [debounced]);
  const params = React.useMemo(() => toLoanParams(debounced), [debounced]);
  const summary = React.useMemo(() => summarizeLoan(params), [params]);
  const early = React.useMemo(() => toEarlyRepayment(debounced), [debounced]);
  const impact = React.useMemo(() => (early ? earlyRepaymentImpact(params, early) : null), [params, early]);

  const slices: CostSlice[] = React.useMemo(
    () => [
      { key: "principal", label: "Capital", value: params.principal },
      { key: "interest", label: "Intérêts", value: summary.totalInterest },
      { key: "vat", label: "TVA sur intérêts", value: summary.totalVat },
      { key: "insurance", label: "Assurance", value: summary.totalInsurance },
      { key: "fees", label: "Frais de dossier", value: summary.fees },
    ],
    [params.principal, summary],
  );

  const ratio = debtRatio(summary.firstTotalPayment, debounced.income);
  const issue = validation.success ? null : validation.error.issues[0]?.message;
  const deferral = deferralOf(debounced);

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
      <div className="lg:sticky lg:top-20">
        <LoanInputs form={form} update={update} onTypeChange={changeType} />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button variant="ghost" size="sm" onClick={() => setForm(formFromPreset(form.loanType))}>
            <RotateCcw aria-hidden="true" /> {t("Réinitialiser")}
          </Button>
        </div>
      </div>

      <div className="min-w-0 space-y-6" aria-live="polite" aria-busy={form !== debounced}>
        {issue ? (
          <p role="alert" className="flex items-start gap-2 rounded-lg border border-negative/40 bg-negative/5 px-4 py-4 text-base text-negative">
            <AlertTriangle className="mt-1 size-4 shrink-0" aria-hidden="true" /> {t(issue)}
          </p>
        ) : null}

        <div className="grid grid-cols-2 gap-4">
          <Kpi label={t("Mensualité hors assurance")} value={mad(summary.installment)} hint={debounced.vatEnabled ? "hors assurance et TVA" : "hors assurance"} />
          <Kpi
            label={t("Mensualité totale")}
            value={mad(summary.firstTotalPayment)}
            hint={summary.totalVat > 0 || debounced.insuranceBase === "remaining" ? "1re échéance, assurance et TVA comprises (dégressive)" : "assurance comprise"}
          />
          <Kpi label={t("Coût total du crédit")} value={mad0(summary.totalCost)} hint={t("dont {amount} d'intérêts", { amount: mad0(summary.totalInterest) })} hintTone="negative" />
          <Kpi
            label={t("TAEG")}
            value={Number.isFinite(summary.taeg) ? formatPercent(summary.taeg) : "—"}
            hint={t("taux nominal {rate}", { rate: formatPercent(params.annualRate) })}
          />
        </div>

        <p className="text-sm text-muted-foreground">
          {t("Durée {duration}", { duration: durationLabel(debounced.months) })}
          {deferral ? ` ${t(debounced.deferralType === "partial" ? "dont {n} mois de différé partiel" : "dont {n} mois de différé total", { n: deferral })}` : ""} · {t("Total remboursé")}{" "}
          <span className="font-medium text-foreground tabular">{mad0(summary.totalPaid)}</span>
          {debounced.downPayment > 0 ? (
            <>
              {" "}· {t("Prix du bien")} <span className="font-medium text-foreground tabular">{mad0(debounced.amount + debounced.downPayment)}</span>{" "}
              {t("(apport {pct})", { pct: formatPercent(debounced.downPayment / (debounced.amount + debounced.downPayment), { decimals: 0 }) })}
            </>
          ) : null}
        </p>

        {ratio !== null ? <DebtRatioCard ratio={ratio} charge={summary.firstTotalPayment} income={debounced.income} /> : null}

        <LoanCostDonut slices={slices} />

        <LoanScheduleChart rows={summary.rows} />

        <EarlyRepaymentCard form={form} update={update} summary={summary} impact={impact} applied={early} deferral={deferral} />

        <AmortizationTable rows={summary.rows} />
      </div>
    </div>
  );
}

function DebtRatioCard({ ratio, charge, income }: { ratio: number; charge: number; income: number }) {
  const over = ratio > DEBT_RATIO_LIMIT;
  return (
    <Card className={cn(over && "border-negative/50")}>
      <CardContent className="space-y-4 p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-base">
            {t("Taux d'endettement")}{" "}
            <span className={cn("text-lg font-semibold tabular", over ? "text-negative" : "text-foreground")}>{formatPercent(ratio, { decimals: 1 })}</span>
          </p>
          <p className="text-sm text-muted-foreground tabular">
            {t("{charge} / {income} par mois", { charge: mad0(charge), income: mad0(income) })}
          </p>
        </div>
        <div className="relative h-2 overflow-hidden rounded-full bg-muted" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(ratio * 100)} aria-label={t("Taux d'endettement")}>
          <div className={cn("h-full rounded-full", over ? "bg-negative" : ratio > DEBT_RATIO_LIMIT * 0.85 ? "bg-warning" : "bg-brand")} style={{ width: `${Math.min(100, ratio * 100)}%` }} />
          <div className="absolute inset-y-0 w-px bg-foreground/60" style={{ left: `${DEBT_RATIO_LIMIT * 100}%` }} aria-hidden="true" />
        </div>
        {over ? (
          <p role="alert" className="flex items-start gap-2 text-base text-negative">
            <AlertTriangle className="mt-1 size-4 shrink-0" aria-hidden="true" />
            {t("Au-delà de 40 %, la plupart des banques refusent le dossier. Allongez la durée, augmentez l'apport ou réduisez le montant.")}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">{t("Sous le seuil usuel de 40 % (charges de crédit / revenu net). Pensez à ajouter vos autres crédits en cours.")}</p>
        )}
      </CardContent>
    </Card>
  );
}

function EarlyRepaymentCard({
  form, update, summary, impact, applied, deferral,
}: {
  form: LoanForm;
  update: <K extends keyof LoanForm>(key: K, value: LoanForm[K]) => void;
  summary: LoanSummary;
  impact: ReturnType<typeof earlyRepaymentImpact> | null;
  applied: ReturnType<typeof toEarlyRepayment>;
  deferral: number;
}) {
  const [errors, setErrors] = React.useState<{ amount?: string | null; month?: string | null }>({});
  return (
    <Card className="min-w-0">
      <CardHeader className="flex-row items-start justify-between gap-4">
        <div className="space-y-1">
          <CardTitle>
            <label htmlFor="early-on">{t("Remboursement anticipé")}</label>
          </CardTitle>
          <CardDescription className="text-sm">{t("Combien vous économisez en remboursant une partie plus tôt.")}</CardDescription>
        </div>
        <Switch id="early-on" checked={form.earlyEnabled} onCheckedChange={(v) => update("earlyEnabled", v)} />
      </CardHeader>
      <CardContent className="space-y-4">
        {form.earlyEnabled ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <Field id="early-amount" label={t("Montant remboursé")} error={errors.amount}>
                <NumberInput id="early-amount" suffix="MAD" decimals={0} value={form.earlyAmount} min={1} max={LOAN_LIMITS.amount.max} onValueChange={(v) => update("earlyAmount", v)} onErrorChange={(e) => setErrors((p) => ({ ...p, amount: e }))} />
              </Field>
              <Field id="early-month" label={t("Après l'échéance n°")} error={errors.month}>
                <NumberInput id="early-month" integer decimals={0} value={form.earlyAfterMonth} min={deferral + 1} max={Math.max(deferral + 1, form.months - 1)} onValueChange={(v) => update("earlyAfterMonth", v)} onErrorChange={(e) => setErrors((p) => ({ ...p, month: e }))} />
              </Field>
            </div>
            <Segmented
              label={t("Effet du remboursement anticipé")}
              value={form.earlyMode}
              onValueChange={(v) => update("earlyMode", v)}
              className="w-full"
              options={[
                { value: "reduce-duration", label: "Réduire la durée" },
                { value: "reduce-payment", label: "Réduire la mensualité" },
              ]}
            />
            {impact && applied ? (
              <dl className="grid grid-cols-2 gap-4 border-t pt-4 sm:grid-cols-[1fr_1fr_2fr]">
                <div>
                  <dt className="text-sm text-muted-foreground">{t("Intérêts économisés")}</dt>
                  <dd className="text-lg font-semibold text-positive tabular">{mad0(impact.interestSaved)}</dd>
                  {impact.costSaved > impact.interestSaved + 0.5 ? (
                    <dd className="text-xs text-muted-foreground tabular">{t("{amount} avec TVA et assurance", { amount: mad0(impact.costSaved) })}</dd>
                  ) : null}
                </div>
                {applied.mode === "reduce-duration" ? (
                  <div>
                    <dt className="text-sm text-muted-foreground">{t("Nouvelle durée")}</dt>
                    <dd className="text-lg font-semibold tabular">{durationLabel(summary.effectiveMonths - impact.monthsSaved)}</dd>
                    <dd className="text-xs text-muted-foreground">{t("{n} mois de moins", { n: impact.monthsSaved })}</dd>
                  </div>
                ) : (
                  <div>
                    <dt className="text-sm text-muted-foreground">{t("Nouvelle mensualité")}</dt>
                    <dd className="text-lg font-semibold tabular">{mad(impact.newInstallment)}</dd>
                    <dd className="text-xs text-muted-foreground tabular">{t("au lieu de {amount}, hors assurance et TVA", { amount: mad(summary.installment) })}</dd>
                  </div>
                )}
                <p className="col-span-2 self-end text-xs text-muted-foreground sm:col-span-1">
                  {t("Hors indemnités de remboursement anticipé éventuelles prévues par votre contrat.")}
                </p>
              </dl>
            ) : null}
          </>
        ) : (
          <p className="text-base text-muted-foreground">{t("Activez pour simuler un remboursement partiel en cours de prêt.")}</p>
        )}
      </CardContent>
    </Card>
  );
}

const PAGE_SIZE = 12;

function AmortizationTable({ rows }: { rows: ScheduleRow[] }) {
  const [page, setPage] = React.useState(0);
  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const hasVat = rows.some((r) => r.vat > 0);
  const hasCapitalized = rows.some((r) => r.capitalized > 0);

  // Date de référence lue à l'ouverture (événement), jamais au prérendu : 1re échéance le mois prochain.
  const [now, setNow] = React.useState<Date | null>(null);
  const dateFrom = (base: Date, n: number) => addMonths(startOfMonth(addMonths(base, 1)), n - 1);

  function exportCSV() {
    const header = ["N°", "Date", "Mensualité", "Capital", "Intérêts", "TVA", "Assurance", "Intérêts capitalisés", "Capital restant dû"].map((h) => t(h));
    const base = now ?? new Date();
    const data = rows.map((r) => [String(r.n), toISODate(dateFrom(base, r.n)), r.payment, r.principal, r.interest, r.vat, r.insurance, r.capitalized, r.remaining]);
    downloadFile(`horizon-${t("echeancier")}-${rows.length}.csv`, CSV_BOM + toCSV([header, ...data]), "text/csv");
  }

  const slice = rows.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  return (
    <Collapsible.Root className="rounded-xl border bg-card" onOpenChange={(open) => open && setNow((d) => d ?? new Date())}>
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6">
        <Collapsible.Trigger className="group flex items-center gap-2 rounded-md text-base font-medium whitespace-nowrap">
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
          {t("Tableau d'amortissement")}
          <span className="hidden font-normal text-muted-foreground sm:inline">({tn(rows.length, "{n} échéance", "{n} échéances")})</span>
        </Collapsible.Trigger>
        <Button variant="outline" size="sm" onClick={exportCSV}>
          <Download aria-hidden="true" /> {t("Exporter CSV")}
        </Button>
      </div>
      <Collapsible.Content className="border-t px-2 pb-2 sm:px-4">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>{t("N°")}</TableHead>
              <TableHead>{t("Date")}</TableHead>
              <TableHead className="text-right">{t("Mensualité (MAD)")}</TableHead>
              <TableHead className="text-right">{t("Capital")}</TableHead>
              <TableHead className="text-right">{t("Intérêts")}</TableHead>
              {hasVat ? <TableHead className="text-right">{t("TVA")}</TableHead> : null}
              <TableHead className="text-right">{t("Assurance")}</TableHead>
              <TableHead className="text-right">{t("Restant dû")}</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {slice.map((r) => (
              <TableRow key={r.n} className={cn(r.phase === "deferral" && "bg-muted/40")}>
                <TableCell className="text-muted-foreground">{r.n}</TableCell>
                <TableCell className="whitespace-nowrap">{now ? formatDate(dateFrom(now, r.n)) : "—"}</TableCell>
                <TableCell className="text-right font-medium whitespace-nowrap">{cell(r.payment)}</TableCell>
                <TableCell className="text-right whitespace-nowrap">{cell(r.principal)}</TableCell>
                <TableCell className="text-right whitespace-nowrap" title={r.capitalized ? t("{amount} capitalisés", { amount: mad(r.capitalized) }) : undefined}>
                  {r.capitalized ? <span className="text-muted-foreground">+{cell(r.capitalized)}</span> : cell(r.interest)}
                </TableCell>
                {hasVat ? <TableCell className="text-right whitespace-nowrap">{cell(r.vat)}</TableCell> : null}
                <TableCell className="text-right whitespace-nowrap">{cell(r.insurance)}</TableCell>
                <TableCell className="text-right whitespace-nowrap text-muted-foreground">{cell(r.remaining)}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
        <div className="flex flex-wrap items-center justify-between gap-2 px-2 pt-4 text-sm text-muted-foreground">
          <span>
            {hasCapitalized ? `${t("Différé total : intérêts capitalisés (+).")} ` : ""}
            {t("Dates indicatives : 1re échéance le mois prochain.")}
          </span>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="icon-sm" aria-label={t("Année précédente")} disabled={current === 0} onClick={() => setPage(current - 1)}>
              <ChevronLeft aria-hidden="true" />
            </Button>
            <span className="tabular" aria-live="polite">
              {t("Année {n} / {total}", { n: current + 1, total: pages })}
            </span>
            <Button variant="outline" size="icon-sm" aria-label={t("Année suivante")} disabled={current >= pages - 1} onClick={() => setPage(current + 1)}>
              <ChevronRight aria-hidden="true" />
            </Button>
          </div>
        </div>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
