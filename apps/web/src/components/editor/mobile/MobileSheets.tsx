import { lazy, Suspense, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { stickerLibrary, DEFAULT_TONE, DEFAULT_VIGNETTE, type TextStyle, type TransitionType } from "@openreel/core";
import { useProjectStore } from "../../../stores/project-store";
import { useTimelineStore } from "../../../stores/timeline-store";
import { useUIStore } from "../../../stores/ui-store";
import { toast } from "../../../stores/notification-store";
import { editClipSpeed } from "../../../services/clip-speed-edit";
import { insertTimelineOverlay } from "../../../stores/project/insert-timeline-overlay";
import {
  PIP_PRESET_SPECS,
  computePiPPresetTransform,
  matchPiPPresetId,
  type PiPPresetId,
  type PiPPresetSpec,
} from "../../../utils/pip-layout";
import { detectPictureInPictureMode } from "../../../hooks/usePictureInPicture";
import { BUILT_IN_STICKERS, registerBuiltInStickers } from "../inspector/builtin-stickers";
import { MobileEditorIcon } from "./MobileEditorIcon";
import { useT } from "@openreel/i18n/react";
import { translateNow } from "@openreel/i18n/translate";
import "./mobile-sheets.css";

/**
 * Slide-up mobile sheets. The preview and transport stay visible and live
 * above the sheet; changes apply as you drag/tap and the check button just
 * closes. Simple controls (sliders, tile catalogues) are native mobile UI
 * wired to the same store actions as the desktop panels; complex tools host
 * their existing focused section inside the sheet frame instead of opening
 * the whole desktop Inspector/Assets panel.
 */
export type MobileSheetId =
  | "volume" | "fade" | "speed" | "opacity" | "adjust" | "filters" | "effects"
  | "animate" | "crop" | "transform" | "ratio" | "background" | "text" | "style"
  | "stickers" | "music" | "sfx" | "voiceover" | "tts" | "transitions"
  | "cutout" | "vertical" | "noise" | "enhance" | "silence" | "freeze" | "templates"
  | "pip";

const TITLES: Record<MobileSheetId, string> = {
  volume: "Volume", fade: "Fade", speed: "Speed", opacity: "Opacity", adjust: "Adjust",
  filters: "Filters", effects: "Video effects", animate: "Animations", crop: "Crop",
  transform: "Transform", ratio: "Aspect ratio", background: "Background", text: "Text",
  style: "Text style", stickers: "Stickers", music: "Music", sfx: "Sound FX",
  voiceover: "Record voiceover", tts: "Text to speech", transitions: "Transitions",
  cutout: "Remove BG", vertical: "Auto reframe", noise: "Reduce noise",
  enhance: "Enhance voice", silence: "Remove pauses", freeze: "Freeze frame",
  templates: "Templates", pip: "Picture-in-Picture",
};
const COMPACT: ReadonlySet<MobileSheetId> = new Set(["volume", "fade", "speed", "opacity", "ratio"]);

const EmphasisAnimationSection = lazy(() => import("../inspector/EmphasisAnimationSection").then(m => ({ default: m.EmphasisAnimationSection })));
const BackgroundRemovalSection = lazy(() => import("../inspector/BackgroundRemovalSection").then(m => ({ default: m.BackgroundRemovalSection })));
const AutoReframeSection = lazy(() => import("../inspector/AutoReframeSection").then(m => ({ default: m.AutoReframeSection })));
const NoiseReductionSection = lazy(() => import("../inspector/NoiseReductionSection").then(m => ({ default: m.NoiseReductionSection })));
const EnhanceSpeechSection = lazy(() => import("../inspector/EnhanceSpeechSection").then(m => ({ default: m.EnhanceSpeechSection })));
const AutoCutSilenceSection = lazy(() => import("../inspector/AutoCutSilenceSection").then(m => ({ default: m.AutoCutSilenceSection })));
const SpeedRampSection = lazy(() => import("../inspector/SpeedRampSection").then(m => ({ default: m.SpeedRampSection })));
const MusicLibraryPanel = lazy(() => import("../inspector/MusicLibraryPanel").then(m => ({ default: m.MusicLibraryPanel })));
const VoiceOverPanel = lazy(() => import("../inspector/VoiceOverPanel").then(m => ({ default: m.VoiceOverPanel })));
const TextToSpeechPanel = lazy(() => import("../inspector/TextToSpeechPanel").then(m => ({ default: m.TextToSpeechPanel })));
const TemplatesTab = lazy(() => import("../panels/TemplatesTab").then(m => ({ default: m.TemplatesTab })));

function useClip(clipId: string | null) {
  return useProjectStore(s => clipId
    ? s.project.timeline.tracks.flatMap(track => track.clips).find(clip => clip.id === clipId)
    : undefined);
}

function SheetSlider({ label, value, min, max, step = 0.01, format, onChange, onCommit }: {
  label: string; value: number; min: number; max: number; step?: number;
  format?: (value: number) => string;
  onChange: (value: number) => void; onCommit?: () => void;
}) {
  const t = useT();
  const grouping = useRef(false);
  const begin = () => {
    if (grouping.current) return;
    grouping.current = true;
    useProjectStore.getState().beginHistoryGroup(label);
  };
  const end = () => {
    if (!grouping.current) return;
    grouping.current = false;
    useProjectStore.getState().endHistoryGroup();
    onCommit?.();
  };
  return <label className="mobile-sheet-slider">
    <span className="mobile-sheet-slider-head"><span>{t(label)}</span>
      <output>{format ? format(value) : value.toFixed(2)}</output></span>
    <input type="range" aria-label={t(label)} min={min} max={max} step={step} value={value}
      onPointerDown={begin} onPointerUp={end} onPointerCancel={end}
      onFocus={begin} onBlur={end}
      onChange={event => onChange(Number(event.currentTarget.value))} />
  </label>;
}

function Tiles({ children }: { children: ReactNode }) {
  return <div className="mobile-sheet-tiles">{children}</div>;
}
function Tile({ label, selected, onClick, children, swatch }: {
  label: string; selected?: boolean; onClick: () => void; children?: ReactNode; swatch?: string;
}) {
  const t = useT();
  return <button type="button" className={`mobile-sheet-tile ${selected ? "is-selected" : ""}`}
    aria-pressed={selected} onClick={onClick}>
    <span className="mobile-sheet-tile-art" style={swatch ? { background: swatch } : undefined}>{children}</span>
    <span className="mobile-sheet-tile-label">{t(label)}</span>
  </button>;
}

const action = (type: string, params: Record<string, unknown>) =>
  useProjectStore.getState().executeAction(
    { type, id: crypto.randomUUID(), timestamp: Date.now(), params } as never,
  );

function VolumeSheet({ clipId, fadeOnly }: { clipId: string; fadeOnly?: boolean }) {
  const t = useT();
  const clip = useClip(clipId);
  if (!clip) return <p className="mobile-sheet-empty">{t("Select a clip first")}</p>;
  const volume = clip.volume ?? 1;
  return <div className="mobile-sheet-stack">
    {!fadeOnly && <>
      <SheetSlider label="Volume" value={volume} min={0} max={2} step={0.01}
        format={v => `${Math.round(v * 100)}%`}
        onChange={v => void action("audio/setVolume", { clipId, volume: v })} />
      <div className="mobile-sheet-actions">
        <button type="button" onClick={() => void action("audio/setVolume", { clipId, volume: volume === 0 ? 1 : 0 })}>
          {volume === 0 ? t("Unmute clip") : t("Mute clip")}
        </button>
        <button type="button" onClick={() => void action("audio/setVolume", { clipId, volume: 1 })}>{t("Reset to 100%")}</button>
      </div>
    </>}
    <SheetSlider label="Fade in" value={clip.fade?.fadeIn ?? 0} min={0} max={3} step={0.05}
      format={v => `${v.toFixed(1)}s`}
      onChange={v => void action("audio/setFade", { clipId, fadeIn: v })} />
    <SheetSlider label="Fade out" value={clip.fade?.fadeOut ?? 0} min={0} max={3} step={0.05}
      format={v => `${v.toFixed(1)}s`}
      onChange={v => void action("audio/setFade", { clipId, fadeOut: v })} />
  </div>;
}

function SpeedSheet({ clipId }: { clipId: string }) {
  const t = useT();
  const clip = useClip(clipId);
  const projectId = useProjectStore(s => s.project.id);
  const [draft, setDraft] = useState<number | null>(null);
  if (!clip) return <p className="mobile-sheet-empty">{t("Select a clip first")}</p>;
  const speed = draft ?? clip.speed ?? 1;
  const apply = (value: number) => { setDraft(null); void editClipSpeed(projectId, clipId, { speed: value }, true); };
  return <div className="mobile-sheet-stack">
    <div className="mobile-sheet-chips" role="group" aria-label={t("Speed presets")}>
      {[0.25, 0.5, 1, 1.5, 2, 3, 4].map(preset =>
        <button key={preset} type="button" aria-pressed={Math.abs(speed - preset) < 0.01}
          className={Math.abs(speed - preset) < 0.01 ? "is-selected" : ""}
          onClick={() => apply(preset)}>{preset}×</button>)}
    </div>
    <SheetSlider label="Speed" value={speed} min={0.1} max={4} step={0.05}
      format={v => `${v.toFixed(2)}×`}
      onChange={setDraft} onCommit={() => { if (draft !== null) apply(draft); }} />
    <div className="mobile-sheet-actions">
      <button type="button" aria-pressed={!!clip.reversed}
        onClick={() => void editClipSpeed(projectId, clipId, { reversed: !clip.reversed }, true)}>
        {clip.reversed ? t("Play forwards") : t("Reverse clip")}
      </button>
    </div>
  </div>;
}

function OpacitySheet({ clipId }: { clipId: string }) {
  const t = useT();
  const clip = useClip(clipId);
  if (!clip) return <p className="mobile-sheet-empty">{t("Select a clip first")}</p>;
  return <div className="mobile-sheet-stack">
    <SheetSlider label="Opacity" value={clip.transform.opacity} min={0} max={1} step={0.01}
      format={v => `${Math.round(v * 100)}%`}
      onChange={v => void useProjectStore.getState().updateClipTransform(clipId, { opacity: v })} />
  </div>;
}

type Grade = {
  tone: typeof DEFAULT_TONE; temperature: number; tint: number;
  vignette: typeof DEFAULT_VIGNETTE;
};
function readGrade(clipId: string): Grade {
  const grade = useProjectStore.getState().getColorGrading(clipId);
  return {
    tone: { ...DEFAULT_TONE, ...grade.tone },
    temperature: grade.temperature ?? 0,
    tint: grade.tint ?? 0,
    vignette: { ...DEFAULT_VIGNETTE, ...grade.vignette },
  };
}

function AdjustSheet({ clipId }: { clipId: string }) {
  const t = useT();
  const clip = useClip(clipId);
  const [, force] = useState(0);
  if (!clip) return <p className="mobile-sheet-empty">{t("Select a clip first")}</p>;
  const grade = readGrade(clipId);
  const set = (patch: Partial<Grade>) => {
    void useProjectStore.getState().updateColorGrading(clipId, patch as never).then(() => force(n => n + 1));
  };
  const tone = (key: keyof typeof DEFAULT_TONE) => (value: number) =>
    set({ tone: { ...grade.tone, [key]: value } });
  const signed = (v: number) => `${v > 0 ? "+" : ""}${Math.round(v * 100)}`;
  return <div className="mobile-sheet-stack">
    <SheetSlider label="Exposure" value={grade.tone.exposure} min={-1} max={1} format={signed} onChange={tone("exposure")} />
    <SheetSlider label="Contrast" value={grade.tone.contrast} min={-1} max={1} format={signed} onChange={tone("contrast")} />
    <SheetSlider label="Highlights" value={grade.tone.highlights} min={-1} max={1} format={signed} onChange={tone("highlights")} />
    <SheetSlider label="Shadows" value={grade.tone.shadows} min={-1} max={1} format={signed} onChange={tone("shadows")} />
    <SheetSlider label="Temperature" value={grade.temperature} min={-100} max={100} step={1}
      format={v => `${v > 0 ? "+" : ""}${Math.round(v)}`} onChange={v => set({ temperature: v })} />
    <SheetSlider label="Tint" value={grade.tint} min={-100} max={100} step={1}
      format={v => `${v > 0 ? "+" : ""}${Math.round(v)}`} onChange={v => set({ tint: v })} />
    <SheetSlider label="Vignette" value={grade.vignette.amount} min={-1} max={1} format={signed}
      onChange={v => set({ vignette: { ...grade.vignette, amount: v } })} />
    <div className="mobile-sheet-actions">
      <button type="button" onClick={() => void useProjectStore.getState().resetColorGrading(clipId).then(() => force(n => n + 1))}>
        {t("Reset adjust")}
      </button>
    </div>
  </div>;
}

interface FilterPreset { id: string; label: string; swatch: string; grade: Partial<Grade> }
const FILTERS: readonly FilterPreset[] = [
  { id: "none", label: "None", swatch: "linear-gradient(135deg,#3a3d44,#17181c)", grade: {} },
  { id: "vivid", label: "Vivid", swatch: "linear-gradient(135deg,#f59e0b,#ef4444 55%,#8b5cf6)", grade: { tone: { ...DEFAULT_TONE, contrast: 0.18, exposure: 0.04 } } },
  { id: "warm", label: "Warm", swatch: "linear-gradient(135deg,#fbbf24,#f97316)", grade: { temperature: 38, tone: { ...DEFAULT_TONE, exposure: 0.03 } } },
  { id: "cool", label: "Cool", swatch: "linear-gradient(135deg,#38bdf8,#2563eb)", grade: { temperature: -38, tint: 6 } },
  { id: "soft", label: "Soft", swatch: "linear-gradient(135deg,#fbcfe8,#c4b5fd)", grade: { tone: { ...DEFAULT_TONE, contrast: -0.16, highlights: -0.12, shadows: 0.14 } } },
  { id: "bold", label: "Bold", swatch: "linear-gradient(135deg,#111827,#dc2626)", grade: { tone: { ...DEFAULT_TONE, contrast: 0.32, blacks: -0.18, whites: 0.1 } } },
  { id: "fade", label: "Faded", swatch: "linear-gradient(135deg,#d6d3cd,#8a8378)", grade: { tone: { ...DEFAULT_TONE, contrast: -0.24, blacks: 0.2, exposure: 0.05 } } },
  { id: "night", label: "Night", swatch: "linear-gradient(135deg,#0f172a,#155e75)", grade: { temperature: -22, tone: { ...DEFAULT_TONE, exposure: -0.12, shadows: -0.1 } } },
  { id: "sunset", label: "Sunset", swatch: "linear-gradient(135deg,#fde68a,#fb7185 60%,#7c3aed)", grade: { temperature: 46, tint: 14, tone: { ...DEFAULT_TONE, contrast: 0.08 } } },
  { id: "mono-ish", label: "Muted", swatch: "linear-gradient(135deg,#9ca3af,#4b5563)", grade: { tone: { ...DEFAULT_TONE, contrast: 0.1 }, temperature: -8, tint: -10 } },
  { id: "fresh", label: "Fresh", swatch: "linear-gradient(135deg,#6ee7b7,#0ea5e9)", grade: { temperature: -12, tint: -16, tone: { ...DEFAULT_TONE, exposure: 0.05, contrast: 0.06 } } },
  { id: "vignette", label: "Focus", swatch: "radial-gradient(circle at 50% 45%,#e5e7eb,#111827 78%)", grade: { vignette: { ...DEFAULT_VIGNETTE, amount: 0.55 } } },
];

function scaleGrade(grade: Partial<Grade>, intensity: number): Partial<Grade> {
  const out: Partial<Grade> = {};
  if (grade.tone) {
    const tone = { ...DEFAULT_TONE };
    for (const key of Object.keys(DEFAULT_TONE) as (keyof typeof DEFAULT_TONE)[])
      tone[key] = DEFAULT_TONE[key] + (grade.tone[key] - DEFAULT_TONE[key]) * intensity;
    out.tone = tone;
  }
  if (grade.temperature !== undefined) out.temperature = grade.temperature * intensity;
  if (grade.tint !== undefined) out.tint = grade.tint * intensity;
  if (grade.vignette) out.vignette = { ...grade.vignette, amount: grade.vignette.amount * intensity };
  return out;
}

function FiltersSheet({ clipId }: { clipId: string }) {
  const t = useT();
  const clip = useClip(clipId);
  const [chosen, setChosen] = useState<string>("none");
  const [intensity, setIntensity] = useState(1);
  if (!clip) return <p className="mobile-sheet-empty">{t("Select a clip first")}</p>;
  const apply = (preset: FilterPreset, value: number) => {
    setChosen(preset.id);
    if (preset.id === "none") { void useProjectStore.getState().resetColorGrading(clipId); return; }
    void useProjectStore.getState().updateColorGrading(clipId, scaleGrade(preset.grade, value) as never);
  };
  const applyToAll = () => {
    const preset = FILTERS.find(item => item.id === chosen);
    if (!preset || preset.id === "none") { toast.info(translateNow("Pick a filter first")); return; }
    const state = useProjectStore.getState();
    const ids = state.project.timeline.tracks
      .filter(track => track.type === "video" || track.type === "image")
      .flatMap(track => track.clips.map(item => item.id));
    const scaled = scaleGrade(preset.grade, intensity);
    void state.setClipsColorGrading(ids, current => ({ ...current, ...scaled } as never), "Apply filter to all")
      .then(changed => toast.success(translateNow("Filter applied to {count} clips", { count: changed.length })));
  };
  return <div className="mobile-sheet-stack">
    <Tiles>{FILTERS.map(preset =>
      <Tile key={preset.id} label={preset.label} swatch={preset.swatch}
        selected={chosen === preset.id} onClick={() => apply(preset, intensity)} />)}
    </Tiles>
    <SheetSlider label="Intensity" value={intensity} min={0} max={1} step={0.01}
      format={v => `${Math.round(v * 100)}%`}
      onChange={value => {
        setIntensity(value);
        const preset = FILTERS.find(item => item.id === chosen);
        if (preset && preset.id !== "none")
          void useProjectStore.getState().updateColorGrading(clipId, scaleGrade(preset.grade, value) as never);
      }} />
    <div className="mobile-sheet-actions">
      <button type="button" onClick={applyToAll}>{t("Apply to all clips")}</button>
    </div>
  </div>;
}

const EFFECT_TYPES: readonly { type: string; label: string; swatch: string }[] = [
  { type: "blur", label: "Blur", swatch: "linear-gradient(135deg,#93c5fd,#dbeafe)" },
  { type: "sharpen", label: "Sharpen", swatch: "linear-gradient(135deg,#f8fafc,#64748b)" },
  { type: "grain", label: "Grain", swatch: "repeating-linear-gradient(45deg,#374151 0 3px,#9ca3af 3px 6px)" },
  { type: "glow", label: "Glow", swatch: "radial-gradient(circle,#fef9c3,#f59e0b)" },
  { type: "vignette", label: "Vignette", swatch: "radial-gradient(circle at 50% 45%,#e5e7eb,#111827 78%)" },
  { type: "sepia", label: "Sepia", swatch: "linear-gradient(135deg,#d6a35c,#7c4a21)" },
  { type: "grayscale", label: "B&W", swatch: "linear-gradient(135deg,#f9fafb,#111827)" },
  { type: "invert", label: "Invert", swatch: "linear-gradient(90deg,#111827 50%,#f9fafb 50%)" },
  { type: "hue", label: "Hue shift", swatch: "conic-gradient(#ef4444,#f59e0b,#22c55e,#3b82f6,#a855f7,#ef4444)" },
  { type: "chromatic-aberration", label: "RGB split", swatch: "linear-gradient(90deg,#ef4444,#22c55e,#3b82f6)" },
  { type: "radial-blur", label: "Zoom blur", swatch: "repeating-radial-gradient(circle,#e0f2fe 0 4px,#0369a1 4px 8px)" },
  { type: "motion-blur", label: "Motion blur", swatch: "repeating-linear-gradient(90deg,#1f2937 0 6px,#d1d5db 6px 12px)" },
];

function EffectsSheet({ clipId }: { clipId: string }) {
  const t = useT();
  const clip = useClip(clipId);
  const [busy, setBusy] = useState(false);
  if (!clip) return <p className="mobile-sheet-empty">{t("Select a clip first")}</p>;
  const applied = clip.effects ?? [];
  const toggle = async (type: string) => {
    if (busy) return;
    setBusy(true);
    try {
      const state = useProjectStore.getState();
      const existing = (state.getClip(clipId)?.effects ?? []).find(effect => effect.type === type);
      if (existing) await state.removeVideoEffect(clipId, existing.id);
      else await state.addVideoEffect(clipId, type as never);
    } finally { setBusy(false); }
  };
  return <div className="mobile-sheet-stack">
    <Tiles>{EFFECT_TYPES.map(effect =>
      <Tile key={effect.type} label={effect.label} swatch={effect.swatch}
        selected={applied.some(item => item.type === effect.type && item.enabled)}
        onClick={() => void toggle(effect.type)} />)}
    </Tiles>
    <p className="mobile-sheet-note">{applied.length
      ? t("Tap an applied effect to remove it. Fine-tune parameters in Advanced controls.")
      : t("Tap an effect to apply it to this clip.")}</p>
  </div>;
}

function CropSheet({ clipId }: { clipId: string }) {
  const t = useT();
  const clip = useClip(clipId);
  if (!clip) return <p className="mobile-sheet-empty">{t("Select a clip first")}</p>;
  const crop = clip.transform.crop ?? { x: 0, y: 0, width: 1, height: 1 };
  const set = (next: typeof crop) =>
    void useProjectStore.getState().updateClipTransform(clipId, { crop: next });
  const pct = (v: number) => `${Math.round(v * 100)}%`;
  return <div className="mobile-sheet-stack">
    <SheetSlider label="Crop left" value={crop.x} min={0} max={0.45} format={pct}
      onChange={v => set({ ...crop, x: v, width: Math.max(0.1, 1 - v - (1 - crop.x - crop.width)) })} />
    <SheetSlider label="Crop right" value={1 - crop.x - crop.width} min={0} max={0.45} format={pct}
      onChange={v => set({ ...crop, width: Math.max(0.1, 1 - crop.x - v) })} />
    <SheetSlider label="Crop top" value={crop.y} min={0} max={0.45} format={pct}
      onChange={v => set({ ...crop, y: v, height: Math.max(0.1, 1 - v - (1 - crop.y - crop.height)) })} />
    <SheetSlider label="Crop bottom" value={1 - crop.y - crop.height} min={0} max={0.45} format={pct}
      onChange={v => set({ ...crop, height: Math.max(0.1, 1 - crop.y - v) })} />
    <div className="mobile-sheet-actions">
      <button type="button" onClick={() => set({ x: 0, y: 0, width: 1, height: 1 })}>{t("Reset crop")}</button>
    </div>
  </div>;
}

function TransformSheet({ clipId }: { clipId: string }) {
  const t = useT();
  const clip = useClip(clipId);
  const settings = useProjectStore(s => s.project.settings);
  if (!clip) return <p className="mobile-sheet-empty">{t("Select a clip first")}</p>;
  const transform = clip.transform;
  const maxX = Math.max(100, Math.round((settings.width || 1920) / 2));
  const maxY = Math.max(100, Math.round((settings.height || 1080) / 2));
  const set = (patch: Partial<typeof transform>) =>
    void useProjectStore.getState().updateClipTransform(clipId, patch);
  const scale = Math.abs(transform.scale.x);
  return <div className="mobile-sheet-stack">
    <SheetSlider label="Scale" value={scale} min={0.1} max={3} step={0.01}
      format={v => `${Math.round(v * 100)}%`}
      onChange={v => set({ scale: { x: Math.sign(transform.scale.x || 1) * v, y: Math.sign(transform.scale.y || 1) * v } })} />
    <SheetSlider label="Rotation" value={transform.rotation} min={-180} max={180} step={1}
      format={v => `${Math.round(v)}°`} onChange={v => set({ rotation: v })} />
    <SheetSlider label="Move left / right" value={transform.position.x} min={-maxX} max={maxX} step={1}
      format={v => `${Math.round(v)}px`} onChange={v => set({ position: { ...transform.position, x: v } })} />
    <SheetSlider label="Move up / down" value={transform.position.y} min={-maxY} max={maxY} step={1}
      format={v => `${Math.round(v)}px`} onChange={v => set({ position: { ...transform.position, y: v } })} />
    <div className="mobile-sheet-actions">
      <button type="button" onClick={() => set({ scale: { ...transform.scale, x: -transform.scale.x } })}>{t("Mirror")}</button>
      <button type="button" onClick={() => set({ position: { x: 0, y: 0 }, scale: { x: 1, y: 1 }, rotation: 0 })}>{t("Reset")}</button>
    </div>
  </div>;
}

const RATIOS: readonly { label: string; width: number; height: number }[] = [
  { label: "9:16", width: 1080, height: 1920 },
  { label: "16:9", width: 1920, height: 1080 },
  { label: "1:1", width: 1080, height: 1080 },
  { label: "4:5", width: 1080, height: 1350 },
  { label: "3:4", width: 1080, height: 1440 },
  { label: "4:3", width: 1440, height: 1080 },
  { label: "21:9", width: 2520, height: 1080 },
];

function RatioSheet() {
  const settings = useProjectStore(s => s.project.settings);
  return <div className="mobile-sheet-stack">
    <Tiles>{RATIOS.map(ratio =>
      <Tile key={ratio.label} label={ratio.label}
        selected={settings.width === ratio.width && settings.height === ratio.height}
        onClick={() => void useProjectStore.getState().updateSettings(
          { width: ratio.width, height: ratio.height }, { scaleGraphics: true })}>
        <span className="mobile-sheet-ratio-box" style={{
          width: `${Math.round(34 * Math.min(1, ratio.width / ratio.height))}px`,
          height: `${Math.round(34 * Math.min(1, ratio.height / ratio.width))}px`,
        }} />
      </Tile>)}
    </Tiles>
  </div>;
}

const BG_COLOURS: readonly { color: string; label: string }[] = [
  { color: "#000000", label: "Black" },
  { color: "#ffffff", label: "White" },
  { color: "#111827", label: "Slate" },
  { color: "#1e3a8a", label: "Navy" },
  { color: "#7c2d12", label: "Rust" },
  { color: "#14532d", label: "Forest" },
  { color: "#581c87", label: "Plum" },
  { color: "#831843", label: "Berry" },
  { color: "#f5d547", label: "Gold" },
  { color: "#2f7de1", label: "Blue" },
];

function BackgroundSheet() {
  const t = useT();
  const apply = (mode: "color" | "blur" | undefined, color?: string) =>
    void useProjectStore.getState().setCanvasBackground(mode, color)
      .then(result => { if (!result.success) toast.error(translateNow("Background could not be changed")); });
  return <div className="mobile-sheet-stack">
    <Tiles>
      <Tile label="Blur" swatch="linear-gradient(135deg,#93c5fd,#1e3a8a)" onClick={() => apply("blur", undefined)} />
      <Tile label="None" swatch="linear-gradient(135deg,#26282d,#101114)" onClick={() => apply(undefined, undefined)}>
        <MobileEditorIcon name="close" size={20} />
      </Tile>
      {BG_COLOURS.map(item =>
        <Tile key={item.color} label={item.label} swatch={item.color} onClick={() => apply("color", item.color)} />)}
    </Tiles>
    <p className="mobile-sheet-note">{t("Fills the empty canvas around your clip, for example when a vertical clip sits in a wide frame.")}</p>
  </div>;
}

const TEXT_STYLES: readonly { label: string; sample: string; style: Partial<TextStyle>; swatch: string }[] = [
  { label: "Clean", sample: "Aa", swatch: "#26282d", style: { fontSize: 64, fontWeight: 700, color: "#ffffff" } },
  { label: "Bold plate", sample: "Aa", swatch: "#f5d547", style: { fontSize: 64, fontWeight: 800, color: "#111111", backgroundColor: "#f5d547" } },
  { label: "Dark plate", sample: "Aa", swatch: "#111318", style: { fontSize: 64, fontWeight: 700, color: "#ffffff", backgroundColor: "#111318" } },
  { label: "Blue", sample: "Aa", swatch: "#17365e", style: { fontSize: 64, fontWeight: 800, color: "#7db8ff" } },
  { label: "Red", sample: "Aa", swatch: "#3b0d12", style: { fontSize: 64, fontWeight: 800, color: "#ff6b6b" } },
  { label: "Green", sample: "Aa", swatch: "#0d2b1d", style: { fontSize: 64, fontWeight: 800, color: "#4ade80" } },
  { label: "Outline", sample: "Aa", swatch: "#26282d", style: { fontSize: 64, fontWeight: 800, color: "#ffffff", strokeWidth: 3 } },
  { label: "Small", sample: "Aa", swatch: "#26282d", style: { fontSize: 40, fontWeight: 600, color: "#ffffff" } },
];

function TextSheet({ clipId, editing }: { clipId: string | null; editing: boolean }) {
  const t = useT();
  const selectedText = useProjectStore(s => editing && clipId
    ? s.project.textClips?.find(clip => clip.id === clipId) : undefined);
  const [draft, setDraft] = useState("");
  const [styleIndex, setStyleIndex] = useState(0);
  useEffect(() => { if (selectedText) setDraft(selectedText.text); }, [selectedText?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const submit = async () => {
    const text = draft.trim();
    if (!text) { toast.info(translateNow("Type your text first")); return; }
    const state = useProjectStore.getState();
    if (editing && selectedText) {
      state.updateTextContent(selectedText.id, text);
      state.updateTextStyle(selectedText.id, TEXT_STYLES[styleIndex].style);
      toast.success(translateNow("Text updated"));
      return;
    }
    const time = useTimelineStore.getState().playheadPosition;
    const created = await insertTimelineOverlay(time, 5, trackId =>
      useProjectStore.getState().createTextClip(trackId, time, text, 5, TEXT_STYLES[styleIndex].style));
    if (created) {
      useUIStore.getState().select({ type: "text-clip", id: created.id, trackId: created.trackId });
      toast.success(translateNow("Text added"));
    } else toast.error(translateNow("Text could not be added"));
  };
  return <div className="mobile-sheet-stack">
    <input className="mobile-sheet-text-input" aria-label={t("Text")} placeholder={t("Type your text")}
      value={draft} onChange={event => setDraft(event.currentTarget.value)} />
    <Tiles>{TEXT_STYLES.map((preset, index) =>
      <Tile key={preset.label} label={preset.label} swatch={preset.swatch}
        selected={styleIndex === index} onClick={() => setStyleIndex(index)}>
        <span className="mobile-sheet-text-sample" style={{
          color: preset.style.color, background: preset.style.backgroundColor ?? "transparent",
          fontWeight: preset.style.fontWeight,
        }}>{preset.sample}</span>
      </Tile>)}
    </Tiles>
    <div className="mobile-sheet-sticky-cta">
      <button type="button" className="mobile-sheet-primary" onClick={() => void submit()}>
        {editing && selectedText ? t("Update text") : t("Add text at playhead")}
      </button>
    </div>
  </div>;
}

function StickersSheet() {
  const t = useT();
  const [category, setCategory] = useState<string>("all");
  const stickers = useMemo(() => {
    registerBuiltInStickers();
    return BUILT_IN_STICKERS.filter(sticker => category === "all" || sticker.category === category);
  }, [category]);
  const add = async (id: string) => {
    const item = stickerLibrary.getSticker(id);
    if (!item) return;
    const time = useTimelineStore.getState().playheadPosition;
    const created = await insertTimelineOverlay(time, 5, trackId =>
      useProjectStore.getState().createStickerClip(
        stickerLibrary.createStickerClip(item, trackId, time, 5)));
    if (created) {
      useUIStore.getState().select({ type: "shape-clip", id: created.id, trackId: created.trackId });
      toast.success(translateNow("Sticker added"));
    }
  };
  return <div className="mobile-sheet-stack">
    <div className="mobile-sheet-chips" role="group" aria-label={t("Sticker categories")}>
      {["all", "arrows", "badges", "banners", "callouts"].map(value =>
        <button key={value} type="button" aria-pressed={category === value}
          className={category === value ? "is-selected" : ""}
          onClick={() => setCategory(value)}>{t(value === "all" ? "All" : value[0].toUpperCase() + value.slice(1))}</button>)}
    </div>
    <Tiles>{stickers.map(sticker =>
      <Tile key={sticker.id} label={sticker.name} onClick={() => void add(sticker.id)}>
        <svg viewBox="0 0 128 128" className="mobile-sheet-sticker"
          dangerouslySetInnerHTML={{ __html: sticker.body }} aria-hidden />
      </Tile>)}
    </Tiles>
  </div>;
}

const TRANSITIONS: readonly { type: TransitionType | "none"; label: string; swatch: string }[] = [
  { type: "none", label: "None", swatch: "linear-gradient(135deg,#3a3d44,#17181c)" },
  { type: "crossfade", label: "Dissolve", swatch: "linear-gradient(90deg,#f59e0b,#8b5cf6)" },
  { type: "dipToBlack", label: "Dip to black", swatch: "linear-gradient(90deg,#e5e7eb,#000 55%,#e5e7eb)" },
  { type: "dipToWhite", label: "Dip to white", swatch: "linear-gradient(90deg,#111827,#fff 55%,#111827)" },
  { type: "wipe", label: "Wipe", swatch: "linear-gradient(90deg,#2563eb 50%,#f59e0b 50%)" },
  { type: "slide", label: "Slide", swatch: "linear-gradient(90deg,#22c55e 30%,#0ea5e9 70%)" },
  { type: "zoom", label: "Zoom", swatch: "repeating-radial-gradient(circle,#fda4af 0 5px,#881337 5px 10px)" },
  { type: "push", label: "Push", swatch: "linear-gradient(90deg,#a855f7,#ec4899)" },
];

function TransitionsSheet({ clipId }: { clipId: string }) {
  const t = useT();
  const clip = useClip(clipId);
  const project = useProjectStore(s => s.project);
  const [duration, setDuration] = useState(0.5);
  if (!clip) return <p className="mobile-sheet-empty">{t("Select a clip first")}</p>;
  const track = project.timeline.tracks.find(item => item.id === clip.trackId);
  const siblings = [...(track?.clips ?? [])].sort((a, b) => a.startTime - b.startTime);
  const index = siblings.findIndex(item => item.id === clip.id);
  const next = siblings[index + 1];
  const previous = siblings[index - 1];
  const pair: [string, string] | null = next ? [clip.id, next.id] : previous ? [previous.id, clip.id] : null;
  if (!pair) return <p className="mobile-sheet-empty">{t("Add another clip next to this one to use a transition")}</p>;
  const existing = useProjectStore.getState().getClipTransitionBetweenClips(pair[0], pair[1]);
  const apply = async (type: TransitionType | "none") => {
    const state = useProjectStore.getState();
    const current = state.getClipTransitionBetweenClips(pair[0], pair[1]);
    if (type === "none") { if (current) await state.removeClipTransition(current.id); return; }
    if (current) await state.updateClipTransition(current.id, { type, duration });
    else await state.addClipTransition({
      id: crypto.randomUUID(), clipAId: pair[0], clipBId: pair[1], type, duration, params: {},
    });
  };
  return <div className="mobile-sheet-stack">
    <Tiles>{TRANSITIONS.map(item =>
      <Tile key={item.type} label={item.label} swatch={item.swatch}
        selected={item.type === "none" ? !existing : existing?.type === item.type}
        onClick={() => void apply(item.type)} />)}
    </Tiles>
    <SheetSlider label="Transition duration" value={existing?.duration ?? duration}
      min={0.1} max={2} step={0.05} format={v => `${v.toFixed(2)}s`}
      onChange={value => {
        setDuration(value);
        const current = useProjectStore.getState().getClipTransitionBetweenClips(pair[0], pair[1]);
        if (current) void useProjectStore.getState().updateClipTransition(current.id, { duration: value });
      }} />
  </div>;
}

function PiPPresetMini({ spec }: { spec: PiPPresetSpec }) {
  const w = Math.max(12, Math.round(spec.scaleX * 36));
  const h = Math.max(12, Math.round(spec.scaleY * 26));
  const left = 18 + spec.offsetX * 36 - w / 2;
  const top = 13 + spec.offsetY * 26 - h / 2;
  return (
    <span className="mobile-pip-diagram" aria-hidden>
      <span
        className="mobile-pip-diagram-box"
        style={{ width: `${w}px`, height: `${h}px`, left: `${left}px`, top: `${top}px` }}
      />
    </span>
  );
}

function PiPSheet({ clipId, onAddOverlay }: { clipId: string | null; onAddOverlay?: () => void }) {
  const t = useT();
  const clip = useClip(clipId);
  const project = useProjectStore(s => s.project);
  const [pipMode] = useState(() => detectPictureInPictureMode());
  const width = project.settings.width || 1920;
  const height = project.settings.height || 1080;
  const libraryVisuals = useMemo(
    () => project.mediaLibrary.items.filter(item => item.type === "video" || item.type === "image"),
    [project.mediaLibrary.items],
  );
  const activePreset = clip ? matchPiPPresetId(clip.transform, width, height) : null;

  const applyPreset = (id: PiPPresetId) => {
    if (!clip) return;
    const computed = computePiPPresetTransform(id, width, height, clip.transform);
    void useProjectStore.getState().updateClipTransform(clip.id, {
      ...clip.transform,
      position: computed.position,
      scale: computed.scale,
      anchor: computed.anchor,
      ...(computed.borderRadius !== undefined ? { borderRadius: computed.borderRadius } : {}),
    });
  };

  const addFromLibrary = async (mediaId: string) => {
    const state = useProjectStore.getState();
    const beforeTracks = new Set(state.project.timeline.tracks.map(track => track.id));
    const trackResult = await state.addTrack("video", 0);
    const afterTracks = useProjectStore.getState().project.timeline.tracks;
    const newTrack = trackResult.success
      ? afterTracks.find(track => !beforeTracks.has(track.id))
      : afterTracks.find(track => track.type === "video");
    const beforeClips = new Set(afterTracks.flatMap(track => track.clips.map(item => item.id)));
    const placed = await useProjectStore.getState().placeMediaClip(
      mediaId,
      newTrack?.id,
      useTimelineStore.getState().playheadPosition,
    );
    if (!placed.success) {
      toast.error(translateNow("Overlay could not be placed"), placed.error?.message);
      return;
    }
    const latest = useProjectStore.getState();
    const placedClip = latest.project.timeline.tracks
      .flatMap(track => track.clips)
      .find(item => !beforeClips.has(item.id));
    if (placedClip) {
      const pipTransform = computePiPPresetTransform("bottom-right", width, height, placedClip.transform);
      await latest.updateClipTransform(placedClip.id, pipTransform);
      useUIStore.getState().select({ type: "clip", id: placedClip.id, trackId: placedClip.trackId });
    }
    toast.success(translateNow("Overlay added at the playhead"));
  };

  return <div className="mobile-sheet-stack">
    <div className="mobile-pip-primary-actions">
      {onAddOverlay && (
        <button type="button" className="mobile-sheet-primary" onClick={onAddOverlay}>
          <MobileEditorIcon name="plus" size={18} />
          <span>{t("Add overlay video / photo")}</span>
        </button>
      )}
      {pipMode !== "none" ? (
        <button
          type="button"
          className="mobile-pip-float-btn"
          onClick={() => window.dispatchEvent(new Event("videdits:toggle-pip"))}
        >
          <MobileEditorIcon name="pip" size={18} />
          <span>{t("Pop out preview")}</span>
        </button>
      ) : (
        <p className="mobile-sheet-note">{t("Floating preview PiP is not supported in this browser; overlay PiP editing works normally.")}</p>
      )}
    </div>

    {!clip && libraryVisuals.length > 0 && (
      <div className="mobile-pip-section">
        <span className="mobile-pip-section-title">{t("Add from project media")}</span>
        <div className="mobile-sheet-chips">
          {libraryVisuals.slice(0, 12).map(item => (
            <button key={item.id} type="button" onClick={() => void addFromLibrary(item.id)}>
              {item.name}
            </button>
          ))}
        </div>
      </div>
    )}

    {clip ? <>
      <div className="mobile-pip-section">
        <span className="mobile-pip-section-title">{t("Position presets")}</span>
        <Tiles>{PIP_PRESET_SPECS.map(spec => (
          <Tile key={spec.id} label={spec.name} selected={activePreset === spec.id} onClick={() => applyPreset(spec.id)}>
            <PiPPresetMini spec={spec} />
          </Tile>
        ))}</Tiles>
      </div>
      <SheetSlider
        label="Size"
        value={Math.abs(clip.transform.scale.x)}
        min={0.1}
        max={1.5}
        step={0.01}
        format={v => `${Math.round(v * 100)}%`}
        onChange={v => void useProjectStore.getState().updateClipTransform(clip.id, {
          scale: { x: Math.sign(clip.transform.scale.x || 1) * v, y: Math.sign(clip.transform.scale.y || 1) * v },
        })}
      />
      <SheetSlider
        label="Opacity"
        value={clip.transform.opacity}
        min={0}
        max={1}
        step={0.01}
        format={v => `${Math.round(v * 100)}%`}
        onChange={v => void useProjectStore.getState().updateClipTransform(clip.id, { opacity: v })}
      />
      <SheetSlider
        label="Rounded corners"
        value={clip.transform.borderRadius ?? 0}
        min={0}
        max={60}
        step={1}
        format={v => `${Math.round(v)}px`}
        onChange={v => void useProjectStore.getState().updateClipTransform(clip.id, { borderRadius: v })}
      />
      <div className="mobile-sheet-actions">
        <button type="button" onClick={() => applyPreset("fullscreen")}>{t("Reset to full screen")}</button>
      </div>
    </> : (
      <p className="mobile-sheet-note">{t("Add an overlay above or select a video/image clip on the timeline to position it as Picture-in-Picture.")}</p>
    )}
  </div>;
}

function Hosted({ children }: { children: ReactNode }) {
  const t = useT();
  return <div className="mobile-sheet-hosted">
    <Suspense fallback={<p className="mobile-sheet-empty" role="status">{t("Loading…")}</p>}>{children}</Suspense>
  </div>;
}

export function MobileSheet({ sheet, clipId, onClose, onAddOverlay }: {
  sheet: MobileSheetId; clipId: string | null; onClose: () => void; onAddOverlay?: () => void;
}) {
  const t = useT();
  const clip = useClip(clipId);
  const needsClip = !["ratio", "background", "text", "stickers", "music", "sfx", "voiceover", "tts", "templates", "pip"].includes(sheet);
  let body: ReactNode;
  if (needsClip && !clipId) {
    body = <p className="mobile-sheet-empty">{t("Select a clip on the timeline first")}</p>;
  } else switch (sheet) {
    case "volume": body = <VolumeSheet clipId={clipId!} />; break;
    case "fade": body = <VolumeSheet clipId={clipId!} fadeOnly />; break;
    case "speed": body = <SpeedSheet clipId={clipId!} />; break;
    case "opacity": body = <OpacitySheet clipId={clipId!} />; break;
    case "adjust": body = <AdjustSheet clipId={clipId!} />; break;
    case "filters": body = <FiltersSheet clipId={clipId!} />; break;
    case "effects": body = <EffectsSheet clipId={clipId!} />; break;
    case "crop": body = <CropSheet clipId={clipId!} />; break;
    case "transform": body = <TransformSheet clipId={clipId!} />; break;
    case "ratio": body = <RatioSheet />; break;
    case "background": body = <BackgroundSheet />; break;
    case "text": body = <TextSheet clipId={clipId} editing={false} />; break;
    case "style": body = <TextSheet clipId={clipId} editing />; break;
    case "stickers": body = <StickersSheet />; break;
    case "transitions": body = <TransitionsSheet clipId={clipId!} />; break;
    case "pip": body = <PiPSheet clipId={clipId} onAddOverlay={onAddOverlay} />; break;
    case "animate": body = <Hosted><EmphasisAnimationSection clipId={clipId!} /></Hosted>; break;
    case "cutout": body = <Hosted><BackgroundRemovalSection clipId={clipId!} /></Hosted>; break;
    case "vertical": body = <Hosted><AutoReframeSection clipId={clipId!} /></Hosted>; break;
    case "noise": body = <Hosted><NoiseReductionSection clipId={clipId!} /></Hosted>; break;
    case "enhance": body = <Hosted><EnhanceSpeechSection clipId={clipId!} /></Hosted>; break;
    case "silence": body = <Hosted><AutoCutSilenceSection clipId={clipId!} /></Hosted>; break;
    case "freeze": body = clip
      ? <Hosted><SpeedRampSection clip={clip} /></Hosted>
      : <p className="mobile-sheet-empty">{t("Select a clip first")}</p>; break;
    case "music": body = <Hosted><MusicLibraryPanel source="music" /></Hosted>; break;
    case "sfx": body = <Hosted><MusicLibraryPanel source="sfx" /></Hosted>; break;
    case "voiceover": body = <Hosted><VoiceOverPanel /></Hosted>; break;
    case "tts": body = <Hosted><TextToSpeechPanel /></Hosted>; break;
    case "templates": body = <Hosted><TemplatesTab /></Hosted>; break;
  }
  return <section className={`mobile-sheet ${COMPACT.has(sheet) ? "is-compact" : "is-tall"}`}
    role="dialog" aria-label={t(TITLES[sheet])}>
    <div className="mobile-sheet-handle" aria-hidden><span /></div>
    <header className="mobile-sheet-bar">
      <h2>{t(TITLES[sheet])}</h2>
      <button type="button" className="mobile-sheet-done" aria-label={t("Done")} onClick={onClose}>
        <MobileEditorIcon name="check" size={22} />
      </button>
    </header>
    <div className="mobile-sheet-body">{body}</div>
  </section>;
}
