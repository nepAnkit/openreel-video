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
    if (file.size === 0) {
      toast.error(translateNow("Could not import {name}", { name: file.name }), translateNow("The file is empty."));
      continue;
    }
    try {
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
    const placement = await useProjectStore
      .getState()
      .placeMediaClip(item.id, undefined, useProjectStore.getState().project.timeline.duration);
    if (!placement.success) {
      // Imported to the library but not on the timeline: say so instead of
      // silently counting it as placed (phone users have no library step).
      toast.error(
        translateNow("Could not add {name} to the timeline", { name: file.name }),
        placement.error?.message,
      );
      continue;
    }
    placed += 1;
    } catch (error) {
      // One bad file (corrupt, unsupported codec, storage full) must not
      // abort the rest of a multi-pick or vanish as an unhandled rejection.
      toast.error(
        translateNow("Could not import {name}", { name: file.name }),
        error instanceof Error ? error.message : undefined,
      );
    }
  }
  return placed;
}
