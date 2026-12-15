/**
 * Authentification (Supabase, Google). Sans configuration Supabase : statut "disabled",
 * l'application reste 100 % locale.
 *
 * Connecté   → le budget lit / écrit dans Supabase (SupabaseRepository).
 * Déconnecté → le budget revient au stockage local de l'appareil (LocalRepository).
 */
import { create } from "zustand";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { LocalRepository } from "@/lib/storage/local-repository";
import { SupabaseGateway, SupabaseRepository } from "@/lib/storage/supabase-repository";
import { switchBudgetRepository } from "@/lib/stores/budget-store";

export type AuthStatus = "disabled" | "loading" | "signed-out" | "signed-in";

export interface AuthUser {
  id: string;
  email: string | null;
  name: string | null;
}

interface AuthState {
  status: AuthStatus;
  user: AuthUser | null;
  error: string | null;
}

export const useAuthStore = create<AuthState>()(() => ({
  status: isSupabaseConfigured() ? "loading" : "disabled",
  user: null,
  error: null,
}));

function toUser(session: Session | null): AuthUser | null {
  const u = session?.user;
  if (!u) return null;
  const meta = u.user_metadata as { full_name?: string; name?: string } | undefined;
  return { id: u.id, email: u.email ?? null, name: meta?.full_name ?? meta?.name ?? null };
}

let started = false;
/** Dernier utilisateur appliqué ("anon" = déconnecté) : évite les doubles bascules (getSession + INITIAL_SESSION). */
let appliedKey: string | undefined;

async function apply(session: Session | null) {
  const client = getSupabase();
  const user = toUser(session);
  const key = user?.id ?? "anon";
  if (key === appliedKey) {
    if (user) useAuthStore.setState({ user }); // métadonnées rafraîchies
    return;
  }
  appliedKey = key;
  await switchBudgetRepository(
    user && client ? new SupabaseRepository(new SupabaseGateway(client, user.id)) : new LocalRepository(),
  );
  useAuthStore.setState({ status: user ? "signed-in" : "signed-out", user, error: null });
}

/** À appeler une fois côté client (AuthBootstrap). Idempotent. */
export function initAuth() {
  const client = getSupabase();
  if (!client || started) return;
  started = true;
  client.auth
    .getSession()
    .then(({ data, error }) => {
      if (error) useAuthStore.setState({ error: "Connexion impossible pour le moment." });
      return apply(data.session);
    })
    .catch(() => useAuthStore.setState({ status: "signed-out", error: "Connexion impossible pour le moment." }));
  client.auth.onAuthStateChange((_event, session) => {
    // Pas d'appel Supabase directement dans le callback (recommandation supabase-js) : on diffère.
    window.setTimeout(() => void apply(session), 0);
  });
}

export async function signInWithGoogle() {
  const client = getSupabase();
  if (!client) return;
  const { error } = await client.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}/compte` },
  });
  if (error) useAuthStore.setState({ error: "Impossible de lancer la connexion Google." });
}

export async function signOut() {
  const client = getSupabase();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) useAuthStore.setState({ error: "La déconnexion a échoué." });
}
