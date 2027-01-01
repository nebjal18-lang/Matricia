import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { matchesFranchiseNetwork,networkFilterOptions,networkStateLabel,networkStateTone,providerFolderStatus,type FranchiseNetworkFilters } from "@/modules/franchise/data/network/filters";
import { renewalCivilDate,renewalCalendarCounts } from "@/modules/franchise/data/spaces/calendar";
import { moroccoRegionName } from "@/modules/shared/lib/geo/morocco-regions";
import { casablancaDateFormat,formatDateCasablanca,formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import Link from "@/modules/shared/ui/intent-link";
import { ArrowRight,Banknote,Bell,Briefcase,CalendarDays,CheckCircle2,FileText,Info,KeyRound,LineChart,MapPin,ReceiptText,ShieldCheck,Users,Wallet, ListChecks, Layers, History, Gauge, Gavel } from "lucide-react";
import type { ReactNode } from "react";
import { libraryCopy } from "@/modules/franchise/data/library/copy";
import { franchiseCopy } from "@/modules/franchise/data/spaces/copy";
import { franchiseRequestCodeLabel } from "@/modules/franchise/data/labels/codes";
import { canApplyFranchiseSpaceDemo,demoFranchiseSpaces,type FranchiseSpaceBoardData } from "@/modules/franchise/data/spaces/demo";
import { emptyFranchiseSpaces } from "@/modules/franchise/data/spaces/live";
import { canMutateFranchiseFolder } from "@/modules/franchise/screens/network/folder-guards";
import { FranchiseFolderActivityForm,FranchiseFolderAdvanceForm,FranchiseFolderTimeline,FranchiseProviderLinkForm } from "@/modules/franchise/screens/network/folder-forms";
import {
FranchiseAnomalyDefinitionForm,
FranchiseIncidentInstructForm,
FranchiseMandateInviteForm,
FranchiseQualificationDecisionForm,
FranchiseRecommendationDefinitionForm,
FranchiseRiskDefinitionForm,
FranchiseVolumeProposeForm,
} from "@/modules/franchise/screens/spaces/command-forms";
import { FranchiseMatchingPanel } from "@/modules/franchise/screens/spaces/matching-basket";
import { CommissionSharesSection,type FranchiseCommissionShares } from "@/modules/franchise/screens/spaces/commission-shares-section";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

function formatQualityBps(value: number): string {
  const whole = Math.trunc(value / 100);
  const decimals = String(Math.abs(value % 100)).padStart(2, "0");
  return decimals === "00" ? `${whole} %` : `${whole},${decimals} %`;
}

function formatBoardDate(value: string | null | undefined, locale: Locale): string {
  if (!value || value === "—") return "—";
  const ms = Date.parse(value);
  if (!Number.isFinite(ms)) return value;
  return casablancaDateFormat(locale === "ar" ? "ar-MA" : "fr-MA", {
    dateStyle: "medium",
  }).format(new Date(ms));
}

function franchiseServiceCodeLabel(code: string, names: Record<string, string>) {
  const name = names[code];
  if (name) return name;
  if (!/^[A-Z][A-Z0-9_-]*$/u.test(code)) return code;
  return code
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (char) => char.toUpperCase());
}

function formatProviderCapacity(item: { serviceCode: string; status: string; availableUnits?: number | null }, locale: Locale, names: Record<string, string>) {
  const units = item.availableUnits == null ? "" : ` (${item.availableUnits})`;
  return `${franchiseServiceCodeLabel(item.serviceCode, names)} : ${networkStateLabel(item.status, locale)}${units}`;
}

export type FranchiseNetworkBase = "reseau" | "fournisseurs";

type SpaceBoardProps = {
  locale: Locale;
  query: string;
  mandateName?: string | null | undefined;
  view?: string | null;
  itemId?: string | null | undefined;
  search?: string | undefined;
  stageFilter?: string | undefined;
  ownerFilter?: string | undefined;
  page?: string | undefined;
  board?: FranchiseSpaceBoardData | undefined;
  libraryId?: string | null;
  organizationId?: string | null;
  services?: Array<{ id: string; title: string }>;
  networkFilters?: FranchiseNetworkFilters;
  networkBase?: FranchiseNetworkBase;
};

const PAGE_SIZE = 8;

function integerShare(part: number, whole: number, locale: Locale): string {
  if (whole <= 0) return locale === "ar" ? "0 من 0" : "0 / 0";
  return locale === "ar" ? `${part} من ${whole}` : `${part} / ${whole}`;
}

function documentNeedsReview(status: string) {
  return ["SUBMITTED", "PENDING", "PENDING_REVIEW", "IN_REVIEW", "INFORMATION_REQUIRED", "INFO_REQUIRED"].includes(status);
}

/** Next dates first: what falls due, for whom, and when. */
function NextDueDates({ locale, rows }: { locale: Locale; rows: FranchiseSpaceBoardData["renewals"] }) {
  const today = renewalCivilDate(new Date().toISOString()) ?? "";
  const dated = rows
    .flatMap((row) => {
      const day = "due" in row && row.due ? renewalCivilDate(row.due) : null;
      return day ? [{ row, day }] : [];
    })
    .sort((a, b) => a.day.localeCompare(b.day));
  const next = [...dated.filter((item) => item.day >= today), ...dated.filter((item) => item.day < today)].slice(0, 5);
  if (next.length === 0) return <p className="client-access-note">{locale === "ar" ? "لا يوجد موعد مسجل." : "Aucune échéance enregistrée."}</p>;
  return (
    <ul className="client-feed">
      {next.map(({ row }) => (
        <li key={row.id}>
          <span>
            <strong>
              <Link href={row.href}>{row.title}</Link>
            </strong>
            <small>{row.owner}</small>
          </span>
          <span className="client-status-chip" data-tone={row.status === "EXPIRED" ? "coral" : "sky"}>
            {formatBoardDate("due" in row ? row.due : null, locale)}
          </span>
        </li>
      ))}
    </ul>
  );
}

function pageNumber(page?: string) {
  const value = Number.parseInt(page ?? "1", 10);
  return Number.isInteger(value) && value > 0 ? value : 1;
}

function withPage(query: string, page: number) {
  const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
  if (page <= 1) params.delete("page");
  else params.set("page", String(page));
  const next = params.toString();
  return next ? `?${next}` : "";
}

function paginate<T>(rows: T[], page?: string) {
  const current = pageNumber(page);
  const pageCount = Math.max(1, Math.ceil(rows.length / PAGE_SIZE) || 1);
  const safe = Math.min(current, pageCount);
  return { rows: rows.slice((safe - 1) * PAGE_SIZE, safe * PAGE_SIZE), page: safe, pageCount };
}

/** First, last and neighbouring pages; null marks a gap. */
function pageWindow(page: number, pageCount: number): Array<number | null> {
  const wanted = [1, page - 1, page, page + 1, pageCount].filter((n, index, all) => n >= 1 && n <= pageCount && all.indexOf(n) === index).sort((a, b) => a - b);
  return wanted.flatMap((n, index) => (index > 0 && n - wanted[index - 1]! > 1 ? [null, n] : [n]));
}

function PaginationNav({ path, query, page, pageCount, label }: { path: string; query: string; page: number; pageCount: number; label: string }) {
  if (pageCount <= 1) return null;
  return (
    <nav className="franchise-pagination" aria-label={label}>
      {pageWindow(page, pageCount).map((n, index) =>
        n === null ? (
          <span key={`gap-${index}`} aria-hidden>
            …
          </span>
        ) : n === page ? (
          <span key={n} aria-current="page">
            {n}
          </span>
        ) : (
          <Link key={n} href={`${path}${withPage(query, n)}`}>
            {n}
          </Link>
        ),
      )}
    </nav>
  );
}

function organizationIdFromQuery(query: string) {
  return new URLSearchParams(query.startsWith("?") ? query.slice(1) : query).get("organizationId") ?? "";
}

function ScopeInputs({ query }: { query: string }) {
  const params = new URLSearchParams(query.replace(/^\?/, ""));
  return <>{["organizationId", "franchiseId"].map((name) => (params.get(name) ? <input key={name} type="hidden" name={name} value={params.get(name)!} /> : null))}</>;
}
function filterQuery(query: string, values: Record<string, string | undefined | null>) {
  const params = new URLSearchParams(query.replace(/^\?/, ""));
  for (const [name, value] of Object.entries(values))
    if (value && value !== "all") params.set(name, value);
    else params.delete(name);
  const result = params.toString();
  return result ? `?${result}` : "";
}

function folderEvidence(row: { activities?: Array<{ evidence: string[] }>; pipelineEvents?: Array<{ evidence: string[] }> }) {
  return [...(row.activities ?? []), ...(row.pipelineEvents ?? [])].flatMap((item) => item.evidence);
}

function matchesNetworkFilter(view: string | null | undefined, stage?: string, dossier?: FranchiseSpaceBoardData["people"][number]["dossier"]) {
  if (dossier && view && view !== "all" && view !== "inviter") {
    if (view === "qualifies") return dossier.qualifications.some((q) => q.status === "APPROVED") && dossier.status !== "SUSPENDED" && dossier.status !== "REJECTED";
    if (view === "inactifs") return ["SUSPENDED", "REJECTED", "INACTIVE"].includes(dossier.status);
    if (view === "incomplets") return dossier.companyStatus !== "VERIFIED" || dossier.qualifications.some((q) => ["PENDING", "INFO_REQUIRED", "EXPIRED"].includes(q.status));
    if (view === "accompagnement") return dossier.status !== "ACTIVE" || dossier.qualifications.some((q) => q.status !== "APPROVED");
  }
  if (!view || view === "all" || view === "inviter") return true;
  if (view === "accompagnement") return stage === "SENT" || stage === "OPENED";
  if (view === "incomplets") return stage === "REGISTERED" || stage === "PROFILE_STARTED" || stage === "DIAGNOSTIC_STARTED";
  if (view === "qualifies") return stage === "VERIFIED" || stage === "OPPORTUNITY_CREATED" || stage === "RFQ_STARTED" || stage === "CONTRACT_SIGNED";
  if (view === "inactifs") return stage === "INACTIVE";
  return true;
}

function resolveBoard(props: SpaceBoardProps): FranchiseSpaceBoardData {
  if (props.board) return props.board;
  return canApplyFranchiseSpaceDemo() ? demoFranchiseSpaces(props.locale, props.query) : emptyFranchiseSpaces(props.locale, props.query);
}

function Cta({ href, children, soft = false }: { href: string; children: ReactNode; soft?: boolean }) {
  return (
    <Link href={href} className={soft ? "client-soft-link" : "franchise-tool"}>
      {children}
      <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
    </Link>
  );
}

function Banner({ locale, board }: SpaceBoardProps) {
  const unavailable = board?.unavailableSections ?? [];
  const governancePartial = unavailable.includes("GOVERNANCE");
  const otherPartial = unavailable.filter((section) => section !== "GOVERNANCE");
  return (
    <>
      {unavailable.length ? (
        <p className="client-card" role="alert">
          {governancePartial
            ? locale === "ar"
              ? "جزء من ملف الحوكمة (التفويض المالي، الموافقات، الحصص) غير متاح مؤقتاً. تبقى القوائم التشغيلية الظاهرة قابلة للاستشارة دون اتخاذ قرار على أساس الحوكمة الناقصة."
              : "Une partie du dossier de gouvernance (mandat financier, approbations, parts) est temporairement indisponible. Les listes opérationnelles affichées restent consultables ; ne décidez pas sur la base des indicateurs de gouvernance manquants."
            : locale === "ar"
              ? "بعض الأقسام غير متاحة مؤقتاً. أعيدوا تحميل الصفحة للمحاولة."
              : "Certaines sections sont temporairement indisponibles. Rechargez la page pour réessayer."}
          {(governancePartial ? otherPartial : unavailable).length ? (
            <>
              {" "}
              <bdi dir="ltr">{(governancePartial ? otherPartial : unavailable).join(", ")}</bdi>
            </>
          ) : null}
        </p>
      ) : null}
    </>
  );
}

export function FranchiseHomeBoard({ locale, query, mandateName, board }: SpaceBoardProps) {
  const c = franchiseCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  return (
    <main className="client-page">
      <Banner locale={locale} query={query} mandateName={mandateName} board={demo} />
      <section className="franchise-treat">
        {demo.treat.map((item) => (
          <Link key={item.id} href={item.href} className="franchise-kpi-tile" data-tone={item.tone}>
            <span className="franchise-kpi-icon" data-tone={item.tone}>
              <FileText className="size-4" aria-hidden />
            </span>
            <span>
              <strong>{item.title}</strong>
              <small>{item.detail}</small>
            </span>
            <ArrowRight className="size-4 rtl:rotate-180" aria-hidden />
          </Link>
        ))}
      </section>
      <section className="franchise-workbench">
        <article className="client-card">
          <WorkspaceHeading id="franchise-section-1" Icon={MapPin} title={c.viewPerimeter} />
          <ol className="franchise-pipeline">
            {demo.pipeline.map((step, index) => {
              const Icon = [Users, FileText, Briefcase, ShieldCheck, LineChart][index] ?? Users;
              return (
                <li key={step.id}>
                  <span className="franchise-pipe-row">
                    <span className="franchise-pipe-icon" data-tone={step.tone}>
                      <Icon className="size-4" aria-hidden />
                    </span>
                    {index < demo.pipeline.length - 1 ? <span className="franchise-pipe-arrow" aria-hidden /> : null}
                  </span>
                  <strong>{step.title}</strong>
                  <small>{step.detail}</small>
                  <em className="client-status-chip" data-tone={step.tone}>
                    {step.status}
                  </em>
                </li>
              );
            })}
          </ol>
          <p className="client-access-note">{c.scopeNote}</p>
        </article>
        <article className="client-card">
          <WorkspaceHeading id="franchise-section-2" Icon={ListChecks} tone="coral" title={c.treatNow} />
          <ul className="franchise-dot-list">
            {demo.attention.map((item) => (
              <li key={item.id}>
                <span className="franchise-dot" data-tone="peach" />
                <strong>{item.title}</strong>
                <Cta href={item.href} soft>
                  {c.open}
                </Cta>
              </li>
            ))}
          </ul>
        </article>
      </section>
    </main>
  );
}

export function PerimeterBoard({ locale, query, mandateName, view, board, organizationId }: SpaceBoardProps) {
  const c = franchiseCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  const governanceUnavailable = sourceUnavailable(board, ["GOVERNANCE"]);
  const territory =
    !governanceUnavailable || demo.perimeter.territory !== "—" ? demo.perimeter.territory : locale === "ar" ? "النطاق الجغرافي غير مؤكد في الحوكمة" : "Territoire non confirmé côté gouvernance";
  const domains = mandateName || demo.perimeter.domains;
  const mandate =
    !governanceUnavailable || demo.perimeter.mandate !== "—" ? demo.perimeter.mandate : locale === "ar" ? "رمز المشغّل غير مؤكد في الحوكمة" : "Code opérateur non confirmé côté gouvernance";
  const status = !governanceUnavailable || demo.perimeter.status !== "—" ? demo.perimeter.status : locale === "ar" ? "غير مؤكد" : "Non confirmé";
  const ar = locale === "ar";
  const reminders = libraryCopy(locale).reminderItems;
  return (
    <main className="client-page">
      <Banner locale={locale} query={query} mandateName={mandateName} board={demo} />
      <WorkspaceFigures
        title={c.authorized}
        items={[
          { id: "domains", label: ar ? "المكتبة المكلَّفة" : "Bibliothèque confiée", value: domains, tone: "violet", Icon: FileText, href: `/${locale}/franchise/bibliotheque${query}` },
          { id: "territory", label: c.territory, value: territory, tone: "peach", Icon: MapPin },
          { id: "mandate", label: c.mandate, value: mandate, tone: "mint", Icon: ShieldCheck, href: `/${locale}/franchise/gouvernance${query}` },
          { id: "state", label: c.state, value: networkStateLabel(status, locale), tone: governanceUnavailable ? "coral" : "mint", Icon: CheckCircle2 },
        ]}
      />
      <nav className="client-tabs" aria-label={c.authorized}>
        <Link href={`/${locale}/franchise/perimetre${query}`} aria-current={view === "utilisateurs" ? undefined : "page"}>
          {ar ? "ما يسمح به التفويض" : "Ce que permet le mandat"}
        </Link>
        <Link href={`/${locale}/franchise/perimetre/utilisateurs${query}`} aria-current={view === "utilisateurs" ? "page" : undefined}>
          {c.users}
        </Link>
      </nav>
      {view === "utilisateurs" ? (
        <>
          <section className="client-card" aria-labelledby="mandate-users">
            <WorkspaceHeading id="mandate-users" Icon={Users} title={c.users} detail={ar ? "الأشخاص الذين يعملون على تفويضكم." : "Les personnes qui travaillent sur votre mandat."} />
            {demo.users.length === 0 ? (
              <p className="client-access-note">{c.emptyUsers}</p>
            ) : (
              <ul className="client-feed">
                {demo.users.map((row) => (
                  <li key={row.id}>
                    <span>
                      <strong>{row.title}</strong>
                      <small>{row.meta}</small>
                    </span>
                    <span className="client-status-chip" data-tone={networkStateTone(row.status)}>
                      {networkStateLabel(row.status, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
          <WorkspaceDisclosure
            id="invite"
            Icon={Users}
            tone="coral"
            title={ar ? "دعوة شخص" : "Inviter une personne"}
            detail={ar ? "تتلقى دعوة باسمها." : "Elle reçoit une invitation à son nom."}
            open={demo.users.length === 0}
          >
            {demo.canWrite && (organizationId || organizationIdFromQuery(query)) ? (
              <FranchiseMandateInviteForm locale={locale} organizationId={organizationId || organizationIdFromQuery(query)} />
            ) : (
              <p role="status" className="client-access-note">
                {ar ? "اختاروا مؤسسة في أعلى الصفحة لفتح نموذج الدعوة." : "Choisissez une organisation en haut de la page pour ouvrir le formulaire d’invitation."}
              </p>
            )}
          </WorkspaceDisclosure>
        </>
      ) : (
        <>
          <div className="ws-pair">
            <section className="client-card" aria-labelledby="mandate-can">
              <WorkspaceHeading id="mandate-can" Icon={CheckCircle2} tone="mint" title={c.canDo} detail={ar ? "دون انتظار موافقة." : "Sans attendre d’accord."} />
              {governanceUnavailable ? (
                <p className="client-access-note" role="status">
                  {ar
                    ? "صلاحيات التفويض التفصيلية غير متاحة بينما قراءة الحوكمة متوقفة. اسم المكتبة أعلاه يبقى صالحاً."
                    : "Les droits détaillés du mandat sont indisponibles tant que la gouvernance ne charge pas. Le nom de bibliothèque ci-dessus reste valable."}
                </p>
              ) : demo.canDo.length === 0 ? (
                <p className="client-access-note">{ar ? "ستظهر هنا صلاحيات تفويضكم عند توفرها." : "Les droits de votre mandat apparaîtront ici dès qu’ils seront disponibles."}</p>
              ) : (
                <ul className="franchise-can">
                  {demo.canDo.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
            <section className="client-card" aria-labelledby="mandate-needs">
              <WorkspaceHeading
                id="mandate-needs"
                Icon={ShieldCheck}
                tone="coral"
                title={c.needsVal}
                detail={ar ? "تقرر Matricia قبل أن يسري الأمر." : "Matricia décide avant que ce soit effectif."}
              />
              {governanceUnavailable ? (
                <p className="client-access-note" role="status">
                  {ar ? "لا يمكن تأكيد عمليات المصادقة الإضافية دون بيانات الحوكمة." : "Les validations supplémentaires ne peuvent pas être confirmées sans les données de gouvernance."}
                </p>
              ) : demo.needsValidation.length === 0 ? (
                <p className="client-access-note">{ar ? "لا توجد عمليات معلّقة تتطلب مصادقة إضافية." : "Aucune opération en attente ne demande de validation supplémentaire."}</p>
              ) : (
                <ul className="franchise-cannot">
                  {demo.needsValidation.map((item) => (
                    <li key={item}>{item}</li>
                  ))}
                </ul>
              )}
            </section>
          </div>
          <section className="client-card" aria-labelledby="mandate-rules">
            <WorkspaceHeading id="mandate-rules" Icon={FileText} tone="peach" title={libraryCopy(locale).reminders} />
            <ul className="franchise-can">
              {reminders.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="client-access-note">{c.periNote}</p>
          </section>
        </>
      )}
    </main>
  );
}

function UnavailableSection({ locale, query, title, message }: { locale: Locale; query: string; title?: string; message?: string }) {
  return (
    <main className="client-page">
      <article className="client-card" role="alert">
        <h2>{title ?? (locale === "ar" ? "البيانات غير متاحة مؤقتاً" : "Données temporairement indisponibles")}</h2>
        <p>
          {message ??
            (locale === "ar"
              ? "تعذر تحميل هذا القسم. لا يمكن تأكيد العدد أو عدم وجود عناصر حالياً."
              : "Le chargement de cette section a échoué. Le nombre d’éléments et leur absence ne peuvent pas être confirmés.")}
        </p>
        <a className="franchise-tool" href={query || "?"}>
          {locale === "ar" ? "إعادة المحاولة" : "Réessayer"}
        </a>
      </article>
    </main>
  );
}
function sourceUnavailable(board: FranchiseSpaceBoardData | undefined, sources: string[]) {
  return Boolean(board?.unavailableSections.some((source) => sources.includes(source)));
}

export function NetworkBoard({ locale, query, mandateName, view, itemId, search, page, board, organizationId, networkFilters = {}, networkBase = "fournisseurs" }: SpaceBoardProps) {
  const c = franchiseCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  if (sourceUnavailable(demo, ["CRM", "OPERATIONS"])) return <UnavailableSection locale={locale} query={query} />;
  const selected = itemId ? (demo.people.find((row) => row.id === itemId) ?? null) : null;
  const needle = (search ?? "").trim().toLocaleLowerCase();
  const filtered = demo.people.filter(
    (row) =>
      matchesNetworkFilter(view, row.stage, row.dossier) &&
      matchesFranchiseNetwork(row, networkFilters) &&
      (!needle || `${row.name} ${row.services} ${networkStateLabel(row.status, locale)}`.toLocaleLowerCase().includes(needle)),
  );
  const paged = paginate(filtered, page);
  const people = paged.rows;
  const filterOptions = networkFilterOptions(demo.people);
  const networkSegment = networkBase === "reseau" ? "reseau" : "fournisseurs";
  const providerBase = `/${locale}/franchise/${networkSegment}`;
  const networkPath = `/${locale}/franchise/${networkSegment}${view && view !== "inviter" ? `/${view}` : ""}`;
  const networkQuery = filterQuery(query, { q: search, ...networkFilters });
  const ar = locale === "ar";
  const qualified = demo.people.filter((row) => matchesNetworkFilter("qualifies", row.stage, row.dossier)).length;
  const unlinked = demo.people.filter((row) => !row.linkedOrganizationId || !row.dossier).length;
  const horizon = new Date();
  horizon.setUTCDate(horizon.getUTCDate() + 30);
  const lastDay = renewalCivilDate(horizon.toISOString()) ?? "";
  const expiringSoon = demo.people.flatMap((row) => row.dossier?.documents ?? []).filter((item) => item.expiresOn && item.expiresOn <= lastDay).length;
  const activeFilters = [networkFilters.service, networkFilters.status, networkFilters.capacity, networkFilters.zone, networkFilters.docs].filter((value) => value && value !== "all").length;
  const tab = (href: string, label: string, active: boolean) => (
    <Link href={href} aria-current={active ? "page" : undefined}>
      {label}
    </Link>
  );
  if (selected) {
    const dossier = selected.dossier;
    const unknown = locale === "ar" ? "غير موثق" : "Non renseigné";
    const docs = (dossier?.documents ?? []).map((d) => ({ id: d.id, title: d.code, status: d.status }));
    const qualifications = (dossier?.qualifications ?? []).map((r) => ({
      id: r.id,
      title: franchiseServiceCodeLabel(r.serviceCode, demo.serviceNames),
      status: r.status,
      rowVersion: r.rowVersion,
      meta: r.serviceCode,
    }));
    const availability = dossier?.capacities.map((c) => formatProviderCapacity(c, locale, demo.serviceNames)).join(" · ") || unknown;
    const regions = dossier?.regions.map((code) => moroccoRegionName(code, locale)).join(", ") || unknown;
    const decisionNote = selected.activities?.find((item) => /qualif|décision|decision|تأهيل/i.test(`${item.type} ${item.summary}`));
    const folderStatus = providerFolderStatus(selected, locale);
    return (
      <main className="client-page franchise-network-page franchise-provider-dossier">
        <Banner locale={locale} query={query} mandateName={mandateName} board={demo} />
        <article className="client-card franchise-provider-hero-card">
          <div className="franchise-provider-hero">
            <span className="franchise-kpi-icon" data-tone={selected.tone}>
              <Briefcase className="size-4" aria-hidden />
            </span>
            <div>
              <strong>{selected.name}</strong>
              <em className="client-status-chip" data-tone={folderStatus.tone}>
                {folderStatus.label}
              </em>
              <p>{selected.email ?? selected.services}</p>
            </div>
          </div>
          <dl className="franchise-props franchise-provider-meta">
            <div>
              <dt>{c.providerType}</dt>
              <dd>{c.serviceTypeLabel}</dd>
            </div>
            <div>
              <dt>{c.relationSince}</dt>
              <dd>{selected.createdAt ? formatDateCasablanca(selected.createdAt, locale) : "—"}</dd>
            </div>
            <div>
              <dt>{c.globalStatus}</dt>
              <dd>
                <span className="client-status-chip" data-tone={folderStatus.tone}>
                  {folderStatus.label}
                </span>
              </dd>
            </div>
            <div>
              <dt>{c.services}</dt>
              <dd>{selected.services || "—"}</dd>
            </div>
            <div>
              <dt>{c.capacityLevel}</dt>
              <dd>{dossier?.teamSize ?? unknown}</dd>
            </div>
            <div>
              <dt>{c.zoneIntervention}</dt>
              <dd>{regions}</dd>
            </div>
            <div>
              <dt>{c.availability}</dt>
              <dd>{availability}</dd>
            </div>
          </dl>
        </article>
        <nav className="franchise-pill-tabs" aria-label={selected.name}>
          <Link href={`${providerBase}/${selected.id}/qualification${query}`} className="franchise-pill-tab" data-active={!view || view === "qualification" ? "true" : undefined}>
            <span>{c.stepQual}</span>
          </Link>
          <Link href={`${providerBase}/${selected.id}/services${query}`} className="franchise-pill-tab" data-active={view === "services" ? "true" : undefined}>
            <span>{c.servicesTab}</span>
          </Link>
          <Link href={`${providerBase}/${selected.id}/capacite${query}`} className="franchise-pill-tab" data-active={view === "capacite" ? "true" : undefined}>
            <span>{c.capacityAvailability}</span>
          </Link>
          <Link href={`${providerBase}/${selected.id}/documents${query}`} className="franchise-pill-tab" data-active={view === "documents" ? "true" : undefined}>
            <span>{c.providerDocs}</span>
          </Link>
          <Link href={`${providerBase}/${selected.id}/historique${query}`} className="franchise-pill-tab" data-active={view === "historique" ? "true" : undefined}>
            <span>{c.historyTab}</span>
          </Link>
        </nav>
        <section className="franchise-dossier-grid">
          <article className="client-card">
            <div id="dossier-actions" className="scroll-mt-24 mb-4 space-y-3 rounded-xl border p-4">
              <h2 className="text-lg font-semibold">{locale === "ar" ? "إجراءات الملف" : "Actions du dossier"}</h2>
              {!selected.linkedOrganizationId ? (
                <p role="status">
                  {locale === "ar"
                    ? "هذا عميل محتمل غير مرتبط بعد بمنظمة مقدم خدمة. لا تُنسب إليه أي وثيقة أو قدرة."
                    : "Ce prospect n’est pas encore relié à une organisation prestataire. Aucune qualification, pièce ou disponibilité ne lui est attribuée."}
                </p>
              ) : null}
              {demo.canWrite && selected.rowVersion ? (
                <FranchiseProviderLinkForm
                  locale={locale}
                  prospectId={selected.id}
                  rowVersion={selected.rowVersion}
                  organizationId={organizationId || organizationIdFromQuery(query) || null}
                  options={demo.providerDossiers}
                />
              ) : null}
              {(view === "qualification" || !view) && canMutateFranchiseFolder(selected.id, demo.canWrite && Boolean(selected.rowVersion)) && selected.rowVersion ? (
                <FranchiseFolderAdvanceForm
                  locale={locale}
                  organizationId={organizationIdFromQuery(query) || null}
                  prospectId={selected.id}
                  stage={selected.stage ?? "SENT"}
                  rowVersion={selected.rowVersion}
                />
              ) : null}
              {(view === "qualification" || !view) && demo.permissions.canDecideQualifications && canMutateFranchiseFolder(selected.id, demo.canWrite && Boolean(selected.rowVersion)) ? (
                <FranchiseQualificationDecisionForm
                  locale={locale}
                  organizationId={organizationId || organizationIdFromQuery(query) || null}
                  qualifications={qualifications.filter((row) => row.rowVersion)}
                />
              ) : null}
            </div>
            {view === "services" || view === "qualification" || !view ? (
              <WorkspaceHeading id="franchise-section-3" Icon={Layers} title={view === "services" ? c.servicesTab : c.stepQual} />
            ) : view === "historique" ? (
              <WorkspaceHeading id="franchise-section-4" Icon={History} tone="peach" title={c.historyTab} />
            ) : view === "capacite" ? (
              <WorkspaceHeading id="franchise-section-5" Icon={Gauge} tone="mint" title={c.capacityAvailability} />
            ) : view === "documents" ? (
              <WorkspaceHeading id="franchise-section-6" Icon={FileText} tone="peach" title={c.providerDocs} />
            ) : null}
            {(view === "qualification" || !view) &&
              (dossier?.activitySummary ? (
                <section className="franchise-capacity-block" aria-label={c.providerActivity}>
                  <header>
                    <h3>{c.providerActivity}</h3>
                  </header>
                  <p className="whitespace-pre-wrap">{dossier.activitySummary}</p>
                </section>
              ) : selected.linkedOrganizationId ? (
                <p className="franchise-empty-panel">{unknown}</p>
              ) : null)}
            {view === "services" || view === "qualification" || !view ? (
              qualifications.length === 0 ? (
                <p className="franchise-empty-panel">{c.emptyQualifications}</p>
              ) : (
                <div tabIndex={0} className="client-table-wrap">
                  <table className="client-space-table franchise-dense-table">
                    <thead>
                      <tr>
                        <th>{c.servicesTab}</th>
                        <th>{c.proofs}</th>
                        <th>{c.state}</th>
                        <th>{c.action}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {qualifications.map((row) => (
                        <tr key={row.id}>
                          <td>{row.title}</td>
                          <td>{row.meta ?? "—"}</td>
                          <td>
                            <span className="client-status-chip">{networkStateLabel(row.status, locale)}</span>
                          </td>
                          <td>
                            <Cta href={`${providerBase}/${selected.id}/services${query}`} soft>
                              {c.open}
                            </Cta>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )
            ) : null}
            {view === "capacite" ? (
              <section className="franchise-capacity-block">
                <header>
                  <h3>{c.capacityAvailability}</h3>
                </header>
                <p>{availability}</p>
                <ul>
                  {dossier?.capacities.map((item) => (
                    <li key={item.id}>
                      {franchiseServiceCodeLabel(item.serviceCode, demo.serviceNames)} · {item.leadTimeDays} {locale === "ar" ? "أيام" : "jours"}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}
            {view === "documents" ? (
              <>
                <p className="client-access-note">{locale === "ar" ? "وثائق المنظمة المرتبطة فقط." : "Uniquement les documents de l’organisation explicitement reliée."}</p>
                {docs.length ? (
                  <ul className="client-feed">
                    {docs.map((document) => (
                      <li key={document.id}>
                        <Link className="client-soft-link" href={`/${locale}/franchise/documents/${document.id}${query}`}>
                          {document.title}
                        </Link>
                        <span>{networkStateLabel(document.status, locale)}</span>
                      </li>
                    ))}
                  </ul>
                ) : null}
                {folderEvidence(selected).length ? (
                  <ul className="client-feed">
                    {folderEvidence(selected).map((ref) => (
                      <li key={ref}>
                        <span>
                          <strong>{ref}</strong>
                          <small>{c.evidence}</small>
                        </span>
                      </li>
                    ))}
                  </ul>
                ) : docs.length ? null : (
                  <p className="franchise-empty-panel">{c.noEvidence}</p>
                )}
              </>
            ) : null}
            {view === "historique" || view === "qualification" || !view ? (
              <>
                <FranchiseFolderTimeline locale={locale} activities={selected.activities} events={selected.pipelineEvents} />
                {view === "historique" && canMutateFranchiseFolder(selected.id, demo.canWrite && Boolean(selected.rowVersion)) ? (
                  <FranchiseFolderActivityForm locale={locale} organizationId={organizationIdFromQuery(query) || null} prospectId={selected.id} defaultType="NOTE" />
                ) : null}
              </>
            ) : null}
            {view === "qualification" || !view ? (
              canMutateFranchiseFolder(selected.id, demo.canWrite && Boolean(selected.rowVersion)) ? (
                <FranchiseFolderActivityForm locale={locale} organizationId={organizationIdFromQuery(query) || null} prospectId={selected.id} defaultType="NOTE" />
              ) : null
            ) : null}
            {view === "capacite" && canMutateFranchiseFolder(selected.id, demo.canWrite && Boolean(selected.rowVersion)) ? (
              <FranchiseFolderActivityForm locale={locale} organizationId={organizationIdFromQuery(query) || null} prospectId={selected.id} defaultType="FOLLOW_UP" />
            ) : null}
            {view === "documents" && canMutateFranchiseFolder(selected.id, demo.canWrite && Boolean(selected.rowVersion)) ? (
              <FranchiseFolderActivityForm locale={locale} organizationId={organizationIdFromQuery(query) || null} prospectId={selected.id} defaultType="NOTE" />
            ) : null}
          </article>
          <aside className="franchise-home-rail">
            <article className="client-card">
              <WorkspaceHeading id="franchise-section-7" Icon={Gavel} title={c.decisionTitle} />
              {folderStatus.decided ? (
                <>
                  <p className="franchise-decision-status">
                    <CheckCircle2 className="size-5" aria-hidden />
                    <strong>{folderStatus.label}</strong>
                  </p>
                  <p className="client-access-note">{c.decisionReadonly}</p>
                  {decisionNote ? <blockquote className="franchise-decision-quote">{decisionNote.summary}</blockquote> : <p className="franchise-empty-panel">{c.emptyDecision}</p>}
                  <Link href={`/${locale}/franchise/qualite${query}`} className="franchise-tool franchise-tool-primary">
                    {c.requestRevision}
                  </Link>
                </>
              ) : (
                <p className="franchise-empty-panel">{c.emptyDecision}</p>
              )}
            </article>
            <article className="client-card">
              <WorkspaceHeading id="franchise-section-8" Icon={FileText} tone="peach" title={c.providerDocs}><Link href={`${providerBase}/${selected.id}/documents${query}`} className="client-soft-link">
                  {c.seeAllDocs}
                </Link>
              </WorkspaceHeading>
              {docs.length === 0 && folderEvidence(selected).length === 0 ? (
                <p className="franchise-empty-panel">{c.emptyProviderDocs}</p>
              ) : (
                <ul className="franchise-dot-list">
                  {(docs.length ? docs.map((row) => ({ id: row.id, title: row.title, status: row.status })) : folderEvidence(selected).map((ref) => ({ id: ref, title: ref, status: c.evidence }))).map(
                    (row) => (
                      <li key={row.id}>
                        <span className="franchise-dot" data-tone="mint" />
                        <span>
                          <strong>{row.title}</strong>
                          <small>{networkStateLabel(row.status, locale)}</small>
                        </span>
                      </li>
                    ),
                  )}
                </ul>
              )}
            </article>
            <article className="client-card">
              <WorkspaceHeading id="franchise-section-9" Icon={Gauge} tone="mint" title={c.capacityTitle} />
              <ul className="franchise-dot-list">
                <li>
                  <span className="franchise-dot" data-tone="mint" />
                  <strong>{c.capacityLevel}</strong>
                  <small>{dossier?.teamSize ?? unknown}</small>
                </li>
                <li>
                  <span className="franchise-dot" data-tone="sky" />
                  <strong>{c.zoneIntervention}</strong>
                  <small>{regions}</small>
                </li>
                <li>
                  <span className="franchise-dot" data-tone="violet" />
                  <strong>{c.availability}</strong>
                  <small>{availability}</small>
                </li>
              </ul>
            </article>
          </aside>
        </section>
      </main>
    );
  }
  return (
    <main className="client-page franchise-network-page">
      <Banner locale={locale} query={query} mandateName={mandateName} board={demo} />
      <WorkspaceFigures
        title={c.netPeople}
        items={[
          { id: "all", label: ar ? "مهنيون في شبكتكم" : "Professionnels dans votre réseau", value: <bdi>{demo.people.length}</bdi>, tone: "violet", Icon: Users, href: `${providerBase}${query}` },
          {
            id: "qualified",
            label: c.qualified,
            value: <bdi>{qualified}</bdi>,
            note: ar ? "خدمة واحدة على الأقل معتمدة" : "Au moins un service validé",
            tone: "mint",
            Icon: ShieldCheck,
            href: `${providerBase}/qualifies${query}`,
          },
          {
            id: "unlinked",
            label: ar ? "بدون حساب مرتبط" : "Sans compte relié",
            value: <bdi>{unlinked}</bdi>,
            note: unlinked ? (ar ? "ذكّروهم لإتمام التسجيل" : "À relancer pour finir l’inscription") : undefined,
            tone: unlinked ? "coral" : "mint",
            Icon: Bell,
          },
          {
            id: "documents",
            label: ar ? "وثائق تنتهي خلال 30 يوماً" : "Pièces à échéance sous 30 jours",
            value: <bdi>{expiringSoon}</bdi>,
            tone: expiringSoon ? "coral" : "mint",
            Icon: CalendarDays,
            href: `/${locale}/franchise/documents/renouvellements${query}`,
          },
        ]}
      />
      <section className="client-card" id="reseau" aria-labelledby="franchise-network">
        <WorkspaceHeading
          id="franchise-network"
          Icon={Users}
          title={c.listPros}
          detail={ar ? "افتحوا الملف لمعرفة ما ينقص كل مهني." : "Ouvrez un dossier pour voir ce qui manque à chaque professionnel."}
        >
          {view ? (
            <Link href={`/${locale}/franchise/fournisseurs/inviter${query}`} className="client-ghost-link">
              {c.inviteProvider}
            </Link>
          ) : null}
          <Link href={`/${locale}/franchise/clients/inviter${query}`} className="client-ghost-link">
            {c.inviteClient}
          </Link>
        </WorkspaceHeading>
        <nav className="client-tabs" aria-label={c.netPeople}>
          {tab(`${providerBase}${query}`, c.all, !view || view === "all")}
          {tab(`${providerBase}/accompagnement${query}`, c.toSupport, view === "accompagnement")}
          {tab(`${providerBase}/incomplets${query}`, c.incomplete, view === "incomplets")}
          {tab(`${providerBase}/qualifies${query}`, c.qualified, view === "qualifies")}
          {tab(`${providerBase}/inactifs${query}`, c.inactive, view === "inactifs")}
        </nav>
        <form action={networkPath} method="get" className="ws-form" role="search">
          <ScopeInputs query={query} />
          <div className="ws-search ws-form__wide">
            <input type="search" name="q" defaultValue={search} placeholder={ar ? "مهني أو خدمة" : "Un professionnel, un service"} aria-label={c.searchPro} />
            <button type="submit" className="client-ghost-link">
              {c.filter}
            </button>
            {needle || activeFilters > 0 ? (
              <Link href={`${networkPath}${query}`} className="client-text-link">
                {c.resetFilters}
              </Link>
            ) : null}
          </div>
          <details className="ws-more ws-form__wide" open={activeFilters > 0}>
            <summary>
              {c.moreFilters}
              {activeFilters > 0 ? <bdi> ({activeFilters})</bdi> : null}
            </summary>
            <div className="ws-form">
              {(
                [
                  ["service", c.allServicesFilter, filterOptions.services.map((value) => [value, franchiseServiceCodeLabel(value, demo.serviceNames)])],
                  ["status", c.allStatusesFilter, filterOptions.statuses.map((value) => [value, networkStateLabel(value, locale)])],
                  ["capacity", c.allCapacitiesFilter, filterOptions.capacities.map((value) => [value, networkStateLabel(value, locale)])],
                  ["zone", c.allZonesFilter, filterOptions.zones.map((value) => [value, moroccoRegionName(value, locale)])],
                  ["docs", c.allDocStatusesFilter, filterOptions.documents.map((value) => [value, networkStateLabel(value, locale)])],
                ] as Array<[keyof FranchiseNetworkFilters, string, Array<[string, string]>]>
              )
                .filter(([, , options]) => options.length > 0)
                .map(([name, label, options]) => (
                  <select key={name} name={name} defaultValue={networkFilters[name] || "all"} aria-label={label}>
                    <option value="all">{label}</option>
                    {options.map(([value, text]) => (
                      <option key={value} value={value}>
                        {text}
                      </option>
                    ))}
                  </select>
                ))}
            </div>
          </details>
        </form>
        {people.length === 0 ? (
          <p className="client-access-note">{demo.people.length === 0 ? c.emptyPeople : ar ? "لا يوجد مهني في هذه الحالة." : "Aucun professionnel dans ce cas."}</p>
        ) : (
          <ul className="ws-cards">
            {people.map((row) => {
              const status = providerFolderStatus(row, locale);
              const approved = [...new Set((row.dossier?.qualifications ?? []).filter((q) => q.status === "APPROVED").map((q) => franchiseServiceCodeLabel(q.serviceCode, demo.serviceNames)))];
              const asked = [...new Set((row.dossier?.qualifications ?? []).map((q) => franchiseServiceCodeLabel(q.serviceCode, demo.serviceNames)))];
              const shown = approved.length ? approved : asked;
              const free = (row.dossier?.capacities ?? []).filter((item) => item.status === "AVAILABLE" || item.status === "LIMITED").length;
              return (
                <li key={row.id} className="client-card">
                  <div className="ws-cards__head">
                    <h3>{row.name}</h3>
                    <span className="client-status-chip" data-tone={status.tone}>
                      {status.label}
                    </span>
                  </div>
                  <dl className="ws-lines">
                    <div>
                      <dt>{approved.length || !asked.length ? (ar ? "الخدمات المعتمدة" : "Services validés") : ar ? "الخدمات المطلوبة" : "Services demandés"}</dt>
                      <dd>
                        {shown.length === 0
                          ? ar
                            ? "لا شيء بعد"
                            : "Aucun pour l’instant"
                          : `${shown.slice(0, 2).join(", ")}${shown.length > 2 ? (ar ? ` و${shown.length - 2} أخرى` : ` et ${shown.length - 2} autre${shown.length > 3 ? "s" : ""}`) : ""}`}
                      </dd>
                    </div>
                    {row.dossier ? (
                      <>
                        <div>
                          <dt>{ar ? "الفريق" : "Équipe"}</dt>
                          <dd>
                            {row.dossier.teamSize == null
                              ? ar
                                ? "غير مذكور"
                                : "Non indiquée"
                              : ar
                                ? `${row.dossier.teamSize} أشخاص`
                                : `${row.dossier.teamSize} personne${Number(row.dossier.teamSize) > 1 ? "s" : ""}`}
                          </dd>
                        </div>
                        <div>
                          <dt>{c.availability}</dt>
                          <dd>{free ? (ar ? `متاح في ${free} من الخدمات` : `Disponible sur ${free} service${free > 1 ? "s" : ""}`) : ar ? "غير مذكور" : "Non indiquée"}</dd>
                        </div>
                      </>
                    ) : (
                      <div>
                        <dt>{ar ? "الخطوة التالية" : "Prochaine étape"}</dt>
                        <dd>{ar ? "إنشاء حسابه وربطه بشبكتكم" : "Créer son compte et le relier à votre réseau"}</dd>
                      </div>
                    )}
                  </dl>
                  <div className="ws-actions">
                    <Link href={`${providerBase}/${row.id}${query}`} className="client-ghost-link" aria-label={`${c.openFolder} — ${row.name}`}>
                      {c.openFolder}
                    </Link>
                  </div>
                </li>
              );
            })}
          </ul>
        )}
        <PaginationNav path={networkPath} query={networkQuery} page={paged.page} pageCount={paged.pageCount} label={c.netPeople} />
      </section>
    </main>
  );
}

const JOURNEY_STEP: Record<string, number> = {
  DRAFT: 1,
  SUBMITTED: 1,
  INFORMATION_REQUIRED: 2,
  MATCHING: 3,
  NO_PROVIDER_AVAILABLE: 3,
  RFQ_OPEN: 3,
  RFQ_STARTED: 3,
  QUOTES_RECEIVED: 4,
  PROVIDER_SELECTED: 4,
  CONTRACT_PENDING: 4,
  CONTRACTED: 5,
  CONTRACT_SIGNED: 5,
  COMPLETED: 6,
};

/** Where the request really stands on its way from need to follow-up. */
function RequestJourney({ locale, stageCode, title }: { locale: Locale; stageCode: string; title: string }) {
  const c = franchiseCopy(locale);
  const current = JOURNEY_STEP[stageCode] ?? (stageCode === "CANCELLED" ? 0 : 1);
  const steps: Array<[string, string]> = [
    [c.need, c.needLead],
    [c.structure, c.structureLead],
    [c.consult, c.consultLead],
    [c.offer, c.offerLead],
    [c.mission, c.missionLead],
    [c.follow, c.followLead],
  ];
  if (current === 0) return <p className="client-access-note">{locale === "ar" ? "أُلغي هذا الطلب." : "Cette demande est annulée."}</p>;
  return (
    <ol className="ws-timeline" aria-label={title}>
      {steps.map(([label, detail], index) => (
        <li key={label} data-state={index + 1 < current ? "done" : index + 1 === current ? "current" : "todo"} aria-current={index + 1 === current ? "step" : undefined}>
          <strong>{label}</strong>
          <small>{detail}</small>
        </li>
      ))}
    </ol>
  );
}

export function FranchiseRequestsBoard({ locale, query, mandateName, view, itemId, search, stageFilter, ownerFilter, page, board }: SpaceBoardProps) {
  const c = franchiseCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  if (sourceUnavailable(demo, ["CRM", "OPERATIONS"])) return <UnavailableSection locale={locale} query={query} />;
  const href = `/${locale}/franchise/demandes${query}`;
  const selected = itemId ? (demo.requests.find((row) => row.id === itemId) ?? null) : null;
  const needle = (search ?? "").trim().toLocaleLowerCase();
  const owners = [...new Set(demo.requests.map((row) => row.owner))];
  const filtered = demo.requests.filter((row) => {
    if (stageFilter && stageFilter !== "all" && row.stageCode !== stageFilter) return false;
    if (ownerFilter && ownerFilter !== "all" && row.owner !== ownerFilter) return false;
    return !needle || `${row.title} ${row.owner} ${row.stage} ${row.flag}`.toLocaleLowerCase().includes(needle);
  });
  const supervision = view === "devis" ? demo.quotes : view === "missions" ? demo.missions : null;
  const paged = paginate(filtered, page);
  const pagedSupervision = supervision ? paginate(supervision, page) : null;
  const requests = paged.rows;
  const org = organizationIdFromQuery(query);
  const ar = locale === "ar";
  const supplied = demo.requests;
  // Only the stages really present: a filter never opens on an empty list.
  const stages = [...new Map(supplied.flatMap((row) => (row.stageCode ? [[row.stageCode, row.stage] as const] : [])))].sort((a, b) => a[1].localeCompare(b[1]));
  const stageCount = (codes: string[]) => supplied.filter((row) => codes.includes(row.stageCode ?? "")).length;
  const searching = stageCount(["MATCHING", "RFQ_OPEN", "QUOTES_RECEIVED", "PROVIDER_SELECTED", "RFQ_STARTED"]);
  const signed = stageCount(["CONTRACTED", "CONTRACT_SIGNED", "COMPLETED"]);
  const urgent = supplied.filter((row) => row.flag === franchiseRequestCodeLabel("HIGH", locale) || row.flag === franchiseRequestCodeLabel("URGENT", locale)).length;
  return (
    <main className="client-page">
      <Banner locale={locale} query={query} mandateName={mandateName} board={demo} />
      {selected ? null : (
        <WorkspaceFigures
          title={c.folders}
          items={[
            { id: "all", label: ar ? "طلبات في نطاقكم" : "Demandes dans votre périmètre", value: <bdi>{supplied.length}</bdi>, tone: "violet", Icon: FileText },
            { id: "searching", label: ar ? "بحث عن مقدمي خدمات" : "Recherche de prestataires", value: <bdi>{searching}</bdi>, tone: "peach", Icon: Users },
            { id: "urgent", label: ar ? "ذات أولوية" : "Prioritaires", value: <bdi>{urgent}</bdi>, tone: urgent ? "coral" : "mint", Icon: Bell },
            { id: "signed", label: ar ? "عقود موقّعة" : "Contrats signés", value: <bdi>{signed}</bdi>, tone: "mint", Icon: CheckCircle2 },
          ]}
        />
      )}
      {selected ? (
        <section className="client-card" aria-labelledby="franchise-request">
          <WorkspaceHeading id="franchise-request" Icon={FileText} title={selected.title} detail={selected.flag === "—" ? undefined : selected.flag}>
            <span className="client-status-chip" data-tone={selected.stageCode ? networkStateTone(selected.stageCode) : selected.tone}>
              {selected.stage}
            </span>
            <Link href={href} className="client-ghost-link">
              {ar ? "كل الطلبات" : "Toutes les demandes"}
            </Link>
          </WorkspaceHeading>
          <nav className="client-tabs" aria-label={selected.title}>
            {(
              [
                [null, c.openFolder],
                ["matching", c.matching],
                ["consultation", c.consult],
                ["suivi", c.follow],
              ] as const
            ).map(([key, label]) => (
              <Link key={label} href={`/${locale}/franchise/demandes/${selected.id}${key ? `/${key}` : ""}${query}`} aria-current={(view ?? null) === key ? "page" : undefined}>
                {label}
              </Link>
            ))}
          </nav>
          {view === "matching" ? (
            <FranchiseMatchingPanel locale={locale} query={query} requestId={selected.id} rows={selected.matching ?? []} />
          ) : view === "consultation" ? (
            <>
              <FranchiseFolderTimeline locale={locale} activities={selected.activities} />
              {canMutateFranchiseFolder(selected.id, demo.canWrite && Boolean(selected.rowVersion)) ? (
                <FranchiseFolderActivityForm locale={locale} organizationId={org || null} prospectId={selected.id} defaultType="NOTE" />
              ) : null}
            </>
          ) : view === "suivi" ? (
            <>
              <FranchiseFolderTimeline locale={locale} events={selected.pipelineEvents} activities={selected.activities} />
              <p>{selected.nextFollowupAt ? formatDateCasablanca(selected.nextFollowupAt, locale) : c.suiviEmpty}</p>
              {canMutateFranchiseFolder(selected.id, demo.canWrite && Boolean(selected.rowVersion)) && selected.rowVersion && selected.stageCode ? (
                <FranchiseFolderAdvanceForm locale={locale} organizationId={org || null} prospectId={selected.id} stage={selected.stageCode} rowVersion={selected.rowVersion} />
              ) : null}
            </>
          ) : (
            <RequestJourney locale={locale} stageCode={selected.stageCode ?? ""} title={c.reqJourney} />
          )}
        </section>
      ) : (
        <section className="client-card" aria-labelledby="franchise-requests">
          <WorkspaceHeading
            id="franchise-requests"
            Icon={view === "devis" ? FileText : view === "missions" ? Briefcase : FileText}
            title={view === "devis" ? c.quotes : view === "missions" ? c.missions : c.folders}
            detail={ar ? "يقرر العميل ومقدم الخدمة؛ أنتم تتابعون وتواكبون." : "Le client et le prestataire décident ; vous suivez et vous accompagnez."}
          >
            <Link href={`/${locale}/franchise/clients/inviter${query}`} className="client-cta">
              {c.inviteClient}
            </Link>
          </WorkspaceHeading>
          <nav className="client-tabs" aria-label={c.folders}>
            <Link href={`/${locale}/franchise/demandes${query}`} aria-current={view !== "devis" && view !== "missions" ? "page" : undefined}>
              {c.folders}
            </Link>
            <Link href={`/${locale}/franchise/demandes/devis${query}`} aria-current={view === "devis" ? "page" : undefined}>
              {c.quotes}
            </Link>
            <Link href={`/${locale}/franchise/demandes/missions${query}`} aria-current={view === "missions" ? "page" : undefined}>
              {c.missions}
            </Link>
          </nav>
          {supervision ? null : (
            <form action={`/${locale}/franchise/demandes`} method="get" className="ws-search" role="search">
              <ScopeInputs query={query} />
              <input type="search" name="q" defaultValue={search} placeholder={ar ? "خدمة أو عميل" : "Un service, un client"} aria-label={c.search} />
              <select name="stage" aria-label={c.allStages} defaultValue={stageFilter || "all"}>
                <option value="all">{c.allStages}</option>
                {stages.map(([code, label]) => (
                  <option key={code} value={code}>
                    {label}
                  </option>
                ))}
              </select>
              {owners.length > 1 ? (
                <select name="owner" aria-label={c.allOwners} defaultValue={ownerFilter || "all"}>
                  <option value="all">{c.allOwners}</option>
                  {owners.map((owner) => (
                    <option key={owner} value={owner}>
                      {owner}
                    </option>
                  ))}
                </select>
              ) : null}
              <button type="submit" className="client-ghost-link">
                {c.filter}
              </button>
              {needle || (stageFilter && stageFilter !== "all") || (ownerFilter && ownerFilter !== "all") ? (
                <Link href={href} className="client-text-link">
                  {c.reset}
                </Link>
              ) : null}
            </form>
          )}
          {(supervision ?? filtered).length === 0 ? (
            <p className="client-access-note">
              {supervision ? (view === "devis" ? c.emptyQuotes : c.emptyMissions) : supplied.length ? (ar ? "لا توجد نتيجة لهذه التصفية." : "Aucun résultat pour ce filtre.") : c.emptyRequests}
            </p>
          ) : (
            <div tabIndex={0} className="client-table-wrap">
              <table className="client-space-table">
                <thead>
                  <tr>
                    <th>{c.folder}</th>
                    <th>{c.stage}</th>
                    <th>{view === "devis" ? (ar ? "المبلغ" : "Montant") : view === "missions" ? (ar ? "تاريخ البدء" : "Début") : c.flag}</th>
                    <th>
                      <span className="sr-only">{c.action}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {supervision
                    ? pagedSupervision!.rows.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <strong>{row.title}</strong>
                          </td>
                          <td>
                            <span className="client-status-chip" data-tone={networkStateTone(row.status)}>
                              {networkStateLabel(row.status, locale)}
                            </span>
                          </td>
                          <td>
                            <bdi>{row.meta || (ar ? "غير مذكور" : "Non indiqué")}</bdi>
                          </td>
                          <td>
                            <Cta href={row.href} soft>
                              {c.open}
                            </Cta>
                          </td>
                        </tr>
                      ))
                    : requests.map((row) => (
                        <tr key={row.id}>
                          <td>
                            <strong>{row.title}</strong>
                            <small className="ws-cell-note">{row.owner !== c.reqTitle && row.owner !== row.title ? row.owner : `${ar ? "الطلب رقم" : "Demande n°"} ${row.id.slice(0, 6).toUpperCase()}`}</small>
                          </td>
                          <td>
                            <span className="client-status-chip" data-tone={row.stageCode ? networkStateTone(row.stageCode) : row.tone}>
                              {row.stage}
                            </span>
                          </td>
                          <td>{row.flag === "—" ? (ar ? "لا شيء يستدعي الانتباه" : "Rien à signaler") : row.flag}</td>
                          <td>
                            <Cta href={`/${locale}/franchise/demandes/${row.id}${query}`} soft>
                              {c.open}
                            </Cta>
                          </td>
                        </tr>
                      ))}
                </tbody>
              </table>
            </div>
          )}
          {pagedSupervision ? (
            <PaginationNav
              path={`/${locale}/franchise/demandes/${view}`}
              query={query}
              page={pagedSupervision.page}
              pageCount={pagedSupervision.pageCount}
              label={view === "devis" ? c.quotes : c.missions}
            />
          ) : (
            <PaginationNav
              path={`/${locale}/franchise/demandes`}
              query={filterQuery(query, { q: search, stage: stageFilter, owner: ownerFilter })}
              page={paged.page}
              pageCount={paged.pageCount}
              label={c.folders}
            />
          )}
        </section>
      )}
    </main>
  );
}

export function QualityBoard({ locale, query, mandateName, view, itemId, search, page, board, libraryId, organizationId, services }: SpaceBoardProps) {
  const c = franchiseCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  if (sourceUnavailable(demo, ["QUALITY", "CRM", "OPERATIONS"])) return <UnavailableSection locale={locale} query={query} />;
  const needle = (search ?? "").trim().toLocaleLowerCase();
  const matches = (value: string) => !needle || value.toLocaleLowerCase().includes(needle);
  const qualityPath = view ? `/${locale}/franchise/qualite/${view}` : `/${locale}/franchise/qualite`;
  const withItem = (path: string, id: string) => {
    const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
    params.set("itemId", id);
    return `${path}?${params.toString()}`;
  };
  const supervision =
    view === "anomalies"
      ? demo.anomalies
      : view === "recommandations"
        ? demo.recommendations
        : view === "opportunites"
          ? demo.opportunities
          : view === "definitions"
            ? demo.definitions
            : view === "risques"
              ? demo.risks
              : view === "incidents"
                ? demo.incidents
                : null;
  const pagedSupervision = paginate(supervision?.filter((row) => matches(`${row.title} ${networkStateLabel(row.status, locale)} ${row.meta ?? ""}`)) ?? [], page);
  const qualityQueue = view === "non-conformites" ? demo.quality.filter((row) => row.tone === "peach") : demo.quality;
  const pagedQuality = paginate(
    qualityQueue.filter((row) => matches(`${row.title} ${row.type} ${networkStateLabel(row.status, locale)}`)),
    page,
  );
  const supervisionEmpty =
    view === "anomalies"
      ? c.emptyAnomalies
      : view === "recommandations"
        ? c.emptyRecommendations
        : view === "opportunites"
          ? c.emptyOpportunities
          : view === "definitions"
            ? c.emptyDefinitions
            : view === "risques"
              ? c.emptyRisks
              : c.emptyIncidents;
  const steps = [
    { t: c.stepConsult, d: c.stepConsultLead },
    { t: c.stepExam, d: c.stepExamLead },
    { t: c.stepMotive, d: c.stepMotiveLead },
    { t: c.stepControl, d: c.stepControlLead },
  ];
  const reviewsCount = demo.quality.length;
  const nonConfCount = demo.quality.filter((row) => row.tone === "peach").length;
  const correctiveCount = demo.corrective.filter((row) => !["COMPLETED", "CANCELLED"].includes(row.status)).length;
  const lateCount = demo.corrective.filter((row) => !["COMPLETED", "CANCELLED"].includes(row.status) && row.due < (renewalCivilDate(new Date().toISOString()) ?? "")).length;
  const selectedReview =
    (itemId ? (pagedQuality.rows.find((row) => row.id === itemId) ?? demo.quality.find((row) => row.id === itemId) ?? null) : null) ?? pagedQuality.rows[0] ?? demo.quality[0] ?? null;
  const ar = locale === "ar";
  const base = `/${locale}/franchise/qualite`;
  const isModel = view === "definitions" || view === "risques" || view === "recommandations" || view === "incidents";
  // A list is offered when it holds something or is open: no tab ever leads to an empty page.
  const tabs: Array<[string | null, string, number]> = [
    [null, c.toExamine, reviewsCount],
    ["non-conformites", c.nonConformities, nonConfCount],
    ["actions", ar ? "خطط التصحيح" : "Plans correctifs", demo.corrective.length],
    ["anomalies", c.anomalies, demo.anomalies.length],
    ["opportunites", c.opportunities, demo.opportunities.length],
  ];
  const models: Array<[string, string, number]> = [
    ["definitions", c.definitions, demo.definitions.length],
    ["risques", c.risks, demo.risks.length],
    ["recommandations", c.recommendations, demo.recommendations.length],
    ["incidents", c.incidents, demo.incidents.length],
  ];
  const current = view === "revues" ? null : (view ?? null);
  const rows =
    view === "actions"
      ? demo.corrective
          .filter((row) => matches(row.title))
          .map((row) => ({
            id: row.id,
            title: row.title,
            detail: ar ? `الأجل: ${formatBoardDate(row.due, locale)}` : `Échéance : ${formatBoardDate(row.due, locale)}`,
            status: row.status,
            href: withItem(`${base}/actions`, row.id),
          }))
      : supervision
        ? pagedSupervision.rows.map((row) => ({ id: row.id, title: row.title, detail: row.meta ? networkStateLabel(row.meta, locale) : "", status: row.status, href: row.href }))
        : pagedQuality.rows.map((row) => ({ id: row.id, title: row.title, detail: `${row.type} · ${row.next}`, status: row.status, href: row.href ?? withItem(qualityPath, row.id) }));
  const emptyRows = needle ? (ar ? "لا توجد نتيجة لهذا البحث." : "Aucun résultat pour cette recherche.") : view === "actions" ? c.emptyCorrective : supervision ? supervisionEmpty : c.emptyQuality;
  const showDetail = !supervision && view !== "actions" && selectedReview !== null;
  return (
    <main className="client-page franchise-quality-page">
      <Banner locale={locale} query={query} mandateName={mandateName} board={demo} />
      <WorkspaceFigures
        title={c.reviewsDue}
        items={[
          { id: "reviews", label: c.reviewsDue, value: <bdi>{reviewsCount}</bdi>, tone: "violet", Icon: FileText, href: `${base}/revues${query}` },
          {
            id: "nonconf",
            label: c.nonConformities,
            value: <bdi>{nonConfCount}</bdi>,
            tone: nonConfCount ? "coral" : "mint",
            Icon: Bell,
            href: nonConfCount ? `${base}/non-conformites${query}` : undefined,
          },
          {
            id: "corrective",
            label: c.correctiveInProgress,
            value: <bdi>{correctiveCount}</bdi>,
            tone: "peach",
            Icon: ShieldCheck,
            href: demo.corrective.length ? `${base}/actions${query}` : undefined,
          },
          { id: "late", label: c.lateItems, value: <bdi>{lateCount}</bdi>, tone: lateCount ? "coral" : "mint", Icon: CalendarDays },
        ]}
      />
      <div className={showDetail ? "ws-split" : undefined} data-side="end">
        <section className="client-card" aria-labelledby="quality-list">
          <WorkspaceHeading
            id="quality-list"
            Icon={ShieldCheck}
            title={isModel ? (models.find(([key]) => key === view)?.[1] ?? c.qualityModels) : (tabs.find(([key]) => key === current)?.[1] ?? c.toExamine)}
            detail={isModel ? c.ruleModelsLead : c.treatLead}
          />
          <nav className="client-tabs" aria-label={c.toExamine}>
            {tabs
              .filter(([key, , count]) => key === null || count > 0 || key === current)
              .map(([key, label, count]) => (
                <Link key={label} href={`${base}${key ? `/${key}` : ""}${query}`} aria-current={current === key ? "page" : undefined}>
                  {label} <bdi>{count}</bdi>
                </Link>
              ))}
          </nav>
          {isModel ? (
            <details id="definition-form" className="ws-more scroll-mt-24" open={rows.length === 0 || view === "incidents" || undefined}>
              <summary>{view === "incidents" ? (locale === "ar" ? "معالجة حادث" : "Traiter un incident") : locale === "ar" ? "إضافة نموذج" : "Ajouter un modèle"}</summary>
              {view === "definitions" && libraryId && demo.permissions.canMaintainDefinitions ? (
                <FranchiseAnomalyDefinitionForm locale={locale} libraryId={libraryId} organizationId={organizationId || organizationIdFromQuery(query) || null} />
              ) : view === "risques" && libraryId && demo.permissions.canMaintainDefinitions ? (
                <FranchiseRiskDefinitionForm locale={locale} libraryId={libraryId} organizationId={organizationId || organizationIdFromQuery(query) || null} />
              ) : view === "recommandations" && libraryId && demo.permissions.canMaintainDefinitions ? (
                <FranchiseRecommendationDefinitionForm
                  locale={locale}
                  libraryId={libraryId}
                  organizationId={organizationId || organizationIdFromQuery(query) || null}
                  services={services ?? []}
                  anomalies={demo.definitions}
                />
              ) : view === "incidents" && demo.permissions.canInstructDisputes ? (
                <FranchiseIncidentInstructForm locale={locale} organizationId={organizationId || organizationIdFromQuery(query) || null} incidents={demo.incidents} />
              ) : (
                <p role="status" className="client-access-note">
                  {locale === "ar" ? "يلزم تفويض مكتبة نشط وصلاحية مناسبة لفتح النماذج." : "Un mandat bibliothèque actif et la permission adaptée sont requis pour ouvrir les formulaires."}
                </p>
              )}
            </details>
          ) : null}
          {(supervision ?? (view === "actions" ? demo.corrective : qualityQueue)).length > PAGE_SIZE || needle ? (
            <form action={qualityPath} method="get" className="ws-search" role="search">
              <ScopeInputs query={query} />
              <input type="search" name="q" defaultValue={search} placeholder={c.search} aria-label={c.search} />
              <button type="submit" className="client-ghost-link">
                {c.filter}
              </button>
            </form>
          ) : null}
          {rows.length === 0 ? (
            <p className="client-access-note">{emptyRows}</p>
          ) : (
            <ul className="client-feed">
              {rows.map((row) => (
                <li key={row.id} aria-current={showDetail && selectedReview?.id === row.id ? "true" : undefined}>
                  <span>
                    <strong>
                      <Link href={row.href}>{row.title}</Link>
                    </strong>
                    {row.detail ? <small>{row.detail}</small> : null}
                  </span>
                  <span className="client-status-chip" data-tone={networkStateTone(row.status)}>
                    {networkStateLabel(row.status, locale)}
                  </span>
                </li>
              ))}
            </ul>
          )}
          {view === "actions" ? null : (
            <PaginationNav
              path={qualityPath}
              query={filterQuery(query, { q: search })}
              page={supervision ? pagedSupervision.page : pagedQuality.page}
              pageCount={supervision ? pagedSupervision.pageCount : pagedQuality.pageCount}
              label={c.toExamine}
            />
          )}
        </section>
        {showDetail && selectedReview ? (
          <section className="client-card" aria-labelledby="quality-detail">
            <WorkspaceHeading id="quality-detail" Icon={FileText} tone="peach" title={c.reviewDetail} />
            <strong>{selectedReview.title}</strong>
            <dl className="ws-lines">
              <div>
                <dt>{c.type}</dt>
                <dd>{selectedReview.type}</dd>
              </div>
              <div>
                <dt>{c.nextAction}</dt>
                <dd>{selectedReview.next}</dd>
              </div>
            </dl>
            <h3>{c.requiredProofs}</h3>
            {selectedReview.evidence?.length ? (
              <ul className="client-feed">
                {selectedReview.evidence.map((reference) => (
                  <li key={reference}>
                    <bdi dir="auto">{reference}</bdi>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="client-access-note">
                {ar ? "لا تتضمن هذه القراءة إثباتات تحقق موثقة لهذا التنبيه." : "Cette lecture ne contient pas de preuves de contrôle documentées pour ce signalement."}
              </p>
            )}
            <div className="ws-actions">
              <Link className="client-cta" href={`/${locale}/franchise/messages${query}`}>
                {ar ? "المعالجة مع Matricia" : "En parler avec Matricia"}
              </Link>
            </div>
            <p className="client-access-note" role="note">
              {c.noSelf}
            </p>
          </section>
        ) : null}
      </div>
      <WorkspaceDisclosure
        id="quality-help"
        Icon={ShieldCheck}
        tone="mint"
        title={ar ? "كيف تعالج نقطة جودة" : "Comment se traite un point qualité"}
        detail={ar ? "الخطوات الأربع، وقواعد المراقبة." : "Les quatre étapes, et les règles de contrôle à préparer."}
        open={isModel}
      >
        <ol className="ws-steps">
          {steps.map((step) => (
            <li key={step.t}>
              <strong>{step.t}</strong> <span>{step.d}</span>
            </li>
          ))}
        </ol>
        <nav className="ws-actions" aria-label={c.qualityModels}>
          {models.map(([key, label, count]) => (
            <Link key={key} href={`${base}/${key}${query}`} className="client-ghost-link" aria-current={view === key ? "page" : undefined}>
              {label}
              {count > 0 ? <bdi> ({count})</bdi> : null}
            </Link>
          ))}
        </nav>
      </WorkspaceDisclosure>
    </main>
  );
}

/** The five first rows as bars; the rest is summed on one line so the total stays true. */
function ShareBars({ rows, total, locale, empty, label }: { rows: Array<{ id: string; title: string; count: number }>; total?: number | undefined; locale: Locale; empty: string; label: string }) {
  const sum = rows.reduce((acc, row) => acc + row.count, 0);
  const all = Math.max(total ?? 0, sum);
  if (all === 0) return <p className="client-access-note">{empty}</p>;
  const top = rows.slice(0, 5);
  const rest = all - top.reduce((acc, row) => acc + row.count, 0);
  const shown = rest > 0 ? [...top, { id: "rest", title: locale === "ar" ? "الباقي" : "Tous les autres", count: rest }] : top;
  const max = Math.max(...shown.map((row) => row.count), 1);
  return (
    <ul className="ws-bars" aria-label={label}>
      {shown.map((row) => (
        <li key={row.id}>
          <span>{row.title}</span>
          <strong>
            <bdi>{row.count}</bdi>
          </strong>
          <i style={{ inlineSize: `${Math.round((row.count * 100) / max)}%` }} aria-hidden />
        </li>
      ))}
    </ul>
  );
}

export function PerformanceBoard({ locale, query, mandateName, view, board }: SpaceBoardProps) {
  const withItem = (path: string, id: string) => {
    const params = new URLSearchParams(query.startsWith("?") ? query.slice(1) : query);
    params.set("itemId", id);
    return `${path}?${params.toString()}`;
  };
  const c = franchiseCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  if (sourceUnavailable(board, ["OPERATIONS"])) return <UnavailableSection locale={locale} query={query} />;
  const alertsUnavailable = sourceUnavailable(demo, ["CRM", "QUALITY"]);
  const metrics = demo.metrics;
  const requestCount = metrics?.requestCount ?? null;
  const missionDone = metrics?.completedMissions ?? null;
  // Taux affiché seulement si sa base est calculable ; la base est toujours indiquée.
  const missionTotal = metrics?.missionCount ?? null;
  const missionShare = missionDone !== null && missionTotal !== null && missionTotal > 0 ? integerShare(missionDone, missionTotal, locale) : null;
  const missionBase =
    missionShare !== null && missionDone !== null && missionTotal !== null
      ? locale === "ar"
        ? `${missionDone} من ${missionTotal} مهمة (السجل كاملا)`
        : `${missionDone} sur ${missionTotal} missions (historique complet)`
      : null;
  const conversionLabel = metrics && metrics.conversionDenominator > 0 ? integerShare(metrics.convertedRequests, metrics.conversionDenominator, locale) : "—";
  const capacityLabel = metrics && metrics.capacityProviders > 0 ? integerShare(metrics.availableProviders, metrics.capacityProviders, locale) : "—";
  const ar = locale === "ar";
  const serviceRows = (metrics?.byService ?? []).map((row) => ({ id: row.id, title: ar ? row.titleAr : row.titleFr, count: row.requests })).sort((a, b) => b.count - a.count);
  const providerRows = (metrics?.byProvider ?? []).map((row) => ({ id: row.organizationId, title: row.name, count: row.missions })).sort((a, b) => b.count - a.count);
  const base = `/${locale}/franchise/performance`;
  const missing = ar ? "غير مقاس بعد" : "Pas encore mesuré";
  const lines =
    view === "tendances"
      ? demo.quality.map((row) => ({ id: row.id, title: row.title, detail: row.next, status: row.status, href: row.href ?? withItem(`/${locale}/franchise/qualite`, row.id) }))
      : view === "reseau"
        ? demo.people.map((row) => ({
            id: row.id,
            title: row.name,
            detail: row.services,
            status: providerFolderStatus(row, locale).label,
            href: `/${locale}/franchise/fournisseurs/${row.id}${query}`,
          }))
        : view === "indicateurs"
          ? demo.corrective.map((row) => ({
              id: row.id,
              title: row.title,
              detail: ar ? `الأجل: ${formatBoardDate(row.due, locale)}` : `Échéance : ${formatBoardDate(row.due, locale)}`,
              status: row.status,
              href: withItem(`/${locale}/franchise/qualite/actions`, row.id),
            }))
          : demo.performance.map((row) => ({
              id: row.id,
              title: row.title,
              detail: ar ? `الأجل: ${formatBoardDate(row.next, locale)}` : `À atteindre le ${formatBoardDate(row.next, locale)}`,
              status: row.status,
              href: null,
            }));
  const emptyLines =
    view === "tendances" ? c.emptyQuality : view === "reseau" ? c.emptyPeople : view === "indicateurs" ? c.emptyCorrective : ar ? "لم يُحدد أي هدف بعد." : "Aucun objectif fixé pour l’instant.";
  return (
    <main className="client-page franchise-performance-page">
      <Banner locale={locale} query={query} mandateName={mandateName} board={demo} />
      <WorkspaceFigures
        title={c.perfVolume}
        items={[
          { id: "requests", label: c.perfVolume, value: <bdi>{requestCount ?? missing}</bdi>, tone: "violet", Icon: FileText, href: `/${locale}/franchise/demandes${query}` },
          {
            id: "delay",
            label: c.perfResponseDelay,
            value:
              metrics?.responseAverageSeconds == null ? (
                missing
              ) : (
                <bdi>
                  {new Intl.NumberFormat(ar ? "ar-MA" : "fr-MA", { maximumFractionDigits: 1 }).format(metrics.responseAverageSeconds / 3600)} {ar ? "س" : "h"}
                </bdi>
              ),
            tone: "peach",
            Icon: LineChart,
          },
          { id: "conversion", label: c.perfConversion, value: conversionLabel === "—" ? missing : <bdi>{conversionLabel}</bdi>, tone: "mint", Icon: ShieldCheck },
          { id: "missions", label: c.perfMissions, value: missionShare === null ? missing : <bdi>{missionShare}</bdi>, note: missionBase ?? undefined, tone: "coral", Icon: Briefcase },
          {
            id: "quality",
            label: c.perfQualityNote,
            value: metrics?.qualitySnapshot ? <bdi>{formatQualityBps(metrics.qualitySnapshot.scoreBasisPoints)}</bdi> : missing,
            tone: "mint",
            Icon: CheckCircle2,
            href: `/${locale}/franchise/qualite${query}`,
          },
          {
            id: "capacity",
            label: c.perfCapacity,
            value: capacityLabel === "—" ? missing : <bdi>{capacityLabel}</bdi>,
            note: ar ? "مهنيون متاحون" : "Professionnels disponibles",
            tone: "violet",
            Icon: Users,
          },
        ]}
      />
      <div className="ws-pair">
        <section className="client-card" aria-labelledby="perf-services">
          <WorkspaceHeading
            id="perf-services"
            Icon={LineChart}
            title={c.perfByService}
            detail={ar ? "عدد الطلبات لكل خدمة، الأكثر طلباً أولاً." : "Nombre de demandes par service, les plus demandés d’abord."}
          />
          <ShareBars rows={serviceRows} locale={locale} empty={c.emptyPerformance} label={c.perfByService} />
        </section>
        <section className="client-card" aria-labelledby="perf-alerts">
          <WorkspaceHeading id="perf-alerts" Icon={Bell} tone={demo.attention.length ? "coral" : "mint"} title={c.alerts} />
          {alertsUnavailable ? (
            <p role="status">{ar ? "التنبيهات غير متاحة حالياً. لا يمكن تأكيد عدم وجود تنبيهات." : "Alertes indisponibles pour le moment. L’absence d’alertes ne peut pas être confirmée."}</p>
          ) : demo.attention.length === 0 ? (
            <p className="client-access-note">{c.noOut}</p>
          ) : (
            <ul className="client-feed">
              {demo.attention.slice(0, 5).map((item) => (
                <li key={item.id}>
                  <span>
                    <strong>{item.title}</strong>
                  </span>
                  <Link href={item.href} className="client-ghost-link" aria-label={`${c.open} — ${item.title}`}>
                    {c.open}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
      <section className="client-card" aria-labelledby="perf-follow">
        <WorkspaceHeading id="perf-follow" Icon={CheckCircle2} tone="mint" title={ar ? "الأهداف والمتابعة" : "Objectifs et suivi"} />
        <nav className="client-tabs" aria-label={ar ? "الأهداف والمتابعة" : "Objectifs et suivi"}>
          <Link href={`${base}${query}`} aria-current={view === "tendances" || view === "reseau" || view === "indicateurs" ? undefined : "page"}>
            {c.objectives}
          </Link>
          <Link href={`${base}/indicateurs${query}`} aria-current={view === "indicateurs" ? "page" : undefined}>
            {ar ? "خطط التصحيح" : "Plans correctifs"}
          </Link>
          <Link href={`${base}/reseau${query}`} aria-current={view === "reseau" ? "page" : undefined}>
            {c.netPeople}
          </Link>
          <Link href={`${base}/tendances${query}`} aria-current={view === "tendances" ? "page" : undefined}>
            {ar ? "بلاغات الجودة" : "Signalements qualité"}
          </Link>
        </nav>
        {lines.length === 0 ? (
          <p className="client-access-note">{emptyLines}</p>
        ) : (
          <ul className="client-feed">
            {lines.map((row) => (
              <li key={row.id}>
                <span>
                  <strong>{row.href ? <Link href={row.href}>{row.title}</Link> : row.title}</strong>
                  <small>{row.detail}</small>
                </span>
                <span className="client-status-chip" data-tone={networkStateTone(row.status)}>
                  {networkStateLabel(row.status, locale)}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
      <section className="client-card" aria-labelledby="perf-providers">
        <WorkspaceHeading
          id="perf-providers"
          Icon={Users}
          tone="peach"
          title={c.perfShareTitle}
          detail={ar ? "المهنيون الأكثر إنجازاً للمهام." : "Les professionnels qui réalisent le plus de missions."}
        />
        <ShareBars rows={providerRows} total={missionTotal ?? undefined} locale={locale} empty={c.perfShareEmpty} label={c.perfShareTitle} />
      </section>
      <details className="ws-more">
        <summary>{ar ? "كيف تُحسب هذه المؤشرات" : "Comment ces indicateurs sont calculés"}</summary>
        <dl className="ws-lines">
          <div>
            <dt>{ar ? "الطلبات المسندة" : "Demandes attribuées"}</dt>
            <dd>{ar ? "الطلبات التي اختير لها مهني، من بين الطلبات المرسلة للاستشارة" : "Demandes avec un professionnel choisi, sur celles envoyées en consultation"}</dd>
          </div>
          <div>
            <dt>{ar ? "القدرة" : "Capacité"}</dt>
            <dd>{ar ? "المهنيون المتاحون، من بين الذين صرحوا بقدرتهم" : "Professionnels disponibles, sur ceux qui ont déclaré leur capacité"}</dd>
          </div>
          <div>
            <dt>{ar ? "المهام" : "Missions"}</dt>
            <dd>{ar ? "كل مهام مجالكم دون الملغاة" : "Toutes les missions de votre domaine, sans celles qui ont été annulées"}</dd>
          </div>
          {metrics?.qualitySnapshot ? (
            <div>
              <dt>{ar ? "فترة قياس الجودة" : "Période de la note de qualité"}</dt>
              <dd>
                <bdi>
                  {formatBoardDate(metrics.qualitySnapshot.periodStart, locale)} — {formatBoardDate(metrics.qualitySnapshot.periodEnd, locale)}
                </bdi>
              </dd>
            </div>
          ) : null}
          {metrics ? (
            <div>
              <dt>{ar ? "آخر تحديث" : "Mis à jour le"}</dt>
              <dd>
                <time dateTime={metrics.asOf}>{formatDateTimeCasablanca(metrics.asOf, locale)}</time>
              </dd>
            </div>
          ) : null}
        </dl>
        {metrics ? null : <p role="status">{ar ? "القياسات غير متاحة حالياً." : "Mesures indisponibles pour le moment."}</p>}
      </details>
    </main>
  );
}

export function FollowupsBoard({ locale, query, mandateName, view, page, board }: SpaceBoardProps) {
  const c = franchiseCopy(locale);
  const n = libraryCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  // Relances : uniquement les données réelles du tableau de bord, jamais la démonstration figée.
  const liveFollowups = board?.followups ?? [];
  if (sourceUnavailable(board, ["FOLLOWUPS"])) return <UnavailableSection locale={locale} query={query} />;
  const followPath = view ? `/${locale}/franchise/relances/${view}` : `/${locale}/franchise/relances`;
  const pagedFollowups = paginate(liveFollowups, page);
  const pagedJournal = paginate(demo.journal, page);
  const pipeline = view === "pipeline";
  const startOfToday = new Date();
  startOfToday.setUTCHours(0, 0, 0, 0);
  const endOfToday = new Date(startOfToday);
  endOfToday.setUTCDate(endOfToday.getUTCDate() + 1);
  const dueMs = (row: { due: string }) => {
    const ms = Date.parse(row.due);
    return Number.isFinite(ms) ? ms : null;
  };
  const stages = [
    {
      id: "overdue",
      label: c.overdue,
      tone: "peach" as const,
      rows: liveFollowups.filter((row) => {
        const ms = dueMs(row);
        return ms != null && ms < startOfToday.getTime();
      }),
    },
    {
      id: "today",
      label: c.today,
      tone: "violet" as const,
      rows: liveFollowups.filter((row) => {
        const ms = dueMs(row);
        return ms != null && ms >= startOfToday.getTime() && ms < endOfToday.getTime();
      }),
    },
    {
      id: "upcoming",
      label: c.upcoming,
      tone: "mint" as const,
      rows: liveFollowups.filter((row) => {
        const ms = dueMs(row);
        return ms != null && ms >= endOfToday.getTime();
      }),
    },
    { id: "unscheduled", label: locale === "ar" ? "بدون موعد" : "Sans échéance", tone: "sky" as const, rows: liveFollowups.filter((row) => dueMs(row) == null) },
  ];
  const overdue = stages[0]!.rows.length;
  const today = stages[1]!.rows.length;
  const upcoming = stages[2]!.rows.length;
  return (
    <main className="client-page client-stack">
      <Banner locale={locale} query={query} mandateName={mandateName} board={demo} />
      <WorkspaceFigures
        title={c.due}
        items={[
          { id: "all", label: locale === "ar" ? "الكل" : "À suivre", value: <bdi>{liveFollowups.length}</bdi>, tone: "violet", Icon: Bell },
          { id: "late", label: c.overdue, value: <bdi>{overdue}</bdi>, tone: overdue ? "coral" : "mint", Icon: Bell },
          { id: "today", label: c.today, value: <bdi>{today}</bdi>, tone: "peach", Icon: CalendarDays },
          { id: "next", label: c.upcoming, value: <bdi>{upcoming}</bdi>, tone: "mint", Icon: CalendarDays },
        ]}
      />
      <div className="franchise-toolbar">
        <Link href={`/${locale}/franchise/relances/pipeline${query}`} className="franchise-tool" data-active={pipeline ? "true" : undefined}>
          {c.pipelineView}
        </Link>
        <Link href={`/${locale}/franchise/relances${query}`} className="franchise-tool" data-active={!pipeline && view !== "historique" ? "true" : undefined}>
          {c.listView}
        </Link>
        <Link href={`/${locale}/franchise/relances/historique${query}`} className="franchise-tool" data-active={view === "historique" ? "true" : undefined}>
          {c.govHistory}
        </Link>
      </div>
      <section className={pipeline ? "franchise-pipeline-layout" : "franchise-workbench"}>
        {pipeline ? (
          <>
            <div className="franchise-kanban" aria-label={c.pipelineView}>
              {stages.map((stage) => (
                <section key={stage.id} className="franchise-kanban-col" data-tone={stage.tone}>
                  <header>
                    <strong>{stage.label}</strong>
                    <em dir="ltr">{stage.rows.length}</em>
                  </header>
                  <ul>
                    {stage.rows.length === 0 ? (
                      <li className="franchise-kanban-card franchise-kanban-empty">
                        <small className="client-access-note">{n.emptyColumn}</small>
                      </li>
                    ) : (
                      stage.rows.map((row) => (
                        <li key={`${stage.id}-${row.id}`} className="franchise-kanban-card">
                          <strong>{row.title}</strong>
                          <small>{row.action}</small>
                          <em className="client-status-chip franchise-date-chip" data-tone={row.tone}>
                            <bdi>{formatBoardDate(row.due, locale)}</bdi>
                          </em>
                          <Cta href={row.href ?? `/${locale}/franchise/fournisseurs${query}`} soft>
                            {c.open}
                          </Cta>
                        </li>
                      ))
                    )}
                  </ul>
                </section>
              ))}
            </div>
            <aside className="franchise-home-rail">
              <article className="client-card">
                <WorkspaceHeading id="franchise-section-10" Icon={CalendarDays} title={c.dailySummary} />
                <ul className="franchise-dot-list">
                  <li>
                    <span className="franchise-dot" data-tone="peach" />
                    <strong>
                      {overdue} {c.overdue}
                    </strong>
                  </li>
                  <li>
                    <span className="franchise-dot" data-tone="violet" />
                    <strong>
                      {today} {c.today}
                    </strong>
                  </li>
                  <li>
                    <span className="franchise-dot" data-tone="mint" />
                    <strong>
                      {upcoming} {c.upcoming}
                    </strong>
                  </li>
                </ul>
                <Link href={`/${locale}/franchise/digest${query}`} className="franchise-cta">
                  {c.prepareFollowups}
                </Link>
              </article>
              <article className="client-card">
                <WorkspaceHeading id="franchise-section-11" Icon={History} tone="peach" title={c.govHistory} />
                <ol className="franchise-activity">
                  {demo.journal.slice(0, 5).map((row) => (
                    <li key={row.id}>
                      <span className="franchise-dot" data-tone="violet" />
                      <span>
                        <strong>{row.doc}</strong>
                        <small>
                          {row.event} · {row.date}
                        </small>
                      </span>
                    </li>
                  ))}
                </ol>
              </article>
            </aside>
          </>
        ) : (
          <>
            <article className="client-card">
              <div tabIndex={0} className="client-table-wrap">
                {view === "historique" ? (
                  <table className="client-space-table">
                    <thead>
                      <tr>
                        <th>{c.document}</th>
                        <th>{c.govHistory}</th>
                        <th>{c.dueWhen}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedJournal.rows.length === 0 ? (
                        <tr>
                          <td colSpan={3}>{c.emptyFollowups}</td>
                        </tr>
                      ) : (
                        pagedJournal.rows.map((row) => (
                          <tr key={row.id}>
                            <td>{row.doc}</td>
                            <td>{row.event}</td>
                            <td>{row.date}</td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                ) : (
                  <table className="client-space-table">
                    <thead>
                      <tr>
                        <th>{c.profile}</th>
                        <th>{c.dueWhen}</th>
                        <th>{c.followAction}</th>
                        <th>{c.action}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagedFollowups.rows.length === 0 ? (
                        <tr>
                          <td colSpan={4}>{c.emptyFollowups}</td>
                        </tr>
                      ) : (
                        pagedFollowups.rows.map((row) => (
                          <tr key={row.id}>
                            <td>
                              <span className="franchise-row-title">
                                <span className="franchise-kpi-icon" data-tone={row.tone}>
                                  <Bell className="size-4" aria-hidden />
                                </span>
                                {row.title}
                              </span>
                            </td>
                            <td className="franchise-date-cell">
                              <span className="client-status-chip franchise-date-chip" data-tone={row.tone}>
                                <bdi>{formatBoardDate(row.due, locale)}</bdi>
                              </span>
                            </td>
                            <td>{row.action}</td>
                            <td>
                              <Cta href={row.href ?? `/${locale}/franchise/fournisseurs${query}`} soft>
                                {c.open}
                              </Cta>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                )}
              </div>
              <PaginationNav
                path={followPath}
                query={query}
                page={view === "historique" ? pagedJournal.page : pagedFollowups.page}
                pageCount={view === "historique" ? pagedJournal.pageCount : pagedFollowups.pageCount}
                label={c.due}
              />
            </article>
          </>
        )}
      </section>
    </main>
  );
}

export function GovernanceBoard({ locale, query, mandateName, view, board }: SpaceBoardProps) {
  const c = franchiseCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  if (sourceUnavailable(board, ["GOVERNANCE"])) return <UnavailableSection locale={locale} query={query} />;
  const perimetreView = view === "perimetre";
  const historiqueView = view === "historique";
  const ar = locale === "ar";
  const base = `/${locale}/franchise/gouvernance`;
  const pending = demo.decisions.filter((row) => ["PENDING", "SUBMITTED", "IN_REVIEW", "PENDING_REVIEW"].includes(row.status));
  const rows = historiqueView
    ? demo.govHistory.map((item) => ({ id: item.id, title: item.title, detail: networkStateLabel(item.actor, locale), status: null as string | null, href: null as string | null }))
    : perimetreView
      ? demo.mandates.map((row) => ({ id: row.id, title: row.title, detail: row.type, status: row.status, href: `/${locale}/franchise/perimetre${query}` }))
      : demo.decisions.map((row) => ({ id: row.id, title: row.title, detail: networkStateLabel(row.type, locale), status: row.status, href: null }));
  return (
    <main className="client-page">
      <Banner locale={locale} query={query} mandateName={mandateName} board={demo} />
      <WorkspaceFigures
        title={c.liveMandate}
        items={[
          {
            id: "library",
            label: ar ? "المكتبة المكلَّفة" : "Bibliothèque confiée",
            value: mandateName ?? c.liveMandate,
            tone: "violet",
            Icon: ShieldCheck,
            href: `/${locale}/franchise/bibliotheque${query}`,
          },
          { id: "territory", label: c.territory, value: demo.perimeter.territory, tone: "peach", Icon: MapPin, href: `/${locale}/franchise/perimetre${query}` },
          { id: "mandate", label: c.mandate, value: demo.perimeter.mandate, tone: "mint", Icon: FileText },
          {
            id: "pending",
            label: ar ? "قرارات قيد الانتظار" : "Décisions en attente",
            value: <bdi>{pending.length}</bdi>,
            note: pending.length ? (ar ? "تدرسها Matricia" : "Examen par Matricia") : ar ? "لا شيء مطلوب منكم" : "Rien à faire de votre côté",
            tone: pending.length ? "coral" : "mint",
            Icon: CheckCircle2,
          },
        ]}
      />
      <section className="client-card" id="decisions" aria-labelledby="franchise-decisions">
        <WorkspaceHeading
          id="franchise-decisions"
          Icon={ShieldCheck}
          title={c.decisions}
          detail={ar ? "ما تقرر بشأن تفويضكم، وما ينتظر القرار." : "Ce qui a été décidé sur votre mandat, et ce qui attend une décision."}
        >
          <Link href={`/${locale}/franchise/messages${query}`} className="client-ghost-link">
            {c.requestModification}
          </Link>
        </WorkspaceHeading>
        <nav className="client-tabs" aria-label={c.decisions}>
          <Link href={`${base}/approbations${query}`} aria-current={!perimetreView && !historiqueView ? "page" : undefined}>
            {ar ? "القرارات" : "Décisions"}
          </Link>
          <Link href={`${base}/perimetre${query}`} aria-current={perimetreView ? "page" : undefined}>
            {ar ? "نسخ التفويض" : "Versions du mandat"}
          </Link>
          <Link href={`${base}/historique${query}`} aria-current={historiqueView ? "page" : undefined}>
            {c.govHistory}
          </Link>
        </nav>
        {rows.length === 0 ? (
          <p className="client-access-note">{historiqueView ? c.emptyGovernanceHistory : c.emptyDecisions}</p>
        ) : (
          <ul className="client-feed">
            {rows.map((row) => (
              <li key={row.id}>
                <span>
                  <strong>{row.href ? <Link href={row.href}>{row.title}</Link> : row.title}</strong>
                  <small>{row.detail}</small>
                </span>
                {row.status ? (
                  <span className="client-status-chip" data-tone={networkStateTone(row.status)}>
                    {networkStateLabel(row.status, locale)}
                  </span>
                ) : null}
              </li>
            ))}
          </ul>
        )}
        <p className="client-access-note">{c.prepareDecLead}</p>
      </section>
    </main>
  );
}

export function FranchiseFinanceBoard({ locale, query, mandateName, view, board, libraryId, organizationId, commissions }: SpaceBoardProps & { commissions?: FranchiseCommissionShares | undefined }) {
  const c = franchiseCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  if (sourceUnavailable(demo, view === "volume" ? ["OPERATIONS"] : ["GOVERNANCE"])) return <UnavailableSection locale={locale} query={query} />;
  if (view !== "volume" && demo.financeBindingStatus === "UNAVAILABLE")
    return (
      <UnavailableSection
        locale={locale}
        query={query}
        title={locale === "ar" ? "التحقق المالي غير متاح" : "Vérification financière indisponible"}
        message={
          locale === "ar"
            ? "لم يتم تأكيد التحقق من ربط الدفاتر بالتفويض. لا يمكن استنتاج وجود رصيد أو غيابه. أعيدوا المحاولة أو اطلبوا المراجعة من الإدارة."
            : "La vérification du rattachement des livres au mandat n’est pas confirmée. Aucun solde ni absence de données ne peut être certifié. Réessayez ou demandez une revue à l’administration."
        }
      />
    );
  const bindingReview = view !== "volume" && demo.financeBindingStatus === "REVIEW_REQUIRED";
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const statements = demo.finance.filter((row) => row.kind !== "entryFee" && row.kind !== "payout" && row.title !== c.entryFee);
  const fees = demo.finance.filter((row) => row.kind === "entryFee" || row.title === c.entryFee);
  const payouts = demo.finance.filter((row) => row.kind === "payout");
  const latest = statements[0];
  const preStatements = demo.finance.filter((row) => row.kind === "preStatement");
  const rows =
    view === "volume" ? demo.volume : view === "droit-entree" ? fees : view === "paiements" ? payouts : view === "pre-releve" ? preStatements : statements.length ? statements : demo.finance;
  const empty = bindingReview
    ? locale === "ar"
      ? "يلزم التحقق من ربط الدفتر بالتفويض. لا يمكن تأكيد المبالغ غير المطابقة."
      : "Le rattachement du livre au mandat doit être rapproché. Les montants non rapprochés ne peuvent pas être certifiés."
    : view === "volume"
      ? c.emptyVolume
      : view === "droit-entree"
        ? c.emptyFinance
        : view === "paiements"
          ? c.emptyPayments
          : view === "pre-releve"
            ? c.emptyPreStatement
            : c.emptyFinance;
  const heading = view === "volume" ? c.volume : view === "droit-entree" ? c.entryFee : view === "paiements" ? c.payments : view === "pre-releve" ? c.preStatement : c.finItems;
  return (
    <main className="client-page">
      <Banner locale={locale} query={query} mandateName={mandateName} board={demo} />
      {bindingReview ? (
        <section className="client-card" role="alert">
          <h2>{locale === "ar" ? "يلزم التحقق من ربط الدفتر بالتفويض" : "Rapprochement du mandat requis"}</h2>
          <p>
            {locale === "ar"
              ? "تُعرض أدناه الكشوف المصرح بقراءتها والمتسقة فقط. لا يمكن تأكيد المجاميع أو صرف مبالغ من دفتر غير مربوط."
              : "Seuls les relevés cohérents et autorisés en lecture sont présentés ci-dessous. Les totaux et les versements d’un livre non rattaché ne peuvent pas être certifiés."}
          </p>
          <Link className="client-soft-link" href={`/${locale}/franchise/gouvernance${query}`}>
            {locale === "ar" ? "مراجعة التفويض" : "Consulter le mandat"}
          </Link>{" "}
          ·{" "}
          <Link className="client-soft-link" href={`/${locale}/franchise/messages${query}`}>
            {locale === "ar" ? "طلب المعالجة" : "Demander le rapprochement"}
          </Link>
        </section>
      ) : null}
      <WorkspaceFigures title={c.finTitle} items={[
        { id: "last", label: t("Votre part, dernier relevé", "حصتكم في آخر كشف"), value: bindingReview ? "—" : <bdi>{latest?.amount ?? "—"}</bdi>, note: latest?.amount && !bindingReview ? latest.title : t("Aucun relevé clôturé", "لا كشف مقفل"), tone: "mint", Icon: Wallet },
        { id: "statements", label: t("Relevés clôturés", "الكشوف المقفلة"), value: bindingReview ? "—" : statements.length, tone: "violet", Icon: FileText, href: `/${locale}/franchise/finance${query}` },
        { id: "payouts", label: t("Paiements reçus", "المدفوعات المستلمة"), value: bindingReview ? "—" : payouts.length, tone: "peach", Icon: Banknote, href: `/${locale}/franchise/finance/paiements${query}` },
        { id: "entry", label: c.entryFee, value: bindingReview ? "—" : <bdi>{fees[0]?.amount ?? t("Aucun", "لا يوجد")}</bdi>, note: fees[0]?.amount && !bindingReview ? fees[0].object : undefined, tone: "coral", Icon: KeyRound, href: `/${locale}/franchise/finance/droit-entree${query}` },
      ]} />
      {!view && commissions ? <CommissionSharesSection locale={locale} shares={commissions} /> : null}
      <section className="franchise-workbench">
        <article className="client-card client-stack">
          <WorkspaceHeading id="franchise-finance-list" Icon={ReceiptText} title={heading} detail={t("Chaque relevé montre les missions comptées et votre part.", "يبيّن كل كشف المهام المحتسبة وحصتكم.")} />
          <nav className="franchise-inspector-tabs" aria-label={c.finItems}>
            <Link href={`/${locale}/franchise/finance${query}`} data-active={!view ? "true" : undefined}>
              {c.statements}
            </Link>
            <Link href={`/${locale}/franchise/finance/pre-releve${query}`} data-active={view === "pre-releve" ? "true" : undefined}>
              {c.preStatement}
            </Link>
            <Link href={`/${locale}/franchise/finance/paiements${query}`} data-active={view === "paiements" ? "true" : undefined}>
              {c.payments}
            </Link>
            <Link href={`/${locale}/franchise/finance/volume${query}`} data-active={view === "volume" ? "true" : undefined}>
              {c.volume}
            </Link>
            <Link href={`/${locale}/franchise/finance/droit-entree${query}`} data-active={view === "droit-entree" ? "true" : undefined}>
              {c.entryFee}
            </Link>
          </nav>
          {view === "volume" ? (
            <>
              <div id="volume-propose" className="scroll-mt-24 space-y-3">
                <p className="client-access-note">{c.proposeVolume}</p>
                {(() => {
                  const franchiseId = new URLSearchParams(query.replace(/^\?/, "")).get("franchiseId") ?? demo.franchiseId ?? "";
                  if (!franchiseId) {
                    return <p role="status">{locale === "ar" ? "حدّدوا تفويض امتياز نشطاً قبل اقتراح شراء مجمّع." : "Sélectionnez un mandat de franchise actif avant de proposer un achat groupé."}</p>;
                  }
                  if (!demo.permissions.canProposeVolume || !libraryId) return null;
                  return (
                    <FranchiseVolumeProposeForm
                      locale={locale}
                      libraryId={libraryId}
                      franchiseId={franchiseId}
                      organizationId={organizationId || organizationIdFromQuery(query) || null}
                      skus={demo.volume.filter((row) => row.status === "ACTIVE").map((row) => ({ id: row.id, title: row.title }))}
                    />
                  );
                })()}
              </div>
              {rows.length === 0 ? (
                <p>{empty}</p>
              ) : (
                <ul className="client-feed">
                  {rows.map((row) => (
                    <li key={row.id}>
                      <span>
                        <strong>{row.title}</strong>
                        {"meta" in row && row.meta && row.meta !== row.status ? <small>{networkStateLabel(row.meta, locale)}</small> : null}
                      </span>
                      <em className="client-status-chip">{networkStateLabel(row.status, locale)}</em>
                    </li>
                  ))}
                </ul>
              )}
            </>
          ) : (
            <div tabIndex={0} className="client-table-wrap">
              <table className="client-space-table">
                <thead>
                  <tr>
                    <th>{c.document}</th>
                    <th>{c.linked}</th>
                    <th>{c.state}</th>
                    <th>{locale === "ar" ? "المبلغ" : "Montant"}</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.length === 0 ? (
                    <tr>
                      <td colSpan={4}>{empty}</td>
                    </tr>
                  ) : (
                    rows.map((row) => (
                      <tr key={row.id}>
                        <td>
                          {"href" in row && row.href ? (
                            <Link href={row.href} prefetch={false} className="client-soft-link">
                              {row.title}
                            </Link>
                          ) : (
                            row.title
                          )}
                          {"executionNotice" in row && row.executionNotice ? <small className="client-access-note">{row.executionNotice}</small> : null}
                        </td>
                        <td>{"object" in row ? row.object : "—"}</td>
                        <td>
                          <span className="client-status-chip" data-tone={"tone" in row ? row.tone : "sky"}>
                            {networkStateLabel(row.status, locale)}
                          </span>
                        </td>
                        <td>{"auth" in row ? row.auth : "—"}</td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </article>
        <article className="client-card client-stack">
          <WorkspaceHeading id="franchise-finance-help" Icon={Info} tone="peach" title={c.understand} />
          <p>{c.understandLead}</p>
          <p>{bindingReview ? empty : demo.finance.some((row) => row.amount) ? c.yourShareLead : c.noAmount}</p>
          {view === "paiements" || view === "pre-releve" ? <p className="client-access-note">{c.paymentPlatformNote}</p> : <p className="client-access-note">{c.goodToKnowLead}</p>}
        </article>
      </section>
    </main>
  );
}

export function DocumentsBoard({ locale, query, view, search, page, board }: SpaceBoardProps) {
  const c = franchiseCopy(locale);
  const n = libraryCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  if (sourceUnavailable(demo, ["OPERATIONS"])) return <UnavailableSection locale={locale} query={query} />;
  const needle = (search ?? "").trim().toLocaleLowerCase();
  const source = view === "renouvellements" ? demo.renewals : view === "verifier" ? demo.documents.filter((row) => documentNeedsReview(row.status)) : demo.documents;
  const filtered = source.filter((row) => !needle || `${row.title} ${row.owner} ${networkStateLabel(row.status, locale)}`.toLocaleLowerCase().includes(needle));
  const paged = paginate(filtered, page);
  const rows = paged.rows;
  const docsPath = view === "renouvellements" ? `/${locale}/franchise/documents/renouvellements` : `/${locale}/franchise/documents`;
  const toVerify = demo.documents.filter((row) => documentNeedsReview(row.status)).length;
  const expiring = demo.renewals.length;
  const dueDates = demo.renewals.map((row) => ("due" in row && row.due ? row.due : "")).filter(Boolean);
  const ar = locale === "ar";
  const renewalsView = view === "renouvellements";
  const incomplete = sourceUnavailable(board, renewalsView ? ["OPERATIONS"] : ["CRM", "OPERATIONS"]);
  const counted = (value: number) => <bdi>{sourceUnavailable(board, ["OPERATIONS"]) ? "—" : value}</bdi>;
  const due = renewalCalendarCounts(dueDates);
  return (
    <main className="client-page franchise-docs-page">
      <Banner locale={locale} query={query} board={demo} />
      <WorkspaceFigures
        title={n.documentsTitle}
        items={[
          { id: "all", label: c.allDocuments, value: counted(demo.documents.length), tone: "violet", Icon: FileText, href: `/${locale}/franchise/documents${query}` },
          {
            id: "review",
            label: c.toVerify,
            value: counted(toVerify),
            note: ar ? "تتحقق منها Matricia" : "Contrôle fait par Matricia",
            tone: toVerify ? "coral" : "mint",
            Icon: ShieldCheck,
            href: `/${locale}/franchise/documents${query}${query ? "&" : "?"}vue=verifier`,
          },
          {
            id: "due",
            label: c.expiringSoon,
            value: counted(expiring),
            note: ar ? `هذا الشهر: ${due.monthCount} · الشهر التالي: ${due.nextCount}` : `Ce mois : ${due.monthCount} · mois suivant : ${due.nextCount}`,
            tone: due.weekCount ? "coral" : "peach",
            Icon: CalendarDays,
            href: `/${locale}/franchise/documents/renouvellements${query}`,
          },
        ]}
      />
      <div className="ws-split" data-side="end">
        <section className="client-card" aria-labelledby="franchise-documents">
          <WorkspaceHeading
            id="franchise-documents"
            Icon={renewalsView ? CalendarDays : FileText}
            tone={renewalsView ? "peach" : "violet"}
            title={renewalsView ? n.renewals : view === "verifier" ? c.toVerify : n.documentsTitle}
            detail={
              renewalsView
                ? ar
                  ? "عقود ووثائق المهنيين، حسب تاريخ انتهائها."
                  : "Contrats et pièces de vos professionnels, avec leur date de fin."
                : ar
                  ? "يودع المهنيون الوثائق بأنفسهم، وتقتصر رؤيتها على تفويضكم."
                  : "Les professionnels déposent leurs pièces eux-mêmes. Seules celles de votre mandat apparaissent."
            }
          />
          {source.length > 0 || search ? (
            <form action={docsPath} method="get" className="ws-search" role="search">
              <ScopeInputs query={query} />
              {view === "verifier" ? <input type="hidden" name="vue" value="verifier" /> : null}
              <input type="search" name="q" defaultValue={search} placeholder={ar ? "وثيقة أو مهني" : "Un document, un professionnel"} aria-label={c.search} />
              <button type="submit" className="client-ghost-link">
                {c.searchAction}
              </button>
              {search ? (
                <Link href={`${docsPath}${filterQuery(query, { vue: view === "verifier" ? "verifier" : null })}`} className="client-text-link">
                  {c.resetFilters}
                </Link>
              ) : null}
            </form>
          ) : null}
          {rows.length === 0 ? (
            <WorkspaceEmpty
              Icon={FileText}
              title={
                incomplete
                  ? ar
                    ? "القراءة غير مكتملة؛ لا يمكن تأكيد عدم وجود عناصر."
                    : "La lecture est incomplète ; l’absence d’éléments ne peut pas être confirmée."
                  : needle
                    ? ar
                      ? "لا توجد نتيجة لهذا البحث."
                      : "Aucun résultat pour cette recherche."
                    : renewalsView
                      ? c.emptyRenewals
                      : n.noDocuments
              }
              detail={incomplete || needle ? undefined : ar ? "تظهر الوثيقة هنا بمجرد أن يودعها أحد مهنيي شبكتكم." : "Une pièce apparaît ici dès qu’un professionnel de votre réseau la dépose."}
            >
              {incomplete || needle ? null : (
                <Link href={`/${locale}/franchise/fournisseurs${query}`} className="client-ghost-link">
                  {ar ? "عرض شبكة المهنيين" : "Voir mon réseau de professionnels"}
                </Link>
              )}
            </WorkspaceEmpty>
          ) : (
            <div tabIndex={0} className="client-table-wrap">
              <table className="client-space-table">
                <thead>
                  <tr>
                    <th>{c.document}</th>
                    <th>{ar ? "المهني" : "Professionnel"}</th>
                    <th>{c.expiresOn}</th>
                    <th>{c.state}</th>
                    <th>
                      <span className="sr-only">{c.action}</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((row) => (
                    <tr key={row.id}>
                      <td>
                        <strong>{row.title}</strong>
                      </td>
                      <td>{row.owner}</td>
                      <td>{"due" in row && row.due ? formatBoardDate(row.due, locale) : ar ? "بدون تاريخ انتهاء" : "Sans date de fin"}</td>
                      <td>
                        <span className="client-status-chip" data-tone={networkStateTone(row.status)}>
                          {networkStateLabel(row.status, locale)}
                        </span>
                      </td>
                      <td>
                        <Cta href={row.href} soft>
                          {c.open}
                        </Cta>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <PaginationNav
            path={docsPath}
            query={filterQuery(query, { q: search, vue: view === "verifier" ? "verifier" : null })}
            page={paged.page}
            pageCount={paged.pageCount}
            label={n.documentsTitle}
          />
        </section>
        <section className="client-card" aria-labelledby="franchise-next-due">
          <WorkspaceHeading id="franchise-next-due" Icon={CalendarDays} tone="peach" title={c.upcomingRenewals} />
          {sourceUnavailable(board, ["OPERATIONS"]) ? (
            <p role="alert">{ar ? "مواعيد الوثائق والعقود غير متاحة مؤقتاً." : "Les échéances documentaires et contractuelles sont temporairement indisponibles."}</p>
          ) : (
            <NextDueDates locale={locale} rows={demo.renewals} />
          )}
        </section>
      </div>
    </main>
  );
}

export function MessagesBoard({ locale, query, view, search, page, board }: SpaceBoardProps) {
  const c = franchiseCopy(locale);
  const n = libraryCopy(locale);
  const demo = resolveBoard({ locale, query, board });
  if (sourceUnavailable(demo, view === "notifications" ? ["CRM", "FOLLOWUPS", "DIGEST"] : ["OPERATIONS"])) return <UnavailableSection locale={locale} query={query} />;
  const needle = (search ?? "").trim().toLocaleLowerCase();
  const filteredThreads = demo.messages.filter((row) => !needle || `${row.title} ${row.meta}`.toLocaleLowerCase().includes(needle));
  const filteredNotices = demo.notifications.filter((row) => !needle || `${row.title} ${row.meta}`.toLocaleLowerCase().includes(needle));
  const pagedThreads = paginate(filteredThreads, page);
  const pagedNotices = paginate(filteredNotices, page);
  const threads = pagedThreads.rows;
  const notices = pagedNotices.rows;
  return (
    <main className="client-page franchise-messages-page">
      <div className="franchise-section-head franchise-section-head-actions">
        <Link href={`/${locale}/franchise/notifications${query}`} className="franchise-tool">
          {c.notificationPrefs}
        </Link>
        <Link href={`/${locale}/franchise/gouvernance/historique${query}`} className="franchise-tool">
          {c.seeAuditHistory}
        </Link>
      </div>
      <div className="franchise-toolbar">
        <form action={`/${locale}/franchise/${view === "notifications" ? "notifications" : "messages"}`} method="get" className="franchise-search">
          <ScopeInputs query={query} />
          <label>
            <span className="sr-only">{c.search}</span>
            <input name="q" defaultValue={search} placeholder={c.search} />
          </label>
          <button type="submit" className="franchise-scope-chip">
            {c.searchAction}
          </button>
        </form>
        <Link href={`/${locale}/franchise/messages${query}`} className="franchise-tool franchise-tool-primary" data-active={!view || view !== "notifications" ? "true" : undefined}>
          {n.messagesTitle}
        </Link>
        <Link href={`/${locale}/franchise/notifications${query}`} className="franchise-tool" data-active={view === "notifications" ? "true" : undefined}>
          {n.notifications}
        </Link>
      </div>
      {view === "notifications" ? (
        <section className="franchise-workbench">
          <article className="client-card">
            <WorkspaceHeading id="franchise-section-12" Icon={Bell} title={n.notifications} />
            {notices.length === 0 ? (
              <p className="franchise-empty-panel">{c.emptyNotifications}</p>
            ) : (
              <ul className="client-feed">
                {notices.map((row) => (
                  <li key={row.id}>
                    <Bell className="size-4" aria-hidden />
                    <span>
                      <strong>{row.title}</strong>
                      <small>{row.meta}</small>
                    </span>
                    <Cta href={row.href} soft>
                      {c.open}
                    </Cta>
                  </li>
                ))}
              </ul>
            )}
            <PaginationNav path={`/${locale}/franchise/notifications`} query={filterQuery(query, { q: search })} page={pagedNotices.page} pageCount={pagedNotices.pageCount} label={n.notifications} />
          </article>
        </section>
      ) : (
        <section className="client-card franchise-messages-layout space-y-4">
          <h2>{c.conversations}</h2>
          <Link href={`/${locale}/franchise/messages${query}`} className="franchise-tool franchise-tool-primary">
            {c.newMessage}
          </Link>
          {threads.length === 0 ? (
            <p>{n.noMessages}</p>
          ) : (
            <ul className="client-feed">
              {threads.map((row) => (
                <li key={row.id}>
                  <span>
                    <strong>{row.title}</strong>
                    <small>{row.meta}</small>
                  </span>
                  <Cta href={row.href} soft>
                    {c.open}
                  </Cta>
                </li>
              ))}
            </ul>
          )}
          <PaginationNav path={`/${locale}/franchise/messages`} query={filterQuery(query, { q: search })} page={pagedThreads.page} pageCount={pagedThreads.pageCount} label={n.messagesTitle} />
        </section>
      )}
    </main>
  );
}
