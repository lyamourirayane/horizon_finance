import { t } from "@/lib/i18n";
import { formatMAD, formatPercent } from "@/lib/format";

/**
 * Aperçu produit décoratif (landing) : une vue simplifiée du tableau de bord, en HTML/SVG statique.
 * Chiffres illustratifs. Masqué aux lecteurs d'écran (une description courte le remplace).
 */
const kpis = () => [
  { label: t("Dépensé"), value: formatMAD(7840, { decimals: 0 }), hint: t("{pct} du budget", { pct: formatPercent(0.71, { decimals: 0 }) }), tone: "text-muted-foreground" },
  { label: t("Reste / jour"), value: formatMAD(198, { decimals: 0 }), hint: t("sur {n} jours", { n: 16 }), tone: "text-muted-foreground" },
  { label: t("Projection"), value: formatMAD(10620, { decimals: 0 }), hint: t("sous le budget"), tone: "text-positive" },
  { label: t("Épargne"), value: formatPercent(0.23, { decimals: 0 }), hint: t("objectif {pct}", { pct: formatPercent(0.2, { decimals: 0 }) }), tone: "text-positive" },
];

const CATEGORIES = [
  { name: "Logement", share: 0.42, color: "var(--chart-1)" },
  { name: "Alimentation", share: 0.22, color: "var(--chart-2)" },
  { name: "Transport", share: 0.14, color: "var(--chart-4)" },
  { name: "Loisirs", share: 0.09, color: "var(--chart-3)" },
];

// Cumul réel (30 jours) vs rythme idéal — points pré-calculés.
const ACTUAL = [0, 4.6, 5.1, 5.6, 6.4, 7.0, 7.4, 8.1, 9.2, 9.6, 10.3, 11.0, 11.6, 12.4, 13.0];
const HEAT = [0.2, 0.9, 0.1, 0.4, 0.3, 0.6, 0, 0.3, 0.5, 0.2, 0.8, 0.1, 0.4, 0, 0.6, 0.3, 0.2, 0.7, 0.4, 0.1, 0, 0.5, 0.3, 0.6, 0.2, 0.4, 0.9, 0.1];

export function ProductPreview() {
  const w = 560;
  const h = 176;
  const max = 26;
  const x = (i: number) => (i / 29) * w;
  const y = (v: number) => h - (v / max) * h;
  const path = ACTUAL.map((v, i) => `${i ? "L" : "M"}${x(i * 2).toFixed(1)},${y(v).toFixed(1)}`).join(" ");
  const area = `${path} L${x(28).toFixed(1)},${h} L0,${h} Z`;

  return (
    <figure className="rounded-3xl border bg-subtle p-2 shadow-showcase sm:p-4">
      <figcaption className="sr-only">{t("Aperçu du tableau de bord budget : indicateurs du mois, courbe des dépenses cumulées et répartition par catégorie.")}</figcaption>
      <div aria-hidden="true" className="overflow-hidden rounded-2xl border bg-background">
        <div className="flex items-center justify-between border-b px-4 py-4 sm:px-6">
          <span className="text-base font-semibold tracking-tight whitespace-nowrap">{t("Décembre 2026")}</span>
          <span className="hidden gap-2 sm:flex">
            <span className="h-8 w-20 rounded-full bg-muted" />
            <span className="h-8 w-24 rounded-full bg-action" />
          </span>
        </div>
        <div className="grid gap-4 p-4 sm:p-6">
          <div className="grid grid-cols-2 gap-2 sm:gap-4 lg:grid-cols-4">
            {kpis().map((k) => (
              <div key={k.label} className="rounded-xl border p-4">
                <p className="eyebrow text-muted-foreground">{k.label}</p>
                <p className="font-display mt-2 text-xl tabular sm:text-2xl">{k.value}</p>
                <p className={`mt-1 text-sm ${k.tone}`}>{k.hint}</p>
              </div>
            ))}
          </div>
          <div className="grid gap-4 lg:grid-cols-[2fr_1fr]">
            <div className="flex flex-col rounded-xl border p-4 sm:p-6">
              <p className="text-base font-semibold tracking-tight">{t("Dépenses cumulées")}</p>
              <p className="text-sm text-muted-foreground">{t("Rythme réel et rythme idéal du budget")}</p>
              <svg viewBox={`0 0 ${w} ${h}`} className="mt-4 h-40 w-full flex-1 sm:h-48" preserveAspectRatio="none">
                {[0.25, 0.5, 0.75].map((tx) => (
                  <line key={tx} x1={0} x2={w} y1={h * tx} y2={h * tx} stroke="var(--chart-grid)" strokeWidth={1} vectorEffect="non-scaling-stroke" />
                ))}
                <line x1={0} y1={h} x2={w} y2={y(22)} stroke="var(--chart-neutral)" strokeWidth={1.5} strokeDasharray="5 5" vectorEffect="non-scaling-stroke" />
                <path d={area} fill="var(--brand)" opacity={0.1} />
                <path d={path} fill="none" stroke="var(--brand)" strokeWidth={2} vectorEffect="non-scaling-stroke" />
              </svg>
            </div>
            <div className="grid gap-4">
              <div className="rounded-xl border p-4 sm:p-6">
                <p className="text-base font-semibold tracking-tight">{t("Catégories")}</p>
                <ul className="mt-4 space-y-2">
                  {CATEGORIES.map((c) => (
                    <li key={c.name} className="grid grid-cols-[6rem_1fr] items-center gap-2 text-sm">
                      <span className="truncate text-muted-foreground">{t(c.name)}</span>
                      <span className="h-2 rounded-full bg-muted">
                        <span className="block h-2 rounded-full" style={{ width: `${c.share * 100 * 2}%`, maxWidth: "100%", backgroundColor: c.color }} />
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="hidden rounded-xl border p-4 sm:block sm:p-6">
                <p className="text-base font-semibold tracking-tight">{t("Calendrier")}</p>
                <div className="mt-4 grid grid-cols-7 gap-1">
                  {HEAT.map((v, i) => (
                    <span
                      key={i}
                      className="aspect-square rounded-md border"
                      style={{ backgroundColor: `color-mix(in oklab, var(--brand) ${Math.round(v * 70)}%, var(--background))` }}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </figure>
  );
}
