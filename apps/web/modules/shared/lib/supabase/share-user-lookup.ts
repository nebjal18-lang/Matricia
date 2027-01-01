type UserLookup<R> = { getUser: (jwt?: string) => Promise<R> };

/**
 * One page asks "who is reading?" from many independent loaders. The answer cannot change while the page is being
 * built, so the Auth server is asked once and the loaders share its answer. A failed answer is never kept.
 * Only for the client of a page being rendered: an action may change the session between two questions.
 */
export function shareUserLookup<R extends { error: unknown }>(auth: UserLookup<R>): void {
  const ask = auth.getUser.bind(auth);
  let shared: Promise<R> | null = null;
  auth.getUser = (jwt) => {
    if (jwt !== undefined) return ask(jwt);
    if (shared) return shared;
    const current = ask();
    shared = current;
    const forget = () => { if (shared === current) shared = null; };
    current.then((result) => { if (result.error) forget(); }, forget);
    return current;
  };
}
