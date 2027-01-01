import { useState, type ReactNode } from "react";
import {
  ArrowLeftToLine,
  ArrowRightToLine,
  ChevronDown,
  ChevronUp,
  Copy,
  Crosshair,
  Film,
  FolderSearch,
  Group,
  Layers,
  ListChecks,
  Music,
  Scissors,
  Sparkles,
  SplitSquareVertical,
  Trash2,
  Type,
  Ungroup,
  Volume2,
  Image as ImageIcon,
  Shapes,
} from "lucide-react";
import {
  AUDIO_TYPES,
  AUDIO_TYPE_LABELS,
  LINKED_BAKE_CLIP_KEY,
  TIME_INTERPOLATION_LABELS,
  TIME_INTERPOLATION_MODES,
  effectiveTimeInterpolation,
  findLinkedPartners,
  isTimeInterpolation,
  type Clip,
  type Track,
} from "@openreel/core";
import { useProjectStore } from "../../../stores/project-store";
import { useTimelineStore } from "../../../stores/timeline-store";
import { useUIStore } from "../../../stores/ui-store";
import { useEditorWorkspaceStore } from "../../../stores/editor-workspace-store";
import { useSceneDetectionDialogStore } from "../../../stores/scene-detection-dialog-store";
import { toast } from "../../../stores/notification-store";
import { getEditableTimelineSelection, getLinkedTimelineSelection } from "../../../utils/linked-timeline-selection";
import { getTimelineTrackSelection } from "../../../utils/timeline-item-actions";
import { editTimelineSelection } from "../../../services/linked-timeline-edit";
import { addEditToAllTracks, matchFrame, runWithToast } from "../../../services/premiere-edit-commands";
import { restoreUnrenderedCommand, replaceSelectionWithLinkedComposition } from "../../../services/linked-comp-commands";
import { extendSelectedEdit, makeSplitEdit } from "../../../services/split-edit-commands";
import { makeSubclipFromClip, revealClipInProject } from "../../../services/project-panel-commands";
import { clearEssentialSound, tagAudioType } from "../../../services/essential-sound";
import { runEnhanceSpeechCommand } from "../../../services/enhance-speech";
import { groupSelectedClips, makeSubsequenceCommand, nestSelectedClips, openNestClip, ungroupSelectedClips } from "../../../services/sequence-commands";
import { setClipsTimeInterpolation, timeInterpolationTargets } from "../../../services/time-interpolation-edit";
import { isReversedClip } from "../../../services/scene-detection";
import { useMobileClipMenuStore } from "./mobile-clip-menu";
import { MobileEditorIcon } from "./MobileEditorIcon";
import { useT } from "@openreel/i18n/react";
import { translateNow } from "@openreel/i18n/translate";

function ActionRow({
  icon,
  label,
  disabled,
  danger,
  onClick,
}: {
  icon: ReactNode;
  label: string;
  disabled?: boolean;
  danger?: boolean;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      className={`mobile-action-row ${danger ? "is-danger" : ""}`}
      disabled={disabled}
      onClick={onClick}
    >
      <span className="mobile-action-row-icon" aria-hidden>{icon}</span>
      <span>{label}</span>
    </button>
  );
}

/**
 * Compact mobile bottom sheet replacing the giant desktop right-click
 * ContextMenu on phones. Everyday clip actions sit right at the top with
 * generous 48px touch rows; specialized Premiere-style actions live under
 * a collapsed "More options" toggle so nothing is lost.
 */
export function MobileClipActionSheet({
  onEdit,
}: {
  onEdit?: (clipId: string, trackId: string, type: "clip" | "text-clip" | "shape-clip") => void;
}) {
  const t = useT();
  const target = useMobileClipMenuStore((s) => s.target);
  const close = useMobileClipMenuStore((s) => s.close);
  const [showAdvanced, setShowAdvanced] = useState(false);

  const project = useProjectStore((s) => s.project);
  const copiedEffects = useProjectStore((s) => s.copiedEffects);
  const playhead = useTimelineStore((s) => s.playheadPosition);
  const playbackLocked = useTimelineStore((s) => Boolean(s.playbackLockedReason));
  const exporting = useUIStore((s) => s.exportState.isExporting);
  const linkedSelection = useEditorWorkspaceStore((s) => s.linkedSelection);
  const splitEditFrames = useEditorWorkspaceStore((s) => s.splitEditFrames);

  if (!target) return null;

  const track: Track | undefined = project.timeline.tracks.find((item) => item.id === target.trackId);
  const mediaClip: Clip | undefined = target.kind === "media"
    ? track?.clips.find((item) => item.id === target.clipId)
    : undefined;
  const fullProject = useProjectStore.getState().getFullProject();
  const graphicClip = target.kind === "graphic"
    ? (target.clipType === "text"
      ? fullProject.textClips?.find((item) => item.id === target.clipId)
      : fullProject.shapeClips?.find((item) => item.id === target.clipId))
    : undefined;

  if (!track || (target.kind === "media" && !mediaClip) || (target.kind === "graphic" && !graphicClip)) {
    return null;
  }

  const editable = getEditableTimelineSelection(fullProject, [target.clipId], linkedSelection);
  const editingDisabled = exporting || playbackLocked || !editable.ids.includes(target.clipId);
  const isMedia = target.kind === "media" && !!mediaClip;
  const mediaItem = mediaClip ? useProjectStore.getState().getMediaItem(mediaClip.mediaId) : undefined;
  const isVideo = isMedia && track.type === "video";
  const isAudio = isMedia && track.type === "audio";
  const isImage = isMedia && (track.type === "image" || mediaItem?.type === "image");
  const isVideoWithAudio = isVideo && mediaItem?.type === "video" && (mediaItem.metadata?.channels ?? 0) > 0;
  const isPlayheadOnClip = mediaClip
    ? playhead > mediaClip.startTime && playhead < mediaClip.startTime + mediaClip.duration
    : graphicClip
      ? playhead > graphicClip.startTime && playhead < graphicClip.startTime + graphicClip.duration
      : false;

  const hasGapBeforeClip = mediaClip
    ? (() => {
        const sorted = [...track.clips].sort((a, b) => a.startTime - b.startTime);
        const idx = sorted.findIndex((c) => c.id === mediaClip.id);
        if (idx === 0) return mediaClip.startTime > 0.01;
        return idx > 0 && mediaClip.startTime - (sorted[idx - 1].startTime + sorted[idx - 1].duration) > 0.01;
      })()
    : false;

  const hasLinkedPartner = mediaClip ? findLinkedPartners(mediaClip, fullProject.timeline.tracks).length > 0 : false;
  const hasEffects = mediaClip ? ((mediaClip.effects?.length ?? 0) > 0 || (mediaClip.audioEffects?.length ?? 0) > 0 || !!(mediaClip.colorGrading && Object.keys(mediaClip.colorGrading).length)) : false;
  const hasCopiedEffects = !!copiedEffects;
  const isCaption = target.kind === "graphic" && target.clipType === "text" && (
    track.role === "captions" ||
    track.name.trim().toLowerCase() === "captions" ||
    (graphicClip && "metadata" in graphicClip && typeof graphicClip.metadata?.captionSource === "string")
  );

  const selectionType: "clip" | "text-clip" | "shape-clip" =
    target.kind === "media" ? "clip" : target.clipType === "text" ? "text-clip" : "shape-clip";

  const title = target.kind === "media"
    ? mediaItem?.name ?? (isAudio ? t("Audio Clip") : isImage ? t("Image Clip") : t("Video Clip"))
    : target.clipType === "text"
      ? (graphicClip && "text" in graphicClip && graphicClip.text) || t("Text Clip")
      : t("Graphic Clip");

  const headerIcon = target.kind === "media"
    ? (isAudio ? <Volume2 size={16} /> : isImage ? <ImageIcon size={16} /> : <Film size={16} />)
    : target.clipType === "text"
      ? <Type size={16} />
      : <Shapes size={16} />;

  const done = () => { setShowAdvanced(false); close(); };

  const handleCopy = () => {
    const state = useProjectStore.getState();
    state.copyClips(getLinkedTimelineSelection(state.getFullProject(), [target.clipId], useEditorWorkspaceStore.getState().linkedSelection));
    toast.info(translateNow("Clip copied"));
    done();
  };

  const handleDuplicate = async () => {
    if (editingDisabled) return;
    await editTimelineSelection([target.clipId], "duplicate");
    done();
  };

  const handleSplit = async () => {
    if (editingDisabled || !isPlayheadOnClip) return;
    await editTimelineSelection([target.clipId], "split", playhead);
    done();
  };

  const handleDelete = async () => {
    if (editingDisabled) return;
    await editTimelineSelection([target.clipId], "delete");
    useUIStore.getState().clearSelection();
    done();
  };

  const handleRippleDelete = async () => {
    if (editingDisabled) return;
    await editTimelineSelection([target.clipId], "ripple");
    useUIStore.getState().clearSelection();
    done();
  };

  const handleSelectTrack = () => {
    const full = useProjectStore.getState().getFullProject();
    useUIStore.getState().selectMultiple(getTimelineTrackSelection(full, target.trackId));
    done();
  };

  return (
    <div
      className="mobile-action-sheet-backdrop"
      role="presentation"
      onClick={done}
    >
      <section
        className="mobile-action-sheet"
        role="dialog"
        aria-label={t("Clip actions")}
        onClick={(event) => event.stopPropagation()}
      >
        <div className="mobile-sheet-handle" aria-hidden><span /></div>
        <header className="mobile-sheet-bar">
          <div className="mobile-action-sheet-title">
            <span aria-hidden>{headerIcon}</span>
            <h2>{title}</h2>
          </div>
          <button type="button" className="mobile-sheet-done" aria-label={t("Done")} onClick={done}>
            <MobileEditorIcon name="check" size={22} />
          </button>
        </header>
        <div className="mobile-action-sheet-body">
          <div className="mobile-action-grid">
            <ActionRow
              icon={<Scissors size={18} />}
              label={t("Split")}
              disabled={editingDisabled || !isPlayheadOnClip}
              onClick={() => void handleSplit()}
            />
            <ActionRow
              icon={<Layers size={18} />}
              label={t("Duplicate")}
              disabled={editingDisabled}
              onClick={() => void handleDuplicate()}
            />
            <ActionRow
              icon={<Copy size={18} />}
              label={t("Copy")}
              onClick={handleCopy}
            />
            <ActionRow
              icon={<Trash2 size={18} />}
              label={t("Delete")}
              danger
              disabled={editingDisabled}
              onClick={() => void handleDelete()}
            />
          </div>

          <div className="mobile-action-list">
            {onEdit && (
              <ActionRow
                icon={<Sparkles size={18} />}
                label={t("Edit clip")}
                onClick={() => {
                  useUIStore.getState().select({ type: selectionType, id: target.clipId, trackId: target.trackId });
                  onEdit(target.clipId, target.trackId, selectionType);
                  done();
                }}
              />
            )}
            {isVideoWithAudio && mediaClip && (
              <ActionRow
                icon={<Music size={18} />}
                label={t("Separate Audio")}
                disabled={editingDisabled}
                onClick={() => {
                  void useProjectStore.getState().separateAudio(mediaClip.id).then((res) => {
                    if (res.success) toast.success(translateNow("Audio extracted to its own track"));
                    else toast.error(translateNow("Audio could not be extracted"), res.error?.message);
                  });
                  done();
                }}
              />
            )}
            {isMedia && (
              <ActionRow
                icon={<Trash2 size={18} />}
                label={t("Ripple Delete")}
                danger
                disabled={editingDisabled}
                onClick={() => void handleRippleDelete()}
              />
            )}
          </div>

          <button
            type="button"
            className="mobile-action-more-toggle"
            aria-expanded={showAdvanced}
            onClick={() => setShowAdvanced((v) => !v)}
          >
            <span>{t("More options")}</span>
            {showAdvanced ? <ChevronUp size={18} aria-hidden /> : <ChevronDown size={18} aria-hidden />}
          </button>

          {showAdvanced && (
            <div className="mobile-action-list is-advanced">
              <ActionRow icon={<ListChecks size={16} />} label={isCaption ? t("Select All Captions") : t("Select All Clips on Track")} onClick={handleSelectTrack} />
              {mediaClip && (
                <>
                  {hasGapBeforeClip && (
                    <ActionRow icon={<ArrowLeftToLine size={16} />} label={t("Close Gap to Previous")} disabled={editingDisabled} onClick={() => { void useProjectStore.getState().closeGapBeforeClip(mediaClip.id); done(); }} />
                  )}
                  <ActionRow icon={<SplitSquareVertical size={16} />} label={t("Add Edit to All Tracks")} disabled={editingDisabled || !isPlayheadOnClip} onClick={() => { runWithToast("Add edit", addEditToAllTracks); done(); }} />
                  <ActionRow icon={<Crosshair size={16} />} label={t("Match Frame")} disabled={!isPlayheadOnClip} onClick={() => { runWithToast("Match frame", () => matchFrame(mediaClip.id)); done(); }} />
                  <ActionRow icon={<FolderSearch size={16} />} label={t("Reveal in Project")} onClick={() => { runWithToast("Reveal in Project", () => revealClipInProject(mediaClip.id)); done(); }} />
                  {(isVideo || isAudio) && (
                    <ActionRow icon={<Scissors size={16} />} label={t("Make Subclip")} onClick={() => {
                      void makeSubclipFromClip(mediaClip.id).then((outcome) => {
                        toast.info(t("Make Subclip"), outcome.message);
                      });
                      done();
                    }} />
                  )}
                  {(mediaClip.metadata?.compoundClipId !== undefined || mediaClip.mediaId.startsWith("compound:")) && (
                    <ActionRow icon={<Layers size={16} />} label={t("Open Nested Sequence")} onClick={() => { void openNestClip(mediaClip.id); done(); }} />
                  )}
                  {typeof mediaClip.metadata?.[LINKED_BAKE_CLIP_KEY] === "string" && (
                    <ActionRow icon={<Layers size={16} />} label={t("Restore Unrendered")} disabled={editingDisabled} onClick={() => { void restoreUnrenderedCommand(String(mediaClip.metadata?.[LINKED_BAKE_CLIP_KEY])); done(); }} />
                  )}
                  <ActionRow icon={<Layers size={16} />} label={t("Nest")} disabled={editingDisabled} onClick={() => {
                    if (!useUIStore.getState().getSelectedClipIds().includes(mediaClip.id)) useUIStore.getState().select({ type: "clip", id: mediaClip.id });
                    void nestSelectedClips();
                    done();
                  }} />
                  <ActionRow icon={<Layers size={16} />} label={t("Make Subsequence")} disabled={editingDisabled} onClick={() => {
                    if (!useUIStore.getState().getSelectedClipIds().includes(mediaClip.id)) useUIStore.getState().select({ type: "clip", id: mediaClip.id });
                    void makeSubsequenceCommand();
                    done();
                  }} />
                  <ActionRow icon={<Group size={16} />} label={t("Group")} disabled={editingDisabled} onClick={() => { void groupSelectedClips(); done(); }} />
                  <ActionRow icon={<Ungroup size={16} />} label={t("Ungroup")} disabled={editingDisabled || !mediaClip.groupId} onClick={() => { void ungroupSelectedClips(); done(); }} />
                  {hasLinkedPartner && (
                    <>
                      <ActionRow icon={<ArrowLeftToLine size={16} />} label={t("J-cut: audio leads {frames}f", { frames: splitEditFrames })} disabled={editingDisabled} onClick={() => { runWithToast("J-cut", () => makeSplitEdit("j", { clipId: mediaClip.id })); done(); }} />
                      <ActionRow icon={<ArrowRightToLine size={16} />} label={t("L-cut: audio trails {frames}f", { frames: splitEditFrames })} disabled={editingDisabled} onClick={() => { runWithToast("L-cut", () => makeSplitEdit("l", { clipId: mediaClip.id })); done(); }} />
                      <ActionRow icon={<Crosshair size={16} />} label={t("Extend edit to playhead")} disabled={editingDisabled} onClick={() => { useUIStore.getState().select({ type: "clip", id: mediaClip.id }); runWithToast("Extend edit", () => extendSelectedEdit("both")); done(); }} />
                    </>
                  )}
                  <ActionRow icon={<Sparkles size={16} />} label={isAudio ? t("Copy Audio Effects") : t("Copy Effects")} disabled={!hasEffects} onClick={() => { useProjectStore.getState().copyEffects(mediaClip.id); done(); }} />
                  <ActionRow icon={<Sparkles size={16} />} label={isAudio ? t("Paste Audio Effects") : t("Paste Effects")} disabled={editingDisabled || !hasCopiedEffects} onClick={() => { void useProjectStore.getState().pasteEffects(mediaClip.id); done(); }} />
                  {(isAudio || isVideoWithAudio) && (
                    <>
                      <ActionRow icon={<Volume2 size={16} />} label={t("Enhance Speech")} disabled={editingDisabled} onClick={() => { void runEnhanceSpeechCommand([mediaClip.id]); done(); }} />
                      <ActionRow icon={<Volume2 size={16} />} label={t("Reduce Reverb")} disabled={editingDisabled} onClick={() => { void import("../../../services/reduce-reverb").then((m) => m.runReduceReverbCommand([mediaClip.id])); done(); }} />
                      <div className="mobile-action-subgroup">
                        <span className="mobile-action-sublabel">{t("Audio type")}</span>
                        <div className="mobile-sheet-chips">
                          {AUDIO_TYPES.map((type) => (
                            <button
                              key={type}
                              type="button"
                              className={mediaClip.audioType === type ? "is-selected" : ""}
                              disabled={editingDisabled}
                              onClick={() => {
                                tagAudioType([mediaClip.id], type).catch((err: unknown) => toast.warning(t("Set Audio Type"), err instanceof Error ? err.message : t("The audio type could not be set.")));
                                done();
                              }}
                            >
                              {t(AUDIO_TYPE_LABELS[type])}
                            </button>
                          ))}
                          {mediaClip.audioType && (
                            <button type="button" disabled={editingDisabled} onClick={() => { clearEssentialSound([mediaClip.id]).catch(() => {}); done(); }}>
                              {t("Clear")}
                            </button>
                          )}
                        </div>
                      </div>
                    </>
                  )}
                  {isVideo && mediaItem?.type === "video" && (
                    <>
                      <div className="mobile-action-subgroup">
                        <span className="mobile-action-sublabel">{t("Time Interpolation")}</span>
                        <div className="mobile-sheet-chips">
                          {TIME_INTERPOLATION_MODES.map((mode) => (
                            <button
                              key={mode}
                              type="button"
                              className={effectiveTimeInterpolation(mediaClip) === mode ? "is-selected" : ""}
                              disabled={editingDisabled}
                              onClick={() => {
                                if (isTimeInterpolation(mode)) void setClipsTimeInterpolation(timeInterpolationTargets(mediaClip.id), mode);
                                done();
                              }}
                            >
                              {t(TIME_INTERPOLATION_LABELS[mode])}
                            </button>
                          ))}
                        </div>
                      </div>
                      <ActionRow icon={<Film size={16} />} label={t("Detect Scene Edits…")} disabled={editingDisabled || isReversedClip(mediaClip)} onClick={() => {
                        useSceneDetectionDialogStore.getState().open(mediaClip.id);
                        done();
                      }} />
                    </>
                  )}
                </>
              )}
              {target.kind === "graphic" && (target.clipType === "text" || target.clipType === "shape" || target.clipType === "svg") && !isCaption && (
                <ActionRow icon={<Layers size={16} />} label={t("Replace with Linked Composition")} disabled={editingDisabled} onClick={() => {
                  if (!useUIStore.getState().getSelectedClipIds().includes(target.clipId)) useUIStore.getState().select({ type: selectionType, id: target.clipId });
                  void replaceSelectionWithLinkedComposition();
                  done();
                }} />
              )}
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
