import type { Metadata } from "next";
import { ComingSoon } from "@/components/layout/coming-soon";

export const metadata: Metadata = { title: "Simulateur d'investissement" };

export default function InvestmentSimulatorPage() {
  return <ComingSoon title="Simulateur d'investissement" description="Intérêts composés et pouvoir d'achat." phase={3} />;
}
