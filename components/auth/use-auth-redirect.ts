"use client";

import * as React from "react";
import { useRouter } from "next/navigation";
import { useAuthStore } from "@/lib/stores/auth-store";

/** Déjà connecté : les écrans d'inscription / connexion renvoient vers le compte. */
export function useRedirectWhenSignedIn(to = "/compte") {
  const router = useRouter();
  const status = useAuthStore((s) => s.status);
  React.useEffect(() => {
    if (status === "signed-in") router.replace(to);
  }, [status, router, to]);
  return status;
}
