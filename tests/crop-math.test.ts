import { describe, expect, it } from "vitest";
import { clampOffset, coverScale, cropSource } from "@/lib/crop-math";

describe("crop math", () => {
  it("scales a portrait image so it covers the square frame", () => {
    expect(coverScale(600, 800, 300)).toBe(0.5); // shorter side 600 → 300
  });
  it("keeps the image covering the frame when dragged too far", () => {
    // 600x800 at scale .5 → 300x400 in a 300 frame: x locked at 0, y between -50 and 50
    expect(clampOffset({ x: 40, y: 90 }, 600, 800, 300, 1)).toEqual({ x: 0, y: 50 });
    expect(clampOffset({ x: 0, y: -90 }, 600, 800, 300, 1)).toEqual({ x: 0, y: -50 });
  });
  it("maps the frame back to a square in the source image", () => {
    // centred, no zoom: the middle 600x600 of a 600x800 image
    expect(cropSource(600, 800, 300, 1, { x: 0, y: 0 })).toEqual({ sx: 0, sy: 100, size: 600 });
    // zoom 2: a 300x300 square in the centre
    expect(cropSource(600, 800, 300, 2, { x: 0, y: 0 })).toEqual({ sx: 150, sy: 250, size: 300 });
    // dragged down 50px on screen (scale .5): source moves up 100px
    expect(cropSource(600, 800, 300, 1, { x: 0, y: 50 })).toEqual({ sx: 0, sy: 0, size: 600 });
  });
});
