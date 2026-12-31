import { MapPin } from "lucide-react";
import Link from "@/modules/shared/ui/intent-link";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

/** A document link opened without its franchise: say which one is missing and lead back to the list. */
export function MissingFranchiseReferenceContext({ locale, organizationId }: { locale: "fr" | "ar"; organizationId?: string | undefined }) {
  const ar = locale === "ar";
  const query = new URLSearchParams(organizationId ? { organizationId } : {});
  return (
    <main className="client-workspace" data-workspace-failure="FRANCHISE_CONTEXT_REQUIRED" dir={ar ? "rtl" : "ltr"}>
      <div className="client-page">
        <h1 className="sr-only">{ar ? "اختيار الامتياز مطلوب" : "Sélection de la franchise requise"}</h1>
        <section className="client-card" role="alert" aria-labelledby="missing-franchise">
          <WorkspaceHeading
            id="missing-franchise"
            Icon={MapPin}
            tone="coral"
            title={ar ? "أي امتياز؟" : "De quelle franchise s’agit-il ?"}
            detail={
              ar
                ? "الرابط لا يذكر الامتياز. افتحوا الوثيقة من قائمة وثائقكم."
                : "Ce lien ne dit pas à quelle franchise il appartient. Ouvrez le document depuis votre liste."
            }
          />
          <Link className="client-cta" href={`/${locale}/franchise/documents${query.size ? `?${query}` : ""}`}>
            {ar ? "فتح وثائقي" : "Ouvrir mes documents"}
          </Link>
        </section>
      </div>
    </main>
  );
}
