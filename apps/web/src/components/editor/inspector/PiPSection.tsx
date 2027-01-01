import React, { useState, useCallback, useMemo } from "react";
import { Button } from "@openreel/ui";
import { Card } from "@openreel/ui";
import { cn } from "@openreel/ui";

import { PropertySlider } from "./shell/PropertySlider";
import {
  PictureInPicture2,
  Square,
  LayoutGrid,
  Move,
  Maximize2,
  RotateCcw,
} from "@/icons/lucide-compat";
import { useProjectStore } from "../../../stores/project-store";
import {
  PIP_PRESET_SPECS,
  computePiPPresetTransform,
  matchPiPPresetId,
  type PiPPresetId,
  type PiPPresetSpec,
} from "../../../utils/pip-layout";
import type { Transform } from "@openreel/core";
import { useT } from "@openreel/i18n/react";

interface PiPSectionProps {
  clipId: string;
}

type PiPPreset = PiPPresetSpec;
const PIP_PRESETS = PIP_PRESET_SPECS;

const PresetIcon: React.FC<{ type: string; className?: string }> = ({
  type,
  className = "",
}) => {
  switch (type) {
    case "corner":
      return <Square size={14} className={className} />;
    case "split":
      return <LayoutGrid size={14} className={className} />;
    case "center":
      return <Maximize2 size={14} className={className} />;
    default:
      return <Move size={14} className={className} />;
  }
};

const ControlSlider: React.FC<{
  label: string;
  value: number;
  onChange: (value: number) => void;
  min?: number;
  max?: number;
  step?: number;
  unit?: string;
}> = ({
  label,
  value,
  onChange,
  min = -1,
  max = 1,
  step = 0.01,
  unit = "",
}) => (
  <PropertySlider
    label={label}
    value={value}
    onChange={onChange}
    min={min}
    max={max}
    step={step}
    formatValue={(nextValue) => `${nextValue.toFixed(2)}${unit}`}
  />
);

const PresetButton: React.FC<{
  preset: PiPPreset;
  isActive: boolean;
  onClick: () => void;
}> = ({ preset, isActive, onClick }) => (
  <Button variant="ghost" onClick={onClick} type="button" aria-label={preset.name} className={cn("group/card block h-auto min-w-0 whitespace-normal rounded-[7px] border text-left transition-[background-color,border-color,box-shadow,transform] duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:cursor-not-allowed disabled:opacity-50", "border-border bg-bg-1 hover:bg-bg-2", "p-3", `flex flex-col items-center gap-1 p-2 rounded-lg border transition-colors ${
      isActive
        ? "bg-primary/20 border-primary text-primary"
        : "bg-bg-2 border-border text-fg-3 hover:text-fg hover:border-primary/50"
    }`)}>
    <PresetIcon type={preset.group} />
    <span className="text-fg-2 font-normal truncate max-w-full text-[8px]">
      {preset.name}
    </span>
  </Button>
);

export const PiPSection: React.FC<PiPSectionProps> = ({ clipId }) => {
  const t = useT();
  const project = useProjectStore((state) => state.project);
  const updateClipTransform = useProjectStore(
    (state) => state.updateClipTransform,
  );

  const [showAdvanced, setShowAdvanced] = useState(false);

  const clip = useMemo(() => {
    for (const track of project.timeline.tracks) {
      const foundClip = track.clips.find((c) => c.id === clipId);
      if (foundClip) return foundClip;
    }
    return null;
  }, [project, clipId]);

  const currentTransform = useMemo<Transform>(() => {
    if (!clip) {
      return {
        position: { x: 0, y: 0 },
        scale: { x: 1, y: 1 },
        rotation: 0,
        anchor: { x: 0.5, y: 0.5 },
        opacity: 1,
      };
    }
    return clip.transform;
  }, [clip]);

  const canvasWidth = project.settings.width || 1920;
  const canvasHeight = project.settings.height || 1080;

  const activePresetId = useMemo(
    () => matchPiPPresetId(currentTransform, canvasWidth, canvasHeight),
    [currentTransform, canvasWidth, canvasHeight],
  );

  const handlePresetClick = useCallback(
    (preset: PiPPreset) => {
      if (!clip) return;
      const computed = computePiPPresetTransform(preset.id as PiPPresetId, canvasWidth, canvasHeight, currentTransform);
      const newTransform: Transform = {
        ...currentTransform,
        position: computed.position,
        scale: computed.scale,
        anchor: computed.anchor,
        ...(computed.borderRadius !== undefined ? { borderRadius: computed.borderRadius } : {}),
      };
      updateClipTransform(clipId, newTransform);
    },
    [clip, clipId, canvasWidth, canvasHeight, currentTransform, updateClipTransform],
  );

  const handlePositionChange = useCallback(
    (axis: "x" | "y", value: number) => {
      if (!clip) return;
      const newTransform: Transform = {
        ...currentTransform,
        position: {
          ...currentTransform.position,
          [axis]: value,
        },
      };
      updateClipTransform(clipId, newTransform);
    },
    [clip, clipId, currentTransform, updateClipTransform],
  );

  const handleScaleChange = useCallback(
    (axis: "x" | "y" | "both", value: number) => {
      if (!clip) return;
      const newScale =
        axis === "both"
          ? { x: value, y: value }
          : { ...currentTransform.scale, [axis]: value };
      const newTransform: Transform = {
        ...currentTransform,
        scale: newScale,
      };
      updateClipTransform(clipId, newTransform);
    },
    [clip, clipId, currentTransform, updateClipTransform],
  );

  const handleBorderRadiusChange = useCallback(
    (value: number) => {
      if (!clip) return;
      const newTransform: Transform = {
        ...currentTransform,
        borderRadius: value,
      };
      updateClipTransform(clipId, newTransform);
    },
    [clip, clipId, currentTransform, updateClipTransform],
  );

  const handleOpacityChange = useCallback(
    (value: number) => {
      if (!clip) return;
      const newTransform: Transform = {
        ...currentTransform,
        opacity: value,
      };
      updateClipTransform(clipId, newTransform);
    },
    [clip, clipId, currentTransform, updateClipTransform],
  );

  const handleReset = useCallback(() => {
    if (!clip) return;
    const defaultTransform: Transform = {
      position: { x: 0, y: 0 },
      scale: { x: 1, y: 1 },
      rotation: 0,
      anchor: { x: 0.5, y: 0.5 },
      opacity: 1,
      borderRadius: 0,
    };
    updateClipTransform(clipId, defaultTransform);
  }, [clip, clipId, updateClipTransform]);

  const cornerPresets = PIP_PRESETS.filter((p) => p.group === "corner");
  const splitPresets = PIP_PRESETS.filter((p) => p.group === "split");
  const centerPresets = PIP_PRESETS.filter((p) => p.group === "center");

  return (
    <div className="space-y-3">
      <Card className="min-w-0 rounded-[7px] shadow-none text-fg p-2 flex items-center gap-2 border border-primary/30 bg-primary/10"
      >
        <PictureInPicture2 size={16} className="text-primary" />
        <div className="flex-1 flex flex-col gap-0.5">
          <span className="text-fg text-[11px] font-medium">
            {t("Picture-in-Picture")}
          </span>
          <span className="text-fg-2 font-normal text-[9px]">
            {t("Position and scale video overlay")}
          </span>
        </div>
      </Card>

      <div className="space-y-2">
        <span className="text-fg-2 text-[10px] font-medium">
          {t("Corner Positions")}
        </span>
        <div className="grid grid-cols-4 gap-1">
          {cornerPresets.map((preset) => (
            <PresetButton
              key={preset.id}
              preset={preset}
              isActive={activePresetId === preset.id}
              onClick={() => handlePresetClick(preset)}
            />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <span className="text-fg-2 text-[10px] font-medium">
          {t("Split Screen")}
        </span>
        <div className="grid grid-cols-4 gap-1">
          {splitPresets.map((preset) => (
            <PresetButton
              key={preset.id}
              preset={preset}
              isActive={activePresetId === preset.id}
              onClick={() => handlePresetClick(preset)}
            />
          ))}
        </div>
      </div>

      <div className="space-y-2">
        <span className="text-fg-2 text-[10px] font-medium">
          {t("Center & Full")}
        </span>
        <div className="grid grid-cols-3 gap-1">
          {centerPresets.map((preset) => (
            <PresetButton
              key={preset.id}
              preset={preset}
              isActive={activePresetId === preset.id}
              onClick={() => handlePresetClick(preset)}
            />
          ))}
        </div>
      </div>

      <Button onClick={() => setShowAdvanced(!showAdvanced)} type="button" aria-label={(`${showAdvanced ? "Hide" : "Show"} Advanced Controls`).trim() || undefined} className="inline-flex min-w-0 items-center justify-center gap-1.5 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 h-7 px-2.5 border border-border hover:bg-bg-3 w-full py-1.5 text-[10px] text-fg-2 hover:text-fg bg-bg-2 rounded-lg transition-colors">
        <span className="truncate">{showAdvanced ? t("Hide Advanced Controls") : t("Show Advanced Controls")}</span>
      </Button>

      {showAdvanced && (
        <div className="space-y-3 pt-2 border-t border-border">
          <div className="space-y-2">
            <span className="text-fg-2 text-[10px] font-medium">
              {t("Position")}
            </span>
            <ControlSlider
              label={t("X Position")}
              value={currentTransform.position.x}
              onChange={(v) => handlePositionChange("x", v)}
              min={-Math.round(canvasWidth / 2)}
              max={Math.round(canvasWidth / 2)}
              step={1}
              unit="px"
            />
            <ControlSlider
              label={t("Y Position")}
              value={currentTransform.position.y}
              onChange={(v) => handlePositionChange("y", v)}
              min={-Math.round(canvasHeight / 2)}
              max={Math.round(canvasHeight / 2)}
              step={1}
              unit="px"
            />
          </div>

          <div className="space-y-2">
            <span className="text-fg-2 text-[10px] font-medium">
              {t("Scale")}
            </span>
            <ControlSlider
              label={t("Uniform Scale")}
              value={currentTransform.scale.x}
              onChange={(v) => handleScaleChange("both", v)}
              min={0.1}
              max={2}
            />
            <ControlSlider
              label={t("X Scale")}
              value={currentTransform.scale.x}
              onChange={(v) => handleScaleChange("x", v)}
              min={0.1}
              max={2}
            />
            <ControlSlider
              label={t("Y Scale")}
              value={currentTransform.scale.y}
              onChange={(v) => handleScaleChange("y", v)}
              min={0.1}
              max={2}
            />
          </div>

          <div className="space-y-2">
            <span className="text-fg-2 text-[10px] font-medium">
              {t("Appearance")}
            </span>
            <ControlSlider
              label={t("Border Radius")}
              value={currentTransform.borderRadius || 0}
              onChange={handleBorderRadiusChange}
              min={0}
              max={50}
              unit="px"
            />
            <ControlSlider
              label={t("Opacity")}
              value={currentTransform.opacity}
              onChange={handleOpacityChange}
              min={0}
              max={1}
            />
          </div>
        </div>
      )}

      <Button onClick={handleReset} type="button" aria-label={t("Reset to Default")} className="min-w-0 font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:pointer-events-none disabled:opacity-50 h-7 px-2.5 border border-border hover:bg-bg-3 w-full flex items-center justify-center gap-1.5 py-2 text-[10px] text-fg-2 hover:text-fg bg-bg-2 rounded-lg transition-colors">
        <span className="flex h-4 w-4 shrink-0 items-center justify-center">{<RotateCcw size={12} />}</span>
        <span className="truncate">{t("Reset to Default")}</span>
      </Button>

      <span className="text-fg-2 font-normal text-center text-[9px]">
        {t("Drag clip in preview to fine-tune position")}
      </span>
    </div>
  );
};

