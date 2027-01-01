import { expect,it } from "vitest";
import { upcomingFirst } from "./calendar-order";

it("puts the next dates first and the past after them", () => {
  const items = ["2026-11-02", "2027-02-01", "2026-12-20", "2027-01-05"].map((day) => ({ startsAt: `${day}T09:00:00Z` }));
  expect(upcomingFirst(items, new Date("2026-12-30T12:00:00Z")).map((item) => item.startsAt.slice(0, 10))).toEqual(["2027-01-05", "2027-02-01", "2026-12-20", "2026-11-02"]);
});
