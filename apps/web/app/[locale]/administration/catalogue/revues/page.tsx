import { CircleAlert,FilePenLine } from "lucide-react";
import { AdminReviewQueue } from "@/modules/admin/ui/admin-review-queue";
import { formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { AdminAccessIssue } from "@/modules/admin/ui/admin-access-issue";
import { classifyAdminAccessIssue } from "@/modules/admin/data/spaces/access-issue";
import { randomUUID } from "node:crypto";
import Link from "@/modules/shared/ui/intent-link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { editorialDetailSchema,editorialKinds,editorialQueueSchema } from "@/modules/admin/screens/catalogue-reviews/model";
import { EditorialReviewDetail } from "@/modules/admin/screens/catalogue-reviews/detail";
export default async function EditorialReviewsPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ page?: string; kind?: string; reviewId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const ar = locale === "ar",
    client = await getSupabaseServerClient(),
    t = (fr: string, arabic: string) => (ar ? arabic : fr);
  const pageNumber = Number(query.page ?? "1"),
    page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const kind = z
    .enum(["ALL", ...editorialKinds])
    .catch("ALL")
    .parse(query.kind);
  const selected = z.string().uuid().safeParse(query.reviewId);
  const [queueResult, detailResult] = await Promise.all([
    client.rpc("catalog_editorial_review_queue", { p_page: page, p_kind: kind }),
    selected.success ? client.rpc("catalog_editorial_review_detail", { p_change_request_id: selected.data }) : Promise.resolve(null),
  ]);
  const queue = editorialQueueSchema.safeParse(queueResult.data),
    detail = editorialDetailSchema.safeParse(detailResult?.data);
  const href = (targetPage: number, id?: string) => `/${locale}/administration/catalogue/revues?kind=${kind}&page=${targetPage}${id ? `&reviewId=${id}` : ""}`;
  const kindLabels: Record<string, [string, string]> = {
    ALL: ["Tous", "الكل"],
    LIBRARY: ["Bibliothèque", "مكتبة"],
    CATEGORY: ["Catégorie", "فئة"],
    SUBCATEGORY: ["Sous-catégorie", "فئة فرعية"],
    SERVICE: ["Service", "خدمة"],
    RULE: ["Règle", "قاعدة"],
    RELEASE: ["Publication", "نشر"],
  };
  const kindLabel = (value: string) => {
    const hit = kindLabels[value];
    return hit ? (ar ? hit[1] : hit[0]) : value;
  };
  return (
    <AdminModulePage
      locale={locale}
      active="catalog"
      path="catalogue/revues"
      querySuffix={`kind=${kind}&page=${page}${selected.success ? `&reviewId=${selected.data}` : ""}`}
      title={t("Changements à relire", "تغييرات للمراجعة")}
      lead={t("Une personne écrit, une autre approuve ou refuse.", "شخص يكتب وآخر يوافق أو يرفض.")}
    >
      <div className="client-page">
        <nav className="client-tabs" aria-label={t("Type de contenu", "نوع المحتوى")}>
          {(["ALL", ...editorialKinds] as const).map((value) => (
            <Link key={value} href={`/${locale}/administration/catalogue/revues${value === "ALL" ? "" : `?kind=${value}`}`} aria-current={kind === value ? "page" : undefined}>
              {kindLabel(value)}
            </Link>
          ))}
          <Link href={`/${locale}/administration/catalogue/questionnaires/revues`}>{t("Questionnaires", "الاستبيانات")}</Link>
        </nav>
        {selected.success ? (
          <Link className="client-text-link" href={href(page)}>
            {t("Retour à la liste", "العودة إلى القائمة")}
          </Link>
        ) : null}
        {selected.success ? (
          detailResult?.error || !detail.success ? (
            <WorkspaceEmpty Icon={CircleAlert} title={t("Ce changement n’est pas accessible", "هذا التغيير غير متاح")} detail={t("Il a été retiré, ou votre rôle ne permet pas de l’ouvrir.", "تم سحبه أو أن دوركم لا يسمح بفتحه.")}>
              <Link className="admin-primary-cta" href={href(page)}>
                {t("Voir la liste", "عرض القائمة")}
              </Link>
            </WorkspaceEmpty>
          ) : (
            <EditorialReviewDetail key={detail.data.request.id} locale={locale} detail={detail.data} idempotencyKey={randomUUID()} scheduleKey={randomUUID()} />
          )
        ) : queueResult.error || !queue.success ? (
          <AdminAccessIssue locale={locale} kind={classifyAdminAccessIssue(queueResult.error)} retryHref={`/${locale}/administration/catalogue/revues`} requiredRole={t("Réviseur du catalogue", "مراجع الدليل")} />
        ) : (
          <AdminReviewQueue
            locale={locale}
            Icon={FilePenLine}
            total={queue.data.total}
            page={page}
            hasNext={page * 25 < queue.data.total}
            href={(target) => href(target)}
            cards
            copy={{
              figure: t("Changements à relire", "تغييرات للمراجعة"),
              listTitle: t("À relire", "للمراجعة"),
              listLead: t("Le plus ancien d’abord.", "الأقدم أولاً."),
              emptyTitle: t("Rien à relire", "لا شيء للمراجعة"),
              emptyLead: t("Aucun changement n’attend une décision.", "لا يوجد تغيير ينتظر قراراً."),
              links: [
                { href: `/${locale}/administration/catalogue`, label: t("Ouvrir le catalogue", "فتح الدليل") },
                { href: `/${locale}/administration/catalogue/publications`, label: t("Voir les versions en ligne", "عرض الإصدارات المتاحة") },
              ],
              steps: [t("Une personne modifie un service, une question ou une règle.", "يعدل شخص خدمة أو سؤالاً أو قاعدة."), t("Le changement arrive dans cette liste.", "يصل التغيير إلى هذه القائمة."), t("Une autre personne approuve ou refuse. La mise en ligne vient ensuite.", "يوافق شخص آخر أو يرفض، ثم يأتي النشر.")],
            }}
          >
            {[...queue.data.items].sort((a, b) => a.requestedAt.localeCompare(b.requestedAt)).map((item) => {
              const title = ar ? item.titleAr : item.titleFr;
              return (
                <li key={item.id}>
                  <div className="ws-cards__head">
                    <h3>{/^[A-Z0-9_.-]+$/u.test(title) ? t(`${kindLabel(item.targetType)} sans nom`, `${kindLabel(item.targetType)} بدون اسم`) : title}</h3>
                    <span className="client-status-chip" data-tone="violet">
                      {kindLabel(item.targetType)}
                    </span>
                  </div>
                  <dl className="ws-lines">
                    <div>
                      <dt>{t("Demandé le", "تاريخ الطلب")}</dt>
                      <dd>{formatDateTimeCasablanca(item.requestedAt, locale)}</dd>
                    </div>
                  </dl>
                  <Link className="admin-primary-cta justify-self-start" href={href(page, item.id)}>
                    {t("Relire", "مراجعة")}
                    <span className="sr-only"> — {kindLabel(item.targetType)}, {formatDateTimeCasablanca(item.requestedAt, locale)}</span>
                  </Link>
                </li>
              );
            })}
          </AdminReviewQueue>
        )}
      </div>
    </AdminModulePage>
  );
}
