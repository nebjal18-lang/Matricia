import type { ReactNode } from "react";
import { Check } from "lucide-react";
import {SourceDocumentLinks}from"./source-document-links";
import { serializedDateLabel } from "./serialized-date";
import { shortReference } from "@/modules/shared/lib/format/display";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { formatExactMoney, type ContractMissionDashboard, type ContractSignature, type MissionContractSnapshot } from "@/modules/shared/lib/contracts-missions/model";
import type { MissionMessages } from "./messages";

type Contract = ContractMissionDashboard["contracts"][number];

export function ContractSnapshot({ contract, locale, messages, sourceAvailable }: { contract: Contract; locale: Locale; messages: MissionMessages; /** Versions with a canonical source; null when unknown. */ sourceAvailable?: ReadonlySet<string> | null }) {
  const availability = (versionId: string) => (sourceAvailable ? sourceAvailable.has(versionId) : undefined);
  return (
    <section aria-labelledby={`snapshot-${contract.id}`} className="client-stack">
      <h4 id={`snapshot-${contract.id}`}>{messages.snapshot}</h4>
      <dl className="ws-lines">
        <SnapshotLine label={messages.changeReason} value={contract.changeReason} />
        <SnapshotLine label={messages.snapshotDate} value={serializedDateLabel(contract.createdAt, contract.createdAtLabel, locale)} />
      </dl>
      <AgreedItems items={contract.items} messages={messages} />
      <SourceDocumentLinks kind="contract" id={contract.id} versionId={contract.versionId} available={availability(contract.versionId)} locale={locale} />
      <SignatureList signatures={contract.signatures} locale={locale} messages={messages} />
      <details className="ws-more">
        <summary>{messages.versionHistory} ({contract.history.length})</summary>
        <ol className="ws-cards">
          {contract.history.map((version) => (
            <li key={version.id}>
              <div className="ws-cards__head"><h5>{messages.version} {version.version}</h5><bdi>{formatExactMoney(version.priceMinor, version.currency, locale)}</bdi></div>
              <p>{version.changeReason}</p>
              <SourceDocumentLinks kind="contract" id={contract.id} versionId={version.id} available={availability(version.id)} locale={locale} />
              <TechnicalReferences locale={locale}><ReferenceLine label={messages.selectedQuote} value={version.selectedQuoteVersionId} /><ReferenceLine label={messages.contractHash} value={version.contentHash} /></TechnicalReferences>
            </li>
          ))}
        </ol>
      </details>
      <TechnicalReferences locale={locale}>
        <ReferenceLine label={messages.contractVersionId} value={contract.versionId} />
        <ReferenceLine label={messages.selectedQuote} value={contract.selectedQuoteVersionId} />
        <ReferenceLine label={messages.contractHash} value={contract.contentHash} />
      </TechnicalReferences>
    </section>
  );
}

export function MissionContractSnapshotView({ snapshot, missionId, locale, messages }: { snapshot: MissionContractSnapshot; missionId: string; locale: Locale; messages: MissionMessages }) {
  return (
    <section aria-labelledby={`mission-contract-${missionId}`} className="client-stack">
      <h4 id={`mission-contract-${missionId}`}>{messages.missionContractSnapshot}</h4>
      <dl className="ws-lines">
        <SnapshotLine label={messages.version} value={String(snapshot.version)} />
        <SnapshotLine label={messages.contractAmount} value={formatExactMoney(snapshot.priceMinor, snapshot.currency, locale)} />
        <SnapshotLine label={messages.snapshotDate} value={serializedDateLabel(snapshot.createdAt, snapshot.createdAtLabel, locale)} />
        <SnapshotLine label={messages.changeReason} value={snapshot.changeReason} />
      </dl>
      <AgreedItems items={snapshot.items} messages={messages} />
      <SignatureList signatures={snapshot.signatures} locale={locale} messages={messages} />
      <TechnicalReferences locale={locale}>
        <ReferenceLine label={messages.contractVersionId} value={snapshot.versionId} />
        <ReferenceLine label={messages.selectedQuote} value={snapshot.selectedQuoteVersionId} />
        <ReferenceLine label={messages.contractHash} value={snapshot.contentHash} />
      </TechnicalReferences>
    </section>
  );
}

function SnapshotLine({ label, value }: { label: string | undefined; value: string }) {
  return <div><dt>{label}</dt><dd><bdi>{value}</bdi></dd></div>;
}

function ReferenceLine({ label, value }: { label: string | undefined; value: string }) {
  return <div><dt>{label}</dt><dd dir="ltr" title={value}>{shortReference(value, 10)}</dd></div>;
}

/** What both parties agreed. A group with nothing in it is not shown: a contract without exclusion does not say « none ». */
function AgreedItems({ items, messages }: { items: Contract["items"]; messages: MissionMessages }) {
  const groups = [
    { title: messages.acceptedDeliverables, items: items.filter((item) => item.type === "DELIVERABLE") },
    { title: messages.acceptedExclusions, items: items.filter((item) => item.type === "EXCLUSION") },
    { title: messages.contractObligations, items: items.filter((item) => item.type !== "DELIVERABLE" && item.type !== "EXCLUSION") },
  ].filter((group) => group.items.length > 0);
  if (!groups.length) return null;
  return (
    <div className="ws-pair">
      {groups.map((group) => (
        <section key={group.title}>
          <h5>{group.title}</h5>
          <ul className="ws-checks">{group.items.map((item) => <li key={item.id}><Check className="size-4" aria-hidden /><span dir="auto">{item.label}</span></li>)}</ul>
        </section>
      ))}
    </div>
  );
}

const signerNames: readonly [string, string, string][] = [
  ["CLIENT", "Client", "العميل"],
  ["PROVIDER", "Prestataire", "مقدم الخدمة"],
  ["FRANCHISE", "Franchisé", "صاحب الامتياز"],
];

/** The signer role is recorded with its level (CLIENT_OWNER, PROVIDER_ADMIN): only the party matters to the reader. */
function signatureRoleLabel(role: string, locale: Locale): string {
  const party = signerNames.find(([prefix]) => role.startsWith(prefix));
  if (party) return locale === "ar" ? party[2] : party[1];
  return locale === "ar" ? "ماتريسيا" : "Matricia";
}

const signatureMethods: Record<string, [string, string]> = {
  EXPLICIT_CONFIRMATION: ["Confirmation explicite", "تأكيد صريح"],
  QUALIFIED_SIGNATURE: ["Signature qualifiée", "توقيع مؤهل"],
  ADVANCED_SIGNATURE: ["Signature avancée", "توقيع متقدم"],
  LOCAL_DEMO: ["Signature de démonstration", "توقيع تجريبي"],
};

function signatureMethodLabel(method: string, locale: Locale): string {
  const known = signatureMethods[method];
  if (known) return locale === "ar" ? known[1] : known[0];
  return locale === "ar" ? "توقيع إلكتروني" : "Signature électronique";
}

function SignatureList({ signatures, locale, messages }: { signatures: ContractSignature[]; locale: Locale; messages: MissionMessages }) {
  return (
    <section>
      <h5>{messages.recordedSignatures} ({signatures.length}/2)</h5>
      {signatures.length ? (
        <>
          <ol className="ws-lines ws-lines--list">
            {signatures.map((signature) => (
              <li key={signature.id}>
                <span><strong>{signatureRoleLabel(signature.signerRole, locale)}</strong> · {signatureMethodLabel(signature.method, locale)}</span>
                <time dateTime={signature.signedAt}>{serializedDateLabel(signature.signedAt, signature.signedAtLabel, locale)}</time>
              </li>
            ))}
          </ol>
          <TechnicalReferences locale={locale}>
            {signatures.flatMap((signature) => [
              <ReferenceLine key={`${signature.id}-organization`} label={`${signatureRoleLabel(signature.signerRole, locale)} — ${messages.signerOrganization}`} value={signature.organizationId} />,
              <ReferenceLine key={`${signature.id}-evidence`} label={`${signatureRoleLabel(signature.signerRole, locale)} — ${messages.evidenceHash}`} value={signature.evidenceHash} />,
            ])}
          </TechnicalReferences>
        </>
      ) : <p>{messages.noSignature}</p>}
    </section>
  );
}

/** Identifiers and fingerprints stay available for audits, folded away from the reading path. */
function TechnicalReferences({ locale, children }: { locale: Locale; children: ReactNode }) {
  return (
    <details className="ws-more">
      <summary>{locale === "ar" ? "المراجع التقنية للتحقق" : "Références techniques de vérification"}</summary>
      <dl className="ws-lines">{children}</dl>
    </details>
  );
}
