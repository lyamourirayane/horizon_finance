import { beforeEach, describe, expect, it } from "vitest";
import { DEFAULT_SETTINGS } from "@/config/presets";
import { shiftMonth } from "@/lib/finance/budget";
import { LocalRepository, type KeyValueStorage } from "@/lib/storage/local-repository";
import { setRepository, useBudgetStore } from "@/lib/stores/budget-store";

class MemoryStorage implements KeyValueStorage {
  map = new Map<string, string>();
  getItem(k: string) { return this.map.get(k) ?? null; }
  setItem(k: string, v: string) { this.map.set(k, v); }
  removeItem(k: string) { this.map.delete(k); }
}

const flush = () => new Promise((r) => setTimeout(r, 0));
let storage: MemoryStorage;

beforeEach(async () => {
  storage = new MemoryStorage();
  setRepository(new LocalRepository(storage));
  useBudgetStore.setState({ status: "idle", transactions: [], categories: [], recurring: [], settings: null, recurringLog: [] });
  await useBudgetStore.getState().init();
});

describe("store budget", () => {
  it("onboarding puis CRUD, persistés via le repository", async () => {
    const s = useBudgetStore.getState();
    expect(s.status).toBe("ready");
    expect(s.settings).toBeNull();
    await s.completeOnboarding(DEFAULT_SETTINGS, ["cat-alimentation", "cat-salaire"]);
    const st = useBudgetStore.getState();
    expect(st.categories.filter((c) => !c.archived).map((c) => c.id)).toEqual(["cat-alimentation", "cat-salaire"]);

    const t = st.addTransaction({ date: st.today, amount: 42, type: "expense", categoryId: "cat-alimentation" });
    st.duplicateTransaction(t.id);
    st.updateTransaction(t.id, { date: st.today, amount: 50, type: "expense", categoryId: "cat-alimentation", note: "Marché" });
    await flush();
    const reloaded = await new LocalRepository(storage).load();
    expect(reloaded.transactions.map((x) => x.amount).sort()).toEqual([42, 50]);
    expect(reloaded.transactions.find((x) => x.id === t.id)?.note).toBe("Marché");
  });

  it("récurrents : générés à l'ouverture du mois, une seule fois, même après suppression", async () => {
    const s = useBudgetStore.getState();
    await s.completeOnboarding(DEFAULT_SETTINGS, ["cat-logement"]);
    const month = useBudgetStore.getState().month;
    useBudgetStore.getState().saveRecurring({ id: "r1", label: "Loyer", amount: 4500, type: "expense", categoryId: "cat-logement", dayOfMonth: 1, startDate: `${month}-01`, active: true });
    const occ = () => useBudgetStore.getState().transactions.filter((t) => t.recurringId === "r1");
    expect(occ()).toHaveLength(1);

    useBudgetStore.getState().setMonth(shiftMonth(month, 1));
    useBudgetStore.getState().setMonth(month);
    useBudgetStore.getState().setMonth(shiftMonth(month, 1));
    expect(occ()).toHaveLength(2);

    useBudgetStore.getState().deleteTransaction(occ()[0].id);
    useBudgetStore.getState().setMonth(month);
    expect(occ()).toHaveLength(1);
  });

  it("catégorie utilisée → archivée ; inutilisée → supprimée", async () => {
    const s = useBudgetStore.getState();
    await s.completeOnboarding(DEFAULT_SETTINGS, ["cat-alimentation", "cat-sante"]);
    const st = useBudgetStore.getState();
    st.addTransaction({ date: st.today, amount: 10, type: "expense", categoryId: "cat-alimentation" });
    expect(st.removeCategory("cat-alimentation")).toBe("archived");
    expect(useBudgetStore.getState().categories.find((c) => c.id === "cat-alimentation")?.archived).toBe(true);
    expect(useBudgetStore.getState().removeCategory("cat-sante")).toBe("deleted");
    expect(useBudgetStore.getState().categories.some((c) => c.id === "cat-sante")).toBe(false);
  });

  it("démo puis réinitialisation", async () => {
    await useBudgetStore.getState().loadDemo();
    expect(useBudgetStore.getState().transactions.length).toBeGreaterThan(100);
    await useBudgetStore.getState().reset();
    expect(useBudgetStore.getState().settings).toBeNull();
    expect((await new LocalRepository(storage).load()).transactions).toEqual([]);
  });
});
