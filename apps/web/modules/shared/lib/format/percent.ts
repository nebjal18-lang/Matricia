/** « 7,5 » → 750 basis points, exactly and without floating point. Null when it is not a percentage from 0 to 100. */
export function percentToBasisPoints(value: string): number | null {
  const match = /^(\d{1,3})(?:[.,](\d{1,2}))?$/u.exec(value.trim());
  if (!match) return null;
  const points = Number(match[1]) * 100 + Number((match[2] ?? "").padEnd(2, "0"));
  return points <= 10_000 ? points : null;
}

/** 750 basis points → « 7,5 », as typed in a field. */
export function basisPointsToPercent(points: number): string {
  const rest = String(points % 100).padStart(2, "0").replace(/0+$/u, "");
  return `${Math.trunc(points / 100)}${rest ? `,${rest}` : ""}`;
}
