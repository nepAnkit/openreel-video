import { type ReactNode } from "react";
import { Button, Popover, PopoverContent, PopoverTrigger } from "@openreel/ui";
import { Pause, LoaderCircle } from "lucide-react";
import { useProjectStore } from "../../../stores/project-store";
import { MobileEditorIcon } from "./MobileEditorIcon";
import { useT } from "@openreel/i18n/react";

const shortTime = (value: number) => {
  const total = Math.max(0, value);
  return `${Math.floor(total / 60)}:${String(Math.floor(total) % 60).padStart(2, "0")}.${Math.floor((total % 1) * 10)}`;
};
/** Phone transport: fullscreen left, play centre, undo/redo right. */
export function MobilePreviewTransport({position, duration, playing, lockedReason, onTogglePlayback, onFullscreen, scrubber, children}: {
  position: number; duration: number; playing: boolean; lockedReason: string | null; onTogglePlayback: () => void; onFullscreen: () => void; scrubber?: ReactNode; children: ReactNode;
}) {
  const t = useT();
  return <div className="mobile-preview-transport-wrap">
    {scrubber && <div className="mobile-preview-scrubber">{scrubber}</div>}
    <div className="mobile-preview-transport">
    <div className="mobile-preview-actions is-left">
      <Button variant="ghost" size="icon" aria-label={t("Undo")} onClick={() => void useProjectStore.getState().undo()}><MobileEditorIcon name="undo" size={20}/></Button>
      <Button variant="ghost" size="icon" aria-label={t("Redo")} onClick={() => void useProjectStore.getState().redo()}><MobileEditorIcon name="redo" size={20}/></Button>
    </div>
    <div className="mobile-preview-center">
      <Button className="mobile-preview-play" aria-label={lockedReason ?? (playing ? t("Pause") : t("Play"))} disabled={Boolean(lockedReason)} onClick={onTogglePlayback}>{lockedReason ? <LoaderCircle className="animate-spin"/> : playing ? <Pause fill="currentColor"/> : <MobileEditorIcon name="play" size={18}/>}</Button>
      <Popover><PopoverTrigger asChild><Button variant="ghost" className="mobile-preview-time" aria-label={t("Preview position and options")} title={t("Go to a time or adjust preview options")}>{shortTime(position)}<span> / {shortTime(duration)}</span></Button></PopoverTrigger>
        <PopoverContent align="center" className="mobile-preview-options w-[min(366px,calc(100vw-24px))] p-2" aria-label={t("Preview controls")}>{children}</PopoverContent>
      </Popover>
    </div>
    <div className="mobile-preview-actions is-right">
      <Button variant="ghost" size="icon" aria-label={t("Add keyframe")} onClick={() => window.dispatchEvent(new Event("videdits:open-inspector"))}><MobileEditorIcon name="keyframe" size={20}/></Button>
      <Button variant="ghost" size="icon" aria-label={t("Full Screen")} onClick={onFullscreen}><MobileEditorIcon name="fullscreen" size={20}/></Button>
    </div>
    </div>
  </div>;
}
