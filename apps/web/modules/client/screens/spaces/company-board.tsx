import Link from "@/modules/shared/ui/intent-link";
import { BellRing, Building2, ChevronRight, FileText, Globe, Info, Lock, MapPin, Monitor, Pencil, Phone, Plus, Send, Settings, ShieldCheck, Tag, UserRound, UsersRound, Briefcase, Hash } from "lucide-react";
import type { ReactNode } from "react";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { CompanyFooter } from "./company-footer";
import "@/modules/client/ui/client-requests-projects.css";
import "@/modules/client/ui/client-documents-messages-finances.css";
import "@/modules/client/ui/client-diagnostics-company.css";

const copy = {
  fr: {
    missing: "À compléter",
    ice: "ICE",
    incomplete: "Votre fiche n’est pas complète. Ces informations servent à préparer vos contrats et vos demandes.",
    unavailable: "La fiche détaillée est momentanément indisponible. Réessayez dans un instant.",
    restricted: "La fiche détaillée est visible par le propriétaire et les administrateurs de l’entreprise.",
    security: { account: "Gérer votre mot de passe et la double vérification", sessions: "Consulter et fermer vos sessions", notifications: "Choisir vos alertes", data: "Demander une copie ou une correction de vos données" },
    you: "Vous", member: "Membre de l’organisation", noRole: "Aucun rôle actif",
    others: (count: number) => count === 1 ? "Voir l’autre personne" : `Voir les ${count} autres personnes`,
    peopleFailed: "La liste des personnes est momentanément indisponible.",
    privacy: "Les accès sont vérifiés selon les autorisations de votre entreprise. Les noms des autres membres ne sont pas affichés ici.",
    languageLead: "La langue d’affichage de votre espace",
    commLead: "Projets, documents, demandes : décidez de ce que vous recevez",
    another: "Une autre entreprise ?",
    anotherLead: "Rattachez-vous à une entreprise déjà inscrite ou créez-en une nouvelle.",
  },
  ar: {
    missing: "للاستكمال",
    ice: "المعرف الموحد للمقاولة",
    incomplete: "ملفكم غير مكتمل. تُستعمل هذه المعلومات لإعداد عقودكم وطلباتكم.",
    unavailable: "الملف المفصل غير متاح مؤقتاً. حاولوا بعد قليل.",
    restricted: "الملف المفصل متاح لمالك المؤسسة ومديريها.",
    security: { account: "إدارة كلمة المرور والتحقق المزدوج", sessions: "الاطلاع على جلساتكم وإغلاقها", notifications: "اختيار تنبيهاتكم", data: "طلب نسخة من بياناتكم أو تصحيحها" },
    you: "أنتم", member: "عضو في المؤسسة", noRole: "لا يوجد دور نشط",
    others: (count: number) => `عرض الأشخاص الآخرين (${count})`,
    peopleFailed: "قائمة الأشخاص غير متاحة مؤقتاً.",
    privacy: "تُراجع صلاحيات الوصول حسب تراخيص مؤسستكم. لا تظهر أسماء الأعضاء الآخرين هنا.",
    languageLead: "لغة عرض فضائكم",
    commLead: "المشاريع والوثائق والطلبات: قرروا ما تتوصلون به",
    another: "مؤسسة أخرى؟",
    anotherLead: "انضموا إلى مؤسسة مسجلة أو أنشئوا مؤسسة جديدة.",
  },
} as const;

/** Enough for most companies; the full list is on the access page. */
const SHOWN = 4;
const TONES = ["violet", "coral", "mint", "sky"] as const;

export type CompanyFile = { legalName: string; ice: string | null; activity: string | null; address: string | null; phone: string | null; email: string | null };
export type CompanyMember = { id: string; isCurrentUser: boolean; status: string; active: boolean; roles: string[] };

export function CompanyBoard({ locale, query, organizationName, file, profileHref, members, userEmail = null, languageHrefs, children }: {
  locale: Locale;
  query: string;
  organizationName: string;
  /** "restricted": this person may not read the legal file. "unavailable": reading it failed. "none": this space has no client file. */
  file: CompanyFile | "restricted" | "unavailable" | "none";
  /** Only for people allowed to complete the file. */
  profileHref?: string | undefined;
  members: CompanyMember[] | null;
  userEmail?: string | null;
  languageHrefs: Record<Locale, string>;
  /** The form that creates another company. */
  children?: ReactNode;
}) {
  const c = spaceCopy(locale);
  const t = copy[locale];
  const known = typeof file === "string" ? null : file;
  const contacts = known ? [known.phone, known.email].filter((value) => value !== null) : [];
  const facts = known ? [
    { id: "legal", Icon: FileText, label: c.legalName, values: [known.legalName] },
    { id: "address", Icon: MapPin, label: c.address, values: known.address ? [known.address] : [] },
    { id: "activity", Icon: Briefcase, label: c.orgActivity, values: known.activity ? [known.activity] : [] },
    { id: "contacts", Icon: Phone, label: c.contacts, values: contacts, ltr: true },
    { id: "display", Icon: Tag, label: c.orgDisplayName, values: [organizationName] },
    { id: "ice", Icon: Hash, label: t.ice, values: known.ice ? [known.ice] : [], ltr: true },
  ] : [{ id: "display", Icon: Tag, label: c.orgDisplayName, values: [organizationName] }];
  const incomplete = facts.some((fact) => fact.values.length === 0);
  const security = [
    { id: "account", Icon: Lock, label: c.accountSec, href: `/${locale}/securite/compte${query}` },
    { id: "sessions", Icon: Monitor, label: c.sessions, href: `/${locale}/securite/sessions${query}` },
    { id: "notifications", Icon: BellRing, label: c.notif, href: `/${locale}/notifications${query}` },
    { id: "data", Icon: FileText, label: c.dataRequests, href: `/${locale}/confidentialite/demandes` },
  ] as const;
  const rolesHref = `/${locale}/organisation/roles${query}`;
  const others = Math.max(0, (members?.length ?? 0) - SHOWN);
  return (
    <main className="client-page client-rq client-co" data-client-layout="company">
      <div className="client-co-grid">
        <section className="client-card client-pj-card" aria-labelledby="company-info">
          <header>
            <span className="client-rq-icon" aria-hidden><Building2 className="size-5" /></span>
            <div><h2 id="company-info">{c.orgInfo}</h2></div>
            {profileHref ? <Link href={profileHref} className="client-rq-open" aria-label={`${c.modify} : ${c.orgInfo}`}><Pencil className="size-4" aria-hidden />{c.modify}</Link> : null}
          </header>
          <dl className="client-co-facts">
            {facts.map((fact) => (
              <div key={fact.id}>
                <dt><fact.Icon className="size-5" aria-hidden />{fact.label}</dt>
                {fact.values.length ? fact.values.map((value) => <dd key={value}>{"ltr" in fact ? <bdi dir="ltr">{value}</bdi> : value}</dd>) : <dd data-missing>{t.missing}</dd>}
              </div>
            ))}
          </dl>
          {file === "unavailable" ? <p className="client-dc-info" role="alert"><Info className="size-4" aria-hidden />{t.unavailable}</p> : null}
          {file === "restricted" ? <p className="client-dc-info"><Info className="size-4" aria-hidden />{t.restricted}</p> : null}
          {known && incomplete ? <p className="client-dc-info"><Info className="size-4" aria-hidden />{t.incomplete}</p> : null}
        </section>

        <section className="client-card client-pj-card" aria-labelledby="company-security">
          <header><span className="client-rq-icon" data-tone="sky" aria-hidden><ShieldCheck className="size-5" /></span><div><h2 id="company-security">{c.security}</h2></div></header>
          <ul className="client-co-rows">
            {security.map(({ id, Icon, label, href }) => <li key={id}><Link href={href}><Icon className="size-5" aria-hidden /><span><strong>{label}</strong><small>{t.security[id]}</small></span><ChevronRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>)}
          </ul>
        </section>

        <section className="client-card client-pj-card" aria-labelledby="company-people">
          <header>
            <span className="client-rq-icon" data-tone="coral" aria-hidden><UsersRound className="size-5" /></span>
            <div><h2 id="company-people">{c.people}</h2></div>
            <div className="client-co-people-actions">
              <Link href={rolesHref} className="client-rq-open"><Settings className="size-4" aria-hidden />{c.manageAccess}</Link>
              <Link href={`/${locale}/invitations`} className="client-rq-open" data-solid><Plus className="size-4" aria-hidden />{c.invite}</Link>
            </div>
          </header>
          {members ? (
            <ul className="client-co-people">
              {members.slice(0, SHOWN).map((member, index) => (
                <li key={member.id}>
                  <span className="client-rq-icon" data-tone={TONES[index % TONES.length]} aria-hidden><UserRound className="size-5" /></span>
                  <span><strong>{member.isCurrentUser ? t.you : t.member}</strong>{member.isCurrentUser && userEmail ? <small><bdi dir="ltr">{userEmail}</bdi></small> : member.active ? null : <small>{member.status}</small>}</span>
                  <span className="client-co-roles">{(member.roles.length ? member.roles : [t.noRole]).map((role) => <span key={role} className="client-rq-chip" data-tone={member.roles.length ? TONES[index % TONES.length]!.replace("coral", "peach") : undefined}>{role}</span>)}</span>
                </li>
              ))}
            </ul>
          ) : <p className="client-dc-empty" role="alert">{t.peopleFailed}</p>}
          {others ? <p className="client-pj-links"><Link href={`${rolesHref}#roles`}>{t.others(others)}<ChevronRight className="size-4 rtl:rotate-180" aria-hidden /></Link></p> : null}
          <p className="client-dc-info"><Info className="size-4" aria-hidden />{t.privacy}</p>
        </section>

        <section className="client-card client-pj-card" aria-labelledby="company-preferences">
          <header><span className="client-rq-icon" data-tone="mint" aria-hidden><Settings className="size-5" /></span><div><h2 id="company-preferences">{c.prefs}</h2></div></header>
          <div className="client-co-language">
            <Globe className="size-5" aria-hidden />
            <span><strong id="company-language">{c.language}</strong><small>{t.languageLead}</small></span>
            <nav aria-labelledby="company-language">
              {(["fr", "ar"] as const).map((item) => <Link key={item} href={languageHrefs[item]} hrefLang={item} lang={item} aria-current={item === locale ? "true" : undefined}>{item === "fr" ? "Français" : "العربية"}</Link>)}
            </nav>
          </div>
          <ul className="client-co-rows">
            <li><Link href={`/${locale}/notifications${query}`}><Send className="size-5" aria-hidden /><span><strong>{c.commPrefs}</strong><small>{t.commLead}</small></span><ChevronRight className="size-4 rtl:rotate-180" aria-hidden /></Link></li>
          </ul>
        </section>
      </div>
      <section className="client-card client-co-another" aria-labelledby="company-another">
        <div><h2 id="company-another">{t.another}</h2><p className="client-fi-text">{t.anotherLead}</p></div>
        <Link href={`/${locale}/organisation/rattachements${query}`} className="client-rq-open">{c.joinBusiness}</Link>
        {children}
      </section>
      <CompanyFooter locale={locale} query={query} />
    </main>
  );
}
