"use client";

import * as React from "react";
import { cn } from "@/lib/utils";

/**
 * Effet machine à écrire (Privy) en Fragment Mono : tape, marque une pause, efface, passe au mot suivant.
 * Accessibilité : le texte complet est lu une fois (sr-only), l'animation est masquée aux lecteurs d'écran.
 * « Réduire les animations » : premier mot affiché, sans animation.
 */
export function Typewriter({
  prefix,
  words,
  className,
  typeMs = 55,
  deleteMs = 30,
  holdMs = 1800,
}: {
  prefix?: string;
  words: string[];
  className?: string;
  typeMs?: number;
  deleteMs?: number;
  holdMs?: number;
}) {
  const [index, setIndex] = React.useState(0);
  const [length, setLength] = React.useState(words[0]?.length ?? 0);
  const [deleting, setDeleting] = React.useState(false);
  const [animate, setAnimate] = React.useState(false);

  React.useEffect(() => {
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setAnimate(!reduce.matches);
    update();
    reduce.addEventListener("change", update);
    return () => reduce.removeEventListener("change", update);
  }, []);

  React.useEffect(() => {
    if (!animate) return;
    const word = words[index];
    let delay = deleting ? deleteMs : typeMs;
    if (!deleting && length === word.length) delay = holdMs;
    const id = window.setTimeout(() => {
      if (!deleting && length === word.length) setDeleting(true);
      else if (deleting && length === 0) {
        setDeleting(false);
        setIndex((i) => (i + 1) % words.length);
      } else setLength((l) => l + (deleting ? -1 : 1));
    }, delay);
    return () => window.clearTimeout(id);
  }, [animate, deleting, index, length, words, typeMs, deleteMs, holdMs]);

  const shown = animate ? words[index].slice(0, length) : words[0];
  return (
    <span className={cn("font-mono", className)}>
      <span className="sr-only">
        {prefix}
        {words.join(", ")}
      </span>
      <span aria-hidden="true">
        {prefix}
        {shown}
        <span className="ml-px inline-block h-[1.1em] w-[0.55ch] translate-y-[0.15em] animate-caret bg-current" />
      </span>
    </span>
  );
}
