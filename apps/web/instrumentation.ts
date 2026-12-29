export async function register() {
  if (process.env.NEXT_RUNTIME === "edge") return;
  const { configuredEmailOtpLength } = await import("@/modules/shared/lib/auth/otp-config");
  configuredEmailOtpLength();
}

export async function onRequestError(error: unknown, request: { method: string }, context: { routePath: string; routeType: string }) {
  if (process.env.NEXT_RUNTIME === "edge") return;
  const { describeServerError, reportServerError } = await import("@/modules/shared/lib/observability/server-error-alert");
  await reportServerError(describeServerError(error, request, context));
}
