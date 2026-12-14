/**
 * Valeurs par défaut et référentiels d'Horizon.
 * Phase 2 : catégories et réglages du budget. (Phase 3 : taux de référence, inflation.)
 */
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
