"use client";

import * as React from "react";
import Link from "next/link";
import { CheckCircle2, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { passwordSchema } from "@/lib/auth/schemas";
import { t } from "@/lib/i18n";
import { updatePassword, useAuthStore } from "@/lib/stores/auth-store";
import { AuthShell, FormAlert } from "./auth-shell";
import { PasswordInput, StrengthMeter } from "./password-input";
import { NotConfiguredNotice } from "./signup-form";

/**
 * Arrivée depuis le lien e-mail : Supabase ouvre une session de récupération (code PKCE dans l'URL),
 * puis on choisit le nouveau mot de passe. Sans session : lien expiré ou déjà utilisé.
 */
export function ResetPasswordForm() {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  const [password, setPassword] = React.useState("");
  const [confirm, setConfirm] = React.useState("");
  const [errors, setErrors] = React.useState<{ password?: string; confirm?: string }>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [done, setDone] = React.useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const parsed = passwordSchema.safeParse(password);
    const next = {
      password: parsed.success ? undefined : parsed.error.issues[0]?.message,
      confirm: confirm === password ? undefined : "Les deux mots de passe ne correspondent pas",
    };
    setErrors(next);
    if (next.password || next.confirm) {
      document.getElementById(next.password ? "rp-password" : "rp-confirm")?.focus();
      return;
    }
    setPending(true);
    const result = await updatePassword(password);
    setPending(false);
    if (!result.ok) return setFormError(result.error);
    setDone(true);
    window.setTimeout(() => router.replace("/compte"), 1500);
  }

  const common = { eyebrow: t("Nouveau mot de passe"), title: t("Choisissez un nouveau mot de passe.") };

  if (status === "disabled") {
    return (
      <AuthShell {...common}>
        <NotConfiguredNotice />
      </AuthShell>
    );
  }
  if (status === "loading") {
    return (
      <AuthShell {...common}>
        <p className="flex items-center gap-2 text-base text-muted-foreground" role="status">
          <Loader2 className="size-4 animate-spin" aria-hidden="true" /> {t("Vérification du lien…")}
        </p>
      </AuthShell>
    );
  }
  if (status === "signed-out") {
    return (
      <AuthShell eyebrow={t("Nouveau mot de passe")} title={t("Ce lien n'est plus valide.")} description={t("Les liens de réinitialisation expirent après une heure et ne servent qu'une fois. Demandez-en un nouveau.")}>
        <Button asChild size="lg" className="w-full">
          <Link href="/login?forgot=1">{t("Recevoir un nouveau lien")}</Link>
        </Button>
      </AuthShell>
    );
  }

  return (
    <AuthShell {...common} description={t("Il remplacera l'ancien sur tous vos appareils.")}>
      {done ? (
        <p role="status" className="flex items-center gap-2 text-base text-positive">
          <CheckCircle2 className="size-5" aria-hidden="true" /> {t("Mot de passe mis à jour. Redirection…")}
        </p>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4" aria-busy={pending}>
          <Field id="rp-password" label={t("Nouveau mot de passe")} error={errors.password} hint={t("8 caractères minimum, avec au moins une lettre et un chiffre.")}>
            <PasswordInput id="rp-password" autoComplete="new-password" value={password} onChange={(e) => setPassword(e.target.value)} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "rp-password-error" : "rp-password-hint"} />
            <StrengthMeter password={password} />
          </Field>
          <Field id="rp-confirm" label={t("Confirmer le mot de passe")} error={errors.confirm}>
            <PasswordInput id="rp-confirm" autoComplete="new-password" value={confirm} onChange={(e) => setConfirm(e.target.value)} aria-invalid={Boolean(errors.confirm)} aria-describedby={errors.confirm ? "rp-confirm-error" : undefined} />
          </Field>
          {formError ? <FormAlert>{formError}</FormAlert> : null}
          <Button type="submit" size="lg" className="w-full" disabled={pending}>
            {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {t("Mettre à jour le mot de passe")}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
