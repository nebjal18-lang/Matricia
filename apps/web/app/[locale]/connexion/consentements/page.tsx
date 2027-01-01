import { History,ScrollText } from "lucide-react";
import { formatCivilDay,formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { WorkspaceFailure } from "@/modules/shared/ui/workspace-failure";
import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound,redirect } from "next/navigation";
import { z } from "zod";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";
import { ensureCurrentConsentDocuments } from "@/modules/shared/lib/auth/consent/current-documents";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { ConsentUpdateForm } from "./consent-form";
import { ConnectedAppShell } from "@/modules/shared/ui/connected-app-shell";
import { ConsentSnapshotView } from "@/modules/shared/lib/auth/consent/snapshot-view";
const historySchema=z.object({current:z.object({id:z.string().uuid(),source_hash:z.string(),accepted_at:z.string().nullable()}),history:z.array(z.object({id:z.string().uuid(),source_type:z.enum(["ACCOUNT_UPDATE","REGISTRATION"]),accepted_at:z.string(),terms_version:z.string(),privacy_version:z.string(),locale:z.enum(["fr","ar"]),source_hash:z.string(),snapshot:z.unknown()}))});
/** Versions are named by the day they took effect; any other name is shown as it is. */
function version(value: string, locale: "fr" | "ar") {
  return /^\d{4}-\d{2}-\d{2}$/u.test(value) ? formatCivilDay(value, locale) : value;
}

export default async function ConsentUpdatesPage({params,searchParams}:{params:Promise<{locale:string}>;searchParams:Promise<{page?:string}>}){
 const[{locale},query]=await Promise.all([params,searchParams]);if(!isLocale(locale))notFound();const fr=locale==="fr",client=await getSupabaseServerClient(),auth=await client.auth.getUser();if(auth.error||!auth.data.user)redirect(connexionHref(locale,{next:`/${locale}/connexion/consentements`}));
 const page=Math.min(100000,Math.max(1,Number.parseInt(query.page??"1",10)||1));let current:Awaited<ReturnType<typeof ensureCurrentConsentDocuments>>|null=null;let history:z.infer<typeof historySchema>|null=null;
 try{current=await ensureCurrentConsentDocuments(locale);const result=await client.rpc("get_my_legal_consent_v1",{p_locale:locale,p_page:page}),parsed=historySchema.safeParse(result.data);if(!result.error&&parsed.success&&parsed.data.current.id===current.id&&parsed.data.current.source_hash===current.source_hash)history=parsed.data;}catch{current=null;}
  const when = (value: string) => formatDateTimeCasablanca(value, locale);
  return (
    <ConnectedAppShell
      locale={locale}
      currentPath={`/${locale}/connexion/consentements`}
      title={fr ? "Conditions et confidentialité" : "الشروط والخصوصية"}
      lead={fr ? "Lisez les textes en vigueur, acceptez-les et retrouvez ce que vous avez déjà accepté." : "اقرؤوا النصوص السارية ووافقوا عليها واطلعوا على ما سبق أن وافقتم عليه."}
      clientActive="company"
      providerActive="settings"
      franchiseActive="governance"
    >
      <main className="client-page client-stack">
        <p className="provider-breadcrumb">
          <Link className="client-text-link" href={`/${locale}/securite/compte`}>
            {fr ? "Sécurité de mon compte" : "أمان حسابي"}
          </Link>
        </p>
        {!current || !history ? (
          <WorkspaceFailure locale={locale} reason="UNAVAILABLE" returnPath={`/${locale}/connexion/consentements`} />
        ) : (
          <>
            <section className="client-card" aria-labelledby="consent-current">
              <WorkspaceHeading
                id="consent-current"
                Icon={ScrollText}
                title={fr ? "Textes en vigueur" : "النصوص السارية"}
                detail={fr ? `Conditions du ${version(current.terms_version, locale)} · Confidentialité du ${version(current.privacy_version, locale)}` : `شروط ${version(current.terms_version, locale)} · خصوصية ${version(current.privacy_version, locale)}`}
              >
                <span className="client-status-chip" data-tone={history.current.accepted_at ? "mint" : "coral"}>
                  {history.current.accepted_at ? (fr ? "Acceptés" : "تمت الموافقة") : fr ? "À accepter" : "بانتظار موافقتكم"}
                </span>
              </WorkspaceHeading>
              {current.snapshot.publication.missing.length ? (
                <p role="status" className="client-access-note">
                  {fr ? "Certaines informations sur l’éditeur du site restent à compléter par Matricia." : "بعض المعلومات عن ناشر الموقع لا تزال قيد الاستكمال من طرف ماتريسيا."}
                </p>
              ) : null}
              <ConsentSnapshotView snapshot={current.snapshot} locale={locale} />
              {history.current.accepted_at ? (
                <p role="status" className="client-access-note">
                  {fr ? "Vous avez déjà accepté cette version." : "سبق أن وافقتم على هذه النسخة."}
                </p>
              ) : (
                <ConsentUpdateForm locale={locale} documentSetId={current.id} sourceHash={current.source_hash} idempotencyKey={randomUUID()} />
              )}
              <details className="ws-more">
                <summary>{fr ? "Vérifier que le texte n’a pas été modifié" : "التحقق من عدم تعديل النص"}</summary>
                <p className="client-access-note">{fr ? "Ce code change si une seule lettre du texte change." : "يتغير هذا الرمز إذا تغير حرف واحد من النص."}</p>
                <p className="break-all" dir="ltr">
                  <code>{current.source_hash}</code>
                </p>
              </details>
            </section>
            <section className="client-card" aria-labelledby="consent-history">
              <WorkspaceHeading
                id="consent-history"
                Icon={History}
                tone="mint"
                title={fr ? "Ce que vous avez accepté" : "ما وافقتم عليه"}
                {...(history.history.length ? {} : { detail: fr ? "Votre accord donné à l’inscription est conservé à part. Vos prochaines acceptations apparaîtront ici." : "موافقتكم عند التسجيل محفوظة على حدة. ستظهر موافقاتكم المقبلة هنا." })}
              />
              {history.history.length ? (
                <div className="ws-cards" data-wide="true">
                  {history.history.slice(0, 20).map((item) => (
                    <article key={`${item.source_type}:${item.id}`}>
                      <h3>{item.source_type === "REGISTRATION" ? (fr ? "À l’inscription" : "عند التسجيل") : fr ? "Mise à jour des textes" : "تحديث النصوص"}</h3>
                      <p>
                        <time dateTime={item.accepted_at}>{when(item.accepted_at)}</time> · {item.locale === "fr" ? (fr ? "texte français" : "النص الفرنسي") : fr ? "texte arabe" : "النص العربي"}
                      </p>
                      <details className="ws-more">
                        <summary>{fr ? "Relire le texte accepté" : "إعادة قراءة النص"}</summary>
                        <ConsentSnapshotView snapshot={item.snapshot} locale={locale} />
                        <p className="break-all" dir="ltr">
                          <code>{item.source_hash}</code>
                        </p>
                      </details>
                    </article>
                  ))}
                </div>
              ) : null}
              {page > 1 || history.history.length > 20 ? (
                <nav className="workspace-pager" aria-label={fr ? "Pages de l’historique" : "صفحات السجل"}>
                  {page > 1 ? (
                    <Link className="client-ghost-link" href={`?page=${page - 1}`}>
                      {fr ? "Précédent" : "السابق"}
                    </Link>
                  ) : null}
                  {history.history.length > 20 ? (
                    <Link className="client-ghost-link" href={`?page=${page + 1}`}>
                      {fr ? "Suivant" : "التالي"}
                    </Link>
                  ) : null}
                </nav>
              ) : null}
            </section>
          </>
        )}
      </main>
    </ConnectedAppShell>
  );
}
