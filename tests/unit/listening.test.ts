import { expect, it } from "vitest";
import { listeningClock } from "@/lib/player/listening";

it("counts rendered media only, excluding initial load, buffering, pauses and seeks", () => {
  const clock = listeningClock();
  expect(clock.sample(1)).toBe(0);
  clock.start(1);
  expect(clock.stop(1.5)).toBe(500);
  expect(clock.sample(9)).toBe(500);
  clock.start(9);
  expect(clock.sample(9.25)).toBe(750);
  clock.seeking();
  expect(clock.sample(155)).toBe(750);
  clock.start(155);
  expect(clock.stop(155.5)).toBe(1250);
});

it("restarts on natural repeat but never loops a failed source", async () => {
  const { usePlayerStore } = await import("@/lib/player/store");
  const store = usePlayerStore.getState();
  store.playQueue([{ id: "one" } as Parameters<typeof store.playTrack>[0]]);
  for (const repeat of ["one", "all"] as const) {
    usePlayerStore.setState({ repeat });
    const id = usePlayerStore.getState().playbackId;
    store.onEnded();
    expect(usePlayerStore.getState().playbackId).toBe(id + 1);
    store.setError("blocked");
    store.onEnded();
    expect(usePlayerStore.getState().isPlaying).toBe(false);
    store.resume();
  }
});
