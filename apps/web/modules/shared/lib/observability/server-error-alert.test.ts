import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { createAlertThrottle, describeServerError, reportServerError } from "./server-error-alert";

const env = { MATRICIA_ERROR_ALERT_EMAIL: "ops@example.invalid", RESEND_FROM_EMAIL: "noreply@example.invalid", RESEND_API_KEY: "test-key-that-is-long-enough-000" };
const at = new Date("2026-12-25T10:00:00.000Z");
const report = describeServerError(
  Object.assign(new TypeError("duplicate key for client@example.invalid"), { digest: "123456" }),
  { method: "POST" },
  { routePath: "/[locale]/client/missions/[missionId]", routeType: "action" },
  at,
);

describe("server error alert", () => {
  let logged: string[] = [];
  beforeEach(() => { logged = []; vi.spyOn(console, "error").mockImplementation((line: string) => { logged.push(line); }); });
  afterEach(() => { vi.restoreAllMocks(); });

  it("keeps the kind, reference and route pattern, and never the message", () => {
    expect(report).toEqual({ name: "TypeError", digest: "123456", method: "POST", route: "/[locale]/client/missions/[missionId]", routeType: "action", occurredAt: at.toISOString() });
    expect(JSON.stringify(report)).not.toContain("example.invalid");
  });

  it("replaces anything unexpected instead of copying it", () => {
    const odd = describeServerError({ name: "secret value", digest: "a b" }, { method: "get" }, { routePath: "/x?token=abc" }, at);
    expect(odd).toMatchObject({ name: "Error", digest: null, method: "UNKNOWN", route: "unknown", routeType: "unknown" });
  });

  it("logs every error and sends nothing while no address is configured", async () => {
    const send = vi.fn();
    expect(await reportServerError(report, { ...env, MATRICIA_ERROR_ALERT_EMAIL: "" }, send)).toBe("DISABLED");
    expect(send).not.toHaveBeenCalled();
    expect(JSON.parse(logged[0]!)).toMatchObject({ event: "server_error", digest: "123456" });
  });

  it("sends one e-mail to the operator, without any personal data", async () => {
    const send = vi.fn().mockResolvedValue({ ok: true });
    const allow = createAlertThrottle();
    expect(await reportServerError(report, env, send, allow)).toBe("SENT");
    expect(await reportServerError(report, env, send, allow)).toBe("THROTTLED");
    expect(send).toHaveBeenCalledTimes(1);
    const body = String((send.mock.calls[0]![1] as RequestInit).body);
    expect(JSON.parse(body)).toMatchObject({ to: ["ops@example.invalid"] });
    expect(body).not.toContain("client@example.invalid");
  });

  it("repeats after a quarter hour and stops at ten e-mails an hour", () => {
    const allow = createAlertThrottle();
    const start = at.getTime();
    expect(allow(report, start)).toBe(true);
    expect(allow(report, start + 14 * 60_000)).toBe(false);
    expect(allow(report, start + 15 * 60_000)).toBe(true);
    const others = Array.from({ length: 20 }, (_, index) => allow({ ...report, digest: `other-${index}` }, start + 16 * 60_000));
    expect(others.filter(Boolean)).toHaveLength(8);
  });

  it("never throws when the mail service fails", async () => {
    expect(await reportServerError(report, env, vi.fn().mockRejectedValue(new Error("down")), createAlertThrottle())).toBe("FAILED");
    expect(await reportServerError(report, env, vi.fn().mockResolvedValue({ ok: false }), createAlertThrottle())).toBe("FAILED");
  });
});
