import { casablancaDateFormat } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { notFound,redirect } from "next/navigation";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { CircleAlert,LineChart,ListChecks,Minus,TrendingDown,TrendingUp } from "lucide-react";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { libraryName } from "@/modules/shared/lib/i18n/library-names";
import { resolveClientSpace } from "@/modules/client/data/spaces/context";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { getEvolutionMessages } from "@/modules/client/screens/diagnostics/evolution/messages";
import { ClientAppShell } from "@/modules/client/ui/client-app-shell";
import { summarizeLatestEvolution } from "@/modules/shared/lib/diagnostics-evolution/model";
import { loadDiagnosticsEvolution } from "@/modules/shared/lib/diagnostics-evolution/repository";
import { isLocale } from "@/modules/shared/lib/i18n/locale";

export const dynamic = "force-dynamic";

export default async function DiagnosticsEvolutionPage({ params, searchParams }: { params: Promise<{ locale: string }>; searchParams: Promise<{ organizationId?: string }> }) {
  const [{ locale }, query] = await Promise.all([params, searchParams]);
  if (!isLocale(locale)) notFound();
  const space = await resolveClientSpace({ locale, organizationId: query.organizationId });
  if (space.status === "unauthenticated") redirect(connexionHref(locale, { next: `/${locale}/client/diagnostics/evolution` }));
  const result = await loadDiagnosticsEvolution(space.selectedOrganizationId);
  if (result.status === "error" && result.reason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: `/${locale}/client/diagnostics/evolution` }));
  const messages = getEvolutionMessages(locale);
  const c = spaceCopy(locale);
  const ar = locale === "ar";
  const points = result.status === "success" ? result.value.series.flatMap((series) => series.points) : [];
  const summary = summarizeLatestEvolution(result.status === "success" ? result.value.series : []);
  const latest = [...points].sort((a, b) => b.completedAt.localeCompare(a.completedAt))[0];
  const { improved, declined, stable } = summary;

  const day = casablancaDateFormat(ar ? "ar-MA" : "fr-MA", { dateStyle: "medium" });
  const mark = (value: number) => (value / 100).toLocaleString(ar ? "ar-MA-u-nu-latn" : "fr-MA", { maximumFractionDigits: 2 });
  const delta = (value: number) => `${value > 0 ? "+" : value < 0 ? "−" : ""}${mark(Math.abs(value))}`;
  const trend = { INSUFFICIENT: ["Un seul bilan : rien à comparer", "تشخيص واحد: لا مقارنة بعد"], DECLINING: ["En baisse", "في تراجع"], IMPROVING: ["En progrès", "في تحسن"], STABLE: ["Stable", "مستقر"] } as const;

  return (
    <ClientAppShell
      locale={locale}
      selectedQuery={space.selectedQuery}
      selectedOrganizationId={space.selectedOrganizationId}
      userEmail={space.userEmail}
      organizationName={space.organizationName}
      organizations={space.organizations}
      active="needs"
      title={ar ? "تطور تشخيصاتي" : "Évolution de mes diagnostics"}
      lead={ar ? "نتيجة كل مجال، من تشخيص إلى آخر." : "La note de chaque domaine, d’un bilan à l’autre."}
      kicker={c.kicker}
      actions={<Link href={`/${locale}/client/questionnaires${space.selectedQuery}`} className="client-cta">{ar ? "تشخيص جديد" : "Faire un nouveau bilan"}</Link>}
    >
      <main className="client-page client-stack">
        <p className="provider-breadcrumb"><Link href={`/${locale}/client/diagnostics${space.selectedQuery}`} className="client-text-link">{messages.back}</Link></p>
        {result.status === "error" ? (
          <WorkspaceEmpty Icon={CircleAlert} title={result.reason === "FORBIDDEN" ? messages.forbidden : messages.unavailable}>
            <Link href={`/${locale}/client/diagnostics/evolution${space.selectedQuery}`} className="client-ghost-link">{messages.retry}</Link>
          </WorkspaceEmpty>
        ) : result.value.series.length === 0 ? (
          <WorkspaceEmpty Icon={LineChart} title={messages.empty} detail={ar ? "بعد تشخيصين تظهر المقارنة هنا." : "Après deux bilans, la comparaison s’affiche ici."} />
        ) : (
          <>
            <WorkspaceFigures title={ar ? "ملخص التطورات" : "Synthèse des évolutions"} items={[
              { id: "trend", label: ar ? "الاتجاه العام" : "Tendance générale", value: trend[summary.status as keyof typeof trend][ar ? 1 : 0], tone: summary.status === "DECLINING" ? "coral" : summary.status === "IMPROVING" ? "mint" : "violet", Icon: LineChart },
              { id: "up", label: ar ? "مجالات تتقدم" : "Domaines en progrès", value: <bdi>{improved}</bdi>, tone: "mint", Icon: TrendingUp },
              { id: "same", label: ar ? "مجالات مستقرة" : "Domaines stables", value: <bdi>{stable}</bdi>, tone: "violet", Icon: Minus },
              { id: "down", label: ar ? "مجالات للمراقبة" : "Domaines à surveiller", value: <bdi>{declined}</bdi>, tone: declined ? "coral" : "mint", Icon: TrendingDown },
            ]} />
            {result.value.series.map((series) => {
              const [last, ...before] = series.points;
              if (!last) return null;
              return (
                <section key={series.libraryId} className="client-card" aria-labelledby={`evolution-${series.libraryId}`}>
                  <WorkspaceHeading id={`evolution-${series.libraryId}`} Icon={LineChart} tone={(last.deltaHundredths ?? 0) < 0 ? "coral" : "mint"} title={libraryName(series.libraryCode, locale)} detail={last.deltaHundredths === null ? (ar ? "تشخيص واحد بهذه الطريقة: لا مقارنة بعد." : "Un seul bilan avec cette méthode : pas encore de comparaison.") : ar ? `${delta(last.deltaHundredths)} نقطة منذ التشخيص السابق` : `${delta(last.deltaHundredths)} points depuis le bilan précédent`}>
                    <Link href={`/${locale}/client/diagnostics/${last.id}${space.selectedQuery}`} className="client-ghost-link">{ar ? "فتح آخر تشخيص" : "Ouvrir le dernier bilan"}</Link>
                  </WorkspaceHeading>
                  <ul className="ws-bars">
                    {[last, ...before].map((point) => (
                      <li key={point.id}>
                        <span>
                          <Link href={`/${locale}/client/diagnostics/${point.id}${space.selectedQuery}`} className="client-text-link"><time dateTime={point.completedAt}>{day.format(new Date(point.completedAt))}</time></Link>
                          {" · "}{messages.ratings[point.rating]}{" · "}{ar ? `نقاط للمعالجة: ${point.openAnomalies}` : `${point.openAnomalies} point${point.openAnomalies > 1 ? "s" : ""} à traiter`}{point.criticalAnomalies ? (ar ? ` (حرجة: ${point.criticalAnomalies})` : `, dont ${point.criticalAnomalies} critique${point.criticalAnomalies > 1 ? "s" : ""}`) : ""}
                        </span>
                        <strong><bdi dir="ltr">{mark(point.scoreHundredths)} / 100</bdi></strong>
                        <i aria-hidden style={{ inlineSize: `${Math.max(0, Math.min(100, point.scoreHundredths / 100))}%` }} />
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
            {result.value.truncated ? <p className="client-access-note">{messages.truncated}</p> : null}
            <section className="client-card" aria-labelledby="evolution-next">
              <WorkspaceHeading id="evolution-next" Icon={ListChecks} tone="peach" title={ar ? "الخطوات التالية" : "Et maintenant"} detail={ar ? "ابدؤوا بالنقاط المفتوحة، ثم أعيدوا التشخيص لقياس الأثر." : "Traitez d’abord les points ouverts, puis refaites un bilan pour mesurer l’effet."}>
                <Link href={`/${locale}/client/diagnostics/solutions${space.selectedQuery}`} className="client-ghost-link">{ar ? "عرض الحلول" : "Voir les solutions"}</Link>
                {latest ? <Link href={`/${locale}/client/diagnostics/${latest.id}${space.selectedQuery}`} className="client-ghost-link">{ar ? "نقاط آخر تشخيص" : "Points du dernier bilan"}</Link> : null}
              </WorkspaceHeading>
            </section>
          </>
        )}
      </main>
    </ClientAppShell>
  );
}
