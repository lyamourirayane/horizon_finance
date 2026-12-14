/**
 * Génération des transactions récurrentes (loyer, abonnements, salaire…).
 *
 * Idempotence : chaque occurrence générée est inscrite dans un journal (`recurringLog`) sous la clé
 * "ruleId:yyyy-MM". Rouvrir un mois ne crée jamais de doublon, et une occurrence que l'utilisateur
 * a supprimée volontairement ne réapparaît pas.
 */
import type { ISODate } from "@/lib/format";
import type { RecurringRule, Transaction } from "@/lib/schemas/budget";
import { dateInMonth, daysInMonth, inMonth, type MonthKey } from "./budget";

export function recurringKey(ruleId: string, month: MonthKey): string {
  return `${ruleId}:${month}`;
}

/**
 * Date de l'occurrence de la règle dans le mois, ou null si la règle ne s'applique pas.
 * Un jour 31 tombe le dernier jour des mois courts (30, 29 ou 28 février).
 */
export function occurrenceDate(rule: RecurringRule, month: MonthKey): ISODate | null {
  if (!rule.active) return null;
  const day = Math.min(rule.dayOfMonth, daysInMonth(month));
  const date = dateInMonth(month, day);
  if (date < rule.startDate) return null;
  if (rule.endDate && date > rule.endDate) return null;
  return date;
}

export interface GenerateRecurringInput {
  rules: RecurringRule[];
  month: MonthKey;
  log: readonly string[];
  existing: Transaction[];
  makeId: () => string;
  now: string;
}

export interface GenerateRecurringResult {
  transactions: Transaction[];
  /** Clés à ajouter au journal (y compris pour les occurrences déjà présentes mais non journalisées). */
  keys: string[];
}

export function generateRecurringForMonth(input: GenerateRecurringInput): GenerateRecurringResult {
  const logged = new Set(input.log);
  const alreadyThere = new Set(
    inMonth(input.existing, input.month)
      .map((t) => t.recurringId)
      .filter((id): id is string => Boolean(id)),
  );
  const transactions: Transaction[] = [];
  const keys: string[] = [];
  for (const rule of input.rules) {
    const key = recurringKey(rule.id, input.month);
    if (logged.has(key)) continue;
    const date = occurrenceDate(rule, input.month);
    if (!date) continue;
    keys.push(key);
    if (alreadyThere.has(rule.id)) continue;
    transactions.push({
      id: input.makeId(),
      date,
      amount: rule.amount,
      type: rule.type,
      categoryId: rule.categoryId,
      note: rule.label,
      recurringId: rule.id,
      createdAt: input.now,
    });
  }
  return { transactions, keys };
}
