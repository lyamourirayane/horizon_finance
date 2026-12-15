"use client";

import * as React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AccountButton } from "@/components/auth/account-button";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Logo } from "./logo";
import { ThemeToggle } from "./theme-toggle";
import { NAV_ITEMS, isActive } from "./nav-items";

/** En-tête fixe (Mobbin) : marque à gauche, navigation en pilules au centre, actions à droite. Bordure dès qu'on défile. */
export function SiteHeader() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = React.useState(false);
  React.useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header
      className={cn(
        "fixed inset-x-0 top-0 z-40 h-16 border-b bg-background/80 backdrop-blur-xl transition-colors duration-300 supports-[backdrop-filter]:bg-background/70",
        scrolled ? "border-border" : "border-transparent",
      )}
    >
      <div className="mx-auto grid h-full max-w-6xl grid-cols-[1fr_auto_1fr] items-center gap-6 px-4 sm:px-6 md:px-8">
        <Logo className="justify-self-start" />
        <nav aria-label="Navigation principale" className="hidden md:block">
          <ul className="flex items-center gap-1">
            {NAV_ITEMS.map((item) => {
              const active = isActive(pathname, item.href);
              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "inline-flex h-10 items-center rounded-full px-4 text-base transition-colors duration-200",
                      active ? "bg-muted font-medium text-foreground" : "text-muted-foreground hover:text-foreground",
                    )}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>
        <div className="col-start-3 flex items-center justify-self-end gap-1">
          <AccountButton />
          <ThemeToggle />
          {pathname === "/" ? (
            <Button asChild size="sm" className="ml-2 hidden sm:inline-flex">
              <Link href="/budget">Ouvrir mon budget</Link>
            </Button>
          ) : null}
        </div>
      </div>
    </header>
  );
}
