import { create } from "zustand";

import type { ProviderTrack } from "@/lib/music/provider";

export type RepeatMode = "off" | "all" | "one";

type PlayerState = {
  queue: ProviderTrack[];
  originalQueue: ProviderTrack[];
  currentIndex: number;
  isPlaying: boolean;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  error: string | null;

  currentTrack: () => ProviderTrack | null;

  playTrack: (track: ProviderTrack, queueContext?: ProviderTrack[]) => void;
  playQueue: (tracks: ProviderTrack[], startIndex?: number) => void;
  togglePlay: () => void;
  pause: () => void;
  resume: () => void;
  playNext: () => void;
  onEnded: () => void;
  playbackId: number;
  playPrevious: () => void;
  addToQueue: (track: ProviderTrack) => void;
  playNextInQueue: (track: ProviderTrack) => void;
  removeFromQueue: (index: number) => void;
  reorderQueue: (fromIndex: number, toIndex: number) => void;
  clearQueue: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setVolume: (volume: number) => void;
  toggleMute: () => void;
  setError: (message: string | null) => void;
};

function shuffleArray<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

export const usePlayerStore = create<PlayerState>((set, get) => ({
  queue: [],
  originalQueue: [],
  currentIndex: -1,
  isPlaying: false,
  volume: 0.8,
  isMuted: false,
  shuffle: false,
  repeat: "off",
  error: null,

  currentTrack: () => {
    const { queue, currentIndex } = get();
    return currentIndex >= 0 && currentIndex < queue.length ? queue[currentIndex] : null;
  },

  playbackId: 0,
  playTrack: (track, queueContext = []) => {
    const exact = queueContext.indexOf(track);
    const index = exact >= 0 ? exact : queueContext.findIndex((t) => t.id === track.id);
    if (index < 0) get().playQueue([track, ...queueContext]);
    else get().playQueue(queueContext, index);
  },

  playQueue: (tracks, startIndex = 0) => {
    if (!tracks.length) return;
    const index = tracks[startIndex] ? startIndex : 0;
    // One object per occurrence, even when callers queue the same object twice.
    const originalQueue = tracks.map((track) => ({ ...track }));
    const selected = originalQueue[index];
    const { shuffle, playbackId } = get();
    set({
      originalQueue,
      queue: shuffle
        ? [selected, ...shuffleArray(originalQueue.filter((t) => t !== selected))]
        : originalQueue,
      currentIndex: shuffle ? 0 : index,
      playbackId: playbackId + 1,
      isPlaying: true,
      error: null,
    });
  },

  togglePlay: () => {
    if (get().currentTrack() === null) return;
    if (get().isPlaying) get().pause();
    else get().resume();
  },

  pause: () => set({ isPlaying: false }),
  resume: () => {
    if (get().currentTrack() === null) return;
    set((state) => ({
      isPlaying: true,
      error: null,
      playbackId: state.playbackId + (state.error ? 1 : 0),
    }));
  },

  onEnded: () => {
    const { repeat, playNext, currentTrack } = get();
    if (!currentTrack() || get().error) return;
    if (repeat === "one") set((s) => ({ playbackId: s.playbackId + 1, isPlaying: true }));
    else {
      playNext();
      if (!get().isPlaying) set((s) => ({ playbackId: s.playbackId + 1 }));
    }
  },

  playNext: () => {
    const { queue, currentIndex, repeat, playbackId } = get();
    if (!queue.length) return;
    const next = currentIndex + 1;
    if (next >= queue.length && repeat !== "all") {
      set({ isPlaying: false });
      return;
    }
    set({
      currentIndex: next % queue.length,
      playbackId: playbackId + 1,
      isPlaying: true,
      error: null,
    });
  },

  playPrevious: () => {
    if (!get().currentTrack()) return;
    set((s) => ({
      currentIndex: Math.max(0, s.currentIndex - 1),
      playbackId: s.playbackId + 1,
      isPlaying: true,
      error: null,
    }));
  },

  addToQueue: (track) => {
    const entry = { ...track };
    set((state) => ({
      queue: [...state.queue, entry],
      originalQueue: [...state.originalQueue, entry],
    }));
  },

  playNextInQueue: (track) => {
    set((state) => {
      const queue = [...state.queue];
      const originalQueue = [...state.originalQueue];
      const entry = { ...track };
      queue.splice(state.currentIndex + 1, 0, entry);
      originalQueue.splice(originalQueue.indexOf(state.queue[state.currentIndex]) + 1, 0, entry);
      return { queue, originalQueue };
    });
  },

  removeFromQueue: (index) => {
    set((state) => {
      if (!state.queue[index] || index === state.currentIndex) return state;
      const queue = state.queue.filter((_, i) => i !== index);
      const currentIndex = index < state.currentIndex ? state.currentIndex - 1 : state.currentIndex;
      return {
        queue,
        currentIndex,
        originalQueue: state.originalQueue.filter((t) => t !== state.queue[index]),
      };
    });
  },

  reorderQueue: (fromIndex, toIndex) => {
    set((state) => {
      const queue = [...state.queue];
      if (!queue[fromIndex] || !queue[toIndex]) return state;
      const [moved] = queue.splice(fromIndex, 1);
      queue.splice(toIndex, 0, moved);

      let currentIndex = state.currentIndex;
      if (fromIndex === state.currentIndex) {
        currentIndex = toIndex;
      } else if (fromIndex < state.currentIndex && toIndex >= state.currentIndex) {
        currentIndex -= 1;
      } else if (fromIndex > state.currentIndex && toIndex <= state.currentIndex) {
        currentIndex += 1;
      }

      return { queue, currentIndex, originalQueue: state.shuffle ? state.originalQueue : queue };
    });
  },

  clearQueue: () =>
    set({ queue: [], originalQueue: [], currentIndex: -1, isPlaying: false, error: null }),

  toggleShuffle: () => {
    set((state) => {
      const shuffle = !state.shuffle;
      const current = state.queue[state.currentIndex] ?? null;

      if (shuffle) {
        const rest = state.originalQueue.filter((t) => t !== current);
        const shuffled = current ? [current, ...shuffleArray(rest)] : shuffleArray(rest);
        return { shuffle, queue: shuffled, currentIndex: current ? 0 : -1 };
      }

      const restoredIndex = current ? state.originalQueue.indexOf(current) : -1;
      return { shuffle, queue: state.originalQueue, currentIndex: restoredIndex };
    });
  },

  cycleRepeat: () => {
    set((state) => {
      const order: RepeatMode[] = ["off", "all", "one"];
      const next = order[(order.indexOf(state.repeat) + 1) % order.length];
      return { repeat: next };
    });
  },

  setVolume: (volume) => set({ volume: Math.min(1, Math.max(0, volume)), isMuted: volume === 0 }),
  toggleMute: () => set((state) => ({ isMuted: !state.isMuted })),
  setError: (message) => set({ error: message, isPlaying: message ? false : get().isPlaying }),
}));
