import { useCallback, useRef, type PointerEvent as ReactPointerEvent } from "react";
import { useMobileClipMenuStore, type MobileClipMenuTarget } from "./mobile-clip-menu";

const LONG_PRESS_MS = 500;
const MOVE_CANCEL_PX = 8;

/**
 * Fires `MobileClipActionSheet` on a deliberate touch long-press (500ms).
 * Cancels immediately if the finger moves > 8px so horizontal timeline
 * scrolling never triggers the action sheet by accident.
 */
export function usePhoneLongPress(
  phone: boolean,
  target: MobileClipMenuTarget,
) {
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const startRef = useRef<{ x: number; y: number } | null>(null);

  const clear = useCallback(() => {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    startRef.current = null;
  }, []);

  const onPointerDown = useCallback(
    (event: ReactPointerEvent) => {
      if (!phone || event.pointerType !== "touch") return;
      clear();
      startRef.current = { x: event.clientX, y: event.clientY };
      timerRef.current = setTimeout(() => {
        timerRef.current = null;
        startRef.current = null;
        useMobileClipMenuStore.getState().open(target);
      }, LONG_PRESS_MS);
    },
    [phone, target, clear],
  );

  const onPointerMove = useCallback(
    (event: ReactPointerEvent) => {
      const origin = startRef.current;
      if (!origin) return;
      if (Math.hypot(event.clientX - origin.x, event.clientY - origin.y) > MOVE_CANCEL_PX) {
        clear();
      }
    },
    [clear],
  );

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: clear,
    onPointerCancel: clear,
    onContextMenu: phone ? (event: React.MouseEvent) => { event.preventDefault(); event.stopPropagation(); useMobileClipMenuStore.getState().open(target); } : undefined,
  };
}
