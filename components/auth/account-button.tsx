"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { t } from "@/lib/i18n";
import { useAuthStore } from "@/lib/stores/auth-store";

/**
 * Connecté : avatar (initiale) vers /compte.
 * Déconnecté : « Se connecter » + « Créer un compte » à partir de 1024 px, icône vers /login en dessous.
 */
export function AccountButton() {
  const user = useAuthStore((s) => s.user);
  if (user) {
    const label = t("Compte ({email})", { email: user.email ?? t("connecté") });
    return (
      <Button variant="ghost" size="icon" asChild>
        <Link href="/compte" aria-label={label} title={label}>
          <span className="flex size-7 items-center justify-center rounded-full bg-brand text-xs font-semibold text-brand-foreground" aria-hidden="true">
            {(user.firstName ?? user.name ?? user.email ?? "?").charAt(0).toUpperCase()}
          </span>
        </Link>
      </Button>
    );
  }
  return (
    <>
      <Button variant="ghost" size="icon" asChild className="lg:hidden">
        <Link href="/login" aria-label={t("Se connecter")} title={t("Se connecter")}>
          <UserRound aria-hidden="true" />
        </Link>
      </Button>
      <Button variant="ghost" size="sm" asChild className="hidden lg:inline-flex">
        <Link href="/login">{t("Se connecter")}</Link>
      </Button>
      <Button size="sm" asChild className="ml-1 hidden lg:inline-flex">
        <Link href="/signup">{t("Créer un compte")}</Link>
      </Button>
    </>
  );
}
