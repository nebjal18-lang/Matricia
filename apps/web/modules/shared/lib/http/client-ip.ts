/**
 * Client IP used for rate limiting and abuse signals.
 *
 * The application is served by Vercel, which overwrites `x-real-ip`, `x-vercel-forwarded-for` and
 * `x-forwarded-for` with the address it observed. Headers Vercel does not set, such as
 * `cf-connecting-ip`, come from the caller and are never trusted: reading them first let anyone
 * pick their own rate-limit bucket.
 */
const trustedHeaders = ["x-real-ip", "x-vercel-forwarded-for", "x-forwarded-for"] as const;

export function trustedClientIp(headerStore: Pick<Headers, "get">): string | null {
  for (const name of trustedHeaders) {
    const candidate = headerStore.get(name)?.split(",")[0]?.trim();
    if (candidate && candidate.length <= 45 && /^[0-9a-f:.]+$/i.test(candidate)) return candidate;
  }
  return null;
}
