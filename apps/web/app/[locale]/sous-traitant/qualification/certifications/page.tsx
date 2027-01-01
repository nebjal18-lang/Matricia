import { providerDocumentLabel } from "@/modules/shared/lib/provider-documents/label";
import { readableDate } from "@/modules/shared/lib/format/readable";
import { pageTitleMetadata } from "@/modules/shared/lib/seo/page-title";
import { Award,BriefcaseBusiness,type LucideIcon } from "lucide-react";
import { casablancaDayKey } from "@/modules/shared/lib/format/display";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import Link from "@/modules/shared/ui/intent-link";
import { ProviderReadState } from "@/modules/provider/ui/provider-read-state";
import { providerContextReadState } from "@/modules/provider/data/spaces/organization-context";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { loadProviderDashboard } from "@/modules/provider/data/qualification/repository";
import { resolveProviderSpace } from "@/modules/provider/data/spaces/context";
import { getProviderStatusLabel } from "@/modules/provider/screens/qualification/messages";
import { ProviderAppShell } from "@/modules/provider/ui/provider-app-shell";
import { ProviderListPagination } from "@/modules/provider/ui/list-pagination";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import type { ProviderDocument } from "@/modules/provider/data/qualification/model";

const CERT_KINDS = new Set(["CERTIFICATION", "LICENSE", "ACCREDITATION"]);
const REF_KINDS = new Set(["REFERENCE", "PORTFOLIO"]);

function chipTone(status: string): "mint" | "peach" | "violet" {
  if (status === "VERIFIED" || status === "APPROVED" || status === "ACTIVE") return "mint";
  if (status === "EXPIRED" || status === "INVALID" || status === "REJECTED") return "peach";
  return "violet";
}

function Table({
  locale,
  id,
  Icon,
  tone,
  title,
  empty,
  rows,
  query,
}: {
  locale: "fr" | "ar";
  id: string;
  Icon: LucideIcon;
  tone: "mint" | "violet";
  title: string;
  empty: string;
  rows: ProviderDocument[];
  query: string;
}) {
  const today = casablancaDayKey(new Date());
  return (
    <section className="client-card client-stack" aria-labelledby={id}>
      <WorkspaceHeading id={id} Icon={Icon} tone={tone} title={title} detail={rows.length === 0 ? empty : undefined}>
        <Link href={`/${locale}/sous-traitant/qualification${query}#documents`} className="admin-soft-cta">
          {locale === "ar" ? "إضافة إثبات" : "Ajouter une preuve"}
        </Link>
      </WorkspaceHeading>
      {rows.length === 0 ? null : (
        <div className="client-table-wrap" role="region" tabIndex={0} aria-label={title}>
          <table className="client-space-table">
            <thead>
              <tr>
                <th>{locale === "ar" ? "الوثيقة" : "Pièce"}</th>
                <th>{locale === "ar" ? "النوع" : "Type"}</th>
                <th>{locale === "ar" ? "الحالة" : "Statut"}</th>
                <th>{locale === "ar" ? "صالح حتى" : "Valable jusqu’au"}</th>
                <th>{locale === "ar" ? "الملف" : "Fichier"}</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((document) => (
                <tr key={document.id}>
                  <td>{providerDocumentLabel(document.code, locale)}</td>
                  <td>{getProviderStatusLabel(locale, document.kind)}</td>
                  <td>
                    {document.expiresOn && document.expiresOn < today ? (
                      <span className="client-status-chip" data-tone="coral">
                        {locale === "ar" ? "منتهية الصلاحية" : "Expiré"}
                      </span>
                    ) : (
                      <span className="client-status-chip" data-tone={chipTone(document.status)}>
                        {getProviderStatusLabel(locale, document.status)}
                      </span>
                    )}
                  </td>
                  <td>{document.expiresOn ? <bdi>{readableDate(document.expiresOn, locale)}</bdi> : locale === "ar" ? "دون تاريخ" : "Sans date"}</td>
                  <td>
                    {document.scanStatus === "CLEAN" ? (
                      <a className="client-text-link" href={`/api/provider/documents/${document.id}`}>
                        {locale === "ar" ? "تنزيل" : "Télécharger"}
                      </a>
                    ) : (
                      <span>
                        {document.scanStatus === "PENDING"
                          ? locale === "ar"
                            ? "الفحص جارٍ"
                            : "Vérification du fichier en cours"
                          : locale === "ar"
                            ? "في الحجر"
                            : "Fichier bloqué par sécurité"}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export function generateMetadata({ params }: { params: Promise<{ locale: string }> }) {
  return pageTitleMetadata(params, { fr: "Certifications", ar: "الشهادات" });
}

export default async function ProviderCertificationsPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; page?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveProviderSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/qualification/certifications` }));
  const contextState = providerContextReadState(space, query.organizationId);
  const result = contextState
    ? { status: "error" as const, reason: "NO_PROVIDER_ORGANIZATION" as const }
    : await loadProviderDashboard(space.selectedOrganizationId ?? undefined, /^\d{1,6}$/.test(query.page ?? "") ? Number(query.page) : 1, { kinds: [...CERT_KINDS, ...REF_KINDS] });
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/sous-traitant/qualification/certifications` }));
  const documents = result.status === "success" ? result.dashboard.documents : [];
  const copy =
    locale === "ar"
      ? {
          title: "الشهادات والمراجع",
          lead: "إثباتات خبرتكم التي تطمئن العملاء.",
          certs: "الشهادات والرخص",
          refs: "مراجع المشاريع",
          emptyCerts: "لا شهادة أو رخصة مسجّلة. أمثلة: ISO 9001، شهادة الضمان الاجتماعي CNSS، رخصة مهنية.",
          emptyRefs: "لا مرجع مسجّل. مثال: شهادة إنجاز من عميل سابق مع وصف المشروع.",
          error: "تعذر تحميل الإثباتات.",
        }
      : {
          title: "Certifications et références",
          lead: "Les preuves de votre savoir-faire. Elles rassurent les clients.",
          certs: "Certifications et licences",
          refs: "Références de projets",
          emptyCerts: "Aucune pour le moment. Exemples : ISO 9001, attestation CNSS, licence professionnelle.",
          emptyRefs: "Aucune pour le moment. Exemple : l’attestation d’un client satisfait.",
          error: "Impossible de charger les preuves.",
        };

  return (
    <ProviderAppShell
      locale={locale}
      organizations={space.organizations}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      active="qualify"
      title={copy.title}
      lead={copy.lead}
      kicker={result.status === "error" ? copy.error : undefined}
    >
      <main className="client-page client-stack">
        {result.status === "error" ? (
          <ProviderReadState
            locale={locale}
            organizations={space.organizations}
            state={contextState ?? "unavailable"}
            retryHref={`/${locale}/sous-traitant/qualification/certifications${space.selectedQuery}`}
          />
        ) : (
          <>
            <ProviderListPagination
              locale={locale}
              path={`/${locale}/sous-traitant/qualification/certifications`}
              query={space.selectedQuery}
              page={result.dashboard.documentPage ?? 1}
              hasMore={Boolean(result.dashboard.documentsHasMore)}
            />
            <Table
              locale={locale}
              id="certifications-title"
              Icon={Award}
              tone="mint"
              title={copy.certs}
              empty={copy.emptyCerts}
              rows={documents.filter((item) => CERT_KINDS.has(item.kind))}
              query={space.selectedQuery}
            />
            <Table
              locale={locale}
              id="references-title"
              Icon={BriefcaseBusiness}
              tone="violet"
              title={copy.refs}
              empty={copy.emptyRefs}
              rows={documents.filter((item) => REF_KINDS.has(item.kind))}
              query={space.selectedQuery}
            />
          </>
        )}
      </main>
    </ProviderAppShell>
  );
}
