import { describe,expect,it } from "vitest";
import type { AdminProviderInvoice,AdminProviderPayment } from "@/modules/admin/data/providers/model";
import { providerBalances } from "./provider-balances";

const invoice = (organization: string, outstandingMinor: string, dueOn: string) => ({ providerOrganizationId: organization, providerName: organization, currency: "MAD", outstandingMinor, dueOn }) as AdminProviderInvoice;
const payment = (organization: string, unallocatedMinor: string) => ({ providerOrganizationId: organization, providerName: organization, currency: "MAD", unallocatedMinor }) as AdminProviderPayment;

describe("provider balances", () => {
  it("adds what is owed and what is not matched, biggest debt first", () => {
    expect(providerBalances([invoice("Atlas", "10000", "2027-01-10"), invoice("Atlas", "5000", "2026-12-20"), invoice("Rif", "90000", "2027-02-01"), invoice("Souss", "0", "2026-01-01")], [payment("Atlas", "2500"), payment("Souss", "0")])).toEqual([
      { organizationId: "Rif", name: "Rif", currency: "MAD", outstandingMinor: "90000", unallocatedMinor: "0", openInvoices: 1, oldestDueOn: "2027-02-01" },
      { organizationId: "Atlas", name: "Atlas", currency: "MAD", outstandingMinor: "15000", unallocatedMinor: "2500", openInvoices: 2, oldestDueOn: "2026-12-20" },
    ]);
  });
});
