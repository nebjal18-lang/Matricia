import "server-only";

import { createPaymentGateway } from "@matricia/infrastructure";
import { getPaymentRuntimeConfig } from "./env";
import { getPlatformRuntimeEnvironment } from "./platform-configuration/runtime";
import { paymentFormActionPolicy } from "./payment-form-policy";

export type CheckoutGateway = "PAYPAL" | "CMI" | "DEMO";

/** Show only server-authorized gateways with an attested runtime environment. */
export async function availablePaymentGateways(): Promise<CheckoutGateway[]> {
  let environment: Record<string, string | undefined>;
  try { environment = await getPlatformRuntimeEnvironment(process.env, ["PAYPAL"]); }
  catch { return []; }
  const production = environment.APP_ENV?.trim().toUpperCase() === "PRODUCTION" || environment.VERCEL_ENV === "production";
  const available: CheckoutGateway[] = [];
  for (const code of ["PAYPAL", "CMI", "DEMO"] as const) {
    try {
      const gateway = createPaymentGateway(getPaymentRuntimeConfig(environment, code));
      if (code === "CMI" && paymentFormActionPolicy(process.env) !== `form-action 'self' ${new URL(environment.CMI_GATEWAY_URL ?? "").origin}`) continue;
      if (gateway.providerEnvironment === (code === "DEMO" ? "DEMO" : production ? "LIVE" : "SANDBOX")) available.push(code);
    } catch { /* A missing or disabled provider must not be offered. */ }
  }
  return available;
}
