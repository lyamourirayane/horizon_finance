import type { Metadata } from "next";
import { AccountPage } from "@/components/auth/account-page";
import { PageHeader } from "@/components/layout/page-header";

export const metadata: Metadata = {
  title: "Compte",
  description: "Connexion Google et synchronisation de votre budget.",
};

export default function ComptePage() {
  return (
    <div className="space-y-6">
      <PageHeader eyebrow="Compte" title="Vos données, partout" description="Connexion et synchronisation de votre budget." />
      <AccountPage />
    </div>
  );
}
