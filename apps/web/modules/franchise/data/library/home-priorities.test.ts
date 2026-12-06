import { describe, expect, it } from "vitest";
import { franchiseHomePriorities } from "./home-priorities";

const zero = { drafts: 0, inReview: 0, returns: 0, published: 0 };

describe("franchiseHomePriorities", () => {
  it("orders Matricia returns before drafts and reviews", () => {
    const items = franchiseHomePriorities({ drafts: 2, inReview: 1, returns: 1, published: 3 }, "fr", "?franchiseId=f1");
    expect(items.map((item) => item.key)).toEqual(["returns", "drafts", "inReview"]);
    expect(items[0]!.href).toBe("/fr/franchise/validations/corrections?franchiseId=f1");
    expect(items[1]!.title).toBe("2 brouillons à finaliser");
  });

  it("guides a new franchisee to the first service", () => {
    const [item] = franchiseHomePriorities(zero, "ar", "");
    expect(item).toMatchObject({ key: "start", href: "/ar/franchise/services/nouveau" });
  });

  it("confirms an up-to-date library instead of an empty block", () => {
    const items = franchiseHomePriorities({ ...zero, published: 1 }, "fr", "");
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ key: "upToDate", detail: "1 contenu publié et disponible pour vos clients." });
  });
});
