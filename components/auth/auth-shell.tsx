"use client";

import * as React from "react";
import Link from "next/link";
import { Reveal } from "@/components/motion/reveal";
import { t } from "@/lib/i18n";

/**
 * Mise en page des écrans de compte : formulaire à gauche, panneau de marque sombre à droite
 * (masqué sous 1024 px). Même grammaire que la landing : libellé mono, titre Display, pilules.
 */
export function AuthShell({
  eyebrow,
  title,
  description,
  footer,
  children,
}: {
  eyebrow: string;
  title: string;
  description?: React.ReactNode;
  footer?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <div className="-mt-8 grid gap-8 md:-mt-16 lg:min-h-[calc(100dvh-12rem)] lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:gap-12">
      <section className="flex flex-col justify-center py-8 lg:py-12">
        <div className="mx-auto w-full max-w-md">
          <Reveal>
            <p className="eyebrow text-muted-foreground">{eyebrow}</p>
            <h1 className="font-display mt-4 text-4xl">{title}</h1>
            {description ? <p className="mt-4 text-lg text-muted-foreground">{description}</p> : null}
          </Reveal>
          <Reveal delay={80} className="mt-8">
            {children}
          </Reveal>
          {footer ? (
            <Reveal delay={160} className="mt-8 border-t pt-6 text-base text-muted-foreground">
              {footer}
            </Reveal>
          ) : null}
        </div>
      </section>
      <BrandPanel />
    </div>
  );
}

const PROMISES = [
  { index: "01", title: "Synchronisé partout", body: "Saisissez sur votre téléphone, analysez sur votre ordinateur." },
  { index: "02", title: "Vos données vous appartiennent", body: "Export CSV et JSON à tout moment, suppression en un clic." },
  { index: "03", title: "Sans publicité", body: "Aucune revente de données, aucun conseil déguisé." },
] as const;

function BrandPanel() {
  return (
    <Reveal delay={120} className="relative hidden overflow-hidden rounded-3xl bg-action p-10 text-action-foreground lg:sticky lg:top-24 lg:flex lg:h-[calc(100dvh-8rem)] lg:max-h-[52rem] lg:min-h-[36rem] lg:flex-col lg:justify-between lg:self-start">
      {/* Halo discret : profondeur sans image. */}
      <div aria-hidden="true" className="pointer-events-none absolute -top-40 -right-40 size-[28rem] rounded-full bg-brand/30 blur-3xl" />
      <div className="relative">
        <p className="eyebrow opacity-60">{t("Horizon — compte")}</p>
        <p className="font-display mt-6 max-w-md text-4xl">{t("Votre budget vous suit, d'un appareil à l'autre.")}</p>
      </div>

      <SyncCard />

      <ol className="relative grid gap-6">
        {PROMISES.map((p) => (
          <li key={p.index} className="grid grid-cols-[3rem_1fr] gap-2">
            <span className="eyebrow pt-1 opacity-50">{p.index}</span>
            <span>
              <span className="block text-lg font-medium">{t(p.title)}</span>
              <span className="block text-base opacity-60">{t(p.body)}</span>
            </span>
          </li>
        ))}
      </ol>
    </Reveal>
  );
}

/** Illustration : deux appareils synchronisés (décorative). */
function SyncCard() {
  const rows = [
    { device: "iPhone", time: t("à l'instant") },
    { device: "MacBook", time: t("il y a 2 min") },
  ];
  return (
    <div aria-hidden="true" className="relative my-8 rounded-2xl border border-action-foreground/10 bg-action-foreground/5 p-6 backdrop-blur">
      <div className="flex items-center justify-between">
        <span className="eyebrow opacity-60">{t("Synchronisation")}</span>
        <span className="inline-flex items-center gap-2 rounded-full bg-positive/15 px-2 py-1 text-xs font-medium text-positive">
          <span className="size-1.5 animate-pulse rounded-full bg-positive" />
          {t("À jour")}
        </span>
      </div>
      <ul className="mt-4 divide-y divide-action-foreground/10">
        {rows.map((r) => (
          <li key={r.device} className="flex items-center justify-between py-2 text-base">
            <span>{r.device}</span>
            <span className="font-mono text-sm opacity-60">{r.time}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Lien de bas de formulaire : « Déjà un compte ? Se connecter ». */
export function AuthSwitch({ question, href, action }: { question: string; href: string; action: string }) {
  return (
    <p>
      {question}{" "}
      <Link href={href} className="font-medium text-foreground underline decoration-foreground/30 underline-offset-4 hover:decoration-foreground">
        {action}
      </Link>
    </p>
  );
}

/** Séparateur « ou ». */
export function OrDivider() {
  return (
    <div className="my-6 flex items-center gap-4 text-sm text-muted-foreground" role="separator">
      <span className="h-px flex-1 bg-border" />
      <span className="eyebrow">{t("ou")}</span>
      <span className="h-px flex-1 bg-border" />
    </div>
  );
}

/** Message d'erreur de formulaire (au-dessus du bouton). */
export function FormAlert({ children, tone = "error" }: { children: React.ReactNode; tone?: "error" | "info" }) {
  return (
    <p
      role={tone === "error" ? "alert" : "status"}
      className={
        tone === "error"
          ? "rounded-xl border border-negative/40 bg-negative/5 px-4 py-2 text-base text-negative"
          : "rounded-xl border bg-muted/50 px-4 py-2 text-base text-muted-foreground"
      }
    >
      {children}
    </p>
  );
}
