import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { usePinnedCommandIdentity } from "./stable-idempotency-field";

function Probe({ identity }: { identity: { idempotencyKey: string; correlationId: string } }) {
  const pinned = usePinnedCommandIdentity(identity);
  return <span>{pinned.idempotencyKey}</span>;
}

describe("usePinnedCommandIdentity", () => {
  it("returns the identity given on first render", () => {
    expect(renderToStaticMarkup(<Probe identity={{ idempotencyKey: "k1", correlationId: "c1" }} />)).toContain("k1");
  });
});
