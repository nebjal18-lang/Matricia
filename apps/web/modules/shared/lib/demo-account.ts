/**
 * Demo and fixture accounts use reserved, non-deliverable domains (RFC 2606: .test, .invalid);
 * the demo sign-in refuses any other address (`isDemoIdentity`). A real account never matches.
 */
export function isDemoAccountEmail(email: string | null | undefined): boolean {
  return typeof email === "string" && /^[^\s@]+@[^\s@]+\.(?:test|invalid)$/iu.test(email.trim());
}
