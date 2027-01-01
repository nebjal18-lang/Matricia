import { CheckCircle2,Hourglass } from "lucide-react";
import { WorkspaceEmpty,WorkspaceFigures } from "@/modules/shared/ui/workspace-figures";
import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { actorOrganizationLabel } from "@/modules/admin/data/spaces/actor-presentation";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { capabilityCodeLabel } from "@/modules/admin/data/spaces/capability-labels";
import { sensitivePageContext,adminReadFailure } from "@/modules/admin/ui/sensitive-page-context";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { CapabilityResolutionForm } from "@/modules/admin/screens/capability-reviews/resolution-form";
export default async function CapabilityReviewsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar";
  const context = await sensitivePageContext({
    locale,
    path: "revues-capacites",
    active: "actors",
    actorCurrent: "capability-reviews",
    title: ar ? "طلبات صلاحيات إضافية" : "Droits demandés",
    lead: ar ? "يطلب مستخدم صلاحية إضافية: أعطوه الدور المناسب أو ارفضوا." : "Un utilisateur demande un droit en plus : donnez-lui le bon rôle, ou refusez.",
    roles: ["SUPER_ADMIN", "MATRICIA_ADMIN", "COMPLIANCE_MANAGER", "READ_ONLY_AUDITOR"],
  });
  if (context.status === "blocked") return context.view;
  const r = await context.access.client.rpc("get_admin_capability_reviews_v1");
  const parsed = z
    .array(
      z.object({
        id: z.string().uuid(),
        userId: z.string().uuid(),
        organizationId: z.string().uuid(),
        organizationName: z.string(),
        requestedCapabilities: z.array(z.string()),
        status: z.string(),
        resolution: z.string().nullable(),
        roles: z.array(z.string()),
      }),
    )
    .safeParse(r.data);
  const statusLabel = (status: string) => {
    if (status === "PENDING_POLICY_REVIEW") return ar ? "للقرار" : "À décider";
    if (status === "RESOLVED") return ar ? "محسوم" : "Résolu";
    if (status === "REJECTED") return ar ? "مرفوض" : "Refusé";
    return localizeStatus(status, locale);
  };
  const resolutionLabel = (resolution: string | null) => {
    if (!resolution) return "—";
    if (resolution === "GRANT_VIA_ROLE" || resolution === "CANONICAL_ROLE_APPLIED") return ar ? "أُعطي دور" : "Rôle donné";
    if (resolution === "REJECT" || resolution === "REJECTED") return ar ? "رفض الطلب" : "Demande refusée";
    return localizeStatus(resolution, locale);
  };
  const rows = parsed.success ? parsed.data : [], waiting = rows.filter((review) => review.status === "PENDING_POLICY_REVIEW");
  return context.wrap(
    <div className="client-page">
      {r.error || !parsed.success ? (
        <WorkspaceFailure locale={locale} reason={adminReadFailure(r.error)} returnPath={context.selfPath} />
      ) : (
        <>
          <WorkspaceFigures
            title={ar ? "الأرقام الأساسية" : "Chiffres clés"}
            items={[
              { id: "open", label: ar ? "طلبات للقرار" : "Demandes à décider", value: waiting.length, tone: "peach", Icon: Hourglass },
              { id: "done", label: ar ? "طلبات محسومة" : "Demandes décidées", value: rows.length - waiting.length, tone: "mint", Icon: CheckCircle2 },
            ]}
          />
          {!rows.length ? (
            <WorkspaceEmpty Icon={CheckCircle2} title={ar ? "لا يوجد طلب" : "Aucune demande"} detail={ar ? "تظهر الطلبات هنا عندما يحتاج مستخدم إلى صلاحية لا يمنحها دوره." : "Une demande arrive ici quand un utilisateur a besoin d’un droit que son rôle ne donne pas."} />
          ) : (
            <ul className="ws-cards">
              {[...waiting, ...rows.filter((review) => review.status !== "PENDING_POLICY_REVIEW")].map((review) => (
                <li key={review.id}>
                  <div className="ws-cards__head">
                    <h3>{actorOrganizationLabel(review.organizationName, locale)}</h3>
                    <span className="client-status-chip" data-tone={review.status === "PENDING_POLICY_REVIEW" ? "peach" : review.status === "REJECTED" || review.resolution?.startsWith("REJECT") ? "coral" : "mint"}>
                      {statusLabel(review.status)}
                    </span>
                  </div>
                  <dl className="ws-lines">
                    <div>
                      <dt>{ar ? "الصلاحيات المطلوبة" : "Droits demandés"}</dt>
                      <dd>{review.requestedCapabilities.map((code) => capabilityCodeLabel(code, locale)).join(", ") || "—"}</dd>
                    </div>
                    {review.resolution ? (
                      <div>
                        <dt>{ar ? "القرار" : "Décision"}</dt>
                        <dd>{resolutionLabel(review.resolution)}</dd>
                      </div>
                    ) : null}
                  </dl>
                  {review.status === "PENDING_POLICY_REVIEW" ? (
                    <>
                      <p>{ar ? "امنحوا أولاً الدور من الحساب، ثم سجلوا القرار هنا." : "Donnez d’abord le rôle depuis son compte, puis enregistrez la décision ici."}</p>
                      <Link className="admin-soft-cta" href={`/${locale}/administration/utilisateurs/${review.userId}/roles?organizationId=${review.organizationId}`}>
                        {ar ? "تغيير دوره" : "Changer son rôle"}
                      </Link>
                      <CapabilityResolutionForm locale={locale} reviewId={review.id} roles={review.roles} />
                    </>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </div>,
  );
}
