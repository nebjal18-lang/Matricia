"use client";

import { useActionState } from "react";
import Link from "@/modules/shared/ui/intent-link";
import { CalendarDays, CheckCircle2, Coins, Lightbulb, MapPin, Save, Sparkles, Target, PencilLine } from "lucide-react";
import { WorkspaceHeading } from "@/modules/shared/ui/workspace-figures";
import { Button } from "@/modules/shared/ui/button";
import { Input } from "@/modules/shared/ui/input";
import { Textarea } from "@/modules/shared/ui/textarea";
import { spaceCopy } from "@/modules/client/data/spaces/copy";
import { moroccoRegionLabel, moroccoRegions } from "@/modules/shared/lib/geo/morocco-regions";
import type { ClientRfqMessages } from "./messages";
import { createRequestAction, type ActionState } from "./actions";

const idle: ActionState = { status: "idle" };

type RequestFormShared = {
  organizationId: string;
  organizationName: string;
  serviceName: string;
  title: string;
  description: string;
  regionCode?: string;
  siteId?: string | null;
};

export type RequestFormContext =
  | (RequestFormShared & { source: "opportunity"; opportunityId: string })
  | (RequestFormShared & { source: "benefit"; redemptionId:string; rowVersion:string; idempotencyKey:string })
  | (RequestFormShared & { source: "need"; intakeId: string; serviceCode: string });

export type RequestSiteOption = { id: string; nameFr: string; nameAr: string };

export function RequestForm({
  locale,
  context,
  messages,
  sites = [],
}: {
  locale: "fr" | "ar";
  context: RequestFormContext;
  messages: ClientRfqMessages;
  sites?: RequestSiteOption[];
}) {
  const [state, action, pending] = useActionState(createRequestAction, idle);
  const c = spaceCopy(locale);
  const siteLabel = sites.find((site) => site.id === context.siteId);
  const siteName = siteLabel ? (locale === "ar" ? siteLabel.nameAr : siteLabel.nameFr) : context.organizationName;

  return (
    <form action={action} className="client-wizard">
      <input type="hidden" name="locale" value={locale} />
      {context.source === "opportunity" ? (
        <input type="hidden" name="opportunityId" value={context.opportunityId} />
      ) : context.source === "benefit" ? (<><input type="hidden" name="benefitRedemptionId" value={context.redemptionId}/><input type="hidden" name="benefitRowVersion" value={context.rowVersion}/><input type="hidden" name="benefitIdempotencyKey" value={context.idempotencyKey}/></>) : (
        <>
          <input type="hidden" name="intakeId" value={context.intakeId} />
          <input type="hidden" name="serviceCode" value={context.serviceCode} />
        </>
      )}
      <input type="hidden" name="organizationId" value={context.organizationId} />
      <input type="hidden" name="currency" value="MAD" />

      <p className="client-access-note" role="status">{messages.draftNotice}</p>

      <div className="client-wizard-layout">
        <article className="client-card">
          <WorkspaceHeading id="request-form-1" Icon={PencilLine} title={c.wizardNeedTitle} detail={c.wizardNeedLead} />
          <section aria-labelledby="request-context" className="client-wizard-context">
            <h3 id="request-context">{context.title}</h3>
            <dl className="client-fact-grid">
              <div>
                <dt>{messages.organization}</dt>
                <dd>{context.organizationName}</dd>
              </div>
              <div>
                <dt>{messages.suggestedSolution}</dt>
                <dd>{context.serviceName}</dd>
              </div>
            </dl>
            <p>{messages.contextDerived}</p>
          </section>
          <div className="client-wizard-fields">
            <div className="client-wizard-grid">
              <Field label={c.yourObjective}>
                <Input name="objectiveDisplay" defaultValue={context.title} disabled aria-describedby="objective-help" />
                <span id="objective-help">{c.objectiveHelp}</span>
              </Field>
              <Field label={c.expectedResult} required>
                <Textarea name="description" required minLength={10} maxLength={8000} rows={4} defaultValue={context.description} aria-describedby="expected-help" />
                <span id="expected-help">{c.expectedHelp}</span>
              </Field>
            </div>
            <div className="client-wizard-grid">
              <Field label={c.siteConcerned}>
                {sites.length === 0 ? (
                  <p>{messages.noCompanySite}</p>
                ) : (
                  <select name="siteId" defaultValue={context.siteId ?? ""}>
                    <option value="">{locale === "ar" ? "بدون موقع" : "Aucun site"}</option>
                    {sites.map((site) => (
                      <option key={site.id} value={site.id}>{locale === "ar" ? site.nameAr : site.nameFr}</option>
                    ))}
                  </select>
                )}
                <span>{c.siteHelp}</span>
              </Field>
              <Field label={c.desiredStart}>
                <Input type="date" name="desiredDate" />
                <span>{c.startHelp}</span>
              </Field>
              <Field label={c.budgetRange}>
                <Input name="budget" inputMode="decimal" dir="ltr" placeholder="15 000,00…" aria-describedby="budget-help" autoComplete="off" />
                <span id="budget-help">{c.budgetHelpRange}</span>
              </Field>
              <Field label={messages.urgency}>
                <select name="urgency" defaultValue="NORMAL">
                  <option value="LOW">{messages.urgencies.LOW}</option>
                  <option value="NORMAL">{messages.urgencies.NORMAL}</option>
                  <option value="HIGH">{messages.urgencies.HIGH}</option>
                  <option value="CRITICAL">{messages.urgencies.CRITICAL}</option>
                </select>
              </Field>
              <Field label={messages.region} required>
                <select name="regionCode" required defaultValue={context.regionCode ?? ""}>
                  <option value="" disabled>{messages.chooseRegion}</option>
                  {moroccoRegions.map((region) => (
                    <option key={region.code} value={region.code}>{moroccoRegionLabel(region.code, locale)}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>
          <p className="client-verified">
            <CheckCircle2 className="size-4" aria-hidden />
            {context.source === "benefit" ? (locale === "ar" ? "طلب مرتبط بميزة مكتسبة. يبقى مسودة إلى حين استكمال المعلومات والتحققات المطلوبة." : "Demande liée à un avantage acquis. Elle reste un brouillon tant que les informations et vérifications requises ne sont pas complètes.") : context.source === "need" ? c.prefilledFromNeed : c.prefilledFromBilan}
          </p>
          {state.status === "error" ? (
            <p role="alert">{state.reason === "VALIDATION" ? messages.validation : state.reason === "CONTEXT_REQUIRED" ? messages.contextError : state.reason === "FORBIDDEN" ? messages.notEntitled : messages.actionError}</p>
          ) : null}
          {state.status === "success" && state.requestId ? (
            <p role="status">
              {messages.saved}{" "}
              <Link href={`/${locale}/client/demandes/${state.requestId}?organizationId=${encodeURIComponent(context.organizationId)}`}>{messages.view}</Link>
            </p>
          ) : null}
          <div className="client-wizard-actions">
            <Button type="submit" disabled={pending} className="client-cta">
              <Save className="size-4" aria-hidden />
              {pending ? messages.creating : c.saveDraft}
            </Button>
          </div>
        </article>
        <aside className="client-card client-wizard-aside">
          <header>
            <h2>
              <Sparkles className="size-4" aria-hidden />
              {c.understood}
            </h2>
          </header>
          <p>{c.wizardUnderstoodLead}</p>
          <ul className="client-wizard-summary">
            <li>
              <span className="client-feed-icon" data-tone="violet"><Target className="size-4" aria-hidden /></span>
              <span>
                <strong>{c.yourObjective}</strong>
                <small>{context.title}</small>
              </span>
            </li>
            <li>
              <span className="client-feed-icon" data-tone="sky"><Sparkles className="size-4" aria-hidden /></span>
              <span>
                <strong>{c.expectedResult}</strong>
                <small>{context.description}</small>
              </span>
            </li>
            <li>
              <span className="client-feed-icon" data-tone="peach"><MapPin className="size-4" aria-hidden /></span>
              <span>
                <strong>{c.siteConcerned}</strong>
                <small>{siteName}</small>
              </span>
            </li>
            <li>
              <span className="client-feed-icon" data-tone="mint"><CalendarDays className="size-4" aria-hidden /></span>
              <span>
                <strong>{c.desiredDateLabel}</strong>
                <small>{c.startHelp}</small>
              </span>
            </li>
            <li>
              <span className="client-feed-icon" data-tone="violet"><Coins className="size-4" aria-hidden /></span>
              <span>
                <strong>{c.estimatedBudget}</strong>
                <small>{context.serviceName}</small>
              </span>
            </li>
          </ul>
          <p className="client-wizard-tip">
            <Lightbulb className="size-4" aria-hidden />
            {c.wizardNextTip}
          </p>
        </aside>
      </div>
    </form>
  );
}

function Field({
  label,
  required,
  children,
}: {
  label: string;
  hint?: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label className="client-wizard-field">
      <span>
        {label}
        {required ? <abbr title="required">*</abbr> : null}
      </span>
      {children}
    </label>
  );
}
