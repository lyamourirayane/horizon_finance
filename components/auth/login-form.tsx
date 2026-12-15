"use client";

import * as React from "react";
import { ArrowLeft, Loader2 } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { emailSchema, fieldErrors, signInSchema, type FieldErrors } from "@/lib/auth/schemas";
import { t } from "@/lib/i18n";
import { tRich } from "@/lib/i18n/rich";
import { sendPasswordReset, signInWithEmail } from "@/lib/stores/auth-store";
import { AuthShell, AuthSwitch, FormAlert, OrDivider } from "./auth-shell";
import { GoogleButton } from "./google-button";
import { PasswordInput } from "./password-input";
import { NotConfiguredNotice } from "./signup-form";
import { useRedirectWhenSignedIn } from "./use-auth-redirect";

type Key = "email" | "password";

export function LoginForm() {
  const search = useSearchParams();
  const [mode, setMode] = React.useState<"login" | "forgot">(search.get("forgot") ? "forgot" : "login");
  const [email, setEmail] = React.useState("");
  return mode === "login" ? (
    <SignIn email={email} setEmail={setEmail} onForgot={() => setMode("forgot")} />
  ) : (
    <Forgot email={email} setEmail={setEmail} onBack={() => setMode("login")} />
  );
}

function SignIn({ email, setEmail, onForgot }: { email: string; setEmail: (v: string) => void; onForgot: () => void }) {
  const router = useRouter();
  const status = useRedirectWhenSignedIn();
  const disabled = status === "disabled";
  const [password, setPassword] = React.useState("");
  const [errors, setErrors] = React.useState<FieldErrors<Key>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const parsed = signInSchema.safeParse({ email, password });
    if (!parsed.success) {
      const errs = fieldErrors<Key>(parsed.error);
      setErrors(errs);
      document.getElementById(errs.email ? "li-email" : "li-password")?.focus();
      return;
    }
    setPending(true);
    const result = await signInWithEmail(parsed.data.email, parsed.data.password);
    setPending(false);
    if (!result.ok) return setFormError(result.error);
    router.replace("/compte");
  }

  return (
    <AuthShell
      eyebrow={t("Se connecter")}
      title={t("Bon retour parmi nous.")}
      description={t("Connectez-vous pour retrouver votre budget synchronisé.")}
      footer={<AuthSwitch question={t("Pas encore de compte ?")} href="/signup" action={t("Créer un compte")} />}
    >
      {disabled ? <div className="mb-6"><NotConfiguredNotice /></div> : null}
      <form onSubmit={submit} noValidate className="space-y-4" aria-busy={pending}>
        <Field id="li-email" label={t("E-mail")} error={errors.email}>
          <Input
            id="li-email"
            type="email"
            name="email"
            autoComplete="email"
            inputMode="email"
            placeholder={t("vous@exemple.com")}
            value={email}
            onChange={(e) => {
              setEmail(e.target.value);
              setErrors((p) => ({ ...p, email: undefined }));
            }}
            aria-invalid={Boolean(errors.email)}
            aria-describedby={errors.email ? "li-email-error" : undefined}
          />
        </Field>
        <div className="flex flex-col gap-2">
          <div className="flex items-baseline justify-between gap-4">
            <Label htmlFor="li-password">{t("Mot de passe")}</Label>
            <button type="button" onClick={onForgot} className="text-sm text-muted-foreground underline decoration-foreground/20 underline-offset-4 hover:text-foreground">
              {t("Mot de passe oublié ?")}
            </button>
          </div>
          <PasswordInput
            id="li-password"
            name="current-password"
            autoComplete="current-password"
            value={password}
            onChange={(e) => {
              setPassword(e.target.value);
              setErrors((p) => ({ ...p, password: undefined }));
            }}
            aria-invalid={Boolean(errors.password)}
            aria-describedby={errors.password ? "li-password-error" : undefined}
          />
          {errors.password ? (
            <p id="li-password-error" role="alert" className="text-sm text-negative">
              {t(errors.password)}
            </p>
          ) : null}
        </div>
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <Button type="submit" size="lg" className="w-full" disabled={disabled || pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {t("Se connecter")}
        </Button>
      </form>
      <OrDivider />
      <GoogleButton disabled={disabled} />
    </AuthShell>
  );
}

function Forgot({ email, setEmail, onBack }: { email: string; setEmail: (v: string) => void; onBack: () => void }) {
  const status = useRedirectWhenSignedIn();
  const disabled = status === "disabled";
  const [error, setError] = React.useState<string | null>(null);
  const [formError, setFormError] = React.useState<string | null>(null);
  const [sent, setSent] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const parsed = emailSchema.safeParse(email);
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Adresse e-mail invalide");
      document.getElementById("fp-email")?.focus();
      return;
    }
    setPending(true);
    const result = await sendPasswordReset(parsed.data);
    setPending(false);
    if (!result.ok) return setFormError(result.error);
    setSent(parsed.data);
  }

  return (
    <AuthShell
      eyebrow={t("Mot de passe oublié")}
      title={t("Réinitialisez votre mot de passe.")}
      description={t("Indiquez l'adresse de votre compte : nous vous envoyons un lien pour choisir un nouveau mot de passe.")}
      footer={
        <button type="button" onClick={onBack} className="inline-flex items-center gap-2 font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground">
          <ArrowLeft className="size-4" aria-hidden="true" /> {t("Retour à la connexion")}
        </button>
      }
    >
      {disabled ? <div className="mb-6"><NotConfiguredNotice /></div> : null}
      {sent ? (
        <FormAlert tone="info">
          {tRich("Si un compte existe pour {email}, un lien de réinitialisation vient d'être envoyé. Il est valable une heure.", {
            email: <strong className="font-medium text-foreground">{sent}</strong>,
          })}
        </FormAlert>
      ) : (
        <form onSubmit={submit} noValidate className="space-y-4" aria-busy={pending}>
          <Field id="fp-email" label={t("E-mail")} error={error}>
            <Input
              id="fp-email"
              type="email"
              name="email"
              autoComplete="email"
              inputMode="email"
              autoFocus
              placeholder={t("vous@exemple.com")}
              value={email}
              onChange={(e) => {
                setEmail(e.target.value);
                setError(null);
              }}
              aria-invalid={Boolean(error)}
              aria-describedby={error ? "fp-email-error" : undefined}
            />
          </Field>
          {formError ? <FormAlert>{formError}</FormAlert> : null}
          <Button type="submit" size="lg" className="w-full" disabled={disabled || pending}>
            {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
            {t("Envoyer le lien")}
          </Button>
        </form>
      )}
    </AuthShell>
  );
}
