import * as React from "react";
import { t } from "./index";

/**
 * Comme `t()`, mais les variables peuvent être des éléments React
 * (montant en gras, lien…). Le message traduit garde l'ordre de sa langue.
 */
export function tRich(source: string, vars: Record<string, React.ReactNode>): React.ReactNode {
  const message = t(source);
  return message.split(/(\{\w+\})/g).map((part, i) => {
    const match = /^\{(\w+)\}$/.exec(part);
    if (match && match[1] in vars) return <React.Fragment key={i}>{vars[match[1]]}</React.Fragment>;
    return part;
  });
}
