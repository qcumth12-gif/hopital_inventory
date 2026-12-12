import { describe, expect, it } from "vitest";
import { clampOffset, coverScale, cropPlacement, fitZoom } from "@/lib/crop-math";

describe("crop math", () => {
  it("scales a portrait image so it covers the square frame", () => {
    expect(coverScale(600, 800, 300)).toBe(0.5); // shorter side 600 → 300
  });
  it("keeps the image covering the frame when dragged too far", () => {
    // 600x800 at scale .5 → 300x400 in a 300 frame: x locked at 0, y between -50 and 50
    expect(clampOffset({ x: 40, y: 90 }, 600, 800, 300, 1)).toEqual({ x: 0, y: 50 });
    expect(clampOffset({ x: 0, y: -90 }, 600, 800, 300, 1)).toEqual({ x: 0, y: -50 });
  });
});

describe("keeping the whole photo", () => {
  it("starts at the zoom where the whole image fits the frame", () => {
    expect(fitZoom(600, 800)).toBe(0.75); // 600x800 → 225x300 inside a 300 frame
    expect(fitZoom(500, 500)).toBe(1);
  });
  it("places the image on the saved square: whole photo, white margins left and right", () => {
    expect(cropPlacement(600, 800, 300, 0.75, { x: 0, y: 0 }, 600)).toEqual({ dx: 75, dy: 0, dw: 450, dh: 600 });
  });
  it("places a zoomed, dragged image the same as the frame shows it", () => {
    // zoom 1 → 300x400 on screen; dragged down 50 → top edge at 0 on screen
    expect(cropPlacement(600, 800, 300, 1, { x: 0, y: 50 }, 600)).toEqual({ dx: 0, dy: 0, dw: 600, dh: 800 });
  });
  it("keeps a smaller-than-frame image centred", () => {
    expect(clampOffset({ x: 30, y: 30 }, 600, 800, 300, 0.75)).toEqual({ x: 0, y: 0 });
  });
});
