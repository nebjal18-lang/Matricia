import type { ReactNode } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { Activity,Building2,CreditCard,FlaskConical,Gavel,Inbox,ListChecks,Route,ShieldCheck,Users } from "lucide-react";
import { inferOrgType } from "@/modules/admin/data/spaces/directory";
import { presentDateOnly } from "@/modules/admin/data/spaces/present-space-row";
import { statusTone } from "@/modules/admin/data/spaces/screen-catalog";
import { fileActivityLabel, localizeStatus, organizationJourney } from "@/modules/admin/data/spaces/view-model";
import type { AdminOrganizationFiche } from "@/modules/admin/data/supervision/types";
import { formatDateCasablanca,formatDateTimeCasablanca } from "@/modules/shared/lib/format/display";
import { plural } from "@/modules/shared/lib/format/plural";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { WorkspaceDisclosure,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { FicheMembresPanel } from "./fiche-membres-panel";
import { TestAccountForm } from "./test-account-form";

/** One organisation on one page: what to do, who it is, where it stands, who works in it. */
export function OrganizationFicheBoard({
  locale,
  query,
  fiche,
  testAccount,
}: {
  locale: Locale;
  query: string;
  fiche: AdminOrganizationFiche;
  testAccount?: { isTestAccount: boolean; idempotencyKey: string } | undefined;
}) {
  const ar = locale === "ar";
  const org = fiche.organization;
  const profile = org.client_legal_profile;
  const compliance = org.client_compliance_snapshot;
  const admin = `/${locale}/administration`;
  const base = `${admin}/entreprises/${org.id}`;
  const roles = (org.role_codes ?? []).map((role) => role.toUpperCase());
  const isClient = roles.includes("CLIENT") || Boolean(compliance) || Boolean(profile);
  const isProvider = roles.includes("PROVIDER");
  // A company that only works for others has no diagnostic or request of its own.
  const journey = organizationJourney(fiche, locale)
    .filter((step) => isClient || (step.id !== "diag" && step.id !== "requests"))
    .map((step) => (step.id === "org" ? { ...step, label: ar ? "التسجيل" : "Inscription" } : step.id === "compliance" ? { ...step, label: ar ? "التحقق" : "Vérification", detail: isClient ? step.detail : org.provider_identity_verified ? (ar ? "تم" : "Faite") : ar ? "للقيام به" : "À faire" } : step));
  const verified = isClient ? journey.find((step) => step.id === "compliance")?.state === "done" : isProvider ? org.provider_identity_verified === true : true;
  const verificationHref = compliance ? `${admin}/conformite-clients/${compliance.case_id}${query}` : isProvider ? `${admin}/providers/${org.id}/identite${query}` : isClient ? `${admin}/conformite-clients${query}` : undefined;
  const offerHref = `${admin}/finance/offres?organizationId=${encodeURIComponent(org.id)}`;
  const requests = fiche.client_request_count ?? fiche.requests.length;
  const missing = isClient
    ? ([
        [profile?.legal_form, ar ? "الشكل القانوني" : "forme juridique"],
        [profile?.registered_city, ar ? "مدينة السجل" : "ville"],
        [profile?.if_number, ar ? "المعرف الضريبي" : "identifiant fiscal"],
        [profile?.rc_number, ar ? "السجل التجاري" : "registre de commerce"],
        [profile?.representative_name, ar ? "الممثل" : "représentant"],
      ] as const)
        .filter(([value]) => !value)
        .map(([, label]) => label)
    : [];
  const withoutRole = fiche.memberships.filter((member) => member.status === "ACTIVE" && member.roles.length === 0).length;
  const todo: { id: string; title: string; detail: string; href: string }[] = [];
  if (missing.length) todo.push({ id: "profile", title: ar ? "إكمال الهوية" : "Compléter l’identité", detail: `${ar ? "ناقص" : "Il manque"} : ${missing.join(", ")}`, href: `${base}/modifier${query}` });
  if (!verified && verificationHref) todo.push({ id: "verify", title: ar ? "التحقق من المؤسسة" : "Vérifier l’entreprise", detail: ar ? "قراءة الوثائق ثم القرار" : "Lire ses documents, puis décider", href: verificationHref });
  for (const action of compliance?.required_actions ?? []) todo.push({ id: action.id, title: ar ? action.label_ar : action.label_fr, detail: ar ? "نقطة مفتوحة في ملف الامتثال" : "Point ouvert dans le dossier de conformité", href: verificationHref ?? base });
  if (withoutRole)
    todo.push({
      id: "roles",
      title: ar ? "إسناد دور" : "Donner un rôle",
      detail: plural(withoutRole, locale, { one: "{n} personne n’a aucun rôle", other: "{n} personnes n’ont aucun rôle" }, { one: "شخص واحد بدون دور", two: "شخصان بدون دور", few: "{n} أشخاص بدون دور", other: "{n} شخصا بدون دور" }),
      href: "#membres",
    });
  const unknown = ar ? "غير مذكور" : "Non renseigné";
  const allFacts: readonly (readonly [string, ReactNode])[] = [
    [ar ? "الاسم القانوني" : "Raison sociale", org.legal_name],
    [ar ? "الصفة" : "Rôle sur Matricia", inferOrgType(`${org.display_name} ${org.legal_name}`, locale, org.role_codes)],
    [ar ? "الشكل القانوني" : "Forme juridique", profile?.legal_form ?? unknown],
    [ar ? "النشاط" : "Activité", profile?.activity ?? unknown],
    [ar ? "القطاع" : "Secteur", profile?.sector ?? unknown],
    [ar ? "تاريخ التأسيس" : "Créée le", presentDateOnly(profile?.incorporation_date, locale, unknown)],
    [ar ? "المدينة والبلد" : "Ville et pays", [profile?.registered_city, org.country_code === "MA" ? (ar ? "المغرب" : "Maroc") : org.country_code].filter(Boolean).join(", ")],
    [ar ? "المعرف الضريبي (IF)" : "Identifiant fiscal (IF)", profile?.if_number ? <bdi key="if">{profile.if_number}</bdi> : unknown],
    [ar ? "السجل التجاري (RC)" : "Registre de commerce (RC)", profile?.rc_number ? <bdi key="rc">{profile.rc_number}</bdi> : unknown],
    [ar ? "الممثل" : "Représentant", profile?.representative_name ?? unknown],
  ];
  // The legal profile read here belongs to clients: for the others, show what is known and where to read the rest.
  const facts = isClient ? allFacts : allFacts.filter(([, value]) => value !== unknown);
  return (
    <div className="client-page client-stack">
      <WorkspaceFigures
        title={ar ? "أرقام المؤسسة" : "Chiffres de l’entreprise"}
        items={[
          { id: "verified", label: ar ? "التحقق" : "Vérification", value: verified ? (ar ? "تم" : "Faite") : ar ? "للقيام به" : "À faire", tone: verified ? "mint" : "coral", Icon: ShieldCheck, href: verificationHref },
          ...(isClient ? [{ id: "requests", label: ar ? "الطلبات" : "Demandes", value: requests, tone: "violet" as const, Icon: Inbox }] : [{ id: "people", label: ar ? "الأشخاص" : "Personnes", value: fiche.memberships.length, tone: "violet" as const, Icon: Users }]),
          { id: "missions", label: ar ? "المهام" : "Missions", value: fiche.missions.length, tone: "peach", Icon: ListChecks },
          { id: "disputes", label: ar ? "النزاعات" : "Litiges", value: fiche.disputes.length, tone: fiche.disputes.length ? "coral" : "mint", Icon: Gavel },
        ]}
      />
      {todo.length ? (
        <section className="client-card" aria-labelledby="fiche-todo">
          <WorkspaceHeading id="fiche-todo" Icon={ListChecks} tone="coral" title={ar ? "ما يجب القيام به" : "À faire sur ce dossier"} />
          <ul className="ws-lines ws-lines--list">
            {todo.map((item) => (
              <li key={item.id}>
                <span>
                  {item.title}
                  <small>{item.detail}</small>
                </span>
                <Link href={item.href} className="admin-soft-cta">
                  {ar ? "فتح" : "Ouvrir"}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <div className="ws-columns">
        <section className="client-card" aria-labelledby="fiche-identity">
          <WorkspaceHeading id="fiche-identity" Icon={Building2} title={ar ? "الهوية" : "Identité"} />
          <dl className="ws-lines">
            {facts.map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
          {isProvider ? (
            <div className="ws-actions">
              <Link href={`${admin}/providers/${org.id}/identite${query}`} className="admin-soft-cta">
                {ar ? "قراءة هويته القانونية" : "Lire son identité légale"}
              </Link>
            </div>
          ) : null}
        </section>
        <div className="client-stack">
          <section className="client-card" aria-labelledby="fiche-journey">
            <WorkspaceHeading id="fiche-journey" Icon={Route} tone="peach" title={ar ? "أين وصلت" : "Où elle en est"} />
            <dl className="ws-lines">
              {journey.map((step) => (
                <div key={step.id}>
                  <dt>{step.label}</dt>
                  <dd>{step.detail}</dd>
                </div>
              ))}
            </dl>
          </section>
          <section className="client-card" aria-labelledby="fiche-plan">
            <WorkspaceHeading id="fiche-plan" Icon={CreditCard} tone="mint" title={ar ? "الاشتراك" : "Abonnement"} {...(fiche.subscriptions.length ? {} : { detail: ar ? "لا يوجد اشتراك حاليا." : "Aucun abonnement pour le moment." })} />
            {fiche.subscriptions.length ? (
              <ul className="ws-lines ws-lines--list">
                {fiche.subscriptions.map((item) => (
                  <li key={item.id}>
                    <span>
                      {item.current_period_end ? `${ar ? "إلى غاية" : "Jusqu’au"} ${formatDateCasablanca(item.current_period_end, locale)}` : ar ? "بدون تاريخ نهاية" : "Sans date de fin"}
                    </span>
                    <span className="client-status-chip" data-tone={statusTone(item.status)}>
                      {localizeStatus(item.status, locale)}
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
            <div className="ws-actions">
              <Link href={offerHref} className="admin-soft-cta">
                {ar ? "تدبير العرض" : "Gérer son offre"}
              </Link>
            </div>
          </section>
        </div>
      </div>
      <FicheMembresPanel locale={locale} fiche={fiche} />
      <section className="client-card" aria-labelledby="fiche-activity">
        <WorkspaceHeading id="fiche-activity" Icon={Activity} title={ar ? "آخر الأنشطة" : "Dernières activités"} {...(fiche.timeline.length ? {} : { detail: ar ? "لا يوجد نشاط مسجل بعد." : "Aucune activité pour le moment." })} />
        {fiche.timeline.length ? (
          <ul className="ws-lines ws-lines--list">
            {fiche.timeline.slice(0, 6).map((item) => (
              <li key={item.ref}>
                <span>{fileActivityLabel(item, locale)}</span>
                <span>{item.at ? <time dateTime={item.at}>{formatDateTimeCasablanca(item.at, locale)}</time> : null}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>
      {testAccount ? (
        <WorkspaceDisclosure
          Icon={FlaskConical}
          tone="peach"
          title={testAccount.isTestAccount ? (ar ? "هذا حساب اختبار" : "C’est un compte de test") : ar ? "تحديده كحساب اختبار" : "Marquer comme compte de test"}
          detail={ar ? "يخفى حساب الاختبار من القوائم." : "Un compte de test est masqué dans les listes."}
        >
          <TestAccountForm locale={locale} organizationId={org.id} {...testAccount} />
        </WorkspaceDisclosure>
      ) : null}
    </div>
  );
}
