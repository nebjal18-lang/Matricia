import Link from "@/modules/shared/ui/intent-link";
import { Building2, ChevronRight } from "lucide-react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { ProviderReadState as ReadState } from "@/modules/provider/data/spaces/organization-context";
import { organizationDisplayName } from "@/modules/provider/data/spaces/organization-name";

const messages = {
  fr: {
    unavailable: ["Chargement indisponible", "Les données n’ont pas pu être chargées. Réessayez dans quelques instants."],
    forbidden: ["Accès non autorisé", "Votre rôle ne permet pas de consulter ce dossier dans l’organisation demandée. Vérifiez l’organisation sélectionnée ou contactez son responsable."],
    "choose-organization": ["Choisissez une organisation", "Sélectionnez l’organisation sous-traitante dont vous voulez consulter le dossier."],
    "no-organization": ["Aucune organisation sous-traitante autorisée", "Aucune organisation sous-traitante n’est associée à vos habilitations actuelles. Contactez le responsable de votre organisation pour vérifier votre rattachement."],
    retry: "Réessayer",
    choose: "Choisir une organisation",
    open: "Ouvrir ce dossier",
    contact: "Contacter l’assistance",
  },
  ar: {
    unavailable: ["التحميل غير متاح", "تعذر تحميل البيانات. أعد المحاولة بعد قليل."],
    forbidden: ["الوصول غير مسموح", "لا يتيح دوركم الاطلاع على هذا الملف في المؤسسة المطلوبة. تحققوا من المؤسسة المحددة أو تواصلوا مع مسؤولها."],
    "choose-organization": ["اختاروا مؤسسة", "اختاروا المؤسسة المقدمة للخدمات التي تريدون الاطلاع على ملفها."],
    "no-organization": ["لا توجد مؤسسة مقدم خدمة مخولة", "لا ترتبط أي مؤسسة مقدم خدمة بصلاحياتكم الحالية. تواصلوا مع مسؤول مؤسستكم للتحقق من ارتباط حسابكم."],
    retry: "إعادة المحاولة",
    choose: "اختيار مؤسسة",
    open: "فتح ملف هذه المؤسسة",
    contact: "التواصل مع الدعم",
  },
} as const;

/** Same page, scoped to one authorized organization. No organization is ever preselected here. */
function organizationHref(pagePath: string, organizationId: string): string {
  const params = new URLSearchParams();
  params.set("organizationId", organizationId);
  params.set("workspace", "provider");
  return `${pagePath}?${params.toString()}`;
}

export function ProviderReadState({ locale, state, retryHref, reason, unavailableMessage, organizations = [] }: {
  locale: Locale; state: ReadState; retryHref: string; reason?: string | undefined; unavailableMessage?: string;
  organizations?: readonly { id: string; name: string }[];
}) {
  const copy = messages[locale];
  const [title, detail] = copy[state];
  const pagePath = retryHref.split(/[?#]/)[0] ?? retryHref;
  const chooseCards = state === "choose-organization" && organizations.length > 0;
  return (
    <section className="client-card" role={state === "choose-organization" || state === "no-organization" ? "status" : "alert"} data-error-reason={reason}>
      <h2>{title}</h2>
      <p>{state === "unavailable" && unavailableMessage ? unavailableMessage : detail}</p>
      {reason && state !== "choose-organization" ? <span className="sr-only" data-error-reason-code={reason}>{reason}</span> : null}
      {state === "unavailable" ? <Link href={retryHref} className="client-ghost-link">{copy.retry}</Link> : null}
      {chooseCards ? (
        <ul className="provider-org-choices" aria-label={copy.choose}>
          {organizations.map((organization) => (
            <li key={organization.id}>
              <Link href={organizationHref(pagePath, organization.id)} className="provider-org-choice">
                <Building2 className="size-5" aria-hidden />
                <span className="provider-org-choice-body">
                  <span className="provider-org-choice-name">{organizationDisplayName(organization.name)}</span>
                  <span className="provider-org-choice-action">{copy.open}</span>
                </span>
                <ChevronRight className="provider-org-choice-chevron size-4" aria-hidden />
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {state === "choose-organization" && !chooseCards ? <a href="#provider-organization-selector" className="client-ghost-link">{copy.choose}</a> : null}
      {state === "no-organization" || state === "forbidden" ? <Link href={`/${locale}/contact`} className="client-ghost-link">{copy.contact}</Link> : null}
    </section>
  );
}
