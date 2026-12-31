import { ClipboardCheck } from "lucide-react";
import { WorkspaceEmpty,WorkspaceFigures } from "@/modules/shared/ui/workspace-figures";
import { randomUUID } from "node:crypto";
import { z } from "zod";
import Link from "@/modules/shared/ui/intent-link";
import { AdminAccessIssue } from "@/modules/admin/ui/admin-access-issue";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { CentralQuestionnaireReviewCard } from "./central-questionnaire-review-card";
import { reviewQueueIssueKind } from "./questionnaire-review-fields";

const queueSchema = z.object({
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.literal(25),
  items: z
    .array(
      z.object({
        id: z.string().uuid(),
        libraryId: z.string().uuid(),
        code: z.string(),
        titleFr: z.string(),
        titleAr: z.string(),
        rowVersion: z.number().int().positive(),
        requestedAt: z.string(),
        requestedBy: z.string().uuid(),
      }),
    )
    .max(25),
});

export async function CentralQuestionnaireReviews({ locale, page }: { locale: Locale; page?: string }) {
  const ar = locale === "ar";
  const base = `/${locale}/administration/catalogue/questionnaires/revues`;
  const value = Number(page ?? "1");
  const requested = Number.isSafeInteger(value) && value > 0 ? value : 1;
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) return <p role="alert">{ar ? "تسجيل الدخول مطلوب." : "Connexion requise."}</p>;
  const result = await client.rpc("catalog_questionnaire_review_queue", { p_page: requested });
  const parsed = queueSchema.safeParse(result.data);
  if (result.error || !parsed.success) {
    return (
      <AdminAccessIssue
        locale={locale}
        kind={result.error ? reviewQueueIssueKind(result.error) : "UNAVAILABLE"}
        retryHref={requested > 1 ? `${base}?page=${requested}` : base}
        requiredRole={ar ? "مدير الدليل" : "Gestionnaire du catalogue"}
      />
    );
  }
  const queue = parsed.data;
  const pages = Math.max(1, Math.ceil(queue.total / queue.pageSize));

  if (queue.total === 0) {
    return (
      <WorkspaceEmpty
        Icon={ClipboardCheck}
        title={ar ? "لا يوجد استبيان ينتظر المراجعة" : "Aucun questionnaire à relire"}
        detail={ar ? "تظهر الطلبات هنا عندما يقدّم صاحب امتياز نسخة جديدة للمراجعة." : "Ils arrivent ici quand un franchisé envoie une nouvelle version."}
      >
        <Link className="admin-primary-cta" href={`/${locale}/administration/catalogue`}>
          {ar ? "فتح الدليل" : "Ouvrir le catalogue"}
        </Link>
        <Link className="admin-soft-cta" href={`/${locale}/administration/catalogue/revues`}>
          {ar ? "تغييرات أخرى للمراجعة" : "Autres changements à relire"}
        </Link>
      </WorkspaceEmpty>
    );
  }

  return (
    <section className="client-stack">
      <WorkspaceFigures title={ar ? "للمراجعة" : "À relire"} items={[{ id: "total", label: ar ? "استبيانات للمراجعة" : "Questionnaires à relire", value: queue.total, tone: "violet", Icon: ClipboardCheck }]} />
      {queue.items.map((item) => (
        <CentralQuestionnaireReviewCard key={item.id} item={item} locale={locale} requestKey={randomUUID()} actorId={auth.user.id} />
      ))}
      {queue.items.length === 0 ? (
        <p>
          {ar ? "هذه الصفحة فارغة. " : "Cette page est vide. "}
          <Link href={base}>{ar ? "العودة إلى الصفحة الأولى" : "Revenir à la première page"}</Link>
        </p>
      ) : null}
      {pages > 1 ? (
        <nav className="workspace-pager" aria-label={ar ? "صفحات المراجعة" : "Pages de revue"}>
          {queue.page > 1 ? <Link href={`${base}?page=${queue.page - 1}`}>{ar ? "السابق" : "Précédent"}</Link> : null}
          <span>{ar ? `الصفحة ${queue.page} من ${pages}` : `Page ${queue.page} sur ${pages}`}</span>
          {queue.page < pages ? <Link href={`${base}?page=${queue.page + 1}`}>{ar ? "التالي" : "Suivant"}</Link> : null}
        </nav>
      ) : null}
    </section>
  );
}
