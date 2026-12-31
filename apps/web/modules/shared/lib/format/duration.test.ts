import { describe,expect,it } from "vitest";
import { minutesInWords } from "./duration";

describe("minutesInWords", () => {
  it("reads delays in French", () => {
    expect([0, 1, 60, 240, 1440, 4320, 1500, 90].map((minutes) => minutesInWords(minutes, "fr"))).toEqual(["tout de suite", "1 minute", "1 heure", "4 heures", "1 jour", "3 jours", "1 jour et 1 heure", "1 heure et 30 minutes"]);
  });
  it("follows the Arabic number forms", () => {
    expect([1440, 2880, 4320, 15840].map((minutes) => minutesInWords(minutes, "ar"))).toEqual(["يوم واحد", "يومان", "3 أيام", "11 يوماً"]);
  });
});
