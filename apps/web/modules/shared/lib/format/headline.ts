/**
 * A free text turned into a page title: its first line, cut at a word when it is long.
 * `cut` says the reader must find the full text elsewhere on the page.
 */
export function headline(text: string | null | undefined, max = 90): { title: string; cut: boolean } {
  const full = (text ?? "").trim();
  const line = full.split(/\r?\n/u)[0]!.trim();
  if (line.length <= max) return { title: line, cut: line !== full };
  const slice = line.slice(0, max);
  const space = slice.lastIndexOf(" ");
  return { title: `${slice.slice(0, space > max / 2 ? space : max).replace(/[\s,;:.–—-]+$/u, "")}…`, cut: true };
}
