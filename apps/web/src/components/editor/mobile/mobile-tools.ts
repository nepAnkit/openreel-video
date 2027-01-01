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
  tool("edit", "Edit", "edit", { keywords: "split trim clip" }),
  tool("audio", "Audio", "audio", { keywords: "music sound voiceover" }),
  tool("text", "Text", "text", { keywords: "title words" }),
  tool("effects", "Effects", "effects", { keywords: "video effects" }),
  tool("overlay", "Overlay", "image", { keywords: "picture in picture add photo video" }),
  tool("captions", "Captions", "captions", { keywords: "subtitles auto captions" }),
  tool("filters", "Filters", "filters", { keywords: "looks colour color" }),
  tool("adjust", "Adjust", "adjust", { keywords: "brightness contrast colour color" }),
  tool("stickers", "Stickers", "sticker", { keywords: "emoji graphics" }),
  tool("ratio", "Aspect ratio", "ratio", { keywords: "canvas size 9:16 16:9 square" }),
  tool("background", "Background", "background", { keywords: "canvas colour blur" }),
  tool("add", "Add", "plus", { keywords: "import video photo gallery" }),
  tool("find", "Find tool", "search", { keywords: "search all tools" }),
];

/** Group levels shown in the dock after tapping a root category. */
export const MOBILE_DOCK_GROUPS: Partial<Record<MobileToolId, readonly MobileTool[]>> = {
  audio: [
    tool("music", "Music", "audio", { keywords: "library soundtrack" }),
    tool("sfx", "Sound FX", "sfx", { keywords: "sound effects library" }),
    tool("voiceover", "Record", "mic", { keywords: "voiceover microphone narration" }),
    tool("tts", "Text to speech", "sparkle", { keywords: "tts voice" }),
    tool("extract", "Extract audio", "extract", { keywords: "separate audio from clip" }),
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
  tool("split", "Split", "split"),
  tool("volume", "Volume", "volume"),
  tool("animate", "Animations", "animate"),
  tool("effects", "Effects", "effects"),
  tool("delete", "Delete", "del", { danger: true }),
  tool("speed", "Speed", "speed"),
  tool("crop", "Crop", "crop"),
  tool("duplicate", "Duplicate", "dup"),
  tool("replace", "Replace", "replace"),
  tool("adjust", "Adjust", "adjust"),
  tool("filters", "Filters", "filters"),
  tool("cutout", "Remove BG", "person", { ai: true, keywords: "remove background cut out" }),
  tool("opacity", "Opacity", "opacity"),
  tool("transform", "Transform", "transform", { keywords: "position scale rotate" }),
  tool("vertical", "Auto reframe", "vertical", { ai: true, keywords: "reframe portrait resize" }),
  tool("extract", "Extract audio", "extract", { keywords: "separate audio" }),
  tool("noise", "Reduce noise", "noise", { keywords: "denoise background audio" }),
  tool("enhance", "Enhance voice", "mic", { ai: true, keywords: "speech dialogue" }),
  tool("freeze", "Freeze", "freeze", { keywords: "hold frame" }),
  tool("reverse", "Reverse", "reverse", { keywords: "direction backwards" }),
  tool("transitions", "Transitions", "transition"),
  tool("fade", "Fade", "sfx", { keywords: "audio fade in out" }),
  tool("silence", "Remove pauses", "sparkle", { ai: true, keywords: "silence cut" }),
  tool("style", "Style", "text", { keywords: "text style font" }),
  tool("reset-transform", "Reset transform", "adjust", { keywords: "reset position scale rotation opacity" }),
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
    MOBILE_MAIN_TOOLS[1], MOBILE_MAIN_TOOLS[2], MOBILE_MAIN_TOOLS[5],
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
  MOBILE_CLIP_TOOLS[0], MOBILE_MAIN_TOOLS[2], MOBILE_CLIP_TOOLS[5], MOBILE_TOOL_GROUPS[2].items[0],
] as const;
