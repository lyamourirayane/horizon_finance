"use client";

import * as React from "react";
import { ArrowDown, ArrowUp, ChevronLeft, ChevronRight, Pencil, Repeat, Search, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Segmented } from "@/components/ui/segmented";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { formatDate, formatDayMonth, type ISODate } from "@/lib/format";
import { PAYMENT_LABELS, TYPE_LABELS, type Category, type Transaction, type TransactionType } from "@/lib/schemas/budget";
import { CategoryBadge } from "./category-icon";
import { AmountText } from "./day-sheet";

const PAGE_SIZE = 15;
const ALL = "all";
type SortKey = "date" | "amount";

export function TransactionsTable({
  transactions,
  month,
  categories,
  onEdit,
  onDelete,
}: {
  transactions: Transaction[];
  month: string;
  categories: Category[];
  onEdit: (t: Transaction) => void;
  onDelete: (t: Transaction) => void;
}) {
  const [scope, setScope] = React.useState<"month" | "all">("month");
  const [type, setType] = React.useState<TransactionType | typeof ALL>(ALL);
  const [categoryId, setCategoryId] = React.useState<string>(ALL);
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<{ key: SortKey; dir: "asc" | "desc" }>({ key: "date", dir: "desc" });
  const [page, setPage] = React.useState(0);

  const catMap = React.useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);

  const rows = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    const filtered = transactions.filter((t) => {
      if (scope === "month" && !t.date.startsWith(month)) return false;
      if (type !== ALL && t.type !== type) return false;
      if (categoryId !== ALL && t.categoryId !== categoryId) return false;
      if (q) {
        const hay = `${t.note ?? ""} ${catMap.get(t.categoryId)?.name ?? ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    const dir = sort.dir === "asc" ? 1 : -1;
    return filtered.sort((a, b) => {
      const primary = sort.key === "date" ? a.date.localeCompare(b.date) : a.amount - b.amount;
      return (primary || a.createdAt.localeCompare(b.createdAt)) * dir;
    });
  }, [transactions, scope, month, type, categoryId, query, sort, catMap]);

  const pages = Math.max(1, Math.ceil(rows.length / PAGE_SIZE));
  const current = Math.min(page, pages - 1);
  const visible = rows.slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE);

  // Toute modification de filtre ramène à la première page.
  const withReset = <T,>(fn: (v: T) => void) => (v: T) => {
    fn(v);
    setPage(0);
  };

  const sortHeader = (key: SortKey, label: string, className?: string) => {
    const active = sort.key === key;
    return (
      <TableHead className={className} aria-sort={active ? (sort.dir === "asc" ? "ascending" : "descending") : "none"}>
        <button
          type="button"
          className="inline-flex items-center gap-1 hover:text-foreground"
          onClick={() => setSort({ key, dir: active && sort.dir === "desc" ? "asc" : "desc" })}
        >
          {label}
          {active ? sort.dir === "asc" ? <ArrowUp className="size-3" aria-hidden="true" /> : <ArrowDown className="size-3" aria-hidden="true" /> : null}
        </button>
      </TableHead>
    );
  };

  const typeCategories = categories.filter((c) => type === ALL || c.type === type);

  return (
    <Card>
      <CardHeader className="gap-4 sm:flex-row sm:items-center sm:justify-between">
        <CardTitle>Opérations</CardTitle>
        <Segmented
          size="sm"
          label="Période"
          value={scope}
          onValueChange={withReset(setScope)}
          options={[
            { value: "month", label: "Ce mois" },
            { value: "all", label: "Tout l'historique" },
          ]}
        />
      </CardHeader>
      <CardContent className="space-y-4">
        <div className="grid gap-2 sm:grid-cols-[1fr_180px_200px]">
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              aria-label="Rechercher dans les notes et catégories"
              placeholder="Rechercher…"
              value={query}
              onChange={(e) => withReset(setQuery)(e.target.value)}
              className="pl-10"
            />
          </div>
          <Select
            value={type}
            onValueChange={(v) => {
              withReset(setType)(v as TransactionType | typeof ALL);
              setCategoryId(ALL);
            }}
          >
            <SelectTrigger aria-label="Filtrer par type">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Tous les types</SelectItem>
              {(Object.keys(TYPE_LABELS) as TransactionType[]).map((t) => (
                <SelectItem key={t} value={t}>
                  {TYPE_LABELS[t]}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Select value={categoryId} onValueChange={withReset(setCategoryId)}>
            <SelectTrigger aria-label="Filtrer par catégorie">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ALL}>Toutes les catégories</SelectItem>
              {typeCategories.map((c) => (
                <SelectItem key={c.id} value={c.id}>
                  {c.name}
                  {c.archived ? " (archivée)" : ""}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {rows.length === 0 ? (
          <p className="py-10 text-center text-base text-muted-foreground">Aucune opération ne correspond à ces filtres.</p>
        ) : (
          <>
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  {sortHeader("date", "Date", "hidden w-36 sm:table-cell")}
                  <TableHead>Catégorie</TableHead>
                  <TableHead className="hidden md:table-cell">Note</TableHead>
                  <TableHead className="hidden lg:table-cell">Paiement</TableHead>
                  {sortHeader("amount", "Montant", "text-right [&>button]:ml-auto [&>button]:flex")}
                  <TableHead className="hidden w-20 sm:table-cell">
                    <span className="sr-only">Actions</span>
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {visible.map((t) => {
                  const cat = catMap.get(t.categoryId);
                  return (
                    <TableRow key={t.id}>
                      <TableCell className="hidden whitespace-nowrap text-muted-foreground sm:table-cell">{formatDate(t.date as ISODate)}</TableCell>
                      <TableCell>
                        <button
                          type="button"
                          onClick={() => onEdit(t)}
                          aria-label={`Modifier : ${cat?.name ?? "opération"}, ${formatDate(t.date)}`}
                          className="flex items-center gap-2 rounded-md text-left sm:pointer-events-none"
                          tabIndex={-1}
                        >
                          <CategoryBadge icon={cat?.icon ?? "ellipsis"} color={cat?.color ?? "#78716c"} className="size-6" />
                          <span className="min-w-0 max-w-[7rem] sm:max-w-none">
                            <span className="block truncate">{cat?.name ?? "Catégorie supprimée"}</span>
                            <span className="block text-sm text-muted-foreground sm:hidden">{formatDayMonth(t.date)}</span>
                          </span>
                          {t.recurringId ? <Repeat className="size-3 shrink-0 text-muted-foreground" aria-label="Récurrent" /> : null}
                        </button>
                      </TableCell>
                      <TableCell className="hidden max-w-56 truncate text-muted-foreground md:table-cell">{t.note ?? "—"}</TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{t.paymentMethod ? PAYMENT_LABELS[t.paymentMethod] : "—"}</TableCell>
                      <TableCell className="text-right">
                        <AmountText transaction={t} />
                      </TableCell>
                      <TableCell className="hidden sm:table-cell">
                        <span className="flex justify-end">
                          <Button variant="ghost" size="icon-sm" aria-label={`Modifier l'opération du ${formatDate(t.date)}`} onClick={() => onEdit(t)} className="text-muted-foreground">
                            <Pencil />
                          </Button>
                          <Button variant="ghost" size="icon-sm" aria-label={`Supprimer l'opération du ${formatDate(t.date)}`} onClick={() => onDelete(t)} className="text-muted-foreground">
                            <Trash2 />
                          </Button>
                        </span>
                      </TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
            <div className="flex items-center justify-between text-sm text-muted-foreground">
              <span className="tabular">
                {rows.length} opération{rows.length > 1 ? "s" : ""}
              </span>
              {pages > 1 ? (
                <span className="flex items-center gap-1">
                  <Button variant="ghost" size="icon-sm" disabled={current === 0} onClick={() => setPage(current - 1)} aria-label="Page précédente">
                    <ChevronLeft />
                  </Button>
                  <span className="tabular">
                    {current + 1} / {pages}
                  </span>
                  <Button variant="ghost" size="icon-sm" disabled={current >= pages - 1} onClick={() => setPage(current + 1)} aria-label="Page suivante">
                    <ChevronRight />
                  </Button>
                </span>
              ) : null}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}
