import { describe, expect, it } from "vitest";
import { getClientRfqMessages } from "@/modules/client/screens/demandes/messages";
import { clientRequestStatusGroupOf, clientRequestStatusGroups } from "./status-groups";

describe("client request status groups", () => {
  it("groups every request status into one of 5 readable states", () => {
    const statuses = Object.keys(getClientRfqMessages("fr").statuses);
    expect(statuses.every((status) => clientRequestStatusGroupOf(status) !== null)).toBe(true);
    expect(clientRequestStatusGroups("fr").map((group) => group.label)).toEqual(["Brouillon", "En consultation", "Offres reçues", "Contractée", "Close"]);
    expect(clientRequestStatusGroups("ar")).toHaveLength(5);
  });
});
