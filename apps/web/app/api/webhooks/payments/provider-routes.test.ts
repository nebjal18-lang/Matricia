import { beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ config: vi.fn(), gateway: vi.fn(), process: vi.fn() }));
vi.mock("@/modules/shared/lib/platform-configuration/runtime", () => ({ getPlatformRuntimeEnvironment: async () => ({ PAYMENT_PROVIDER: "PAYPAL" }) }));
vi.mock("@/modules/shared/lib/env", () => ({ getPaymentRuntimeConfig: mocks.config }));
vi.mock("@matricia/infrastructure", () => ({ createPaymentGateway: mocks.gateway }));
vi.mock("./_shared", () => ({ processPaymentWebhook: mocks.process }));

import { POST as cmiWebhook } from "./cmi/route";
import { POST as paypalWebhook } from "./paypal/route";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.config.mockImplementation((_environment, provider: string) => ({ provider }));
  mocks.gateway.mockImplementation((config: { provider: string }) => ({ code: config.provider }));
  mocks.process.mockResolvedValue(new Response(null, { status: 200 }));
});

it("routes CMI callbacks to CMI even when PayPal is the default", async () => {
  const request = new Request("https://example.test/api/webhooks/payments/cmi", { method: "POST" });
  expect((await cmiWebhook(request)).status).toBe(200);
  expect(mocks.config).toHaveBeenCalledWith(expect.objectContaining({ PAYMENT_PROVIDER: "PAYPAL" }), "CMI");
  expect(mocks.process).toHaveBeenCalledWith(request, expect.objectContaining({ code: "CMI" }), {}, "application/x-www-form-urlencoded");
});

it("routes PayPal callbacks to PayPal when another provider is the default", async () => {
  const request = new Request("https://example.test/api/webhooks/payments/paypal", { method: "POST" });
  expect((await paypalWebhook(request)).status).toBe(200);
  expect(mocks.config).toHaveBeenCalledWith(expect.objectContaining({ PAYMENT_PROVIDER: "PAYPAL" }), "PAYPAL");
  expect(mocks.process).toHaveBeenCalledWith(request, expect.objectContaining({ code: "PAYPAL" }), expect.any(Object), "application/json");
});

it("fails closed before processing when provider configuration is refused", async () => {
  mocks.config.mockImplementation(() => { throw new Error("PAYMENT_PROVIDER_DISABLED"); });
  expect((await cmiWebhook(new Request("https://example.test/api/webhooks/payments/cmi", { method: "POST" }))).status).toBe(503);
  expect(mocks.process).not.toHaveBeenCalled();
});
