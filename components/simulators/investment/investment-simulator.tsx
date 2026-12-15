"use client";

import * as React from "react";
import { useSearchParams } from "next/navigation";
import { Collapsible } from "radix-ui";
import { Check, ChevronDown, Download, Link2, RotateCcw } from "lucide-react";
import { ComparisonChart, type ComparisonSeries } from "@/components/charts/comparison-chart";
import { ChartCard } from "@/components/charts/chart-kit";
import { GrowthChart } from "@/components/charts/growth-chart";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Kpi } from "@/components/ui/kpi";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { INVESTMENT_REFERENCES, MAX_COMPARE } from "@/config/presets";
import { CSV_BOM, toCSV } from "@/lib/csv";
import { downloadFile } from "@/lib/download";
import { compareRates, growthSeries, simulateCompound, type CompoundResult } from "@/lib/finance/compound";
import { formatMAD, formatPercent } from "@/lib/format";
import { useDebouncedValue } from "@/lib/hooks/use-debounced-value";
import {
  DEFAULT_INVESTMENT_FORM, parseInvestmentParams, serializeInvestmentParams, toCompoundParams, type InvestmentForm,
} from "@/lib/simulators/investment-params";
import { cn } from "@/lib/utils";
import { InvestmentInputs } from "./investment-inputs";
import { t, tn } from "@/lib/i18n";
import { tRich } from "@/lib/i18n/rich";

const mad = (n: number) => formatMAD(n, { decimals: 0 });
const SLOT_STYLES: Pick<ComparisonSeries, "color" | "dash">[] = [
  { color: "var(--chart-2)", dash: "6 4" },
  { color: "var(--chart-4)", dash: "2 3" },
  { color: "var(--chart-neutral)", dash: "10 4" },
];

export function InvestmentSimulator() {
  const searchParams = useSearchParams();
  // État initial lu une seule fois depuis l'URL (simulation partagée), puis l'URL suit l'état.
  const [form, setForm] = React.useState<InvestmentForm>(() => parseInvestmentParams(searchParams));
  const update = React.useCallback(<K extends keyof InvestmentForm>(key: K, value: InvestmentForm[K]) => {
    setForm((f) => ({ ...f, [key]: value }));
  }, []);
  const patch = React.useCallback((p: Partial<InvestmentForm>) => setForm((f) => ({ ...f, ...p })), []);

  // Recalcul en temps réel, avec 150 ms de debounce (pas de bouton « Calculer »).
  const debounced = useDebouncedValue(form, 150);
  const params = React.useMemo(() => toCompoundParams(debounced), [debounced]);
  const result = React.useMemo(() => simulateCompound(params), [params]);
  const series = React.useMemo(() => growthSeries(params, result), [params, result]);

  const compareSeries: ComparisonSeries[] = React.useMemo(
    () => [
      { id: "current", label: t("Votre scénario ({rate})", { rate: formatPercent(debounced.ratePct / 100, { decimals: 2, minDecimals: 0 }) }), color: "var(--brand)", emphasis: true },
      ...debounced.compareIds.map((id, i) => {
        const ref = INVESTMENT_REFERENCES.find((r) => r.id === id)!;
        return { id, label: `${t(ref.label)} (${formatPercent(ref.taux / 100, { decimals: 2, minDecimals: 0 })})`, ...SLOT_STYLES[i] };
      }),
    ],
    [debounced.compareIds, debounced.ratePct],
  );
  const comparison = React.useMemo(
    () =>
      compareRates(params, [
        { id: "current", rate: params.annualRate },
        ...debounced.compareIds.map((id) => ({ id, rate: INVESTMENT_REFERENCES.find((r) => r.id === id)!.taux / 100 })),
      ]),
    [params, debounced.compareIds],
  );

  // Synchronisation de l'URL (remplace l'entrée d'historique : pas de pollution du bouton retour).
  React.useEffect(() => {
    const qs = serializeInvestmentParams(debounced).toString();
    const next = qs ? `${window.location.pathname}?${qs}` : window.location.pathname;
    if (next !== `${window.location.pathname}${window.location.search}`) window.history.replaceState(null, "", next);
  }, [debounced]);

  const [copied, setCopied] = React.useState(false);
  React.useEffect(() => {
    if (!copied) return;
    const id = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(id);
  }, [copied]);

  const showReal = debounced.adjustInflation && debounced.inflationPct !== 0;

  function exportCSV() {
    const header = ["Année", "Versé dans l'année", "Versé cumulé", "Intérêts de l'année", "Intérêts cumulés", "Capital nominal", "Capital réel"].map((h) => t(h));
    const rows = result.rows.map((r) => [String(r.year), r.contributedInYear, r.contributedCumulative, r.interestInYear, r.interestCumulative, r.nominal, r.real]);
    downloadFile(`horizon-simulation-${debounced.years}${t("ans")}.csv`, CSV_BOM + toCSV([header, ...rows]), "text/csv");
  }

  return (
    <div className="grid gap-6 lg:grid-cols-[minmax(0,380px)_minmax(0,1fr)] lg:items-start">
      <div className="lg:sticky lg:top-20">
        <InvestmentInputs form={form} update={update} onPatch={patch} />
        <div className="mt-4 flex flex-wrap gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={async () => {
              await navigator.clipboard.writeText(window.location.href);
              setCopied(true);
            }}
          >
            {copied ? <Check aria-hidden="true" /> : <Link2 aria-hidden="true" />}
            {copied ? t("Lien copié") : t("Copier le lien")}
          </Button>
          <Button variant="ghost" size="sm" onClick={() => setForm({ ...DEFAULT_INVESTMENT_FORM })}>
            <RotateCcw aria-hidden="true" /> {t("Réinitialiser")}
          </Button>
        </div>
      </div>

      <div className="min-w-0 space-y-6" aria-live="polite" aria-busy={form !== debounced}>
        <div className="grid grid-cols-2 gap-4">
          <Kpi label={t("Capital final nominal")} value={mad(result.finalNominal)} hint={tn(debounced.years, "dans {n} an", "dans {n} ans")} />
          <Kpi
            label={t("Capital final réel")}
            value={showReal ? mad(result.finalReal) : "—"}
            hint={showReal ? "en pouvoir d'achat d'aujourd'hui" : "inflation non prise en compte"}
          />
          <Kpi label={t("Total versé")} value={mad(result.totalContributed)} hint={debounced.initialCapital > 0 ? t("dont {amount} de capital initial", { amount: mad(debounced.initialCapital) }) : undefined} />
          <Kpi
            label={t("Intérêts générés")}
            value={mad(result.totalInterest)}
            hint={t("{pct} du capital final", { pct: formatPercent(result.interestShare, { decimals: 0 }) })}
            hintTone={result.totalInterest > 0 ? "positive" : result.totalInterest < 0 ? "negative" : "neutral"}
          />
        </div>

        {showReal ? <InflationCard result={result} years={debounced.years} inflationPct={debounced.inflationPct} /> : null}

        <GrowthChart data={series} showReal={showReal} />

        <ChartCard
          title={t("Comparateur de références")}
          description={t("Mêmes versements, rendements différents (capital nominal).")}
          actions={<CompareSelector selected={form.compareIds} onChange={(ids) => update("compareIds", ids)} />}
        >
          <div className="mb-2 flex flex-wrap gap-x-4 gap-y-1">
            {compareSeries.map((s) => (
              <span key={s.id} className="inline-flex items-center gap-2 text-sm">
                <span aria-hidden="true" className="inline-block w-4" style={s.dash ? { borderTop: `2px dashed ${s.color}` } : { borderTop: `2.5px solid ${s.color}` }} />
                {s.label}
                <span className="font-medium tabular">{mad(comparison[comparison.length - 1][s.id])}</span>
              </span>
            ))}
          </div>
          <ComparisonChart data={comparison} series={compareSeries} />
        </ChartCard>

        <YearTable result={result} showReal={showReal} onExport={exportCSV} />
      </div>
    </div>
  );
}

function InflationCard({ result, years, inflationPct }: { result: CompoundResult; years: number; inflationPct: number }) {
  return (
    <Card>
      <CardContent className="grid gap-4 p-6 sm:grid-cols-[1fr_auto] sm:items-center">
        <p className="text-base leading-relaxed">
          {tRich("Dans {years}, vos {nominal} auront le pouvoir d'achat de {real} d'aujourd'hui", {
            years: <strong className="font-semibold">{tn(years, "{n} an", "{n} ans")}</strong>,
            nominal: <strong className="font-semibold tabular">{mad(result.finalNominal)}</strong>,
            real: <strong className="font-semibold tabular">{mad(result.finalReal)}</strong>,
          })}
          <span className="text-muted-foreground"> {t("(inflation de {rate}/an).", { rate: formatPercent(inflationPct / 100, { decimals: 2, minDecimals: 0 }) })}</span>
        </p>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-sm sm:text-right">
          <dt className="text-muted-foreground">{t("Taux réel (Fisher)")}</dt>
          <dd className={cn("font-medium tabular", result.realRate < 0 && "text-negative")}>{formatPercent(result.realRate)}</dd>
          <dt className="text-muted-foreground">{t("Perte de pouvoir d'achat")}</dt>
          <dd className="font-medium tabular text-negative">{result.inflationLoss > 0 ? `−${mad(result.inflationLoss)}` : mad(-result.inflationLoss)}</dd>
        </dl>
      </CardContent>
    </Card>
  );
}

function CompareSelector({ selected, onChange }: { selected: string[]; onChange: (ids: string[]) => void }) {
  return (
    <div role="group" aria-label={t("Références comparées ({n} maximum)", { n: MAX_COMPARE })} className="flex flex-wrap gap-1 sm:max-w-80 sm:justify-end">
      {INVESTMENT_REFERENCES.map((r) => {
        const on = selected.includes(r.id);
        const full = !on && selected.length >= MAX_COMPARE;
        return (
          <button
            key={r.id}
            type="button"
            aria-pressed={on}
            disabled={full}
            title={full ? t("{n} références maximum", { n: MAX_COMPARE }) : undefined}
            onClick={() => onChange(on ? selected.filter((id) => id !== r.id) : [...selected, r.id])}
            className={cn(
              "rounded-md border px-2 py-1 text-xs transition-colors hover:bg-accent disabled:cursor-not-allowed disabled:opacity-40",
              on && "border-brand bg-brand-soft font-medium",
            )}
          >
            {t(r.label)}
          </button>
        );
      })}
    </div>
  );
}

function YearTable({ result, showReal, onExport }: { result: CompoundResult; showReal: boolean; onExport: () => void }) {
  return (
    <Collapsible.Root className="rounded-xl border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-4 p-4 sm:px-6">
        <Collapsible.Trigger className="group flex items-center gap-2 rounded-md text-base font-medium whitespace-nowrap">
          <ChevronDown className="size-4 text-muted-foreground transition-transform group-data-[state=open]:rotate-180" aria-hidden="true" />
          {t("Tableau annuel")}
          <span className="hidden font-normal text-muted-foreground sm:inline">({tn(result.rows.length, "{n} an", "{n} ans")})</span>
        </Collapsible.Trigger>
        <Button variant="outline" size="sm" onClick={onExport}>
          <Download aria-hidden="true" /> {t("Exporter CSV")}
        </Button>
      </div>
      <Collapsible.Content className="border-t px-2 pb-2 sm:px-4">
        <Table>
          <TableHeader>
            <TableRow className="hover:bg-transparent">
              <TableHead>{t("Année")}</TableHead>
              <TableHead className="text-right">{t("Versé dans l'année")}</TableHead>
              <TableHead className="text-right">{t("Versé cumulé")}</TableHead>
              <TableHead className="text-right">{t("Intérêts de l'année")}</TableHead>
              <TableHead className="text-right">{t("Intérêts cumulés")}</TableHead>
              <TableHead className="text-right">{t("Capital nominal")}</TableHead>
              {showReal ? <TableHead className="text-right">{t("Capital réel")}</TableHead> : null}
            </TableRow>
          </TableHeader>
          <TableBody>
            {result.rows.map((r) => (
              <TableRow key={r.year}>
                <TableCell className="text-muted-foreground">{r.year}</TableCell>
                <TableCell className="text-right whitespace-nowrap">{mad(r.contributedInYear)}</TableCell>
                <TableCell className="text-right whitespace-nowrap">{mad(r.contributedCumulative)}</TableCell>
                <TableCell className="text-right whitespace-nowrap">{mad(r.interestInYear)}</TableCell>
                <TableCell className="text-right whitespace-nowrap">{mad(r.interestCumulative)}</TableCell>
                <TableCell className="text-right font-medium whitespace-nowrap">{mad(r.nominal)}</TableCell>
                {showReal ? <TableCell className="text-right whitespace-nowrap text-muted-foreground">{mad(r.real)}</TableCell> : null}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </Collapsible.Content>
    </Collapsible.Root>
  );
}
