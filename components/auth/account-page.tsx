"use client";

import * as React from "react";
import { CloudUpload, HardDrive, Loader2, LogOut, ShieldCheck } from "lucide-react";
import { ConfirmDialog } from "@/components/budget/confirm-dialog";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { formatNumber } from "@/lib/format";
import { LocalRepository } from "@/lib/storage/local-repository";
import {
  SupabaseGateway, SupabaseRepository, planMigration, type MigrationPlan,
} from "@/lib/storage/supabase-repository";
import { signInWithGoogle, signOut, useAuthStore, type AuthUser } from "@/lib/stores/auth-store";
import { switchBudgetRepository } from "@/lib/stores/budget-store";
import { getSupabase } from "@/lib/supabase/client";

export function AccountPage() {
  const status = useAuthStore((s) => s.status);
  const user = useAuthStore((s) => s.user);
  const error = useAuthStore((s) => s.error);

  return (
    <div className="max-w-2xl space-y-6">
      {error ? (
        <p role="alert" className="rounded-lg border border-negative/40 bg-negative/5 px-4 py-4 text-base text-negative">{error}</p>
      ) : null}
      {status === "disabled" ? <NotConfigured /> : null}
      {status === "loading" ? <div aria-busy="true" aria-label="Chargement" className="h-48 animate-pulse rounded-lg bg-muted" /> : null}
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
          <HardDrive className="size-4 text-muted-foreground" aria-hidden="true" /> Mode local
        </CardTitle>
        <CardDescription>
          La synchronisation en ligne n&apos;est pas activée sur cette installation d&apos;Horizon. Vos données restent uniquement sur cet appareil
          (pensez à exporter une sauvegarde depuis les paramètres du budget).
        </CardDescription>
      </CardHeader>
      <CardContent>
        <details className="rounded-md border px-4 py-4 text-base">
          <summary className="cursor-pointer font-medium">Activer la synchronisation (administrateur)</summary>
          <ol className="mt-4 list-decimal space-y-2 pl-6 text-muted-foreground">
            <li>Créer un projet Supabase et exécuter <code className="text-foreground">supabase/migrations/0001_budget_items.sql</code>.</li>
            <li>Activer le fournisseur Google (Authentication → Providers) et ajouter l&apos;URL <code className="text-foreground">/compte</code> du site aux URL de redirection.</li>
            <li>
              Définir <code className="text-foreground">NEXT_PUBLIC_SUPABASE_URL</code> et <code className="text-foreground">NEXT_PUBLIC_SUPABASE_ANON_KEY</code>, puis
              reconstruire l&apos;application.
            </li>
          </ol>
        </details>
      </CardContent>
    </Card>
  );
}

function SignIn() {
  const [pending, setPending] = React.useState(false);
  return (
    <Card>
      <CardHeader>
        <CardTitle>Retrouvez votre budget partout</CardTitle>
        <CardDescription>
          Connectez-vous pour enregistrer votre budget dans votre compte et y accéder depuis tous vos appareils. Sans connexion, Horizon fonctionne
          normalement : vos données restent sur cet appareil.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        <Button
          size="lg"
          disabled={pending}
          onClick={async () => {
            setPending(true);
            await signInWithGoogle();
            setPending(false);
          }}
        >
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : <GoogleMark />}
          Continuer avec Google
        </Button>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <ShieldCheck className="mt-px size-3.5 shrink-0" aria-hidden="true" />
          Chaque compte n&apos;accède qu&apos;à ses propres données (règles de sécurité au niveau de la base). Vos données locales ne sont importées
          que si vous le demandez.
        </p>
      </CardContent>
    </Card>
  );
}

function GoogleMark() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden="true">
      <path fill="currentColor" d="M21.35 11.1H12v2.98h5.35c-.23 1.4-1.66 4.1-5.35 4.1a5.9 5.9 0 0 1 0-11.8c1.84 0 3.07.78 3.77 1.45l2.57-2.47A9.33 9.33 0 0 0 12 2.7a9.3 9.3 0 0 0 0 18.6c5.37 0 8.93-3.77 8.93-9.09 0-.61-.07-1.08-.15-1.54z" />
    </svg>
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
            <p className="text-base font-medium">{user.name ?? "Connecté"}</p>
            <p className="text-sm text-muted-foreground">{user.email}</p>
          </div>
        </div>
        <Button variant="outline" size="sm" onClick={() => void signOut()}>
          <LogOut aria-hidden="true" /> Se déconnecter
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
      .catch(() => !cancelled && setState({ phase: "error", message: "Impossible de comparer vos données locales et votre compte." }));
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
      setState({ phase: "error", message: "L'import a échoué. Vos données locales sont intactes ; réessayez plus tard." });
    }
  }

  async function clearLocal() {
    await new LocalRepository().clear();
    setState({ phase: "ready", plan: { kind: "nothing" } });
  }

  const count = (n: number) => `${formatNumber(n, { decimals: 0 })} opération${n > 1 ? "s" : ""}`;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <CloudUpload className="size-4 text-muted-foreground" aria-hidden="true" /> Données de cet appareil
        </CardTitle>
        <CardDescription>Votre budget est maintenant enregistré dans votre compte. Vous pouvez y importer ce que vous aviez saisi hors connexion.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-4 text-base" aria-live="polite">
        {state.phase === "checking" || state.phase === "working" ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {state.phase === "checking" ? "Comparaison en cours…" : "Import en cours…"}
          </p>
        ) : null}
        {state.phase === "error" ? <p className="text-negative">{state.message}</p> : null}
        {state.phase === "done" ? (
          <div className="space-y-4">
            <p className="text-positive">Import terminé. Une copie reste sur cet appareil par sécurité.</p>
            <Button variant="outline" size="sm" onClick={() => void clearLocal()}>Effacer la copie locale</Button>
          </div>
        ) : null}
        {state.phase === "ready" ? (
          <>
            {state.plan.kind === "nothing" ? <p className="text-muted-foreground">Aucune donnée locale à importer.</p> : null}
            {state.plan.kind === "in-sync" ? (
              <div className="space-y-4">
                <p className="text-muted-foreground">Les données de cet appareil sont déjà dans votre compte.</p>
                <Button variant="outline" size="sm" onClick={() => void clearLocal()}>Effacer la copie locale</Button>
              </div>
            ) : null}
            {state.plan.kind === "import" ? (
              <div className="space-y-4">
                <p>
                  Cet appareil contient un budget ({count(state.plan.localTransactions)}) et votre compte est vide.
                </p>
                <Button onClick={() => void importLocal()}>Importer dans mon compte</Button>
              </div>
            ) : null}
            {state.plan.kind === "conflict" ? (
              <div className="space-y-4">
                <p>
                  Cet appareil ({count(state.plan.localTransactions)}) et votre compte ({count(state.plan.remoteTransactions)}) ont des données différentes.
                  Par défaut, c&apos;est votre compte qui fait foi.
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button variant="outline" onClick={() => setConfirm(true)}>Remplacer le compte par cet appareil</Button>
                  <Button variant="ghost" onClick={() => setState({ phase: "ready", plan: { kind: "nothing" } })}>Garder mon compte</Button>
                </div>
              </div>
            ) : null}
          </>
        ) : null}
        <ConfirmDialog
          open={confirm}
          onOpenChange={setConfirm}
          title="Remplacer les données du compte ?"
          description="Les données actuellement dans votre compte seront remplacées par celles de cet appareil. Exportez une sauvegarde avant si vous avez un doute."
          confirmLabel="Remplacer"
          destructive
          onConfirm={() => void importLocal()}
        />
      </CardContent>
    </Card>
  );
}
