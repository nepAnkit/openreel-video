export interface Point2D {
  x: number;
  y: number;
}

export interface RotatedRect {
  x: number;
  y: number;
  width: number;
  height: number;
  originX: number;
  originY: number;
  rotationDeg: number;
}

export function normalizeDegrees(deg: number): number {
  let angle = deg % 360;
  if (angle > 180) angle -= 360;
  if (angle < -180) angle += 360;
  return angle;
}

export function computePointerDistance(a: Point2D, b: Point2D): number {
  return Math.hypot(b.x - a.x, b.y - a.y);
}

export function computePointerAngle(a: Point2D, b: Point2D): number {
  return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
}

export function computePointerMidpoint(a: Point2D, b: Point2D): Point2D {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
}

export function computeAngleDegrees(center: Point2D, point: Point2D): number {
  return (Math.atan2(point.y - center.y, point.x - center.x) * 180) / Math.PI;
}

export function computePinchTransform(params: {
  startDistance: number;
  currentDistance: number;
  startAngle: number;
  currentAngle: number;
  startScaleX: number;
  startScaleY: number;
  startRotation: number;
  minScale?: number;
  maxScale?: number;
  /** Ignore tiny twist jitter under this threshold so pure pinches stay level. */
  rotationDeadzoneDeg?: number;
}): {
  scale: { x: number; y: number };
  rotation: number;
} {
  const minScale = params.minScale ?? 0.1;
  const maxScale = params.maxScale ?? 8;
  const deadzone = params.rotationDeadzoneDeg ?? 2;
  const safeStartDist = Math.max(8, params.startDistance);
  const ratio = Math.max(0.05, params.currentDistance / safeStartDist);
  const scaleX = Math.min(maxScale, Math.max(minScale, params.startScaleX * ratio));
  const scaleY = Math.min(maxScale, Math.max(minScale, params.startScaleY * ratio));
  const rawDelta = normalizeDegrees(params.currentAngle - params.startAngle);
  const appliedDelta = Math.abs(rawDelta) >= deadzone ? rawDelta : 0;
  return {
    scale: { x: scaleX, y: scaleY },
    rotation: normalizeDegrees(params.startRotation + appliedDelta),
  };
}

export function isPointInRotatedRect(point: Point2D, rect: RotatedRect): boolean {
  const rad = (-rect.rotationDeg * Math.PI) / 180;
  const dx = point.x - rect.originX;
  const dy = point.y - rect.originY;
  const rx = rect.originX + dx * Math.cos(rad) - dy * Math.sin(rad);
  const ry = rect.originY + dx * Math.sin(rad) + dy * Math.cos(rad);
  return (
    rx >= rect.x &&
    rx <= rect.x + rect.width &&
    ry >= rect.y &&
    ry <= rect.y + rect.height
  );
}
