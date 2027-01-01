"use client";

import { useActionState,useState } from "react";
import { History,Link2 } from "lucide-react";
import { formatCivilDay } from "@/modules/shared/lib/format/display";
import { WorkspaceEmpty,WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { expiredDocuments,reusableDocuments } from "@/modules/client/data/documents/expiry";
import type { DocumentVault } from "@/modules/client/data/documents/server-repository";
import { documentTypeLabel,vaultTargetLabel } from "@/modules/client/data/spaces/documents-view";
import { linkDocument,revokeDocument,type State } from "./actions";
import { messages } from "./messages";

type Locale = "fr" | "ar";
const idle = { status: "idle" } as State;

function Outcome({ state, locale }: { state: State; locale: Locale }) {
  if (state.status === "idle") return null;
  return <p role={state.status === "error" ? "alert" : "status"} className="client-access-note ws-form__wide">{state.status === "error" ? messages[locale].error : messages[locale].success}</p>;
}

export function DocumentVaultPanel({ locale, data, keys }: { locale: Locale; data: DocumentVault; keys: { link: string; revoke: Record<string, string> } }) {
  const m = messages[locale];
  const [state, action, pending] = useActionState(linkDocument, idle);
  const [target, setTarget] = useState("");
  const [type, id] = target.split(":");
  const reusable = reusableDocuments(data.documents.filter((document) => document.status === "VERIFIED" && document.scanStatus === "CLEAN" && document.scanResultId));
  const expired = expiredDocuments(data.documents);
  return (
    <div className="client-stack">
      <section className="client-card" aria-labelledby="link-document">
        <WorkspaceHeading id="link-document" Icon={Link2} title={m.link} detail={m.linkLead} />
        {reusable.length === 0 ? <WorkspaceEmpty Icon={Link2} title={m.empty} /> : (
          <form action={action} className="ws-form">
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="idempotencyKey" value={keys.link} />
            <input type="hidden" name="targetType" value={type ?? ""} />
            <input type="hidden" name="targetId" value={id ?? ""} />
            <label className="ws-field">
              {m.document}
              <select name="documentId" required>
                {reusable.map((document) => <option key={document.id} value={document.id}>{documentTypeLabel(document.type, locale)} · {m.version} {document.version} · {document.fileName}</option>)}
              </select>
            </label>
            <label className="ws-field">
              {m.target}
              <select value={target} onChange={(event) => setTarget(event.target.value)} required>
                <option value="">{m.choose}</option>
                {data.targets.map((item) => <option key={`${item.type}:${item.id}`} value={`${item.type}:${item.id}`}>{vaultTargetLabel(item, locale)}</option>)}
              </select>
            </label>
            <label className="ws-field ws-form__wide">
              {m.purpose}
              <input name="purpose" minLength={3} maxLength={500} required />
            </label>
            <div className="ws-actions ws-form__wide"><button className="client-cta" disabled={pending || !target}>{pending ? m.pending : m.submit}</button></div>
            <Outcome state={state} locale={locale} />
          </form>
        )}
        {expired.length > 0 ? (
          <aside aria-labelledby="expired-documents" className="client-access-note">
            <h3 id="expired-documents">{m.expiredTitle}</h3>
            <p>{m.expiredLead}</p>
            <ul className="ws-lines ws-lines--list">{expired.map((document) => <li key={document.id}><span>{document.fileName}</span><span>{document.expiresOn ? formatCivilDay(document.expiresOn, locale) : "—"}</span></li>)}</ul>
          </aside>
        ) : null}
      </section>
      <section className="client-card" aria-labelledby="binding-history">
        <WorkspaceHeading id="binding-history" Icon={History} tone="peach" title={m.history} detail={m.historyLead} />
        {data.bindings.length === 0 ? <WorkspaceEmpty Icon={History} title={m.none} /> : (
          <div className="ws-cards">
            {data.bindings.map((binding) => <BindingCard key={binding.id} locale={locale} binding={binding} data={data} keyValue={keys.revoke[binding.id] ?? keys.link} />)}
          </div>
        )}
      </section>
    </div>
  );
}

function BindingCard({ locale, binding, data, keyValue }: { locale: Locale; binding: DocumentVault["bindings"][number]; data: DocumentVault; keyValue: string }) {
  const m = messages[locale];
  const [state, action, pending] = useActionState(revokeDocument, idle);
  const document = data.documents.find((item) => item.id === binding.documentId);
  const target = data.targets.find((item) => item.id === binding.targetId && item.type === binding.targetType);
  return (
    <article>
      <div className="ws-cards__head">
        <h3>{document?.fileName ?? (locale === "fr" ? "Document" : "مستند")}</h3>
        <span className="client-status-chip" data-tone={binding.revokedAt ? "peach" : "mint"}>{binding.revokedAt ? m.revoked : m.active}</span>
      </div>
      <p><strong>{target ? vaultTargetLabel(target, locale) : locale === "fr" ? "Dossier de l’organisation" : "ملف المؤسسة"}</strong></p>
      <p>{binding.purpose}</p>
      {binding.revokedAt ? null : (
        <form action={action} className="client-stack">
          <input type="hidden" name="locale" value={locale} />
          <input type="hidden" name="bindingId" value={binding.id} />
          <input type="hidden" name="idempotencyKey" value={keyValue} />
          <label className="ws-field">{m.reason}<input name="reason" minLength={3} maxLength={500} required /></label>
          <div className="ws-actions"><button className="client-ghost-link" disabled={pending}>{pending ? m.revoking : m.revoke}</button></div>
          <Outcome state={state} locale={locale} />
        </form>
      )}
    </article>
  );
}
