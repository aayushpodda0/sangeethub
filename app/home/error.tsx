"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function HomeError({ retry }: { retry: () => void }) {
  return (
    <main className="mx-auto max-w-lg space-y-5 px-6 py-20">
      <h1 className="media-heading">Your music couldn’t load</h1>
      <p role="alert">Try again or open your library while the home feed recovers.</p>
      <Button onClick={retry}>Try again</Button>
      <Link className="ml-5 text-accent" href="/library">
        Open library
      </Link>
    </main>
  );
}
