import { describe, expect, it } from "vitest";
import { smoothPath } from "@/lib/smooth-path";

describe("smoothPath", () => {
  it("returns an empty path for no points", () => {
    expect(smoothPath([])).toBe("");
  });
  it("draws a single point as a move only", () => {
    expect(smoothPath([[0, 5]])).toBe("M0,5");
  });
  it("starts at the first point and ends at the last", () => {
    const path = smoothPath([[0, 10], [50, 0], [100, 20]]);
    expect(path.startsWith("M0,10")).toBe(true);
    expect(path.endsWith("100,20")).toBe(true);
    expect(path.match(/C/g)).toHaveLength(2);
  });
  it("never overshoots the data range (flat stretches stay flat)", () => {
    const path = smoothPath([[0, 10], [50, 10], [100, 10]]);
    expect(path.match(/-?\d+(\.\d+)?/g)!.filter((_, i) => i % 2 === 1).every((y) => Number(y) === 10)).toBe(true);
  });
});
