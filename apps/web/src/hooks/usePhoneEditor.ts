import { useSyncExternalStore } from "react";

const PHONE_QUERY = "(max-width: 768px)";
const subscribe = (change: () => void) => {
  const query = window.matchMedia(PHONE_QUERY);
  query.addEventListener("change", change);
  return () => query.removeEventListener("change", change);
};

export function usePhoneEditor(): boolean {
  const compact = useSyncExternalStore(subscribe,
    () => window.matchMedia(PHONE_QUERY).matches,
    () => false);
  // Narrow windows get the phone layout too: the desktop 3-panel workspace
  // is unusable squeezed below tablet width, whatever the input type.
  return compact && window.openreel?.platform !== "desktop";
}
