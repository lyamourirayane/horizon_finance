"use client";

import * as React from "react";
import { t } from "@/lib/i18n";
import { cn } from "@/lib/utils";

/** Textes passés en français (source) et traduits ici : les pages restent des composants serveur. */
/** En-tête de page : libellé mono, grand titre Display, description en texte courant 18 px. */
export function PageHeader({
  title,
  description,
  eyebrow,
  actions,
  className,
}: {
  title: string;
  description?: string;
  eyebrow?: string;
  actions?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-4 pb-2 sm:flex-row sm:items-end sm:justify-between", className)}>
      <div className="space-y-2">
        {eyebrow ? <p className="eyebrow text-muted-foreground">{t(eyebrow)}</p> : null}
        <h1 className="font-display text-3xl sm:text-4xl">{t(title)}</h1>
        {description ? <p className="max-w-2xl text-lg text-muted-foreground">{t(description)}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}
