/**
 * Contrat d'accès aux données du budget.
 *
 * L'UI ne connaît que le store Zustand ; le store ne connaît que cette interface.
 * Aujourd'hui : `LocalRepository` (localStorage). Phase 5 : `SupabaseRepository`, sans toucher à l'UI.
 * Toutes les méthodes sont asynchrones pour cette raison, même si localStorage est synchrone.
 */
import type { BudgetData, Category, RecurringRule, Settings, Transaction } from "@/lib/schemas/budget";

export interface Repository {
  /** Charge l'intégralité des données de l'utilisateur. */
  load(): Promise<BudgetData>;

  upsertTransactions(transactions: Transaction[]): Promise<void>;
  deleteTransaction(id: string): Promise<void>;

  upsertCategory(category: Category): Promise<void>;
  /** Suppression définitive : à n'utiliser que si aucune transaction ne référence la catégorie. */
  deleteCategory(id: string): Promise<void>;

  upsertRecurring(rule: RecurringRule): Promise<void>;
  deleteRecurring(id: string): Promise<void>;

  saveSettings(settings: Settings): Promise<void>;

  /** Journal d'idempotence des récurrents ("ruleId:yyyy-MM"). */
  appendRecurringLog(keys: string[]): Promise<void>;

  /** Remplace tout (import de sauvegarde, données de démo). */
  replaceAll(data: BudgetData): Promise<void>;
  /** Efface tout (réinitialisation). */
  clear(): Promise<void>;
}

export function emptyBudgetData(): BudgetData {
  return { transactions: [], categories: [], recurring: [], settings: null, recurringLog: [] };
}
