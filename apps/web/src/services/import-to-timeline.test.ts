import { beforeEach, describe, expect, it, vi } from "vitest";

const state = {
  project: {
    id: "p1",
    mediaLibrary: { items: [] as Array<{ id: string; metadata?: { width: number; height: number } }> },
    timeline: { duration: 0 },
  },
  importMedia: vi.fn(),
  placeMediaClip: vi.fn(),
  updateSettings: vi.fn(async () => ({ success: true })),
};
vi.mock("../stores/project-store", () => ({
  useProjectStore: { getState: () => state },
}));
const toastError = vi.fn();
vi.mock("../stores/notification-store", () => ({
  toast: { error: (...args: unknown[]) => toastError(...args), success: vi.fn() },
}));
vi.mock("../stores/timeline-store", () => ({
  useTimelineStore: { getState: () => ({ playheadPosition: 2 }) },
}));
vi.mock("@openreel/i18n/translate", () => ({
  translateNow: (text: string, vars?: Record<string, string>) =>
    vars ? text.replace("{name}", vars.name) : text,
}));

import { importFilesToTimeline } from "./import-to-timeline";

const file = (name: string, size = 10) =>
  new File([new Uint8Array(size)], name, { type: "video/mp4" });

beforeEach(() => {
  vi.clearAllMocks();
  state.project.mediaLibrary.items = [];
  state.project.timeline.duration = 0;
});

describe("importFilesToTimeline", () => {
  it("places a good file and matches the canvas to it", async () => {
    state.importMedia.mockImplementation(async () => {
      state.project.mediaLibrary.items.push({ id: "m1", metadata: { width: 720, height: 1280 } });
      return { success: true };
    });
    state.placeMediaClip.mockResolvedValue({ success: true });
    await expect(importFilesToTimeline([file("a.mp4")])).resolves.toBe(1);
    expect(state.updateSettings).toHaveBeenCalledWith({ width: 1080, height: 1920 });
    expect(toastError).not.toHaveBeenCalled();
  });

  it("does not count a file whose placement fails, and says so", async () => {
    state.importMedia.mockImplementation(async () => {
      state.project.mediaLibrary.items.push({ id: "m1" });
      return { success: true };
    });
    state.placeMediaClip.mockResolvedValue({ success: false, error: { message: "no track" } });
    await expect(importFilesToTimeline([file("a.mp4")])).resolves.toBe(0);
    expect(toastError).toHaveBeenCalledWith("Could not add a.mp4 to the timeline", "no track");
  });

  it("one throwing file does not abort the rest of the pick", async () => {
    let call = 0;
    state.importMedia.mockImplementation(async () => {
      call += 1;
      if (call === 1) throw new Error("corrupt");
      state.project.mediaLibrary.items.push({ id: "m2" });
      return { success: true };
    });
    state.placeMediaClip.mockResolvedValue({ success: true });
    await expect(importFilesToTimeline([file("bad.mp4"), file("good.mp4")])).resolves.toBe(1);
    expect(toastError).toHaveBeenCalledWith("Could not import bad.mp4", "corrupt");
  });

  it("rejects empty files without touching the importer", async () => {
    await expect(importFilesToTimeline([file("empty.mp4", 0)])).resolves.toBe(0);
    expect(state.importMedia).not.toHaveBeenCalled();
  });
});
