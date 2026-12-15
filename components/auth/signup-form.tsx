"use client";

import * as React from "react";
import { Loader2, MailCheck } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Field } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { fieldErrors, signUpSchema, type FieldErrors } from "@/lib/auth/schemas";
import { t } from "@/lib/i18n";
import { tRich } from "@/lib/i18n/rich";
import { resendConfirmation, signUpWithEmail } from "@/lib/stores/auth-store";
import { AuthShell, AuthSwitch, FormAlert, OrDivider } from "./auth-shell";
import { GoogleButton } from "./google-button";
import { PasswordInput, StrengthMeter } from "./password-input";
import { useRedirectWhenSignedIn } from "./use-auth-redirect";

type Key = "firstName" | "lastName" | "email" | "password";

export function SignUpForm() {
  const router = useRouter();
  const status = useRedirectWhenSignedIn();
  const disabled = status === "disabled";
  const [values, setValues] = React.useState<Record<Key, string>>({ firstName: "", lastName: "", email: "", password: "" });
  const [errors, setErrors] = React.useState<FieldErrors<Key>>({});
  const [formError, setFormError] = React.useState<string | null>(null);
  const [pending, setPending] = React.useState(false);
  const [sentTo, setSentTo] = React.useState<string | null>(null);

  const set = (key: Key) => (e: React.ChangeEvent<HTMLInputElement>) => {
    setValues((v) => ({ ...v, [key]: e.target.value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError(null);
    const parsed = signUpSchema.safeParse(values);
    if (!parsed.success) {
      const errs = fieldErrors<Key>(parsed.error);
      setErrors(errs);
      const first = (["firstName", "lastName", "email", "password"] as const).find((k) => errs[k]);
      if (first) document.getElementById(`su-${first}`)?.focus();
      return;
    }
    setPending(true);
    const result = await signUpWithEmail(parsed.data);
    setPending(false);
    if (!result.ok) return setFormError(result.error);
    if (result.needsConfirmation) setSentTo(parsed.data.email);
    else router.replace("/compte");
  }

  if (sentTo) return <CheckInbox email={sentTo} onBack={() => setSentTo(null)} />;

  return (
    <AuthShell
      eyebrow={t("Créer un compte")}
      title={t("Commencez en une minute.")}
      description={t("Un compte gratuit pour retrouver votre budget sur tous vos appareils.")}
      footer={<AuthSwitch question={t("Déjà un compte ?")} href="/login" action={t("Se connecter")} />}
    >
      {disabled ? <div className="mb-6"><NotConfiguredNotice /></div> : null}
      <form onSubmit={submit} noValidate className="space-y-4" aria-busy={pending}>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field id="su-firstName" label={t("Prénom")} error={errors.firstName}>
            <Input id="su-firstName" name="given-name" autoComplete="given-name" value={values.firstName} onChange={set("firstName")} aria-invalid={Boolean(errors.firstName)} aria-describedby={errors.firstName ? "su-firstName-error" : undefined} />
          </Field>
          <Field id="su-lastName" label={t("Nom de famille")} error={errors.lastName}>
            <Input id="su-lastName" name="family-name" autoComplete="family-name" value={values.lastName} onChange={set("lastName")} aria-invalid={Boolean(errors.lastName)} aria-describedby={errors.lastName ? "su-lastName-error" : undefined} />
          </Field>
        </div>
        <Field id="su-email" label={t("E-mail")} error={errors.email}>
          <Input id="su-email" type="email" name="email" autoComplete="email" inputMode="email" placeholder={t("vous@exemple.com")} value={values.email} onChange={set("email")} aria-invalid={Boolean(errors.email)} aria-describedby={errors.email ? "su-email-error" : undefined} />
        </Field>
        <Field id="su-password" label={t("Mot de passe")} error={errors.password} hint={t("8 caractères minimum, avec au moins une lettre et un chiffre.")}>
          <PasswordInput id="su-password" name="new-password" autoComplete="new-password" value={values.password} onChange={set("password")} aria-invalid={Boolean(errors.password)} aria-describedby={errors.password ? "su-password-error" : "su-password-hint su-strength"} />
          <StrengthMeter id="su-strength" password={values.password} />
        </Field>
        {formError ? <FormAlert>{formError}</FormAlert> : null}
        <Button type="submit" size="lg" className="w-full" disabled={disabled || pending}>
          {pending ? <Loader2 className="animate-spin" aria-hidden="true" /> : null}
          {t("Créer mon compte")}
        </Button>
        <p className="text-sm text-muted-foreground">
          {t("Vos données budgétaires sont stockées dans votre compte. Vous pouvez les exporter ou les supprimer à tout moment.")}
        </p>
      </form>
      <OrDivider />
      <GoogleButton disabled={disabled} />
    </AuthShell>
  );
}

function CheckInbox({ email, onBack }: { email: string; onBack: () => void }) {
  const [cooldown, setCooldown] = React.useState(30);
  const [notice, setNotice] = React.useState<{ tone: "error" | "info"; text: string } | null>(null);
  React.useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  return (
    <AuthShell
      eyebrow={t("Dernière étape")}
      title={t("Vérifiez votre boîte mail.")}
      description={tRich("Nous avons envoyé un lien de confirmation à {email}. Cliquez dessus pour activer votre compte.", {
        email: <strong className="font-medium text-foreground">{email}</strong>,
      })}
      footer={<AuthSwitch question={t("Déjà confirmé ?")} href="/login" action={t("Se connecter")} />}
    >
      <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
        <MailCheck className="size-6" aria-hidden="true" />
      </div>
      <div className="mt-6 space-y-4">
        {notice ? <FormAlert tone={notice.tone}>{notice.text}</FormAlert> : null}
        <div className="flex flex-wrap gap-2">
          <Button
            variant="outline"
            disabled={cooldown > 0}
            onClick={async () => {
              const r = await resendConfirmation(email);
              setNotice(r.ok ? { tone: "info", text: t("E-mail renvoyé.") } : { tone: "error", text: r.error });
              setCooldown(30);
            }}
          >
            {cooldown > 0 ? t("Renvoyer l'e-mail ({n} s)", { n: cooldown }) : t("Renvoyer l'e-mail")}
          </Button>
          <Button variant="ghost" onClick={onBack}>
            {t("Modifier l'adresse")}
          </Button>
        </div>
        <p className="text-sm text-muted-foreground">{t("Rien reçu ? Regardez dans les courriers indésirables.")}</p>
      </div>
    </AuthShell>
  );
}

export function NotConfiguredNotice() {
  return (
    <FormAlert tone="info">
      {t("Les comptes seront disponibles dès que la synchronisation sera activée sur ce site. En attendant, Horizon fonctionne sans compte : vos données restent sur cet appareil.")}
    </FormAlert>
  );
}
