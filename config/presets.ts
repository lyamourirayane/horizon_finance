/**
 * Valeurs par défaut et référentiels d'Horizon.
 * Phase 2 : catégories et réglages du budget. (Phase 3 : taux de référence, inflation.)
 */
import { t } from "@/lib/i18n";
import type { Category, Settings, TransactionType } from "@/lib/schemas/budget";

/** Palette catégorielle : teintes moyennes, lisibles en pastille sur fond clair ET sombre. */
export const CATEGORY_COLORS = [
  "#3b82f6", // bleu
  "#10b981", // émeraude
  "#f59e0b", // ambre
  "#ef4444", // rouge
  "#8b5cf6", // violet
  "#06b6d4", // cyan
  "#f97316", // orange
  "#84cc16", // lime
  "#ec4899", // rose
  "#14b8a6", // sarcelle
  "#6366f1", // indigo
  "#78716c", // pierre
] as const;

type DefaultCategory = Omit<Category, "archived">;

export const DEFAULT_CATEGORIES: DefaultCategory[] = [
  // Dépenses
  { id: "cat-logement", name: "Logement", icon: "home", color: "#3b82f6", type: "expense" },
  { id: "cat-alimentation", name: "Alimentation", icon: "shopping-cart", color: "#10b981", type: "expense" },
  { id: "cat-restaurants", name: "Restaurants & cafés", icon: "coffee", color: "#f59e0b", type: "expense" },
  { id: "cat-transport", name: "Transport", icon: "car", color: "#06b6d4", type: "expense" },
  { id: "cat-sante", name: "Santé", icon: "heart-pulse", color: "#ef4444", type: "expense" },
  { id: "cat-abonnements", name: "Abonnements", icon: "repeat", color: "#8b5cf6", type: "expense" },
  { id: "cat-shopping", name: "Shopping", icon: "shopping-bag", color: "#ec4899", type: "expense" },
  { id: "cat-loisirs", name: "Loisirs", icon: "gamepad", color: "#f97316", type: "expense" },
  { id: "cat-famille", name: "Famille", icon: "users", color: "#14b8a6", type: "expense" },
  { id: "cat-education", name: "Éducation", icon: "graduation-cap", color: "#6366f1", type: "expense" },
  { id: "cat-autres", name: "Autres", icon: "ellipsis", color: "#78716c", type: "expense" },
  // Investissement
  { id: "cat-bourse", name: "Bourse (BVC)", icon: "candlestick", color: "#1e40af", type: "investment" },
  { id: "cat-opcvm", name: "OPCVM", icon: "chart-pie", color: "#3b82f6", type: "investment" },
  { id: "cat-epargne", name: "Épargne", icon: "piggy-bank", color: "#10b981", type: "investment" },
  { id: "cat-crypto", name: "Crypto", icon: "bitcoin", color: "#f59e0b", type: "investment" },
  { id: "cat-autre-placement", name: "Autre placement", icon: "landmark", color: "#78716c", type: "investment" },
  // Revenus
  { id: "cat-salaire", name: "Salaire", icon: "briefcase", color: "#10b981", type: "income" },
  { id: "cat-freelance", name: "Freelance", icon: "laptop", color: "#06b6d4", type: "income" },
  { id: "cat-autre-revenu", name: "Autre", icon: "banknote", color: "#78716c", type: "income" },
];

const DEFAULT_NAMES = new Map(DEFAULT_CATEGORIES.map((c) => [c.id, c.name]));

/**
 * Nom affiché d'une catégorie. Les catégories par défaut sont stockées sous leur nom source (français) :
 * tant que l'utilisateur ne les renomme pas, elles s'affichent dans la langue de l'interface.
 */
export function categoryName(category: Pick<Category, "id" | "name">): string {
  return DEFAULT_NAMES.get(category.id) === category.name ? t(category.name) : category.name;
}

export function defaultCategories(): Category[] {
  return DEFAULT_CATEGORIES.map((c) => ({ ...c, archived: false }));
}

export const DEFAULT_SETTINGS: Settings = {
  currency: "MAD",
  monthlyBudget: 8000,
  monthlyIncome: 15000,
  weekStartsOn: 1,
  savingsGoalPct: 20,
};

/** Seuils de la barre de progression du budget. */
export const BUDGET_WARNING_RATIO = 0.8;
export const BUDGET_DANGER_RATIO = 1;

export const TYPE_ORDER: TransactionType[] = ["expense", "investment", "income"];

/* ------------------------------------------------------------------ */
/* Simulateur d'investissement (phase 3)                               */
/* ------------------------------------------------------------------ */

export interface RateReference {
  id: string;
  label: string;
  /** Taux annuel moyen en % (5 = 5 %). Valeurs INDICATIVES, à vérifier avant usage. */
  taux: number;
  description: string;
  source: string;
}

/**
 * ⚠️ Valeurs indicatives à vérifier (ordres de grandeur historiques, pas des prévisions).
 * Les taux sont nominaux, avant impôts et frais.
 */
export const INVESTMENT_REFERENCES: RateReference[] = [
  {
    id: "livret",
    label: "Compte sur carnet",
    taux: 2.5,
    description: "Épargne bancaire liquide. Taux minimum réglementé, révisé chaque semestre.",
    source: "Bank Al-Maghrib, taux minimum des comptes sur carnet",
  },
  {
    id: "bdt",
    label: "Bons du Trésor",
    taux: 3.5,
    description: "Obligations de l'État marocain, maturités moyennes à longues (5 à 10 ans).",
    source: "Bank Al-Maghrib, courbe des taux des BDT (marché secondaire)",
  },
  {
    id: "opcvm",
    label: "OPCVM diversifié",
    taux: 5,
    description: "Fonds mixte actions / obligations, frais de gestion inclus.",
    source: "ASFIM, indices de performance des OPCVM",
  },
  {
    id: "masi",
    label: "MASI (actions Maroc)",
    taux: 7,
    description: "Bourse de Casablanca sur longue période, dividendes réinvestis. Forte volatilité à court terme.",
    source: "Bourse de Casablanca, historique de l'indice MASI",
  },
  {
    id: "sp500",
    label: "S&P 500",
    taux: 10,
    description: "Actions américaines, ~10 % nominal historique long terme, dividendes réinvestis, en USD (hors effet de change).",
    source: "S&P Dow Jones Indices, performance historique long terme",
  },
];

export const CUSTOM_REFERENCE_ID = "custom";

/** Inflation annuelle par défaut, en % (Maroc : ~1 à 2 % sur longue période, avec des pics en 2022-2023). */
export const DEFAULT_INFLATION_PCT = 2;

/** Références superposées par défaut dans le comparateur. */
export const DEFAULT_COMPARE_IDS = ["livret", "opcvm", "sp500"] as const;
export const MAX_COMPARE = 3;

/* ------------------------------------------------------------------ */
/* Crédit                                                              */
/* ------------------------------------------------------------------ */

export type LoanType = "immobilier" | "consommation" | "auto";

export interface LoanPreset {
  id: LoanType;
  label: string;
  amount: number;
  years: number;
  /** Taux nominal annuel en %. */
  ratePct: number;
  /** Frais de dossier en % du montant emprunté. */
  feesPct: number;
  /** Assurance emprunteur, taux annuel en %. */
  insurancePct: number;
  insuranceBase: "initial" | "remaining";
}

/**
 * ⚠️ Ordres de grandeur INDICATIFS du marché marocain (à vérifier auprès des banques) :
 * le type ne change que les valeurs par défaut, tous les champs restent modifiables.
 */
export const LOAN_PRESETS: Record<LoanType, LoanPreset> = {
  immobilier: { id: "immobilier", label: "Immobilier", amount: 1_000_000, years: 20, ratePct: 4.5, feesPct: 0.5, insurancePct: 0.35, insuranceBase: "remaining" },
  consommation: { id: "consommation", label: "Consommation", amount: 100_000, years: 5, ratePct: 7.5, feesPct: 1, insurancePct: 0.5, insuranceBase: "initial" },
  auto: { id: "auto", label: "Auto", amount: 250_000, years: 5, ratePct: 6.5, feesPct: 1, insurancePct: 0.4, insuranceBase: "initial" },
};

/** TVA sur les intérêts des crédits au Maroc (paramétrable dans le simulateur). */
export const DEFAULT_LOAN_VAT_PCT = 10;
