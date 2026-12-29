import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ load: vi.fn() }));
vi.mock("@/modules/admin/data/spaces/actors-repository", () => ({ loadAdminClientDirectory: mocks.load }));

import { GET } from "./route";

const organization = (overrides: Record<string, unknown> = {}) => ({
  id: "11111111-1111-4111-8111-111111111111", display_name: "Atlas Conseil", legal_name: "Atlas Conseil SARL",
  status: "ACTIVE", open_requests: 1, open_disputes: 0, ...overrides,
});
const call = (query = "") => GET(new Request(`https://matricia.invalid/fr/administration/clients/export${query}`), { params: Promise.resolve({ locale: "fr" }) });

describe("export de l'annuaire clients", () => {
  beforeEach(() => mocks.load.mockReset());

  it("neutralise une formule saisie comme nom d'entreprise", async () => {
    mocks.load.mockResolvedValue({ reason: null, cases: [], organizations: [organization({ display_name: '=HYPERLINK("https://piege.invalid","ouvrir")', legal_name: "@cmd" })] });
    const response = await call("?q=HYPERLINK");
    const text = await response.text();
    expect(text).toContain(`"'=HYPERLINK(""https://piege.invalid"",""ouvrir"")"`);
    expect(text).toContain(`"'@cmd"`);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("exporte les mêmes organisations que l'écran filtré", async () => {
    mocks.load.mockResolvedValue({ reason: null, cases: [], organizations: [organization(), organization({ display_name: "Rif Distribution", legal_name: "Rif Distribution SA", status: "SUSPENDED" })] });
    const text = await (await call("?status=SUSPENDED")).text();
    expect(text).toContain("Rif Distribution");
    expect(text).not.toContain("Atlas Conseil");
  });

  it("refuse au lieu de produire un fichier vide quand l'accès est interdit", async () => {
    mocks.load.mockResolvedValue({ reason: "FORBIDDEN", cases: [], organizations: [] });
    expect((await call()).status).toBe(403);
    mocks.load.mockResolvedValue({ reason: "QUERY_FAILED", cases: [], organizations: [] });
    expect((await call()).status).toBe(503);
  });
});
