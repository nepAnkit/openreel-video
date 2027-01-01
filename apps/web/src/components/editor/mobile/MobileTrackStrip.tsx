import type { Track } from "@openreel/core";
import {
  ArrowDown,
  ArrowUp,
  Eye,
  EyeOff,
  Film,
  Layers,
  MoreHorizontal,
  Music,
  Shapes,
  Trash2,
  Type,
  Volume2,
  VolumeX,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useT } from "@openreel/i18n/react";

function trackIcon(type: Track["type"]) {
  if (type === "audio") return <Music size={12} aria-hidden />;
  if (type === "text") return <Type size={12} aria-hidden />;
  if (type === "graphics") return <Shapes size={12} aria-hidden />;
  if (type === "image") return <Layers size={12} aria-hidden />;
  return <Film size={12} aria-hidden />;
}

function shortTrackLabel(track: Track, index: number, totalVisual: number): string {
  if (track.name && track.name.trim()) return track.name;
  if (track.type === "audio") return `Audio ${index + 1}`;
  if (track.type === "text") return `Text ${index + 1}`;
  if (track.type === "graphics") return `Graphic ${index + 1}`;
  if (totalVisual > 1 && index === 0) return "Overlay";
  return `Video ${index + 1}`;
}

export function MobileTrackStrip({
  tracks,
  storedTracks,
  selectedTrackId,
  onSelectTrack,
  onToggleMute,
  onToggleHide,
  onReorder,
  onDelete,
}: {
  tracks: Track[];
  storedTracks: Track[];
  selectedTrackId: string | null;
  onSelectTrack: (trackId: string) => void;
  onToggleMute: (trackId: string, muted: boolean) => void;
  onToggleHide: (trackId: string, hidden: boolean) => void;
  onReorder: (trackId: string, newPosition: number) => void;
  onDelete: (trackId: string) => void;
}) {
  const t = useT();
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [actionsOpen, setActionsOpen] = useState(false);
  const chipsRef = useRef<HTMLDivElement>(null);
  const selectedTrack = tracks.find((track) => track.id === selectedTrackId) ?? null;
  const storedIndex = selectedTrack
    ? storedTracks.findIndex((track) => track.id === selectedTrack.id)
    : -1;
  const totalVisual = tracks.filter((tr) => tr.type === "video" || tr.type === "image").length;

  // Smoothly center the newly selected layer chip inside the horizontal strip.
  useEffect(() => {
    if (!selectedTrackId || !chipsRef.current) return;
    const chip = chipsRef.current.querySelector(
      `[data-mobile-track-chip="${CSS.escape(selectedTrackId)}"]`,
    );
    if (chip instanceof HTMLElement && typeof chip.scrollIntoView === "function") {
      chip.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "center" });
    }
  }, [selectedTrackId]);

  return (
    <div className="mobile-track-strip-wrap" role="region" aria-label={t("Tracks")}>
      <div className="mobile-track-strip">
        <div
          ref={chipsRef}
          className="mobile-track-chips"
          role="tablist"
          aria-label={t("Select track")}
        >
          {tracks.map((track, index) => {
            const isSelected = track.id === selectedTrackId;
            const label = shortTrackLabel(track, index, totalVisual);
            return (
              <button
                key={track.id}
                type="button"
                role="tab"
                aria-selected={isSelected}
                data-mobile-track-chip={track.id}
                className={`mobile-track-chip ${isSelected ? "is-selected" : ""} ${track.hidden ? "is-hidden" : ""}`}
                onClick={() => {
                  setConfirmDeleteId(null);
                  onSelectTrack(track.id);
                }}
              >
                {trackIcon(track.type)}
                <span>{label}</span>
                {track.muted && <VolumeX size={10} aria-hidden className="opacity-70" />}
                {track.hidden && <EyeOff size={10} aria-hidden className="opacity-70" />}
              </button>
            );
          })}
        </div>
        {selectedTrack && (
          <button
            type="button"
            className={`mobile-track-more-btn ${actionsOpen ? "is-open" : ""}`}
            aria-label={t("Track actions")}
            aria-expanded={actionsOpen}
            onClick={() => {
              setConfirmDeleteId(null);
              setActionsOpen((open) => !open);
            }}
          >
            <MoreHorizontal size={15} aria-hidden />
          </button>
        )}
      </div>

      {selectedTrack && actionsOpen && (
        <div className="mobile-track-actions" role="toolbar" aria-label={t("Track actions")}>
          {selectedTrack.type !== "audio" && (
            <button
              type="button"
              aria-label={selectedTrack.hidden ? t("Show track") : t("Hide track")}
              aria-pressed={selectedTrack.hidden}
              onClick={() => onToggleHide(selectedTrack.id, !selectedTrack.hidden)}
            >
              {selectedTrack.hidden ? <EyeOff size={13} aria-hidden /> : <Eye size={13} aria-hidden />}
              <span>{selectedTrack.hidden ? t("Show") : t("Hide")}</span>
            </button>
          )}
          {(selectedTrack.type === "audio" || selectedTrack.type === "video") && (
            <button
              type="button"
              aria-label={selectedTrack.muted ? t("Unmute track") : t("Mute track")}
              aria-pressed={selectedTrack.muted}
              onClick={() => onToggleMute(selectedTrack.id, !selectedTrack.muted)}
            >
              {selectedTrack.muted ? <VolumeX size={13} aria-hidden /> : <Volume2 size={13} aria-hidden />}
              <span>{selectedTrack.muted ? t("Unmute") : t("Mute")}</span>
            </button>
          )}
          {storedTracks.length > 1 && (
            <>
              <button
                type="button"
                aria-label={t("Move track up")}
                disabled={storedIndex <= 0}
                onClick={() => storedIndex > 0 && onReorder(selectedTrack.id, storedIndex - 1)}
              >
                <ArrowUp size={13} aria-hidden />
                <span>{t("Up")}</span>
              </button>
              <button
                type="button"
                aria-label={t("Move track down")}
                disabled={storedIndex < 0 || storedIndex >= storedTracks.length - 1}
                onClick={() =>
                  storedIndex >= 0 &&
                  storedIndex < storedTracks.length - 1 &&
                  onReorder(selectedTrack.id, storedIndex + 1)
                }
              >
                <ArrowDown size={13} aria-hidden />
                <span>{t("Down")}</span>
              </button>
            </>
          )}
          {storedTracks.length > 1 && (
            confirmDeleteId === selectedTrack.id ? (
              <button
                type="button"
                className="is-danger"
                aria-label={t("Confirm delete track")}
                onClick={() => {
                  onDelete(selectedTrack.id);
                  setConfirmDeleteId(null);
                  setActionsOpen(false);
                }}
              >
                <Trash2 size={13} aria-hidden />
                <span>{t("Confirm")}</span>
              </button>
            ) : (
              <button
                type="button"
                aria-label={t("Delete track")}
                onClick={() => {
                  if (selectedTrack.clips.length === 0) {
                    onDelete(selectedTrack.id);
                    setActionsOpen(false);
                  } else {
                    setConfirmDeleteId(selectedTrack.id);
                  }
                }}
              >
                <Trash2 size={13} aria-hidden />
                <span>{t("Delete")}</span>
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}
