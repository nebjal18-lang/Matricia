import { describe, expect, it } from "vitest";
import { boundedFilterChunks } from "./repository";

describe("boundedFilterChunks", () => {
  it("keeps every value, in order, without exceeding the item bound", () => {
    const ids = Array.from({ length: 249 }, (_, index) => `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`);
    const chunks = boundedFilterChunks(ids);
    expect(chunks.flat()).toEqual(ids);
    expect(Math.max(...chunks.map((chunk) => chunk.length))).toBeLessThanOrEqual(100);
  });

  it("bounds the encoded URL length for long storage paths", () => {
    const paths = Array.from({ length: 272 }, (_, index) => `b1730000-0000-4000-8000-000000000001/f1730000-0000-4000-8000-000000000002/${index}/pièce de test local ${index}.pdf`);
    const chunks = boundedFilterChunks(paths);
    expect(chunks.flat()).toEqual(paths);
    for (const chunk of chunks) expect(chunk.reduce((total, path) => total + encodeURIComponent(path).length + 3, 0)).toBeLessThanOrEqual(3000);
  });

  it("returns no chunk for no value and isolates an oversized single value", () => {
    expect(boundedFilterChunks([])).toEqual([]);
    const long = "x".repeat(5000);
    expect(boundedFilterChunks(["a", long, "b"])).toEqual([["a"], [long], ["b"]]);
  });
});
