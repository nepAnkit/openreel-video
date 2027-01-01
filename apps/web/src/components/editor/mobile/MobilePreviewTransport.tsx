import { type ReactNode } from "react";
import { Button, Popover, PopoverContent, PopoverTrigger } from "@openreel/ui";
import { Pause, LoaderCircle } from "lucide-react";
import { useProjectStore } from "../../../stores/project-store";
import { MobileEditorIcon } from "./MobileEditorIcon";
import { useT } from "@openreel/i18n/react";

const shortTime = (value: number) => {
  const total = Math.max(0, Number.isFinite(value) ? value : 0);
  const mins = Math.floor(total / 60);
  const secs = String(Math.floor(total) % 60).padStart(2, "0");
  return `${mins}:${secs}`;
};

/**
 * Slim mobile transport bar:
 *   Left: Undo / Redo (disabled cleanly when stack is empty)
 *   Center: Play/Pause + compact tappable timecode (opens preview options)
 *   Right: Floating Picture-in-Picture (only when supported) + Full Screen
 */
export function MobilePreviewTransport({
  position,
  duration,
  playing,
  lockedReason,
  onTogglePlayback,
  onFullscreen,
  pipSupported = false,
  pipActive = false,
  pipPending = false,
  onTogglePip,
  scrubber,
  children,
}: {
  position: number;
  duration: number;
  playing: boolean;
  lockedReason: string | null;
  onTogglePlayback: () => void;
  onFullscreen: () => void;
  pipSupported?: boolean;
  pipActive?: boolean;
  pipPending?: boolean;
  onTogglePip?: () => void;
  scrubber?: ReactNode;
  children: ReactNode;
}) {
  const t = useT();
  const canUndo = useProjectStore((s) => {
    void s.project;
    return s.canUndo();
  });
  const canRedo = useProjectStore((s) => {
    void s.project;
    return s.canRedo();
  });

  return (
    <div className="mobile-preview-transport-wrap">
      {scrubber && duration > 0 && <div className="mobile-preview-scrubber">{scrubber}</div>}
      <div className="mobile-preview-transport">
        <div className="mobile-preview-actions is-left">
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("Undo")}
            disabled={!canUndo}
            onClick={() => void useProjectStore.getState().undo()}
          >
            <MobileEditorIcon name="undo" size={20} />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("Redo")}
            disabled={!canRedo}
            onClick={() => void useProjectStore.getState().redo()}
          >
            <MobileEditorIcon name="redo" size={20} />
          </Button>
        </div>

        <div className="mobile-preview-center">
          <Button
            className="mobile-preview-play"
            aria-label={lockedReason ?? (playing ? t("Pause") : t("Play"))}
            disabled={Boolean(lockedReason)}
            onClick={onTogglePlayback}
          >
            {lockedReason ? (
              <LoaderCircle className="animate-spin" size={20} />
            ) : playing ? (
              <Pause fill="currentColor" size={20} />
            ) : (
              <MobileEditorIcon name="play" size={20} />
            )}
          </Button>
          <Popover>
            <PopoverTrigger asChild>
              <Button
                variant="ghost"
                className="mobile-preview-time"
                aria-label={t("Preview position and options")}
                title={t("Go to a time or adjust preview options")}
              >
                {shortTime(position)}
                <span> / {shortTime(duration)}</span>
              </Button>
            </PopoverTrigger>
            <PopoverContent
              align="center"
              collisionPadding={12}
              className="mobile-preview-options w-[min(366px,calc(100vw-24px))] p-2"
              aria-label={t("Preview controls")}
            >
              {children}
            </PopoverContent>
          </Popover>
        </div>

        <div className="mobile-preview-actions is-right">
          {pipSupported && onTogglePip && (
            <Button
              variant="ghost"
              size="icon"
              aria-label={pipActive ? t("Exit Picture-in-Picture") : t("Picture-in-Picture")}
              aria-pressed={pipActive}
              disabled={pipPending}
              className={pipActive ? "is-active" : undefined}
              onClick={onTogglePip}
            >
              <MobileEditorIcon name="pip" size={20} />
            </Button>
          )}
          <Button
            variant="ghost"
            size="icon"
            aria-label={t("Full Screen")}
            onClick={onFullscreen}
          >
            <MobileEditorIcon name="fullscreen" size={20} />
          </Button>
        </div>
      </div>
    </div>
  );
}
