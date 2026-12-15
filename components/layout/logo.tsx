import Link from "next/link";
import { cn } from "@/lib/utils";
import { t } from "@/lib/i18n";

/** Wordmark Horizon : un soleil qui se lève sur une ligne d'horizon. */
export function Logo({ className }: { className?: string }) {
  return (
    <Link
      href="/"
      className={cn("inline-flex items-center gap-2 rounded-md text-lg font-semibold tracking-tight", className)}
      aria-label={t("Horizon — accueil")}
    >
      <svg viewBox="0 0 20 20" className="size-6 text-brand" aria-hidden="true">
        <path d="M5 12a5 5 0 0 1 10 0" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
        <path d="M2 15h16" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" />
      </svg>
      <span>{t("Horizon")}</span>
    </Link>
  );
}
