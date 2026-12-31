import { randomUUID } from "node:crypto";
import { notFound,redirect } from "next/navigation";
import { z } from "zod";

import { getClientIdentityMessages } from "@/modules/admin/screens/client-identity/messages";
import { clientIdentityContextSchema } from "@/modules/admin/screens/client-identity/model";
import { ClientIdentityPanel } from "@/modules/admin/screens/client-identity/panel";
import { AdminModulePage } from "@/modules/admin/ui/admin-module-page";
import { AdminStep5Gate } from "@/modules/admin/ui/admin-step5-gate";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isDemoOnlyRecordId } from "@/modules/admin/data/spaces/demo-records";
import { DemoRecordNotice } from "@/modules/admin/screens/spaces/demo-record-notice";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

export default async function ClientIdentityPage({
  params,
}: {
  params: Promise<{ locale: string; caseId: string }>;
}) {
  const { locale, caseId } = await params;
  if (!isLocale(locale) || !z.string().uuid().safeParse(caseId).success) notFound();
  // Example compliance files have no record in the database.
  if (isDemoOnlyRecordId(caseId)) return <DemoRecordNotice locale={locale} active="actors" path={`conformite-clients/${caseId}/identite`} backPath="conformite-clients" />;

  const messages = getClientIdentityMessages(locale);
  const client = await getSupabaseServerClient();
  const { data: auth } = await client.auth.getUser();
  if (!auth.user) {
    redirect(
      connexionHref(locale, {
        next: `/${locale}/administration/conformite-clients/${caseId}/identite`,
      }),
    );
  }

  const result = await client.rpc("get_client_identity_review_context_v1", {
    p_compliance_case_id: caseId,
  });
  const parsed = clientIdentityContextSchema.safeParse(result.data);

  return (
    <AdminModulePage
      locale={locale}
      active="actors"
      actorCurrent="compliance"
      path={`conformite-clients/${caseId}/identite`}
      title={messages.title}
      lead={messages.lead}
    >
      <AdminStep5Gate locale={locale} current="conformite" />
      {result.error || !parsed.success ? (
        <p role="alert" className="admin-notice" data-tone="danger">
          {locale === "ar"
            ? "لا يمكن الوصول إلى هذا الملف. يلزم دور الامتثال والتحقق بخطوتين."
            : "Ce dossier n’est pas accessible. Il faut le rôle Conformité et la double authentification."}
        </p>
      ) : (
        <ClientIdentityPanel
          data={parsed.data}
          locale={locale}
          requestKey={randomUUID()} documentKeys={Object.fromEntries(parsed.data.identity_snapshot.documents.map((document) => [document.id, randomUUID()]))}
          messages={messages}
        />
      )}
    </AdminModulePage>
  );
}
