import { describe,expect,it } from "vitest";
import { missionNameFromSnapshot } from "./names";

const service = "683e7594-3b68-57fe-a5c3-cb4c6b9bd630";
describe("mission name", () => {
  it("prefers the words of the client", () => {
    expect(missionNameFromSnapshot({ description: "  Refaire le site  ", service_version_id: service }, new Map([[service, "Site web"]]))).toBe("Refaire le site");
  });
  it("falls back on the service bought, then says nothing", () => {
    expect(missionNameFromSnapshot({ description: " ", service_version_id: service }, new Map([[service, "Site web"]]))).toBe("Site web");
    expect(missionNameFromSnapshot({ service_version_id: service }, new Map())).toBeNull();
    expect(missionNameFromSnapshot(null, new Map())).toBeNull();
  });
});
