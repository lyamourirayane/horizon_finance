/**
 * Implémentation Supabase du `Repository`.
 *
 * Le repository ne parle qu'à une « passerelle » minimale (`BudgetItemsGateway`) : la logique
 * (assemblage, validation Zod, diff) est testée avec une passerelle en mémoire, la passerelle Supabase
 * se contente de traduire en requêtes (table `budget_items`, cf. supabase/migrations).
 */
import type { SupabaseClient } from "@supabase/supabase-js";
import {
  budgetDataSchema, categorySchema, recurringRuleSchema, settingsSchema, transactionSchema,
  type BudgetData, type Category, type RecurringRule, type Settings, type Transaction,
} from "@/lib/schemas/budget";
import { emptyBudgetData, type Repository } from "./repository";

export type ItemKind = "transaction" | "category" | "recurring" | "settings" | "recurring_log";

export interface BudgetItem {
  kind: ItemKind;
  id: string;
  data: unknown;
}

export interface BudgetItemsGateway {
  list(): Promise<BudgetItem[]>;
  upsert(items: BudgetItem[]): Promise<void>;
  remove(kind: ItemKind, id: string): Promise<void>;
  /** Remplace atomiquement toutes les lignes de l'utilisateur. */
  replaceAll(items: BudgetItem[]): Promise<void>;
}

const SETTINGS_ID = "settings";

export function toItems(data: BudgetData): BudgetItem[] {
  return [
    ...data.transactions.map((t) => ({ kind: "transaction" as const, id: t.id, data: t })),
    ...data.categories.map((c) => ({ kind: "category" as const, id: c.id, data: c })),
    ...data.recurring.map((r) => ({ kind: "recurring" as const, id: r.id, data: r })),
    ...(data.settings ? [{ kind: "settings" as const, id: SETTINGS_ID, data: data.settings }] : []),
    ...data.recurringLog.map((key) => ({ kind: "recurring_log" as const, id: key, data: {} })),
  ];
}

/** Lignes → données. Une ligne invalide est ignorée (signalée en console) plutôt que de tout bloquer. */
export function fromItems(items: BudgetItem[]): BudgetData {
  const data = emptyBudgetData();
  const parse = <T,>(schema: { safeParse(v: unknown): { success: true; data: T } | { success: false } }, item: BudgetItem): T | null => {
    const r = schema.safeParse(item.data);
    if (r.success) return r.data;
    console.warn(`[Horizon] Élément distant ignoré (${item.kind} ${item.id}) : format invalide.`);
    return null;
  };
  for (const item of items) {
    switch (item.kind) {
      case "transaction": {
        const t = parse<Transaction>(transactionSchema, item);
        if (t) data.transactions.push(t);
        break;
      }
      case "category": {
        const c = parse<Category>(categorySchema, item);
        if (c) data.categories.push(c);
        break;
      }
      case "recurring": {
        const r = parse<RecurringRule>(recurringRuleSchema, item);
        if (r) data.recurring.push(r);
        break;
      }
      case "settings":
        data.settings = parse<Settings>(settingsSchema, item);
        break;
      case "recurring_log":
        data.recurringLog.push(item.id);
        break;
    }
  }
  data.transactions.sort((a, b) => a.date.localeCompare(b.date) || a.createdAt.localeCompare(b.createdAt));
  return data;
}

export class SupabaseRepository implements Repository {
  constructor(private readonly gateway: BudgetItemsGateway) {}

  async load(): Promise<BudgetData> {
    return fromItems(await this.gateway.list());
  }
  async upsertTransactions(transactions: Transaction[]) {
    if (transactions.length) await this.gateway.upsert(transactions.map((t) => ({ kind: "transaction", id: t.id, data: t })));
  }
  async deleteTransaction(id: string) {
    await this.gateway.remove("transaction", id);
  }
  async upsertCategory(category: Category) {
    await this.gateway.upsert([{ kind: "category", id: category.id, data: category }]);
  }
  async deleteCategory(id: string) {
    await this.gateway.remove("category", id);
  }
  async upsertRecurring(rule: RecurringRule) {
    await this.gateway.upsert([{ kind: "recurring", id: rule.id, data: rule }]);
  }
  async deleteRecurring(id: string) {
    await this.gateway.remove("recurring", id);
  }
  async saveSettings(settings: Settings) {
    await this.gateway.upsert([{ kind: "settings", id: SETTINGS_ID, data: settings }]);
  }
  async appendRecurringLog(keys: string[]) {
    if (keys.length) await this.gateway.upsert([...new Set(keys)].map((key) => ({ kind: "recurring_log", id: key, data: {} })));
  }
  async replaceAll(data: BudgetData) {
    await this.gateway.replaceAll(toItems(budgetDataSchema.parse(data)));
  }
  async clear() {
    await this.gateway.replaceAll([]);
  }
}

const TABLE = "budget_items";
const PAGE = 1000; // limite par défaut de PostgREST
const CHUNK = 500;

/** Passerelle Supabase : RLS côté base, `user_id` explicite côté requêtes (défense en profondeur). */
export class SupabaseGateway implements BudgetItemsGateway {
  constructor(
    private readonly client: SupabaseClient,
    private readonly userId: string,
  ) {}

  async list(): Promise<BudgetItem[]> {
    const out: BudgetItem[] = [];
    for (let from = 0; ; from += PAGE) {
      const { data, error } = await this.client
        .from(TABLE)
        .select("kind,id,data")
        .eq("user_id", this.userId)
        .order("kind")
        .order("id")
        .range(from, from + PAGE - 1);
      if (error) throw error;
      out.push(...(data as BudgetItem[]));
      if (!data || data.length < PAGE) return out;
    }
  }

  async upsert(items: BudgetItem[]) {
    for (let i = 0; i < items.length; i += CHUNK) {
      const rows = items.slice(i, i + CHUNK).map((it) => ({ ...it, user_id: this.userId }));
      const { error } = await this.client.from(TABLE).upsert(rows, { onConflict: "user_id,kind,id" });
      if (error) throw error;
    }
  }

  async remove(kind: ItemKind, id: string) {
    const { error } = await this.client.from(TABLE).delete().eq("user_id", this.userId).eq("kind", kind).eq("id", id);
    if (error) throw error;
  }

  async replaceAll(items: BudgetItem[]) {
    const { error } = await this.client.rpc("replace_budget_items", { items });
    if (error) throw error;
  }
}

/* ------------------------------------------------------------------ */
/* Migration des données locales vers le compte                        */
/* ------------------------------------------------------------------ */

export type MigrationPlan =
  /** Rien en local : rien à proposer. */
  | { kind: "nothing" }
  /** Local rempli, compte vide : import direct. */
  | { kind: "import"; localTransactions: number }
  /** Les deux ont des données : l'utilisateur choisit (remplacer le compte ou garder le compte). */
  | { kind: "conflict"; localTransactions: number; remoteTransactions: number }
  /** Données identiques des deux côtés. */
  | { kind: "in-sync" };

const hasData = (d: BudgetData) => d.settings !== null || d.transactions.length > 0;

export function planMigration(local: BudgetData, remote: BudgetData): MigrationPlan {
  if (!hasData(local)) return { kind: "nothing" };
  if (!hasData(remote)) return { kind: "import", localTransactions: local.transactions.length };
  const ids = (d: BudgetData) => d.transactions.map((t) => `${t.id}:${t.amount}:${t.date}`).sort().join("|");
  if (ids(local) === ids(remote) && JSON.stringify(local.settings) === JSON.stringify(remote.settings)) return { kind: "in-sync" };
  return { kind: "conflict", localTransactions: local.transactions.length, remoteTransactions: remote.transactions.length };
}
