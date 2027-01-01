import { formatCivilDay } from "@/modules/shared/lib/format/display";
import { FileCheck2 } from "lucide-react";
import Link from "@/modules/shared/ui/intent-link";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { entryDocumentChecklist,type EntryDocumentInput,type EntryDocumentKind,type EntryDocumentState } from "@/modules/provider/data/qualification/entry-documents";

const kindCopy: Record<EntryDocumentKind, { fr: [string, string]; ar: [string, string] }> = {
  LEGAL: {
    fr: ["Pièce juridique", "Statuts ou extrait du registre de commerce : prouve que l’entreprise existe."],
    ar: ["الوثيقة القانونية", "النظام الأساسي أو مستخرج السجل التجاري: يثبت وجود المقاولة."],
  },
  FISCAL: { fr: ["Pièce fiscale", "Attestation fiscale avec ICE et IF : nécessaire pour facturer."], ar: ["الوثيقة الجبائية", "شهادة جبائية تتضمن ICE وIF: ضرورية للفوترة."] },
  INSURANCE: { fr: ["Assurance", "Responsabilité civile professionnelle en cours de validité."], ar: ["التأمين", "تأمين المسؤولية المدنية المهنية ساري المفعول."] },
};

const stateCopy: Record<EntryDocumentState, { fr: string; ar: string; tone: "mint" | "peach" | "sky" }> = {
  valid: { fr: "Validé", ar: "مقبول", tone: "mint" },
  expiring: { fr: "Expire bientôt : renouvelez-le", ar: "ينتهي قريبا: جددوه", tone: "peach" },
  pending: { fr: "En cours de vérification par Matricia", ar: "قيد التحقق من طرف ماتريسيا", tone: "sky" },
  rejected: { fr: "Refusé : déposez une nouvelle version", ar: "مرفوض: أودعوا نسخة جديدة", tone: "peach" },
  expired: { fr: "Expiré : déposez une version à jour", ar: "منتهي: أودعوا نسخة محينة", tone: "peach" },
  missing: { fr: "À déposer", ar: "للإيداع", tone: "peach" },
};

/** The three documents required to be accepted, each with its state, expiry and refusal reason. */
export function ProviderEntryDocuments({ locale, query, documents, today }: { locale: Locale; query: string; documents: readonly EntryDocumentInput[]; today: string }) {
  const ar = locale === "ar";
  const items = entryDocumentChecklist(documents, today);
  const done = items.filter((item) => item.state === "valid" || item.state === "expiring").length;
  return (
    <section className="client-card provider-entry-documents" aria-labelledby="provider-entry-documents-title">
      <WorkspaceHeading id="provider-entry-documents-title" Icon={FileCheck2} tone={done === 3 ? "mint" : "coral"} title={ar ? "الوثائق المطلوبة للقبول" : "Documents requis pour être accepté"} detail={ar ? `${done} من 3 مقبولة. بدونها لا تصلكم أي طلبات.` : `${done} sur 3 validés. Sans eux, vous ne recevez aucune demande.`} />
      <ul>
        {items.map((item) => {
          const [title, why] = kindCopy[item.kind][ar ? "ar" : "fr"];
          const state = stateCopy[item.state];
          const needsAction = item.state !== "valid" && item.state !== "pending";
          return (
            <li key={item.kind}>
              <span>
                <strong>{title}</strong>
                <small>{why}</small>
                {item.rejectionReason ? (
                  <small role="alert">
                    {ar ? "سبب الرفض: " : "Motif du refus : "}
                    {item.rejectionReason}
                  </small>
                ) : null}
                {item.expiresOn && item.state !== "missing" ? <small>{ar ? `ينتهي في ${formatCivilDay(item.expiresOn, "ar")}` : `Expire le ${formatCivilDay(item.expiresOn, "fr")}`}</small> : null}
              </span>
              <span className="client-status-chip" data-tone={state.tone}>
                {ar ? state.ar : state.fr}
              </span>
              {needsAction ? (
                <Link href={`/${locale}/sous-traitant/qualification${query}#documents`} className="client-ghost-link">
                  {ar ? "إيداع الوثيقة" : "Déposer le document"}
                </Link>
              ) : null}
            </li>
          );
        })}
      </ul>
    </section>
  );
}
