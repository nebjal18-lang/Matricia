import type { AdminSpaceId } from "./admin-nav";
import { spaceSpec,type SpaceTone } from "./screen-catalog";
import type { SpaceRow } from "./space-data";
import { localizeStatus } from "./view-model";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

function t(locale: Locale, fr: string, ar: string) {
  return locale === "ar" ? ar : fr;
}
function statusOf(value: string | undefined, locale: Locale) {
  return localizeStatus(value ?? "", locale) || "—";
}

export type ListFamily = "actor-pipeline" | "parcours-cycle" | "plain";
export type DetailFamily = "kpi-fiche" | "thread" | "document";
export type DecisionFamily = "qualification" | "dispute" | "activation" | "standard";

export function spaceLayoutFamily(space: AdminSpaceId): {
  list: ListFamily;
  detail: DetailFamily;
  decision: DecisionFamily;
} {
  if (space === "messagerie") return { list: "parcours-cycle", detail: "thread", decision: "standard" };
  if (space === "documents" || space === "capacite") return { list: space === "capacite" ? "plain" : "parcours-cycle", detail: "document", decision: "standard" };
  if (space === "qualification") return { list: "parcours-cycle", detail: "kpi-fiche", decision: "qualification" };
  if (space === "litiges") return { list: "parcours-cycle", detail: "kpi-fiche", decision: "dispute" };
  if (space === "contrats" || space === "avenants" || space === "missions") return { list: "parcours-cycle", detail: "kpi-fiche", decision: "activation" };
  if (space === "providers" || space === "franchises") return { list: "actor-pipeline", detail: "kpi-fiche", decision: "standard" };
  if (space === "territoires") return { list: "plain", detail: "kpi-fiche", decision: "standard" };
  if (space === "gouvernance") return { list: "parcours-cycle", detail: "kpi-fiche", decision: "qualification" };
  return { list: "parcours-cycle", detail: "kpi-fiche", decision: "standard" };
}

export type BlueprintCard = { title: string; tone: SpaceTone; items: Array<{ label: string; value: string }> };

export function spaceDetailCards(locale: Locale, space: AdminSpaceId, row: SpaceRow): BlueprintCard[] {
  const spec = spaceSpec(space);
  const columns = dataColumns(spec.columns(locale));
  const tones: SpaceTone[] = ["violet", "sky", "mint", "peach", "violet", "sky", "mint", "peach"];
  if (space === "providers") {
    return [
      card(t(locale, "État du dossier", "حالة الملف"), statusOf(row.cells[2] ?? row.status, locale), t(locale, "Informations clés du prestataire.", "المعلومات الأساسية لمقدم الخدمة."), "mint"),
      card(t(locale, "Activité", "النشاط"), row.cells[1] ?? row.extras?.sector ?? "—", t(locale, "Prestataire opérationnel sur la plateforme.", "مقدم خدمة عامل على المنصة."), "sky"),
      card(t(locale, "Identité légale", "الهوية القانونية"), row.extras?.ice ? `ICE ${row.extras.ice}` : (row.cells[2] ?? "—"), row.extras?.legalName ?? t(locale, "La qualification atteste d’une évaluation humaine.", "التأهيل يشهد تقييماً بشرياً."), "violet"),
      card(t(locale, "Capacité & documents", "القدرة والوثائق"), row.extras?.documentCount ?? row.cells[3] ?? "—", t(locale, "Pièces de validation du sous-traitant.", "وثائق تحقق المقاول."), "mint"),
      card(t(locale, "Actions requises", "إجراءات مطلوبة"), row.treat ? t(locale, "À traiter", "للمعالجة") : t(locale, "Aucune en attente", "لا شيء معلّق"), t(locale, "File d’action du dossier.", "طابور إجراء الملف."), "peach"),
    ];
  }
  if (space === "franchises") {
    return [
      card(t(locale, "Franchisé", "صاحب الامتياز"), row.title, row.extras?.legalName ?? "—", "mint"),
      card(t(locale, "Territoire", "الإقليم"), row.extras?.territory ?? row.cells[2] ?? "—", row.extras?.city ?? "—", "sky"),
      card(t(locale, "Secteur", "القطاع"), row.extras?.sector ?? row.cells[1] ?? "—", row.extras?.manager ?? "—", "violet"),
      card(t(locale, "Identifiants", "المعرّفات"), row.extras?.ice ? `ICE ${row.extras.ice}` : "—", row.extras?.tradeRegister ? `RC ${row.extras.tradeRegister}` : "—", "mint"),
      card(t(locale, "Documents", "الوثائق"), row.extras?.documentCount ?? "—", t(locale, "Dossier de validation franchise.", "ملف تحقق الامتياز."), "peach"),
    ];
  }
  if (space === "diagnostics") {
    return [
      card(t(locale, "Contexte entreprise", "سياق المؤسسة"), row.cells[0] ?? row.title, columns[1] ? `${columns[1]} · ${row.cells[1] ?? "—"}` : statusOf(row.status, locale), "sky"),
      card(t(locale, "Questionnaire et version", "الاستبيان والنسخة"), row.cells[2] ?? "—", t(locale, "Version du questionnaire utilisée.", "نسخة الاستبيان المستخدمة."), "violet"),
      card(t(locale, "Progression", "التقدم"), row.cells[3] ?? "—", t(locale, "Avancement de la collecte.", "تقدم الجمع."), "mint"),
      card(t(locale, "Priorités identifiées", "الأولويات المحددة"), row.cells[4] ?? "—", t(locale, "Priorités détectées par le moteur.", "أولويات اكتشفها المحرك."), "peach"),
      card(t(locale, "Validation humaine", "المصادقة البشرية"), statusOf(row.status, locale), t(locale, "Aucune décision contractuelle automatique.", "لا قرار تعاقدي تلقائي."), "violet"),
    ];
  }
  if (space === "demandes") {
    return [
      card(t(locale, "Organisation et demandeur", "المؤسسة ومقدم الطلب"), row.cells[0] ?? row.title, statusOf(row.status, locale), "violet"),
      card(t(locale, "Besoin", "الحاجة"), row.cells[1] ?? "—", t(locale, "Titre métier de la demande.", "العنوان المهني للطلب."), "mint"),
      card(t(locale, "Domaine / service", "المجال / الخدمة"), row.cells[2] ?? "—", t(locale, "Classification catalogue.", "تصنيف الدليل."), "sky"),
      card(t(locale, "Complétude", "الاكتمال"), row.cells[4] ?? "—", t(locale, "Points manquants à compléter.", "نقاط ناقصة للاستكمال."), "peach"),
      card(t(locale, "Consultation et offres", "الاستشارة والعروض"), `${row.cells[5] ?? "—"} · ${row.cells[6] ?? "—"}`, row.cells[3] ?? "—", "violet"),
    ];
  }
  if (space === "matching") {
    return [
      card(t(locale, "Organisation", "المؤسسة"), row.cells[0] ?? row.title, row.cells[1] ?? "—", "violet"),
      card(t(locale, "Prestataires éligibles", "المؤهلون"), row.cells[2] ?? "—", t(locale, "Filtrage par qualification et capacité.", "تصفية حسب التأهيل والقدرة."), "mint"),
      card(t(locale, "Score", "الدرجة"), row.cells[4] ?? "—", t(locale, "Meilleur score candidat (basis points).", "أفضل درجة مرشح."), "sky"),
      card(t(locale, "Exclusions", "الاستبعادات"), row.cells[5] ?? row.cells[3] ?? "—", t(locale, "Conflits et règles d’exclusion.", "تعارضات وقواعد الاستبعاد."), "peach"),
      card(t(locale, "Consultation", "الاستشارة"), statusOf(row.cells[8] ?? row.status, locale), `${row.cells[6] ?? "—"} · ${row.cells[7] ?? "—"}`, "violet"),
    ];
  }
  if (space === "avenants") {
    return [
      card(t(locale, "Avenant", "الملحق"), row.cells[0] ?? row.title, row.cells[1] ?? "—", "violet"),
      card(t(locale, "Objet", "الموضوع"), row.cells[2] ?? "—", t(locale, "Motif de modification du périmètre.", "سبب تعديل النطاق."), "mint"),
      card(t(locale, "Écart de prix", "فرق السعر"), row.cells[3] ?? "—", t(locale, "Variation exacte du prix du contrat.", "التغير الدقيق في سعر العقد."), "peach"),
      card(t(locale, "Signature", "التوقيع"), row.cells[6] ?? "—", row.cells[5] ?? "—", "sky"),
      card(t(locale, "Activation", "التفعيل"), statusOf(row.status, locale), row.cells[7] ?? "—", "violet"),
    ];
  }
  if (space === "litiges") {
    return [
      card(t(locale, "Parties", "الأطراف"), row.cells[2] ?? row.title, t(locale, "Client et prestataire concernés.", "العميل ومقدم الخدمة المعنيان."), "violet"),
      card(t(locale, "Motif", "السبب"), row.cells[3] ?? "—", t(locale, "Réclamation ouverte.", "شكوى مفتوحة."), "peach"),
      card(t(locale, "Preuves", "الأدلة"), row.cells[4] ?? "—", t(locale, "Pièces du contradictoire.", "وثائق الحضوري."), "sky"),
      card(t(locale, "Remplaçant", "البديل"), row.cells[6] ?? "—", t(locale, "Le sous-traitant qui reprend la mission.", "المقاول الذي يستأنف المهمة."), "mint"),
      card(t(locale, "Décision", "القرار"), statusOf(row.cells[7] ?? row.status, locale), t(locale, "Arbitrage et réaffectation contrôlée.", "تحكيم وإعادة تعيين مراقبة."), "violet"),
    ];
  }
  return columns.slice(0, 5).map((label, index) => (
    card(label, row.cells[index] ?? "—", spec.lead(locale), tones[index] ?? "sky")
  ));
}

function card(title: string, value: string, hint: string, tone: SpaceTone): BlueprintCard {
  return { title, tone, items: [{ label: title, value }, { label: hint, value: hint }] };
}

export function spaceSectionCards(locale: Locale, space: AdminSpaceId, row: SpaceRow): BlueprintCard[] {
  const spec = spaceSpec(space);
  const columns = dataColumns(spec.columns(locale));
  const rest = columns.slice(5).map((label, index) => ({
    title: label,
    tone: "sky" as const,
    items: [{ label, value: row.cells[index + 5] ?? "—" }],
  }));
  if (space === "providers" || space === "franchises") {
    return [
      {
        title: t(locale, "Coordonnées", "بيانات الاتصال"),
        tone: "sky",
        items: [
          { label: t(locale, "Adresse", "العنوان"), value: row.extras?.address ?? "—" },
          { label: "Email", value: row.extras?.email ?? "—" },
          { label: t(locale, "Téléphone", "الهاتف"), value: row.extras?.phone ?? "—" },
          { label: t(locale, "Gérant", "المسير"), value: row.extras?.manager ?? "—" },
        ],
      },
      {
        title: t(locale, "Identifiants légaux", "المعرّفات القانونية"),
        tone: "mint",
        items: [
          { label: "ICE", value: row.extras?.ice ?? "—" },
          { label: "IF", value: row.extras?.taxId ?? "—" },
          { label: "RC", value: row.extras?.tradeRegister ?? "—" },
          { label: "RIB", value: row.extras?.rib ?? "—" },
          { label: "CNSS", value: row.extras?.cnss ?? "—" },
        ],
      },
      {
        title: t(locale, "Documents de validation", "وثائق التحقق"),
        tone: "violet",
        items: [{ label: t(locale, "Pièces", "الوثائق"), value: row.extras?.documents ?? row.cells[4] ?? "—" }],
      },
      { title: t(locale, "Services / secteur", "الخدمات / القطاع"), tone: "peach", items: [{ label: t(locale, "Secteur", "القطاع"), value: row.extras?.sector ?? row.cells[1] ?? "—" }] },
      { title: t(locale, "État", "الحالة"), tone: "sky", items: [{ label: t(locale, "Validation", "التحقق"), value: statusOf(row.status, locale) }] },
      { title: t(locale, "Audit", "التدقيق"), tone: "mint", items: [{ label: t(locale, "Traçabilité", "التتبع"), value: row.extras?.rowVersion ?? row.extras?.documentCount ?? "—" }] },
    ];
  }
  if (rest.length > 0) return rest;
  return spec.tabs(locale).slice(1, 5).map((tab) => ({
    title: tab,
    tone: "sky" as const,
    items: [{ label: tab, value: statusOf(row.status, locale) }],
  }));
}

export function dataColumns(columns: string[]) {
  return columns.filter((column) => !/action|إجراء/i.test(column));
}

export function detailNote(locale: Locale, space: AdminSpaceId) {
  if (space === "diagnostics") {
    return t(locale, "Aucune décision contractuelle ou financière n’est prise automatiquement sur la base de ce diagnostic.", "لا يُتخذ أي قرار تعاقدي أو مالي تلقائياً على أساس هذا التشخيص.");
  }
  if (space === "demandes") {
    return t(locale, "Aucune valeur financière n’est affichée à ce stade.", "لا تُعرض أي قيمة مالية في هذه المرحلة.");
  }
  if (space === "matching") {
    return t(locale, "La plateforme classe les sous-traitants, une personne décide qui inviter.", "ترتب المنصة المقاولات ويقرر شخص من يُدعى.");
  }
  if (space === "litiges") {
    return t(locale, "Un remplaçant se propose seulement si le travail est jugé non conforme.", "يُقترح بديل فقط إذا اعتُبر العمل غير مطابق.");
  }
  return t(locale, "Chaque page applique le périmètre, les permissions et la traçabilité correspondant à l’utilisateur connecté.", "تطبّق كل صفحة النطاق والصلاحيات والتتبع الخاص بالمستخدم المتصل.");
}
