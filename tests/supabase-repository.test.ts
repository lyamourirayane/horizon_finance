import { beforeEach, describe, expect, it, vi } from "vitest";
import { DEFAULT_SETTINGS, defaultCategories } from "@/config/presets";
import { generateDemoData } from "@/lib/budget/demo";
import { LocalRepository, type KeyValueStorage } from "@/lib/storage/local-repository";
import { emptyBudgetData } from "@/lib/storage/repository";
import {
  SupabaseRepository, fromItems, planMigration, toItems, type BudgetItem, type BudgetItemsGateway, type ItemKind,
} from "@/lib/storage/supabase-repository";
import { setRepository, switchBudgetRepository, useBudgetStore } from "@/lib/stores/budget-store";

/** Passerelle en mémoire : se comporte comme la table budget_items d'UN utilisateur (clé kind + id). */
class MemoryGateway implements BudgetItemsGateway {
  rows = new Map<string, BudgetItem>();
  calls: string[] = [];
  private k = (kind: ItemKind, id: string) => `${kind}/${id}`;
  async list() { this.calls.push("list"); return [...this.rows.values()].map((r) => structuredClone(r)); }
  async upsert(items: BudgetItem[]) { this.calls.push(`upsert:${items.length}`); for (const it of items) this.rows.set(this.k(it.kind, it.id), structuredClone(it)); }
  async remove(kind: ItemKind, id: string) { this.calls.push(`remove:${kind}`); this.rows.delete(this.k(kind, id)); }
  async replaceAll(items: BudgetItem[]) { this.calls.push(`replaceAll:${items.length}`); this.rows.clear(); await this.upsert(items); }
}

class MemoryStorage implements KeyValueStorage {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

const TODAY = "2026-12-15";
const flush = () => new Promise((r) => setTimeout(r, 0));

describe("SupabaseRepository", () => {
  let gw: MemoryGateway;
  let repo: SupabaseRepository;
  beforeEach(() => {
    gw = new MemoryGateway();
    repo = new SupabaseRepository(gw);
  });

  it("aller-retour complet : replaceAll puis load rendent les mêmes données", async () => {
    const demo = generateDemoData(TODAY, 7);
    await repo.replaceAll(demo);
    const loaded = await repo.load();
    expect(loaded.transactions).toHaveLength(demo.transactions.length);
    expect(new Set(loaded.transactions.map((t) => t.id))).toEqual(new Set(demo.transactions.map((t) => t.id)));
    expect(loaded.settings).toEqual(demo.settings);
    expect(loaded.categories).toHaveLength(demo.categories.length);
    expect(new Set(loaded.recurringLog)).toEqual(new Set(demo.recurringLog));
  });

  it("opérations unitaires", async () => {
    await repo.saveSettings(DEFAULT_SETTINGS);
    const cat = defaultCategories()[0];
    await repo.upsertCategory(cat);
    const t = { id: "t1", date: TODAY, amount: 10, type: "expense" as const, categoryId: cat.id, createdAt: "2026-12-15T10:00:00.000Z" };
    await repo.upsertTransactions([t]);
    await repo.upsertTransactions([{ ...t, amount: 12 }]);
    await repo.appendRecurringLog(["r:2026-12", "r:2026-12"]);
    let d = await repo.load();
    expect(d.transactions).toEqual([{ ...t, amount: 12 }]);
    expect(d.recurringLog).toEqual(["r:2026-12"]);
    await repo.deleteTransaction("t1");
    await repo.deleteCategory(cat.id);
    d = await repo.load();
    expect(d.transactions).toHaveLength(0);
    expect(d.categories).toHaveLength(0);
    await repo.clear();
    expect(await repo.load()).toEqual(emptyBudgetData());
  });

  it("ignore une ligne distante invalide sans bloquer le reste", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
    gw.rows.set("transaction/bad", { kind: "transaction", id: "bad", data: { amount: -5 } });
    await repo.saveSettings(DEFAULT_SETTINGS);
    const d = await repo.load();
    expect(d.transactions).toHaveLength(0);
    expect(d.settings).toEqual(DEFAULT_SETTINGS);
    expect(warn).toHaveBeenCalled();
    warn.mockRestore();
  });

  it("replaceAll refuse des données invalides (rien n'est écrit)", async () => {
    const bad = { ...emptyBudgetData(), transactions: [{ id: "x", date: "nope", amount: -1, type: "expense", categoryId: "c", createdAt: "" }] };
    // @ts-expect-error données volontairement invalides
    await expect(repo.replaceAll(bad)).rejects.toThrow();
    expect(gw.calls.some((c) => c.startsWith("replaceAll"))).toBe(false);
  });

  it("toItems / fromItems sont inverses", () => {
    const demo = generateDemoData(TODAY, 3);
    const back = fromItems(toItems(demo));
    expect(back.settings).toEqual(demo.settings);
    expect(back.transactions.length).toBe(demo.transactions.length);
  });
});

describe("planMigration", () => {
  const demo = generateDemoData(TODAY, 1);
  it("rien en local", () => expect(planMigration(emptyBudgetData(), demo).kind).toBe("nothing"));
  it("compte vide : import", () => expect(planMigration(demo, emptyBudgetData())).toEqual({ kind: "import", localTransactions: demo.transactions.length }));
  it("identiques : in-sync", () => expect(planMigration(demo, structuredClone(demo)).kind).toBe("in-sync"));
  it("différents : conflit", () => {
    const other = generateDemoData(TODAY, 2);
    expect(planMigration(demo, other).kind).toBe("conflict");
  });
});

describe("bascule local → compte", () => {
  it("le store recharge depuis la nouvelle source et y écrit ensuite", async () => {
    const storage = new MemoryStorage();
    const local = new LocalRepository(storage);
    await local.replaceAll(generateDemoData(TODAY, 4));
    setRepository(local);
    useBudgetStore.setState({ status: "idle", ...emptyBudgetData() });
    await useBudgetStore.getState().init();
    expect(useBudgetStore.getState().transactions.length).toBeGreaterThan(0);

    // Connexion : compte vide → store vide (onboarding), données locales intactes.
    const gw = new MemoryGateway();
    const remote = new SupabaseRepository(gw);
    await switchBudgetRepository(remote);
    expect(useBudgetStore.getState().status).toBe("ready");
    expect(useBudgetStore.getState().settings).toBeNull();
    expect((await local.load()).transactions.length).toBeGreaterThan(0);

    // Migration : import du local dans le compte puis rechargement.
    await remote.replaceAll(await local.load());
    await switchBudgetRepository(remote);
    const count = useBudgetStore.getState().transactions.length;
    expect(count).toBe((await local.load()).transactions.length);

    // Les écritures suivantes vont dans le compte, pas dans le stockage local.
    const s = useBudgetStore.getState();
    s.addTransaction({ date: s.today, amount: 99, type: "expense", categoryId: s.categories[0].id });
    await flush();
    expect((await remote.load()).transactions.length).toBeGreaterThanOrEqual(count + 1);
    expect((await local.load()).transactions.length).toBe(count);
  });
});
