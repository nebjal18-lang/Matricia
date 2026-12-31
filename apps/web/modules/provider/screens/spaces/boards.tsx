import Link from "@/modules/shared/ui/intent-link";
import { ArrowRight,Briefcase,CheckCircle2,CircleHelp,FileText,Inbox,PencilLine,RotateCcw,Send } from "lucide-react";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { ReactNode } from "react";
import { providerCopy } from "@/modules/provider/data/spaces/copy";
import { providerSearchQuery,type ProviderListRow } from "@/modules/provider/data/spaces/list-rows";
import { canApplyProviderSpaceDemo,demoProviderSpaces } from "@/modules/provider/data/spaces/demo";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

function SearchForm({ locale, path, query, label, value }: { locale: Locale; path: string; query: string; label: string; value?: string }) {
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  const organizationId = params.get("organizationId");
  const tab = params.get("tab");
  const domain = params.get("domain");
  return (
    <form className="ws-search" action={`/${locale}/sous-traitant/${path}`} method="get" role="search">
      {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
      {tab ? <input type="hidden" name="tab" value={tab} /> : null}
      {domain ? <input type="hidden" name="domain" value={domain} /> : null}
      <label className="sr-only" htmlFor={`provider-search-${path}`}>
        {label}
      </label>
      <input id={`provider-search-${path}`} type="search" name="q" defaultValue={value ?? params.get("q") ?? ""} placeholder={label} />
      <button type="submit" className="client-ghost-link">
        {locale === "ar" ? "بحث" : "Rechercher"}
      </button>
    </form>
  );
}

function TabLink({ href, current, children }: { href: string; current: boolean; children: ReactNode }) {
  return (
    <a href={href} aria-current={current ? "page" : undefined}>
      {children}
    </a>
  );
}

function Cta({ href, children, soft = false }: { href: string; children: ReactNode; soft?: boolean }) {
  return (
    <HashAwareLink href={href} className={soft ? "client-soft-link" : "client-ghost-link"}>
      {children}
      <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
    </HashAwareLink>
  );
}

/** A list with nothing in it and no filter applied: one sentence and one way forward, no table. */
function unfilteredEmpty(list: readonly unknown[], current: string, query: string): boolean {
  return list.length === 0 && current === "all" && !new URLSearchParams(query.replace(/^\?/u, "")).get("q");
}

function ProviderEmptyPage({ text, href, label }: { text: string; href: string; label: string }) {
  return (
    <main className="client-page">
      <section className="client-card provider-empty">
        <p role="status">{text}</p>
        <Link href={href} className="client-ghost-link">
          {label}
        </Link>
      </section>
    </main>
  );
}

export function ConsultationsBoard({
  locale,
  query,
  rows,
  empty,
  tab,
  totals,
}: {
  locale: Locale;
  query: string;
  rows?: readonly ProviderListRow[];
  empty?: string;
  tab?: string | undefined;
  totals?: Record<string, number> | null;
}) {
  const c = providerCopy(locale);
  const ar = locale === "ar";
  const demo = demoProviderSpaces(locale, query);
  const list = rows ?? (canApplyProviderSpaceDemo() ? demo.consultRows : []);
  const current = tab || "all";
  if (unfilteredEmpty(list, current, query))
    return (
      <ProviderEmptyPage
        text={
          empty ??
          (locale === "ar"
            ? "لا يوجد طلب حاليا. تصلكم الطلبات حسب خدماتكم وجهاتكم وتوفركم."
            : "Aucune demande pour le moment. Les demandes arrivent selon vos services, vos régions et votre disponibilité.")
        }
        href={`/${locale}/sous-traitant/services${query}`}
        label={locale === "ar" ? "التحقق من خدماتي" : "Vérifier mes services"}
      />
    );
  return (
    <main className="client-page">
      {totals ? (
        <WorkspaceFigures
          title={ar ? "طلباتكم" : "Vos demandes"}
          items={[
            {
              id: "answer",
              label: c.toAnswer,
              value: <bdi>{totals["answer"] ?? 0}</bdi>,
              note: ar ? "تنتظر ردكم" : "Attendent votre réponse",
              tone: (totals["answer"] ?? 0) > 0 ? "coral" : "mint",
              Icon: Inbox,
              href: `/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "answer", q: undefined })}`,
            },
            {
              id: "preparing",
              label: c.preparing,
              value: <bdi>{totals["preparing"] ?? 0}</bdi>,
              note: ar ? "عرض قيد الإعداد" : "Devis commencé",
              tone: "peach",
              Icon: PencilLine,
              href: `/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "preparing", q: undefined })}`,
            },
            {
              id: "done",
              label: c.done,
              value: <bdi>{totals["done"] ?? 0}</bdi>,
              note: ar ? "تم الرد عليها" : "Réponse donnée",
              tone: "mint",
              Icon: CheckCircle2,
              href: `/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "done", q: undefined })}`,
            },
          ]}
        />
      ) : null}
      <section className="provider-list-board">
        <article className="client-card">
          <WorkspaceHeading
            id="provider-consultations"
            Icon={Inbox}
            title={ar ? "طلبات العملاء" : "Demandes de clients"}
            detail={ar ? "افتحوا الطلب لقراءة الحاجة ثم إعداد عرضكم." : "Ouvrez une demande pour lire le besoin, puis préparez votre devis."}
          />
          <nav className="client-tabs" aria-label={c.consultTitle}>
            <TabLink href={`/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: undefined })}`} current={current === "all"}>
              {c.all}
            </TabLink>
            <TabLink href={`/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "answer" })}`} current={current === "answer"}>
              {c.toAnswer}
            </TabLink>
            <TabLink href={`/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "preparing" })}`} current={current === "preparing"}>
              {c.preparing}
            </TabLink>
            <TabLink href={`/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "done" })}`} current={current === "done"}>
              {c.done}
            </TabLink>
          </nav>
          <SearchForm locale={locale} path="consultations" query={query} label={c.searchConsult} />
          <div className="client-table-wrap" id="consultations" role="region" aria-label={c.consultTitle} tabIndex={0}>
            <table className="client-space-table provider-stack-table">
              <thead>
                <tr>
                  <th scope="col">{c.consultation}</th>
                  <th scope="col">{locale === "ar" ? "الجهة" : "Région"}</th>
                  <th scope="col">{c.deadline}</th>
                  <th scope="col">{c.status}</th>
                  <th scope="col">
                    <span className="sr-only">{c.action}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      <p role="status">
                        {empty ??
                          (locale === "ar" ? "لا يوجد طلب حاليا. تصلكم الطلبات حسب خدماتكم ومناطقكم." : "Aucune demande pour le moment. Les demandes arrivent selon vos services et vos zones.")}
                      </p>
                      {empty ? null : (
                        <Link href={`/${locale}/sous-traitant/services${query}`} className="client-text-link">
                          {locale === "ar" ? "التحقق من خدماتي" : "Vérifier mes services"} →
                        </Link>
                      )}
                    </td>
                  </tr>
                ) : (
                  list.map((row) => (
                    <tr key={row.id}>
                      <th scope="row">{row.title}</th>
                      <td data-label={locale === "ar" ? "الجهة" : "Région"}>{row.scope}</td>
                      <td data-label={c.deadline}>{row.deadline}</td>
                      <td data-label={c.status}>
                        <span className="client-status-chip" data-tone={row.tone}>
                          {row.status}
                        </span>
                      </td>
                      <td>
                        <Cta href={row.href}>{c.openFolder}</Cta>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>
      <WorkspaceDisclosure Icon={CircleHelp} tone="peach" title={locale === "ar" ? "كيف أرد على طلب؟" : "Comment répondre à une demande ?"} detail={c.linkedQLead}>
        <ol className="ws-steps">
          {[[c.stepNeed, c.stepNeedLead], [c.stepScope, c.stepScopeLead], [c.stepQuote, c.stepQuoteLead]].map(([step, lead]) => (
            <li key={step}>
              <span>
                <strong>{step}</strong>
                <small>{lead}</small>
              </span>
            </li>
          ))}
        </ol>
        <p className="client-access-note">{c.consultPrivacy}</p>
      </WorkspaceDisclosure>
    </main>
  );
}

export function QuotesBoard({
  locale,
  query,
  rows,
  empty,
  tab,
  totals,
}: {
  locale: Locale;
  query: string;
  rows?: readonly ProviderListRow[];
  empty?: string;
  tab?: string | undefined;
  totals?: Record<string, number> | null;
}) {
  const c = providerCopy(locale);
  const ar = locale === "ar";
  const demo = demoProviderSpaces(locale, query);
  const list = rows ?? (canApplyProviderSpaceDemo() ? demo.quotes : []);
  const current = tab || "all";
  if (unfilteredEmpty(list, current, query))
    return (
      <ProviderEmptyPage
        text={empty ?? (locale === "ar" ? "لا عرض بعد. أجيبوا عن طلب لإعداد أول عرض." : "Pas encore de devis. Répondez à une demande pour préparer votre premier devis.")}
        href={`/${locale}/sous-traitant/consultations${query}`}
        label={locale === "ar" ? "عرض الطلبات" : "Voir les demandes"}
      />
    );
  return (
    <main className="client-page">
      {totals ? (
        <WorkspaceFigures
          title={ar ? "عروضكم" : "Vos devis"}
          items={[
            {
              id: "drafts",
              label: c.drafts,
              value: <bdi>{totals["drafts"] ?? 0}</bdi>,
              note: ar ? "للإنهاء" : "À terminer",
              tone: "peach",
              Icon: PencilLine,
              href: `/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "drafts", q: undefined })}`,
            },
            {
              id: "submitted",
              label: c.submitted,
              value: <bdi>{totals["submitted"] ?? 0}</bdi>,
              note: ar ? "لدى العميل" : "Chez le client",
              tone: "violet",
              Icon: Send,
              href: `/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "submitted", q: undefined })}`,
            },
            {
              id: "revise",
              label: c.toRevise,
              value: <bdi>{totals["revise"] ?? 0}</bdi>,
              note: ar ? "طُلب تعديلها" : "Changement demandé",
              tone: (totals["revise"] ?? 0) > 0 ? "coral" : "mint",
              Icon: RotateCcw,
              href: `/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "revise", q: undefined })}`,
            },
            {
              id: "finished",
              label: c.finished,
              value: <bdi>{totals["finished"] ?? 0}</bdi>,
              note: ar ? "صدر القرار" : "Décision connue",
              tone: "mint",
              Icon: CheckCircle2,
              href: `/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "finished", q: undefined })}`,
            },
          ]}
        />
      ) : null}
      <section className="provider-list-board">
        <article className="client-card">
          <WorkspaceHeading id="provider-quotes" Icon={FileText} title={c.proposals} detail={ar ? "من المسودة إلى قرار العميل." : "Du brouillon à la décision du client."} />
          <nav className="client-tabs" aria-label={c.proposals}>
            <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: undefined })}`} current={current === "all"}>
              {c.all}
            </TabLink>
            <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "drafts" })}`} current={current === "drafts"}>
              {c.drafts}
            </TabLink>
            <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "submit" })}`} current={current === "submit"}>
              {c.toSubmit}
            </TabLink>
            <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "submitted" })}`} current={current === "submitted"}>
              {c.submitted}
            </TabLink>
            <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "revise" })}`} current={current === "revise"}>
              {c.toRevise}
            </TabLink>
            <TabLink href={`/${locale}/sous-traitant/devis${providerSearchQuery(query, { tab: "finished" })}`} current={current === "finished"}>
              {c.finished}
            </TabLink>
          </nav>
          <SearchForm locale={locale} path="devis" query={query} label={c.searchQuote} />
          <div className="client-table-wrap" id="devis" role="region" aria-label={c.proposals} tabIndex={0}>
            <table className="client-space-table provider-stack-table">
              <thead>
                <tr>
                  <th scope="col">{c.consultation}</th>
                  <th scope="col">{locale === "ar" ? "الجهة" : "Région"}</th>
                  <th scope="col">{c.status}</th>
                  <th scope="col">{c.nextAction}</th>
                  <th scope="col">
                    <span className="sr-only">{c.action}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.length === 0 ? (
                  <tr>
                    <td colSpan={5}>
                      <p role="status">
                        {empty ?? (locale === "ar" ? "لا يوجد عرض بعد. ردوا على طلب لإعداد أول عرض." : "Pas encore de devis. Répondez à une demande pour préparer votre premier devis.")}
                      </p>
                      {empty ? null : (
                        <Link href={`/${locale}/sous-traitant/consultations${query}`} className="client-text-link">
                          {locale === "ar" ? "عرض الطلبات" : "Voir les demandes"} →
                        </Link>
                      )}
                    </td>
                  </tr>
                ) : (
                  list.map((row) => (
                    <tr key={row.id}>
                      <th scope="row">{row.title}</th>
                      <td data-label={locale === "ar" ? "الجهة" : "Région"}>{row.scope}</td>
                      <td data-label={c.status}>
                        <span className="client-status-chip" data-tone={row.tone}>
                          {row.status}
                        </span>
                      </td>
                      <td data-label={c.nextAction}>{row.next}</td>
                      <td>
                        <Cta href={row.href}>{(row as { action?: string }).action ?? c.open}</Cta>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </article>
      </section>
      <WorkspaceDisclosure Icon={CircleHelp} tone="peach" title={locale === "ar" ? "كيف أعد عرضا؟" : "Comment préparer un devis ?"} detail={locale === "ar" ? "الخطوات، ثم ما يجب مراجعته قبل الإرسال." : "Les étapes, puis ce qu’il faut relire avant l’envoi."}>
        <ol className="ws-steps">
          {[[c.s1, c.s1lead], [c.s2, c.s2lead], [c.s3, c.s3lead], [c.s4, c.s4lead], [c.s5, c.s5lead]].map(([step, lead]) => (
            <li key={step}>
              <span>
                <strong>{step}</strong>
                <small>{lead}</small>
              </span>
            </li>
          ))}
        </ol>
        <h3>{c.beforeSubmit}</h3>
        <ul className="ws-checks">
          {[c.chk1, c.chk2, c.chk3].map((item) => (
            <li key={item}><CheckCircle2 className="size-4" aria-hidden />{item}</li>
          ))}
        </ul>
        <p>{c.taxNote}</p>
        <p className="client-access-note">{c.draftNote}</p>
      </WorkspaceDisclosure>
    </main>
  );
}

export function ProviderMissionsBoard({
  locale,
  query,
  rows,
  totals,
}: {
  locale: Locale;
  query: string;
  rows?: readonly ProviderListRow[];
  totals?: { active: number; deliverables: number; done: number } | null;
}) {
  const c = providerCopy(locale);
  const demo = demoProviderSpaces(locale, query);
  const list = rows ?? (canApplyProviderSpaceDemo() ? demo.missions : []);
  const ar = locale === "ar";
  const searching = new URLSearchParams(query).has("q");
  if (list.length === 0 && !searching) {
    return (
      <main className="client-page">
        <article className="client-card provider-empty" aria-labelledby="provider-missions-empty">
          <h2 id="provider-missions-empty">{ar ? "لا توجد مهمة جارية بعد" : "Pas encore de mission"}</h2>
          <p>
            {ar
              ? "تبدأ المهمة عندما يقبل عميل عرضكم ويوقع العقد. ردوا على طلب للحصول على أول مهمة."
              : "Une mission commence quand un client accepte votre devis et signe le contrat. Répondez à une demande pour obtenir votre première mission."}
          </p>
          <Link href={`/${locale}/sous-traitant/consultations${providerSearchQuery(query, { tab: "answer" })}`} className="client-cta">
            {ar ? "عرض الطلبات" : "Voir les demandes"} →
          </Link>
        </article>
      </main>
    );
  }
  return (
    <main className="client-page">
      {totals ? (
        <WorkspaceFigures
          title={ar ? "مهامكم" : "Vos missions"}
          items={[
            { id: "active", label: ar ? "جارية" : "En cours", value: <bdi>{totals.active}</bdi>, tone: "violet", Icon: Briefcase },
            { id: "deliverables", label: ar ? "منجزات للتسليم" : "Livrables à remettre", value: <bdi>{totals.deliverables}</bdi>, tone: totals.deliverables > 0 ? "coral" : "mint", Icon: Send },
            { id: "done", label: ar ? "منتهية" : "Terminées", value: <bdi>{totals.done}</bdi>, tone: "mint", Icon: CheckCircle2 },
          ]}
        />
      ) : null}
      <article className="client-card">
        <WorkspaceHeading id="provider-missions" Icon={Briefcase} title={c.currentMissions} detail={ar ? "المرحلة القادمة وما بقي للتسليم." : "La prochaine étape et ce qu’il reste à remettre."} />
        {list.length > 5 || searching ? <SearchForm locale={locale} path="missions" query={query} label={ar ? "البحث عن مهمة" : "Rechercher une mission"} /> : null}
        {list.length === 0 ? (
          <p role="status">{ar ? "لا توجد مهمة مطابقة لهذا البحث." : "Aucune mission ne correspond à cette recherche."}</p>
        ) : (
          <div id="missions" className="client-table-wrap" role="region" aria-label={ar ? "المهام" : "Missions"} tabIndex={0}>
            <table className="client-space-table provider-stack-table">
              <thead>
                <tr>
                  <th scope="col">{ar ? "المهمة" : "Mission"}</th>
                  <th scope="col">{ar ? "المرحلة القادمة" : "Prochain jalon"}</th>
                  <th scope="col">{ar ? "منجزات للتسليم" : "Livrables à remettre"}</th>
                  <th scope="col">{c.stage}</th>
                  <th scope="col">
                    <span className="sr-only">{c.action}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {list.map((row) => (
                  <tr key={row.id}>
                    <th scope="row">{row.title}</th>
                    <td data-label={ar ? "المرحلة القادمة" : "Prochain jalon"}>{row.next}</td>
                    <td data-label={ar ? "منجزات للتسليم" : "Livrables à remettre"}>{"pendingDeliverables" in row && row.pendingDeliverables !== undefined ? row.pendingDeliverables : "—"}</td>
                    <td data-label={c.stage}>
                      <span className="client-status-chip" data-tone={row.tone === "peach" ? "sky" : row.tone}>
                        {row.status}
                      </span>
                    </td>
                    <td>
                      <Cta href={row.href}>{(row as { action?: string }).action ?? c.open}</Cta>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </main>
  );
}
