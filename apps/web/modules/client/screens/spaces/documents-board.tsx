import Link from "@/modules/shared/ui/intent-link";
import { ArrowRight, Check, CloudUpload, FileImage, FileText, FolderOpen, ListChecks, LockKeyhole, Search, Share2, ShieldCheck, Users } from "lucide-react";
import { WorkspaceHeading,WorkspaceDisclosure } from "@/modules/shared/ui/workspace-figures";
import type { ReactNode } from "react";
import type { DocumentBoardRow, DossierKind } from "@/modules/client/data/spaces/documents-view";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { HashAwareLink } from "@/modules/shared/ui/hash-nav";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import "@/modules/client/ui/client-requests-projects.css";
import "@/modules/client/ui/client-documents-messages-finances.css";

const copy = {
  fr: {
    all: "Tous vos documents",
    count: (n: number) => (n === 1 ? "1 document correspondant" : `${n} documents correspondants`),
    search: "Rechercher dans tout le coffre",
    submit: "Rechercher",
    reset: "Effacer",
    empty: "Votre coffre est vide. Ajoutez votre premier document pour le partager ensuite avec un dossier.",
    noMatch: "Aucun document ne correspond à votre recherche.",
    access: "Accès",
    people: "Personnes habilitées",
    unlinked: "Aucun dossier lié",
    download: "Télécharger",
    replace: "Remplacer",
    noAction: "Aucune action",
    nothing: "Rien à traiter pour le moment.",
    toReplace: (n: number) => (n === 1 ? "1 autre document à remplacer dans la liste." : `${n} autres documents à remplacer dans la liste.`),
    sharing: (n: number) => (n === 1 ? "Répondre à une demande de partage" : `Répondre à ${n} demandes de partage`),
    sharingLead: "Vous pouvez accepter ou refuser.",
    reply: "Répondre",
    filters: { all: "Tous", demandes: "Demandes", missions: "Missions", contrats: "Contrats" },
    noLinked: "Aucun document de cette page n’est lié à un dossier de ce type.",
    link: "Lier un document à un dossier",
    addTitle: "Ajouter un document au coffre",
    addLead: "Choisissez son type, puis déposez votre fichier.",
  },
  ar: {
    all: "كل وثائقكم",
    count: (n: number) => (n === 1 ? "وثيقة واحدة مطابقة" : `${n} وثائق مطابقة`),
    search: "البحث في الخزنة كاملة",
    submit: "بحث",
    reset: "مسح",
    empty: "خزنتكم فارغة. أضيفوا أول وثيقة لمشاركتها بعد ذلك مع ملف.",
    noMatch: "لا توجد وثيقة مطابقة لبحثكم.",
    access: "الوصول",
    people: "الأشخاص المخوّلون",
    unlinked: "غير مرتبطة بملف",
    download: "تنزيل",
    replace: "استبدال",
    noAction: "لا إجراء",
    nothing: "لا شيء للمعالجة حالياً.",
    toReplace: (n: number) => (n === 1 ? "وثيقة أخرى للاستبدال في القائمة." : `${n} وثائق أخرى للاستبدال في القائمة.`),
    sharing: (n: number) => (n === 1 ? "الرد على طلب مشاركة" : `الرد على ${n} طلبات مشاركة`),
    sharingLead: "يمكنكم القبول أو الرفض.",
    reply: "رد",
    filters: { all: "الكل", demandes: "طلبات", missions: "مهام", contrats: "عقود" },
    noLinked: "لا توجد في هذه الصفحة وثيقة مرتبطة بملف من هذا النوع.",
    link: "ربط وثيقة بملف",
    addTitle: "إضافة وثيقة إلى الخزنة",
    addLead: "اختاروا نوعها ثم أودعوا ملفكم.",
  },
} as const;

const VISIBLE_TASKS = 3;

function DocumentIcon({ extension }: { extension: string }) {
  const image = ["JPG", "JPEG", "PNG"].includes(extension);
  return <span className="client-dc-file" data-kind={image ? "image" : extension === "PDF" ? "pdf" : "file"} aria-hidden>{image ? <FileImage className="size-5" /> : extension === "PDF" ? "PDF" : <FileText className="size-5" />}</span>;
}

function RowAction({ row, t }: { row: DocumentBoardRow; t: (typeof copy)[Locale] }) {
  if (!row.action) return <small>{t.noAction}</small>;
  const label = row.action.kind === "download" ? t.download : t.replace;
  // The file is served by an API route: a plain link, never a client-side navigation.
  return row.action.kind === "download"
    ? <a href={row.action.href} className="client-rq-open" aria-label={`${label} ${row.title}`}>{label}</a>
    : <Link href={row.action.href} className="client-rq-open" aria-label={`${label} ${row.title}`}>{label}</Link>;
}

export function DocumentsBoard({ locale, query, children, documents, total, search, filter = null, sharingRequests = 0, pages }: {
  locale: Locale;
  query: string;
  children?: ReactNode;
  organizationName?: string | null;
  documents?: DocumentBoardRow[];
  total?: number;
  search?: string | undefined;
  filter?: DossierKind | null;
  sharingRequests?: number;
  pages?: ReactNode;
}) {
  const c = spaceCopy(locale);
  const t = copy[locale];
  const rows = documents ?? [];
  const organizationId = new URLSearchParams(query.replace(/^\?/u, "")).get("organizationId");
  const toReplace = rows.filter((row) => row.action?.kind === "replace");
  const linked = rows.filter((row) => row.folder && (!filter || row.folder.kind === filter));
  const filterHref = (kind: DossierKind | null) => {
    const params = new URLSearchParams(query.replace(/^\?/u, ""));
    if (search) params.set("q", search);
    if (kind) params.set("dossier", kind);
    const suffix = params.toString();
    return `/${locale}/client/documents${suffix ? `?${suffix}` : ""}#documents-recents`;
  };
  return (
    <main className="client-page client-rq client-dc">
      <p className="client-dc-safety"><span className="client-rq-icon" data-shape="square" aria-hidden><LockKeyhole className="size-5" /></span>{c.safety}</p>
      <div className="client-dc-layout">
        <section className="client-card client-rq-list" aria-labelledby="documents-liste">
          <WorkspaceHeading id="documents-liste" Icon={FileText} title={t.all}><form method="get" role="search" className="client-rq-tools">
              {organizationId ? <input type="hidden" name="organizationId" value={organizationId} /> : null}
              <label className="client-rq-search"><Search className="size-4" aria-hidden /><span className="sr-only">{t.search}</span><input type="search" name="q" defaultValue={search} maxLength={200} placeholder={t.search} /></label>
              <button type="submit" className="client-rq-open">{t.submit}</button>
              {search ? <Link href={`/${locale}/client/documents${query}`} className="client-rq-open">{t.reset}</Link> : null}
            </form>
          </WorkspaceHeading>
          {rows.length === 0 ? <p className="client-dc-empty" role="status">{search ? t.noMatch : t.empty}</p> : (
            <>
              <table className="client-rq-table" role="table">
                <caption className="sr-only">{t.all}</caption>
                <thead role="rowgroup"><tr role="row"><th role="columnheader" scope="col">{c.docsTitle}</th><th role="columnheader" scope="col">{c.folder}</th><th role="columnheader" scope="col">{c.status}</th><th role="columnheader" scope="col">{t.access}</th><th role="columnheader" scope="col">{c.actionCol}</th></tr></thead>
                <tbody role="rowgroup">
                  {rows.map((row) => (
                    <tr role="row" key={row.id}>
                      <td role="cell"><div className="client-rq-need"><DocumentIcon extension={row.extension} /><span><strong><bdi>{row.title}</bdi></strong><small>{row.type}</small></span></div></td>
                      <td role="cell" data-label={c.folder}>{row.folder ? <Link href={row.folder.href} className="client-dc-folder"><bdi>{row.folder.label}</bdi></Link> : <small>{t.unlinked}</small>}</td>
                      <td role="cell" data-label={c.status}><span className="client-rq-chip" data-tone={row.tone}>{row.status}</span></td>
                      <td role="cell" data-label={t.access}><span className="client-dc-access"><Users className="size-4" aria-hidden />{t.people}</span></td>
                      <td role="cell"><RowAction row={row} t={t} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </>
          )}
          {total !== undefined && rows.length > 0 ? <p className="client-rq-note client-dc-count">{t.count(total)}</p> : null}
          {pages}
        </section>

        <aside className="client-dc-side">
          <section className="client-card client-pj-card" aria-labelledby="documents-a-traiter">
            <header><span className="client-rq-icon" data-tone="coral" aria-hidden><ListChecks className="size-5" /></span><div><h2 id="documents-a-traiter">{c.toHandle}</h2></div></header>
            {toReplace.length === 0 && sharingRequests === 0 ? <p className="client-dc-done"><Check className="size-4" aria-hidden />{t.nothing}</p> : (
              <ul className="client-dc-tasks">
                {sharingRequests > 0 ? <li><span className="client-rq-icon" data-shape="square" data-tone="mint" aria-hidden><Share2 className="size-5" /></span><span><strong>{t.sharing(sharingRequests)}</strong><small>{t.sharingLead}</small></span><HashAwareLink href="#autorisations-partage" className="client-rq-open">{t.reply}</HashAwareLink></li> : null}
                {toReplace.slice(0, VISIBLE_TASKS).map((row) => <li key={row.id}><DocumentIcon extension={row.extension} /><span><strong><bdi>{row.title}</bdi></strong><small>{row.status}</small></span><RowAction row={row} t={t} /></li>)}
              </ul>
            )}
            {toReplace.length > VISIBLE_TASKS ? <p className="client-rq-note">{t.toReplace(toReplace.length - VISIBLE_TASKS)}</p> : null}
          </section>
          <section className="client-card client-dc-add" aria-labelledby="documents-ajouter">
            <CloudUpload className="size-10" strokeWidth={1.5} aria-hidden />
            <h2 id="documents-ajouter">{t.addTitle}</h2>
            <p>{t.addLead}</p>
            <Link href={`/${locale}/client/onboarding${query}`} className="client-rq-compare-cta">{c.addDoc}</Link>
            <p className="client-rq-note">{c.formats}</p>
            <p className="client-dc-verified"><ShieldCheck className="size-5" aria-hidden />{c.verified}</p>
          </section>
        </aside>

        <section className="client-card client-pj-card client-dc-recent" id="documents-recents" aria-labelledby="documents-recents-titre">
          <header>
            <span className="client-rq-icon" data-shape="square" aria-hidden><FolderOpen className="size-5" /></span>
            <div><h2 id="documents-recents-titre">{c.recent}</h2></div>
            {children ? <HashAwareLink href="#acces-documents" className="client-dc-more">{t.link}<ArrowRight className="size-4 rtl:rotate-180" aria-hidden /></HashAwareLink> : null}
          </header>
          <nav className="client-dc-tabs" aria-label={c.recent}>
            {([null, "demandes", "missions", "contrats"] as const).map((kind) => <Link key={kind ?? "all"} href={filterHref(kind)} scroll={false} aria-current={filter === kind ? "page" : undefined}>{t.filters[kind ?? "all"]}</Link>)}
          </nav>
          {linked.length === 0 ? <p className="client-dc-empty">{t.noLinked}</p> : (
            <ul className="client-dc-tasks">
              {linked.map((row) => <li key={row.id}><DocumentIcon extension={row.extension} /><span><strong><bdi>{row.title}</bdi></strong><small><bdi>{row.folder!.label}</bdi></small></span><span className="client-rq-chip" data-tone={row.tone}>{row.status}</span><Link href={row.folder!.href} className="client-rq-open">{c.openTheFolder}</Link></li>)}
            </ul>
          )}
        </section>
      </div>
      {children ? <WorkspaceDisclosure className="client-ops" id="acces-documents" Icon={FolderOpen} tone="violet" title={c.opsDocs} detail={locale === "ar" ? "إيداع ملف واختيار من يمكنه قراءته." : "Déposer un fichier et choisir qui peut le lire."}>{children}</WorkspaceDisclosure> : null}
    </main>
  );
}
