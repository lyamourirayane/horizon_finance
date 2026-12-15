import type { Metadata } from "next";
import { PageHeader } from "@/components/layout/page-header";
import { LoanSimulator } from "@/components/simulators/loan/loan-simulator";

export const metadata: Metadata = {
  title: "Loan simulator",
  description: "Monthly payment, total cost, APR and full amortization schedule, VAT on interest included.",
};

export default function LoanSimulatorPage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="03 — Crédit" title="Simulateur de crédit" description="Mensualité, coût total, TAEG et tableau d'amortissement." />
      <LoanSimulator />
    </div>
  );
}
