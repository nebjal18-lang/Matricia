/** What comes next first, soonest at the top; then the past, most recent at the top. */
export function upcomingFirst<Item extends { startsAt: string }>(items: readonly Item[], now: Date): Item[] {
  const limit = now.getTime();
  const time = (item: Item) => Date.parse(item.startsAt);
  const next = items.filter((item) => time(item) >= limit).sort((a, b) => time(a) - time(b));
  const past = items.filter((item) => !(time(item) >= limit)).sort((a, b) => time(b) - time(a));
  return [...next, ...past];
}
