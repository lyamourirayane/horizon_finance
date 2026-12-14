import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";

export const metadata: Metadata = { title: "Simulateur de crédit" };

export default function LoanSimulatorPage() {
  return <ComingSoon title="Simulateur de crédit" description="Mensualité, coût total et TAEG." phase={4} />;
}
