"use client";

import * as React from "react";
import { Archive, ArchiveRestore, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { TYPE_ORDER } from "@/config/presets";
import { formatMAD } from "@/lib/format";
import type { Category, TransactionType } from "@/lib/schemas/budget";
import { useBudgetStore } from "@/lib/stores/budget-store";
import { cn } from "@/lib/utils";
import { CategoryBadge } from "../category-icon";
import { ConfirmDialog } from "../confirm-dialog";
import { CategoryDialog } from "./category-dialog";

const TITLES: Record<TransactionType, string> = { expense: "Dépenses", investment: "Investissements", income: "Revenus" };

export function CategoriesManager() {
  const categories = useBudgetStore((s) => s.categories);
  const transactions = useBudgetStore((s) => s.transactions);
  const recurring = useBudgetStore((s) => s.recurring);
  const saveCategory = useBudgetStore((s) => s.saveCategory);
  const removeCategory = useBudgetStore((s) => s.removeCategory);

  const [editor, setEditor] = React.useState<{ category: Category | null; type: TransactionType } | null>(null);
  const [toRemove, setToRemove] = React.useState<Category | null>(null);
  const [notice, setNotice] = React.useState<string | null>(null);

  const usage = React.useMemo(() => {
    const m = new Map<string, number>();
    for (const t of transactions) m.set(t.categoryId, (m.get(t.categoryId) ?? 0) + 1);
    for (const r of recurring) m.set(r.categoryId, (m.get(r.categoryId) ?? 0) + 1);
    return m;
  }, [transactions, recurring]);

  return (
    <div className="space-y-4">
      <p aria-live="polite" className="text-sm text-muted-foreground empty:hidden">{notice}</p>
      {TYPE_ORDER.map((type) => {
        const list = categories.filter((c) => c.type === type).sort((a, b) => Number(a.archived) - Number(b.archived));
        return (
          <Card key={type}>
            <CardHeader className="flex-row items-center justify-between">
              <div className="space-y-1">
                <CardTitle>{TITLES[type]}</CardTitle>
                <CardDescription className="text-xs">{list.filter((c) => !c.archived).length} active(s)</CardDescription>
              </div>
              <Button size="sm" variant="outline" onClick={() => setEditor({ category: null, type })}>
                <Plus aria-hidden="true" /> Ajouter
              </Button>
            </CardHeader>
            <CardContent>
              <ul className="divide-y rounded-lg border">
                {list.map((c) => {
                  const used = usage.get(c.id) ?? 0;
                  return (
                    <li key={c.id} className={cn("flex items-center gap-3 px-3 py-2", c.archived && "opacity-60")}>
                      <CategoryBadge icon={c.icon} color={c.color} />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm">
                          {c.name}
                          {c.archived ? <span className="ml-2 rounded border px-1.5 py-0.5 text-[10px] text-muted-foreground">Archivée</span> : null}
                        </p>
                        <p className="text-xs text-muted-foreground tabular">
                          {[c.monthlyBudget ? `Budget ${formatMAD(c.monthlyBudget, { decimals: 0 })}` : null, used ? `${used} opération(s)` : "Inutilisée"].filter(Boolean).join(" · ")}
                        </p>
                      </div>
                      <Button variant="ghost" size="icon-sm" aria-label={`Modifier ${c.name}`} onClick={() => setEditor({ category: c, type })} className="text-muted-foreground">
                        <Pencil />
                      </Button>
                      {c.archived ? (
                        <Button variant="ghost" size="icon-sm" aria-label={`Restaurer ${c.name}`} onClick={() => saveCategory({ ...c, archived: false })} className="text-muted-foreground">
                          <ArchiveRestore />
                        </Button>
                      ) : (
                        <Button variant="ghost" size="icon-sm" aria-label={used ? `Archiver ${c.name}` : `Supprimer ${c.name}`} onClick={() => setToRemove(c)} className="text-muted-foreground">
                          {used ? <Archive /> : <Trash2 />}
                        </Button>
                      )}
                    </li>
                  );
                })}
              </ul>
            </CardContent>
          </Card>
        );
      })}

      <CategoryDialog
        open={editor !== null}
        onOpenChange={(o) => !o && setEditor(null)}
        category={editor?.category ?? null}
        type={editor?.type ?? "expense"}
        onSave={(c) => {
          saveCategory(c);
          setEditor(null);
          setNotice(`« ${c.name} » enregistrée.`);
        }}
      />

      <ConfirmDialog
        open={toRemove !== null}
        onOpenChange={(o) => !o && setToRemove(null)}
        title={toRemove && usage.get(toRemove.id) ? "Archiver la catégorie ?" : "Supprimer la catégorie ?"}
        description={
          toRemove && usage.get(toRemove.id)
            ? `« ${toRemove.name} » est utilisée par ${usage.get(toRemove.id)} opération(s) : elle sera archivée (masquée à la saisie, historique conservé).`
            : `« ${toRemove?.name} » n'est utilisée nulle part et sera supprimée définitivement.`
        }
        confirmLabel={toRemove && usage.get(toRemove.id) ? "Archiver" : "Supprimer"}
        destructive={!(toRemove && usage.get(toRemove.id))}
        onConfirm={() => {
          if (!toRemove) return;
          const result = removeCategory(toRemove.id);
          setNotice(result === "archived" ? `« ${toRemove.name} » archivée.` : `« ${toRemove.name} » supprimée.`);
        }}
      />
    </div>
  );
}
