import { useProjectStore } from "../../../stores/project-store";
import { useUIStore } from "../../../stores/ui-store";
import { toast } from "../../../stores/notification-store";
import { insertTimelineOverlay } from "../../../stores/project/insert-timeline-overlay";
import { translateNow } from "@openreel/i18n/translate";

/**
 * Duplicates a text clip at the same startTime and duration on a stacked
 * overlay track, nudges the copy slightly downward so both boxes are visible
 * simultaneously in preview and export, and selects the new copy.
 */
export async function duplicateAndSelectTextClip(
  clipId: string,
): Promise<string | null> {
  const store = useProjectStore.getState();
  const source = store.project.textClips?.find((clip) => clip.id === clipId);
  if (!source) {
    toast.error(translateNow("Could not duplicate text"));
    return null;
  }

  const sourceY = source.transform?.position?.y ?? 0.5;
  const nextY =
    sourceY > 0.78
      ? Math.max(0.12, sourceY - 0.1)
      : Math.min(0.88, sourceY + 0.08);
  const nextTransform = {
    ...structuredClone(source.transform),
    position: {
      x: source.transform?.position?.x ?? 0.5,
      y: nextY,
    },
  };

  store.beginHistoryGroup("Duplicate text");
  try {
    const created = await insertTimelineOverlay(
      source.startTime,
      source.duration,
      (trackId) =>
        useProjectStore
          .getState()
          .createTextClip(
            trackId,
            source.startTime,
            source.text,
            source.duration,
            structuredClone(source.style),
          ),
    );
    if (!created || !("text" in created)) {
      toast.error(translateNow("Could not duplicate text"));
      return null;
    }

    const latest = useProjectStore.getState();
    latest.updateTextTransform(created.id, nextTransform);
    if (source.animation) {
      latest.updateTextAnimation(created.id, structuredClone(source.animation));
    }
    if (source.runs) {
      latest.updateTextRuns(created.id, structuredClone(source.runs));
    }
    if (source.text3d) {
      latest.updateText3D(created.id, structuredClone(source.text3d));
    }
    if (source.behindSubject) {
      latest.updateTextBehindSubject(created.id, source.behindSubject);
    }
    if (source.keyframes.length > 0) {
      latest.updateTextClipKeyframes(
        created.id,
        source.keyframes.map((kf, index) => ({
          ...structuredClone(kf),
          id: `${created.id}-keyframe-${index}`,
        })),
      );
    }

    useUIStore
      .getState()
      .select({ type: "text-clip", id: created.id, trackId: created.trackId });
    toast.success(translateNow("Text duplicated"));
    return created.id;
  } finally {
    useProjectStore.getState().endHistoryGroup();
  }
}

