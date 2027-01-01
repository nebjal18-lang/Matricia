import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { ListChecks,Target } from "lucide-react";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";

export default async function PriorityToNeedPage({
  params,
  searchParams,
}: {
  params: Promise<{ locale: string }>;
  searchParams: Promise<{ organizationId?: string; priority?: string; runId?: string }>;
}) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/diagnostics/besoin` }));
  const c = spaceCopy(locale);
  const needHref = `/${locale}/besoin?source=diagnostic&priority=${encodeURIComponent(query.priority ?? "")}${space.selectedOrganizationId ? `&organizationId=${space.selectedOrganizationId}` : ""}`;
  const backHref = query.runId ? `/${locale}/client/diagnostics/${query.runId}${space.selectedQuery}` : `/${locale}/client/diagnostics${space.selectedQuery}`;
  const priority = query.priority?.trim().slice(0, 240) ?? "";
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);

  return (
    <ClientAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="needs"
      kicker={c.kicker}
      title={t("Transformer une priorité en besoin", "تحويل أولوية إلى احتياج")}
      lead={t("Partez d’un point de votre bilan pour trouver le bon prestataire.", "انطلقوا من نقطة في تشخيصكم لإيجاد المقدم المناسب.")}
    >
      <main className="client-page client-stack">
        <Link href={backHref} className="client-text-link">
          {t("Revenir au bilan", "العودة إلى التشخيص")}
        </Link>
        {priority ? (
          <section className="client-card client-stack" aria-labelledby="priority-title">
            <WorkspaceHeading
              id="priority-title"
              Icon={Target}
              tone="coral"
              title={priority}
              detail={t("Le point de votre bilan à traiter.", "النقطة التي ستعالجونها من تشخيصكم.")}
            >
              <Link href={needHref} className="admin-primary-cta">
                {t("Décrire ce besoin", "وصف هذا الاحتياج")}
              </Link>
            </WorkspaceHeading>
          </section>
        ) : (
          <WorkspaceEmpty
            Icon={Target}
            title={t("Choisissez d’abord une priorité", "اختاروا أولاً أولوية")}
            detail={t(
              "Ouvrez votre bilan et choisissez le point à traiter. Vous pouvez aussi décrire votre besoin directement.",
              "افتحوا تشخيصكم واختاروا النقطة المطلوبة، أو صفوا حاجتكم مباشرة.",
            )}
          >
            <Link href={backHref} className="admin-primary-cta">
              {t("Voir mes priorités", "عرض أولوياتي")}
            </Link>
            <Link href={needHref} className="admin-soft-cta">
              {t("Décrire mon besoin", "وصف احتياجي")}
            </Link>
          </WorkspaceEmpty>
        )}
        <section className="client-card client-stack" aria-labelledby="priority-next">
          <WorkspaceHeading id="priority-next" Icon={ListChecks} title={t("Ce qui se passe ensuite", "ما يحدث بعد ذلك")} />
          <ol className="ws-steps">
            <li>{t("Vous décrivez ce que vous voulez obtenir.", "تصفون ما تريدون الحصول عليه.")}</li>
            <li>{t("Vous relisez la demande avant de l’envoyer.", "تراجعون الطلب قبل إرساله.")}</li>
            <li>{t("Des prestataires vous répondent avec un devis.", "يجيبكم المقدمون بعرض سعر.")}</li>
            <li>{t("Vous choisissez. Aucun prestataire n’est contacté sans votre accord.", "أنتم من يختار. لا يُتصل بأي مقدم دون موافقتكم.")}</li>
          </ol>
        </section>
      </main>
    </ClientAppShell>
  );
}
