import { describe,expect,it } from "vitest";
import { requestTypeLabel,resourceTypeLabel } from "./labels";

describe("action centre labels", () => {
  it("never shows a stored code", () => {
    expect(requestTypeLabel("RESTRICT_ENTITY", "fr")).toBe("Limiter une entreprise");
    expect(requestTypeLabel("SOMETHING_NEW", "fr")).toBe("Demande à approuver");
    expect(resourceTypeLabel("ORGANIZATION", "ar")).toBe("مؤسسة");
    expect(resourceTypeLabel("new_table", "fr")).toBe("Dossier");
  });
});
