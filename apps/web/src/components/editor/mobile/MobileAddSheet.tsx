import { useState, type ReactNode } from "react";
import {
  ChevronDown,
  ChevronRight,
  Film,
  FolderOpen,
  Layers,
  Music,
  PictureInPicture2,
  Type,
} from "lucide-react";
import { useT } from "@openreel/i18n/react";

export function MobileAddSheet({
  onClose,
  onAddMedia,
  onAddAudio,
  onAddOverlay,
  onAddText,
  onOpenLibrary,
  onAddTrack,
  advancedContent,
}: {
  onClose: () => void;
  onAddMedia: () => void;
  onAddAudio: () => void;
  onAddOverlay: () => void;
  onAddText: () => void;
  onOpenLibrary?: () => void;
  onAddTrack: (type: "video" | "audio" | "text") => void | Promise<unknown>;
  advancedContent: ReactNode;
}) {
  const t = useT();
  const [showAdvanced, setShowAdvanced] = useState(false);

  return (
    <div className="mobile-add-sheet" role="group" aria-label={t("Add to timeline")}>
      <div className="mobile-add-sheet-title">{t("Add to timeline")}</div>
      <div className="mobile-add-grid">
        <button
          type="button"
          className="mobile-add-card"
          onClick={() => { onClose(); onAddMedia(); }}
        >
          <Film size={20} aria-hidden />
          <span>{t("Video / Photo")}</span>
        </button>
        <button
          type="button"
          className="mobile-add-card"
          onClick={() => { onClose(); onAddOverlay(); }}
        >
          <PictureInPicture2 size={20} aria-hidden />
          <span>{t("Overlay (PIP)")}</span>
        </button>
        <button
          type="button"
          className="mobile-add-card"
          onClick={() => { onClose(); onAddAudio(); }}
        >
          <Music size={20} aria-hidden />
          <span>{t("Audio")}</span>
        </button>
        <button
          type="button"
          className="mobile-add-card"
          onClick={() => { onClose(); onAddText(); }}
        >
          <Type size={20} aria-hidden />
          <span>{t("Text")}</span>
        </button>
      </div>

      <div className="mobile-add-section">
        <div className="mobile-add-section-label">{t("New empty track")}</div>
        <div className="mobile-add-track-row">
          <button
            type="button"
            className="mobile-add-track-btn"
            onClick={() => { onClose(); void onAddTrack("video"); }}
          >
            <Layers size={15} aria-hidden />
            <span>{t("+ Overlay")}</span>
          </button>
          <button
            type="button"
            className="mobile-add-track-btn"
            onClick={() => { onClose(); void onAddTrack("audio"); }}
          >
            <Music size={15} aria-hidden />
            <span>{t("+ Audio")}</span>
          </button>
          <button
            type="button"
            className="mobile-add-track-btn"
            onClick={() => { onClose(); void onAddTrack("text"); }}
          >
            <Type size={15} aria-hidden />
            <span>{t("+ Text")}</span>
          </button>
        </div>
      </div>

      {onOpenLibrary && (
        <button
          type="button"
          className="mobile-add-row-btn"
          onClick={() => { onClose(); onOpenLibrary(); }}
        >
          <FolderOpen size={16} aria-hidden />
          <span>{t("Open media library")}</span>
          <ChevronRight size={16} className="ml-auto opacity-60" aria-hidden />
        </button>
      )}

      <div className="mobile-add-advanced">
        <button
          type="button"
          className="mobile-add-row-btn"
          aria-expanded={showAdvanced}
          onClick={() => setShowAdvanced((open) => !open)}
        >
          <span>{t("More timeline options")}</span>
          <ChevronDown
            size={16}
            className={`ml-auto transition-transform ${showAdvanced ? "rotate-180" : ""}`}
            aria-hidden
          />
        </button>
        {showAdvanced && (
          <div className="mobile-add-advanced-body">{advancedContent}</div>
        )}
      </div>
    </div>
  );
}
