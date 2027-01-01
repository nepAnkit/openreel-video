export interface TrackIndexedClip<T = unknown> {
  clip: T;
  trackIndex: number;
}

/**
 * Splits active image overlay clips around the currently playing video clip's
 * trackIndex so native playback matches `getVisibleTrackRenderOrder`:
 * lower trackIndex renders on top (foreground / PIP), higher trackIndex renders
 * underneath (background).
 */
export function partitionImageClipsByVideoLayer<T>(
  imageClips: ReadonlyArray<TrackIndexedClip<T>>,
  videoTrackIndex: number,
): {
  behind: TrackIndexedClip<T>[];
  above: TrackIndexedClip<T>[];
} {
  const behind: TrackIndexedClip<T>[] = [];
  const above: TrackIndexedClip<T>[] = [];

  for (const entry of imageClips) {
    if (entry.trackIndex > videoTrackIndex) {
      behind.push(entry);
    } else {
      above.push(entry);
    }
  }

  // Higher trackIndex = deeper background = draw first.
  behind.sort((a, b) => b.trackIndex - a.trackIndex);
  above.sort((a, b) => b.trackIndex - a.trackIndex);

  return { behind, above };
}
