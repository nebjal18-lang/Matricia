import { renderToStaticMarkup } from "react-dom/server";
import { afterEach,describe,expect,it,vi } from "vitest";

vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn(), getServerAuthUser: vi.fn() }));

import { loadProviderGlobalAvailability } from "@/modules/provider/data/availability/repository";
import { globalAvailabilityBlock } from "@/modules/provider/data/qualification/capacity-summary";
import { ServicesBoard } from "@/modules/provider/screens/services/services-board";
import { getSupabaseServerClient } from "@/modules/shared/lib/supabase/server";

type Row = { capacity_status: string; effective_from: string; effective_until: string | null };

function clientReturning(rows: Row[]) {
  const builder = { select: () => builder, eq: () => builder, is: () => builder, order: () => builder, limit: async () => ({ data: rows, error: null }) };
  return { from: () => builder } as unknown as Awaited<ReturnType<typeof getSupabaseServerClient>>;
}

const service = {
  id: "service", code: "SRV", label: { fr: "Audit", ar: "تدقيق" }, libraryLabel: { fr: "Informatique", ar: "معلوميات" },
  capacityStatus: "AVAILABLE", requestStatus: "DECIDED", leadTimeDays: 3, eligibility: { eligible: true, reasons: [], decisionVersion: 1, ruleVersion: null, checkedAt: null },
} as never;

describe("provider-wide availability", () => {
  afterEach(() => vi.mocked(getSupabaseServerClient).mockReset());

  it("blocks new requests only when full or paused", () => {
    expect(["AVAILABLE", "LIMITED", "FULL", "PAUSED", null].map(globalAvailabilityBlock)).toEqual([null, null, "FULL", "PAUSED", null]);
  });

  it("ignores a declaration that is no longer in force, like the matching rule", async () => {
    vi.mocked(getSupabaseServerClient).mockResolvedValue(clientReturning([
      { capacity_status: "PAUSED", effective_from: "2020-01-01T00:00:00Z", effective_until: "2020-02-01T00:00:00Z" },
      { capacity_status: "AVAILABLE", effective_from: "2019-01-01T00:00:00Z", effective_until: null },
    ]));
    await expect(loadProviderGlobalAvailability("organization")).resolves.toBe("AVAILABLE");
  });

  it("says on the services page that a pause excludes even an available service", () => {
    for (const [locale, sentence] of [["fr", "aucune demande ne vous est proposée"], ["ar", "لا يُقترح عليكم أي طلب"]] as const) {
      const paused = renderToStaticMarkup(<ServicesBoard locale={locale} query="" services={[service]} availabilityBlock="PAUSED" />);
      expect(paused).toContain('data-availability-block="PAUSED"');
      expect(paused).toContain(sentence);
      expect(renderToStaticMarkup(<ServicesBoard locale={locale} query="" services={[service]} />)).not.toContain("data-availability-block");
    }
  });
});
