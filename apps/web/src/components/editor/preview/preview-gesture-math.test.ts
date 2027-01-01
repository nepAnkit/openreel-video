import { describe, expect, it } from "vitest";
import {
  computePinchTransform,
  isPointInRotatedRect,
  normalizeDegrees,
} from "./preview-gesture-math";

describe("preview-gesture-math", () => {
  it("normalizes degrees into [-180, 180]", () => {
    expect(normalizeDegrees(190)).toBe(-170);
    expect(normalizeDegrees(-200)).toBe(160);
    expect(normalizeDegrees(45)).toBe(45);
  });

  it("scales proportionally during a pinch gesture and ignores tiny twist jitter", () => {
    const result = computePinchTransform({
      startDistance: 100,
      currentDistance: 150,
      startAngle: 0,
      currentAngle: 1.2,
      startScaleX: 0.4,
      startScaleY: 0.4,
      startRotation: 15,
    });
    expect(result.scale.x).toBeCloseTo(0.6);
    expect(result.scale.y).toBeCloseTo(0.6);
    expect(result.rotation).toBe(15);
  });

  it("applies rotation delta beyond deadzone and clamps min/max scale", () => {
    const result = computePinchTransform({
      startDistance: 100,
      currentDistance: 10,
      startAngle: 170,
      currentAngle: -160,
      startScaleX: 0.5,
      startScaleY: 0.5,
      startRotation: 10,
    });
    expect(result.scale.x).toBe(0.1);
    expect(result.scale.y).toBe(0.1);
    // 170 -> -160 is +30 degrees across the wrap boundary.
    expect(result.rotation).toBeCloseTo(40);
  });

  it("hit-tests points inside a rotated rect accurately", () => {
    const rect = {
      x: 50,
      y: 80,
      width: 100,
      height: 40,
      originX: 100,
      originY: 100,
      rotationDeg: 90,
    };
    // Center is always inside
    expect(isPointInRotatedRect({ x: 100, y: 100 }, rect)).toBe(true);
    // After 90 deg rotation, (100, 145) is inside (was along width), while (145, 100) is outside
    expect(isPointInRotatedRect({ x: 100, y: 145 }, rect)).toBe(true);
    expect(isPointInRotatedRect({ x: 145, y: 100 }, rect)).toBe(false);
  });
});
