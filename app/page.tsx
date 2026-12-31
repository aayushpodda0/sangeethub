import Link from "next/link";
import { AudioLines } from "lucide-react";
import { ThemeToggle } from "@/components/theme-toggle";
import { GuestPreview } from "@/components/player/guest-preview";

export default function Home() {
  return (
    <div className="guest-landing relative min-h-svh overflow-hidden bg-[#0b0a10] text-[#fff7ef]">
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_top,var(--color-accent-soft),transparent_45%)] opacity-25" />
      <div className="relative mx-auto max-w-[1380px] px-5 sm:px-10 lg:px-16">
        <header className="flex h-20 items-center justify-between gap-3 border-b border-white/10 sm:h-24">
          <span className="flex items-center gap-2 text-lg font-extrabold tracking-tight sm:text-[22px]">
            <AudioLines className="size-7 text-[#ff9565] sm:size-9" strokeWidth={2.6} aria-hidden />
            SangeetHub
          </span>
          <nav
            className="flex items-center gap-3 text-sm font-semibold sm:gap-6"
            aria-label="Account"
          >
            <ThemeToggle darkByDefault />
            <Link href="/login" className="hover:text-(--preview-accent)">
              Sign in
            </Link>
            <Link
              href="/signup"
              className="hidden rounded-full border border-white/25 px-5 py-2.5 hover:bg-white/10 sm:block"
            >
              Get started
            </Link>
          </nav>
        </header>
        <GuestPreview />
      </div>
    </div>
  );
}
