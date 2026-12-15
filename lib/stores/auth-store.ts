/**
 * Authentification (Supabase : e-mail + mot de passe, ou Google). Sans configuration Supabase : statut "disabled",
 * l'application reste 100 % locale.
 *
 * Connecté   → le budget lit / écrit dans Supabase (SupabaseRepository).
 * Déconnecté → le budget revient au stockage local de l'appareil (LocalRepository).
 */
import { create } from "zustand";
import type { AuthError, Session } from "@supabase/supabase-js";
import { t } from "@/lib/i18n";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase/client";
import { LocalRepository } from "@/lib/storage/local-repository";
import { SupabaseGateway, SupabaseRepository } from "@/lib/storage/supabase-repository";
import { switchBudgetRepository } from "@/lib/stores/budget-store";

export type AuthStatus = "disabled" | "loading" | "signed-out" | "signed-in";

export interface AuthUser {
  id: string;
  email: string | null;
  name: string | null;
  firstName: string | null;
  lastName: string | null;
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
  const meta = u.user_metadata as { full_name?: string; name?: string; first_name?: string; last_name?: string } | undefined;
  const firstName = meta?.first_name?.trim() || null;
  const lastName = meta?.last_name?.trim() || null;
  const composed = [firstName, lastName].filter(Boolean).join(" ") || null;
  return { id: u.id, email: u.email ?? null, name: composed ?? meta?.full_name ?? meta?.name ?? null, firstName, lastName };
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
      if (error) useAuthStore.setState({ error: t("Connexion impossible pour le moment.") });
      return apply(data.session);
    })
    .catch(() => useAuthStore.setState({ status: "signed-out", error: t("Connexion impossible pour le moment.") }));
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
  if (error) useAuthStore.setState({ error: t("Impossible de lancer la connexion Google.") });
}

export async function signOut() {
  const client = getSupabase();
  if (!client) return;
  const { error } = await client.auth.signOut();
  if (error) useAuthStore.setState({ error: t("La déconnexion a échoué.") });
}

/* ------------------------------------------------------------------ */
/* E-mail + mot de passe                                               */
/* ------------------------------------------------------------------ */

export type AuthResult = { ok: true } | { ok: false; error: string };

const NOT_CONFIGURED = "La création de compte n'est pas encore activée sur cette installation.";

/** Messages Supabase → texte clair (jamais le message brut, souvent technique). */
export function authErrorMessage(error: Pick<AuthError, "code" | "status" | "message"> | null | undefined): string {
  switch (error?.code) {
    case "invalid_credentials":
      return t("E-mail ou mot de passe incorrect.");
    case "email_not_confirmed":
      return t("Confirmez d'abord votre adresse : le lien vous a été envoyé par e-mail.");
    case "user_already_exists":
    case "email_exists":
      return t("Un compte existe déjà avec cette adresse. Connectez-vous.");
    case "weak_password":
      return t("Mot de passe trop faible : 8 caractères minimum, avec lettres et chiffres.");
    case "same_password":
      return t("Choisissez un mot de passe différent de l'ancien.");
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return t("Trop de tentatives. Réessayez dans quelques minutes.");
    case "signup_disabled":
    case "email_provider_disabled":
      return t("Les inscriptions par e-mail sont désactivées pour le moment.");
  }
  if (error?.status === 429) return t("Trop de tentatives. Réessayez dans quelques minutes.");
  return t("Une erreur est survenue. Réessayez dans un instant.");
}

export interface SignUpInput {
  firstName: string;
  lastName: string;
  email: string;
  password: string;
}

/**
 * Création de compte. Avec la confirmation d'e-mail activée (défaut Supabase), aucune session n'est
 * ouverte : `needsConfirmation` vaut alors true et l'utilisateur doit cliquer le lien reçu.
 */
export async function signUpWithEmail(input: SignUpInput): Promise<{ ok: true; needsConfirmation: boolean } | { ok: false; error: string }> {
  const client = getSupabase();
  if (!client) return { ok: false, error: t(NOT_CONFIGURED) };
  const firstName = input.firstName.trim();
  const lastName = input.lastName.trim();
  const { data, error } = await client.auth.signUp({
    email: input.email.trim(),
    password: input.password,
    options: {
      data: { first_name: firstName, last_name: lastName, full_name: `${firstName} ${lastName}` },
      emailRedirectTo: `${window.location.origin}/compte`,
    },
  });
  if (error) return { ok: false, error: authErrorMessage(error) };
  // Adresse déjà inscrite (confirmation activée) : Supabase renvoie un utilisateur sans identité, sans erreur.
  if (data.user && data.user.identities?.length === 0) return { ok: false, error: authErrorMessage({ code: "user_already_exists", status: 422, message: "" }) };
  return { ok: true, needsConfirmation: !data.session };
}

export async function resendConfirmation(email: string): Promise<AuthResult> {
  const client = getSupabase();
  if (!client) return { ok: false, error: t(NOT_CONFIGURED) };
  const { error } = await client.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: `${window.location.origin}/compte` } });
  return error ? { ok: false, error: authErrorMessage(error) } : { ok: true };
}

export async function signInWithEmail(email: string, password: string): Promise<AuthResult> {
  const client = getSupabase();
  if (!client) return { ok: false, error: t(NOT_CONFIGURED) };
  const { error } = await client.auth.signInWithPassword({ email: email.trim(), password });
  return error ? { ok: false, error: authErrorMessage(error) } : { ok: true };
}

/** Envoie le lien de réinitialisation. Réponse identique que l'adresse existe ou non (pas d'énumération). */
export async function sendPasswordReset(email: string): Promise<AuthResult> {
  const client = getSupabase();
  if (!client) return { ok: false, error: t(NOT_CONFIGURED) };
  const { error } = await client.auth.resetPasswordForEmail(email.trim(), { redirectTo: `${window.location.origin}/reset-password` });
  if (error && (error.status === 429 || error.code?.startsWith("over_"))) return { ok: false, error: authErrorMessage(error) };
  return { ok: true };
}

export async function updatePassword(password: string): Promise<AuthResult> {
  const client = getSupabase();
  if (!client) return { ok: false, error: t(NOT_CONFIGURED) };
  const { error } = await client.auth.updateUser({ password });
  return error ? { ok: false, error: authErrorMessage(error) } : { ok: true };
}
