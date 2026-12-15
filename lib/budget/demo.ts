/**
 * Données de démonstration : 3 mois (les 2 précédents + le mois en cours) d'un profil réaliste
 * (cadre à Casablanca, ~16 000 MAD nets). Générateur pseudo-aléatoire à graine : même `today`
 * et même graine ⇒ mêmes données (tests reproductibles).
 */
import { t } from "@/lib/i18n";
import { defaultCategories } from "@/config/presets";
import type { ISODate } from "@/lib/format";
import { generateRecurringForMonth } from "@/lib/finance/recurring";
import { isoWeekday, monthDates, monthOf, shiftMonth } from "@/lib/finance/budget";
import type { BudgetData, Category, PaymentMethod, RecurringRule, Transaction } from "@/lib/schemas/budget";

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const CATEGORY_BUDGETS: Record<string, number> = {
  "cat-alimentation": 2200,
  "cat-restaurants": 900,
  "cat-transport": 900,
  "cat-shopping": 800,
  "cat-loisirs": 600,
};

export function generateDemoData(today: ISODate, seed = 20261214): BudgetData {
  const rand = mulberry32(seed);
  const between = (min: number, max: number) => Math.round((min + rand() * (max - min)) / 5) * 5;
  const chance = (p: number) => rand() < p;
  const pick = <T,>(items: readonly T[]) => items[Math.floor(rand() * items.length)];

  let counter = 0;
  const makeId = () => `demo-${(++counter).toString(36)}`;
  const now = `${today}T08:00:00.000Z`;

  const currentMonth = monthOf(today);
  const firstMonth = shiftMonth(currentMonth, -2);
  const startDate = `${firstMonth}-01`;

  const categories: Category[] = defaultCategories().map((c) =>
    CATEGORY_BUDGETS[c.id] ? { ...c, monthlyBudget: CATEGORY_BUDGETS[c.id] } : c,
  );

  const rule = (
    id: string,
    label: string,
    amount: number,
    type: RecurringRule["type"],
    categoryId: string,
    dayOfMonth: number,
  ): RecurringRule => ({ id, label: t(label), amount, type, categoryId, dayOfMonth, startDate, active: true });

  const recurring: RecurringRule[] = [
    rule("rec-loyer", "Loyer", 4500, "expense", "cat-logement", 1),
    rule("rec-fibre", "Internet fibre", 349, "expense", "cat-abonnements", 5),
    rule("rec-mobile", "Forfait mobile", 99, "expense", "cat-abonnements", 8),
    rule("rec-streaming", "Streaming vidéo", 65, "expense", "cat-abonnements", 12),
    rule("rec-opcvm", "Versement OPCVM", 1000, "investment", "cat-opcvm", 10),
    rule("rec-salaire", "Salaire", 16000, "income", "cat-salaire", 27),
  ];

  const transactions: Transaction[] = [];
  const recurringLog: string[] = [];
  const add = (
    date: ISODate,
    amount: number,
    type: Transaction["type"],
    categoryId: string,
    note?: string,
    paymentMethod?: PaymentMethod,
  ) => transactions.push({ id: makeId(), date, amount, type, categoryId, note: note === undefined ? undefined : t(note), paymentMethod, createdAt: now });

  for (let m = 0; m < 3; m++) {
    const month = shiftMonth(firstMonth, m);
    const gen = generateRecurringForMonth({ rules: recurring, month, log: recurringLog, existing: transactions, makeId, now });
    transactions.push(...gen.transactions.map((t) => ({ ...t, paymentMethod: "transfer" as const })));
    recurringLog.push(...gen.keys);

    // Dépenses variables : uniquement jusqu'à aujourd'hui (le futur ne contient que les récurrents prévus).
    for (const date of monthDates(month).filter((d) => d <= today)) {
      const weekday = isoWeekday(date);
      const weekend = weekday >= 6;
      const day = Number(date.slice(8, 10));

      if (chance(weekend ? 0.35 : 0.14)) {
        add(date, between(100, weekend ? 520 : 260), "expense", "cat-alimentation", pick(["Marjane", "Carrefour Market", "Épicerie", "Marché"]), pick(["card", "cash"] as const));
      }
      if (chance(weekend ? 0.6 : 0.4)) {
        add(date, between(25, weekend ? 260 : 110), "expense", "cat-restaurants", pick(["Café", "Déjeuner", "Brunch", "Dîner"]), pick(["card", "cash"] as const));
      }
      if (!weekend && chance(0.45)) {
        add(date, between(20, 50), "expense", "cat-transport", pick(["Petit taxi", "Tramway", "Careem"]), "cash");
      }
      if (weekday === 1 && chance(0.6)) add(date, between(250, 350), "expense", "cat-transport", "Carburant", "card");
      if (chance(0.04)) add(date, between(150, 900), "expense", "cat-shopping", pick(["Vêtements", "Maison", "High-tech"]), "card");
      if (weekend && chance(0.35)) add(date, between(80, 350), "expense", "cat-loisirs", pick(["Cinéma", "Sortie", "Sport", "Concert"]), "card");
      if (chance(0.035)) add(date, between(150, 450), "expense", "cat-sante", pick(["Pharmacie", "Consultation"]), "cash");
      if (chance(0.03)) add(date, between(200, 700), "expense", "cat-famille", pick(["Cadeau", "Aide famille"]), "cash");
      if (day === 15) add(date, between(320, 480), "expense", "cat-logement", "Électricité & eau (Lydec)", "transfer");
      if (day === 6) add(date, between(1000, 2000), "investment", "cat-bourse", pick(["Achat IAM", "Achat ATW", "Achat BCP"]), "transfer");
      if (day === 20 && chance(0.6)) add(date, between(500, 1500), "investment", "cat-epargne", "Virement épargne", "transfer");
      if (day === 18 && chance(0.5)) add(date, between(2000, 4500), "income", "cat-freelance", "Mission freelance", "transfer");
    }
  }

  return {
    transactions,
    categories,
    recurring,
    settings: { currency: "MAD", monthlyBudget: 11000, monthlyIncome: 16000, weekStartsOn: 1, savingsGoalPct: 20 },
    recurringLog,
  };
}
