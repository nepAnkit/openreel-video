import { useProjectStore } from "../stores/project-store";
import { toast } from "../stores/notification-store";
import { translateNow } from "@openreel/i18n/translate";

/**
 * CapCut-style phone import: picked files go straight onto the timeline,
 * appended after whatever is already there. No library step in between.
 */
export async function importFilesToTimeline(files: File[]): Promise<number> {
  const projectId = useProjectStore.getState().project.id;
  let placed = 0;
  for (const file of files) {
    if (useProjectStore.getState().project.id !== projectId) break;
    const before = new Set(
      useProjectStore.getState().project.mediaLibrary.items.map((item) => item.id),
    );
    const result = await useProjectStore.getState().importMedia(file);
    if (!result.success) {
      toast.error(
        translateNow("Could not import {name}", { name: file.name }),
        result.error?.message,
      );
      continue;
    }
    const state = useProjectStore.getState();
    const item = state.project.mediaLibrary.items.find((entry) => !before.has(entry.id));
    if (!item || state.project.id !== projectId) continue;
    // Match the canvas to the first clip so vertical video fills the
    // phone preview instead of pillarboxing in 16:9.
    const w = item.metadata?.width;
    const h = item.metadata?.height;
    if (state.project.timeline.duration === 0 && w && h) {
      const format = h > w
        ? { width: 1080, height: 1920 }
        : w === h
          ? { width: 1080, height: 1080 }
          : { width: 1920, height: 1080 };
      await state.updateSettings(format);
    }
    await useProjectStore
      .getState()
      .placeMediaClip(item.id, undefined, useProjectStore.getState().project.timeline.duration);
    placed += 1;
  }
  return placed;
}
