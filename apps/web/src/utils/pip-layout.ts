import type { Transform } from "@openreel/core";

export type PiPPresetId =
  | "top-left"
  | "top-right"
  | "bottom-left"
  | "bottom-right"
  | "split-left"
  | "split-right"
  | "split-top"
  | "split-bottom"
  | "center-small"
  | "center-medium"
  | "fullscreen";

export interface PiPPresetSpec {
  id: PiPPresetId;
  name: string;
  group: "corner" | "split" | "center";
  /** Fractional offset of the canvas dimensions from center (e.g. -0.31 = 31% left of center). */
  offsetX: number;
  offsetY: number;
  scaleX: number;
  scaleY: number;
}

/**
 * Corner overlays use a 0.30 scale and a 4% edge margin, so their center sits
 * at +/- (0.5 - 0.15 - 0.04) = +/- 0.31 of the canvas dimensions.
 */
const CORNER_SCALE = 0.3;
const CORNER_OFFSET = 0.5 - CORNER_SCALE / 2 - 0.04;

export const PIP_PRESET_SPECS: readonly PiPPresetSpec[] = [
  { id: "top-left", name: "Top Left", group: "corner", offsetX: -CORNER_OFFSET, offsetY: -CORNER_OFFSET, scaleX: CORNER_SCALE, scaleY: CORNER_SCALE },
  { id: "top-right", name: "Top Right", group: "corner", offsetX: CORNER_OFFSET, offsetY: -CORNER_OFFSET, scaleX: CORNER_SCALE, scaleY: CORNER_SCALE },
  { id: "bottom-left", name: "Bottom Left", group: "corner", offsetX: -CORNER_OFFSET, offsetY: CORNER_OFFSET, scaleX: CORNER_SCALE, scaleY: CORNER_SCALE },
  { id: "bottom-right", name: "Bottom Right", group: "corner", offsetX: CORNER_OFFSET, offsetY: CORNER_OFFSET, scaleX: CORNER_SCALE, scaleY: CORNER_SCALE },
  { id: "split-left", name: "Split Left", group: "split", offsetX: -0.25, offsetY: 0, scaleX: 0.5, scaleY: 1 },
  { id: "split-right", name: "Split Right", group: "split", offsetX: 0.25, offsetY: 0, scaleX: 0.5, scaleY: 1 },
  { id: "split-top", name: "Split Top", group: "split", offsetX: 0, offsetY: -0.25, scaleX: 1, scaleY: 0.5 },
  { id: "split-bottom", name: "Split Bottom", group: "split", offsetX: 0, offsetY: 0.25, scaleX: 1, scaleY: 0.5 },
  { id: "center-small", name: "Center Small", group: "center", offsetX: 0, offsetY: 0, scaleX: 0.5, scaleY: 0.5 },
  { id: "center-medium", name: "Center Medium", group: "center", offsetX: 0, offsetY: 0, scaleX: 0.7, scaleY: 0.7 },
  { id: "fullscreen", name: "Full Screen", group: "center", offsetX: 0, offsetY: 0, scaleX: 1, scaleY: 1 },
];

/**
 * Computes a clip transform in canvas pixels (matching `createTransformMatrix`,
 * `video-engine.ts`, and `canvas2d-fallback-renderer.ts` where position is a
 * pixel offset from the canvas center).
 */
export function computePiPPresetTransform(
  presetId: PiPPresetId,
  canvasWidth: number,
  canvasHeight: number,
  base?: Partial<Transform>,
): Pick<Transform, "position" | "scale" | "anchor"> & Partial<Pick<Transform, "borderRadius">> {
  const spec = PIP_PRESET_SPECS.find((item) => item.id === presetId) ?? PIP_PRESET_SPECS[3];
  const width = Math.max(1, Number.isFinite(canvasWidth) ? canvasWidth : 1920);
  const height = Math.max(1, Number.isFinite(canvasHeight) ? canvasHeight : 1080);
  return {
    position: {
      x: Math.round(spec.offsetX * width),
      y: Math.round(spec.offsetY * height),
    },
    scale: { x: spec.scaleX, y: spec.scaleY },
    anchor: base?.anchor ?? { x: 0.5, y: 0.5 },
    ...(spec.group === "corner" && base?.borderRadius === undefined ? { borderRadius: 16 } : {}),
  };
}

/**
 * Matches a clip's pixel-space transform against the built-in PiP presets.
 */
export function matchPiPPresetId(
  transform: Pick<Transform, "position" | "scale">,
  canvasWidth: number,
  canvasHeight: number,
): PiPPresetId | null {
  const width = Math.max(1, Number.isFinite(canvasWidth) ? canvasWidth : 1920);
  const height = Math.max(1, Number.isFinite(canvasHeight) ? canvasHeight : 1080);
  const posTolX = Math.max(4, width * 0.04);
  const posTolY = Math.max(4, height * 0.04);
  for (const spec of PIP_PRESET_SPECS) {
    const targetX = spec.offsetX * width;
    const targetY = spec.offsetY * height;
    if (
      Math.abs(transform.position.x - targetX) <= posTolX &&
      Math.abs(transform.position.y - targetY) <= posTolY &&
      Math.abs(transform.scale.x - spec.scaleX) <= 0.05 &&
      Math.abs(transform.scale.y - spec.scaleY) <= 0.05
    ) {
      return spec.id;
    }
  }
  return null;
}
