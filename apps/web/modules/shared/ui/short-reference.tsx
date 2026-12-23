import { shortReference } from "@/modules/shared/lib/format/display";

/** A technical fingerprint or identifier, shortened; the full value stays in the tooltip. */
export function ShortReference({ value }: { value: string | null | undefined }) {
  return value ? <bdi dir="ltr" className="font-mono" title={value}>{shortReference(value)}</bdi> : <>—</>;
}
