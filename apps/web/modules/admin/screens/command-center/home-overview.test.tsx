import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { adminHomeWork } from "@/modules/admin/data/command-center/home-overview";
import type { AdminWorkItem } from "@/modules/admin/data/command-center/model";
import { AdminHomePace, AdminHomeWorkCards, AdminLaunchReadiness } from "./home-overview";

const NOW = "2026-12-29T12:00:00.000Z", CASE = "11111111-1111-4111-8111-111111111111";
const dispute: AdminWorkItem = {
  id: "a1", queueKey: "EXCEPTIONS", queueLabelFr: "Exceptions", queueLabelAr: "استثناءات", organizationId: CASE, sourceKind: "DISPUTE",
  resourceType: "dispute_case", resourceId: CASE, titleFr: "Médiation à conduire", titleAr: "وساطة مطلوبة", priority: "CRITICAL", status: "OPEN",
  dueAt: "2026-12-28T12:00:00.000Z", assignedTo: null, rowVersion: 1,
};
const cards = (locale: "fr" | "ar", items: AdminWorkItem[]) => renderToStaticMarkup(
  <AdminHomeWorkCards locale={locale} query="" work={adminHomeWork(items, items.length, NOW)} approvals={3} organizationNames={{ a1: { organization_name: "Atelier Souss" } }} now={NOW} />,
);

describe("administration home cards", () => {
  it("opens the case itself and names its company", () => {
    const html = cards("fr", [dispute]);
    expect(html).toContain(`/fr/administration/litiges/${CASE}`);
    expect(html).toContain("Atelier Souss");
    expect(html).toContain("En retard depuis le");
    for (const focus of ["overdue", "critical", "approvals"]) expect(html).toContain(`/fr/administration/command-center?focus=${focus}#command-work-items`);
  });

  it("uses the Arabic title and says when nothing waits", () => {
    expect(cards("ar", [dispute])).toContain("وساطة مطلوبة");
    expect(cards("fr", [])).toContain("Aucun dossier n’attend de décision.");
  });

  it("says when the measure is unavailable instead of drawing zeros", () => {
    const html = renderToStaticMarkup(<AdminHomePace locale="fr" metrics={null} truncated={false} />);
    expect(html).toContain('role="status"');
    expect(html).not.toContain("<svg viewBox");
  });

  it("lists only the settings still missing before the launch", () => {
    const html = renderToStaticMarkup(<AdminLaunchReadiness locale="fr" query="" readiness={{ ready: false, done: 1, total: 2, items: [
      { id: "legal", label: "Mentions légales", detail: "0 sur 11 renseignées.", done: false, href: "/fr/administration/preparation" },
      { id: "catalog", label: "Catalogue", detail: "Complet.", done: true, href: "/fr/administration/catalogue" },
    ] }} />);
    expect(html).toContain("Mentions légales");
    expect(html).not.toContain("Complet.");
    expect(html).toContain("sur 2");
  });
});
