"use client";

import { useEffect, useRef, useState } from "react";

import { listeningClock } from "@/lib/player/listening";
import { usePlayerStore } from "@/lib/player/store";

export function useAudioEngine() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [progress, setProgress] = useState(0);
  const [duration, setDuration] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const track = usePlayerStore((state) => state.currentTrack());
  const playbackId = usePlayerStore((state) => state.playbackId);
  const isPlaying = usePlayerStore((state) => state.isPlaying);
  const volume = usePlayerStore((state) => (state.isMuted ? 0 : state.volume));

  useEffect(() => {
    if (!track) return;
    // One active element. A new occurrence gets its own events, even for identical URLs.
    const audio = new Audio();
    audioRef.current = audio;
    const clock = listeningClock();
    const session = crypto.randomUUID();
    let sent = 0;
    let ended = false;
    const update = (flush = false) => {
      if (audio.seeking) clock.seeking();
      const listenedMs = clock.sample(audio.currentTime);
      if (listenedMs <= sent || (!flush && sent && listenedMs - sent < 10000)) return;
      sent = listenedMs;
      void fetch("/api/history", {
        method: "POST",
        keepalive: true,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId: track.id, playbackId: session, listenedMs }),
      })
        .then((res) => {
          if (!res.ok && sent === listenedMs) sent = 0;
        })
        .catch(() => {
          if (sent === listenedMs) sent = 0;
        });
    };
    const stop = () => {
      update(true);
      clock.stop(audio.currentTime);
    };
    const flush = () => update(true);
    audio.onplaying = () => {
      setIsLoading(false);
      if (!audio.seeking) clock.start(audio.currentTime);
    };
    audio.onwaiting = () => {
      stop();
      setIsLoading(true);
    };
    audio.onseeking = () => clock.seeking();
    audio.onseeked = () => {
      if (!audio.paused && audio.readyState >= 3) clock.start(audio.currentTime);
    };
    audio.onpause = stop;
    audio.ontimeupdate = () => {
      setProgress(audio.currentTime);
      update();
    };
    audio.onloadedmetadata = () => setDuration(audio.duration || 0);
    audio.oncanplay = () => setIsLoading(false);
    audio.onended = () => {
      stop();
      ended = true;
      usePlayerStore.getState().onEnded();
    };
    audio.onerror = () => {
      stop();
      setIsLoading(false);
      usePlayerStore
        .getState()
        .setError("Preview unavailable. Press play to retry or choose another track.");
    };
    audio.preload = "metadata";
    audio.onloadstart = () => {
      setProgress(0);
      setDuration(0);
      setIsLoading(true);
    };
    audio.src = track.previewUrl;
    window.addEventListener("pagehide", flush);
    document.addEventListener("visibilitychange", flush);
    return () => {
      window.removeEventListener("pagehide", flush);
      document.removeEventListener("visibilitychange", flush);
      if (!ended) stop();
      audio.onplaying = audio.onpause = audio.onseeking = audio.onseeked = null;
      audio.onloadstart = audio.onwaiting = audio.oncanplay = audio.onloadedmetadata = null;
      audio.ontimeupdate = audio.onended = audio.onerror = null;
      audio.pause();
      audio.removeAttribute("src");
      audio.load();
      audioRef.current = null;
    };
  }, [track, playbackId]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = volume;
  }, [volume, playbackId, track]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (!isPlaying) {
      audio.pause();
      return;
    }
    let active = true;
    void audio.play().catch(() => {
      if (!active || audio.error) return;
      setIsLoading(false);
      usePlayerStore.getState().setError("Playback was blocked. Press play to retry.");
    });
    return () => {
      active = false;
    };
  }, [isPlaying, track, playbackId]);

  function seek(seconds: number) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(seconds)) return;
    audio.currentTime = Math.max(0, Math.min(seconds, audio.duration || 0));
    setProgress(audio.currentTime);
  }

  return { progress, duration, isLoading, seek };
}
