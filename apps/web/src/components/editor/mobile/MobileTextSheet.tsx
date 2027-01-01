import { useEffect, useMemo, useRef, useState } from "react";
import type { FontWeight, TextStyle } from "@openreel/core";
import {
  AlignCenter,
  AlignLeft,
  AlignRight,
  Bold,
  Copy,
  Italic,
  RotateCcw,
  Trash2,
  Underline,
} from "lucide-react";
import { useProjectStore } from "../../../stores/project-store";
import { useTimelineStore } from "../../../stores/timeline-store";
import { useUIStore } from "../../../stores/ui-store";
import { toast } from "../../../stores/notification-store";
import { insertTimelineOverlay } from "../../../stores/project/insert-timeline-overlay";
import { ensureFontFamily } from "../../../services/project-fonts";
import { FONT_CATEGORIES, useCustomFonts } from "../inspector/font-options";
import { duplicateAndSelectTextClip } from "./duplicate-text-clip";
import { useT } from "@openreel/i18n/react";
import { translateNow } from "@openreel/i18n/translate";

type TextTab = "style" | "font" | "color" | "more";

const TEXT_STYLES: readonly {
  label: string;
  sample: string;
  style: Partial<TextStyle>;
  swatch: string;
}[] = [
  {
    label: "Clean",
    sample: "Aa",
    swatch: "#26282d",
    style: { fontFamily: "Inter", fontSize: 64, fontWeight: 700, color: "#ffffff", backgroundColor: undefined, strokeWidth: 0, shadowBlur: 0 },
  },
  {
    label: "Bold plate",
    sample: "Aa",
    swatch: "#f5d547",
    style: { fontSize: 64, fontWeight: 800, color: "#111111", backgroundColor: "#f5d547", strokeWidth: 0 },
  },
  {
    label: "Dark plate",
    sample: "Aa",
    swatch: "#111318",
    style: { fontSize: 64, fontWeight: 700, color: "#ffffff", backgroundColor: "#111318", strokeWidth: 0 },
  },
  {
    label: "White plate",
    sample: "Aa",
    swatch: "#f4f4f5",
    style: { fontSize: 64, fontWeight: 800, color: "#111111", backgroundColor: "#ffffff", strokeWidth: 0 },
  },
  {
    label: "Outline",
    sample: "Aa",
    swatch: "#26282d",
    style: { fontSize: 64, fontWeight: 800, color: "#ffffff", strokeColor: "#000000", strokeWidth: 4, backgroundColor: undefined },
  },
  {
    label: "Shadow",
    sample: "Aa",
    swatch: "#1f2430",
    style: { fontSize: 64, fontWeight: 700, color: "#ffffff", shadowColor: "#000000", shadowBlur: 14, backgroundColor: undefined, strokeWidth: 0 },
  },
  {
    label: "Blue",
    sample: "Aa",
    swatch: "#17365e",
    style: { fontSize: 64, fontWeight: 800, color: "#7db8ff", backgroundColor: undefined },
  },
  {
    label: "Red",
    sample: "Aa",
    swatch: "#3b0d12",
    style: { fontSize: 64, fontWeight: 800, color: "#ff6b6b", backgroundColor: undefined },
  },
  {
    label: "Green",
    sample: "Aa",
    swatch: "#0d2b1d",
    style: { fontSize: 64, fontWeight: 800, color: "#4ade80", backgroundColor: undefined },
  },
  {
    label: "Warm",
    sample: "Aa",
    swatch: "#43220c",
    style: { fontSize: 64, fontWeight: 800, color: "#fbbf24", backgroundColor: undefined },
  },
  {
    label: "Caption",
    sample: "Aa",
    swatch: "#26282d",
    style: { fontSize: 44, fontWeight: 600, color: "#ffffff", backgroundColor: "rgba(0,0,0,0.68)", strokeWidth: 0 },
  },
  {
    label: "Subtitle",
    sample: "Aa",
    swatch: "#26282d",
    style: { fontSize: 38, fontWeight: 500, color: "#f5f5f5", backgroundColor: undefined, strokeColor: "#000000", strokeWidth: 2 },
  },
];

const TEXT_COLORS = [
  "#ffffff",
  "#111111",
  "#f5d547",
  "#fb923c",
  "#ef4444",
  "#f472b6",
  "#a855f7",
  "#3b82f6",
  "#38bdf8",
  "#22c55e",
  "#4ade80",
  "#14b8a6",
  "#e2e8f0",
  "#94a3b8",
] as const;

const BG_COLORS = [
  { label: "None", value: "" },
  { label: "Black", value: "#000000" },
  { label: "Translucent", value: "rgba(0,0,0,0.65)" },
  { label: "White", value: "#ffffff" },
  { label: "Yellow", value: "#f5d547" },
  { label: "Red", value: "#dc2626" },
  { label: "Blue", value: "#2563eb" },
  { label: "Green", value: "#16a34a" },
  { label: "Purple", value: "#7c3aed" },
  { label: "Orange", value: "#ea580c" },
] as const;

const STROKE_COLORS = ["#000000", "#ffffff", "#f5d547", "#ef4444", "#2563eb", "#16a34a", "#a855f7"] as const;

const SHORT_CATEGORY: Record<string, string> = {
  Popular: "Popular",
  "Display & Headlines": "Display",
  "Elegant & Serif": "Serif",
  "Modern & Clean": "Clean",
  "Handwritten & Script": "Script",
  "Fun & Creative": "Fun",
  Monospace: "Mono",
  System: "System",
};

function MiniSlider({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format: (v: number) => string;
  onChange: (v: number) => void;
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
  };
  return (
    <label className="mobile-sheet-slider">
      <span className="mobile-sheet-slider-head">
        <span>{t(label)}</span>
        <output>{format(value)}</output>
      </span>
      <input
        type="range"
        aria-label={t(label)}
        min={min}
        max={max}
        step={step}
        value={value}
        onPointerDown={begin}
        onPointerUp={end}
        onPointerCancel={end}
        onChange={(event) => onChange(Number(event.currentTarget.value))}
      />
    </label>
  );
}

export function MobileTextSheet({
  clipId,
  editing,
  onSelectClip,
  onClose,
}: {
  clipId: string | null;
  editing: boolean;
  onSelectClip?: (id: string) => void;
  onClose?: () => void;
}) {
  const t = useT();
  const customFonts = useCustomFonts();
  const activeClip = useProjectStore((s) =>
    clipId ? s.project.textClips?.find((clip) => clip.id === clipId) : undefined,
  );
  const isEditing = Boolean(editing && activeClip);
  const [draftText, setDraftText] = useState(activeClip?.text ?? "");
  const [draftStyle, setDraftStyle] = useState<Partial<TextStyle>>(
    activeClip?.style ?? TEXT_STYLES[0].style,
  );
  const [tab, setTab] = useState<TextTab>("style");
  const [fontCategory, setFontCategory] = useState<string>("Popular");
  const [fontQuery, setFontQuery] = useState("");
  const lastIdRef = useRef<string | null>(null);

  // Sync draft when switching to a different text clip.
  useEffect(() => {
    const id = activeClip?.id ?? null;
    if (id !== lastIdRef.current) {
      lastIdRef.current = id;
      if (isEditing && activeClip) {
        setDraftText(activeClip.text);
        setDraftStyle(activeClip.style);
      } else {
        setDraftText("");
        setDraftStyle(TEXT_STYLES[0].style);
      }
    }
  }, [activeClip, isEditing]);

  const effectiveStyle = isEditing && activeClip ? activeClip.style : draftStyle;
  const currentFont = effectiveStyle.fontFamily ?? "Inter";
  const currentColor = effectiveStyle.color ?? "#ffffff";
  const currentBg = effectiveStyle.backgroundColor ?? "";
  const currentStrokeColor = effectiveStyle.strokeColor ?? "#000000";
  const currentStrokeWidth = effectiveStyle.strokeWidth ?? 0;
  const currentSize = effectiveStyle.fontSize ?? 64;
  const currentWeight = effectiveStyle.fontWeight ?? 700;
  const currentFontStyle = effectiveStyle.fontStyle ?? "normal";
  const currentDecoration = effectiveStyle.textDecoration ?? "none";
  const currentAlign = effectiveStyle.textAlign ?? "center";
  const currentLetterSpacing = effectiveStyle.letterSpacing ?? 0;
  const currentLineHeight = effectiveStyle.lineHeight ?? 1.2;
  const currentOpacity = isEditing && activeClip ? activeClip.transform.opacity : 1;

  const patchStyle = (patch: Partial<TextStyle>) => {
    if (isEditing && activeClip) {
      useProjectStore.getState().updateTextStyle(activeClip.id, patch);
    } else {
      setDraftStyle((prev) => ({ ...prev, ...patch }));
    }
  };

  const applyFont = (family: string) => {
    patchStyle({ fontFamily: family });
    void ensureFontFamily(family, currentWeight as FontWeight, draftText || "AaBbCc");
  };

  const categories = useMemo(() => {
    const base = Object.keys(FONT_CATEGORIES);
    return customFonts.length > 0 ? ["Custom", ...base] : base;
  }, [customFonts]);

  const visibleFonts = useMemo(() => {
    const q = fontQuery.trim().toLowerCase();
    if (q) {
      const all = [
        ...customFonts,
        ...Object.values(FONT_CATEGORIES).flat(),
      ];
      return Array.from(new Set(all)).filter((f) => f.toLowerCase().includes(q));
    }
    if (fontCategory === "Custom") return customFonts;
    return FONT_CATEGORIES[fontCategory as keyof typeof FONT_CATEGORIES] ?? FONT_CATEGORIES.Popular;
  }, [customFonts, fontCategory, fontQuery]);

  const handleTextChange = (next: string) => {
    setDraftText(next);
    if (isEditing && activeClip) {
      useProjectStore.getState().updateTextContent(activeClip.id, next);
    }
  };

  const handleAdd = async () => {
    const text = draftText.trim();
    if (!text) {
      toast.info(translateNow("Type your text first"));
      return;
    }
    const time = useTimelineStore.getState().playheadPosition;
    const styleToApply = { ...TEXT_STYLES[0].style, ...draftStyle };
    const created = await insertTimelineOverlay(time, 5, (trackId) =>
      useProjectStore.getState().createTextClip(trackId, time, text, 5, styleToApply),
    );
    if (created) {
      if (styleToApply.fontFamily) {
        void ensureFontFamily(styleToApply.fontFamily, (styleToApply.fontWeight ?? 700) as FontWeight, text);
      }
      useUIStore.getState().select({ type: "text-clip", id: created.id, trackId: created.trackId });
      onSelectClip?.(created.id);
      toast.success(translateNow("Text added"));
    } else {
      toast.error(translateNow("Text could not be added"));
    }
  };

  const handleDuplicate = async () => {
    if (!activeClip) return;
    const copyId = await duplicateAndSelectTextClip(activeClip.id);
    if (copyId) onSelectClip?.(copyId);
  };

  const handleDelete = () => {
    if (!activeClip) return;
    useProjectStore.getState().deleteTextClip(activeClip.id);
    useUIStore.getState().clearSelection();
    toast.success(translateNow("Text deleted"));
    onClose?.();
  };

  return (
    <div className="mobile-sheet-stack mobile-text-editor">
      <textarea
        className="mobile-sheet-text-input mobile-text-textarea"
        aria-label={t("Text")}
        placeholder={t("Type your text")}
        rows={2}
        value={draftText}
        onChange={(event) => handleTextChange(event.currentTarget.value)}
      />

      {isEditing && activeClip && (
        <div className="mobile-text-quick-actions" role="group" aria-label={t("Text actions")}>
          <button type="button" onClick={() => void handleDuplicate()}>
            <Copy size={14} aria-hidden />
            <span>{t("Duplicate")}</span>
          </button>
          <button
            type="button"
            onClick={() => patchStyle(TEXT_STYLES[0].style)}
          >
            <RotateCcw size={14} aria-hidden />
            <span>{t("Reset")}</span>
          </button>
          <button type="button" className="is-danger" onClick={handleDelete}>
            <Trash2 size={14} aria-hidden />
            <span>{t("Delete")}</span>
          </button>
        </div>
      )}

      <div className="mobile-text-tabs" role="tablist" aria-label={t("Text editing tabs")}>
        {([
          ["style", "Style"],
          ["font", "Font"],
          ["color", "Color"],
          ["more", "More"],
        ] as const).map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={tab === id ? "is-selected" : ""}
            onClick={() => setTab(id)}
          >
            {t(label)}
          </button>
        ))}
      </div>

      <div className="mobile-text-tab-body">
      {tab === "style" && (
        <div className="mobile-sheet-tiles">
          {TEXT_STYLES.map((preset) => (
            <button
              key={preset.label}
              type="button"
              className="mobile-sheet-tile"
              onClick={() => patchStyle(preset.style)}
            >
              <span className="mobile-sheet-tile-art" style={{ background: preset.swatch }}>
                <span
                  className="mobile-sheet-text-sample"
                  style={{
                    color: preset.style.color,
                    background: preset.style.backgroundColor ?? "transparent",
                    fontWeight: preset.style.fontWeight,
                    textShadow: preset.style.shadowBlur ? "0 2px 6px rgba(0,0,0,0.85)" : undefined,
                    WebkitTextStroke: preset.style.strokeWidth
                      ? `${Math.min(1.5, preset.style.strokeWidth * 0.3)}px ${preset.style.strokeColor ?? "#000"}`
                      : undefined,
                  }}
                >
                  {preset.sample}
                </span>
              </span>
              <span className="mobile-sheet-tile-label">{t(preset.label)}</span>
            </button>
          ))}
        </div>
      )}

      {tab === "font" && (
        <div className="mobile-text-font-panel">
          <input
            type="search"
            className="mobile-text-font-search"
            aria-label={t("Search fonts")}
            placeholder={t("Search fonts…")}
            value={fontQuery}
            onChange={(e) => setFontQuery(e.currentTarget.value)}
          />
          {!fontQuery.trim() && (
            <div className="mobile-sheet-chips" role="group" aria-label={t("Font categories")}>
              {categories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  aria-pressed={fontCategory === cat}
                  className={fontCategory === cat ? "is-selected" : ""}
                  onClick={() => setFontCategory(cat)}
                >
                  {t(SHORT_CATEGORY[cat] ?? cat)}
                </button>
              ))}
            </div>
          )}
          <div className="mobile-text-font-grid" role="listbox" aria-label={t("Fonts")}>
            {visibleFonts.map((font) => {
              const selected = currentFont === font;
              return (
                <button
                  key={font}
                  type="button"
                  role="option"
                  aria-selected={selected}
                  className={`mobile-text-font-item ${selected ? "is-selected" : ""}`}
                  style={{ fontFamily: `"${font}", sans-serif` }}
                  onClick={() => applyFont(font)}
                >
                  {font}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {tab === "color" && (
        <div className="mobile-text-color-panel">
          <div className="mobile-color-section">
            <div className="mobile-color-head">
              <span>{t("Text color")}</span>
              <label className="mobile-color-picker-btn">
                <input
                  type="color"
                  aria-label={t("Custom text color")}
                  value={/^#[0-9a-f]{6}$/i.test(currentColor) ? currentColor : "#ffffff"}
                  onChange={(e) => patchStyle({ color: e.currentTarget.value, fill: undefined })}
                />
                <span>{t("Custom")}</span>
              </label>
            </div>
            <div className="mobile-swatch-row">
              {TEXT_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={t("Text color {color}", { color })}
                  aria-pressed={currentColor.toLowerCase() === color.toLowerCase()}
                  className={`mobile-swatch ${currentColor.toLowerCase() === color.toLowerCase() ? "is-selected" : ""}`}
                  style={{ background: color }}
                  onClick={() => patchStyle({ color, fill: undefined })}
                />
              ))}
            </div>
          </div>

          <div className="mobile-color-section">
            <div className="mobile-color-head">
              <span>{t("Background box")}</span>
              <label className="mobile-color-picker-btn">
                <input
                  type="color"
                  aria-label={t("Custom background color")}
                  value={/^#[0-9a-f]{6}$/i.test(currentBg) ? currentBg : "#000000"}
                  onChange={(e) => patchStyle({ backgroundColor: e.currentTarget.value })}
                />
                <span>{t("Custom")}</span>
              </label>
            </div>
            <div className="mobile-swatch-row">
              {BG_COLORS.map((bg) => {
                const selected = (currentBg || "") === bg.value;
                return (
                  <button
                    key={bg.label}
                    type="button"
                    aria-label={t("Background {label}", { label: bg.label })}
                    aria-pressed={selected}
                    className={`mobile-swatch ${!bg.value ? "is-none" : ""} ${selected ? "is-selected" : ""}`}
                    style={bg.value ? { background: bg.value } : undefined}
                    onClick={() => patchStyle({ backgroundColor: bg.value || undefined })}
                  />
                );
              })}
            </div>
          </div>

          <div className="mobile-color-section">
            <div className="mobile-color-head">
              <span>{t("Outline")}</span>
              <label className="mobile-color-picker-btn">
                <input
                  type="color"
                  aria-label={t("Custom outline color")}
                  value={/^#[0-9a-f]{6}$/i.test(currentStrokeColor) ? currentStrokeColor : "#000000"}
                  onChange={(e) =>
                    patchStyle({
                      strokeColor: e.currentTarget.value,
                      strokeWidth: Math.max(2, currentStrokeWidth),
                    })
                  }
                />
                <span>{t("Custom")}</span>
              </label>
            </div>
            <div className="mobile-swatch-row">
              {STROKE_COLORS.map((color) => (
                <button
                  key={color}
                  type="button"
                  aria-label={t("Outline color {color}", { color })}
                  aria-pressed={currentStrokeColor.toLowerCase() === color.toLowerCase() && currentStrokeWidth > 0}
                  className={`mobile-swatch ${currentStrokeColor.toLowerCase() === color.toLowerCase() && currentStrokeWidth > 0 ? "is-selected" : ""}`}
                  style={{ background: color }}
                  onClick={() =>
                    patchStyle({
                      strokeColor: color,
                      strokeWidth: Math.max(2, currentStrokeWidth),
                    })
                  }
                />
              ))}
            </div>
            <MiniSlider
              label="Outline width"
              value={currentStrokeWidth}
              min={0}
              max={12}
              step={1}
              format={(v) => `${Math.round(v)}px`}
              onChange={(v) => patchStyle({ strokeWidth: v, strokeColor: currentStrokeColor })}
            />
          </div>
        </div>
      )}

      {tab === "more" && (
        <div className="mobile-text-more-panel">
          <div className="mobile-text-format-row" role="group" aria-label={t("Text formatting")}>
            <button
              type="button"
              aria-label={t("Bold")}
              aria-pressed={Number(currentWeight) >= 700}
              className={Number(currentWeight) >= 700 ? "is-selected" : ""}
              onClick={() => patchStyle({ fontWeight: Number(currentWeight) >= 700 ? 400 : 700 })}
            >
              <Bold size={15} aria-hidden />
            </button>
            <button
              type="button"
              aria-label={t("Italic")}
              aria-pressed={currentFontStyle === "italic"}
              className={currentFontStyle === "italic" ? "is-selected" : ""}
              onClick={() => patchStyle({ fontStyle: currentFontStyle === "italic" ? "normal" : "italic" })}
            >
              <Italic size={15} aria-hidden />
            </button>
            <button
              type="button"
              aria-label={t("Underline")}
              aria-pressed={currentDecoration === "underline"}
              className={currentDecoration === "underline" ? "is-selected" : ""}
              onClick={() =>
                patchStyle({ textDecoration: currentDecoration === "underline" ? "none" : "underline" })
              }
            >
              <Underline size={15} aria-hidden />
            </button>
            <span className="mobile-text-divider" aria-hidden />
            {([
              ["left", AlignLeft, "Align left"],
              ["center", AlignCenter, "Align center"],
              ["right", AlignRight, "Align right"],
            ] as const).map(([align, Icon, label]) => (
              <button
                key={align}
                type="button"
                aria-label={t(label)}
                aria-pressed={currentAlign === align}
                className={currentAlign === align ? "is-selected" : ""}
                onClick={() => patchStyle({ textAlign: align })}
              >
                <Icon size={15} aria-hidden />
              </button>
            ))}
          </div>

          <MiniSlider
            label="Font size"
            value={currentSize}
            min={20}
            max={160}
            step={1}
            format={(v) => `${Math.round(v)}px`}
            onChange={(v) => patchStyle({ fontSize: v })}
          />
          {isEditing && activeClip && (
            <MiniSlider
              label="Opacity"
              value={currentOpacity}
              min={0.1}
              max={1}
              step={0.01}
              format={(v) => `${Math.round(v * 100)}%`}
              onChange={(v) => useProjectStore.getState().updateTextTransform(activeClip.id, { opacity: v })}
            />
          )}
          <MiniSlider
            label="Letter spacing"
            value={currentLetterSpacing}
            min={-4}
            max={20}
            step={0.5}
            format={(v) => `${v > 0 ? "+" : ""}${v}px`}
            onChange={(v) => patchStyle({ letterSpacing: v })}
          />
          <MiniSlider
            label="Line height"
            value={currentLineHeight}
            min={0.8}
            max={2.2}
            step={0.05}
            format={(v) => `${v.toFixed(2)}×`}
            onChange={(v) => patchStyle({ lineHeight: v })}
          />
        </div>
      )}

      </div>

      {!isEditing && (
        <div className="mobile-text-cta-footer">
          <button type="button" className="mobile-sheet-primary" onClick={() => void handleAdd()}>
            {t("Add text at playhead")}
          </button>
        </div>
      )}
    </div>
  );
}
