/** Fetch with a hard deadline so a stalled Supabase backend fails fast instead of hanging every navigation. */
export const SUPABASE_SERVER_TIMEOUT_MS = 10_000;

export function createTimeoutFetch(timeoutMs: number = SUPABASE_SERVER_TIMEOUT_MS): typeof fetch {
  return (input, init) => {
    const deadline = AbortSignal.timeout(timeoutMs);
    const signal = init?.signal ? AbortSignal.any([deadline, init.signal]) : deadline;
    return fetch(input, { ...init, signal });
  };
}
