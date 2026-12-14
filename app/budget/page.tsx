import type { Metadata } from "next";
import { BudgetDashboard } from "@/components/budget/budget-dashboard";
import { BudgetGate } from "@/components/budget/budget-gate";

export const metadata: Metadata = { title: "Budget" };

export default function BudgetPage() {
  return (
    <BudgetGate>
      <BudgetDashboard />
    </BudgetGate>
  );
}
