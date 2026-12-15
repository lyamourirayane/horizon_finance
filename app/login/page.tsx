import { Suspense } from "react";
import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/login-form";

export const metadata: Metadata = {
  title: "Log in",
  description: "Log in to Horizon to find your synced budget.",
};

export default function LoginPage() {
  // useSearchParams (?forgot=1) : lu côté client, le prérendu sert la coquille.
  return (
    <Suspense fallback={null}>
      <LoginForm />
    </Suspense>
  );
}
