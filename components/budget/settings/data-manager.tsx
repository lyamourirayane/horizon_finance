"use client";

import * as React from "react";
import { Download, FileJson, RotateCcw, Sparkles, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CSV_BOM, transactionsToCSV } from "@/lib/csv";
import { downloadFile } from "@/lib/download";
import { backupFileSchema, firstIssue, type BackupFile, type BudgetData } from "@/lib/schemas/budget";
import { CURRENT_SCHEMA_VERSION, migrate } from "@/lib/storage/local-repository";
import { useBudgetStore } from "@/lib/stores/budget-store";
import { ConfirmDialog } from "../confirm-dialog";

type Pending = { kind: "import"; data: BudgetData; count: number } | { kind: "demo" } | { kind: "reset" } | null;

export function DataManager() {
  const exportData = useBudgetStore((s) => s.exportData);
  const importData = useBudgetStore((s) => s.importData);
  const loadDemo = useBudgetStore((s) => s.loadDemo);
  const reset = useBudgetStore((s) => s.reset);
  const today = useBudgetStore((s) => s.today);
  const count = useBudgetStore((s) => s.transactions.length);
  const fileRef = React.useRef<HTMLInputElement>(null);
  const [pending, setPending] = React.useState<Pending>(null);
  const [message, setMessage] = React.useState<{ tone: "ok" | "error"; text: string } | null>(null);

  function exportJSON() {
    const file: BackupFile = { app: "horizon", kind: "budget-backup", schemaVersion: CURRENT_SCHEMA_VERSION, exportedAt: new Date().toISOString(), data: exportData() };
    downloadFile(`horizon-sauvegarde-${today}.json`, JSON.stringify(file, null, 2), "application/json");
  }

  function exportCSV() {
    const d = exportData();
    downloadFile(`horizon-operations-${today}.csv`, CSV_BOM + transactionsToCSV(d.transactions, d.categories), "text/csv");
  }

  async function onFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setMessage(null);
    try {
      const json: unknown = JSON.parse(await file.text());
      const envelope = backupFileSchema.pick({ app: true, kind: true, schemaVersion: true }).safeParse(json);
      if (!envelope.success) throw new Error("Ce fichier n'est pas une sauvegarde Horizon.");
      const data = migrate({ schemaVersion: envelope.data.schemaVersion, data: (json as { data: unknown }).data });
      setPending({ kind: "import", data, count: data.transactions.length });
    } catch (error) {
      const text =
        error instanceof SyntaxError
          ? "Fichier JSON illisible."
          : error && typeof error === "object" && "issues" in error
            ? `Sauvegarde invalide : ${firstIssue(error as Parameters<typeof firstIssue>[0])}`
            : error instanceof Error
              ? error.message
              : "Import impossible.";
      setMessage({ tone: "error", text });
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>Sauvegarde et export</CardTitle>
          <CardDescription className="text-sm">Vos données restent sur cet appareil (navigateur). Exportez-les régulièrement.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Button variant="outline" className="justify-start" onClick={exportJSON}>
            <FileJson aria-hidden="true" /> Exporter une sauvegarde (JSON)
          </Button>
          <Button variant="outline" className="justify-start" onClick={exportCSV} disabled={count === 0}>
            <Download aria-hidden="true" /> Exporter les opérations (CSV)
          </Button>
          <Button variant="outline" className="justify-start" onClick={() => fileRef.current?.click()}>
            <Upload aria-hidden="true" /> Importer une sauvegarde…
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
          <p aria-live="polite" className={message?.tone === "error" ? "text-sm text-negative" : "text-sm text-positive"}>
            {message?.text}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Démo et réinitialisation</CardTitle>
          <CardDescription className="text-sm">Ces actions remplacent toutes vos données actuelles.</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Button variant="outline" className="justify-start" onClick={() => setPending({ kind: "demo" })}>
            <Sparkles aria-hidden="true" /> Charger des données de démo (3 mois)
          </Button>
          <Button variant="outline" className="justify-start text-negative hover:text-negative" onClick={() => setPending({ kind: "reset" })}>
            <RotateCcw aria-hidden="true" /> Réinitialiser Horizon
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={pending?.kind === "import" ? "Importer cette sauvegarde ?" : pending?.kind === "demo" ? "Charger les données de démo ?" : "Tout réinitialiser ?"}
        description={
          pending?.kind === "import"
            ? `La sauvegarde contient ${pending.count} opération(s). Elle remplacera vos ${count} opération(s) actuelle(s).`
            : pending?.kind === "demo"
              ? `Vos ${count} opération(s) actuelle(s) seront remplacées par 3 mois de données fictives. Exportez une sauvegarde avant si besoin.`
              : "Toutes vos opérations, catégories et réglages seront supprimés de cet appareil. Action irréversible."
        }
        confirmLabel={pending?.kind === "import" ? "Importer" : pending?.kind === "demo" ? "Charger la démo" : "Tout effacer"}
        destructive={pending?.kind !== "import"}
        onConfirm={async () => {
          if (!pending) return;
          if (pending.kind === "import") {
            await importData(pending.data);
            setMessage({ tone: "ok", text: `${pending.count} opération(s) importée(s).` });
          } else if (pending.kind === "demo") {
            await loadDemo();
            setMessage({ tone: "ok", text: "Données de démo chargées." });
          } else {
            await reset();
          }
        }}
      />
    </div>
  );
}
