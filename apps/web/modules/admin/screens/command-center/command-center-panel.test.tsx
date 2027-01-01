import { renderToStaticMarkup } from "react-dom/server";
import type { ComponentPropsWithoutRef } from "react";
import { describe,expect,it,vi } from "vitest";

vi.mock("@/modules/shared/ui/button", () => ({
  Button: ({ children, variant, ...props }: ComponentPropsWithoutRef<"button"> & { variant?: string }) => (
    <button data-variant={variant} {...props}>{children}</button>
  ),
}));
vi.mock("@/modules/shared/ui/input", () => ({ Input: (p: ComponentPropsWithoutRef<"input">) => <input {...p} /> }));
vi.mock("@/modules/shared/ui/label", () => ({ Label: ({ children, ...p }: ComponentPropsWithoutRef<"label">) => <label {...p}>{children}</label> }));
vi.mock("@/modules/shared/ui/textarea", () => ({ Textarea: (p: ComponentPropsWithoutRef<"textarea">) => <textarea {...p} /> }));
vi.mock("./actions", () => ({
  claimAdminWork: async () => ({ status: "idle" }),
  resolveAdminWork: async () => ({ status: "idle" }),
  requestActionFromCenter: async () => ({ status: "idle" }),
  decideAdminAction: async () => ({ status: "idle" }),
  sweepExceptionsFromCenter: async () => ({ status: "idle" }),
}));

import { CommandCenterPanel } from "./command-center-panel";
import { getCommandCenterMessages } from "./messages";

const id = "11111111-1111-4111-8111-111111111111";
const dashboard = {
  workItems: [{
    id,
    queueKey: "EXCEPTIONS",
    queueLabelFr: "Exceptions",
    queueLabelAr: "الاستثناءات",
    organizationId: null,
    sourceKind: "EXCEPTION",
    resourceType: "case",
    resourceId: "C-1",
    titleFr: "Décision requise",
    titleAr: "قرار مطلوب",
    priority: "CRITICAL" as const,
    status: "OPEN",
    dueAt: "2026-09-12T10:00:00.000Z",
    assignedTo: null,
    rowVersion: 1,
  }],
  actions: [{
    id,
    workItemId: null,
    organizationId: null,
    actionType: "SUSPEND_ENTITY",
    targetEnvironment: "STAGING",
    resourceType: "provider",
    resourceId: "P-1",
    reason: "Contrôle humain requis",
    approvalsRequired: 2,
    status: "PENDING_APPROVAL",
    requestedAt: "2026-09-12T09:00:00.000Z",
    rowVersion: 1,
  }],
};
const keys = Array.from({ length: 4 }, (_, i) => `${i + 1}`.padStart(8, "0") + "-0000-4000-8000-000000000000");

describe("CommandCenterPanel", () => {
  it("clears the action context when the critical filter has no matching dossier", () => {
    const html = renderToStaticMarkup(
      <CommandCenterPanel
        dashboard={{ ...dashboard, workItems: [{ ...dashboard.workItems[0]!, priority: "HIGH" }] }}
        query="?focus=critical"
        locale="fr"
        m={getCommandCenterMessages("fr")}
        keys={keys}
        currentTime="2026-09-12T12:00:00.000Z"
      />,
    );
    expect(html).toContain("0 résultat");
    expect(html).not.toContain('data-work-item-id=');
    expect(html).not.toContain('data-selected="true"');
  });

  it("keeps the selected action within the critical filter", () => {
    const html = renderToStaticMarkup(
      <CommandCenterPanel dashboard={dashboard} query="?focus=critical" locale="fr" m={getCommandCenterMessages("fr")} keys={keys} currentTime="2026-09-12T12:00:00.000Z" />,
    );
    expect(html).toContain("1 résultat");
    expect(html).toContain(`data-work-item-id="${id}"`);
    expect(html).toContain('data-selected="true"');
    expect(html).not.toContain('data-action-request-id=');
  });

  it("pages a long queue through the URL, twenty dossiers at a time", () => {
    const workItems = Array.from({ length: 25 }, (_, index) => ({
      ...dashboard.workItems[0]!,
      id: `${String(index + 1).padStart(8, "0")}-1111-4111-8111-111111111111`,
      priority: "HIGH" as const,
    }));
    const many = { ...dashboard, workItems, actions: [] };
    const manyKeys = Array.from({ length: 60 }, (_, i) => `${i + 1}`.padStart(8, "0") + "-0000-4000-8000-000000000000");
    const render = (query: string) => renderToStaticMarkup(
      <CommandCenterPanel dashboard={many} query={query} locale="fr" m={getCommandCenterMessages("fr")} keys={manyKeys} currentTime="2026-09-12T12:00:00.000Z" />,
    );
    const first = render("");
    expect(first.match(/<tr[^>]*data-work-item-id=/gu)?.length ?? first.match(/data-kind="work"/gu)?.length).toBe(20);
    expect(first).toContain("Dossiers 1–20 sur 25");
    expect(first).toContain("Page 1 sur 2");
    expect(first).toContain('href="/fr/administration/command-center?page=2#command-work-items"');
    const second = render("?page=2");
    expect(second).toContain("Dossiers 21–25 sur 25");
    expect(second).toContain('rel="prev"');
    expect(second).not.toContain('rel="next"');
    const beyond = render("?page=99");
    expect(beyond).toContain("Page 2 sur 2");
  });

  it("associe chaque champ à un libellé et expose des retours live", () => {
    const html = renderToStaticMarkup(
      <CommandCenterPanel dashboard={{ ...dashboard, workItems: [{ ...dashboard.workItems[0]!, organizationId: id, assignedTo: id }] }} locale="fr" m={getCommandCenterMessages("fr")} keys={keys} currentTime="2026-09-12T12:00:00.000Z" />,
    );
    const controls = [...html.matchAll(/<(?:input|select|textarea)[^>]*\sid="([^"]+)"/g)].map((x) => x[1]);
    const labels = [...html.matchAll(/<label[^>]+for="([^"]+)"/g)].map((x) => x[1]);
    expect(labels.filter((x) => !controls.includes(x))).toEqual([]);
    expect((html.match(/aria-live="polite"/g) ?? []).length).toBeGreaterThanOrEqual(2);
    expect(html).toContain("Dossier concerné");
    expect(html).not.toMatch(/UUID|JSON|SHA-256/);
    expect(html).toContain('name="workItemId"');
    expect(html).toContain("Chercher les anomalies");
    expect(html).toContain("admin-org-layout");
    expect(html).toContain("client-space-table");
    expect(html).toContain("admin-treat-rail");
    expect(html).toContain("Approbation");
    expect(html).toContain("Exceptions");
  });

  it("propose l’accès d’assistance seulement pour un dossier pris en charge, et rien d’autre", () => {
    const render = (workItems: typeof dashboard.workItems) => renderToStaticMarkup(<CommandCenterPanel dashboard={{ ...dashboard, workItems }} locale="fr" m={getCommandCenterMessages("fr")} keys={keys} currentTime="2026-09-12T12:00:00.000Z" />);
    expect(render(dashboard.workItems)).not.toContain('name="supportMinutes"');
    const taken = render([{ ...dashboard.workItems[0]!, organizationId: id, assignedTo: id } as never]);
    expect(taken).toContain('name="supportMinutes"');
    expect(taken).not.toContain('name="actionType"');
    expect(taken).not.toContain('name="targetEnvironment"');
  });

  it("rend l’arabe RTL dans un conteneur mobile sans largeur fixe", () => {
    const html = renderToStaticMarkup(
      <div dir="rtl" lang="ar">
        <CommandCenterPanel dashboard={dashboard} locale="ar" m={getCommandCenterMessages("ar")} keys={keys} currentTime="2026-09-12T12:00:00.000Z" />
      </div>,
    );
    expect(html).toContain('dir="rtl"');
    expect(html).toContain("الملفات قيد المعالجة");
    expect(html).toContain("w-full sm:w-auto");
    expect(html).not.toMatch(/(?:min-w|max-w|w)-\[(?:[4-9]\d\d|\d{4,})px\]/);
  });
});

it.each(["fr", "ar"] as const)("keeps organization and search when changing the approval status in %s", (locale) => {
  const html = renderToStaticMarkup(
    <CommandCenterPanel
      dashboard={{ ...dashboard, workItems: [{ ...dashboard.workItems[0]!, resourceType: "QUOTE", resourceId: "quote-123" }], actionPage: 3, actionStatus: "FAILED" }}
      query="?organizationId=org-1&q=review&actionPage=3&actionStatus=FAILED"
      locale={locale}
      m={getCommandCenterMessages(locale)}
      keys={keys}
      currentTime="2026-09-12T12:00:00.000Z"
    />,
  );
  const filterForm = html.match(/<form\b(?=[^>]*method="get")[\s\S]*?<\/form>/)?.[0];
  expect(filterForm).toBeDefined();
  expect(filterForm).toContain('name="organizationId" value="org-1"');
  expect(filterForm).toContain('name="q" value="review"');
  expect(filterForm).not.toContain('name="actionPage"');
  expect(html).toContain(`/${locale}/administration/devis/quote-123?organizationId=org-1`);
});

it("surfaces SLA breach and opens claim in the contextual rail for the selected file", () => {
  const html = renderToStaticMarkup(
    <CommandCenterPanel
      dashboard={dashboard}
      locale="fr"
      m={getCommandCenterMessages("fr")}
      keys={keys}
      currentTime="2026-11-13T12:00:00.000Z"
    />,
  );
  expect(html).toContain("Délai dépassé");
  expect(html).toContain('data-overdue="true"');
  expect(html).toContain("Prendre en charge");
  expect(html).toContain('data-selected="true"');
  expect(html).toContain("admin-triage-forms");
  expect(html).toContain("admin-row-menu");
  expect(html).toContain("Dossiers à traiter");
  expect(html.indexOf("Dossiers à traiter")).toBeLessThan(html.indexOf("Chercher les anomalies"));
  expect(html).toContain("Consulter la fiche");
  expect(html).toContain("Traiter la demande");
  expect(html).toContain("Voir les 11 étapes métier");
  expect(html).not.toContain("admin-work-action-form--primary");
});

it("keeps distinct identities for two similar attribution requests A and B", () => {
  const actionA = {
    ...dashboard.actions[0]!,
    id: "aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa",
    workItemId: "wa",
    resourceType: "mission",
    resourceId: "mission-alpha-1111-4111-8111-111111111111",
    actionType: "ASSIGN_CASE" as const,
    reason: "Attribution démo — Atlas Mining (mission).",
    status: "PENDING_APPROVAL" as const,
    canDecide: true,
  };
  const actionB = {
    ...dashboard.actions[0]!,
    id: "bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb",
    workItemId: "wb",
    resourceType: "organization",
    resourceId: "org-bravo-2222-4222-8222-222222222222",
    actionType: "ASSIGN_CASE" as const,
    reason: "Attribution démo — Coop Tadla (organization).",
    status: "PENDING_APPROVAL" as const,
    canDecide: true,
  };
  const html = renderToStaticMarkup(
    <CommandCenterPanel
      dashboard={{ ...dashboard, workItems: [], actions: [actionA, actionB] }}
      locale="fr"
      m={getCommandCenterMessages("fr")}
      keys={keys}
      currentTime="2026-11-13T12:00:00.000Z"
      enrichment={{
        wa: { organization_name: "Atlas Mining", assignee_label: null },
        wb: { organization_name: "Coop Tadla", assignee_label: null },
      }}
    />,
  );
  expect(html).toContain("Atlas Mining");
  expect(html).toContain("Coop Tadla");
  expect(html).toContain('data-action-request-id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"');
  expect(html).toContain('data-resource-id="mission-alpha-1111-4111-8111-111111111111"');
  expect(html).toContain("Approuver l’attribution");
  // Default selection is first row (A); panel must bind the same action id.
  expect(html).toMatch(/admin-treat-rail[\s\S]*data-action-request-id="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"/);
  expect(html).toContain('name="actionRequestId" value="aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa"');
});

it("hides Approuver when canDecide is false before any submit", () => {
  const action = {
    ...dashboard.actions[0]!,
    id: "cccccccc-cccc-4ccc-8ccc-cccccccccccc",
    status: "PENDING_APPROVAL" as const,
    canDecide: false,
  };
  const html = renderToStaticMarkup(
    <CommandCenterPanel
      dashboard={{ ...dashboard, workItems: [], actions: [action] }}
      locale="fr"
      m={getCommandCenterMessages("fr")}
      keys={keys}
      currentTime="2026-11-13T12:00:00.000Z"
    />,
  );
  expect(html).not.toContain("Approuver l’attribution");
  expect(html).toContain("validateur distinct");
  expect(html).not.toContain('name="actionRequestId"');
});

it("humanizes executed sensitive actions without dumping raw technical payloads", () => {
  const resourceId = "5a4a029f-1234-4abc-8def-abcdef012345";
  const resultHash = "ea42a6c0123456789abcdef0123456789abcdef0123456789abcdef012345678";
  const html = renderToStaticMarkup(
    <CommandCenterPanel
      dashboard={{
        ...dashboard,
        workItems: [],
        actions: [{
          ...dashboard.actions[0]!,
          actionType: "MANUAL_EXCEPTION",
          targetEnvironment: "DEVELOPMENT",
          resourceType: "ORGANIZATION",
          resourceId,
          status: "EXECUTED",
          executedAt: "2026-11-08T01:10:27.679938+00:00",
          resultHash,
          reason: "Révision canonique de l’identité prestataire pour le parcours de développement",
        }],
      }}
      locale="fr"
      m={getCommandCenterMessages("fr")}
      keys={keys}
      currentTime="2026-11-08T12:00:00.000Z"
    />,
  );
  expect(html).toContain("Entreprise");
  expect(html).toContain("Preuve d’exécution");
  expect(html).toContain('data-tone="ok"');
  expect(html).toContain(`title="${resourceId}"`);
  expect(html).toContain(`title="${resultHash}"`);
  expect(html).not.toContain(`ORGANIZATION/${resourceId}`);
  expect(html).not.toMatch(new RegExp(`>${resultHash}<`));
  expect(html).not.toMatch(/>2026-11-08T01:10:27/);
  expect(html).not.toMatch(/admin-ref[^>]*>5a4a029f/);
});
