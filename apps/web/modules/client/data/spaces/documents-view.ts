import { isDocumentExpired } from "@/modules/client/data/documents/expiry";
import type { DocumentVault } from "@/modules/client/data/documents/server-repository";
import { getClientRfqMessages } from "@/modules/client/screens/demandes/messages";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import type { Locale } from "@/modules/shared/lib/i18n/locale";

type Document = DocumentVault["documents"][number];
export type VaultTarget = DocumentVault["targets"][number];
export type DossierKind = "demandes" | "contrats" | "missions";
export type DocumentBoardRow = {
  id: string;
  title: string;
  type: string;
  extension: string;
  folder: { kind: DossierKind; label: string; href: string } | null;
  status: string;
  tone: "mint" | "peach" | "sky" | "neutral";
  /** Download when the server would serve it, replacement when the client has something to do, nothing otherwise. */
  action: { kind: "download" | "replace"; href: string } | null;
};

const KINDS: Record<VaultTarget["type"], { kind: DossierKind; fr: string; ar: string }> = {
  SERVICE_REQUEST: { kind: "demandes", fr: "Demande", ar: "طلب" },
  CONTRACT_VERSION: { kind: "contrats", fr: "Contrat", ar: "عقد" },
  MISSION: { kind: "missions", fr: "Mission", ar: "مهمة" },
};
const TYPES: Record<string, readonly [string, string]> = {
  REGISTRATION_DOCUMENT: ["Document d’immatriculation", "وثيقة التسجيل"],
  REPRESENTATIVE_AUTHORITY: ["Pouvoir du représentant", "تفويض الممثل"],
  TAX_DOCUMENT: ["Document fiscal", "وثيقة جبائية"],
};

export function documentTypeLabel(type: string, locale: Locale): string {
  const label = TYPES[type];
  return label ? label[locale === "fr" ? 0 : 1] : locale === "fr" ? "Document de l’organisation" : "وثيقة المؤسسة";
}

/** The dossier in the client's words; its short reference only when no title could be read. */
export function vaultTargetLabel(target: VaultTarget, locale: Locale): string {
  const kind = KINDS[target.type][locale];
  const name = target.title ?? target.reference;
  const requestStatuses: Record<string, string> = getClientRfqMessages(locale).statuses;
  const status = target.type === "SERVICE_REQUEST" ? requestStatuses[target.status] : undefined;
  const state = target.status ? ` · ${status ?? workflowStatusLabel(target.status, locale)}` : "";
  return `${kind} · ${name}${target.version ? ` · v${target.version}` : ""}${state}`;
}

export function dossierFilter(value: string | undefined): DossierKind | null {
  return value === "demandes" || value === "contrats" || value === "missions" ? value : null;
}

function documentState(document: Document, bindings: DocumentVault["bindings"], locale: Locale): Pick<DocumentBoardRow, "status" | "tone"> & { action: "download" | "replace" | null } {
  const say = (fr: string, ar: string) => (locale === "fr" ? fr : ar);
  if (document.scanStatus === "INFECTED" || document.status === "QUARANTINED") return { status: say("Bloqué, à remplacer", "محظور، للاستبدال"), tone: "peach", action: "replace" };
  if (document.status === "REJECTED") return { status: say("À remplacer", "للاستبدال"), tone: "peach", action: "replace" };
  if (document.status === "SUPERSEDED") return { status: say("Version remplacée", "إصدار مستبدل"), tone: "neutral", action: null };
  if (document.scanStatus === "ERROR") return { status: say("Analyse indisponible", "الفحص غير متاح"), tone: "peach", action: "replace" };
  if (document.status === "UPLOAD_PENDING") return { status: say("Envoi non terminé", "الإرسال غير مكتمل"), tone: "peach", action: "replace" };
  if (document.scanStatus !== "CLEAN" || !document.scanResultId) return { status: say("Analyse en cours", "الفحص جارٍ"), tone: "sky", action: null };
  if (document.status !== "VERIFIED") return { status: say("Vérification en cours", "التحقق جارٍ"), tone: "sky", action: null };
  if (isDocumentExpired(document.expiresOn)) return { status: say("Expiré", "منتهي الصلاحية"), tone: "peach", action: "replace" };
  if (bindings.some((item) => !item.revokedAt)) return { status: say("Partagé", "مشترك"), tone: "mint", action: "download" };
  return { status: bindings.length ? say("Partage révoqué", "مشاركة ملغاة") : say("Privé", "خاص"), tone: "neutral", action: "download" };
}

export function buildDocumentRows(value: Pick<DocumentVault, "documents" | "targets" | "bindings">, locale: Locale, query: string): DocumentBoardRow[] {
  return value.documents.map((document) => {
    const bindings = value.bindings.filter((item) => item.documentId === document.id);
    const binding = bindings.find((item) => !item.revokedAt);
    const target = binding ? value.targets.find((item) => item.id === binding.targetId && item.type === binding.targetType) : undefined;
    const { action, ...state } = documentState(document, bindings, locale);
    return {
      id: document.id,
      title: document.fileName,
      type: documentTypeLabel(document.type, locale),
      extension: (/\.([a-z0-9]{2,4})$/iu.exec(document.fileName)?.[1] ?? "").toUpperCase(),
      folder: target ? {
        kind: KINDS[target.type].kind,
        label: target.title ?? `${KINDS[target.type][locale]} ${target.reference}`,
        // Contracts are read on one page, requests and missions have their own.
        href: `/${locale}/client/${KINDS[target.type].kind}${target.type === "CONTRACT_VERSION" ? "" : `/${target.dossierId}`}${query}`,
      } : null,
      ...state,
      action: action === "download" ? { kind: action, href: `/api/client/documents/${document.id}` } : action ? { kind: action, href: `/${locale}/client/onboarding${query}` } : null,
    };
  });
}
