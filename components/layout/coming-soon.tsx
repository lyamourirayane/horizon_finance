import { Construction } from "lucide-react";
import { PageHeader } from "./page-header";

/** Placeholder des modules non encore livrés (retiré au fil des phases). */
export function ComingSoon({ title, description, phase }: { title: string; description: string; phase: number }) {
  return (
    <div className="space-y-8">
      <PageHeader title={title} description={description} />
      <div className="flex flex-col items-center justify-center gap-3 rounded-lg border border-dashed px-6 py-16 text-center">
        <Construction className="size-5 text-muted-foreground" aria-hidden="true" />
        <p className="text-sm font-medium">Module en construction</p>
        <p className="max-w-sm text-sm text-muted-foreground">Prévu en phase {phase}.</p>
      </div>
    </div>
  );
}
