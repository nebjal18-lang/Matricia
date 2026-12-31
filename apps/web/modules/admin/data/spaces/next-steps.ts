import type { AdminSupervisionDashboard } from "@/modules/admin/data/supervision/types";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import type { AdminSpaceId } from "./admin-nav";
import { isOperationalFixtureName,presentDateOnly,presentOrgName,presentPersonPair } from "./present-space-row";
import { spaceHref } from "./screen-catalog";

export type NextStepCandidate = { id: string; label: string; detail: string; status: string; href: string };
type Row = { id: string; title: string; status: string; href: string; cells?: readonly string[]; fixture?: boolean };

const CLOSED = /ARCHIVED|DISABLED|SUSPENDED|RETIRED|CANCELLED|CLOSED|COMPLETED|TERMINATED|REJECTED|EXPIRED|WITHDRAWN|ABANDONED/i;

/** Records whose next step is still missing. The supervisor follows them; the parties act in their own space. */
export function nextStepCandidates(locale: Locale, query: string, space: AdminSpaceId, dash: AdminSupervisionDashboard | null | undefined, rows: readonly Row[] = []): NextStepCandidate[] {
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const test = (...names: Array<string | null | undefined>) => isOperationalFixtureName(dash?.testAccounts, ...names);
  const organization = (id: string) => `/${locale}/administration/entreprises/${id}${query}`;
  const since = (date: string | null | undefined) => (date ? t(`Depuis le ${presentDateOnly(date, locale)}`, `منذ ${presentDateOnly(date, locale)}`) : "—");
  const pair = (item: { client_name: string; provider_name: string }) => presentPersonPair(item.client_name, item.provider_name, locale);
  const needOf = (item: AdminSupervisionDashboard["requests"][number]) =>
    (locale === "ar" ? item.title_ar?.trim() || item.title_fr?.trim() : item.title_fr?.trim() || item.title_ar?.trim()) || t("Demande de service", "طلب خدمة");

  if (!dash && ["diagnostics", "demandes", "matching", "devis", "contrats", "avenants", "missions", "jalons", "litiges"].includes(space)) return [];
  switch (space) {
    case "diagnostics":
    case "demandes": {
      const served = new Set((space === "diagnostics" ? dash!.diagnostics : dash!.requests).map((item) => item.organization_id));
      return (dash!.organizations ?? [])
        .filter((item) => (item.role_codes ?? []).includes("CLIENT") && !CLOSED.test(item.status) && !served.has(item.id) && !test(item.display_name))
        .map((item) => ({ id: item.id, label: item.display_name, detail: t(`Client ${since(item.created_at).toLowerCase()}`, `عميل ${since(item.created_at)}`), status: item.status, href: organization(item.id) }));
    }
    case "matching":
      return dash!.requests
        .filter((item) => item.matching_runs === 0 && item.rfq_count === 0 && !CLOSED.test(item.status) && !test(item.organization_name))
        .map((item) => ({ id: item.id, label: `${presentOrgName(item.organization_name, locale)} · ${needOf(item)}`, detail: since(item.created_at), status: item.status, href: spaceHref(locale, "demandes", query, item.id) }));
    case "devis":
      return dash!.requests
        .filter((item) => item.rfq_count > 0 && item.quote_count === 0 && !CLOSED.test(item.status) && !test(item.organization_name))
        .map((item) => ({ id: item.id, label: `${presentOrgName(item.organization_name, locale)} · ${needOf(item)}`, detail: t(`${item.rfq_count} consultation${item.rfq_count > 1 ? "s" : ""} envoyée${item.rfq_count > 1 ? "s" : ""}, aucune réponse`, `${item.rfq_count} استشارة مرسلة، دون رد`), status: item.status, href: spaceHref(locale, "demandes", query, item.id) }));
    case "contrats": {
      const signed = new Set(dash!.contracts.map((item) => `${item.client_name}|${item.provider_name}`));
      return dash!.quotes
        .filter((item) => item.status === "SELECTED" && !signed.has(`${item.client_name}|${item.provider_name}`) && !test(item.client_name, item.provider_name))
        .map((item) => ({ id: item.id, label: pair(item), detail: since(item.updated_at), status: item.status, href: spaceHref(locale, "devis", query, item.id) }));
    }
    case "avenants":
      return dash!.contracts
        .filter((item) => item.status === "ACTIVE" && !test(item.client_name, item.provider_name))
        .map((item) => ({ id: item.id, label: pair(item), detail: t(`Contrat version ${item.current_version}`, `العقد نسخة ${item.current_version}`), status: item.status, href: spaceHref(locale, "contrats", query, item.id) }));
    case "missions":
      return dash!.contracts
        .filter((item) => item.status === "ACTIVE" && !item.mission_id && !test(item.client_name, item.provider_name))
        .map((item) => ({ id: item.id, label: pair(item), detail: t("Contrat actif, mission non créée", "عقد نشط دون مهمة"), status: item.status, href: spaceHref(locale, "contrats", query, item.id) }));
    case "jalons":
      return dash!.missions
        .filter((item) => item.milestone_count === 0 && !CLOSED.test(item.status) && !test(item.client_name, item.provider_name))
        .map((item) => ({ id: item.id, label: pair(item), detail: since(item.updated_at), status: item.status, href: spaceHref(locale, "missions", query, item.id) }));
    case "litiges":
      return dash!.missions
        .filter((item) => !CLOSED.test(item.status) && !test(item.client_name, item.provider_name))
        .map((item) => ({ id: item.id, label: pair(item), detail: since(item.updated_at), status: item.status, href: spaceHref(locale, "missions", query, item.id) }));
    default:
      return rows.filter((row) => !row.fixture).map((row) => ({ id: row.id, label: row.title, detail: (row.cells ?? []).filter((cell) => cell && cell !== "—" && cell !== row.title && cell !== row.status).slice(0, 2).join(" · "), status: row.status, href: row.href }));
  }
}

export type NextStepCopy = { who: string; admin: string; list: string; empty: string; pathways: Array<{ href: string; label: string; primary?: boolean }> };

/** Who acts, what the administration does meanwhile, and what the list below holds. */
export function nextStepCopy(locale: Locale, query: string, space: AdminSpaceId): NextStepCopy {
  const t = (fr: string, ar: string) => (locale === "ar" ? ar : fr);
  const admin = (path: string) => `/${locale}/administration/${path}${query}`;
  const applications = { href: admin("candidatures-franchise"), label: t("Ouvrir les candidatures franchise", "فتح ترشيحات الامتياز") };
  const copy: Partial<Record<AdminSpaceId, NextStepCopy>> = {
    diagnostics: {
      who: t("Le client lance lui-même son diagnostic, dans son espace.", "يطلق العميل تشخيصه بنفسه من مساحته."),
      admin: t("Vous repérez les clients qui n’en ont pas encore et vous suivez leur dossier.", "ترصدون العملاء الذين لم يجروه بعد وتتابعون ملفهم."),
      list: t("Clients sans diagnostic", "عملاء دون تشخيص"), empty: t("Tous les clients actifs ont un diagnostic.", "لكل العملاء النشطين تشخيص."), pathways: [],
    },
    demandes: {
      who: t("Le client dépose sa demande, dans son espace.", "يودع العميل طلبه من مساحته."),
      admin: t("Vous repérez les clients qui n’ont rien demandé et vous vérifiez leur dossier.", "ترصدون العملاء الذين لم يقدموا أي طلب وتراجعون ملفهم."),
      list: t("Clients sans demande", "عملاء دون طلب"), empty: t("Tous les clients actifs ont déjà une demande.", "لكل العملاء النشطين طلب."), pathways: [],
    },
    matching: {
      who: t("La recherche de prestataires démarre quand le client soumet sa demande.", "يبدأ البحث عن مقدمي الخدمة عندما يقدم العميل طلبه."),
      admin: t("Vous suivez les demandes pour lesquelles aucune recherche n’a encore eu lieu.", "تتابعون الطلبات التي لم يُجر لها أي بحث."),
      list: t("Demandes sans recherche de prestataire", "طلبات دون بحث عن مقدم خدمة"), empty: t("Chaque demande ouverte a déjà sa recherche.", "لكل طلب مفتوح بحثه."), pathways: [],
    },
    devis: {
      who: t("Le prestataire consulté rédige son devis, dans son espace.", "يحرر مقدم الخدمة المستشار عرضه من مساحته."),
      admin: t("Vous suivez les consultations restées sans réponse.", "تتابعون الاستشارات التي بقيت دون رد."),
      list: t("Consultations sans devis", "استشارات دون عرض"), empty: t("Chaque consultation a reçu au moins un devis.", "تلقت كل استشارة عرضاً واحداً على الأقل."),
      pathways: [{ href: admin("matching"), label: t("Voir les mises en relation", "عرض المطابقات") }],
    },
    contrats: {
      who: t("Le client crée le contrat depuis le devis qu’il a retenu.", "ينشئ العميل العقد من العرض الذي اختاره."),
      admin: t("Vous suivez les devis retenus qui n’ont pas encore de contrat.", "تتابعون العروض المختارة التي ليس لها عقد بعد."),
      list: t("Devis retenus sans contrat", "عروض مختارة دون عقد"), empty: t("Chaque devis retenu a son contrat.", "لكل عرض مختار عقده."),
      pathways: [{ href: admin("devis"), label: t("Voir les devis", "عرض العروض") }],
    },
    avenants: {
      who: t("Le client propose l’avenant ; le prestataire l’accepte.", "يقترح العميل الملحق ويقبله مقدم الخدمة."),
      admin: t("Vous consultez le contrat en cours avant de suivre l’avenant.", "تطلعون على العقد الجاري قبل متابعة الملحق."),
      list: t("Contrats en cours", "عقود جارية"), empty: t("Aucun contrat en cours.", "لا يوجد عقد جارٍ."),
      pathways: [{ href: admin("contrats"), label: t("Voir tous les contrats", "عرض كل العقود") }],
    },
    missions: {
      who: t("Le client ouvre la mission depuis son contrat signé.", "يفتح العميل المهمة من عقده الموقع."),
      admin: t("Vous suivez les contrats actifs dont la mission n’est pas ouverte.", "تتابعون العقود النشطة التي لم تُفتح مهمتها."),
      list: t("Contrats sans mission", "عقود دون مهمة"), empty: t("Chaque contrat actif a sa mission.", "لكل عقد نشط مهمته."),
      pathways: [{ href: admin("contrats"), label: t("Voir tous les contrats", "عرض كل العقود") }],
    },
    jalons: {
      who: t("Le client fixe les jalons en ouvrant la mission.", "يحدد العميل المراحل عند فتح المهمة."),
      admin: t("Vous suivez les missions en cours qui n’en ont aucun.", "تتابعون المهام الجارية التي ليست لها أي مرحلة."),
      list: t("Missions sans jalon", "مهام دون مراحل"), empty: t("Chaque mission en cours a ses jalons.", "لكل مهمة جارية مراحلها."),
      pathways: [{ href: admin("missions"), label: t("Voir toutes les missions", "عرض كل المهام") }],
    },
    litiges: {
      who: t("Le client ou le prestataire ouvre le litige depuis sa mission.", "يفتح العميل أو مقدم الخدمة النزاع من مهمته."),
      admin: t("Vous instruisez ensuite le litige et rendez la décision.", "تدرسون النزاع بعد ذلك وتصدرون القرار."),
      list: t("Missions en cours", "مهام جارية"), empty: t("Aucune mission en cours.", "لا توجد مهمة جارية."), pathways: [],
    },
    messagerie: {
      who: t("Les échanges s’ouvrent depuis une demande ou une mission.", "تُفتح المراسلات من طلب أو مهمة."),
      admin: t("Vous consultez les échanges existants.", "تطلعون على المراسلات الموجودة."),
      list: t("Échanges existants", "مراسلات موجودة"), empty: t("Aucun échange pour le moment.", "لا توجد مراسلات حالياً."), pathways: [],
    },
    documents: {
      who: t("Le propriétaire dépose ses documents dans son coffre.", "يودع المالك وثائقه في خزنته."),
      admin: t("Vous les vérifiez, puis vous pouvez préparer un partage.", "تراجعونها ثم يمكنكم تحضير مشاركتها."),
      list: t("Documents disponibles", "وثائق متاحة"), empty: t("Aucun document disponible.", "لا توجد وثيقة متاحة."), pathways: [],
    },
    territoires: {
      who: t("Un mandat naît d’une candidature franchise acceptée.", "ينشأ التفويض من ترشيح امتياز مقبول."),
      admin: t("Vous le proposez, un second administrateur le valide, puis il est activé.", "تقترحونه ثم يصادق عليه مسؤول ثانٍ قبل تفعيله."),
      list: t("Mandats existants", "تفويضات موجودة"), empty: t("Aucun mandat pour le moment.", "لا يوجد تفويض حالياً."),
      pathways: [{ ...applications, primary: true }, { href: admin("gouvernance"), label: t("Ouvrir la gouvernance des mandats", "فتح حوكمة التفويضات") }],
    },
    gouvernance: {
      who: t("Une validation part d’une candidature franchise ou de la revue d’un mandat.", "تنطلق المصادقة من ترشيح امتياز أو من مراجعة تفويض."),
      admin: t("Un second administrateur rend la décision ; jamais celui qui propose.", "يصدر القرار مسؤول ثانٍ، ولا يصدره أبداً من اقترحه."),
      list: t("Validations existantes", "مصادقات موجودة"), empty: t("Aucune validation pour le moment.", "لا توجد مصادقة حالياً."),
      pathways: [{ ...applications, primary: true }, { href: admin("territoires"), label: t("Ouvrir les territoires et mandats", "فتح الأقاليم والتفويضات") }, { href: admin("franchises"), label: t("Ouvrir l’annuaire des franchisés", "فتح دليل أصحاب الامتياز") }],
    },
    franchises: {
      who: t("Le candidat dépose son dossier sur le formulaire public.", "يودع المترشح ملفه عبر الاستمارة العامة."),
      admin: t("Vous examinez la candidature, puis un second administrateur valide la franchise.", "تراجعون الترشيح ثم يصادق مسؤول ثانٍ على الامتياز."),
      list: t("Franchises existantes", "امتيازات موجودة"), empty: t("Aucune franchise pour le moment.", "لا يوجد امتياز حالياً."),
      pathways: [{ ...applications, primary: true }, { href: admin("gouvernance"), label: t("Ouvrir la gouvernance", "فتح الحوكمة") }, { href: `/${locale}/franchise/candidature`, label: t("Voir le formulaire de dépôt", "عرض استمارة الإيداع") }],
    },
  };
  return copy[space] ?? copy.messagerie!;
}
