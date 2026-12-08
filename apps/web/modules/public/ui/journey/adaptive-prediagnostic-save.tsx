"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition, type ReactNode } from "react";
import { CheckCircle2 } from "lucide-react";
import type { Locale } from "@/modules/shared/lib/i18n/locale";
import { connexionHref } from "@/modules/shared/lib/auth/connexion-href";
import { getAdaptivePrediagnosticCopy } from "@/modules/public/data/prediagnostic/copy";
import styles from "./diagnostic-premium.module.css";

export type PrediagnosticAccount = { authenticated: boolean; organizations: readonly { id: string; name: string }[] };
export type SavePrediagnosticAction = (input: unknown) => Promise<
  | { status: "success"; intakeId: string }
  | { status: "error"; reason: "VALIDATION" | "FORBIDDEN" | "UNAVAILABLE" | "RULES_CHANGED" }
>;
type SaveState = { status: "idle" } | { status: "success" } | { status: "error"; reason: "VALIDATION" | "FORBIDDEN" | "UNAVAILABLE" | "RULES_CHANGED" };

/** Saves the finished prediagnostic in one of the client's organizations, or explains how to get there. */
export function PrediagnosticSaveBlock({ locale, account, saveAction, state, focusOnMount }: {
  locale: Locale; account: PrediagnosticAccount; saveAction: SavePrediagnosticAction; state: unknown; focusOnMount: boolean;
}) {
  const copy = getAdaptivePrediagnosticCopy(locale).save;
  const [organizationId, setOrganizationId] = useState(account.organizations[0]?.id ?? "");
  const [saveState, setSaveState] = useState<SaveState>({ status: "idle" });
  const [pending, startTransition] = useTransition();
  const headingRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (!focusOnMount) return;
    headingRef.current?.scrollIntoView({ block: "center" });
    headingRef.current?.focus();
  }, [focusOnMount]);
  const resumeHref = `/${locale}/diagnostic?reprendre=enregistrer`;
  const selected = account.organizations.find((organization) => organization.id === organizationId);

  let body: ReactNode;
  if (!account.authenticated) {
    body = (
      <>
        <p className={styles.questionHelp}>{copy.signIn}</p>
        <div className={styles.stackActions}>
          <Link className={styles.secondaryWide} href={connexionHref(locale, { mode: "inscription", role: "client", next: resumeHref })}>{copy.createAccount}</Link>
          <Link className={styles.secondaryWide} href={connexionHref(locale, { next: resumeHref })}>{copy.existingAccount}</Link>
        </div>
      </>
    );
  } else if (!account.organizations.length) {
    body = (
      <>
        <p className={styles.questionHelp}>{copy.noOrganization}</p>
        <div className={styles.stackActions}>
          <Link className={styles.secondaryWide} href={`/${locale}/organisation?role=client&next=${encodeURIComponent(resumeHref)}`}>{copy.setupOrganization}</Link>
        </div>
      </>
    );
  } else if (saveState.status === "success") {
    body = (
      <p role="status" className={styles.note} data-saved>
        <CheckCircle2 aria-hidden="true" className="inline" size={18} /> {copy.saved}{" "}
        <Link href={`/${locale}/client/diagnostics`}>{copy.open}</Link>
      </p>
    );
  } else {
    body = (
      <>
        {account.organizations.length > 1 ? (
          <div className={styles.orgGrid} role="radiogroup" aria-label={copy.chooseOrganization}>
            {account.organizations.map((organization) => {
              const checked = organization.id === organizationId;
              return (
                <button key={organization.id} type="button" role="radio" aria-checked={checked} className={checked ? `${styles.orgCard} ${styles.orgCardSelected}` : styles.orgCard} onClick={() => setOrganizationId(organization.id)}>
                  <strong>{organization.name}</strong>
                </button>
              );
            })}
          </div>
        ) : null}
        <div className={styles.stackActions}>
          <button
            type="button"
            className={styles.secondaryWide}
            data-save
            disabled={pending || !selected}
            onClick={() => startTransition(async () => {
              const response = await saveAction({ organizationId, state }).catch(() => ({ status: "error", reason: "UNAVAILABLE" } as const));
              setSaveState(response.status === "success" ? { status: "success" } : { status: "error", reason: response.reason });
            })}
          >
            {pending ? copy.saving : copy.saveIn(selected?.name ?? "")}
          </button>
        </div>
        {saveState.status === "error" ? <p role="alert" className={styles.note}>{copy.errors[saveState.reason]}</p> : null}
      </>
    );
  }

  return (
    <section className={styles.adaptiveBlock} aria-labelledby="prediagnostic-save-title" data-save-block>
      <h2 id="prediagnostic-save-title" ref={headingRef} tabIndex={-1}>{copy.title}</h2>
      <p className={styles.questionHelp}>{copy.intro}</p>
      {body}
    </section>
  );
}
