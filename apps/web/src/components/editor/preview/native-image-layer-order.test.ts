import { describe, expect, it } from "vitest";
import { partitionImageClipsByVideoLayer } from "./native-image-layer-order";

describe("partitionImageClipsByVideoLayer", () => {
  it("puts lower trackIndex image clips above the active video (PIP overlay)", () => {
    const entries = [
      { clip: "pip-top", trackIndex: 0 },
      { clip: "pip-mid", trackIndex: 1 },
      { clip: "bg-still", trackIndex: 3 },
      { clip: "bg-deep", trackIndex: 4 },
    ];
    const { behind, above } = partitionImageClipsByVideoLayer(entries, 2);
    expect(behind.map((e) => e.clip)).toEqual(["bg-deep", "bg-still"]);
    expect(above.map((e) => e.clip)).toEqual(["pip-mid", "pip-top"]);
  });

  it("keeps same-track image clips above video so overlays never vanish", () => {
    const entries = [{ clip: "same-track", trackIndex: 0 }];
    const { behind, above } = partitionImageClipsByVideoLayer(entries, 0);
    expect(behind).toEqual([]);
    expect(above.map((e) => e.clip)).toEqual(["same-track"]);
  });
});
