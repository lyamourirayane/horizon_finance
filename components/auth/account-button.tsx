"use client";

import Link from "next/link";
import { UserRound } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useAuthStore } from "@/lib/stores/auth-store";

export function AccountButton() {
  const user = useAuthStore((s) => s.user);
  const label = user ? `Compte (${user.email ?? "connecté"})` : "Compte et synchronisation";
  return (
    <Button variant="ghost" size="icon" asChild>
      <Link href="/compte" aria-label={label} title={label} className="relative">
        {user ? (
          <span className="flex size-6 items-center justify-center rounded-full bg-brand text-[11px] font-semibold text-brand-foreground" aria-hidden="true">
            {(user.name ?? user.email ?? "?").charAt(0).toUpperCase()}
          </span>
        ) : (
          <UserRound aria-hidden="true" />
        )}
      </Link>
    </Button>
  );
}
