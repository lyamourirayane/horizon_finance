import type { Metadata } from "next";
import { BudgetGate } from "@/components/budget/budget-gate";
import { BudgetSettings } from "@/components/budget/budget-settings";

export const metadata: Metadata = { title: "Paramètres du budget" };

export default function BudgetSettingsPage() {
  return (
    <BudgetGate>
      <BudgetSettings />
    </BudgetGate>
  );
}
