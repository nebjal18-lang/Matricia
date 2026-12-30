import { randomUUID } from "node:crypto";
import { pluralFr } from "@/modules/shared/lib/format/plural";
import { z } from "zod";
import Link from "next/link";
import { AdminAccessIssue } from "@/modules/admin/ui/admin-access-issue";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { CentralQuestionnaireReviewCard } from "./central-questionnaire-review-card";
import { reviewQueueIssueKind } from "./questionnaire-review-fields";

const queueSchema = z.object({
  total: z.number().int().nonnegative(),
  page: z.number().int().positive(),
  pageSize: z.literal(25),
  items: z.array(z.object({
    id: z.string().uuid(),
    libraryId: z.string().uuid(),
    code: z.string(),
    titleFr: z.string(),
    titleAr: z.string(),
    rowVersion: z.number().int().positive(),
    requestedAt: z.string(),
    requestedBy: z.string().uuid(),
  })).max(25),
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
      <section className="client-card client-stack p-4">
        <h2>{ar ? "لا يوجد استبيان ينتظر المراجعة" : "Aucun questionnaire n’attend de revue"}</h2>
        <p>{ar ? "تظهر الطلبات هنا عندما يقدّم صاحب امتياز نسخة جديدة للمراجعة." : "Les demandes apparaissent ici dès qu’un franchisé soumet une nouvelle version à la revue."}</p>
        <Link href={`/${locale}/administration/catalogue`}>{ar ? "العودة إلى المكتبات" : "Retour aux bibliothèques"}</Link>
      </section>
    );
  }

  return (
    <section className="client-stack">
      <p role="status">
        {ar ? `${queue.total} طلب مراجعة في الانتظار` : pluralFr(queue.total, { one: "{n} demande de revue en attente", other: "{n} demandes de revue en attente" })}
      </p>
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
