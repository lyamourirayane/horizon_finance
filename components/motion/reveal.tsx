"use client";

import * as React from "react";
import { Slot } from "radix-ui";

/**
 * Apparition au défilement (fondu + montée de 24 px, 1000 ms expo-out — cf. globals.css `[data-reveal]`).
 * Une seule fois par élément. `delay` (ms) permet un léger décalage en cascade (multiples de 80 ms).
 * Sans JS ou avec « réduire les animations », le contenu est simplement visible.
 */
export function Reveal({
  children,
  delay = 0,
  asChild = false,
  className,
  ...props
}: React.ComponentProps<"div"> & { delay?: number; asChild?: boolean }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.setAttribute("data-shown", "");
            observer.unobserve(entry.target);
          }
        }
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const Comp = asChild ? Slot.Root : "div";
  return (
    <Comp
      ref={ref}
      data-reveal=""
      className={className}
      style={{ ["--reveal-delay" as string]: `${delay}ms`, ...props.style }}
      {...props}
    >
      {children}
    </Comp>
  );
}
