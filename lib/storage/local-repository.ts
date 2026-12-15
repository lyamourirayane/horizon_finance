/**
 * Implémentation localStorage du `Repository`.
 *
 * Stockage versionné : { schemaVersion, data }. À chaque évolution du modèle :
 *   1. incrémenter CURRENT_SCHEMA_VERSION,
 *   2. ajouter une migration `n → n+1` dans MIGRATIONS (fonction pure sur l'objet brut).
 * Les données sont validées par Zod après migration. Données corrompues : on les met de côté
 * sous une clé de secours (jamais de perte silencieuse) et on repart d'un état vide.
 */
import { t } from "@/lib/i18n";
import { budgetDataSchema, type BudgetData } from "@/lib/schemas/budget";
import { emptyBudgetData, type Repository } from "./repository";

export const STORAGE_KEY = "horizon-budget";
export const CURRENT_SCHEMA_VERSION = 1;

type Migration = (data: unknown) => unknown;

/** MIGRATIONS[n] transforme des données de version n en version n+1. */
export const MIGRATIONS: Record<number, Migration> = {
  // Exemple pour la v2 : 1: (d) => ({ ...(d as object), nouveauChamp: [] }),
};

interface StoredEnvelope {
  schemaVersion: number;
  data: unknown;
}

export function migrate(envelope: StoredEnvelope): BudgetData {
  let { schemaVersion: version, data } = envelope;
  if (version > CURRENT_SCHEMA_VERSION) {
    throw new Error(t("Données créées par une version plus récente d'Horizon (v{version}).", { version }));
  }
  while (version < CURRENT_SCHEMA_VERSION) {
    const step = MIGRATIONS[version];
    if (!step) throw new Error(t("Migration manquante depuis la v{version}.", { version }));
    data = step(data);
    version += 1;
  }
  return budgetDataSchema.parse(data);
}

export interface KeyValueStorage {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export class LocalRepository implements Repository {
  private cache: BudgetData | null = null;

  constructor(
    private readonly storage: KeyValueStorage = globalThis.localStorage,
    private readonly key = STORAGE_KEY,
  ) {}

  private read(): BudgetData {
    if (this.cache) return this.cache;
    const raw = this.storage.getItem(this.key);
    if (!raw) {
      this.cache = emptyBudgetData();
      return this.cache;
    }
    try {
      this.cache = migrate(JSON.parse(raw) as StoredEnvelope);
    } catch (error) {
      console.error("[Horizon] Données locales illisibles, mises de côté.", error);
      this.storage.setItem(`${this.key}-corrupt-${Date.now()}`, raw);
      this.cache = emptyBudgetData();
      this.write(this.cache);
    }
    return this.cache;
  }

  private write(data: BudgetData) {
    this.cache = data;
    const envelope: StoredEnvelope = { schemaVersion: CURRENT_SCHEMA_VERSION, data };
    this.storage.setItem(this.key, JSON.stringify(envelope));
  }

  private update(fn: (data: BudgetData) => BudgetData) {
    this.write(fn(this.read()));
  }

  async load(): Promise<BudgetData> {
    this.cache = null; // relit toujours la source (autre onglet, import…)
    return structuredClone(this.read());
  }

  async upsertTransactions(transactions: BudgetData["transactions"]) {
    const byId = new Map(transactions.map((t) => [t.id, t]));
    this.update((d) => {
      const kept = d.transactions.map((t) => byId.get(t.id) ?? t);
      const existing = new Set(d.transactions.map((t) => t.id));
      return { ...d, transactions: [...kept, ...transactions.filter((t) => !existing.has(t.id))] };
    });
  }

  async deleteTransaction(id: string) {
    this.update((d) => ({ ...d, transactions: d.transactions.filter((t) => t.id !== id) }));
  }

  async upsertCategory(category: BudgetData["categories"][number]) {
    this.update((d) => ({ ...d, categories: upsert(d.categories, category) }));
  }

  async deleteCategory(id: string) {
    this.update((d) => ({ ...d, categories: d.categories.filter((c) => c.id !== id) }));
  }

  async upsertRecurring(rule: BudgetData["recurring"][number]) {
    this.update((d) => ({ ...d, recurring: upsert(d.recurring, rule) }));
  }

  async deleteRecurring(id: string) {
    this.update((d) => ({ ...d, recurring: d.recurring.filter((r) => r.id !== id) }));
  }

  async saveSettings(settings: NonNullable<BudgetData["settings"]>) {
    this.update((d) => ({ ...d, settings }));
  }

  async appendRecurringLog(keys: string[]) {
    if (keys.length === 0) return;
    this.update((d) => ({ ...d, recurringLog: [...new Set([...d.recurringLog, ...keys])] }));
  }

  async replaceAll(data: BudgetData) {
    this.write(budgetDataSchema.parse(data));
  }

  async clear() {
    this.cache = null;
    this.storage.removeItem(this.key);
  }
}

function upsert<T extends { id: string }>(list: T[], item: T): T[] {
  return list.some((x) => x.id === item.id) ? list.map((x) => (x.id === item.id ? item : x)) : [...list, item];
}
