import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { singleAdminBootstrapFailure } from "@/modules/admin/data/single-admin-bootstrap/repository";
import { SingleAdminBootstrapPanel } from "./single-admin-bootstrap-panel";
import { singleAdminBootstrapCopy } from "./single-admin-bootstrap-model";

vi.mock("server-only", () => ({}));
vi.mock("@/modules/shared/lib/supabase/server", () => ({ getSupabaseServerClient: vi.fn() }));
vi.mock("./single-admin-bootstrap-actions", () => ({ enableSingleAdminBootstrapAction: vi.fn(), revokeSingleAdminBootstrapAction: vi.fn() }));

const keys = { enableKey: "00000000-0000-4000-8000-000000000001", revokeKey: "00000000-0000-4000-8000-000000000002" };
const open = (mine: boolean) => ({ id: "fb425000-0000-4000-8000-0000000000b1", enabled_at: "2026-12-05T10:00:00Z", expires_at: "2026-12-12T10:00:00Z", reason: "Démarrage avec un seul administrateur", mine });

describe("single admin bootstrap panel", () => {
  for (const locale of ["fr", "ar"] as const) {
    const c = singleAdminBootstrapCopy(locale);
    it("offers a confirmed, time-boxed activation to the only governor in " + locale, () => {
      const html = renderToStaticMarkup(<SingleAdminBootstrapPanel locale={locale} data={{ governor_count: 1, eligible: true, active: false, bootstrap: null }} {...keys}/>);
      expect(html).toContain(c.enable);
      expect(html).toContain('name="days"');
      expect(html).toContain('max="30"');
      expect(html).toContain('name="confirmed"');
      expect(html).toContain(`value="${keys.enableKey}"`);
      expect(html).not.toContain(c.revoke);
    });
    it("shows the end date and the closing form while active in " + locale, () => {
      const html = renderToStaticMarkup(<SingleAdminBootstrapPanel locale={locale} data={{ governor_count: 1, eligible: true, active: true, bootstrap: open(true) }} {...keys}/>);
      expect(html).toContain(c.activeUntil);
      expect(html).toContain(c.revoke);
      expect(html).toContain(`value="${keys.revokeKey}"`);
      expect(html).not.toContain(c.enable);
    });
    it("refuses the mode once a second governor exists in " + locale, () => {
      const html = renderToStaticMarkup(<SingleAdminBootstrapPanel locale={locale} data={{ governor_count: 2, eligible: false, active: false, bootstrap: open(true) }} {...keys}/>);
      expect(html).toContain(c.secondAdmin);
      expect(html).not.toContain("<form");
    });
    it("does not let a governor reopen a mode held by another account in " + locale, () => {
      const html = renderToStaticMarkup(<SingleAdminBootstrapPanel locale={locale} data={{ governor_count: 1, eligible: true, active: false, bootstrap: open(false) }} {...keys}/>);
      expect(html).toContain(c.activeOther);
      expect(html).not.toContain("<form");
    });
  }

  it("maps database refusals to explicit reasons", () => {
    expect(singleAdminBootstrapFailure({ code: "55000", message: "SINGLE_ADMIN_BOOTSTRAP_SECOND_ADMIN_EXISTS" })).toBe("SECOND_ADMIN");
    expect(singleAdminBootstrapFailure({ code: "55000", message: "SINGLE_ADMIN_BOOTSTRAP_ALREADY_ACTIVE" })).toBe("ALREADY_ACTIVE");
    expect(singleAdminBootstrapFailure({ code: "55000", message: "SINGLE_ADMIN_BOOTSTRAP_CAP_REACHED" })).toBe("CAP_REACHED");
    expect(singleAdminBootstrapFailure({ code: "55000", message: "SINGLE_ADMIN_BOOTSTRAP_NOT_ACTIVE" })).toBe("NOT_ACTIVE");
    expect(singleAdminBootstrapFailure({ code: "22023", message: "SINGLE_ADMIN_BOOTSTRAP_INVALID" })).toBe("VALIDATION");
    expect(singleAdminBootstrapFailure({ code: "42501", message: "SINGLE_ADMIN_BOOTSTRAP_DENIED" })).toBe("FORBIDDEN");
    expect(singleAdminBootstrapFailure(null)).toBe("UNAVAILABLE");
  });
});
