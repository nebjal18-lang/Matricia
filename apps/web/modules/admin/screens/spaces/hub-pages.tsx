import Link from "@/modules/shared/ui/intent-link";
import { AlertTriangle,BriefcaseBusiness,Building2,ClipboardList,FileText,Footprints,FolderOpen,Handshake,MapPin,Stethoscope,type LucideIcon } from "lucide-react";
import { filmHubChain,parcoursDossierChain } from "@/modules/admin/data/spaces/admin-film";
import { adminDirectoryGroup } from "@/modules/admin/data/spaces/directory";
import type { HubMetrics } from "@/modules/admin/data/spaces/hub-metrics";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceFigures,WorkspaceHeading,type WorkspaceTone } from "@/modules/shared/ui/workspace-figures";

/** Look and destination of each figure: a number the reader can act on opens its list. */
const FIGURES: Readonly<Record<string, readonly [LucideIcon, WorkspaceTone, string]>> = {
  clients: [Building2, "violet", "clients"], providers: [Handshake, "mint", "providers"], franchises: [MapPin, "peach", "franchises"], pending: [AlertTriangle, "coral", "entreprises"],
  diag: [Stethoscope, "peach", "diagnostics"], requests: [ClipboardList, "violet", "demandes"], quotes: [FileText, "coral", "devis"], missions: [BriefcaseBusiness, "mint", "missions"],
};

const copy = {
  fr: {
    figures: "Chiffres clés", open: "Ouvrir", entry: "Entrée dans le réseau", entryLead: "Quatre étapes, dans l’ordre : la franchise, ses invités, puis la vérification de chacun.",
    directories: "Annuaires et accès", directoriesLead: "Retrouver une entreprise ou une personne, et ce qu’elle a le droit de faire.",
    journey: "Parcours commercial, étapes 1 à 11", journeyLead: "De la préparation de la plateforme jusqu’à l’argent. Chaque étape ouvre sa liste.",
    dossier: "À l’intérieur d’un dossier", dossierLead: "Le chemin d’un client, de son diagnostic à un litige éventuel.",
  },
  ar: {
    figures: "الأرقام الأساسية", open: "فتح", entry: "الدخول إلى الشبكة", entryLead: "أربع خطوات بالترتيب: الامتياز، ثم مدعووه، ثم التحقق من كل واحد.",
    directories: "الأدلة والصلاحيات", directoriesLead: "العثور على مؤسسة أو شخص، وما يحق له فعله.",
    journey: "المسار التجاري من 1 إلى 11", journeyLead: "من تجهيز المنصة إلى المال. كل خطوة تفتح قائمتها.",
    dossier: "داخل الملف", dossierLead: "طريق العميل من التشخيص إلى نزاع محتمل.",
  },
} as const;

const ENTRY = {
  fr: [["candidatures-franchise", "Candidatures franchise", "Lire les dossiers et valider les mandats."], ["invitations-reseau", "Invitations réseau", "Suivre les invitations envoyées par les franchisés."], ["conformite-clients", "Conformité clients", "Vérifier l’identité et les justificatifs des clients."], ["qualification", "Qualification des sous-traitants", "Décider quels services chacun peut réaliser."]],
  ar: [["candidatures-franchise", "ترشيحات الامتياز", "دراسة الملفات واعتماد التفويضات."], ["invitations-reseau", "دعوات الشبكة", "تتبع الدعوات المرسلة من أصحاب الامتياز."], ["conformite-clients", "امتثال العملاء", "التحقق من هوية العملاء ووثائقهم."], ["qualification", "تأهيل مقدمي الخدمات", "تحديد الخدمات التي يمكن لكل واحد إنجازها."]],
} as const;

type HubProps = { locale: Locale; query: string; metrics: HubMetrics | null };

function Figures({ locale, query, metrics }: HubProps) {
  if (!metrics) return null;
  return (
    <WorkspaceFigures title={copy[locale].figures} items={metrics.kpis.map((item) => {
      const [Icon, tone, path] = FIGURES[item.id] ?? [FolderOpen, "violet" as const, null];
      return { id: item.id, label: item.label, value: item.value, tone, Icon, ...(path ? { href: `/${locale}/administration/${path}${query}` } : {}) };
    })} />
  );
}

function LinkCard({ href, title, text, open }: { href: string; title: string; text: string; open: string }) {
  return (
    <li>
      <h3>{title}</h3>
      <p>{text}</p>
      <div className="ws-actions"><Link href={href} className="client-ghost-link" aria-label={`${open} : ${title}`}>{open}</Link></div>
    </li>
  );
}

/** « Entreprises et accès »: how a company enters the network, then where to find anyone in it. */
export function ActorsHub(props: HubProps) {
  const { locale, query } = props, c = copy[locale];
  return (
    <div className="client-page">
      <Figures {...props} />
      <section className="client-card" aria-labelledby="actors-entry">
        <WorkspaceHeading id="actors-entry" Icon={Footprints} tone="peach" title={c.entry} detail={c.entryLead} />
        <ol className="ws-cards">{ENTRY[locale].map(([path, title, text], index) => <LinkCard key={path} href={`/${locale}/administration/${path}${query}`} title={`${index + 1}. ${title}`} text={text} open={c.open} />)}</ol>
      </section>
      <section className="client-card" aria-labelledby="actors-directories">
        <WorkspaceHeading id="actors-directories" Icon={FolderOpen} title={c.directories} detail={c.directoriesLead} />
        <ul className="ws-cards">{(adminDirectoryGroup(locale, query, "actors")?.links ?? []).filter((item) => !ENTRY[locale].some(([path]) => item.href.includes(`/administration/${path}`))).map((item) => <LinkCard key={item.href} href={item.href} title={item.label} text={item.summary} open={c.open} />)}</ul>
      </section>
    </div>
  );
}

/** « Parcours et dossiers »: the eleven steps of the business, then the path of one file. */
export function JourneyHub(props: HubProps) {
  const { locale, query } = props, c = copy[locale];
  return (
    <div className="client-page">
      <Figures {...props} />
      <section className="client-card" aria-labelledby="journey-steps">
        <WorkspaceHeading id="journey-steps" Icon={Footprints} tone="peach" title={c.journey} detail={c.journeyLead} />
        <ol className="ws-cards">{filmHubChain(locale).map((step) => <LinkCard key={step.id} href={`/${locale}/administration/${step.hrefSuffix}${query}`} title={step.label} text={step.lead} open={c.open} />)}</ol>
      </section>
      <section className="client-card" aria-labelledby="journey-dossier">
        <WorkspaceHeading id="journey-dossier" Icon={FolderOpen} title={c.dossier} detail={c.dossierLead} />
        <nav className="client-tabs" aria-label={c.dossier}>{parcoursDossierChain(locale).map((step) => <Link key={step.id} href={`/${locale}/administration/${step.hrefSuffix}${query}`}>{step.label}</Link>)}</nav>
      </section>
    </div>
  );
}
