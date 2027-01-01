import { MobileEditorIcon } from "./MobileEditorIcon";
import type { MobileTool, MobileToolId } from "./mobile-tools";
import { useT } from "@openreel/i18n/react";

/**
 * Bottom dock: horizontally scrollable icon + label tools, 70px tall plus
 * safe-area. Group and clip levels pin a back chevron at the left; tapping
 * it walks one level up (group to root, clip tools to deselect). Few-tool
 * groups spread evenly instead of huddling at the left.
 */
export function MobileToolDock({ tools, level, selectionTitle, onTool, onBack, unavailable = [] }: {
  tools: readonly MobileTool[];
  level: "root" | "group" | "clip";
  selectionTitle?: string;
  onTool: (id: MobileToolId) => void;
  onBack: () => void;
  unavailable?: readonly MobileToolId[];
}) {
  const t = useT();
  const spread = level === "group" && tools.length <= 5;
  return <div className={`mobile-tool-dock is-${level}`}>
    {level !== "root" && <button type="button" className="mobile-dock-back"
      aria-label={level === "clip" ? t("Back to main tools") : t("Back")}
      onClick={onBack}><MobileEditorIcon name="check" /></button>}
    <nav aria-label={level === "clip" ? t("Selected clip tools") : t("Editor workspace")}
      className={`mobile-tool-row ${spread ? "is-spread" : ""}`}>
      {tools.map(tool => <button type="button" key={`${tool.id}-${tool.label}`}
        className={`mobile-tool-button ${tool.danger ? "is-danger" : ""} ${unavailable.includes(tool.id) ? "is-unavailable" : ""}`}
        aria-disabled={unavailable.includes(tool.id) || undefined}
        title={selectionTitle && level === "clip" ? selectionTitle : undefined}
        onClick={() => onTool(tool.id)}>
        <span className="mobile-tool-icon"><MobileEditorIcon name={tool.icon} /></span>
        <span className="mobile-tool-label">{t(tool.label)}</span>
      </button>)}
    </nav>
  </div>;
}
