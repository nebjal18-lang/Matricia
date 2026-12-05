import { describe, expect, it } from "vitest";
import { getPaymentRuntimeConfig } from "./env";

const environment = {
  PAYMENT_PROVIDER: "PAYPAL",
  PAYMENT_PROVIDER_ALLOWLIST: "PAYPAL,CMI",
  PAYMENT_LIVE_ENABLED: "false",
  CMI_ENV: "demo",
  CMI_MERCHANT_ID: "merchant-test",
  CMI_STORE_KEY: "store-key-long-enough",
  CMI_GATEWAY_URL: "https://testpayment.cmi.co.ma/fim/est3Dgate",
  CMI_GATEWAY_ALLOWED_HOSTS: "testpayment.cmi.co.ma",
  PAYPAL_ENV: "sandbox",
  PAYPAL_CLIENT_ID: "client-test",
  PAYPAL_CLIENT_SECRET: "secret-test",
  PAYPAL_WEBHOOK_ID: "WEBHOOK123",
  PAYPAL_WEBHOOK_CERT_URL: "https://api-m.sandbox.paypal.com/v1/notifications/certs/CERT-test",
  PAYPAL_WEBHOOK_CERTIFICATE_PEM_BASE64: Buffer.from("-----BEGIN CERTIFICATE-----\nunit-test-only\n-----END CERTIFICATE-----").toString("base64"),
  PAYPAL_ALLOWED_CURRENCIES: "EUR",
};

describe("payment provider selection", () => {
  it("uses the configured default for existing callers and the matching credentials for each webhook", () => {
    expect(getPaymentRuntimeConfig(environment).provider).toBe("PAYPAL");
    const cmi = getPaymentRuntimeConfig(environment, "CMI");
    expect(cmi).toMatchObject({ provider: "CMI", cmi: { environment: "demo", merchantId: "merchant-test" } });
    expect(cmi.paypal).toBeUndefined();
    const paypal = getPaymentRuntimeConfig({ ...environment, PAYMENT_PROVIDER: "CMI" }, "PAYPAL");
    expect(paypal).toMatchObject({ provider: "PAYPAL", paypal: { environment: "sandbox", clientId: "client-test" } });
    expect(paypal.cmi).toBeUndefined();
  });

  it("refuses a provider absent from the server allowlist before reading its credentials", () => {
    expect(() => getPaymentRuntimeConfig({ PAYMENT_PROVIDER: "PAYPAL", PAYMENT_PROVIDER_ALLOWLIST: "PAYPAL" }, "CMI")).toThrow("PAYMENT_PROVIDER_DISABLED");
  });
});
