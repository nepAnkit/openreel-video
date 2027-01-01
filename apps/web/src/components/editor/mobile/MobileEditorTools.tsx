import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Button, Dialog, DialogContent, DialogDescription, DialogTitle, Input } from "@openreel/ui";
import { getMediaItemCapabilities } from "@openreel/core";
import { useProjectStore } from "../../../stores/project-store";
import { useUIStore } from "../../../stores/ui-store";
import { useTimelineStore } from "../../../stores/timeline-store";
import { useEditorWorkspaceStore, type AssetSection } from "../../../stores/editor-workspace-store";
import { useInspectorNavigationStore } from "../../../stores/inspector-navigation-store";
import { getEditableTimelineSelection } from "../../../utils/linked-timeline-selection";
import { getTimelineItemRanges } from "../../../utils/timeline-item-actions";
import { editTimelineSelection } from "../../../services/linked-timeline-edit";
import { toast } from "../../../stores/notification-store";
import { importFilesToTimeline } from "../../../services/import-to-timeline";
import { computePiPPresetTransform } from "../../../utils/pip-layout";
import { canResetClipTransform, resetClipTransform } from "../../../services/reset-clip-transform";
import { editClipSpeed } from "../../../services/clip-speed-edit";
import { MobileToolDock } from "./MobileToolDock";
import { MobileToolsSheet } from "./MobileToolsSheet";
import { MobileSheet, type MobileSheetId } from "./MobileSheets";
import {
  MOBILE_CLIP_TOOLS, MOBILE_DOCK_GROUPS, MOBILE_MAIN_TOOLS, type MobileToolId,
} from "./mobile-tools";
import "./mobile-tools.css";
import { useT } from "@openreel/i18n/react";
import { translateNow } from "@openreel/i18n/translate";

type CompactPanel = "timeline" | "media" | "inspector" | "chat";

/** Tools that open a native/hosted mobile sheet instead of a desktop panel. */
const sheetForTool: Partial<Record<MobileToolId, MobileSheetId>> = {
  volume: "volume", fade: "fade", speed: "speed", opacity: "opacity",
  adjust: "adjust", filters: "filters", effects: "effects", animate: "animate",
  crop: "crop", transform: "transform", ratio: "ratio", background: "background",
  "bg-color": "background", "bg-blur": "background", "bg-none": "background",
  "add-text": "text", text: "text", style: "style", stickers: "stickers",
  music: "music", sfx: "sfx", voiceover: "voiceover", tts: "tts",
  transitions: "transitions", cutout: "cutout", vertical: "vertical",
  noise: "noise", enhance: "enhance", silence: "silence", freeze: "freeze",
  templates: "templates", graphics: "stickers", overlay: "pip", "add-overlay": "pip",
};
/** Root categories that swap the dock to a group level. */
const groupTools: ReadonlySet<MobileToolId> = new Set(["audio", "effects", "background"]);
/** Remaining catalogue tools that still need the library/inspector panels. */
const assetSections: Partial<Record<MobileToolId, AssetSection>> = {
  media: "media", generate: "ai", recipes: "recipes", settings: "settings",
};

export function MobileEditorTools({ onPanel }: { onPanel: (panel: CompactPanel) => void }) {
  const t = useT();
  const project = useProjectStore(s => s.project);
  const selection = useUIStore(s => s.selectedItems);
  const exporting = useUIStore(s => s.exportState.isExporting);
  const applyingEffect = useUIStore(s => s.effectApplicationClipId !== null);
  const playbackLocked = useTimelineStore(s => !!s.playbackLockedReason);
  const linked = useEditorWorkspaceStore(s => s.linkedSelection);
  const [toolsOpen, setToolsOpen] = useState(false);
  const [group, setGroup] = useState<MobileToolId | null>(null);
  const [sheet, setSheet] = useState<MobileSheetId | null>(null);
  const [sheetClipId, setSheetClipId] = useState<string | null>(null);
  const [dismissedSelection, setDismissedSelection] = useState<typeof selection | null>(null);
  const [recent, setRecent] = useState<MobileToolId[]>([]);
  const [busy, setBusy] = useState(false);
  const busyRef = useRef(false);
  const replacementInput = useRef<HTMLInputElement>(null);
  const addInput = useRef<HTMLInputElement>(null);
  const overlayInput = useRef<HTMLInputElement>(null);
  const [replacement, setReplacement] = useState<{ projectId: string; mediaId: string; name: string; uses: number; accept: string } | null>(null);
  const fullProject = useMemo(() => {
    const current = useProjectStore.getState();
    return current.project === project ? current.getFullProject() : project;
  }, [project]);
  const ids = useMemo(() => selection.filter(item => ["clip", "text-clip", "shape-clip"].includes(item.type)).map(item => item.id), [selection]);
  const ranges = useMemo(() => getTimelineItemRanges(fullProject), [fullProject]);
  const selected = ranges.find(item => item.id === ids[0]);
  const track = project.timeline.tracks.find(item => item.id === selected?.trackId);
  const clip = track?.clips.find(item => item.id === selected?.id);
  const media = project.mediaLibrary.items.find(item => item.id === clip?.mediaId);
  const capabilities = getMediaItemCapabilities(media);
  const editable = useMemo(() => getEditableTimelineSelection(fullProject, ids, linked), [fullProject, ids, linked]);
  const editableRanges = useMemo(() => {
    const editableIds = new Set(editable.ids);
    return ranges.filter(item => editableIds.has(item.id));
  }, [ranges, editable.ids]);
  const canSplit = useTimelineStore(s => editableRanges.some(item => s.playheadPosition > item.startTime && s.playheadPosition < item.startTime + item.duration));
  const selectedTrackLocked = useMemo(() => {
    const selectedIds = new Set(ids), lockedTracks = new Set(project.timeline.tracks.filter(item => item.locked).map(item => item.id));
    return ranges.some(item => selectedIds.has(item.id) && lockedTracks.has(item.trackId));
  }, [ids, project.timeline.tracks, ranges]);
  const blocked = busy || exporting || applyingEffect || playbackLocked || editable.blocked || selectedTrackLocked;
  const oneMedia = ids.length === 1 && !!clip;
  const visual = ids.length === 1 && !!selected && (selected.kind !== "media" || media?.type === "video" || media?.type === "image");
  const hasAudio = oneMedia && (track?.type === "audio" || capabilities.audio);
  const resettable = ids.length === 1 && canResetClipTransform(useProjectStore.getState(), ids[0]);
  const unavailable = useMemo(() => {
    const result: MobileToolId[] = [];
    if (blocked || !ids.length) result.push("split", "trim", "delete", "duplicate");
    if (blocked || !resettable) result.push("reset-transform");
    if (!canSplit) result.push("split");
    if (blocked || !oneMedia || !["video", "audio"].includes(media?.type ?? "")) result.push("speed", "reverse", "freeze");
    if (blocked || !oneMedia || media?.type !== "video") result.push("cutout", "vertical", "extract");
    if (blocked || !hasAudio) result.push("volume", "fade", "noise", "silence", "enhance");
    if (blocked || !visual) result.push("animate", "opacity", "transform", "crop", "adjust", "filters", "effects");
    if (blocked || !oneMedia || !media || project.timeline.tracks.some(item => item.locked && item.clips.some(c => c.mediaId === media.id))) result.push("replace");
    return result;
  }, [blocked, ids.length, canSplit, oneMedia, media, hasAudio, visual, project.timeline.tracks, resettable]);
  let selectionTitle: string | undefined;
  if (ids.length > 1) selectionTitle = `${ids.length} clips selected`;
  else if (selected) {
    const siblings = ranges.filter(item => item.trackId === selected.trackId).sort((a, b) => a.startTime - b.startTime);
    const text = fullProject.textClips?.find(item => item.id === selected.id)?.text;
    selectionTitle = `Clip ${siblings.findIndex(item => item.id === selected.id) + 1} of ${siblings.length} · ${media?.name ?? text ?? track?.name ?? "Graphic"}`;
  }
  const clipLevel = !!selectionTitle && dismissedSelection !== selection;
  const level = clipLevel ? "clip" : group ? "group" : "root";
  const dockTools = clipLevel ? MOBILE_CLIP_TOOLS
    : group ? (MOBILE_DOCK_GROUPS[group] ?? MOBILE_MAIN_TOOLS) : MOBILE_MAIN_TOOLS;

  const guardReason = useCallback((id: MobileToolId): string => {
    if (exporting) return translateNow("Wait for the export to finish");
    if (selectedTrackLocked) return translateNow("This track is locked");
    if (id === "split" && ids.length && !canSplit)
      return translateNow("Move the playhead inside the clip to split it");
    if (!ids.length) return translateNow("Select a clip on the timeline first");
    if (["volume", "fade", "noise", "silence", "enhance"].includes(id))
      return translateNow("This clip has no audio to adjust");
    if (["cutout", "vertical", "extract"].includes(id))
      return translateNow("This works on video clips");
    if (id === "reset-transform") return translateNow("This clip is already in its default position");
    return translateNow("That tool is not available for this clip");
  }, [exporting, selectedTrackLocked, ids.length, canSplit]);

  const openCaptions = useCallback(() => {
    const workspace = useEditorWorkspaceStore.getState();
    workspace.setSection("text"); workspace.setTextSource("captions"); workspace.setMobileCaptionsOpen(true);
    onPanel("timeline");
  }, [onPanel]);

  /** Edit: select the main clip under the playhead, swapping the dock. */
  const selectClipAtPlayhead = useCallback(() => {
    const state = useProjectStore.getState();
    const time = useTimelineStore.getState().playheadPosition;
    const videoTracks = state.project.timeline.tracks.filter(item => item.type === "video" || item.type === "image");
    for (const item of videoTracks) {
      const found = item.clips.find(c => time >= c.startTime && time < c.startTime + c.duration)
        ?? item.clips[0];
      if (found) {
        setDismissedSelection(null);
        useUIStore.getState().select({ type: "clip", id: found.id, trackId: item.id });
        return;
      }
    }
    toast.info(translateNow("Add a clip first"));
  }, []);

  const onTool = useCallback((id: MobileToolId) => {
    if (id === "add") { addInput.current?.click(); return; }
    if (id === "add-overlay") { overlayInput.current?.click(); return; }
    if (id === "overlay") { setSheetClipId(ids[0] ?? null); setSheet("pip"); return; }
    if (id === "find") { setToolsOpen(true); return; }
    if (id === "edit") { selectClipAtPlayhead(); return; }
    // One-tap sheet categories set their group underneath, so closing the
    // sheet lands on the group's tools rather than the root dock.
    if (id === "captions" && !clipLevel) { setGroup("captions"); openCaptions(); return; }
    if ((id === "filters" || id === "adjust") && !clipLevel) setGroup("filters");
    if (groupTools.has(id) && !clipLevel && group !== id) { setGroup(id); return; }
    if (!ids.length && sheetForTool[id] && !["ratio","background","bg-color","bg-blur","bg-none","add-text","text","stickers","music","sfx","voiceover","tts","templates","graphics","overlay"].includes(id)) {
      selectClipAtPlayhead();
      const picked = useUIStore.getState().getSelectedClipIds()[0];
      if (!picked) return;
      const pickedClip = useProjectStore.getState().getClip(picked);
      const pickedMedia = pickedClip ? useProjectStore.getState().getMediaItem(pickedClip.mediaId) : undefined;
      const pickedTrack = pickedClip ? useProjectStore.getState().project.timeline.tracks.find(item => item.id === pickedClip.trackId) : undefined;
      if (pickedTrack?.locked) { toast.info(translateNow("This track is locked")); return; }
      const pickedCaps = getMediaItemCapabilities(pickedMedia);
      if (["volume", "fade", "noise", "silence", "enhance"].includes(id) && pickedTrack?.type !== "audio" && !pickedCaps.audio) {
        toast.info(translateNow("This clip has no audio to adjust"));
        return;
      }
      if (["cutout", "vertical", "extract"].includes(id) && pickedMedia?.type !== "video") {
        toast.info(translateNow("This works on video clips"));
        return;
      }
      setSheetClipId(picked);
      setSheet(sheetForTool[id]!);
      return;
    }
    if (unavailable.includes(id)) { toast.info(guardReason(id)); return; }
    setRecent(previous => [id, ...previous.filter(item => item !== id)].slice(0, 4));
    if (id === "timeline" || id === "chat" || id === "inspector") { onPanel(id); return; }
    if (id === "reset-transform") {
      const currentIds = useUIStore.getState().getSelectedClipIds();
      if (useProjectStore.getState().project.id === project.id && currentIds.length === 1 && currentIds[0] === ids[0]) void resetClipTransform(currentIds[0]);
      return;
    }
    if (id === "captions") { openCaptions(); return; }
    if (id === "trim") { toast.info(translateNow("Drag the white ends of the clip to make it shorter")); return; }
    if (id === "reverse" && ids[0]) {
      const current = useProjectStore.getState().getClip(ids[0]);
      void editClipSpeed(project.id, ids[0], { reversed: !current?.reversed }, true);
      return;
    }
    if (id === "extract" && ids[0]) {
      void useProjectStore.getState().separateAudio(ids[0]).then(result => {
        if (result.success) toast.success(translateNow("Audio extracted to its own track"));
        else toast.error(translateNow("Audio could not be extracted"), result.error?.message);
      });
      return;
    }
    const sheetId = sheetForTool[id];
    if (sheetId) { setSheetClipId(ids[0] ?? null); setSheet(sheetId); return; }
    const asset = assetSections[id];
    if (asset) {
      useEditorWorkspaceStore.getState().setSection(asset);
      onPanel("media");
      return;
    }
    if (id === "replace" && media) {
      setReplacement({ projectId: project.id, mediaId: media.id, name: media.name, uses: project.timeline.tracks.flatMap(item => item.clips).filter(c => c.mediaId === media.id).length, accept: `${media.type}/*` });
      return;
    }
    if (id === "split" || id === "delete" || id === "duplicate") void runEdit(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [clipLevel, group, unavailable, guardReason, ids, media, onPanel, openCaptions, project, selectClipAtPlayhead]);

  // Header search button opens the all-tools sheet; mobile + menu and gizmo can trigger text/overlay directly.
  useEffect(() => {
    const open = () => setToolsOpen(true);
    const addText = () => { setSheetClipId(null); setSheet("text"); };
    const editText = (event: Event) => {
      const detail = (event as CustomEvent<{ id?: string }>).detail;
      const targetId = detail?.id ?? useUIStore.getState().selectedItems.find(item => item.type === "text-clip")?.id ?? null;
      if (targetId) {
        setSheetClipId(targetId);
        setSheet("style");
      } else {
        setSheetClipId(null);
        setSheet("text");
      }
    };
    const addOverlay = () => { overlayInput.current?.click(); };
    const inspector = () => onPanel("inspector");
    window.addEventListener("videdits:find-tool", open);
    window.addEventListener("videdits:add-text", addText);
    window.addEventListener("videdits:edit-text", editText);
    window.addEventListener("videdits:add-overlay", addOverlay);
    window.addEventListener("videdits:open-inspector", inspector);
    return () => {
      window.removeEventListener("videdits:find-tool", open);
      window.removeEventListener("videdits:add-text", addText);
      window.removeEventListener("videdits:edit-text", editText);
      window.removeEventListener("videdits:add-overlay", addOverlay);
      window.removeEventListener("videdits:open-inspector", inspector);
    };
  }, [onPanel]);

  const runEdit = async (operation: "split" | "delete" | "duplicate") => {
    const ui = useUIStore.getState(), timeline = useTimelineStore.getState();
    const currentIds = ui.getSelectedClipIds();
    if (busyRef.current || ui.exportState.isExporting || ui.effectApplicationClipId !== null || timeline.playbackLockedReason) return;
    if (useProjectStore.getState().project.id !== project.id || currentIds.length !== ids.length || currentIds.some((id, index) => id !== ids[index])) return;
    busyRef.current = true; setBusy(true); timeline.pause();
    try {
      const edited = await editTimelineSelection(currentIds, operation, timeline.playheadPosition);
      if (edited && operation === "delete") { useUIStore.getState().clearSelection(); setSheet(null); }
    } catch (error) { toast.error(translateNow("Could not edit clips"), error instanceof Error ? error.message : translateNow("Try again.")); }
    finally { busyRef.current = false; setBusy(false); }
  };
  const replaceSource = async (file?: File) => {
    if (!file || !replacement || busyRef.current) return;
    const current = useProjectStore.getState();
    if (current.project.id !== replacement.projectId || current.project.timeline.tracks.some(item => item.locked && item.clips.some(c => c.mediaId === replacement.mediaId))) return;
    const ui = useUIStore.getState();
    if (ui.exportState.isExporting || ui.effectApplicationClipId !== null || useTimelineStore.getState().playbackLockedReason) return;
    busyRef.current = true; setBusy(true);
    useTimelineStore.getState().pause();
    try {
      const result = await current.replaceMediaAsset(replacement.mediaId, file);
      if (!result.success) throw new Error(result.error?.message ?? "Try another media file.");
      setReplacement(null);
    } catch (error) { toast.error(translateNow("Could not replace media"), error instanceof Error ? error.message : translateNow("Try again.")); }
    finally { busyRef.current = false; setBusy(false); }
  };
  /** Overlay: picked media lands on a new track above at the playhead, sized as a PiP corner overlay. */
  const importOverlay = async (files: File[]) => {
    for (const file of files) {
      if (file.size === 0) {
        toast.error(translateNow("Could not import {name}", { name: file.name }), translateNow("This file is empty."));
        continue;
      }
      try {
        const beforeMedia = new Set(useProjectStore.getState().project.mediaLibrary.items.map(item => item.id));
        const result = await useProjectStore.getState().importMedia(file);
        if (!result.success) {
          toast.error(translateNow("Could not import {name}", { name: file.name }), result.error?.message);
          continue;
        }
        const state = useProjectStore.getState();
        const item = state.project.mediaLibrary.items.find(entry => !beforeMedia.has(entry.id));
        if (!item) continue;
        const targetType = item.type === "audio" ? "audio" : "video";
        const beforeTracks = new Set(state.project.timeline.tracks.map(entry => entry.id));
        const trackResult = await state.addTrack(targetType, 0);
        const afterTracks = useProjectStore.getState().project.timeline.tracks;
        const newTrack = trackResult.success
          ? afterTracks.find(entry => !beforeTracks.has(entry.id))
          : afterTracks.find(entry => entry.type === targetType);
        const beforeClips = new Set(afterTracks.flatMap(entry => entry.clips.map(c => c.id)));
        const placed = await useProjectStore.getState().placeMediaClip(
          item.id,
          newTrack?.id,
          useTimelineStore.getState().playheadPosition,
        );
        if (!placed.success) {
          toast.error(translateNow("Overlay could not be placed"), placed.error?.message);
          continue;
        }
        const latest = useProjectStore.getState();
        const placedClip = latest.project.timeline.tracks
          .flatMap(entry => entry.clips)
          .find(c => !beforeClips.has(c.id));
        if (placedClip && targetType !== "audio") {
          const { width, height } = latest.project.settings;
          const pipTransform = computePiPPresetTransform("bottom-right", width, height, placedClip.transform);
          await latest.updateClipTransform(placedClip.id, pipTransform);
          setDismissedSelection(null);
          useUIStore.getState().select({ type: "clip", id: placedClip.id, trackId: placedClip.trackId });
          setSheetClipId(placedClip.id);
          setSheet("pip");
        }
        toast.success(translateNow("Overlay added at the playhead"));
      } catch (error) {
        toast.error(
          translateNow("Could not import {name}", { name: file.name }),
          error instanceof Error ? error.message : translateNow("Try another media file."),
        );
      }
    }
  };
  const onBack = () => {
    if (sheet) { setSheet(null); return; }
    if (clipLevel) { setDismissedSelection(selection); useUIStore.getState().clearSelection(); return; }
    setGroup(null);
  };
  // Keep the inspector navigation request harmless if an old flow fires it.
  void useInspectorNavigationStore;

  return <>
    <input ref={addInput} type="file" className="sr-only" tabIndex={-1} multiple accept="video/*,image/*,audio/*"
      aria-label={t("Add video, photo or audio")}
      onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) { onPanel("timeline"); void importFilesToTimeline(files); } }} />
    <input ref={overlayInput} type="file" className="sr-only" tabIndex={-1} multiple accept="video/*,image/*"
      aria-label={t("Add overlay video or photo")}
      onChange={event => { const files = Array.from(event.target.files ?? []); event.target.value = ""; if (files.length) void importOverlay(files); }} />
    <MobileToolDock tools={dockTools} level={level} selectionTitle={clipLevel ? selectionTitle : undefined}
      onTool={onTool} onBack={onBack} unavailable={clipLevel ? unavailable : []} />
    {sheet && <MobileSheet sheet={sheet} clipId={sheetClipId ?? ids[0] ?? null} onClose={() => setSheet(null)} onAddOverlay={() => overlayInput.current?.click()} onSelectClip={(id) => { setSheetClipId(id); setSheet("style"); }} />}
    <MobileToolsSheet open={toolsOpen} onOpenChange={setToolsOpen} onTool={onTool} unavailable={unavailable} recent={recent} />
    <Dialog open={replacement !== null} onOpenChange={open => { if (!open && !busyRef.current) setReplacement(null); }}>
      <DialogContent>
        <DialogTitle>{t("Replace source media")}</DialogTitle>
        <DialogDescription>{t("Every clip that uses")} {replacement?.name} {t("will use the new file (")}{replacement?.uses} {replacement?.uses === 1 ? t("clip") : t("clips")}).</DialogDescription>
        <Input ref={replacementInput} aria-label={t("Replacement media file")} type="file" accept={replacement?.accept} className="hidden" onChange={event => { const file = event.currentTarget.files?.[0]; event.currentTarget.value = ""; void replaceSource(file); }} />
        <Button disabled={busy} onClick={() => replacementInput.current?.click()}>{busy ? t("Replacing…") : t("Choose replacement")}</Button>
      </DialogContent>
    </Dialog>
  </>;
}
