/**
 * Modèle de données du budget : schémas Zod = source de vérité, types TypeScript dérivés.
 * Montants en MAD, toujours > 0 : le sens (sortie / entrée) est porté par `type`.
 */
import { z } from "zod";
import { isISODate } from "@/lib/format";

export const TRANSACTION_TYPES = ["expense", "investment", "income"] as const;
export const PAYMENT_METHODS = ["card", "cash", "transfer", "other"] as const;

export const transactionTypeSchema = z.enum(TRANSACTION_TYPES);
export const paymentMethodSchema = z.enum(PAYMENT_METHODS);

export type TransactionType = z.infer<typeof transactionTypeSchema>;
export type PaymentMethod = z.infer<typeof paymentMethodSchema>;

export const TYPE_LABELS: Record<TransactionType, string> = {
  expense: "Dépense",
  investment: "Investissement",
  income: "Revenu",
};

export const PAYMENT_LABELS: Record<PaymentMethod, string> = {
  card: "Carte",
  cash: "Espèces",
  transfer: "Virement",
  other: "Autre",
};

const isoDate = z.string().refine(isISODate, "Date invalide (format attendu AAAA-MM-JJ)");
const id = z.string().min(1);

/** Montant saisi : strictement positif, 2 décimales max, plafond anti-faute de frappe. */
export const amountSchema = z
  .number({ error: "Montant requis" })
  .positive("Le montant doit être supérieur à 0")
  .max(100_000_000, "Montant trop élevé")
  .refine((n) => Math.abs(Math.round(n * 100) - n * 100) < 1e-6, "2 décimales maximum");

const nonNegativeAmount = z.number().min(0, "Ne peut pas être négatif").max(100_000_000, "Montant trop élevé");

export const transactionSchema = z.object({
  id,
  date: isoDate,
  amount: amountSchema,
  type: transactionTypeSchema,
  categoryId: id,
  note: z.string().trim().max(200, "200 caractères maximum").optional(),
  paymentMethod: paymentMethodSchema.optional(),
  recurringId: z.string().optional(),
  createdAt: z.string(),
});
export type Transaction = z.infer<typeof transactionSchema>;

/** Saisie utilisateur (formulaire) : sans id ni createdAt. */
export const transactionInputSchema = transactionSchema.omit({ id: true, createdAt: true });
export type TransactionInput = z.infer<typeof transactionInputSchema>;

export const categorySchema = z.object({
  id,
  name: z.string().trim().min(1, "Nom requis").max(40, "40 caractères maximum"),
  icon: z.string().min(1),
  color: z.string().regex(/^#[0-9a-fA-F]{6}$/, "Couleur invalide"),
  type: transactionTypeSchema,
  monthlyBudget: nonNegativeAmount.optional(),
  archived: z.boolean(),
});
export type Category = z.infer<typeof categorySchema>;

export const recurringRuleSchema = z
  .object({
    id,
    label: z.string().trim().min(1, "Libellé requis").max(60, "60 caractères maximum"),
    amount: amountSchema,
    type: transactionTypeSchema,
    categoryId: id,
    dayOfMonth: z.number().int().min(1, "Entre 1 et 31").max(31, "Entre 1 et 31"),
    startDate: isoDate,
    endDate: isoDate.optional(),
    active: z.boolean(),
  })
  .refine((r) => !r.endDate || r.endDate >= r.startDate, {
    message: "La date de fin doit suivre la date de début",
    path: ["endDate"],
  });
export type RecurringRule = z.infer<typeof recurringRuleSchema>;

export const settingsSchema = z.object({
  currency: z.literal("MAD"),
  monthlyBudget: nonNegativeAmount,
  monthlyIncome: nonNegativeAmount,
  weekStartsOn: z.literal(1),
  /** Objectif d'épargne en % du revenu (ex. 20 pour 20 %). */
  savingsGoalPct: z.number().min(0, "Entre 0 et 100").max(100, "Entre 0 et 100").optional(),
});
export type Settings = z.infer<typeof settingsSchema>;

/**
 * Snapshot complet des données budget.
 * `settings === null` ⇔ onboarding pas encore fait.
 * `recurringLog` : clés "ruleId:yyyy-MM" déjà générées. Garantit l'idempotence des récurrents,
 * même si l'utilisateur supprime une occurrence (elle ne revient pas).
 */
export const budgetDataSchema = z.object({
  transactions: z.array(transactionSchema),
  categories: z.array(categorySchema),
  recurring: z.array(recurringRuleSchema),
  settings: settingsSchema.nullable(),
  recurringLog: z.array(z.string()),
});
export type BudgetData = z.infer<typeof budgetDataSchema>;

/** Format du fichier de sauvegarde JSON (export / import). */
export const backupFileSchema = z.object({
  app: z.literal("horizon"),
  kind: z.literal("budget-backup"),
  schemaVersion: z.number().int().positive(),
  exportedAt: z.string(),
  data: budgetDataSchema,
});
export type BackupFile = z.infer<typeof backupFileSchema>;

/** Premier message d'erreur lisible d'une validation Zod. */
export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Saisie invalide";
}
