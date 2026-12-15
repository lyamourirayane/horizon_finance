"use client";

import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { NAV_ITEMS } from "@/components/layout/nav-items";
import { Reveal } from "@/components/motion/reveal";
import { Typewriter } from "@/components/motion/typewriter";
import { Button } from "@/components/ui/button";
import { ProductPreview } from "@/components/marketing/product-preview";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

const MODULES: Record<(typeof NAV_ITEMS)[number]["href"], { index: string; title: string; body: string; cta: string }> = {
  "/budget": {
    index: "01 — Budget",
    title: "Chaque dirham, à sa place.",
    body: "Saisissez une dépense en trois secondes. Calendrier, catégories et projection de fin de mois vous disent où vous en êtes, sans tableur.",
    cta: "Ouvrir mon budget",
  },
  "/simulateur-investissement": {
    index: "02 — Investissement",
    title: "Votre épargne, dans vingt ans.",
    body: "Intérêts composés, versements réguliers et inflation : comparez livret, OPCVM et MASI, en dirhams d'aujourd'hui.",
    cta: "Simuler mon épargne",
  },
  "/simulateur-credit": {
    index: "03 — Crédit",
    title: "Le vrai coût d'un crédit.",
    body: "Mensualité, TAEG, TVA de 10 % sur les intérêts, assurance et différé : le tableau d'amortissement complet, ligne par ligne.",
    cta: "Simuler un crédit",
  },
};

const FEATURES = [
  { label: "MAD", title: "Pensé en dirhams", body: "Formats marocains, TVA sur intérêts, références de rendement locales." },
  { label: "TAEG", title: "Des calculs exacts", body: "TAEG par Newton-Raphson sur les flux réels, testé contre les cas d'école." },
  { label: "INFLATION", title: "En pouvoir d'achat", body: "Chaque projection existe aussi en dirhams d'aujourd'hui, pas seulement en nominal." },
  { label: "LOCAL", title: "Vos données chez vous", body: "Tout reste sur votre appareil. Synchronisation avec un compte si et quand vous le voulez." },
  { label: "CSV", title: "Exportable", body: "Opérations, simulations et tableaux d'amortissement s'ouvrent directement dans Excel." },
  { label: "0 MAD", title: "Gratuit, compte facultatif", body: "Aucune inscription pour commencer. Aucune publicité, aucun conseil déguisé." },
];

export function HomePage() {
  return (
    <div className="-mt-8 md:-mt-16">
      {/* Hero */}
      <section className="flex flex-col items-center pt-16 pb-16 text-center sm:pt-24 md:pb-24">
        <Reveal>
          <p className="eyebrow inline-flex h-8 min-w-[26ch] items-center gap-2 rounded-full border px-4 text-muted-foreground">
            <span className="size-2 rounded-full bg-positive" aria-hidden="true" />
            <Typewriter prefix={t("Pilotez ")} words={[t("votre budget"), t("votre épargne"), t("votre crédit"), t("votre horizon")]} />
          </p>
        </Reveal>
        <Reveal delay={80}>
          <h1 className="font-display mt-6 max-w-4xl text-5xl sm:text-6xl">{t("Voyez plus loin que la fin du mois.")}</h1>
        </Reveal>
        <Reveal delay={160}>
          <p className="mt-6 max-w-2xl text-lg text-muted-foreground sm:text-xl">
            {t("Budget au quotidien, intérêts composés et crédit, en dirhams et dans un seul outil clair. Gratuit, sans inscription.")}
          </p>
        </Reveal>
        <Reveal delay={240} className="mt-8 flex flex-wrap justify-center gap-2">
          <Button asChild size="lg">
            <Link href="/budget">
              {t("Commencer mon budget")} <ArrowRight aria-hidden="true" />
            </Link>
          </Button>
          <Button asChild size="lg" variant="outline">
            <Link href="/simulateur-credit">{t("Simuler un crédit")}</Link>
          </Button>
        </Reveal>
      </section>

      <Reveal delay={320}>
        <ProductPreview />
      </Reveal>

      {/* Modules */}
      <section aria-labelledby="modules-title" className="pt-24 md:pt-40">
        <Reveal className="mx-auto max-w-2xl text-center">
          <p className="eyebrow text-muted-foreground">{t("Trois outils, une seule vue")}</p>
          <h2 id="modules-title" className="font-display mt-4 text-3xl sm:text-4xl">
            {t("Du ticket de caisse au patrimoine.")}
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">{t("Le budget nourrit les simulateurs : ce que vous épargnez aujourd'hui devient une projection concrète.")}</p>
        </Reveal>
        <div className="mt-12 grid gap-4 md:mt-16 md:grid-cols-3">
          {NAV_ITEMS.map((item, i) => {
            const m = MODULES[item.href];
            return (
              <Reveal key={item.href} delay={i * 80} asChild>
                <Link
                  href={item.href}
                  className="group flex flex-col rounded-2xl bg-subtle p-6 transition-colors duration-300 hover:bg-muted sm:p-8"
                >
                  <span className="eyebrow text-muted-foreground">{t(m.index)}</span>
                  <span className="mt-8 flex size-12 items-center justify-center rounded-xl border bg-background text-brand">
                    <item.icon className="size-6" aria-hidden="true" />
                  </span>
                  <span className="font-display mt-8 block text-2xl">{t(m.title)}</span>
                  <span className="mt-2 block text-base text-muted-foreground">{t(m.body)}</span>
                  <span className="mt-8 inline-flex items-center gap-2 text-base font-medium">
                    {t(m.cta)}
                    <ArrowRight className="size-4 transition-transform duration-300 ease-out group-hover:translate-x-1" aria-hidden="true" />
                  </span>
                </Link>
              </Reveal>
            );
          })}
        </div>
      </section>

      {/* Caractéristiques — grille structurée (Mapbox) */}
      <section aria-labelledby="features-title" className="pt-24 md:pt-40">
        <Reveal className="grid gap-6 md:grid-cols-[1fr_2fr] md:gap-16">
          <div>
            <p className="eyebrow text-muted-foreground">{t("Sous le capot")}</p>
            <h2 id="features-title" className="font-display mt-4 text-3xl sm:text-4xl">
              {t("Rigoureux, sans jargon.")}
            </h2>
          </div>
          <p className="self-end text-lg text-muted-foreground">
            {t("Des formules de financier, une interface de tous les jours. Chaque chiffre affiché est calculé, testé, et explicable en une phrase.")}
          </p>
        </Reveal>
        <div className="mt-12 grid border-t sm:grid-cols-2 lg:grid-cols-3 md:mt-16">
          {FEATURES.map((f, i) => (
            <Reveal
              key={f.label}
              delay={(i % 3) * 80}
              className={cn("border-b py-8 sm:px-6", i % 2 === 0 && "sm:max-lg:border-r", i % 3 !== 2 && "lg:border-r")}
            >
              <p className="eyebrow text-brand">{f.label}</p>
              <h3 className="mt-4 text-xl font-semibold tracking-tight">{t(f.title)}</h3>
              <p className="mt-2 text-base text-muted-foreground">{t(f.body)}</p>
            </Reveal>
          ))}
        </div>
      </section>

      {/* Appel à l'action */}
      <section className="pt-24 md:pt-40">
        <Reveal className="flex flex-col items-center rounded-3xl bg-action px-6 py-16 text-center text-action-foreground sm:py-24">
          <p className="eyebrow opacity-60">{t("Prêt ?")}</p>
          <h2 className="font-display mt-4 max-w-3xl text-4xl sm:text-5xl">{t("Commencez aujourd'hui. Voyez loin.")}</h2>
          <p className="mt-4 max-w-xl text-lg opacity-70">{t("Trois minutes pour configurer votre budget. Vos données restent sur votre appareil.")}</p>
          <div className="mt-8 flex flex-wrap justify-center gap-2">
            <Button asChild size="lg" className="bg-action-foreground text-action">
              <Link href="/budget">
                {t("Commencer mon budget")} <ArrowRight aria-hidden="true" />
              </Link>
            </Button>
            <Button asChild size="lg" variant="ghost" className="text-action-foreground hover:bg-action-foreground/10 hover:text-action-foreground">
              <Link href="/simulateur-investissement">
                {t("Simuler mon épargne")} <ArrowUpRight aria-hidden="true" />
              </Link>
            </Button>
          </div>
        </Reveal>
      </section>

      <footer className="mt-16 flex flex-col gap-2 border-t pt-8 text-sm text-muted-foreground sm:flex-row sm:justify-between">
        <span className="font-mono text-xs uppercase tracking-wider">{t("© 2026 Horizon")}</span>
        <span>{t("Simulations indicatives : elles ne constituent pas un conseil financier.")}</span>
      </footer>
    </div>
  );
}
