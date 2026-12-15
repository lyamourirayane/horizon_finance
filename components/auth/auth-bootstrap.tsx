"use client";

import * as React from "react";
import { initAuth } from "@/lib/stores/auth-store";

/** Démarre l'écoute de la session Supabase (sans effet si Supabase n'est pas configuré). */
export function AuthBootstrap() {
  React.useEffect(() => initAuth(), []);
  return null;
}
