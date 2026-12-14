/**
 * Agrégations du budget — fonctions pures, sans état, testées (tests/budget.test.ts).
 *
 * Conventions :
 * - Un mois est une clé "yyyy-MM" (`MonthKey`), une date une chaîne "yyyy-MM-dd" (`ISODate`).
 *   Les chaînes ISO se comparent lexicographiquement : pas de `Date` donc pas de piège de fuseau.
 * - `today` est toujours passé en paramètre (jamais `new Date()` ici) : déterminisme et testabilité.
 * - "Réalisé" = date ≤ today. "Prévu" = date > today (récurrents à venir, saisies anticipées).
 */
import { addMonths, format, getDaysInMonth, getISODay, parseISO } from "date-fns";
import type { ISODate } from "@/lib/format";
import type { Category, Settings, Transaction, TransactionType } from "@/lib/schemas/budget";

export type MonthKey = string;

/* ------------------------------------------------------------------ */
/* Calendrier                                                          */
/* ------------------------------------------------------------------ */

export function monthOf(date: ISODate): MonthKey {
  return date.slice(0, 7);
}

export function monthStartDate(month: MonthKey): Date {
  return parseISO(`${month}-01`);
}

export function daysInMonth(month: MonthKey): number {
  return getDaysInMonth(monthStartDate(month));
}

export function shiftMonth(month: MonthKey, delta: number): MonthKey {
  return format(addMonths(monthStartDate(month), delta), "yyyy-MM");
}

export function dateInMonth(month: MonthKey, day: number): ISODate {
  return `${month}-${String(day).padStart(2, "0")}`;
}

/** Toutes les dates du mois, du 1er au dernier jour (28 à 31). */
export function monthDates(month: MonthKey): ISODate[] {
  return Array.from({ length: daysInMonth(month) }, (_, i) => dateInMonth(month, i + 1));
}

/** Jour de semaine ISO : 1 = lundi … 7 = dimanche. */
export function isoWeekday(date: ISODate): number {
  return getISODay(parseISO(date));
}

/**
 * Grille calendrier lundi → dimanche : semaines de 7 cases, `null` pour les cases hors du mois.
 */
export function calendarWeeks(month: MonthKey): (ISODate | null)[][] {
  const dates = monthDates(month);
  const lead = isoWeekday(dates[0]) - 1;
  const cells: (ISODate | null)[] = [...Array<null>(lead).fill(null), ...dates];
  while (cells.length % 7 !== 0) cells.push(null);
  const weeks: (ISODate | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

export type MonthStatus = "past" | "current" | "future";

export interface MonthTiming {
  status: MonthStatus;
  daysInMonth: number;
  /** Jours écoulés, aujourd'hui inclus (0 pour un mois futur). */
  daysElapsed: number;
  /** Jours restants, aujourd'hui inclus (0 pour un mois passé). */
  daysRemaining: number;
}

export function monthTiming(month: MonthKey, today: ISODate): MonthTiming {
  const n = daysInMonth(month);
  const current = monthOf(today);
  if (month < current) return { status: "past", daysInMonth: n, daysElapsed: n, daysRemaining: 0 };
  if (month > current) return { status: "future", daysInMonth: n, daysElapsed: 0, daysRemaining: n };
  const day = Number(today.slice(8, 10));
  return { status: "current", daysInMonth: n, daysElapsed: day, daysRemaining: n - day + 1 };
}

/* ------------------------------------------------------------------ */
/* Sommes de base                                                      */
/* ------------------------------------------------------------------ */

export function inMonth(transactions: Transaction[], month: MonthKey): Transaction[] {
  return transactions.filter((t) => t.date.startsWith(month));
}

export function sumAmounts(transactions: Transaction[]): number {
  // Somme en centimes entiers : pas d'accumulation d'erreurs flottantes (0.1 + 0.2).
  return transactions.reduce((acc, t) => acc + Math.round(t.amount * 100), 0) / 100;
}

export function sumByType(transactions: Transaction[], type: TransactionType): number {
  return sumAmounts(transactions.filter((t) => t.type === type));
}

export interface TypeTotals {
  expense: number;
  investment: number;
  income: number;
}

export function totalsByType(transactions: Transaction[]): TypeTotals {
  return {
    expense: sumByType(transactions, "expense"),
    investment: sumByType(transactions, "investment"),
    income: sumByType(transactions, "income"),
  };
}

export function monthTotals(transactions: Transaction[], month: MonthKey): TypeTotals {
  return totalsByType(inMonth(transactions, month));
}

/* ------------------------------------------------------------------ */
/* Par jour                                                            */
/* ------------------------------------------------------------------ */

export interface DayTotals extends TypeTotals {
  date: ISODate;
  count: number;
  /** Catégories de dépense utilisées ce jour, de la plus grosse à la plus petite (pastilles). */
  expenseCategoryIds: string[];
}

/** Totaux pour CHAQUE jour du mois (jours vides inclus), dans l'ordre. */
export function totalsByDay(transactions: Transaction[], month: MonthKey): DayTotals[] {
  const byDate = new Map<ISODate, Transaction[]>();
  for (const t of inMonth(transactions, month)) {
    const list = byDate.get(t.date);
    if (list) list.push(t);
    else byDate.set(t.date, [t]);
  }
  return monthDates(month).map((date) => {
    const list = byDate.get(date) ?? [];
    const perCategory = new Map<string, number>();
    for (const t of list) {
      if (t.type === "expense") perCategory.set(t.categoryId, (perCategory.get(t.categoryId) ?? 0) + t.amount);
    }
    return {
      date,
      count: list.length,
      ...totalsByType(list),
      expenseCategoryIds: [...perCategory.entries()].sort((a, b) => b[1] - a[1]).map(([id]) => id),
    };
  });
}

/**
 * Plafond d'intensité de la heatmap : 90e centile des jours non vides.
 * Sans ça, le jour du loyer écrase l'échelle et tous les autres jours paraissent vides.
 */
export function heatmapCap(days: DayTotals[]): number {
  const values = days.map((d) => d.expense).filter((v) => v > 0).sort((a, b) => a - b);
  if (values.length === 0) return 0;
  return values[Math.min(values.length - 1, Math.floor(0.9 * (values.length - 1)))];
}

/* ------------------------------------------------------------------ */
/* Par catégorie                                                       */
/* ------------------------------------------------------------------ */

export interface CategoryTotal {
  categoryId: string;
  total: number;
  /** Part du total du type (0..1). */
  share: number;
}

export function totalsByCategory(transactions: Transaction[], type: TransactionType = "expense"): CategoryTotal[] {
  const filtered = transactions.filter((t) => t.type === type);
  const grand = sumAmounts(filtered);
  const map = new Map<string, Transaction[]>();
  for (const t of filtered) {
    const list = map.get(t.categoryId);
    if (list) list.push(t);
    else map.set(t.categoryId, [t]);
  }
  return [...map.entries()]
    .map(([categoryId, list]) => {
      const total = sumAmounts(list);
      return { categoryId, total, share: grand > 0 ? total / grand : 0 };
    })
    .sort((a, b) => b.total - a.total);
}

/* ------------------------------------------------------------------ */
/* KPI du mois                                                         */
/* ------------------------------------------------------------------ */

export interface MonthSummary {
  month: MonthKey;
  timing: MonthTiming;
  /** Dépenses réalisées (date ≤ aujourd'hui). */
  spent: number;
  /** Dépenses prévues plus tard dans le mois (date > aujourd'hui). */
  planned: number;
  budget: number;
  /** spent / budget, null si pas de budget. */
  budgetUsage: number | null;
  /** budget − réalisé − prévu : ce qu'on peut encore réellement dépenser. */
  remaining: number;
  /** remaining / jours restants (aujourd'hui inclus). null pour un mois passé. */
  remainingPerDay: number | null;
  /** Moyenne des dépenses réalisées par jour écoulé. null si aucun jour écoulé. */
  avgPerDay: number | null;
  /**
   * Projection de fin de mois.
   * Mois courant : récurrents du mois (réalisés + prévus) + autres prévus
   *   + rythme des dépenses NON récurrentes × nb de jours du mois.
   * On sort les récurrents du rythme : sinon le loyer payé le 1er gonfle la moyenne et
   * la projection explose en début de mois.
   * Mois passé : total réel. Mois futur : ce qui est déjà prévu.
   */
  projection: number;
  invested: number;
  /** Revenus du mois (réalisés + prévus) ou, à défaut, revenu mensuel des paramètres. */
  income: number;
  incomeIsEstimated: boolean;
  /**
   * (revenus − dépenses) / revenus. Mois courant : sur la projection de fin de mois,
   * pour ne pas afficher un taux artificiellement haut le 3 du mois. null si revenu nul.
   */
  savingsRate: number | null;
}

export function monthSummary(
  transactions: Transaction[],
  month: MonthKey,
  today: ISODate,
  settings: Pick<Settings, "monthlyBudget" | "monthlyIncome">,
): MonthSummary {
  const timing = monthTiming(month, today);
  const txs = inMonth(transactions, month);
  const expenses = txs.filter((t) => t.type === "expense");
  const realized = expenses.filter((t) => t.date <= today);
  const future = expenses.filter((t) => t.date > today);

  const spent = sumAmounts(realized);
  const planned = sumAmounts(future);
  const budget = settings.monthlyBudget;

  let projection: number;
  if (timing.status === "past") {
    projection = spent + planned;
  } else if (timing.status === "future") {
    projection = planned;
  } else {
    const recurringAll = sumAmounts(expenses.filter((t) => t.recurringId));
    const variableRealized = sumAmounts(realized.filter((t) => !t.recurringId));
    const variablePlanned = sumAmounts(future.filter((t) => !t.recurringId));
    const runRate = variableRealized / timing.daysElapsed;
    projection = recurringAll + variablePlanned + runRate * timing.daysInMonth;
  }

  const remaining = budget - spent - planned;
  const remainingPerDay = timing.daysRemaining > 0 ? remaining / timing.daysRemaining : null;
  const avgPerDay = timing.daysElapsed > 0 ? spent / timing.daysElapsed : null;

  const actualIncome = sumByType(txs, "income");
  const incomeIsEstimated = actualIncome === 0;
  const income = incomeIsEstimated ? settings.monthlyIncome : actualIncome;
  const savingsRate = income > 0 ? (income - projection) / income : null;

  return {
    month,
    timing,
    spent,
    planned,
    budget,
    budgetUsage: budget > 0 ? spent / budget : null,
    remaining,
    remainingPerDay,
    avgPerDay,
    projection,
    invested: sumByType(txs.filter((t) => t.date <= today), "investment"),
    income,
    incomeIsEstimated,
    savingsRate,
  };
}

/* ------------------------------------------------------------------ */
/* Séries pour les graphes                                             */
/* ------------------------------------------------------------------ */

export interface CumulativePoint {
  day: number;
  date: ISODate;
  /** Cumul réel des dépenses ; null après aujourd'hui (la courbe s'arrête). */
  actual: number | null;
  /** Droite du budget linéaire idéal. */
  ideal: number;
  /** Bande [idéal, max(réel, idéal)] : hauteur nulle sous la droite, zone rouge au-dessus. */
  excess: [number, number] | null;
}

export function cumulativeSeries(
  transactions: Transaction[],
  month: MonthKey,
  today: ISODate,
  budget: number,
): CumulativePoint[] {
  const days = totalsByDay(transactions, month);
  const n = days.length;
  let running = 0;
  return days.map((d, i) => {
    running = Math.round((running + d.expense) * 100) / 100;
    const ideal = (budget * (i + 1)) / n;
    const actual = d.date <= today ? running : null;
    return {
      day: i + 1,
      date: d.date,
      actual,
      ideal,
      excess: actual === null ? null : [ideal, Math.max(actual, ideal)],
    };
  });
}

export interface MonthlyPoint extends TypeTotals {
  month: MonthKey;
  /** (revenus − dépenses) / revenus du mois ; null si aucun revenu saisi. */
  savingsRate: number | null;
}

/** `count` mois se terminant par `endMonth` (inclus), du plus ancien au plus récent. */
export function monthlySeries(transactions: Transaction[], endMonth: MonthKey, count = 12): MonthlyPoint[] {
  const start = shiftMonth(endMonth, -(count - 1));
  const buckets = new Map<MonthKey, Transaction[]>();
  for (const t of transactions) {
    const m = monthOf(t.date);
    if (m < start || m > endMonth) continue;
    const list = buckets.get(m);
    if (list) list.push(t);
    else buckets.set(m, [t]);
  }
  return Array.from({ length: count }, (_, i) => {
    const month = shiftMonth(start, i);
    const totals = totalsByType(buckets.get(month) ?? []);
    return {
      month,
      ...totals,
      savingsRate: totals.income > 0 ? (totals.income - totals.expense) / totals.income : null,
    };
  });
}

export const WEEKDAY_LABELS = ["Lun", "Mar", "Mer", "Jeu", "Ven", "Sam", "Dim"] as const;

export interface WeekdayPoint {
  weekday: number; // 1..7
  label: string;
  total: number;
  /** Nombre de jours de ce type dans la période observée. */
  occurrences: number;
  /** Dépense moyenne pour ce jour de semaine. */
  average: number;
}

/**
 * Dépense moyenne par jour de semaine sur les `months` derniers mois finissant à `endMonth`,
 * jours futurs exclus. Les récurrents sont exclus : le loyer d'un lundi ne dit rien des habitudes.
 * On moyenne par occurrence (un mois a 4 ou 5 lundis), sinon la comparaison est biaisée.
 */
export function weekdayAverages(
  transactions: Transaction[],
  endMonth: MonthKey,
  today: ISODate,
  months = 3,
): WeekdayPoint[] {
  const startMonth = shiftMonth(endMonth, -(months - 1));
  const totals = Array<number>(8).fill(0);
  const occurrences = Array<number>(8).fill(0);
  for (let i = 0; i < months; i++) {
    for (const date of monthDates(shiftMonth(startMonth, i))) {
      if (date <= today) occurrences[isoWeekday(date)] += 1;
    }
  }
  const startDate = `${startMonth}-01`;
  for (const t of transactions) {
    if (t.type !== "expense" || t.recurringId) continue;
    if (t.date < startDate || monthOf(t.date) > endMonth || t.date > today) continue;
    totals[isoWeekday(t.date)] += t.amount;
  }
  return WEEKDAY_LABELS.map((label, i) => {
    const weekday = i + 1;
    const total = Math.round(totals[weekday] * 100) / 100;
    const occ = occurrences[weekday];
    return { weekday, label, total, occurrences: occ, average: occ > 0 ? total / occ : 0 };
  });
}

/* ------------------------------------------------------------------ */
/* Insights (règles déterministes, pas d'IA)                           */
/* ------------------------------------------------------------------ */

export type InsightTone = "neutral" | "positive" | "warning" | "negative";

export interface Insight {
  id: string;
  tone: InsightTone;
  /** Données brutes ; la mise en forme du texte est faite par l'UI (formatage MAD / %). */
  kind: "budget-pace" | "budget-result" | "category-over" | "category-change" | "biggest-expense";
  categoryId?: string;
  value?: number;
  ratio?: number;
  daysRemaining?: number;
  transactionId?: string;
}

/** Seuil sous lequel une variation par catégorie n'est pas significative (MAD sur le mois précédent). */
export const INSIGHT_MIN_BASE = 200;

export function computeInsights(
  transactions: Transaction[],
  categories: Category[],
  month: MonthKey,
  today: ISODate,
  settings: Pick<Settings, "monthlyBudget" | "monthlyIncome">,
  limit = 3,
): Insight[] {
  const summary = monthSummary(transactions, month, today, settings);
  if (summary.timing.status === "future") return [];
  const out: Insight[] = [];
  const realized = inMonth(transactions, month).filter((t) => t.date <= today);
  const expenses = realized.filter((t) => t.type === "expense");
  if (expenses.length === 0) return [];

  // 1. Catégorie au-delà de son budget propre (la plus en dépassement).
  const perCat = totalsByCategory(expenses);
  const over = perCat
    .map((c) => {
      const cat = categories.find((k) => k.id === c.categoryId);
      return cat?.monthlyBudget ? { c, ratio: c.total / cat.monthlyBudget } : null;
    })
    .filter((x): x is { c: CategoryTotal; ratio: number } => x !== null && x.ratio > 1)
    .sort((a, b) => b.ratio - a.ratio)[0];
  if (over) {
    out.push({
      id: `over-${over.c.categoryId}`,
      kind: "category-over",
      tone: "negative",
      categoryId: over.c.categoryId,
      ratio: over.ratio - 1,
      value: over.c.total,
    });
  }

  // 2. Rythme vs budget global.
  if (summary.budgetUsage !== null) {
    if (summary.timing.status === "current") {
      // Le jugement repose sur la projection (récurrents sortis du rythme), comme le KPI :
      // comparer au prorata linéaire accuserait à tort le loyer payé le 1er.
      const projected = summary.projection / summary.budget;
      const tone: InsightTone = summary.budgetUsage > 1 ? "negative" : projected > 1 ? "warning" : "positive";
      out.push({
        id: "pace",
        kind: "budget-pace",
        tone,
        ratio: summary.budgetUsage,
        value: summary.projection,
        daysRemaining: summary.timing.daysRemaining - 1,
      });
    } else {
      out.push({
        id: "result",
        kind: "budget-result",
        tone: summary.budgetUsage > 1 ? "negative" : "positive",
        ratio: summary.budgetUsage,
        value: summary.spent,
      });
    }
  }

  // 3. Plus forte variation par catégorie vs mois précédent, à période comparable :
  //    mois courant → du 1er au jour J des deux mois ; mois passé → mois complets.
  const prevMonth = shiftMonth(month, -1);
  const cutoffDay = summary.timing.status === "current" ? summary.timing.daysElapsed : 31;
  const prevExpenses = inMonth(transactions, prevMonth).filter(
    (t) => t.type === "expense" && Number(t.date.slice(8, 10)) <= cutoffDay,
  );
  const prevPerCat = new Map(totalsByCategory(prevExpenses).map((c) => [c.categoryId, c.total]));
  const change = perCat
    .map((c) => {
      const before = prevPerCat.get(c.categoryId) ?? 0;
      return before >= INSIGHT_MIN_BASE ? { categoryId: c.categoryId, ratio: c.total / before - 1 } : null;
    })
    .filter((x): x is { categoryId: string; ratio: number } => x !== null && Math.abs(x.ratio) >= 0.1)
    .sort((a, b) => Math.abs(b.ratio) - Math.abs(a.ratio))[0];
  if (change) {
    out.push({
      id: `change-${change.categoryId}`,
      kind: "category-change",
      tone: change.ratio > 0 ? "warning" : "positive",
      categoryId: change.categoryId,
      ratio: change.ratio,
    });
  }

  // 4. Plus grosse dépense (hors récurrents : le loyer n'apprend rien).
  const biggest = [...expenses].filter((t) => !t.recurringId).sort((a, b) => b.amount - a.amount)[0];
  if (biggest) {
    out.push({
      id: `biggest-${biggest.id}`,
      kind: "biggest-expense",
      tone: "neutral",
      transactionId: biggest.id,
      categoryId: biggest.categoryId,
      value: biggest.amount,
    });
  }

  return out.slice(0, limit);
}

/* ------------------------------------------------------------------ */
/* Moyenne investie (pont vers le simulateur — utilisé en phase 4)     */
/* ------------------------------------------------------------------ */

/** Moyenne investie par mois sur les `months` mois COMPLETS précédant `currentMonth`. */
export function averageMonthlyInvestment(transactions: Transaction[], currentMonth: MonthKey, months = 3): number {
  const series = monthlySeries(transactions, shiftMonth(currentMonth, -1), months);
  return series.reduce((acc, p) => acc + p.investment, 0) / months;
}
