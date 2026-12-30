import { AdminAccessIssue } from "@/modules/admin/ui/admin-access-issue";
import { classifyAdminAccessIssue } from "@/modules/admin/data/spaces/access-issue";
import {randomUUID} from "node:crypto";
import Link from "next/link";
import {notFound} from "next/navigation";
import {z} from "zod";
import {isLocale} from "@/modules/shared/lib/i18n/locale";
import {getSupabaseServerClient} from "@/modules/shared/lib/supabase/server";
import {AdminModulePage} from "@/modules/admin/ui/admin-module-page";
import {AdminStep1Gate} from "@/modules/admin/ui/admin-step1-gate";
import {editorialDetailSchema, editorialKinds, editorialQueueSchema} from "@/modules/admin/screens/catalogue-reviews/model";
import {EditorialReviewDetail} from "@/modules/admin/screens/catalogue-reviews/detail";
export default async function EditorialReviewsPage({params, searchParams}: {params: Promise<{locale: string}>; searchParams: Promise<{page?: string; kind?: string; reviewId?: string}>}) {
  const [{locale}, query] = await Promise.all([params, searchParams]); if (!isLocale(locale)) notFound();
  const ar = locale === "ar", client = await getSupabaseServerClient(), t = (fr: string, arabic: string) => ar ? arabic : fr;
  const pageNumber = Number(query.page ?? "1"), page = Number.isSafeInteger(pageNumber) && pageNumber > 0 ? pageNumber : 1;
  const kind = z.enum(["ALL", ...editorialKinds]).catch("ALL").parse(query.kind);
  const selected = z.string().uuid().safeParse(query.reviewId);
  const [queueResult, detailResult] = await Promise.all([client.rpc("catalog_editorial_review_queue", {p_page: page, p_kind: kind}), selected.success ? client.rpc("catalog_editorial_review_detail", {p_change_request_id: selected.data}) : Promise.resolve(null)]);
  const queue = editorialQueueSchema.safeParse(queueResult.data), detail = editorialDetailSchema.safeParse(detailResult?.data);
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
  return <AdminModulePage locale={locale} active="catalog" path="catalogue/revues" querySuffix={`kind=${kind}&page=${page}${selected.success ? `&reviewId=${selected.data}` : ""}`} title={t("Revue éditoriale centrale du catalogue", "المراجعة التحريرية المركزية للفهرس")} lead={t("Examiner le contenu et les dépendances, approuver ou refuser, puis programmer séparément une publication approuvée.", "مراجعة المحتوى والاعتماديات والاعتماد أو الرفض ثم برمجة نشر النسخة المعتمدة بشكل منفصل.")}>
    <AdminStep1Gate locale={locale} current="revues" />
    <div className="client-stack client-card"><Link className="client-text-link" href={`/${locale}/administration/catalogue/questionnaires/revues`}>{t("Revue des questionnaires et de leurs questions", "مراجعة الاستبيانات وأسئلتها")}</Link><form method="get" className="client-inline-actions"><label>{t("Nature de contenu", "نوع المحتوى")}<select name="kind" defaultValue={kind}>{["ALL", ...editorialKinds].map((value) => <option key={value} value={value}>{kindLabel(value)}</option>)}</select></label><button className="client-soft-link">{t("Filtrer", "تصفية")}</button></form>
    {queueResult.error || !queue.success ? <AdminAccessIssue locale={locale} kind={classifyAdminAccessIssue(queueResult.error)} retryHref={`/${locale}/administration/catalogue/revues`} requiredRole={t("Réviseur du catalogue", "مراجع الدليل")} /> : <><p>{queue.data.total} {t("demandes en revue", "طلبات قيد المراجعة")}</p><ul className="client-feed">{queue.data.items.map((item) => <li key={item.id}><Link href={href(page, item.id)}><span><strong>{ar ? item.titleAr : item.titleFr}</strong><small>{kindLabel(item.targetType)} · <span dir="ltr">{item.code}</span></small></span></Link></li>)}</ul><nav className="workspace-pager">{page > 1 ? <Link className="client-soft-link" href={href(page - 1)}>{t("Précédent", "السابق")}</Link> : null}<p>{t("Page", "صفحة")} <bdi>{page}</bdi></p>{page * 25 < queue.data.total ? <Link className="client-soft-link" href={href(page + 1)}>{t("Suivant", "التالي")}</Link> : null}</nav></>}
    {selected.success ? detailResult?.error || !detail.success ? <p role="alert">{t("Détail indisponible ou hors périmètre.", "التفاصيل غير متاحة أو خارج النطاق.")}</p> : <EditorialReviewDetail key={detail.data.request.id} locale={locale} detail={detail.data} idempotencyKey={randomUUID()} scheduleKey={randomUUID()}/> : null}</div>
  </AdminModulePage>;
}
