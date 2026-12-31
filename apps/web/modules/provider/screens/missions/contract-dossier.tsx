import Link from "@/modules/shared/ui/intent-link";
import { BadgeCheck,CalendarClock,Coins,FileSignature,ScrollText,UserRound } from "lucide-react";
import { headline } from "@/modules/shared/lib/format/headline";
import { WorkspaceDisclosure,WorkspaceEmpty,WorkspaceFigures,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import type { ProviderContractList } from "@/modules/provider/data/missions/contracts";
import { SignatureReadinessNotice } from "@/modules/shared/ui/signature-readiness-notice";
import { formatDateCasablanca,formatDateTimeCasablanca,humanizeIsoDatesInText,shortReference } from "@/modules/shared/lib/format/display";
import { workflowStatusLabel } from "@/modules/shared/lib/i18n/workflow-statuses";
import { formatSignedMinorLocalized } from "@/modules/shared/lib/commercial-documents/money";
import { ProviderAmendmentForm } from "./provider-amendment-form";
import { buildContractCard,type ContractCardMission } from "@/modules/provider/data/missions/contract-card";
const itemLabels:Record<string,readonly[string,string]>={DELIVERABLE:["Livrables","النتائج"],EXCLUSION:["Hors périmètre","خارج النطاق"],ACCEPTANCE_CRITERION:["Critères de réception","معايير الاستلام"],PAYMENT_TERM:["Conditions de paiement","شروط الدفع"],CORRECTION:["Corrections","التصحيحات"],PENALTY:["Pénalités contractuelles","الغرامات التعاقدية"]};
const labels:Record<string,readonly[string,string]>={legal_name:["Dénomination légale","الاسم القانوني"],display_name:["Nom usuel","الاسم المتداول"],registered_address:["Adresse légale","العنوان القانوني"],address:["Adresse","العنوان"],city:["Ville","المدينة"],country:["Pays","البلد"],country_code:["Pays","البلد"],postal_code:["Code postal","الرمز البريدي"],ice:["ICE","المعرف الموحد للمقاولة"],tax_id:["Identifiant fiscal","المعرف الضريبي"],registration_number:["Registre du commerce","السجل التجاري"],representative:["Représentant","الممثل"],description:["Description","الوصف"],payment_terms:["Conditions de paiement","شروط الدفع"],clarifications:["Clarifications convenues","التوضيحات المتفق عليها"],deliverables:["Livrables","النتائج"],inclusions:["Prestations incluses","الخدمات المشمولة"],exclusions:["Exclusions","الاستثناءات"],prerequisites:["Prérequis","المتطلبات"],warranty:["Garantie","الضمان"],correction_terms:["Modalités de correction","شروط التصحيح"],confidentiality:["Confidentialité","السرية"],intellectual_property:["Propriété intellectuelle","الملكية الفكرية"],disputes:["Litiges","النزاعات"],termination:["Résiliation","الفسخ"],reassignment:["Réaffectation","إعادة الإسناد"],deadlines:["Délais","الآجال"],annexes:["Annexes","المرفقات"],attachments:["Pièces contractuelles","الوثائق التعاقدية"],penalties:["Pénalités","الغرامات"],scope:["Périmètre","النطاق"],data_protection:["Protection des données","حماية البيانات"],non_conformity:["Non-conformité","عدم المطابقة"],late_delivery:["Retards","التأخيرات"]};
/** A frozen version also holds machine values: identifiers, checksums and codes are not terms to read. */
function readableEntries(data: Record<string, unknown>) {
  return Object.entries(data).filter(([key, entry]) => !/(?:^|_)(?:id|ids|uuid|hash|sha256|checksum|fingerprint|version|kind|environment|code)$/u.test(key) && !(typeof entry === "string" && /^(?:[0-9a-f]{8}-[0-9a-f-]{27}|[0-9a-f]{32,}|[A-Z0-9]+(?:_[A-Z0-9]+)+)$/u.test(entry)));
}
/** Approved snapshots remain immutable. User text is never machine-translated. */
export function ContractSnapshot({value,locale}:{value:unknown;locale:"fr"|"ar"}){
 const ar=locale==="ar";
 if(value===null||value===undefined)return <span>{ar?"غير محدد في هذه النسخة":"Non renseigné dans cette version"}</span>;
 if(typeof value==="string"||typeof value==="number"){const text=typeof value==="string"&&/^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/u.test(value)?humanizeIsoDatesInText(value,locale):String(value);return <span className="whitespace-pre-wrap break-words" title={text===String(value)?undefined:String(value)}>{text}</span>;}
 if(typeof value==="boolean")return <span>{value?ar?"نعم":"Oui":ar?"لا":"Non"}</span>;
 if(Array.isArray(value))return value.length?<ul className="list-inside list-disc space-y-2">{value.map((item,index)=><li key={index}><ContractSnapshot value={item} locale={locale}/></li>)}</ul>:<span>{ar?"لا توجد عناصر مسجلة في هذه النسخة":"Aucun élément enregistré dans cette version"}</span>;
 if(typeof value==="object"){
  const data=value as Record<string,unknown>,localized=data[locale]??data[ar?"text_ar":"text_fr"]??data[ar?"label_ar":"label_fr"];
  if(typeof localized==="string"){
   const rest=Object.fromEntries(readableEntries(data).filter(([key])=>!["fr","ar","text_fr","text_ar","label_fr","label_ar"].includes(key)));
   return <div className="space-y-3"><ContractSnapshot value={localized} locale={locale}/>{Object.keys(rest).length?<ContractSnapshot value={rest} locale={locale}/>:null}</div>;
  }
  const entries=readableEntries(data);return entries.length?<dl className="grid gap-3">{entries.map(([key,entry])=><div key={key} className="min-w-0 border-s-2 ps-3"><dt className="font-medium">{labels[key]?.[ar?1:0]??key.replaceAll("_"," ")}</dt><dd className="mt-1 text-sm"><ContractSnapshot value={entry} locale={locale}/></dd></div>)}</dl>:<span>{ar?"لا توجد بنود مسجلة في هذه النسخة":"Aucune disposition enregistrée dans cette version"}</span>;
 }
 return null;
}
function contractTone(status: string) {
  return ["ACTIVE", "AMENDED", "COMPLETED"].includes(status) ? "mint" : ["TERMINATED", "CANCELLED", "DISPUTED"].includes(status) ? "coral" : "sky";
}

type Contract = ProviderContractList["contracts"][number];

/** One line per contract: with whom, for how much, what comes next. */
export function ProviderContractsTable({ value, locale, missions = [] }: { value: ProviderContractList; locale: "fr" | "ar"; missions?: readonly ContractCardMission[] }) {
  const ar = locale === "ar", query = `?organizationId=${value.organizationId}`;
  if (value.contracts.length === 0)
    return <WorkspaceEmpty Icon={FileSignature} title={ar ? "لا يوجد عقد بعد" : "Aucun contrat pour le moment"} detail={ar ? "تظهر عقودكم هنا بعد قبول عرض سعر." : "Vos contrats apparaissent ici quand un client accepte votre devis."}><Link className="client-cta" href={`/${locale}/sous-traitant/devis${query}`}>{ar ? "عرض عروضي" : "Voir mes devis"}</Link></WorkspaceEmpty>;
  return (
    <section className="client-card" aria-labelledby="provider-contracts-title">
      <WorkspaceHeading id="provider-contracts-title" Icon={FileSignature} title={ar ? "عقودي" : "Mes contrats"} detail={ar ? "افتحوا عقدا لقراءة شروطه أو اقتراح ملحق." : "Ouvrez un contrat pour lire ses conditions ou proposer un avenant."} />
      <div className="client-table-wrap" role="region" aria-labelledby="provider-contracts-title" tabIndex={0}>
        <table className="client-space-table">
          <thead><tr><th scope="col">{ar ? "العقد" : "Contrat"}</th><th scope="col">{ar ? "العميل" : "Client"}</th><th scope="col">{ar ? "المبلغ" : "Montant"}</th><th scope="col">{ar ? "الأجل القادم" : "Prochaine échéance"}</th><th scope="col">{ar ? "الحالة" : "État"}</th><th scope="col">{ar ? "الإجراء" : "Action"}</th></tr></thead>
          <tbody>
            {value.contracts.map((contract) => {
              const card = buildContractCard(contract, missions, locale);
              const href = `/${locale}/sous-traitant/contrats/${contract.id}${query}`;
              return (
                <tr key={contract.id}>
                  <td><Link href={href} className="client-text-link">{headline(card.subject ?? (ar ? "عقد" : "Contrat")).title}</Link></td>
                  <td>{card.client ?? (ar ? "غير مذكور" : "Non indiqué")}</td>
                  <td>{card.priceMinor && card.currency ? <bdi dir="ltr">{formatSignedMinorLocalized(card.priceMinor, card.currency, locale)}</bdi> : ar ? "غير محدد" : "Non précisé"}</td>
                  <td>{card.nextDueAt ? <><time dateTime={card.nextDueAt}>{formatDateCasablanca(card.nextDueAt, locale)}</time>{card.nextDueLabel ? <small className="block">{card.nextDueLabel}</small> : null}</> : ar ? "لا أجل" : "Aucune"}</td>
                  <td><span className="client-status-chip" data-tone={contractTone(contract.status)}>{workflowStatusLabel(contract.status, locale)}</span></td>
                  <td>{contract.status === "DRAFT" ? <Link href={`/${locale}/signatures/contrat/${contract.id}`} className="client-ghost-link">{ar ? "التوقيع" : "Signer"}</Link> : <Link href={href} className="client-ghost-link">{ar ? "فتح" : "Ouvrir"}</Link>}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

/** One contract: its key facts, then the text of each version, folded. */
export function ProviderContractDetail({ value, contract, locale, missions = [] }: { value: ProviderContractList; contract: Contract; locale: "fr" | "ar"; missions?: readonly ContractCardMission[] }) {
  const ar = locale === "ar", tr = (fr: string, arabic: string) => (ar ? arabic : fr), query = `?organizationId=${value.organizationId}`;
  const card = buildContractCard(contract, missions, locale);
  const current = contract.versions.find((version) => version.version === contract.currentVersion) ?? null;
  const amount = (minor: string, currency: string) => <bdi dir="ltr">{formatSignedMinorLocalized(minor, currency, locale)}</bdi>;
  const canAmend = value.canPropose && current && ["ACTIVE", "AMENDED"].includes(contract.status);
  return (
    <>
      <p className="provider-breadcrumb"><Link className="client-text-link" href={`/${locale}/sous-traitant/contrats${query}`}>{tr("Retour aux contrats", "العودة إلى العقود")}</Link></p>
      <WorkspaceFigures title={tr("Résumé du contrat", "ملخص العقد")} items={[
        { id: "status", label: tr("État du contrat", "حالة العقد"), value: workflowStatusLabel(contract.status, locale), note: tr(`Version ${contract.currentVersion}`, `النسخة ${contract.currentVersion}`), tone: contractTone(contract.status) === "coral" ? "coral" : "mint", Icon: BadgeCheck },
        { id: "client", label: tr("Client", "العميل"), value: card.client ?? tr("Non indiqué", "غير مذكور"), tone: "violet", Icon: UserRound },
        { id: "amount", label: tr("Montant", "المبلغ"), value: card.priceMinor && card.currency ? amount(card.priceMinor, card.currency) : tr("Non précisé", "غير محدد"), tone: "peach", Icon: Coins },
        { id: "due", label: tr("Prochaine échéance", "الأجل القادم"), value: card.nextDueAt ? formatDateCasablanca(card.nextDueAt, locale) : tr("Aucune", "لا أجل"), ...(card.nextDueLabel ? { note: card.nextDueLabel } : {}), tone: "coral", Icon: CalendarClock },
      ]} />
      <section className="client-card" aria-labelledby="contract-actions-title">
        <WorkspaceHeading id="contract-actions-title" Icon={FileSignature} title={contract.status === "DRAFT" ? tr("Contrat à signer", "عقد للتوقيع") : tr("Suivre ce contrat", "متابعة هذا العقد")} detail={contract.status === "DRAFT" ? tr("Relisez le texte ci-dessous avant de signer.", "أعيدوا قراءة النص أدناه قبل التوقيع.") : tr("La mission, les conditions et les obligations de chacun.", "المهمة والشروط والتزامات كل طرف.")}>
          {contract.status === "DRAFT" ? <Link href={`/${locale}/signatures/contrat/${contract.id}`} className="client-cta">{tr("Préparer la signature", "إعداد التوقيع")}</Link> : card.missionId ? <Link href={`/${locale}/sous-traitant/missions/${card.missionId}${query}`} className="client-cta">{tr("Ouvrir la mission", "فتح المهمة")}</Link> : null}
        </WorkspaceHeading>
        <div className="ws-actions"><Link href={`/${locale}/sous-traitant/contrats/${contract.id}/conditions${query}`} className="client-ghost-link">{tr("Conditions et obligations", "الشروط والالتزامات")}</Link></div>
        <SignatureReadinessNotice locale={locale} readiness={contract.readiness} />
      </section>
      {contract.versions.map((version) => (
        <WorkspaceDisclosure key={version.id} Icon={ScrollText} tone={version.version === contract.currentVersion ? "violet" : "peach"} title={`${tr("Texte du contrat, version", "نص العقد، النسخة")} ${version.version}${version.version === contract.currentVersion ? tr(" (en vigueur)", " (السارية)") : ""}`} detail={`${formatSignedMinorLocalized(version.price_minor, version.currency, locale)} · ${formatDateCasablanca(version.created_at, locale)}`}>
          {version.change_reason ? <p className="whitespace-pre-wrap"><strong>{tr("Motif de la version : ", "سبب النسخة: ")}</strong>{version.change_reason}</p> : null}
          <h3>{tr("Parties contractantes", "الأطراف المتعاقدة")}</h3>
          <div className="ws-cards">{version.parties.map((party) => <section key={party.party_role}><h4>{party.party_role === "CLIENT" ? tr("Client", "العميل") : tr("Sous-traitant", "المقاول من الباطن")}</h4><ContractSnapshot value={party.legal_snapshot} locale={locale} /></section>)}</div>
          <h3>{tr("Clauses convenues", "البنود المتفق عليها")}</h3>
          <ContractSnapshot value={version.clauses} locale={locale} />
          {Object.entries(itemLabels).map(([type, label]) => {
            const items = version.items.filter((item) => item.item_type === type);
            return items.length ? (
              <section key={type} className="ws-topic">
                <h3>{label[ar ? 1 : 0]}</h3>
                <ol>{items.map((item) => <li key={item.id}><p className="whitespace-pre-wrap">{ar ? item.label_ar : item.label_fr}</p>{Object.keys(item.details).length ? <ContractSnapshot value={item.details} locale={locale} /> : null}</li>)}</ol>
              </section>
            ) : null;
          })}
          <section className="ws-topic">
            <h3>{tr("Preuves de signature enregistrées", "إثباتات التوقيع المسجلة")}</h3>
            {version.signatures.length ? (
              <ol>{version.signatures.map((signature) => <li key={signature.id}><p>{workflowStatusLabel(signature.signer_role, locale)} · <time dateTime={signature.signed_at}>{formatDateTimeCasablanca(signature.signed_at, locale)}</time></p><details className="ws-more"><summary>{tr("Référence de preuve", "مرجع الإثبات")}</summary><p><bdi title={signature.contract_hash}>{shortReference(signature.contract_hash)}</bdi></p><ContractSnapshot value={signature.proof} locale={locale} /></details></li>)}</ol>
            ) : <p>{tr("Aucune preuve de signature vérifiée enregistrée pour cette version.", "لم يسجل إثبات توقيع متحقق منه لهذه النسخة.")}</p>}
          </section>
          <details className="ws-more"><summary>{tr("Demande et devis d’origine", "الطلب وعرض السعر الأصليان")}</summary><ContractSnapshot value={version.request_snapshot} locale={locale} /><ContractSnapshot value={version.quote_snapshot} locale={locale} /></details>
          <details className="ws-more"><summary>{tr("Référence de contrôle de la version", "مرجع التحقق من النسخة")}</summary><p><bdi title={version.content_hash}>{shortReference(version.content_hash)}</bdi></p></details>
        </WorkspaceDisclosure>
      ))}
      {canAmend ? (
        <ProviderAmendmentForm contractId={contract.id} versionId={current.id} contentHash={current.content_hash} currency={current.currency} organizationId={value.organizationId} locale={locale} deliverables={current.items.filter((item) => item.item_type === "DELIVERABLE").map((item) => ({ key: item.item_key, labelFr: item.label_fr, labelAr: item.label_ar }))} />
      ) : null}
    </>
  );
}
