import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { detectPictureInPictureMode, usePictureInPicture } from "./usePictureInPicture";

const toastError = vi.fn();
const toastInfo = vi.fn();
vi.mock("../stores/notification-store", () => ({
  toast: {
    error: (...args: unknown[]) => toastError(...args),
    info: (...args: unknown[]) => toastInfo(...args),
    success: vi.fn(),
  },
}));
vi.mock("@openreel/i18n/translate", () => ({
  translateNow: (text: string) => text,
}));

function makeCanvas(width = 640, height = 360) {
  const stop = vi.fn();
  const track = { stop } as unknown as MediaStreamTrack;
  const stream = { getVideoTracks: () => [track], getTracks: () => [track] } as unknown as MediaStream;
  const canvas = document.createElement("canvas") as HTMLCanvasElement & { captureStream: (fps?: number) => MediaStream };
  canvas.width = width;
  canvas.height = height;
  const captureStream = vi.fn(() => stream);
  Object.defineProperty(canvas, "captureStream", {
    configurable: true,
    writable: true,
    value: captureStream,
  });
  return { canvas, stop, stream, captureStream };
}

describe("usePictureInPicture", () => {
  const origPiPEnabled = Object.getOwnPropertyDescriptor(document, "pictureInPictureEnabled");
  const origPiPElement = Object.getOwnPropertyDescriptor(document, "pictureInPictureElement");
  const origExitPiP = Object.getOwnPropertyDescriptor(document, "exitPictureInPicture");
  const origCaptureStream = Object.getOwnPropertyDescriptor(HTMLCanvasElement.prototype, "captureStream");
  const origRequestPiP = Object.getOwnPropertyDescriptor(HTMLVideoElement.prototype, "requestPictureInPicture");
  const origPlay = Object.getOwnPropertyDescriptor(HTMLVideoElement.prototype, "play");

  let activePiPElement: Element | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    activePiPElement = null;
    Object.defineProperty(HTMLCanvasElement.prototype, "captureStream", {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });
    Object.defineProperty(document, "pictureInPictureEnabled", {
      configurable: true,
      value: true,
    });
    Object.defineProperty(document, "pictureInPictureElement", {
      configurable: true,
      get: () => activePiPElement,
    });
    Object.defineProperty(document, "exitPictureInPicture", {
      configurable: true,
      value: vi.fn(async () => {
        const prev = activePiPElement;
        activePiPElement = null;
        prev?.dispatchEvent(new Event("leavepictureinpicture"));
      }),
    });
    Object.defineProperty(HTMLVideoElement.prototype, "requestPictureInPicture", {
      configurable: true,
      value: vi.fn(async function (this: HTMLVideoElement) {
        activePiPElement = this;
        this.dispatchEvent(new Event("enterpictureinpicture"));
        return {} as PictureInPictureWindow;
      }),
    });
    Object.defineProperty(HTMLVideoElement.prototype, "play", {
      configurable: true,
      value: vi.fn(async function (this: HTMLVideoElement) {
        Object.defineProperty(this, "readyState", { configurable: true, value: 2 });
      }),
    });
  });

  afterEach(() => {
    const restore = (obj: object, key: string, desc?: PropertyDescriptor) => {
      if (desc) Object.defineProperty(obj, key, desc);
      else delete (obj as Record<string, unknown>)[key];
    };
    restore(document, "pictureInPictureEnabled", origPiPEnabled);
    restore(document, "pictureInPictureElement", origPiPElement);
    restore(document, "exitPictureInPicture", origExitPiP);
    restore(HTMLCanvasElement.prototype, "captureStream", origCaptureStream);
    restore(HTMLVideoElement.prototype, "requestPictureInPicture", origRequestPiP);
    restore(HTMLVideoElement.prototype, "play", origPlay);
    document.querySelectorAll('[data-testid="pip-bridge-video"]').forEach((el) => el.remove());
  });

  it("reports unsupported mode and triggers fallback when APIs are unavailable", async () => {
    Object.defineProperty(document, "pictureInPictureEnabled", { configurable: true, value: false });
    const onFallback = vi.fn();
    const { canvas } = makeCanvas();
    expect(detectPictureInPictureMode()).toBe("none");

    const { result } = renderHook(() => usePictureInPicture({ current: canvas }, { onFallback }));
    expect(result.current.isSupported).toBe(false);

    let entered = true;
    await act(async () => { entered = await result.current.enter(); });
    expect(entered).toBe(false);
    expect(onFallback).toHaveBeenCalledOnce();
    expect(toastInfo).toHaveBeenCalledOnce();
  });

  it("enters and exits standard PiP, syncs native events, and stops captured tracks", async () => {
    const { canvas, stop, captureStream } = makeCanvas();
    const { result, unmount } = renderHook(() => usePictureInPicture({ current: canvas }));
    expect(result.current.isSupported).toBe(true);
    expect(result.current.mode).toBe("standard");

    await act(async () => { expect(await result.current.enter()).toBe(true); });
    expect(result.current.isActive).toBe(true);
    expect(captureStream).toHaveBeenCalledWith(30);

    await act(async () => { expect(await result.current.exit()).toBe(true); });
    expect(result.current.isActive).toBe(false);
    expect(stop).toHaveBeenCalled();

    // Unmount cleans up the bridge video element cleanly.
    unmount();
    expect(document.querySelector('[data-testid="pip-bridge-video"]')).toBeNull();
  });

  it("handles Safari webkitSupportsPresentationMode fallback when standard PiP is unavailable", async () => {
    Object.defineProperty(document, "pictureInPictureEnabled", { configurable: true, value: false });
    const setMode = vi.fn(function (this: HTMLVideoElement & { webkitPresentationMode?: string }, mode: string) {
      this.webkitPresentationMode = mode;
      this.dispatchEvent(new Event("webkitpresentationmodechanged"));
    });
    Object.defineProperty(HTMLVideoElement.prototype, "webkitSupportsPresentationMode", {
      configurable: true,
      value: (mode: string) => mode === "picture-in-picture",
    });
    Object.defineProperty(HTMLVideoElement.prototype, "webkitSetPresentationMode", {
      configurable: true,
      value: setMode,
    });

    const { canvas, stop } = makeCanvas();
    expect(detectPictureInPictureMode()).toBe("webkit");
    const { result, unmount } = renderHook(() => usePictureInPicture({ current: canvas }));
    expect(result.current.mode).toBe("webkit");

    await act(async () => { expect(await result.current.enter()).toBe(true); });
    expect(result.current.isActive).toBe(true);
    expect(setMode).toHaveBeenCalledWith("picture-in-picture");

    await act(async () => { expect(await result.current.exit()).toBe(true); });
    expect(result.current.isActive).toBe(false);
    expect(stop).toHaveBeenCalled();

    unmount();
    delete (HTMLVideoElement.prototype as unknown as Record<string, unknown>).webkitSupportsPresentationMode;
    delete (HTMLVideoElement.prototype as unknown as Record<string, unknown>).webkitSetPresentationMode;
  });

  it("handles permission errors cleanly without leaving stale active state or tracks", async () => {
    const { canvas, stop } = makeCanvas();
    Object.defineProperty(HTMLVideoElement.prototype, "requestPictureInPicture", {
      configurable: true,
      value: vi.fn(async () => {
        throw new DOMException("Permission denied", "NotAllowedError");
      }),
    });

    const { result } = renderHook(() => usePictureInPicture({ current: canvas }));
    await act(async () => { expect(await result.current.enter()).toBe(false); });
    expect(result.current.isActive).toBe(false);
    expect(result.current.error).toContain("permission");
    expect(toastError).toHaveBeenCalledOnce();
    expect(stop).toHaveBeenCalledOnce();
  });
});
