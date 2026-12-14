import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { NAV_ITEMS } from "@/components/layout/nav-items";

const DESCRIPTIONS: Record<(typeof NAV_ITEMS)[number]["href"], string> = {
  "/budget": "Saisissez vos dépenses jour par jour et suivez votre budget, catégorie par catégorie.",
  "/simulateur-investissement": "Projetez votre épargne avec les intérêts composés, en tenant compte de l'inflation.",
  "/simulateur-credit": "Calculez mensualité, coût total et TAEG, avec TVA sur intérêts et assurance.",
};

export default function HomePage() {
  return (
    <div className="flex flex-col gap-12 py-6 sm:py-16">
      <section className="max-w-2xl space-y-3">
        <h1 className="text-4xl font-semibold tracking-tight sm:text-5xl">Horizon</h1>
        <p className="text-lg text-muted-foreground">Pilotez vos dépenses. Projetez votre patrimoine.</p>
      </section>

      <section aria-label="Modules" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {NAV_ITEMS.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            className="group flex flex-col gap-4 rounded-lg border bg-card p-5 transition-colors hover:border-foreground/20 hover:bg-subtle"
          >
            <span className="inline-flex size-9 items-center justify-center rounded-md border text-brand">
              <item.icon className="size-4" aria-hidden="true" />
            </span>
            <span className="space-y-1.5">
              <span className="flex items-center justify-between font-medium">
                {item.label}
                <ArrowRight
                  className="size-4 text-muted-foreground transition-transform group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </span>
              <span className="block text-sm text-muted-foreground">{DESCRIPTIONS[item.href]}</span>
            </span>
          </Link>
        ))}
      </section>
    </div>
  );
}
