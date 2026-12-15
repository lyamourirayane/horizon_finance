import { Suspense } from "react";
import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { InvestmentSimulator } from "@/components/simulators/investment/investment-simulator";

export const metadata: Metadata = {
  title: "Simulateur d'investissement",
  description: "Intérêts composés, versements réguliers et pouvoir d'achat face à l'inflation.",
};

export default function InvestmentSimulatorPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="02 — Investissement" title="Simulateur d'investissement" description="Intérêts composés, versements réguliers et pouvoir d'achat." />
      {/* Les paramètres viennent de l'URL : le prérendu sert le squelette, le client lit la query string. */}
      <Suspense fallback={<SimulatorSkeleton />}>
        <InvestmentSimulator />
      </Suspense>
    </div>
  );
}

function SimulatorSkeleton() {
  return (
    <div aria-busy="true" aria-label="Chargement" className="grid gap-6 lg:grid-cols-[380px_1fr]">
      <div className="h-[560px] animate-pulse rounded-lg bg-muted" />
      <div className="space-y-6">
        <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
          {Array.from({ length: 4 }, (_, i) => (
            <div key={i} className="h-24 animate-pulse rounded-lg bg-muted" />
          ))}
        </div>
        <div className="h-80 animate-pulse rounded-lg bg-muted" />
      </div>
    </div>
  );
}
