import { useRef, useState } from "react";
import { Button } from "@openreel/ui";
import { useT } from "@openreel/i18n/react";
import { useProjectStore } from "../../../stores/project-store";
import { importFilesToTimeline } from "../../../services/import-to-timeline";
import "./mobile-add-media.css";

/**
 * Phone import, always visible on the preview: a big centred
 * "Add video / photo" button while the timeline is empty, then a
 * small labelled "+ Add" pill once clips exist. Tapping opens the
 * gallery/file picker and picked media lands straight on the timeline.
 */
export function MobileAddMedia() {
  const t = useT();
  const input = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const hasClips = useProjectStore((s) =>
    s.project.timeline.tracks.some((track) => track.clips.length > 0),
  );

  const pick = async (files: File[]) => {
    if (!files.length || busy) return;
    setBusy(true);
    try {
      await importFilesToTimeline(files);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <input
        ref={input}
        type="file"
        className="sr-only"
        tabIndex={-1}
        multiple
        accept="video/*,image/*,audio/*"
        aria-label={t("Add video, photo or audio")}
        data-testid="mobile-add-media-input"
        onChange={(event) => {
          const files = Array.from(event.target.files ?? []);
          event.target.value = "";
          void pick(files);
        }}
      />
      {hasClips ? (
        <Button
          type="button"
          className="mobile-add-media-pill"
          disabled={busy}
          aria-label={t("Add video / photo")}
          onClick={() => input.current?.click()}
        >
          <span aria-hidden>+</span> {busy ? t("Adding…") : t("Add")}
        </Button>
      ) : (
        <div className="mobile-add-media-empty">
          <Button
            type="button"
            className="mobile-add-media-big"
            disabled={busy}
            onClick={() => input.current?.click()}
          >
            <span className="mobile-add-media-plus" aria-hidden>+</span>
            <strong>{busy ? t("Adding…") : t("Add video / photo")}</strong>
            <small>{t("Pick from your gallery. It goes straight to the timeline.")}</small>
          </Button>
        </div>
      )}
    </>
  );
}
