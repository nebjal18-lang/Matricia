import { Children, isValidElement } from "react";
import { describe, expect, it } from "vitest";
import { adminDirectoryGroups } from "@/modules/admin/data/spaces/directory";
import { AdminHubStrip } from "./boards";

describe("AdminHubStrip", () => {
  it("keys each entry on its own, even when several entries open the same context", () => {
    for (const locale of ["fr", "ar"] as const) {
      for (const group of adminDirectoryGroups(locale, "")) {
        const strip = AdminHubStrip({ locale, query: "", groupId: group.id });
        const keys = Children.toArray(isValidElement<{ children: React.ReactNode }>(strip) ? strip.props.children : [])
          .map((child) => (isValidElement(child) ? child.key : null));
        expect(keys).toHaveLength(group.links.length);
        expect(new Set(keys).size).toBe(keys.length);
      }
    }
  });
});
