import Link from "@/modules/shared/ui/intent-link";
import type { ReactNode } from "react";
import { Building2,CalendarClock,ClipboardList,Coins,Flag,ListTodo,Lock,MonitorSmartphone,ShieldCheck,Users } from "lucide-react";
import type { ProviderMissionDashboard } from "@/modules/provider/data/missions/model";
import { MISSION_DONE,missionProgress } from "@/modules/provider/data/missions/progress";
import { organizationDisplayName } from "@/modules/provider/data/spaces/organization-name";
import { workbenchCopy } from "@/modules/provider/data/spaces/workbench-copy";
import { queryWithWorkspace } from "@/modules/shared/lib/auth/workspace-navigation";
import { organizationDisplayLabel } from "@/modules/shared/lib/directory-presentation";
import { formatDateCasablanca } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { SignedScopePendingNotice } from "@/modules/shared/ui/signed-scope-pending-notice";
import { WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading,type WorkspaceFigure } from "@/modules/shared/ui/workspace-figures";

/** One mission: where it stands, the next thing to do, then its work (milestones, checklist, deliverables). */
export function MissionDeliveryWorkbench({ locale, query, mission, client = null, amount = null, missionsPanel }: {
  locale: Locale;
  query: string;
  mission: ProviderMissionDashboard["missions"][number];
  client?: string | null;
  /** Signed contract amount, already formatted. */
  amount?: string | null;
  missionsPanel: ReactNode;
}) {
  const ar = locale === "ar", w = workbenchCopy(locale);
  const progress = missionProgress(mission), next = progress.nextMilestone;
  const todo = {
    DELIVER: { text: ar ? "سلّموا العمل المطلوب مع إثباته." : "Déposez le livrable attendu avec sa preuve.", label: ar ? "إيداع التسليم" : "Déposer le livrable", href: `#deliverables-${mission.id}` },
    CHECKLIST: { text: ar ? "أكملوا نقاط قائمة التحقق التعاقدية." : "Terminez les points de la checklist contractuelle.", label: ar ? "فتح قائمة التحقق" : "Ouvrir la checklist", href: `#checklist-${mission.id}` },
    SUBMIT_MILESTONE: { text: ar ? "أرسلوا المرحلة إلى العميل ليصادق عليها." : "Envoyez le jalon au client pour validation.", label: ar ? "إرسال المرحلة" : "Soumettre le jalon", href: `#milestones-${mission.id}` },
    WAIT_CLIENT: { text: ar ? "تنتظرون قرار العميل." : "Le client doit donner sa réponse. Vous n’avez rien à faire.", label: null, href: null },
    NONE: { text: MISSION_DONE.has(mission.status) ? (ar ? "انتهت هذه المهمة." : "Cette mission est terminée.") : (ar ? "لا إجراء مطلوب منكم حاليا." : "Rien à faire pour l’instant."), label: null, href: null },
  }[progress.nextAction];
  const figures: WorkspaceFigure[] = [
    { id: "status", label: ar ? "حالة المهمة" : "État de la mission", value: workflowStatusLabel(mission.status, locale), ...(client ? { note: `${ar ? "العميل" : "Client"} : ${client}` } : {}), tone: "violet", Icon: ClipboardList },
    { id: "amount", label: ar ? "مبلغ العقد" : "Montant du contrat", value: amount ? <bdi dir="ltr">{amount}</bdi> : (ar ? "غير محدد" : "Non précisé"), tone: "mint", Icon: Coins },
    { id: "milestones", label: ar ? "المراحل المصادق عليها" : "Jalons validés", value: progress.milestonesTotal > 0 ? <bdi dir="ltr">{`${progress.milestonesDone} / ${progress.milestonesTotal}`}</bdi> : (ar ? "لا مراحل" : "Aucun jalon"), tone: "peach", Icon: Flag },
    { id: "next", label: ar ? "الأجل القادم" : "Prochaine échéance", value: next?.dueAt ? <time dateTime={next.dueAt}>{formatDateCasablanca(next.dueAt, locale)}</time> : (ar ? "لا أجل" : "Aucune"), ...(next ? { note: next.title } : {}), tone: "coral", Icon: CalendarClock },
  ];
  return (
    <main className="client-page client-stack provider-workbench provider-mission-delivery">
      <p className="provider-breadcrumb"><Link href={`/${locale}/sous-traitant/missions${query}`} className="client-text-link">{ar ? "العودة إلى المهام" : "Retour aux missions"}</Link></p>
      <SignedScopePendingNotice pending={mission.signedScopePending??false} locale={locale} audience="provider" contractId={mission.contractId} query={query}/>
      <WorkspaceFigures title={w.missionDeliveryTitle} items={figures} />
      <section className="client-card" aria-labelledby="mission-next-title">
        <WorkspaceHeading id="mission-next-title" Icon={ListTodo} tone="coral" title={ar ? "الإجراء التالي" : "Prochaine action"} detail={todo.text}>
          {todo.href ? <a href={todo.href} className="client-cta">{todo.label}</a> : null}
        </WorkspaceHeading>
        <nav className="ws-actions" aria-label={ar ? "روابط المهمة" : "Liens de la mission"}>
          <Link href={`/${locale}/sous-traitant/messages${query}`} className="client-ghost-link">{ar ? "مراسلة العميل" : "Écrire au client"}</Link>
          {mission.contractId ? <Link href={`/${locale}/sous-traitant/contrats/${mission.contractId}${query}`} className="client-ghost-link">{ar ? "عرض العقد" : "Voir le contrat"}</Link> : null}
        </nav>
      </section>
      <section id="livraison" aria-label={ar ? "متابعة المهمة" : "Suivi de la mission"}>
        {missionsPanel}
        {progress.deliverablesToHandOver > 0 ? <p className="client-access-note">{w.missionGoodToKnow}</p> : null}
      </section>
    </main>
  );
}

/** The company as the platform knows it, who works in it, and how the account is protected. */
export function CompanySecurityWorkbench({ locale, query, organizationName, legal = null, mfaEnabled = null, sessions = [], members = [], sessionsUnavailable = false, membersUnavailable = false, securityUnavailable = false }: {
  locale: Locale;
  query: string;
  organizationName?: string | null;
  /** Legal name and sector from the legal identity; null when unreadable. */
  legal?: { legalName: string; sector: string | null; activity: string | null } | null;
  mfaEnabled?: boolean | null;
  sessions?: readonly { id: string; label: string; lastSeen: string; isCurrent: boolean }[];
  members?: readonly { id: string; name: string; role: string }[];
  sessionsUnavailable?: boolean;
  membersUnavailable?: boolean;
  securityUnavailable?: boolean;
}) {
  const ar = locale === "ar", w = workbenchCopy(locale);
  const own = queryWithWorkspace(query, "provider"), identity = `/${locale}/sous-traitant/identite${query}`;
  const name = organizationName ? organizationDisplayName(organizationDisplayLabel(organizationName, locale)) : (ar ? "مؤسستكم" : "Votre entreprise");
  return (
    <main className="client-page client-stack provider-workbench provider-company-security">
      <WorkspaceFigures title={w.companyTitle} items={[
        { id: "team", label: ar ? "أشخاص في الفريق" : "Personnes dans l’équipe", value: membersUnavailable ? "—" : members.length, tone: "violet", Icon: Users },
        { id: "mfa", label: ar ? "رمز التحقق عند الدخول" : "Code de vérification à la connexion", value: securityUnavailable || mfaEnabled === null ? "—" : mfaEnabled ? w.mfaOn : w.mfaOff, tone: mfaEnabled ? "mint" : "coral", Icon: ShieldCheck, href: `/${locale}/securite/compte${own}` },
        { id: "sessions", label: ar ? "أجهزة متصلة" : "Appareils connectés", value: sessionsUnavailable ? "—" : sessions.length, tone: "peach", Icon: MonitorSmartphone, href: `/${locale}/securite/sessions${own}` },
      ]} />
      <div className="ws-pair">
        <article className="client-card" id="profil" aria-labelledby="company-identity-title">
          <WorkspaceHeading id="company-identity-title" Icon={Building2} title={name} detail={ar ? "تظهر هذه المعلومات على عقودكم وفواتيركم." : "Ces informations figurent sur vos contrats et vos factures."} />
          <dl className="ws-lines">
            <div><dt>{w.companyLegalName}</dt><dd>{legal?.legalName || name}</dd></div>
            <div><dt>{w.companySector}</dt><dd>{legal?.sector ?? <Link href={identity} className="client-text-link">{legal ? (ar ? "أضيفوا قطاع نشاطكم" : "Renseignez votre secteur d’activité") : (ar ? "تعذرت قراءة القطاع، افتحوا الهوية القانونية" : "Secteur illisible : ouvrez votre identité juridique")}</Link>}</dd></div>
            {legal?.activity ? <div><dt>{ar ? "النشاط" : "Activité"}</dt><dd>{legal.activity}</dd></div> : null}
          </dl>
          <Link href={identity} className="client-ghost-link">{ar ? "تعديل الهوية وجهة الاتصال المحاسبية" : "Modifier l’identité et le contact comptable"}</Link>
        </article>
        <article className="client-card" id="equipe" aria-labelledby="company-team-title">
          <WorkspaceHeading id="company-team-title" Icon={Users} tone="mint" title={ar ? "الفريق" : "L’équipe"} detail={ar ? "الأشخاص الذين يمكنهم العمل باسم المؤسسة." : "Les personnes qui peuvent agir pour l’entreprise."} />
          {membersUnavailable ? <p role="alert">{ar ? "تعذر تحميل الفريق. أعد تحميل الصفحة للمحاولة مجددا." : "Chargement de l’équipe indisponible. Rechargez la page pour réessayer."}</p>
            : members.length === 0 ? <p role="status">{ar ? "لا يوجد عضو ظاهر." : "Aucun membre visible."}</p>
            : <ul className="client-feed">{members.map((member) => <li key={member.id}><span><strong>{member.name}</strong><small>{member.role}</small></span></li>)}</ul>}
          <Link href={`/${locale}/invitations${own}`} className="client-ghost-link">{ar ? "دعوة شخص" : "Inviter une personne"}</Link>
        </article>
      </div>
      <article className="client-card" id="sessions" aria-labelledby="company-security-title">
        <WorkspaceHeading id="company-security-title" Icon={Lock} tone="coral" title={ar ? "حماية حسابي" : "Protection de mon compte"} detail={ar ? "إذا لم تعرفوا جهازا، أنهوا جلسته وغيروا كلمة المرور." : "Si vous ne reconnaissez pas un appareil, fermez sa session et changez votre mot de passe."}>
          <Link href={`/${locale}/securite/compte${own}`} className="client-ghost-link">{ar ? "إعدادات الأمان" : "Réglages de sécurité"}</Link>
        </WorkspaceHeading>
        {securityUnavailable ? <p role="alert">{ar ? "حالة حماية الحساب غير متاحة حاليا." : "État de protection du compte indisponible."}</p> : null}
        {sessionsUnavailable ? <p role="alert">{ar ? "تعذر تحميل الجلسات." : "Chargement des sessions indisponible."}</p> : sessions.length === 0 ? <p role="status">{ar ? "لا توجد جلسة نشطة." : "Aucune session active."}</p> : (
          <div className="client-table-wrap" role="region" aria-labelledby="company-security-title" tabIndex={0}>
            <table className="client-space-table">
              <thead><tr><th scope="col">{ar ? "الجهاز" : "Appareil"}</th><th scope="col">{ar ? "آخر نشاط" : "Dernière activité"}</th><th scope="col">{ar ? "الحالة" : "État"}</th></tr></thead>
              <tbody>{sessions.map((session) => <tr key={session.id}><td>{session.label}</td><td><bdi>{session.lastSeen}</bdi></td><td><span className="client-status-chip" data-tone={session.isCurrent ? "mint" : "sky"}>{session.isCurrent ? w.sessionCurrent : w.sessionActive}</span></td></tr>)}</tbody>
            </table>
          </div>
        )}
      </article>
    </main>
  );
}

/** The address names a file this company may not read, or that no longer exists. */
export function ProviderOutOfScope({ locale, query }: { locale: Locale; query: string }) {
  const w = workbenchCopy(locale);
  return (
    <main className="client-page">
      <WorkspaceEmpty Icon={Lock} title={w.outOfScope} detail={w.outOfScopeLead}><Link href={`/${locale}/sous-traitant/consultations${query}`} className="client-cta">{locale === "ar" ? "عرض طلباتي" : "Voir mes demandes"}</Link></WorkspaceEmpty>
    </main>
  );
}
