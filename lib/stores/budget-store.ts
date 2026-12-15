"use client";

/**
 * Store du budget.
 *
 * Flux : composant → action du store → (1) mise à jour optimiste de l'état (2) écriture via le Repository.
 * Les composants ne touchent jamais au localStorage. Pour Supabase (phase 5) : `setRepository(new SupabaseRepository())`.
 *
 * Note sur `persist` : les DONNÉES passent par le Repository (CRUD par entité, migrable vers une base
 * distante). Le middleware `persist` de Zustand sérialise tout le store d'un bloc : il est réservé
 * aux préférences d'interface (thème…).
 */
import { create } from "zustand";
import { defaultCategories } from "@/config/presets";
import { generateDemoData } from "@/lib/budget/demo";
import { generateRecurringForMonth } from "@/lib/finance/recurring";
import { monthOf, type MonthKey } from "@/lib/finance/budget";
import { toISODate, type ISODate } from "@/lib/format";
import { createId } from "@/lib/id";
import type { BudgetData, Category, RecurringRule, Settings, Transaction, TransactionInput } from "@/lib/schemas/budget";
import { LocalRepository } from "@/lib/storage/local-repository";
import type { Repository } from "@/lib/storage/repository";

let repository: Repository | null = null;

function repo(): Repository {
  repository ??= new LocalRepository();
  return repository;
}

/** Injection (tests, ou Supabase en phase 5). */
export function setRepository(next: Repository) {
  repository = next;
}

type Status = "idle" | "loading" | "ready" | "error";

interface BudgetState extends BudgetData {
  status: Status;
  error: string | null;
  /** Date du jour, figée au chargement (évite tout `new Date()` pendant le rendu). */
  today: ISODate;
  /** Mois affiché sur le tableau de bord. */
  month: MonthKey;

  init: () => Promise<void>;
  setMonth: (month: MonthKey) => void;
  goToToday: () => void;
  dismissError: () => void;

  addTransaction: (input: TransactionInput) => Transaction;
  updateTransaction: (id: string, input: TransactionInput) => void;
  deleteTransaction: (id: string) => Transaction | undefined;
  duplicateTransaction: (id: string) => void;
  restoreTransaction: (transaction: Transaction) => void;

  saveCategory: (category: Category) => void;
  /** Supprime si inutilisée, sinon archive. Retourne ce qui a été fait. */
  removeCategory: (id: string) => "deleted" | "archived";

  saveRecurring: (rule: RecurringRule) => void;
  deleteRecurring: (id: string) => void;

  saveSettings: (settings: Settings) => void;
  completeOnboarding: (settings: Settings, enabledCategoryIds: string[]) => Promise<void>;

  loadDemo: () => Promise<void>;
  importData: (data: BudgetData) => Promise<void>;
  reset: () => Promise<void>;
  exportData: () => BudgetData;
}

const EMPTY: BudgetData = { transactions: [], categories: [], recurring: [], settings: null, recurringLog: [] };

export const useBudgetStore = create<BudgetState>()((set, get) => {
  /** Écrit en arrière-plan ; en cas d'échec (quota localStorage…), affiche une erreur. */
  const write = (op: (r: Repository) => Promise<void>) => {
    op(repo()).catch((error: unknown) => {
      console.error("[Horizon] Échec d'enregistrement", error);
      set({ error: "L'enregistrement a échoué. Vos dernières modifications risquent d'être perdues." });
    });
  };

  /** Génère les récurrents manquants du mois (idempotent). */
  const ensureRecurring = (month: MonthKey) => {
    const s = get();
    if (!s.settings) return;
    const { transactions, keys } = generateRecurringForMonth({
      rules: s.recurring,
      month,
      log: s.recurringLog,
      existing: s.transactions,
      makeId: createId,
      now: new Date().toISOString(),
    });
    if (keys.length === 0) return;
    set({ transactions: [...s.transactions, ...transactions], recurringLog: [...s.recurringLog, ...keys] });
    write(async (r) => {
      if (transactions.length) await r.upsertTransactions(transactions);
      await r.appendRecurringLog(keys);
    });
  };

  const hydrate = (data: BudgetData) => {
    set({ ...data, status: "ready", error: null });
    ensureRecurring(get().month);
  };

  return {
    ...EMPTY,
    status: "idle",
    error: null,
    today: "1970-01-01",
    month: "1970-01",

    init: async () => {
      if (get().status === "loading" || get().status === "ready") return;
      const today = toISODate(new Date());
      set({ status: "loading", today, month: monthOf(today) });
      const source = repo();
      try {
        const data = await source.load();
        if (source !== repository) return; // source changée pendant le chargement (connexion…)
        hydrate(data);
      } catch (error) {
        if (source !== repository) return;
        console.error(error);
        set({ status: "error", error: "Impossible de charger vos données." });
      }
    },

    setMonth: (month) => {
      set({ month });
      ensureRecurring(month);
    },

    goToToday: () => get().setMonth(monthOf(get().today)),

    dismissError: () => set({ error: null }),

    addTransaction: (input) => {
      const t: Transaction = { ...input, id: createId(), createdAt: new Date().toISOString() };
      set((s) => ({ transactions: [...s.transactions, t] }));
      write((r) => r.upsertTransactions([t]));
      return t;
    },

    updateTransaction: (id, input) => {
      const prev = get().transactions.find((t) => t.id === id);
      if (!prev) return;
      const next: Transaction = { ...prev, ...input };
      // Champs optionnels vidés dans le formulaire : on les retire réellement.
      if (!input.note) delete next.note;
      if (!input.paymentMethod) delete next.paymentMethod;
      set((s) => ({ transactions: s.transactions.map((t) => (t.id === id ? next : t)) }));
      write((r) => r.upsertTransactions([next]));
    },

    deleteTransaction: (id) => {
      const prev = get().transactions.find((t) => t.id === id);
      set((s) => ({ transactions: s.transactions.filter((t) => t.id !== id) }));
      write((r) => r.deleteTransaction(id));
      return prev;
    },

    restoreTransaction: (transaction) => {
      set((s) => ({ transactions: [...s.transactions, transaction] }));
      write((r) => r.upsertTransactions([transaction]));
    },

    duplicateTransaction: (id) => {
      const src = get().transactions.find((t) => t.id === id);
      if (!src) return;
      // Une copie n'est plus une occurrence de récurrent.
      const { id: _id, createdAt: _c, recurringId: _r, ...input } = src;
      void _id;
      void _c;
      void _r;
      get().addTransaction(input);
    },

    saveCategory: (category) => {
      set((s) => ({
        categories: s.categories.some((c) => c.id === category.id)
          ? s.categories.map((c) => (c.id === category.id ? category : c))
          : [...s.categories, category],
      }));
      write((r) => r.upsertCategory(category));
    },

    removeCategory: (id) => {
      const s = get();
      const used = s.transactions.some((t) => t.categoryId === id) || s.recurring.some((r) => r.categoryId === id);
      if (used) {
        const cat = s.categories.find((c) => c.id === id);
        if (cat) get().saveCategory({ ...cat, archived: true });
        return "archived";
      }
      set({ categories: s.categories.filter((c) => c.id !== id) });
      write((r) => r.deleteCategory(id));
      return "deleted";
    },

    saveRecurring: (rule) => {
      set((s) => ({
        recurring: s.recurring.some((r) => r.id === rule.id)
          ? s.recurring.map((r) => (r.id === rule.id ? rule : r))
          : [...s.recurring, rule],
      }));
      write((r) => r.upsertRecurring(rule));
      ensureRecurring(monthOf(get().today));
      if (get().month !== monthOf(get().today)) ensureRecurring(get().month);
    },

    deleteRecurring: (id) => {
      const { today } = get();
      // L'historique réalisé est conservé ; les occurrences futures prévues sont retirées.
      const removed = get().transactions.filter((t) => t.recurringId === id && t.date > today);
      set((s) => ({
        recurring: s.recurring.filter((r) => r.id !== id),
        transactions: s.transactions.filter((t) => !removed.includes(t)),
      }));
      write(async (r) => {
        await r.deleteRecurring(id);
        for (const t of removed) await r.deleteTransaction(t.id);
      });
    },

    saveSettings: (settings) => {
      set({ settings });
      write((r) => r.saveSettings(settings));
    },

    completeOnboarding: async (settings, enabledCategoryIds) => {
      const enabled = new Set(enabledCategoryIds);
      const categories = defaultCategories().map((c) => ({ ...c, archived: !enabled.has(c.id) }));
      const data: BudgetData = { ...EMPTY, categories, settings };
      await repo().replaceAll(data);
      hydrate(data);
    },

    loadDemo: async () => {
      const data = generateDemoData(get().today);
      await repo().replaceAll(data);
      hydrate(data);
      set({ month: monthOf(get().today) });
    },

    importData: async (data) => {
      await repo().replaceAll(data);
      hydrate(data);
    },

    reset: async () => {
      await repo().clear();
      set({ ...EMPTY, error: null, month: monthOf(get().today) });
    },

    exportData: () => {
      const { transactions, categories, recurring, settings, recurringLog } = get();
      return { transactions, categories, recurring, settings, recurringLog };
    },
  };
});

/**
 * Change de source de données (connexion / déconnexion) : si le budget était déjà chargé,
 * il est vidé puis rechargé depuis la nouvelle source. Sinon, le prochain `init` l'utilisera.
 */
export async function switchBudgetRepository(next: Repository) {
  repository = next;
  const { status } = useBudgetStore.getState();
  if (status === "idle") return;
  useBudgetStore.setState({ ...EMPTY, status: "idle", error: null });
  await useBudgetStore.getState().init();
}

/** Charge le store au montage (idempotent). */
export function initBudgetStore() {
  return useBudgetStore.getState().init();
}
