"use client";

import * as React from "react";
import Link from "next/link";
import { ArrowRight, Telescope } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { averageMonthlyInvestment, type MonthKey } from "@/lib/finance/budget";
import { HORIZON_RATE_PCT, HORIZON_YEARS, horizonProjection } from "@/lib/finance/horizon";
import { formatMAD, formatPercent } from "@/lib/format";
import type { Transaction } from "@/lib/schemas/budget";
import { t } from "@/lib/i18n";
import { tRich } from "@/lib/i18n/rich";

const mad = (n: number) => formatMAD(n, { decimals: 0 });

/** Relie le budget au simulateur : « à ce rythme, dans 20 ans… ». */
export function HorizonCard({ transactions, currentMonth }: { transactions: Transaction[]; currentMonth: MonthKey }) {
  const projection = React.useMemo(
    () => horizonProjection(averageMonthlyInvestment(transactions, currentMonth, 3)),
    [transactions, currentMonth],
  );

  return (
    <Card>
      <CardContent className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-4">
          <span className="mt-1 flex size-8 shrink-0 items-center justify-center rounded-md bg-brand-soft text-brand" aria-hidden="true">
            <Telescope className="size-4" />
          </span>
          <div className="space-y-1">
            <h2 className="text-base font-medium">{t("Votre horizon")}</h2>
            {projection ? (
              <p className="text-base leading-relaxed text-muted-foreground">
                {tRich("Vous investissez en moyenne {monthly} par mois (3 derniers mois). À ce rythme, à {rate} sur {years} ans : {nominal} ({real} en pouvoir d'achat actuel).", {
                  monthly: <strong className="font-semibold text-foreground tabular">{mad(projection.monthly)}</strong>,
                  rate: formatPercent(HORIZON_RATE_PCT / 100, { decimals: 0 }),
                  years: HORIZON_YEARS,
                  nominal: <strong className="font-semibold text-foreground tabular">{mad(projection.nominal)}</strong>,
                  real: <span className="tabular">{mad(projection.real)}</span>,
                })}
              </p>
            ) : (
              <p className="text-base text-muted-foreground">
                {t("Aucun investissement enregistré sur les 3 derniers mois complets. Voyez ce que quelques centaines de dirhams par mois peuvent devenir.")}
              </p>
            )}
          </div>
        </div>
        <Button variant="outline" size="sm" asChild className="shrink-0 self-start sm:self-center">
          <Link href={projection?.href ?? "/simulateur-investissement"}>
            {t("Ouvrir le simulateur")} <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
