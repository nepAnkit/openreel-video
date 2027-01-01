import { describe, expect, it } from "vitest";
import { computePiPPresetTransform, matchPiPPresetId } from "./pip-layout";

describe("pip-layout", () => {
  it("computes corner presets in real canvas pixels instead of sub-pixel fractions", () => {
    const topLeft = computePiPPresetTransform("top-left", 1920, 1080);
    expect(topLeft.position.x).toBe(-595);
    expect(topLeft.position.y).toBe(-335);
    expect(topLeft.scale).toEqual({ x: 0.3, y: 0.3 });
    expect(topLeft.borderRadius).toBe(16);

    const bottomRightVertical = computePiPPresetTransform("bottom-right", 1080, 1920);
    expect(bottomRightVertical.position.x).toBe(335);
    expect(bottomRightVertical.position.y).toBe(595);
    expect(matchPiPPresetId(bottomRightVertical, 1080, 1920)).toBe("bottom-right");
  });

  it("computes split-screen and fullscreen presets accurately", () => {
    const splitLeft = computePiPPresetTransform("split-left", 1920, 1080);
    expect(splitLeft.position).toEqual({ x: -480, y: 0 });
    expect(splitLeft.scale).toEqual({ x: 0.5, y: 1 });
    expect(matchPiPPresetId(splitLeft, 1920, 1080)).toBe("split-left");

    const full = computePiPPresetTransform("fullscreen", 1080, 1080);
    expect(full.position).toEqual({ x: 0, y: 0 });
    expect(full.scale).toEqual({ x: 1, y: 1 });
    expect(matchPiPPresetId(full, 1080, 1080)).toBe("fullscreen");
  });

  it("returns null when a transform does not match a preset", () => {
    expect(
      matchPiPPresetId({ position: { x: 120, y: -40 }, scale: { x: 0.45, y: 0.45 } }, 1920, 1080),
    ).toBeNull();
  });
});
