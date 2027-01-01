import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { toast } from "../stores/notification-store";
import { translateNow } from "@openreel/i18n/translate";

type WebKitVideoElement = HTMLVideoElement & {
  webkitSupportsPresentationMode?: (mode: "inline" | "picture-in-picture" | "fullscreen") => boolean;
  webkitSetPresentationMode?: (mode: "inline" | "picture-in-picture" | "fullscreen") => void;
  webkitPresentationMode?: "inline" | "picture-in-picture" | "fullscreen";
};

type CanvasWithCaptureStream = HTMLCanvasElement & {
  captureStream?: (frameRequestRate?: number) => MediaStream;
};

export type PictureInPictureMode = "standard" | "webkit" | "none";

export interface PictureInPictureState {
  isSupported: boolean;
  mode: PictureInPictureMode;
  isActive: boolean;
  isPending: boolean;
  error: string | null;
  enter: () => Promise<boolean>;
  exit: () => Promise<boolean>;
  toggle: () => Promise<boolean>;
}

export function detectPictureInPictureMode(): PictureInPictureMode {
  if (typeof document === "undefined" || typeof HTMLCanvasElement === "undefined") return "none";
  const canvasProto = HTMLCanvasElement.prototype as unknown as CanvasWithCaptureStream;
  if (typeof canvasProto.captureStream !== "function") return "none";

  const probe = document.createElement("video") as WebKitVideoElement;
  if (
    document.pictureInPictureEnabled &&
    typeof probe.requestPictureInPicture === "function"
  ) {
    return "standard";
  }
  if (
    typeof probe.webkitSupportsPresentationMode === "function" &&
    typeof probe.webkitSetPresentationMode === "function" &&
    probe.webkitSupportsPresentationMode("picture-in-picture")
  ) {
    return "webkit";
  }
  return "none";
}

function describePiPError(error: unknown): string {
  const name = error && typeof error === "object" && "name" in error
    ? String((error as { name?: unknown }).name ?? "")
    : "";
  if (name === "NotAllowedError") {
    return translateNow("Picture-in-Picture permission was blocked. Tap the button again to allow it.");
  }
  if (name === "InvalidStateError") {
    return translateNow("Wait for a video frame to load before opening Picture-in-Picture.");
  }
  if (name === "NotSupportedError") {
    return translateNow("Picture-in-Picture is not supported in this browser.");
  }
  if (name === "AbortError") {
    return translateNow("Picture-in-Picture was cancelled.");
  }
  return error instanceof Error && error.message
    ? error.message
    : translateNow("Could not open Picture-in-Picture.");
}

/**
 * Manages browser Picture-in-Picture for the live editor preview canvas.
 *
 * Uses `canvas.captureStream()` into an owned offscreen `<video playsInline muted>`
 * element, synced to native `enterpictureinpicture` / `leavepictureinpicture`
 * (and Safari's `webkitpresentationmodechanged`) events. Handles canvas remounts,
 * switching active videos/projects, permission errors, and clean track teardown.
 */
export function usePictureInPicture(
  canvasRef: RefObject<HTMLCanvasElement | null>,
  options: { fps?: number; onFallback?: () => void } = {},
): PictureInPictureState {
  const fps = options.fps ?? 30;
  const onFallbackRef = useRef(options.onFallback);
  onFallbackRef.current = options.onFallback;

  const [mode] = useState<PictureInPictureMode>(() => detectPictureInPictureMode());
  const isSupported = mode !== "none";
  const [isActive, setIsActive] = useState(false);
  const [isPending, setIsPending] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<WebKitVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const boundCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const pendingRef = useRef(false);
  const mountedRef = useRef(true);

  const stopStream = useCallback(() => {
    const stream = streamRef.current;
    if (stream) {
      for (const track of stream.getTracks()) {
        try { track.stop(); } catch { /* ignore already-stopped tracks */ }
      }
      streamRef.current = null;
    }
    const video = videoRef.current;
    if (video && video.srcObject) {
      video.srcObject = null;
    }
    boundCanvasRef.current = null;
  }, []);

  const ensureVideoElement = useCallback((): WebKitVideoElement => {
    if (videoRef.current) return videoRef.current;
    const video = document.createElement("video") as WebKitVideoElement;
    video.muted = true;
    video.playsInline = true;
    video.autoplay = true;
    video.disablePictureInPicture = false;
    video.setAttribute("playsinline", "");
    video.setAttribute("webkit-playsinline", "");
    video.setAttribute("aria-hidden", "true");
    video.setAttribute("data-testid", "pip-bridge-video");
    video.style.cssText =
      "position:fixed;width:2px;height:2px;opacity:0;pointer-events:none;bottom:0;right:0;z-index:-1;";

    const onEnter = () => {
      if (!mountedRef.current) return;
      setIsActive(true);
      setError(null);
    };
    const onLeave = () => {
      if (!mountedRef.current) return;
      setIsActive(false);
      stopStream();
    };
    const onWebKitMode = () => {
      if (!mountedRef.current) return;
      const active = video.webkitPresentationMode === "picture-in-picture";
      setIsActive(active);
      if (!active) stopStream();
    };

    video.addEventListener("enterpictureinpicture", onEnter);
    video.addEventListener("leavepictureinpicture", onLeave);
    video.addEventListener("webkitpresentationmodechanged", onWebKitMode);

    document.body.appendChild(video);
    videoRef.current = video;
    return video;
  }, [stopStream]);

  const bindCanvasStream = useCallback(async (video: WebKitVideoElement, canvas: HTMLCanvasElement) => {
    const captureable = canvas as CanvasWithCaptureStream;
    if (typeof captureable.captureStream !== "function") {
      throw new DOMException("Canvas captureStream is unavailable.", "NotSupportedError");
    }
    if (canvas.width <= 0 || canvas.height <= 0) {
      throw new DOMException("Preview has no frames yet.", "InvalidStateError");
    }

    if (boundCanvasRef.current !== canvas || !streamRef.current) {
      stopStream();
      const stream = captureable.captureStream(fps);
      if (!stream || stream.getVideoTracks().length === 0) {
        throw new DOMException("Could not capture preview video stream.", "InvalidStateError");
      }
      streamRef.current = stream;
      boundCanvasRef.current = canvas;
      video.srcObject = stream;
    }

    try {
      await video.play();
    } catch {
      // Some browsers reject autoplay even when muted until user activation finishes;
      // continue so requestPictureInPicture can run inside the same gesture when possible.
    }

    if (video.readyState < 1) {
      await new Promise<void>((resolve, reject) => {
        const timer = window.setTimeout(() => {
          cleanup();
          resolve();
        }, 1200);
        const onLoaded = () => { cleanup(); resolve(); };
        const onErr = () => { cleanup(); reject(new DOMException("Preview stream failed to load.", "InvalidStateError")); };
        const cleanup = () => {
          window.clearTimeout(timer);
          video.removeEventListener("loadedmetadata", onLoaded);
          video.removeEventListener("error", onErr);
        };
        video.addEventListener("loadedmetadata", onLoaded);
        video.addEventListener("error", onErr);
      });
    }
  }, [fps, stopStream]);

  const exit = useCallback(async (): Promise<boolean> => {
    if (pendingRef.current) return false;
    pendingRef.current = true;
    setIsPending(true);
    try {
      const video = videoRef.current;
      if (mode === "standard" && document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else if (
        mode === "webkit" &&
        video?.webkitPresentationMode === "picture-in-picture" &&
        typeof video.webkitSetPresentationMode === "function"
      ) {
        video.webkitSetPresentationMode("inline");
      }
      stopStream();
      if (mountedRef.current) {
        setIsActive(false);
        setError(null);
      }
      return true;
    } catch (err) {
      const message = describePiPError(err);
      if (mountedRef.current) setError(message);
      toast.error(translateNow("Could not close Picture-in-Picture"), message);
      return false;
    } finally {
      pendingRef.current = false;
      if (mountedRef.current) setIsPending(false);
    }
  }, [mode, stopStream]);

  const enter = useCallback(async (): Promise<boolean> => {
    if (!isSupported) {
      const message = translateNow("Picture-in-Picture is not supported in this browser. Opening full screen instead.");
      setError(message);
      if (onFallbackRef.current) {
        toast.info(message);
        onFallbackRef.current();
      } else {
        toast.info(translateNow("Picture-in-Picture is not supported in this browser."));
      }
      return false;
    }
    const canvas = canvasRef.current;
    if (!canvas) {
      const message = translateNow("Wait for the video preview to load first.");
      setError(message);
      toast.info(message);
      return false;
    }
    if (pendingRef.current) return false;
    pendingRef.current = true;
    setIsPending(true);
    setError(null);
    try {
      const video = ensureVideoElement();
      // If another video owns PiP, exit it cleanly before entering ours.
      if (
        mode === "standard" &&
        document.pictureInPictureElement &&
        document.pictureInPictureElement !== video
      ) {
        await document.exitPictureInPicture();
      }
      await bindCanvasStream(video, canvas);

      if (mode === "standard") {
        await video.requestPictureInPicture();
      } else if (typeof video.webkitSetPresentationMode === "function") {
        video.webkitSetPresentationMode("picture-in-picture");
      }
      if (mountedRef.current) setIsActive(true);
      return true;
    } catch (err) {
      stopStream();
      const message = describePiPError(err);
      if (mountedRef.current) {
        setError(message);
        setIsActive(false);
      }
      toast.error(translateNow("Picture-in-Picture unavailable"), message);
      return false;
    } finally {
      pendingRef.current = false;
      if (mountedRef.current) setIsPending(false);
    }
  }, [bindCanvasStream, canvasRef, ensureVideoElement, isSupported, mode, stopStream]);

  const toggle = useCallback(async (): Promise<boolean> => {
    const video = videoRef.current;
    const currentlyActive =
      isActive ||
      (mode === "standard" && !!video && document.pictureInPictureElement === video) ||
      (mode === "webkit" && video?.webkitPresentationMode === "picture-in-picture");
    return currentlyActive ? exit() : enter();
  }, [enter, exit, isActive, mode]);

  // Rebind stream transparently if the preview canvas element changes while PiP is active
  // (e.g. WebGPU -> Canvas2D fallback or switching between projects).
  useEffect(() => {
    if (!isActive) return;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    if (!canvas || !video || boundCanvasRef.current === canvas) return;
    void bindCanvasStream(video, canvas).catch(() => {
      void exit();
    });
  }, [bindCanvasStream, canvasRef, exit, isActive]);

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      const video = videoRef.current;
      if (video) {
        if (document.pictureInPictureElement === video) {
          void document.exitPictureInPicture().catch(() => {});
        } else if (
          video.webkitPresentationMode === "picture-in-picture" &&
          typeof video.webkitSetPresentationMode === "function"
        ) {
          try { video.webkitSetPresentationMode("inline"); } catch { /* ignore */ }
        }
        stopStream();
        video.remove();
        videoRef.current = null;
      } else {
        stopStream();
      }
    };
  }, [stopStream]);

  return { isSupported, mode, isActive, isPending, error, enter, exit, toggle };
}
