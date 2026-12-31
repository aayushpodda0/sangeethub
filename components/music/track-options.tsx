"use client";

import { Ellipsis, ListStart, X } from "lucide-react";
import Link from "next/link";
import { useRef } from "react";
import { toast } from "sonner";
import { QueueButton } from "@/components/music/queue-button";
import { Button } from "@/components/ui/button";
import { usePlayerStore } from "@/lib/player/store";
import type { DiscoveryTrack } from "@/types/music";

export function TrackOptions({ track, reason }: { track: DiscoveryTrack; reason?: string }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const hasQueue = usePlayerStore((state) => state.currentTrack() !== null);
  return (
    <>
      <button
        className="media-control"
        aria-label={"Options for " + track.title}
        aria-haspopup="dialog"
        onClick={() => dialog.current?.showModal()}
      >
        <Ellipsis size={19} aria-hidden />
      </button>
      <dialog
        ref={dialog}
        aria-label={"Options for " + track.title}
        className="m-auto w-[min(24rem,90vw)] rounded-3xl border border-border bg-card p-6 text-foreground shadow-xl backdrop:bg-black/65"
      >
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="media-heading wrap-anywhere">{track.title}</h3>
            <p className="text-sm text-muted-foreground">{track.artistNames.join(", ")}</p>
          </div>
          <button
            aria-label="Close options"
            className="media-control"
            onClick={() => dialog.current?.close()}
          >
            <X size={17} aria-hidden />
          </button>
        </div>
        {reason && <p className="my-4 text-sm">{reason}</p>}
        <div
          className="mt-5 grid gap-2"
          onClick={(event) => {
            if ((event.target as Element).closest("button,a")) dialog.current?.close();
          }}
        >
          {hasQueue && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => {
                usePlayerStore.getState().playNextInQueue(track);
                toast.success("Playing next: " + track.title);
              }}
            >
              <ListStart size={16} aria-hidden />
              Play next
            </Button>
          )}
          <QueueButton track={track} variant="button" />
          <Link
            href={"/tracks/" + track.id}
            className="py-2 text-center text-sm text-accent hover:underline"
          >
            View track
          </Link>
        </div>
      </dialog>
    </>
  );
}
