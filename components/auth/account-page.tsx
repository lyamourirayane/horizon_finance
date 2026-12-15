"use client";

import * as React from "react";
import Link from "next/link";
import { CloudUpload, HardDrive, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { ConfirmDialog } from "@/components/budget/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { LocalRepository } from "@/lib/storage/local-repository";
import {
  SupabaseGateway, SupabaseRepository, planMigration, type MigrationPlan,
} from "@/lib/storage/supabase-repository";
import { signOut, useAuthStore, type AuthUser } from "@/lib/stores/auth-store";
import { GoogleButton } from "./google-button";
import { switchBudgetRepository } from "@/lib/stores/budget-store";
import { getSupabase } from "@/lib/supabase/client";
import { t, tn } from "@/lib/i18n";

export function AccountPage() {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const error = useAuthStore((s) => s.error);

  return (
    <div className="max-w-2xl space-y-6">
      {error ? (
        <p role="alert" className="rounded-lg border border-negative/40 bg-negative/5 px-4 py-4 text-base text-negative">{t(error)}</p>
      ) : null}
      {status === "disabled" ? <NotConfigured /> : null}
      {status === "loading" ? <div aria-busy="true" aria-label={t("Chargement")} className="h-48 animate-pulse rounded-lg bg-muted" /> : null}
      {status === "signed-out" ? <SignIn /> : null}
      {status === "signed-in" && user ? (
        <>
          <Profile user={user} />
          <Migration user={user} />
        </>
      ) : null}
    </div>
  );
}

function NotConfigured() {
  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <HardDrive className="size-4 text-muted-foreground" aria-hidden="true" /> {t("Mode local")}
        </CardTitle>
        <CardDescription>
          {t("La synchronisation en ligne n'est pas activée sur cette installation d'Horizon. Vos données restent uniquement sur cet appareil (pensez à exporter une sauvegarde depuis les paramètres du budget).")}
        </CardDescription>
      </CardHeader>
      <CardContent>
        <details className="rounded-md border px-4 py-4 text-base">
          <summary className="cursor-pointer font-medium">{t("Activer la synchronisation (administrateur)")}</summary>
          <ol className="mt-4 list-decimal space-y-2 pl-6 text-muted-foreground">
            <li>{t("Créer un projet Supabase et exécuter")} <code className="text-foreground">supabase/migrations/0001_budget_items.sql</code>.</li>
            <li>{t("Activer les fournisseurs Email et Google (Authentication → Providers) et ajouter les URL")} <code className="text-foreground">/compte</code>, <code className="text-foreground">/reset-password</code> {t("du site aux URL de redirection.")}</li>
            <li>
              {t("Définir")} <code className="text-foreground">NEXT_PUBLIC_SUPABASE_URL</code> {t("et")} <code className="text-foreground">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>
              {t(", puis reconstruire l'application.")}
            </li>
          </ol>
        </details>
      </CardContent>
    </Card>
  );
}

function SignIn() {
  return (
    <Card>
      <CardHeader>
        <CardTitle>{t("Retrouvez votre budget partout")}</CardTitle>
        <CardDescription>
          {t("Connectez-vous pour enregistrer votre budget dans votre compte et y accéder depuis tous vos appareils. Sans connexion, Horizon fonctionne normalement : vos données restent sur cet appareil.")}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        <div className="grid gap-2 sm:grid-cols-2">
          <Button asChild size="lg">
            <Link href="/signup">{t("Créer un compte")}</Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/login">{t("Se connecter")}</Link>
          </Button>
        </div>
        <div className="sm:max-w-[calc(50%-0.25rem)]">
          <GoogleButton />
        </div>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          {t("Chaque compte n'accède qu'à ses propres données (règles de sécurité au niveau de la base). Vos données locales ne sont importées que si vous le demandez.")}
        </p>
      </CardContent>
    </Card>
  );
}

function Profile({ user }: { user: AuthUser }) {
  return (
    <Card>
      <CardContent className="flex flex-wrap items-center justify-between gap-4 p-6">
        <div className="flex items-center gap-4">
          <span className="flex size-10 items-center justify-center rounded-full bg-brand text-base font-semibold text-brand-foreground" aria-hidden="true">
            {(user.name ?? user.email ?? "?").charAt(0).toUpperCase()}
          </span>
          <div>
            <p className="text-base font-medium">{user.name ?? t("Connecté")}</p>
            <p className="text-sm text-muted-foreground">{user.email}</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => void signOut()}>
          <LogOut aria-hidden="true" /> {t("Se déconnecter")}
        </Button>
      </CardContent>
    </Card>
  );
}

type MigrationState = { phase: "checking" } | { phase: "ready"; plan: MigrationPlan } | { phase: "working" } | { phase: "done" } | { phase: "error"; message: string };

function Migration({ user }: { user: AuthUser }) {
  const [state, setState] = React.useState<MigrationState>({ phase: "checking" });
  const [confirm, setConfirm] = React.useState(false);
  const remote = React.useMemo(() => {
    const client = getSupabase();
    return client ? new SupabaseRepository(new SupabaseGateway(client, user.id)) : null;
  }, [user.id]);

  React.useEffect(() => {
    if (!remote) return;
    let cancelled = false;
    Promise.all([new LocalRepository().load(), remote.load()])
      .then(([local, distant]) => !cancelled && setState({ phase: "ready", plan: planMigration(local, distant) }))
      .catch(() => !cancelled && setState({ phase: "error", message: t("Impossible de comparer vos données locales et votre compte.") }));
    return () => {
      cancelled = true;
    };
  }, [remote]);

  async function importLocal() {
    if (!remote) return;
    setState({ phase: "working" });
    try {
      await remote.replaceAll(await new LocalRepository().load());
      await switchBudgetRepository(remote); // recharge le budget depuis le compte
      setState({ phase: "done" });
    } catch {
      setState({ phase: "error", message: t("L'import a échoué. Vos données locales sont intactes ; réessayez plus tard.") });
    }
  }

  async function clearLocal() {
    await new LocalRepository().clear();
    setState({ phase: "ready", plan: { kind: "nothing" } });
  }

  const count = (n: number) => tn(n, "{count} opération", "{count} opérations", { count: formatNumber(n, { decimals: 0 }) });

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CloudUpload className="size-4 text-muted-foreground" aria-hidden="true" /> {t("Données de cet appareil")}
        </CardTitle>
        <CardDescription>{t("Votre budget est maintenant enregistré dans votre compte. Vous pouvez y importer ce que vous aviez saisi hors connexion.")}</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-base" aria-live="polite">
        {state.phase === "checking" || state.phase === "working" ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {state.phase === "checking" ? t("Comparaison en cours…") : t("Import en cours…")}
          </p>
        ) : null}
        {state.phase === "error" ? <p className="text-negative">{state.message}</p> : null}
        {state.phase === "done" ? (
          <div className="space-y-4">
            <p className="text-positive">{t("Import terminé. Une copie reste sur cet appareil par sécurité.")}</p>
            <Button variant="outline" size="sm" onClick={() => void clearLocal()}>{t("Effacer la copie locale")}</Button>
          </div>
        ) : null}
        {state.phase === "ready" ? (
          <>
            {state.plan.kind === "nothing" ? <p className="text-muted-foreground">{t("Aucune donnée locale à importer.")}</p> : null}
            {state.plan.kind === "in-sync" ? (
              <div className="space-y-4">
                <p className="text-muted-foreground">{t("Les données de cet appareil sont déjà dans votre compte.")}</p>
                <Button variant="outline" size="sm" onClick={() => void clearLocal()}>{t("Effacer la copie locale")}</Button>
              </div>
            ) : null}
            {state.plan.kind === "import" ? (
              <div className="space-y-4">
                <p>
                  {t("Cet appareil contient un budget ({count}) et votre compte est vide.", { count: count(state.plan.localTransactions) })}
                </p>
                <Button onClick={() => void importLocal()}>{t("Importer dans mon compte")}</Button>
              </div>
            ) : null}
            {state.plan.kind === "conflict" ? (
              <div className="space-y-4">
                <p>
                  {t("Cet appareil ({local}) et votre compte ({remote}) ont des données différentes. Par défaut, c'est votre compte qui fait foi.", { local: count(state.plan.localTransactions), remote: count(state.plan.remoteTransactions) })}
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setConfirm(true)}>{t("Remplacer le compte par cet appareil")}</Button>
                  <Button variant="ghost" onClick={() => setState({ phase: "ready", plan: { kind: "nothing" } })}>{t("Garder mon compte")}</Button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title={t("Remplacer les données du compte ?")}
          description={t("Les données actuellement dans votre compte seront remplacées par celles de cet appareil. Exportez une sauvegarde avant si vous avez un doute.")}
          confirmLabel={t("Remplacer")}
          destructive
          onConfirm={() => void importLocal()}
        />
      </CardContent>
    </Card>
  );
}
