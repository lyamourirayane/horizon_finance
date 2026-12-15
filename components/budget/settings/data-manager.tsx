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
import { t } from "@/lib/i18n";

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
      if (!envelope.success) throw new Error(t("Ce fichier n'est pas une sauvegarde Horizon."));
      const data = migrate({ schemaVersion: envelope.data.schemaVersion, data: (json as { data: unknown }).data });
      setPending({ kind: "import", data, count: data.transactions.length });
    } catch (error) {
      const text =
        error instanceof SyntaxError
          ? t("Fichier JSON illisible.")
          : error && typeof error === "object" && "issues" in error
            ? t("Sauvegarde invalide : {issue}", { issue: t(firstIssue(error as Parameters<typeof firstIssue>[0])) })
            : error instanceof Error
              ? error.message
              : t("Import impossible.");
      setMessage({ tone: "error", text });
    }
  }

  return (
    <div className="grid gap-4 md:grid-cols-2">
      <Card>
        <CardHeader>
          <CardTitle>{t("Sauvegarde et export")}</CardTitle>
          <CardDescription className="text-sm">{t("Vos données restent sur cet appareil (navigateur). Exportez-les régulièrement.")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Button variant="outline" className="justify-start" onClick={exportJSON}>
            <FileJson aria-hidden="true" /> {t("Exporter une sauvegarde (JSON)")}
          </Button>
          <Button variant="outline" className="justify-start" onClick={exportCSV} disabled={count === 0}>
            <Download aria-hidden="true" /> {t("Exporter les opérations (CSV)")}
          </Button>
          <Button variant="outline" className="justify-start" onClick={() => fileRef.current?.click()}>
            <Upload aria-hidden="true" /> {t("Importer une sauvegarde…")}
          </Button>
          <input ref={fileRef} type="file" accept="application/json,.json" className="sr-only" tabIndex={-1} aria-hidden="true" onChange={onFile} />
          <p aria-live="polite" className={message?.tone === "error" ? "text-sm text-negative" : "text-sm text-positive"}>
            {message?.text}
          </p>
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{t("Démo et réinitialisation")}</CardTitle>
          <CardDescription className="text-sm">{t("Ces actions remplacent toutes vos données actuelles.")}</CardDescription>
        </CardHeader>
        <CardContent className="flex flex-col gap-2">
          <Button variant="outline" className="justify-start" onClick={() => setPending({ kind: "demo" })}>
            <Sparkles aria-hidden="true" /> {t("Charger des données de démo (3 mois)")}
          </Button>
          <Button variant="outline" className="justify-start text-negative hover:text-negative" onClick={() => setPending({ kind: "reset" })}>
            <RotateCcw aria-hidden="true" /> {t("Réinitialiser Horizon")}
          </Button>
        </CardContent>
      </Card>

      <ConfirmDialog
        open={pending !== null}
        onOpenChange={(o) => !o && setPending(null)}
        title={pending?.kind === "import" ? t("Importer cette sauvegarde ?") : pending?.kind === "demo" ? t("Charger les données de démo ?") : t("Tout réinitialiser ?")}
        description={
          pending?.kind === "import"
            ? t("La sauvegarde contient {n} opération(s). Elle remplacera vos {count} opération(s) actuelle(s).", { n: pending.count, count })
            : pending?.kind === "demo"
              ? t("Vos {count} opération(s) actuelle(s) seront remplacées par 3 mois de données fictives. Exportez une sauvegarde avant si besoin.", { count })
              : t("Toutes vos opérations, catégories et réglages seront supprimés de cet appareil. Action irréversible.")
        }
        confirmLabel={pending?.kind === "import" ? t("Importer") : pending?.kind === "demo" ? t("Charger la démo") : t("Tout effacer")}
        destructive={pending?.kind !== "import"}
        onConfirm={async () => {
          if (!pending) return;
          if (pending.kind === "import") {
            await importData(pending.data);
            setMessage({ tone: "ok", text: t("{n} opération(s) importée(s).", { n: pending.count }) });
          } else if (pending.kind === "demo") {
            await loadDemo();
            setMessage({ tone: "ok", text: t("Données de démo chargées.") });
          } else {
            await reset();
          }
        }}
      />
    </div>
  );
}
