"use client";

import { Pause, Play } from "lucide-react";
import { usePlayerStore } from "@/lib/player/store";
import type { DiscoveryTrack } from "@/types/music";

export function PlayCollection({
  tracks,
  title,
  compact = false,
}: {
  tracks: DiscoveryTrack[];
  title: string;
  compact?: boolean;
}) {
  const active = usePlayerStore(
    (state) =>
      state.currentIndex >= 0 &&
      tracks.length === state.originalQueue.length &&
      tracks.every((track, index) => track.id === state.originalQueue[index].id),
  );
  const playing = usePlayerStore((state) => state.isPlaying) && active;
  const Icon = playing ? Pause : Play;
  if (!tracks.length) return null;
  return (
    <button
      type="button"
      aria-label={(playing ? "Pause " : "Play ") + title}
      className={compact ? "cover-play" : "mix-play"}
      onClick={() => {
        const player = usePlayerStore.getState();
        if (active) player.togglePlay();
        else player.playQueue(tracks);
      }}
    >
      <Icon size={16} fill="currentColor" aria-hidden />
      {!compact && (playing ? "Pause mix" : "Play mix")}
    </button>
  );
}
