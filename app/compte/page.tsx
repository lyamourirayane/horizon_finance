import type { Metadata } from "next";
import { AccountPage } from "@/components/auth/account-page";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Account",
  description: "Sign in and sync your budget across devices.",
};

export default function ComptePage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Compte" title="Vos données, partout" description="Connexion et synchronisation de votre budget." />
      <AccountPage />
    </div>
  );
}
