import { afterEach, beforeEach, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ runtime: vi.fn(), config: vi.fn(), gateway: vi.fn() }));
vi.mock("./platform-configuration/runtime", () => ({ getPlatformRuntimeEnvironment: mocks.runtime }));
vi.mock("./env", () => ({ getPaymentRuntimeConfig: mocks.config }));
vi.mock("@matricia/infrastructure", () => ({ createPaymentGateway: mocks.gateway }));

import { availablePaymentGateways } from "./payment-availability";

beforeEach(() => {
  vi.clearAllMocks();
  vi.stubEnv("PAYMENT_PROVIDER_ALLOWLIST", "PAYPAL,CMI");
  vi.stubEnv("CMI_GATEWAY_URL", "https://testpayment.cmi.co.ma/fim/est3Dgate");
  vi.stubEnv("CMI_GATEWAY_ALLOWED_HOSTS", "testpayment.cmi.co.ma");
  mocks.runtime.mockResolvedValue({ APP_ENV: "STAGING", CMI_GATEWAY_URL: "https://testpayment.cmi.co.ma/fim/est3Dgate" });
  mocks.config.mockImplementation((_env, provider: string) => ({ provider }));
  mocks.gateway.mockImplementation((config: { provider: string }) => ({ providerEnvironment: config.provider === "DEMO" ? "DEMO" : "SANDBOX" }));
});
afterEach(() => vi.unstubAllEnvs());

it("offers only gateways attested for the current environment", async () => {
  expect(await availablePaymentGateways()).toEqual(["PAYPAL", "CMI", "DEMO"]);
  mocks.runtime.mockResolvedValueOnce({ APP_ENV: "PRODUCTION", CMI_GATEWAY_URL: "https://testpayment.cmi.co.ma/fim/est3Dgate" });
  mocks.gateway.mockImplementation((config: { provider: string }) => ({ providerEnvironment: config.provider === "PAYPAL" ? "LIVE" : "UNVERIFIED" }));
  expect(await availablePaymentGateways()).toEqual(["PAYPAL"]);
});

it("hides disabled or unconfigured gateways", async () => {
  mocks.config.mockImplementation((_env, provider: string) => {
    if (provider !== "CMI") throw new Error("PAYMENT_PROVIDER_DISABLED");
    return { provider };
  });
  expect(await availablePaymentGateways()).toEqual(["CMI"]);
  mocks.runtime.mockRejectedValueOnce(new Error("configuration unavailable"));
  expect(await availablePaymentGateways()).toEqual([]);
});

it("hides a CMI checkout when the deployed CSP allows another host", async () => {
  mocks.runtime.mockResolvedValueOnce({ APP_ENV: "STAGING", CMI_GATEWAY_URL: "https://other-cmi.example/fim/est3Dgate" });
  expect(await availablePaymentGateways()).toEqual(["PAYPAL", "DEMO"]);
});
