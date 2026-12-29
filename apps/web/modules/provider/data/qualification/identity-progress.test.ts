import { describe, expect, it } from "vitest";
import { providerIdentityProgress } from "./identity-progress";

const source = { profile_version: 2, currently_verified: false, submission: null as { profile_version: number } | null };

describe("providerIdentityProgress", () => {
  it("separates missing, saved, submitted and verified identities", () => {
    expect(providerIdentityProgress({ ...source, profile_version: 0 })).toBe("missing");
    expect(providerIdentityProgress(source)).toBe("saved");
    expect(providerIdentityProgress({ ...source, submission: { profile_version: 2 } })).toBe("submitted");
    expect(providerIdentityProgress({ ...source, currently_verified: true })).toBe("verified");
  });

  it("asks again when the identity changed after the submission", () => {
    expect(providerIdentityProgress({ ...source, submission: { profile_version: 1 } })).toBe("saved");
  });

  it("stays unknown on an unreadable answer", () => {
    expect(providerIdentityProgress(null)).toBeNull();
  });
});
