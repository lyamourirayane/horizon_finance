import { beforeEach, describe, expect, it, vi } from "vitest";
import { CURRENT_SCHEMA_VERSION, LocalRepository, MIGRATIONS, STORAGE_KEY, migrate, type KeyValueStorage } from "@/lib/storage/local-repository";
import { defaultCategories, DEFAULT_SETTINGS } from "@/config/presets";
import type { Transaction } from "@/lib/schemas/budget";

class MemoryStorage implements KeyValueStorage {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

const t = (id: string, amount = 10): Transaction => ({ id, date: "2026-12-14", amount, type: "expense", categoryId: "cat-autres", createdAt: "2026-12-14T00:00:00Z" });

describe("LocalRepository", () => {
  let storage: MemoryStorage;
  let repo: LocalRepository;
  beforeEach(() => {
    storage = new MemoryStorage();
    repo = new LocalRepository(storage);
  });

  it("démarre vide (onboarding requis)", async () => {
    const d = await repo.load();
    expect(d.settings).toBeNull();
    expect(d.transactions).toEqual([]);
  });

  it("CRUD transactions + persistance versionnée", async () => {
    await repo.upsertTransactions([t("a"), t("b")]);
    await repo.upsertTransactions([t("a", 99)]);
    await repo.deleteTransaction("b");
    const fresh = new LocalRepository(storage);
    expect((await fresh.load()).transactions).toEqual([t("a", 99)]);
    expect(JSON.parse(storage.getItem(STORAGE_KEY)!).schemaVersion).toBe(CURRENT_SCHEMA_VERSION);
  });

  it("catégories, réglages, journal récurrent dédoublonné", async () => {
    await repo.upsertCategory(defaultCategories()[0]);
    await repo.upsertCategory({ ...defaultCategories()[0], archived: true });
    await repo.saveSettings(DEFAULT_SETTINGS);
    await repo.appendRecurringLog(["r:2026-12", "r:2026-12"]);
    await repo.appendRecurringLog(["r:2026-12"]);
    const d = await repo.load();
    expect(d.categories).toHaveLength(1);
    expect(d.categories[0].archived).toBe(true);
    expect(d.settings).toEqual(DEFAULT_SETTINGS);
    expect(d.recurringLog).toEqual(["r:2026-12"]);
  });

  it("load renvoie une copie : muter le résultat ne corrompt pas le stockage", async () => {
    await repo.upsertTransactions([t("a")]);
    const d = await repo.load();
    d.transactions[0].amount = 1;
    expect((await repo.load()).transactions[0].amount).toBe(10);
  });

  it("met de côté des données corrompues au lieu de les perdre", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    storage.setItem(STORAGE_KEY, "{pas du json");
    const d = await repo.load();
    expect(d.transactions).toEqual([]);
    const backup = [...storage.map.keys()].find((k) => k.startsWith(`${STORAGE_KEY}-corrupt-`));
    expect(backup && storage.getItem(backup)).toBe("{pas du json");
  });

  it("refuse les données invalides à l'import", async () => {
    await expect(repo.replaceAll({ transactions: [{ ...t("x"), amount: -1 }], categories: [], recurring: [], settings: null, recurringLog: [] })).rejects.toThrow();
  });

  it("clear efface tout", async () => {
    await repo.upsertTransactions([t("a")]);
    await repo.clear();
    expect((await repo.load()).transactions).toEqual([]);
  });
});

describe("migrations", () => {
  it("applique les migrations dans l'ordre", () => {
    const empty = { transactions: [], categories: [], recurring: [], settings: null, recurringLog: [] };
    expect(migrate({ schemaVersion: CURRENT_SCHEMA_VERSION, data: empty })).toEqual(empty);
    // Simule une v0 hypothétique sans recurringLog.
    MIGRATIONS[0] = (d) => ({ ...(d as object), recurringLog: [] });
    const { recurringLog: _omit, ...v0 } = empty;
    void _omit;
    expect(migrate({ schemaVersion: 0, data: v0 })).toEqual(empty);
    delete MIGRATIONS[0];
  });
  it("refuse des données d'une version future", () => {
    expect(() => migrate({ schemaVersion: CURRENT_SCHEMA_VERSION + 1, data: {} })).toThrow(/newer version/);
  });
});
