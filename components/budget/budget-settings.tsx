"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { PageHeader } from "@/components/layout/page-header";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { CategoriesManager } from "./settings/categories-manager";
import { DataManager } from "./settings/data-manager";
import { GeneralSettings } from "./settings/general-settings";
import { RecurringManager } from "./settings/recurring-manager";
import { t } from "@/lib/i18n";

export function BudgetSettings() {
  return (
    <div className="space-y-6">
      <PageHeader
        title={t("Paramètres du budget")}
        description={t("Budget, catégories, opérations récurrentes et données.")}
        actions={
          <Button variant="outline" size="sm" asChild>
            <Link href="/budget">
              <ArrowLeft aria-hidden="true" /> {t("Tableau de bord")}
            </Link>
          </Button>
        }
      />
      <Tabs defaultValue="general">
        <TabsList>
          <TabsTrigger value="general">{t("Général")}</TabsTrigger>
          <TabsTrigger value="categories">{t("Catégories")}</TabsTrigger>
          <TabsTrigger value="recurring">{t("Récurrents")}</TabsTrigger>
          <TabsTrigger value="data">{t("Données")}</TabsTrigger>
        </TabsList>
        <TabsContent value="general">
          <GeneralSettings />
        </TabsContent>
        <TabsContent value="categories">
          <CategoriesManager />
        </TabsContent>
        <TabsContent value="recurring">
          <RecurringManager />
        </TabsContent>
        <TabsContent value="data">
          <DataManager />
        </TabsContent>
      </Tabs>
    </div>
  );
}
