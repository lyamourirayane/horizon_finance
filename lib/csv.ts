/**
 * Export CSV compatible Excel français : séparateur ";", virgule décimale, BOM UTF-8 (accents).
 */
import type { Category, Transaction } from "@/lib/schemas/budget";
import { PAYMENT_LABELS, TYPE_LABELS } from "@/lib/schemas/budget";

export const CSV_BOM = "﻿";

function escapeCell(value: string): string {
  // Neutralise l'injection de formules (=, +, -, @) à l'ouverture dans un tableur.
  const safe = /^[=+\-@\t\r]/.test(value) && !/^-?\d/.test(value) ? `'${value}` : value;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCSV(rows: (string | number)[][], separator = ";"): string {
  return rows
    .map((row) => row.map((cell) => escapeCell(typeof cell === "number" ? csvNumber(cell) : cell)).join(separator))
    .join("\r\n");
}

/** 1234.5 → "1234,50" (pas de séparateur de milliers : reste un nombre pour Excel). */
export function csvNumber(n: number): string {
  return n.toFixed(2).replace(".", ",");
}

export function transactionsToCSV(transactions: Transaction[], categories: Category[]): string {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const header = ["Date", "Type", "Catégorie", "Montant (MAD)", "Moyen de paiement", "Note", "Récurrent"];
  const rows = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((t) => [
      t.date,
      TYPE_LABELS[t.type],
      names.get(t.categoryId) ?? "Catégorie supprimée",
      t.amount,
      t.paymentMethod ? PAYMENT_LABELS[t.paymentMethod] : "",
      t.note ?? "",
      t.recurringId ? "Oui" : "Non",
    ]);
  return toCSV([header, ...rows]);
}
