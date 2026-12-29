/**
 * Server errors: one structured log line each, and an optional e-mail to the operator.
 * The report never carries the error message, the URL, headers or a body: any of them may hold personal data.
 * The e-mail is sent only when MATRICIA_ERROR_ALERT_EMAIL, RESEND_API_KEY and RESEND_FROM_EMAIL are all set.
 * It does not read the database, which may be what is failing.
 */
export type ServerErrorReport = { name: string; digest: string | null; method: string; route: string; routeType: string; occurredAt: string };
export type AlertOutcome = "SENT" | "DISABLED" | "THROTTLED" | "FAILED";

const REPEAT_AFTER_MS = 15 * 60_000;
const HOUR_MS = 60 * 60_000;
const MAX_PER_HOUR = 10;
const mailbox = /^[^\s@<>,;]+@[^\s@<>,;]+\.[^\s@<>,;]+$/u;

export function describeServerError(
  error: unknown,
  request: { method?: string },
  context: { routePath?: string; routeType?: string },
  now = new Date(),
): ServerErrorReport {
  const value = (typeof error === "object" && error !== null ? error : {}) as { name?: unknown; digest?: unknown };
  const safe = (text: unknown, pattern: RegExp, fallback: string) => (typeof text === "string" && pattern.test(text) ? text : fallback);
  return {
    name: safe(value.name, /^[A-Za-z]{0,40}Error$/u, "Error"),
    digest: safe(value.digest, /^[A-Za-z0-9_;-]{1,64}$/u, "") || null,
    method: safe(request.method, /^[A-Z]{3,7}$/u, "UNKNOWN"),
    // The route pattern (`/[locale]/client/...`), never the requested address with its identifiers.
    route: safe(context.routePath, /^[\w/.()[\]@-]{1,200}$/u, "unknown"),
    routeType: safe(context.routeType, /^[a-z]{1,20}$/u, "unknown"),
    occurredAt: now.toISOString(),
  };
}

/** Per server instance: the same failure once per quarter hour, and never more than ten e-mails an hour. */
export function createAlertThrottle() {
  const lastByFailure = new Map<string, number>();
  let recent: number[] = [];
  return (report: ServerErrorReport, now: number): boolean => {
    const failure = `${report.name}|${report.digest ?? ""}|${report.route}`;
    recent = recent.filter((sentAt) => now - sentAt < HOUR_MS);
    const previous = lastByFailure.get(failure);
    if ((previous !== undefined && now - previous < REPEAT_AFTER_MS) || recent.length >= MAX_PER_HOUR) return false;
    if (lastByFailure.size >= 200) lastByFailure.clear();
    lastByFailure.set(failure, now);
    recent.push(now);
    return true;
  };
}

const sharedThrottle = createAlertThrottle();

export async function reportServerError(
  report: ServerErrorReport,
  env: Record<string, string | undefined> = process.env,
  send: typeof fetch = fetch,
  allow: (report: ServerErrorReport, now: number) => boolean = sharedThrottle,
): Promise<AlertOutcome> {
  console.error(JSON.stringify({ event: "server_error", ...report }));
  const to = env.MATRICIA_ERROR_ALERT_EMAIL?.trim(), from = env.RESEND_FROM_EMAIL?.trim(), token = env.RESEND_API_KEY?.trim();
  if (!to || !from || !token || !mailbox.test(to) || !mailbox.test(from) || token.length < 24) return "DISABLED";
  if (!allow(report, Date.parse(report.occurredAt))) return "THROTTLED";
  try {
    const response = await send("https://api.resend.com/emails", {
      method: "POST",
      headers: { authorization: `Bearer ${token}`, "content-type": "application/json" },
      body: JSON.stringify({
        from,
        to: [to],
        subject: `Matricia : erreur serveur sur ${report.route}`,
        text: [
          "Une erreur serveur s'est produite.",
          `Page : ${report.route} (${report.routeType}, ${report.method})`,
          `Type : ${report.name}`,
          `Référence : ${report.digest ?? "aucune"}`,
          `Heure (UTC) : ${report.occurredAt}`,
          "Le détail est dans les journaux de l'hébergeur, à cette heure et sous cette référence.",
        ].join("\n"),
      }),
      signal: AbortSignal.timeout(5_000),
    });
    return response.ok ? "SENT" : "FAILED";
  } catch {
    return "FAILED";
  }
}
