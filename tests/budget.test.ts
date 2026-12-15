import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { setCurrentLocale } from "@/lib/i18n";
import {
  averageMonthlyInvestment,
  calendarWeeks,
  computeInsights,
  cumulativeSeries,
  heatmapCap,
  daysInMonth,
  monthDates,
  monthSummary,
  monthTiming,
  monthTotals,
  monthlySeries,
  shiftMonth,
  sumAmounts,
  totalsByCategory,
  totalsByDay,
  weekdayAverages,
} from "@/lib/finance/budget";
import { generateRecurringForMonth, occurrenceDate, recurringKey } from "@/lib/finance/recurring";
import { generateDemoData } from "@/lib/budget/demo";
import { csvNumber, toCSV, transactionsToCSV } from "@/lib/csv";
import { defaultCategories } from "@/config/presets";
import { budgetDataSchema, transactionInputSchema, type RecurringRule, type Transaction } from "@/lib/schemas/budget";

let n = 0;
function tx(date: string, amount: number, type: Transaction["type"] = "expense", categoryId = "cat-alimentation", extra: Partial<Transaction> = {}): Transaction {
  return { id: `t${++n}`, date, amount, type, categoryId, createdAt: "2026-01-01T00:00:00Z", ...extra };
}

const settings = { monthlyBudget: 3000, monthlyIncome: 10000 };

describe("calendrier", () => {
  it.each([
    ["2026-02", 28],
    ["2028-02", 29],
    ["2026-04", 30],
    ["2026-12", 31],
    ["2100-02", 28], // séculaire non bissextile
    ["2000-02", 29],
  ])("%s a %i jours", (month, days) => {
    expect(daysInMonth(month)).toBe(days);
    expect(monthDates(month)).toHaveLength(days);
    expect(monthDates(month).at(-1)).toBe(`${month}-${days}`);
  });

  it("shiftMonth traverse les années", () => {
    expect(shiftMonth("2026-12", 1)).toBe("2027-01");
    expect(shiftMonth("2026-01", -1)).toBe("2025-12");
    expect(shiftMonth("2026-03", -12)).toBe("2025-03");
  });

  it("grille lundi → dimanche", () => {
    // Décembre 2026 commence un mardi.
    const weeks = calendarWeeks("2026-12");
    expect(weeks[0][0]).toBeNull();
    expect(weeks[0][1]).toBe("2026-12-01");
    expect(weeks.every((w) => w.length === 7)).toBe(true);
    expect(weeks.flat().filter(Boolean)).toHaveLength(31);
    // Février 2021 : commence un lundi, 28 jours ⇒ exactement 4 semaines.
    expect(calendarWeeks("2021-02")).toHaveLength(4);
  });

  it("monthTiming", () => {
    expect(monthTiming("2026-12", "2026-12-14")).toEqual({ status: "current", daysInMonth: 31, daysElapsed: 14, daysRemaining: 18 });
    expect(monthTiming("2026-11", "2026-12-14").status).toBe("past");
    expect(monthTiming("2027-01", "2026-12-14")).toMatchObject({ status: "future", daysElapsed: 0, daysRemaining: 31 });
  });
});

describe("agrégations", () => {
  const data = [
    tx("2026-02-01", 100),
    tx("2026-02-01", 50.1, "expense", "cat-restaurants"),
    tx("2026-02-28", 0.2, "expense", "cat-restaurants"),
    tx("2026-02-10", 1000, "investment", "cat-bourse"),
    tx("2026-02-25", 9000, "income", "cat-salaire"),
    tx("2026-03-01", 999),
  ];

  it("somme sans erreur flottante", () => {
    expect(sumAmounts([tx("2026-01-01", 0.1), tx("2026-01-01", 0.2)])).toBe(0.3);
  });

  it("totaux du mois par type, mois de 28 jours", () => {
    expect(monthTotals(data, "2026-02")).toEqual({ expense: 150.3, investment: 1000, income: 9000 });
  });

  it("totaux par jour : un point par jour, jours vides inclus, pastilles triées", () => {
    const days = totalsByDay(data, "2026-02");
    expect(days).toHaveLength(28);
    expect(days[0]).toMatchObject({ date: "2026-02-01", expense: 150.1, count: 2, expenseCategoryIds: ["cat-alimentation", "cat-restaurants"] });
    expect(days[1]).toMatchObject({ expense: 0, count: 0, expenseCategoryIds: [] });
    expect(days[27].expense).toBe(0.2);
    expect(days[9]).toMatchObject({ expense: 0, investment: 1000 });
  });

  it("totaux par catégorie avec parts", () => {
    const cats = totalsByCategory(data.filter((t) => t.date.startsWith("2026-02")));
    expect(cats.map((c) => c.categoryId)).toEqual(["cat-alimentation", "cat-restaurants"]);
    expect(cats[0].total).toBe(100);
    expect(cats[1].total).toBe(50.3);
    expect(cats[0].share + cats[1].share).toBeCloseTo(1, 10);
  });

  it("série 12 mois : ordre chronologique et mois vides à zéro", () => {
    const series = monthlySeries(data, "2026-03", 12);
    expect(series).toHaveLength(12);
    expect(series[0].month).toBe("2025-04");
    expect(series[10]).toMatchObject({ month: "2026-02", expense: 150.3, income: 9000 });
    expect(series[10].savingsRate).toBeCloseTo((9000 - 150.3) / 9000, 10);
    expect(series[11]).toMatchObject({ month: "2026-03", expense: 999, savingsRate: null });
  });
});

describe("monthSummary (KPI)", () => {
  const today = "2026-04-10"; // avril : 30 jours
  const data = [
    tx("2026-04-01", 1500, "expense", "cat-logement", { recurringId: "rec-loyer" }),
    tx("2026-04-03", 200),
    tx("2026-04-10", 300),
    tx("2026-04-20", 100, "expense", "cat-abonnements", { recurringId: "rec-x" }), // prévu
    tx("2026-04-05", 500, "investment", "cat-bourse"),
    tx("2026-04-28", 8000, "income", "cat-salaire", { recurringId: "rec-sal" }),
  ];
  const s = monthSummary(data, "2026-04", today, settings);

  it("réalisé vs prévu", () => {
    expect(s.spent).toBe(2000);
    expect(s.planned).toBe(100);
    expect(s.budgetUsage).toBeCloseTo(2000 / 3000);
  });
  it("reste à dépenser et par jour (aujourd'hui inclus)", () => {
    expect(s.remaining).toBe(900);
    expect(s.timing.daysRemaining).toBe(21);
    expect(s.remainingPerDay).toBeCloseTo(900 / 21);
  });
  it("moyenne par jour écoulé", () => {
    expect(s.avgPerDay).toBe(200);
  });
  it("projection : récurrents + rythme des dépenses variables", () => {
    // récurrents 1600 + (500 variables / 10 jours) × 30
    expect(s.projection).toBeCloseTo(1600 + 50 * 30);
  });
  it("taux d'épargne sur la projection, revenu prévu compris", () => {
    expect(s.income).toBe(8000);
    expect(s.incomeIsEstimated).toBe(false);
    expect(s.savingsRate).toBeCloseTo((8000 - 3100) / 8000);
    expect(s.invested).toBe(500);
  });
  it("revenu des paramètres si aucun revenu saisi", () => {
    const s2 = monthSummary([tx("2026-04-02", 100)], "2026-04", today, settings);
    expect(s2.income).toBe(10000);
    expect(s2.incomeIsEstimated).toBe(true);
  });
  it("mois passé : projection = réel ; mois futur : prévu seulement", () => {
    const past = monthSummary(data, "2026-04", "2026-05-02", settings);
    expect(past.projection).toBe(2100);
    expect(past.remainingPerDay).toBeNull();
    const fut = monthSummary(data, "2026-04", "2026-03-15", settings);
    expect(fut.spent).toBe(0);
    expect(fut.projection).toBe(2100);
    expect(fut.avgPerDay).toBeNull();
  });
  it("pas de division par zéro sans budget ni revenu", () => {
    const z = monthSummary([], "2026-04", today, { monthlyBudget: 0, monthlyIncome: 0 });
    expect(z.budgetUsage).toBeNull();
    expect(z.savingsRate).toBeNull();
    expect(z.projection).toBe(0);
  });
});

describe("séries graphes", () => {
  it("cumul : s'arrête aujourd'hui, droite idéale linéaire, bande de dépassement", () => {
    const data = [tx("2026-02-01", 500), tx("2026-02-02", 100), tx("2026-02-20", 50)];
    const pts = cumulativeSeries(data, "2026-02", "2026-02-10", 2800);
    expect(pts).toHaveLength(28);
    expect(pts[0]).toMatchObject({ actual: 500, ideal: 100, excess: [100, 500] });
    expect(pts[9].actual).toBe(600);
    expect(pts[9].ideal).toBe(1000);
    expect(pts[9].excess).toEqual([1000, 1000]);
    expect(pts[10].actual).toBeNull();
    expect(pts[27].ideal).toBe(2800);
  });

  it("jours de semaine : moyenne par occurrence, hors récurrents et futur", () => {
    // Avril 2026 : le 6 est un lundi.
    const data = [
      tx("2026-04-06", 100),
      tx("2026-04-13", 300),
      tx("2026-04-13", 999, "expense", "cat-logement", { recurringId: "r" }),
      tx("2026-04-27", 1000), // futur
      tx("2026-04-12", 70, "income", "cat-salaire"),
    ];
    const pts = weekdayAverages(data, "2026-04", "2026-04-20", 1);
    const monday = pts[0];
    expect(monday.label).toBe("Lun");
    expect(monday.occurrences).toBe(3); // 6, 13, 20
    expect(monday.total).toBe(400);
    expect(monday.average).toBeCloseTo(400 / 3);
    expect(pts[6].total).toBe(0); // le revenu du dimanche n'est pas une dépense
  });

  it("moyenne investie sur 3 mois complets précédents", () => {
    const data = [tx("2026-01-05", 900, "investment"), tx("2026-03-05", 300, "investment"), tx("2026-04-05", 5000, "investment")];
    expect(averageMonthlyInvestment(data, "2026-04")).toBe(400);
  });
});

describe("récurrents", () => {
  const rules: RecurringRule[] = [
    { id: "r-loyer", label: "Loyer", amount: 4500, type: "expense", categoryId: "cat-logement", dayOfMonth: 1, startDate: "2026-01-01", active: true },
    { id: "r-fin", label: "Abonnement", amount: 99, type: "expense", categoryId: "cat-abonnements", dayOfMonth: 31, startDate: "2026-01-01", active: true },
    { id: "r-off", label: "Inactif", amount: 10, type: "expense", categoryId: "cat-autres", dayOfMonth: 5, startDate: "2026-01-01", active: false },
    { id: "r-tard", label: "Commence mi-mars", amount: 50, type: "expense", categoryId: "cat-autres", dayOfMonth: 10, startDate: "2026-03-15", endDate: "2026-05-31", active: true },
  ];
  let id = 0;
  const base = { rules, existing: [] as Transaction[], makeId: () => `g${++id}`, now: "2026-01-01T00:00:00Z" };

  it("jour 31 → dernier jour des mois courts (28 / 29 / 30)", () => {
    expect(occurrenceDate(rules[1], "2026-02")).toBe("2026-02-28");
    expect(occurrenceDate(rules[1], "2028-02")).toBe("2028-02-29");
    expect(occurrenceDate(rules[1], "2026-04")).toBe("2026-04-30");
    expect(occurrenceDate(rules[1], "2026-05")).toBe("2026-05-31");
  });

  it("respecte actif / date de début / date de fin", () => {
    expect(occurrenceDate(rules[2], "2026-02")).toBeNull();
    expect(occurrenceDate(rules[3], "2026-03")).toBeNull(); // le 10 est avant le 15
    expect(occurrenceDate(rules[3], "2026-04")).toBe("2026-04-10");
    expect(occurrenceDate(rules[3], "2026-06")).toBeNull();
  });

  it("est idempotent : deuxième ouverture du mois = rien de nouveau", () => {
    const first = generateRecurringForMonth({ ...base, month: "2026-02", log: [] });
    expect(first.transactions.map((t) => t.date)).toEqual(["2026-02-01", "2026-02-28"]);
    expect(first.transactions[0]).toMatchObject({ recurringId: "r-loyer", note: "Loyer", amount: 4500 });
    const second = generateRecurringForMonth({ ...base, month: "2026-02", log: first.keys, existing: first.transactions });
    expect(second.transactions).toEqual([]);
    expect(second.keys).toEqual([]);
  });

  it("une occurrence supprimée par l'utilisateur ne revient pas", () => {
    const first = generateRecurringForMonth({ ...base, month: "2026-02", log: [] });
    const again = generateRecurringForMonth({ ...base, month: "2026-02", log: first.keys, existing: [] });
    expect(again.transactions).toEqual([]);
  });

  it("ne duplique pas une occurrence présente mais absente du journal (import ancien)", () => {
    const existing = [tx("2026-02-01", 4500, "expense", "cat-logement", { recurringId: "r-loyer" })];
    const res = generateRecurringForMonth({ ...base, month: "2026-02", log: [], existing });
    expect(res.transactions.map((t) => t.recurringId)).toEqual(["r-fin"]);
    expect(res.keys).toContain(recurringKey("r-loyer", "2026-02"));
  });
});

describe("insights", () => {
  const cats = defaultCategories().map((c) => (c.id === "cat-restaurants" ? { ...c, monthlyBudget: 300 } : c));
  const data = [
    tx("2026-03-02", 400, "expense", "cat-restaurants"),
    tx("2026-03-03", 1000, "expense", "cat-alimentation"),
    tx("2026-04-02", 536, "expense", "cat-restaurants"),
    tx("2026-04-03", 900, "expense", "cat-alimentation"),
    tx("2026-04-03", 4500, "expense", "cat-logement", { recurringId: "loyer" }),
  ];
  const insights = computeInsights(data, cats, "2026-04", "2026-04-13", { monthlyBudget: 8000, monthlyIncome: 0 }, 10);

  it("détecte le dépassement d'un budget catégorie", () => {
    expect(insights[0]).toMatchObject({ kind: "category-over", categoryId: "cat-restaurants" });
    expect(insights[0].ratio).toBeCloseTo(536 / 300 - 1);
  });
  it("rythme du budget avec J-x", () => {
    const pace = insights.find((i) => i.kind === "budget-pace");
    expect(pace).toMatchObject({ daysRemaining: 17 });
    expect(pace?.ratio).toBeCloseTo(5936 / 8000);
  });
  it("variation la plus forte vs le mois précédent à période comparable", () => {
    const change = insights.find((i) => i.kind === "category-change");
    expect(change).toMatchObject({ categoryId: "cat-restaurants" });
    expect(change?.ratio).toBeCloseTo(0.34);
  });
  it("plus grosse dépense hors récurrents", () => {
    expect(insights.find((i) => i.kind === "biggest-expense")).toMatchObject({ value: 900 });
  });
  it("aucun insight sans dépense ou pour un mois futur", () => {
    expect(computeInsights([], cats, "2026-04", "2026-04-13", settings)).toEqual([]);
    expect(computeInsights(data, cats, "2026-05", "2026-04-13", settings)).toEqual([]);
  });
});

describe("validation Zod", () => {
  const ok = { date: "2026-12-14", amount: 120.5, type: "expense", categoryId: "cat-alimentation" };
  it("accepte une saisie valide", () => {
    expect(transactionInputSchema.safeParse(ok).success).toBe(true);
  });
  it.each([
    [{ amount: -5 }],
    [{ amount: 0 }],
    [{ amount: 10.123 }],
    [{ date: "2026-02-30" }],
    [{ type: "transfer" }],
    [{ categoryId: "" }],
  ])("rejette %j", (patch) => {
    expect(transactionInputSchema.safeParse({ ...ok, ...patch }).success).toBe(false);
  });
});

describe("données de démo", () => {
  const demo = generateDemoData("2026-12-14");
  it("sont valides et déterministes", () => {
    expect(budgetDataSchema.safeParse(demo).success).toBe(true);
    expect(generateDemoData("2026-12-14")).toEqual(demo);
  });
  it("couvrent 3 mois avec récurrents journalisés, sans dépense variable future", () => {
    const months = new Set(demo.transactions.map((t) => t.date.slice(0, 7)));
    expect([...months].sort()).toEqual(["2026-10", "2026-11", "2026-12"]);
    expect(demo.recurringLog).toContain("rec-loyer:2026-12");
    const future = demo.transactions.filter((t) => t.date > "2026-12-14");
    expect(future.length).toBeGreaterThan(0);
    expect(future.every((t) => t.recurringId)).toBe(true);
    // Rouvrir le mois ne génère rien.
    const again = generateRecurringForMonth({ rules: demo.recurring, month: "2026-12", log: demo.recurringLog, existing: demo.transactions, makeId: () => "x", now: "" });
    expect(again.transactions).toEqual([]);
  });
  it("donnent un profil plausible (dépenses entre 6 000 et 14 000 MAD sur un mois complet)", () => {
    const nov = monthTotals(demo.transactions, "2026-11");
    expect(nov.expense).toBeGreaterThan(6000);
    expect(nov.expense).toBeLessThan(14000);
    expect(nov.income).toBeGreaterThanOrEqual(16000);
  });
});

describe("CSV", () => {
  beforeAll(() => setCurrentLocale("fr"));
  afterAll(() => setCurrentLocale("en"));
  it("format Excel FR : ; et virgule décimale, échappement", () => {
    expect(csvNumber(1234.5)).toBe("1234,50");
    expect(toCSV([["a;b", 'il dit "ok"', 3.1]])).toBe('"a;b";"il dit ""ok""";3,10');
  });
  it("neutralise les formules", () => {
    expect(toCSV([["=SUM(A1)", "-12"]])).toBe("'=SUM(A1);-12");
  });
  it("exporte les transactions triées avec libellés français", () => {
    const csv = transactionsToCSV(
      [tx("2026-02-02", 10, "income", "cat-salaire"), tx("2026-02-01", 99.9, "expense", "cat-alimentation", { paymentMethod: "card", note: "Marché" })],
      defaultCategories(),
    );
    const lines = csv.split("\r\n");
    expect(lines[0]).toBe("Date;Type;Catégorie;Montant (MAD);Moyen de paiement;Note;Récurrent");
    expect(lines[1]).toBe("2026-02-01;Dépense;Alimentation;99,90;Carte;Marché;Non");
    expect(lines[2]).toBe("2026-02-02;Revenu;Salaire;10,00;;;Non");
  });
});

describe("correctifs phase 2", () => {
  it("heatmapCap : 90e centile, insensible au jour du loyer", () => {
    const data = [tx("2026-04-01", 4500), ...Array.from({ length: 10 }, (_, i) => tx(`2026-04-${String(i + 2).padStart(2, "0")}`, 100 + i * 10))];
    const cap = heatmapCap(totalsByDay(data, "2026-04"));
    expect(cap).toBe(190);
    expect(heatmapCap(totalsByDay([], "2026-04"))).toBe(0);
  });
  it("rythme : un loyer payé le 1er ne déclenche pas d'alerte si la projection tient", () => {
    const data = [
      tx("2026-04-01", 4500, "expense", "cat-logement", { recurringId: "loyer" }),
      ...Array.from({ length: 10 }, (_, i) => tx(`2026-04-${String(i + 1).padStart(2, "0")}`, 100)),
    ];
    const pace = computeInsights(data, defaultCategories(), "2026-04", "2026-04-10", { monthlyBudget: 9000, monthlyIncome: 0 }).find((i) => i.kind === "budget-pace");
    // 5500 / 9000 = 61 % à J+10/30 (prorata 33 %), mais projection = 4500 + 100 × 30 = 7500 < 9000.
    expect(pace).toMatchObject({ tone: "positive", value: 7500 });
  });
});

describe("CSV anglais", () => {
  it("séparateur virgule et point décimal", () => {
    expect(toCSV([["Amount", 1234.5]], "en")).toBe("Amount,1234.50");
    expect(toCSV([["a,b", 1]], "en")).toBe('"a,b",1.00');
  });
});
