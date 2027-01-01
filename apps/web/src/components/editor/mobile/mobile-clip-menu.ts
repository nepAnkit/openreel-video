import { create } from "zustand";

export type MobileClipMenuTarget =
  | { kind: "media"; clipId: string; trackId: string }
  | { kind: "graphic"; clipId: string; trackId: string; clipType: "text" | "shape" | "svg" | "sticker" | "emoji" };

interface MobileClipMenuState {
  target: MobileClipMenuTarget | null;
  open: (target: MobileClipMenuTarget) => void;
  close: () => void;
}

export const useMobileClipMenuStore = create<MobileClipMenuState>((set) => ({
  target: null,
  open: (target) => set({ target }),
  close: () => set({ target: null }),
}));
