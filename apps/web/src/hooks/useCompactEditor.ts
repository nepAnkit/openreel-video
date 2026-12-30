import { useSyncExternalStore } from "react";

// Touch tablets up to 1366px, and any window at phone width: the desktop
// 3-panel workspace does not fit, whatever the input type.
const COMPACT_EDITOR_QUERY = "(max-width: 768px), (max-width: 1366px) and (hover: none) and (pointer: coarse)";

function subscribe(onChange: () => void): () => void {
  const media = window.matchMedia(COMPACT_EDITOR_QUERY);
  media.addEventListener("change", onChange);
  return () => {
    media.removeEventListener("change", onChange);
  };
}

export function useCompactEditor(): boolean {
  return useSyncExternalStore(
    subscribe,
    () => window.matchMedia(COMPACT_EDITOR_QUERY).matches,
    () => false,
  );
}
