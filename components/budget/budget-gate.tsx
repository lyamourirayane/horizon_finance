"use client";

import * as React from "react";
import { AlertTriangle, X } from "lucide-react";
import { useAuthStore } from "@/lib/stores/auth-store";
import { initBudgetStore, useBudgetStore } from "@/lib/stores/budget-store";
import { Onboarding } from "./onboarding";
import { t } from "@/lib/i18n";

/**
 * Charge les données (côté client uniquement) et gère les états transverses :
 * chargement, erreur, premier lancement (onboarding).
 * Le rendu serveur / prérendu ne voit que le squelette : pas d'écart d'hydratation.
 */
export function BudgetGate({ children }: { children: React.ReactNode }) {
  const status = useBudgetStore((s) => s.status);
  const hasSettings = useBudgetStore((s) => s.settings !== null);
  const error = useBudgetStore((s) => s.error);
  const dismissError = useBudgetStore((s) => s.dismissError);

  // Avec Supabase : on attend de savoir si l'utilisateur est connecté (source locale ou distante).
  const authReady = useAuthStore((s) => s.status !== "loading");

  React.useEffect(() => {
    if (authReady) void initBudgetStore();
  }, [authReady]);

  return (
    <>
      {error ? (
        <div role="alert" className="mb-6 flex items-start gap-4 rounded-lg border border-negative/40 bg-negative/5 p-4 text-base">
          <AlertTriangle className="mt-1 size-4 shrink-0 text-negative" aria-hidden="true" />
          <p className="flex-1">{t(error)}</p>
          <button type="button" onClick={dismissError} className="rounded p-1 text-muted-foreground hover:text-foreground">
            <X className="size-4" aria-hidden="true" />
            <span className="sr-only">{t("Fermer l'alerte")}</span>
          </button>
        </div>
      ) : null}
      {status === "ready" ? hasSettings ? children : <Onboarding /> : status === "error" ? null : <BudgetSkeleton />}
    </>
  );
}

export function BudgetSkeleton() {
  return (
    <div aria-busy="true" aria-label={t("Chargement")} className="space-y-6">
      <div className="h-9 w-64 animate-pulse rounded-md bg-muted" />
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3">
        {Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="h-28 animate-pulse rounded-lg bg-muted" />
        ))}
      </div>
      <div className="h-96 animate-pulse rounded-lg bg-muted" />
    </div>
  );
}
