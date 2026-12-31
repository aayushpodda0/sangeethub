"use client";

import Link from "next/link";
import {
  ArrowUpRight,
  AudioLines,
  Globe2,
  Orbit,
  Pause,
  Play,
  Repeat,
  RotateCcw,
  Volume2,
  VolumeX,
  Waves,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Spectrum, type VisualMode } from "@/components/player/spectrum";
import { usePlayerStore } from "@/lib/player/store";
import { formatDuration } from "@/lib/utils";

const modes = [
  ["Orbit", Orbit],
  ["Waves", Waves],
  ["Globe", Globe2],
] as const;
const control =
  "grid size-11 shrink-0 place-items-center rounded-full hover:bg-white/10 transition-colors";

export function GuestPreview() {
  const audio = useRef<HTMLAudioElement>(null);
  const context = useRef<AudioContext | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [loop, setLoop] = useState(false);
  const [muted, setMuted] = useState(false);
  const [error, setError] = useState(false);
  const [mode, setMode] = useState<VisualMode>("Orbit");

  useEffect(() => {
    const element = audio.current;
    const unsubscribe = usePlayerStore.subscribe((state) => {
      if (state.isPlaying) element?.pause();
    });
    return () => {
      unsubscribe();
      element?.pause();
      void context.current?.close();
      context.current = null;
    };
  }, []);

  function toggle() {
    const element = audio.current;
    if (!element) return;
    if (!element.paused) {
      element.pause();
      return;
    }
    usePlayerStore.getState().pause();
    setError(false);
    if (element.error) element.load();
    if (!context.current && typeof AudioContext !== "undefined") {
      try {
        const ctx = new AudioContext();
        context.current = ctx;
        const node = ctx.createAnalyser();
        node.fftSize = 512;
        node.smoothingTimeConstant = 0.82;
        node.connect(ctx.destination);
        ctx.createMediaElementSource(element).connect(node);
        setAnalyser(node);
      } catch {
        // Without an analyser the native media element can still play.
        void context.current?.close();
        context.current = null;
      }
    }
    void context.current?.resume().catch(() => {
      element.pause();
      setError(true);
    });
    void element.play().catch((reason) => {
      if (reason.name !== "AbortError") setError(true);
    });
  }

  function seek(value: number) {
    if (audio.current) audio.current.currentTime = value;
    setTime(value);
  }

  return (
    <main className="pb-9">
      <audio
        ref={audio}
        src="/afterglow.mp3"
        preload="metadata"
        loop={loop}
        muted={muted}
        onPlaying={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={(event) => setTime(event.currentTarget.currentTime)}
        onEnded={() => {
          setPlaying(false);
          seek(0);
        }}
        onError={() => {
          setPlaying(false);
          setError(true);
        }}
      />
      <div className="grid items-center gap-4 py-8 sm:py-10 lg:min-h-[clamp(500px,66svh,770px)] lg:grid-cols-[48fr_52fr]">
        <div className="relative z-10">
          <div className="mb-5 flex items-center gap-3 text-[10px] font-bold uppercase tracking-[0.23em] text-(--preview-accent) sm:mb-7 sm:text-xs">
            <span className="h-px w-8 bg-current" /> Multilingual music discovery
          </div>
          <h1 className="font-display text-[clamp(2.65rem,11.7vw,5.5rem)] leading-[1.01] tracking-[-0.04em] lg:text-[clamp(4rem,6.35vw,6.3rem)]">
            Music beyond
            <br />
            <em className="font-normal text-(--preview-accent)">language.</em>
          </h1>
          <p className="mt-5 max-w-[26rem] text-[15px] leading-relaxed text-(--preview-muted) sm:mt-7 sm:text-lg">
            Discover regional sounds across nine languages, see why each track fits your taste, and
            listen together in real time.
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-5 text-sm font-bold sm:mt-9 sm:gap-7">
            <button
              type="button"
              onClick={toggle}
              className="flex h-12 items-center gap-2.5 rounded-full bg-[#ff9868] px-5 text-[#1e0f0a] transition-colors hover:bg-[#ffb18d] sm:h-14 sm:px-7"
            >
              {playing ? (
                <Pause size={17} fill="currentColor" />
              ) : (
                <Play size={17} fill="currentColor" />
              )}
              {playing ? "Pause preview" : "Play preview"}
            </button>
            <Link className="flex items-center gap-1.5 hover:text-(--preview-accent)" href="/home">
              Explore home <ArrowUpRight size={17} aria-hidden />
            </Link>
          </div>
        </div>

        <section aria-label="Audio visualizer" className="relative flex flex-col items-center">
          <div className="relative aspect-[1.3] w-full max-w-[38rem] lg:max-w-none">
            <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_68%_35%,#6431bc45,transparent_50%),radial-gradient(ellipse_at_35%_65%,#fa581b38,transparent_47%)] blur-xl" />
            <Spectrum mode={mode} analyser={analyser} playing={playing} />
          </div>
          <div
            role="group"
            aria-label="Visualizer mode"
            className="relative flex rounded-full border border-white/10 bg-white/[0.035] p-1"
          >
            {modes.map(([name, Icon]) => (
              <button
                type="button"
                key={name}
                onClick={() => setMode(name)}
                aria-pressed={mode === name}
                className="flex h-10 items-center gap-1.5 rounded-full px-3 text-xs font-semibold text-(--preview-muted) hover:text-(--preview-accent) aria-pressed:bg-white/10 aria-pressed:text-(--preview-accent) sm:px-5"
              >
                <Icon size={15} aria-hidden />
                {name}
              </button>
            ))}
          </div>
        </section>
      </div>
      <section
        aria-label="Afterglow preview"
        className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-2 rounded-3xl border border-white/10 bg-white/[0.045] px-4 py-4 sm:px-6 sm:py-5 lg:grid-cols-[1fr_auto_1.55fr_auto] lg:gap-7"
      >
        <div className="flex items-center gap-3">
          <div
            aria-hidden
            className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-[radial-gradient(circle_at_35%_78%,#fff0aa,#ff692e_24%,#912b68_48%,#2b1b52_78%)] sm:size-16"
          >
            <AudioLines className="size-7 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold sm:text-lg">Afterglow</h2>
            <p className="text-xs text-(--preview-muted)">Original instrumental</p>
          </div>
        </div>
        <div className="flex items-center gap-1 sm:gap-2">
          <button className={control} onClick={() => seek(0)} aria-label="Restart preview">
            <RotateCcw size={18} />
          </button>
          <button
            className={control + " bg-white text-black hover:bg-orange-200"}
            onClick={toggle}
            aria-label={playing ? "Pause Afterglow" : "Play Afterglow"}
          >
            {playing ? (
              <Pause fill="currentColor" size={18} />
            ) : (
              <Play fill="currentColor" size={18} />
            )}
          </button>
        </div>
        <div className="col-span-2 flex min-w-0 items-center gap-3 text-xs tabular-nums text-(--preview-muted) sm:col-span-1">
          <span>{formatDuration(time)}</span>
          <input
            type="range"
            aria-label="Seek preview"
            aria-valuetext={formatDuration(time)}
            className="h-10 w-full min-w-0 cursor-pointer accent-[#ff9868]"
            min={0}
            max={32}
            step={0.1}
            value={Math.min(time, 32)}
            onChange={(event) => seek(event.target.valueAsNumber)}
          />
          <span>0:32</span>
        </div>
        <div className="col-span-2 flex items-center justify-center sm:col-span-1 sm:justify-end">
          <button
            className={control + " aria-pressed:text-(--preview-accent)"}
            onClick={() => setLoop(!loop)}
            aria-pressed={loop}
            aria-label="Loop preview"
          >
            <Repeat size={19} />
          </button>
          <button
            className={control}
            onClick={() => setMuted(!muted)}
            aria-label={muted ? "Unmute preview" : "Mute preview"}
          >
            {muted ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
        </div>
        {error && (
          <p className="col-span-full text-sm text-orange-200" role="alert">
            Preview unavailable. Press play to try again.
          </p>
        )}
      </section>
      <p className="mt-5 text-center text-xs text-(--preview-muted)">
        Enjoy the preview without an account.{" "}
        <Link href="/signup" className="font-semibold text-(--preview-accent) hover:underline">
          Join SangeetHub
        </Link>
      </p>
    </main>
  );
}
