import type { CSSProperties, MouseEvent, PointerEvent } from "react";
import { Button } from "@openreel/ui";
import { Copy, Lock, LockOpen, Move, Pencil, RotateCw, Trash2 } from "lucide-react";
import type { HandlePosition } from "./types";
import { useT } from "@openreel/i18n/react";

type TransformEvent = PointerEvent<HTMLElement> | MouseEvent<HTMLElement>;

const handles: { position: HandlePosition; label: string; className: string }[] = [
  { position: "nw", label: "top left", className: "left-0 top-0 h-4 w-4 cursor-nw-resize" },
  { position: "ne", label: "top right", className: "left-full top-0 h-4 w-4 cursor-ne-resize" },
  { position: "sw", label: "bottom left", className: "left-0 top-full h-4 w-4 cursor-sw-resize" },
  { position: "se", label: "bottom right", className: "left-full top-full h-4 w-4 cursor-se-resize" },
  { position: "n", label: "top", className: "left-1/2 top-0 h-4 w-6 cursor-n-resize" },
  { position: "s", label: "bottom", className: "left-1/2 top-full h-4 w-6 cursor-s-resize" },
  { position: "w", label: "left", className: "top-1/2 left-0 h-6 w-4 cursor-w-resize" },
  { position: "e", label: "right", className: "top-1/2 left-full h-6 w-4 cursor-e-resize" },
];

export function PreviewTransformControls({
  kind,
  aspectLocked,
  onToggleAspect,
  onMove,
  onResize,
  onRotate,
  onEdit,
  onDuplicate,
  onDelete,
  onFocusCanvas,
  moveStyle,
  showBorder = true,
  phone = false,
  onDoubleClick,
}: {
  kind: "clip" | "text" | "graphic";
  aspectLocked: boolean;
  onToggleAspect: () => void;
  onMove: (event: TransformEvent) => void;
  onResize: (event: TransformEvent, handle: HandlePosition) => void;
  onRotate?: (event: TransformEvent) => void;
  onEdit?: () => void;
  onDuplicate?: () => void;
  onDelete?: () => void;
  onFocusCanvas: () => void;
  moveStyle?: CSSProperties;
  showBorder?: boolean;
  phone?: boolean;
  onDoubleClick?: (event: MouseEvent<HTMLElement>) => void;
}) {
  const t = useT();
  const AspectIcon = aspectLocked ? Lock : LockOpen;
  return <>
    {showBorder && <div className="workspace-transform-border absolute inset-0 pointer-events-none" />}
    {phone && (
      <div
        data-transform-drag-surface
        aria-label={t("Drag to move or pinch to resize {kind}", { kind })}
        className="workspace-transform-surface absolute inset-0 pointer-events-auto touch-none"
        onPointerDown={onMove}
        onDoubleClick={onDoubleClick}
      />
    )}
    {!phone && (
      <Button variant="ghost" size="icon"
        aria-label={t("Move selected {kind}", { kind })}
        title={t("Drag to move {kind}", { kind })}
        className="workspace-transform-move absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 h-8 w-8 rounded-full p-0 cursor-move pointer-events-auto touch-none"
        style={moveStyle}
        onPointerDown={onMove}
        onClick={onFocusCanvas}
      ><Move aria-hidden="true" /></Button>
    )}
    <div className={phone ? "workspace-transform-toolbar" : "contents"}>
      {phone && onEdit && (
        <Button variant="ghost" size="icon"
          aria-label={t("Edit {kind}", { kind })}
          title={t("Edit {kind}", { kind })}
          data-edit-handle
          className="workspace-transform-action pointer-events-auto touch-none"
          onClick={(event) => { event.stopPropagation(); onEdit(); }}
        ><Pencil aria-hidden="true" /></Button>
      )}
      {phone && onDuplicate && (
        <Button variant="ghost" size="icon"
          aria-label={t("Duplicate {kind}", { kind })}
          title={t("Duplicate {kind}", { kind })}
          data-duplicate-handle
          className="workspace-transform-action pointer-events-auto touch-none"
          onClick={(event) => { event.stopPropagation(); onDuplicate(); }}
        ><Copy aria-hidden="true" /></Button>
      )}
      <Button variant="ghost" size="sm"
        aria-label={aspectLocked ? t("Unlock aspect ratio") : t("Lock aspect ratio")}
        aria-pressed={aspectLocked}
        title={aspectLocked ? t("Aspect ratio locked") : t("Aspect ratio free")}
        className={phone
          ? "workspace-transform-aspect pointer-events-auto touch-none"
          : "workspace-transform-aspect absolute -top-8 left-1/2 -translate-x-1/2 pointer-events-auto touch-none"}
        onClick={onToggleAspect}
      ><AspectIcon aria-hidden="true" /></Button>
      {onRotate && (
        <Button variant="ghost" size="icon"
          aria-label={t("Rotate {kind}", { kind })}
          title={t("Drag to rotate {kind}", { kind })}
          data-rotate-handle
          className={phone
            ? "workspace-transform-rotate pointer-events-auto touch-none"
            : "workspace-transform-rotate absolute -bottom-8 left-1/2 -translate-x-1/2 h-6 w-6 rounded-full p-0 cursor-grab pointer-events-auto touch-none"}
          onPointerDown={onRotate}
        ><RotateCw aria-hidden="true" /></Button>
      )}
      {phone && onDelete && (
        <Button variant="ghost" size="icon"
          aria-label={t("Delete {kind}", { kind })}
          title={t("Delete {kind}", { kind })}
          data-delete-handle
          className="workspace-transform-action is-danger pointer-events-auto touch-none"
          onClick={(event) => { event.stopPropagation(); onDelete(); }}
        ><Trash2 aria-hidden="true" /></Button>
      )}
    </div>
    {handles.map(handle => <Button key={handle.position} variant="ghost" size="icon"
      // Pointer-only resize targets stay out of the tab sequence. The Move
      // control returns keyboard users to the canvas; inspector size fields
      // retain precise keyboard resizing without eight extra tab stops.
      tabIndex={-1}
      aria-label={t("Resize {kind} from {label}", { kind, label: handle.label })}
      title={t("Drag to resize from {label}", { label: handle.label })}
      data-resize-handle={handle.position}
      className={`workspace-transform-resize absolute -translate-x-1/2 -translate-y-1/2 p-0 pointer-events-auto touch-none ${handle.className}`}
      onPointerDown={event => onResize(event, handle.position)}
    ><span aria-hidden="true" className={`workspace-transform-resize-mark pointer-events-none ${handle.position === "n" || handle.position === "s" ? "h-4 w-6" : handle.position === "e" || handle.position === "w" ? "h-6 w-4" : "h-4 w-4"}`} /></Button>)}
  </>;
}
