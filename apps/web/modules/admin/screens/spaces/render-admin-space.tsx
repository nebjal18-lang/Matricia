import { CreationPreparation,DocumentSharePreparation } from "./creation-preparation";
import { ProviderInvitationWorkspace } from "./provider-invitation";
import { loadAdminHistoryPage } from "@/modules/admin/screens/history/actions";
import Link from "@/modules/shared/ui/intent-link";
import { FileQuestion } from "lucide-react";
import { WorkspaceEmpty } from "@/modules/shared/ui/workspace-figures";
import { loadAdminConversationPage } from "@/modules/admin/screens/conversations/actions";
import { notFound,redirect } from "next/navigation";
import { mfaRequiredMessage } from "@/modules/shared/lib/account-security/platform-access";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { AdminReadError } from "@/modules/admin/ui/admin-read-error";
import { Alert,AlertDescription,AlertTitle } from "@/modules/shared/ui/alert";
import { resolveAdminSpace } from "@/modules/admin/data/spaces/context";
import { isAdminSpaceId,isReservedView,type AdminSpaceId } from "@/modules/admin/data/spaces/admin-nav";
import { spaceSpec,statusTone } from "@/modules/admin/data/spaces/screen-catalog";
import { loadDocumentTargets } from "@/modules/admin/data/spaces/document-targets";
import { loadAdminSpaceRecord,loadAdminSpaceSnapshot,oppositeAdminDemoSetting,showsAdminDemoRows } from "@/modules/admin/data/spaces/space-data";
import { localizeStatus } from "@/modules/admin/data/spaces/view-model";
import { AdminAppShell,AdminCrumb } from "@/modules/admin/ui/admin-app-shell";
import { isLocale } from "@/modules/shared/lib/i18n/locale";
import { specialBoardCopy } from "@/modules/admin/data/spaces/special-copy";
import {
SpaceDecisionBoard,
SpaceDetailBoard,
SpaceHeaderActions,
SpaceQueueBoard,
} from "./queue-kit";
import { ConsultationSendBoard,DocumentReuseBoard,NotificationPreferencesBoard,SpecialBoardActions } from "./special-boards";
import { ProvidersPanel } from "@/modules/admin/screens/providers/providers-panel";
import { getAdminProviderMessages } from "@/modules/admin/screens/providers/messages";
import { pageNumber } from "@/modules/shared/lib/page-window";
import { RecordControlsPicker } from "@/modules/admin/screens/spaces/record-controls-picker";
import { franchiseListTitle } from "@/modules/admin/data/spaces/franchise-presentation";
import { onlyFranchise } from "@/modules/admin/data/governance-disputes/model";
import { GovernanceDashboard } from "@/modules/admin/screens/gouvernance-franchise/governance-dashboard";
import { getAdminGovernanceMessages } from "@/modules/admin/screens/gouvernance-franchise/messages";
import { DocumentVaultPanel } from "./document-vault-panel";
import { adminFilmForSpace } from "@/modules/admin/data/spaces/admin-film";
import { buildSpaceHubMetrics } from "@/modules/admin/data/spaces/hub-metrics";
import { AdminFilmStrip } from "@/modules/admin/ui/admin-film-strip";
import { QuoteCompareBoard } from "./quote-compare-board";
import { administrationDecides } from "@/modules/admin/data/spaces/record-authority";
import { loadDocumentCaseId } from "@/modules/admin/data/spaces/document-case";
import { loadReplacement } from "@/modules/admin/data/spaces/replacement";
import { ReplacementPanel } from "./replacement-panel";
import { AdminStep2Gate } from "@/modules/admin/ui/admin-step2-gate";
import { AdminStep5Gate } from "@/modules/admin/ui/admin-step5-gate";
import { AdminDemoToggle } from "@/modules/admin/ui/admin-demo-toggle";
import { ADMIN_DEMO_PARAM,adminDemoSetting,withAdminDemoSetting } from "@/modules/admin/data/spaces/demo-visibility";
import { canApplyAdminDemo } from "@/modules/admin/data/spaces/demo-overlay";
import { AdminCommerceGate } from "@/modules/admin/ui/admin-commerce-gate";

/** These lists already carry the help of their step: one fold about it is enough. */
const spacesWithJourneyHelp: ReadonlySet<AdminSpaceId> = new Set(["franchises", "gouvernance", "providers", "qualification", "capacite", "diagnostics", "demandes", "matching", "devis", "contrats", "missions"]);

export async function renderAdminSpacePage({
  locale: localeParam,
  space: spaceParam,
  itemId,
  action,
  organizationId,
  q,
  vue,
  fixtures,
  demo,
  page,
  franchise,
}: {
  locale: string;
  space: string;
  itemId?: string;
  action?: string;
  organizationId?: string;
  q?: string;
  vue?: string;
  fixtures?: string;
  demo?: string;
  /** Page of the list, from the address. */
  page?: string | string[];
  /** Franchise whose controls are open under the list. */
  franchise?: string;
}) {
  if (!isLocale(localeParam) || !isAdminSpaceId(spaceParam)) notFound();
  const locale = localeParam;
  const includeFixtures = fixtures === "1" || fixtures === "true";
  const demoSetting = adminDemoSetting({ demo });
  const returnParams = new URLSearchParams();
  if (organizationId) returnParams.set("organizationId", organizationId);
  if (q) returnParams.set("q", q);
  if (vue) returnParams.set("vue", vue);
  if (includeFixtures) returnParams.set("fixtures", "1");
  if (demoSetting) returnParams.set(ADMIN_DEMO_PARAM, demoSetting);
  const returnPath = `/${locale}/administration/${spaceParam}${itemId ? `/${encodeURIComponent(itemId)}` : ""}${action ? `/${encodeURIComponent(action)}` : ""}${returnParams.size ? `?${returnParams.toString()}` : ""}`;
  const space: AdminSpaceId = spaceParam === "territoires" && itemId === "validations" ? "gouvernance" : spaceParam;
  if (space === "gouvernance" && spaceParam === "territoires") {
    itemId = undefined;
    action = undefined;
  }
  // Passing the full destination lets the shared account-security guard retain
  // the dossier and filters through an MFA challenge, before any data is read.
  const scopeInput = { locale, organizationId, returnPath };
  const admin = await resolveAdminSpace(scopeInput);
  if (admin.status === "unauthenticated") redirect(connexionHref(locale, { next: returnPath }));
  const reserved = itemId && isReservedView(itemId) ? itemId : null;
  const listQuery = withAdminDemoSetting(admin.selectedQuery, demoSetting);
  const record = itemId && !reserved
    ? await loadAdminSpaceRecord(locale, space, listQuery, itemId)
    : { snapshot: await loadAdminSpaceSnapshot(locale, space, listQuery, false, reserved ? "complete" : "list"), row: null, query: listQuery };
  const { snapshot, row } = record;
  const spec = spaceSpec(space);
  const uiParams=new URLSearchParams(record.query);if(q)uiParams.set("q",q);if(vue)uiParams.set("vue",vue);if(includeFixtures)uiParams.set("fixtures","1");const uiQuery=uiParams.size?`?${uiParams.toString()}`:"";
  const alternate = locale === "ar" ? "fr" : "ar";
  const failureReason = snapshot.reason;
  const currentHref = `/${locale}/administration/${space}${itemId ? `/${itemId}` : ""}${action ? `/${action}` : ""}${uiQuery}`;
  if (failureReason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: currentHref }));
  if (snapshot.detailsReason === "UNAUTHENTICATED") redirect(connexionHref(locale, { next: currentHref }));
  // Franchise creation is candidature → revue → gouvernance → activation — never a free admin form.
  if (space === "franchises" && (reserved === "nouvelle" || reserved === "preparer")) {
    redirect(`/${locale}/administration/candidatures-franchise${uiQuery}`);
  }
  // A company is corrected on its own page. Nothing else has a correction command.
  if (row && action === "modifier") redirect(space === "providers" && row.organizationId ? `/${locale}/administration/entreprises/${row.organizationId}/modifier${uiQuery}` : row.href);
  // Old decision links: where the client, the provider or the signatures decide, the record says so.
  if (row && ["decision", "revue", "activation", "activer", "cycle"].includes(action ?? "") && !administrationDecides(space)) redirect(row.href);
  const view = action ?? reserved ?? (itemId ? "detail" : "queue");
  if (row && (!snapshot.reason || snapshot.reason === "OK")) {
    const history=await loadAdminHistoryPage(row.id,row.organizationId);
    row.historyPage=history.status==="success"?history.page:null;
    if(space==="messagerie"&&row.extras?.kind!=="NOTIFICATION"){const chat=await loadAdminConversationPage(row.id);row.conversation=chat.status==="success"?chat.page:null;}
  }


  const groupLabel = spec.nav === "actors"
    ? (locale === "ar" ? "الفاعلون" : "Acteurs")
    : (locale === "ar" ? "المسار المهني" : "Parcours métier");
  const groupHref = spec.nav === "actors"
    ? `/${locale}/administration/acteurs${admin.selectedQuery}`
    : `/${locale}/administration/parcours${admin.selectedQuery}`;

  const crumbItems: Array<{ href?: string; label: string }> = [
    { href: groupHref, label: groupLabel },
    { href: view === "queue" ? undefined : `/${locale}/administration/${space}${record.query}`, label: spec.title(locale) },
  ];
  if (row) crumbItems.push({ label: row.title });
  if (reserved === "nouvelle" || reserved === "preparer") crumbItems.push({ label: spec.createLabel?.(locale) ?? spec.title(locale) });
  if (reserved === "comparer") crumbItems.push({ label: locale === "ar" ? "مقارنة" : "Comparer" });
  if (reserved === "preferences") crumbItems.push({ label: specialBoardCopy(locale, "preferences").crumb });
  if (action) crumbItems.push({ label: action === "consultation" ? specialBoardCopy(locale, "consultation").crumb : action === "reutilisation" ? specialBoardCopy(locale, "reuse").crumb : actionLabel(locale, action) });

  const specialKind = action === "consultation"
    ? "consultation"
    : reserved === "reutilisation" || action === "reutilisation"
      ? "reuse"
      : reserved === "preferences" || action === "preferences"
        ? "preferences"
        : null;
  const film = adminFilmForSpace(locale, space, uiQuery);
  const special = specialKind ? specialBoardCopy(locale, specialKind) : null;

  let body;
  if (failureReason && failureReason !== "OK") {
    body = null;
  } else if (view === "queue") {
    body = (
      <SpaceQueueBoard
        locale={locale}
        query={uiQuery}
        space={space}
        rows={snapshot.rows}
        treat={snapshot.treat}
        search={q}
        vue={vue}
        includeFixtures={includeFixtures}
        page={pageNumber(page)}
        metrics={buildSpaceHubMetrics(space, snapshot.supervision, locale, includeFixtures ? snapshot.rows : snapshot.rows.filter((row) => !row.fixture))}
      >
        {space === "providers" && !snapshot.detailsReason ? (
          <RecordControlsPicker
            locale={locale} action={`/${locale}/administration/providers`} query={uiQuery} param="organizationId" selected={organizationId}
            options={[...new Map(snapshot.rows.filter((item) => !item.fixture).map((item) => [item.organizationId ?? item.id, item.title] as const))].map(([id, name]) => ({ id, name }))}
            title={locale === "ar" ? "مراقبة مقاول من الباطن" : "Contrôler un sous-traitant"}
            detail={locale === "ar" ? "اختاروا المؤسسة: تُفتح هنا وثائقها وخدماتها وفواتيرها ومدفوعاتها جاهزة للقرار." : "Choisissez l’entreprise : ses pièces, ses services, sa facturation et ses paiements s’ouvrent ici, prêts à être décidés."}
            label={locale === "ar" ? "المؤسسة" : "Entreprise"} choose={locale === "ar" ? "اختاروا مؤسسة" : "Choisir une entreprise"} submit={locale === "ar" ? "فتح المراقبة" : "Ouvrir ses contrôles"}
          />
        ) : null}
        {space === "providers" && snapshot.providers ? (
          <section aria-label={getAdminProviderMessages(locale).title}>
            <ProvidersPanel dashboard={snapshot.providers} locale={locale} messages={getAdminProviderMessages(locale)} keys={providerKeys(snapshot.providers)} />
          </section>
        ) : null}
        {space === "documents" ? <DocumentVaultPanel locale={locale} /> : null}
        {(space === "territoires" || space === "gouvernance" || space === "franchises") && snapshot.governance?.franchise ? (
          <RecordControlsPicker
            locale={locale} action={`/${locale}/administration/${space}`} query={uiQuery} param="franchise" selected={franchise}
            options={snapshot.governance.franchise.franchises.map((item) => ({ id: item.id, name: franchiseListTitle(item, locale) }))}
            title={locale === "ar" ? "مراقبة امتياز" : "Contrôler une franchise"}
            detail={locale === "ar" ? "اختاروا الامتياز: تُعرض هنا تفويضه وقاعدة تقاسمه ومصادقاته وحساباته." : "Choisissez la franchise : son mandat, sa règle de partage, ses validations et ses comptes s’affichent ici."}
            label={locale === "ar" ? "الامتياز" : "Franchise"} choose={locale === "ar" ? "اختاروا امتيازاً" : "Choisir une franchise"} submit={locale === "ar" ? "فتح المراقبة" : "Ouvrir ses contrôles"}
          />
        ) : null}
        {(space === "territoires" || space === "gouvernance" || space === "franchises") && snapshot.governance && franchise ? (
          <section aria-label={getAdminGovernanceMessages(locale).title}>
            <GovernanceDashboard dashboard={onlyFranchise(snapshot.governance, franchise)} locale={locale} messages={getAdminGovernanceMessages(locale)} />
          </section>
        ) : null}
      </SpaceQueueBoard>
    );
  } else if (reserved === "comparer") {
    body = space === "devis" ? <QuoteCompareBoard locale={locale} query={uiQuery} rows={snapshot.rows} /> : <MissingRecord locale={locale} space={space} query={uiQuery} />;
  } else if (reserved === "preferences" || action === "preferences") {
    body = <NotificationPreferencesBoard locale={locale} query={uiQuery} templates={snapshot.supervision?.templates ?? []} />;
  } else if (reserved === "reutilisation" || action === "reutilisation") {
    body = row ? <DocumentReuseBoard locale={locale} query={uiQuery} row={row} targets={await loadDocumentTargets(locale, row.organizationId, snapshot.supervision)} facts={spaceSpec(space).columns(locale).slice(0, row.cells.length).map((label, index) => ({ label, value: row.cells[index] ?? "" }))} /> : <DocumentSharePreparation locale={locale} query={uiQuery} snapshot={snapshot} />;
  } else if (reserved === "nouvelle" || reserved === "preparer") {
    // Never fall through to the empty wizard ("Création non disponible ici") for create entrypoints.
    body = space === "documents" ? <DocumentSharePreparation locale={locale} query={uiQuery} snapshot={snapshot} />
      : space === "providers" ? await ProviderInvitationWorkspace({ locale, query: uiQuery, snapshot })
        : <CreationPreparation locale={locale} query={uiQuery} space={space} snapshot={snapshot} />;
  } else if (action === "consultation") {
    body = row
      ? <ConsultationSendBoard locale={locale} query={uiQuery} row={row} />
      : <MissingRecord locale={locale} space={space} query={uiQuery} />;
  } else if (action === "decision" || action === "revue" || action === "activation" || action === "activer" || action === "cycle") {
    body = row
      ? <SpaceDecisionBoard locale={locale} query={uiQuery} space={space} row={row} />
      : <MissingRecord locale={locale} space={space} query={uiQuery} />;
  } else if (row) {
    const replacement = space === "litiges" ? await loadReplacement(row.id) : null;
    body = (
      <SpaceDetailBoard locale={locale} query={uiQuery} space={space} row={row} complianceCaseId={space === "documents" ? await loadDocumentCaseId(row.id) : null}>
        {replacement?.status === "ready" ? <ReplacementPanel locale={locale} caseId={row.id} replacement={replacement.value} commandKey={crypto.randomUUID()} /> : null}
        {replacement?.status === "error" ? <AdminReadError locale={locale} reason="UNAVAILABLE" retryHref={currentHref} /> : null}
      </SpaceDetailBoard>
    );
  } else {
    body = <MissingRecord locale={locale} space={space} query={uiQuery} />;
  }

  return (
    <AdminAppShell
      locale={locale}
      selectedQuery={admin.selectedQuery}
      selectedOrganizationId={admin.selectedOrganizationId}
      userEmail={admin.userEmail}
      active={spec.nav}
      actorCurrent={spec.nav === "actors" ? spec.current : undefined}
      parcoursCurrent={spec.nav === "parcours" ? spec.current : undefined}
      searchAction={`/${locale}/administration/${space}`}
      searchPlaceholder={spec.search(locale)}
      alternateHref={`/${alternate}/administration/${space}${itemId ? `/${itemId}` : ""}${action ? `/${action}` : ""}${uiQuery}`}
      crumb={<AdminCrumb locale={locale} query={uiQuery} items={crumbItems} />}
      title={
        special
          ? special.title
          : reserved === "nouvelle" || reserved === "preparer"
            ? (spec.createLabel?.(locale) ?? spec.title(locale))
            : reserved === "comparer"
              ? (locale === "ar" ? "مقارنة العروض" : "Comparer les offres")
              : row && view !== "queue"
                ? row.title
                : spec.title(locale)
      }
      lead={special?.lead ?? (view === "queue" ? spec.lead(locale) : undefined)}
      kicker={row ? localizeStatus(row.status, locale) : undefined}
      kickerTone={row ? statusTone(row.status) : undefined}
      actions={snapshot.reason && snapshot.reason !== "OK" ? undefined : specialKind ? <SpecialBoardActions locale={locale} kind={specialKind} /> : <SpaceHeaderActions locale={locale} query={uiQuery} spec={spec} mode={view === "queue" ? "queue" : "detail"} />}
    >
      {failureReason && failureReason !== "OK" ? (
        <div className="client-page">
          {failureReason === "MFA_REQUIRED" ? <Alert variant="destructive">
            <AlertTitle>{mfaRequiredMessage(locale)}</AlertTitle>
            <AlertDescription>{locale === "ar" ? "البيانات مخفية حتى إتمام التحقق الأمني." : "Les données restent masquées jusqu’à la vérification de sécurité."}</AlertDescription>
          </Alert> : <AdminReadError locale={locale} reason={failureReason} retryHref={currentHref} />}
        </div>
      ) : <>
        {view === "queue" && canApplyAdminDemo() ? (
          <AdminDemoToggle locale={locale} href={`/${locale}/administration/${space}${withAdminDemoSetting(uiQuery, oppositeAdminDemoSetting(space, uiQuery))}`} revealed={showsAdminDemoRows(space, uiQuery)} />
        ) : null}
        {film && view !== "queue" ? <AdminFilmStrip locale={locale} film={film} compact /> : null}
        {snapshot.detailsReason ? <aside className="client-page"><Alert>
          <AlertTitle>{locale === "ar" ? "بعض التفاصيل غير متاحة" : "Certains détails sont indisponibles"}</AlertTitle>
          <AlertDescription><p>{locale === "ar" ? "تظل القائمة المسترجعة متاحة. لم تحمل لوحات التشغيل الإضافية؛ لا يعني ذلك عدم وجود إجراءات معلقة." : "La liste récupérée reste consultable. Les panneaux opérationnels complémentaires n’ont pas été chargés ; cela ne signifie pas qu’aucune action n’est en attente."}</p><a href={currentHref}>{locale === "ar" ? "إعادة تحميل التفاصيل" : "Recharger les détails"}</a></AlertDescription>
        </Alert></aside> : null}
        {body}
        {/* Le contenu d'abord ; la place de l'écran dans le parcours et son aide restent repliées dessous. */}
        {film && view === "queue" && !spacesWithJourneyHelp.has(space) ? <AdminFilmStrip locale={locale} film={film} /> : null}
        {view === "queue" && (space === "franchises" || space === "gouvernance") ? (
          <AdminStep2Gate
            locale={locale}
            query={uiQuery}
            current={space === "franchises" ? "franchises" : "gouvernance"}
          />
        ) : null}
        {view === "queue" && (space === "providers" || space === "qualification" || space === "capacite") ? (
          <AdminStep5Gate
            locale={locale}
            query={uiQuery}
            current={space === "providers" ? "providers" : space === "qualification" ? "qualification" : "capacite"}
          />
        ) : null}
        {view === "queue" && (space === "diagnostics" || space === "demandes" || space === "matching" || space === "devis" || space === "contrats" || space === "missions") ? (
          <AdminCommerceGate locale={locale} query={uiQuery} current={space} />
        ) : null}
      </>}

    </AdminAppShell>
  );
}

function MissingRecord({ locale, space, query }: { locale: "fr" | "ar"; space: string; query: string }) {
  return (
    <div className="client-page">
      <WorkspaceEmpty Icon={FileQuestion} title={locale === "ar" ? "تعذر العثور على هذا الملف" : "Ce dossier est introuvable"} detail={locale === "ar" ? "ربما أُغلق أو نُقل، أو أن صلاحياتكم لا تسمح بفتحه." : "Il a pu être clos ou déplacé, ou vos droits ne permettent pas de l’ouvrir."}>
        <Link href={`/${locale}/administration/${space}${query}`} className="client-cta">{locale === "ar" ? "العودة إلى القائمة" : "Retour à la liste"}</Link>
      </WorkspaceEmpty>
    </div>
  );
}

function actionLabel(locale: "fr" | "ar", action: string) {
  const map: Record<string, [string, string]> = {
    decision: ["Décision", "قرار"],
    revue: ["Revue", "مراجعة"],
    activation: ["Activation", "تفعيل"],
    activer: ["Activer", "تفعيل"],
    consultation: ["Consultation", "استشارة"],
    cycle: ["Démarrage et clôture", "الانطلاق والإغلاق"],
    modifier: ["Modifier", "تعديل"],
    reutilisation: ["Réutilisation", "إعادة استخدام"],
  };
  const pair = map[action];
  return pair ? (locale === "ar" ? pair[1] : pair[0]) : action;
}

function providerKeys(dashboard: { providers: Array<{ organizationId: string }>; documents: Array<{ id: string }>; services: Array<{ id: string }> }) {
  const keys: Record<string, string> = {
    statement: crypto.randomUUID(),
    invoice: crypto.randomUUID(),
    payment: crypto.randomUUID(),
    reconcile: crypto.randomUUID(),
    credit: crypto.randomUUID(),
    plan: crypto.randomUUID(),
    collection: crypto.randomUUID(),
    advance: crypto.randomUUID(),
  };
  for (const provider of dashboard.providers) keys[`company:${provider.organizationId}`] = crypto.randomUUID();
  for (const provider of dashboard.providers) keys[`restriction:${provider.organizationId}`] = crypto.randomUUID();
  for (const document of dashboard.documents) keys[`document:${document.id}`] = crypto.randomUUID();
  for (const service of dashboard.services) keys[`qualification:${service.id}`] = crypto.randomUUID();
  return keys;
}
