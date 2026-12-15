/**
 * Export CSV compatible Excel, selon la langue :
 *   fr : séparateur ";", virgule décimale (Excel français) · en : séparateur ",", point décimal.
 * BOM UTF-8 dans les deux cas (accents).
 */
import { getLocale, t, type Locale } from "@/lib/i18n";
import type { Category, Transaction } from "@/lib/schemas/budget";
import { PAYMENT_LABELS, TYPE_LABELS } from "@/lib/schemas/budget";

export const CSV_BOM = "﻿";

function escapeCell(value: string, separator: string): string {
  // Neutralise l'injection de formules (=, +, -, @) à l'ouverture dans un tableur.
  const safe = /^[=+\-@\t\r]/.test(value) && !/^-?\d/.test(value) ? `'${value}` : value;
  return safe.includes(separator) || /["\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function toCSV(rows: (string | number)[][], locale: Locale = getLocale()): string {
  const separator = locale === "fr" ? ";" : ",";
  return rows
    .map((row) => row.map((cell) => escapeCell(typeof cell === "number" ? csvNumber(cell, locale) : cell, separator)).join(separator))
    .join("\r\n");
}

/** 1234.5 → "1234,50" (fr) · "1234.50" (en) — pas de séparateur de milliers : reste un nombre pour Excel. */
export function csvNumber(n: number, locale: Locale = getLocale()): string {
  const s = n.toFixed(2);
  return locale === "fr" ? s.replace(".", ",") : s;
}

export function transactionsToCSV(transactions: Transaction[], categories: Category[]): string {
  const names = new Map(categories.map((c) => [c.id, c.name]));
  const header = [t("Date"), t("Type"), t("Catégorie"), t("Montant (MAD)"), t("Moyen de paiement"), t("Note"), t("Récurrent")];
  const rows = [...transactions]
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt))
    .map((tx) => [
      tx.date,
      t(TYPE_LABELS[tx.type]),
      names.get(tx.categoryId) ?? t("Catégorie supprimée"),
      tx.amount,
      tx.paymentMethod ? t(PAYMENT_LABELS[tx.paymentMethod]) : "",
      tx.note ?? "",
      tx.recurringId ? t("Oui") : t("Non"),
    ]);
  return toCSV([header, ...rows]);
}
