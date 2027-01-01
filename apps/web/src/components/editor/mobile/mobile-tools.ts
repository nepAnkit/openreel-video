import type { MobileEditorIconName } from "./MobileEditorIcon";

export type MobileToolId =
  | "add" | "edit" | "audio" | "text" | "captions" | "effects" | "find"
  | "overlay" | "filters" | "adjust" | "stickers" | "ratio" | "background"
  | "split" | "trim" | "speed" | "volume" | "animate" | "crop" | "replace" | "delete"
  | "reverse" | "freeze" | "duplicate" | "transitions" | "music" | "sfx" | "voiceover" | "noise"
  | "silence" | "cutout" | "vertical" | "enhance" | "media" | "graphics" | "generate" | "recipes" | "settings" | "inspector" | "timeline" | "chat" | "reset-transform"
  | "opacity" | "transform" | "extract" | "fade" | "add-text" | "add-overlay" | "bg-color" | "bg-blur" | "bg-none"
  | "style" | "templates" | "tts";

export interface MobileTool {
  id: MobileToolId;
  label: string;
  icon: MobileEditorIconName;
  keywords?: string;
  ai?: boolean;
  danger?: boolean;
}

const tool = (id: MobileToolId, label: string, icon: MobileEditorIconName, extra?: Partial<MobileTool>): MobileTool =>
  ({ id, label, icon, ...extra });

/**
 * Root dock, most-used first, horizontally scrollable. Every entry opens a
 * real group, sheet or action; nothing here is decorative.
 */
export const MOBILE_MAIN_TOOLS: readonly MobileTool[] = [
  tool("ratio", "Canvas", "ratio", { keywords: "canvas size ratio 9:16 16:9" }),
  tool("audio", "Audio", "audio", { keywords: "music sound song voice" }),
  tool("stickers", "Sticker", "sticker", { keywords: "sticker emoji graphic" }),
  tool("text", "Text", "text", { keywords: "title words captions" }),
  tool("effects", "Effect", "effects", { keywords: "effects transitions animation" }),
  tool("filters", "Filter", "filters", { keywords: "filters looks colour color adjust" }),
  tool("overlay", "PIP", "image", { keywords: "pip overlay picture in picture" }),
  tool("background", "Background", "background", { keywords: "background colour blur" }),
  tool("captions", "Captions", "captions", { keywords: "auto captions subtitles" }),
  tool("add", "Add", "plus", { keywords: "import video photo gallery" }),
  tool("find", "More", "tmpl", { keywords: "search all tools" }),
];

/** Group levels shown in the dock after tapping a root category. */
export const MOBILE_DOCK_GROUPS: Partial<Record<MobileToolId, readonly MobileTool[]>> = {
  audio: [
    tool("music", "Music", "audio", { keywords: "library soundtrack" }),
    tool("sfx", "Effects", "sfx", { keywords: "sound effects library" }),
    tool("voiceover", "Record", "mic", { keywords: "voiceover microphone narration" }),
    tool("tts", "AI Speech", "sparkle", { keywords: "tts voice text to speech" }),
    tool("edit", "Edit", "trim", { keywords: "edit audio clip" }),
    tool("volume", "Volume", "volume"),
    tool("speed", "Speed", "speed"),
    tool("extract", "Extract", "extract", { keywords: "separate audio from clip" }),
  ],
  text: [
    tool("add-text", "Add text", "text"),
    tool("captions", "Auto captions", "captions"),
    tool("stickers", "Stickers", "sticker"),
    tool("templates", "Templates", "tmpl", { keywords: "text templates titles" }),
  ],
  effects: [
    tool("effects", "Video effects", "effects"),
    tool("transitions", "Transitions", "transition", { keywords: "crossfade dissolve wipe" }),
    tool("animate", "Animations", "animate"),
  ],
  overlay: [
    tool("add-overlay", "Add overlay", "image"),
    tool("stickers", "Stickers", "sticker"),
    tool("graphics", "Graphics", "sticker", { keywords: "shape svg background" }),
  ],
  captions: [
    tool("captions", "Auto captions", "captions"),
    tool("add-text", "Add text", "text"),
  ],
  filters: [
    tool("filters", "Filters", "filters"),
    tool("adjust", "Adjust", "adjust"),
  ],
  background: [
    tool("bg-color", "Colour", "background"),
    tool("bg-blur", "Blur", "filters"),
    tool("bg-none", "None", "close"),
  ],
};

/**
 * Clip-selected dock. Split first, then the everyday edits, then the rest in
 * scroll order. Tools that cannot run explain themselves with a toast
 * instead of vanishing.
 */
export const MOBILE_CLIP_TOOLS: readonly MobileTool[] = [
  tool("filters", "Filter", "filters"),
  tool("overlay", "PIP", "image"),
  tool("trim", "Precut", "trim", { keywords: "trim precut shorten ends" }),
  tool("split", "Split", "split"),
  tool("delete", "Delete", "del", { danger: true }),
  tool("volume", "Volume", "volume"),
  tool("background", "Background", "background"),
  tool("speed", "Speed", "speed"),
  tool("animate", "Animation", "animate"),
  tool("text", "Text", "text"),
  tool("crop", "Crop", "crop"),
  tool("duplicate", "Duplicate", "dup"),
  tool("reverse", "Reverse", "reverse"),
  tool("freeze", "Freeze", "freeze"),
  tool("fade", "Fade", "sfx"),
  tool("extract", "Extract", "extract"),
  tool("replace", "Replace", "replace"),
  tool("find", "More", "tmpl"),
];

export const MOBILE_TOOL_GROUPS: readonly { title: string; items: readonly MobileTool[] }[] = [
  { title: "Edit", items: [
    tool("split", "Split", "split"), tool("trim", "Trim", "trim"), tool("speed", "Speed", "speed"), tool("crop", "Crop", "crop"),
    tool("reverse", "Reverse", "reverse", { keywords: "direction backwards" }),
    tool("freeze", "Freeze", "freeze", { keywords: "hold frame speed curves" }),
    tool("duplicate", "Duplicate", "dup", { keywords: "copy" }),
    tool("transitions", "Transitions", "transition", { keywords: "crossfade dissolve wipe" }),
    tool("opacity", "Opacity", "opacity"),
    tool("transform", "Transform", "transform", { keywords: "position scale rotate" }),
    tool("extract", "Extract audio", "extract", { keywords: "separate audio" }),
  ] },
  { title: "Audio", items: [
    tool("music", "Music", "audio", { keywords: "library soundtrack" }),
    tool("sfx", "Sound FX", "sfx", { keywords: "sound effects library" }),
    tool("voiceover", "Voiceover", "mic", { keywords: "record microphone narration" }),
    tool("noise", "Fix noise", "noise", { keywords: "denoise reduce background audio" }),
    tool("volume", "Volume", "volume"),
    tool("fade", "Fade", "sfx", { keywords: "audio fade in out" }),
  ] },
  { title: "AI", items: [
    tool("silence", "Remove pauses", "sparkle", { ai: true, keywords: "silence audio cut" }),
    tool("cutout", "Cut out person", "person", { ai: true, keywords: "remove background segmentation" }),
    tool("vertical", "Make vertical", "vertical", { ai: true, keywords: "reframe portrait resize" }),
    tool("enhance", "Enhance voice", "mic", { ai: true, keywords: "audio speech dialogue" }),
  ] },
  { title: "More tools", items: [
    tool("media", "Media", "tmpl", { keywords: "import video image photo stock record" }),
    tool("audio", "Audio", "audio"), tool("text", "Text", "text"), tool("captions", "Captions", "captions"),
    tool("graphics", "Graphics", "sticker", { keywords: "shape svg sticker background shader" }),
    tool("generate", "AI Generate", "sparkle", { ai: true, keywords: "image video speech text to speech" }),
    tool("recipes", "Recipes", "tmpl", { keywords: "presets save clip effects" }),
    tool("settings", "Project settings", "adjust", { keywords: "resolution frame rate preferences" }),
    tool("inspector", "Advanced controls", "adjust", { keywords: "transform keyframes masks text shades shaders materials color grading blending particles" }),
    tool("reset-transform", "Reset clip transform", "adjust", { keywords: "reset transform position scale rotation opacity default" }),
    tool("timeline", "Timeline", "trim", { keywords: "tracks markers snapping zoom range layers" }),
    tool("chat", "AI assist", "sparkle", { ai: true, keywords: "editor chat assistant" }),
    tool("delete", "Delete", "del", { danger: true }),
  ] },
];

export const MOBILE_QUICK_TOOLS = [
  MOBILE_CLIP_TOOLS[3], MOBILE_MAIN_TOOLS[3], MOBILE_CLIP_TOOLS[7], MOBILE_TOOL_GROUPS[2].items[0],
] as const;
