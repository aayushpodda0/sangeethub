import type { Metadata } from "next";
import { ArrowUpRight, AudioLines, Search, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import Form from "next/form";
import { redirect } from "next/navigation";

import { FavoriteToggle, FavoriteScope } from "@/components/library/favorite-toggle";
import { Artwork } from "@/components/music/artwork";
import { MediaShelf } from "@/components/music/media-shelf";
import { TrackList } from "@/components/music/track-list";
import { TrackOptions } from "@/components/music/track-options";
import { PlayCollection } from "@/components/player/play-collection";
import { PlayTrackButton } from "@/components/player/play-track-button";
import { ThemeToggle } from "@/components/theme-toggle";
import { prisma } from "@/lib/db/prisma";
import { getAuthSession } from "@/lib/auth/session";
import { getLikedTrackIds } from "@/lib/library/state";
import { musicService } from "@/lib/music/service";
import { toDiscoveryTrack } from "@/lib/music/serializers";
import { buildRecommendationContext } from "@/lib/recommendations/context";
import { DeterministicRecommendationService } from "@/lib/recommendations/deterministic-service";
import { titleCase } from "@/lib/utils";

export const metadata: Metadata = { title: "Home | SangeetHub" };

const recommendations = new DeterministicRecommendationService();

async function loadHome(userId: string) {
  const context = buildRecommendationContext(userId);
  const releases = musicService.getNewReleases(6);
  const [trending, playlists, artists, albums, saved, results, profile] = await Promise.all([
    musicService.getTrendingTracks(8),
    prisma.playlist.findMany({
      where: { OR: [{ ownerId: userId }, { isPublic: true }] },
      select: {
        id: true,
        name: true,
        isPublic: true,
        coverUrl: true,
        owner: { select: { name: true, username: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 6,
    }),
    musicService.getFeaturedArtists(6),
    releases,
    releases.then((items) =>
      prisma.savedAlbum.findMany({
        where: { userId, albumId: { in: items.map((album) => album.id) } },
        select: { albumId: true },
      }),
    ),
    context.then((value) => recommendations.getTrackRecommendations(value)),
    context,
  ]);

  const recentIds = profile.recentTrackIds ?? [];
  const ids = [...new Set([...recentIds, ...results.map((item) => item.trackId)])];
  const [tracks, likes] = await Promise.all([
    musicService.getTracksByIds(ids),
    getLikedTrackIds(userId, [...new Set([...ids, ...trending.map((track) => track.id)])]),
  ]);
  const byId = new Map(tracks.map((track) => [track.id, track]));
  const recent = recentIds.flatMap((id) => byId.get(id) ?? []);
  const picks = results.flatMap(({ trackId, explanation }) => {
    const track = byId.get(trackId);
    return track ? [{ track, explanation }] : [];
  });
  return {
    trending,
    playlists,
    artists,
    albums,
    saved: new Set(saved.map((item) => item.albumId)),
    likes,
    recent,
    picks,
  };
}

export default async function DashboardPage() {
  const session = await getAuthSession();
  if (!session?.user?.id) redirect("/login");
  const firstName = (session.user.name || session.user.username || "there").trim().split(/\s+/)[0];
  const { trending, playlists, artists, albums, saved, likes, recent, picks } = await loadHome(
    session.user.id,
  );
  const mix = picks.length ? picks.map((pick) => pick.track) : trending;
  const personal = picks.some((pick) => pick.explanation.code !== "POPULARITY");
  const languages = [...new Set(mix.map((track) => titleCase(track.language)))];

  return (
    <FavoriteScope key={session.user.id}>
      <main className="home-feed">
        <header className="flex min-w-0 items-center gap-3">
          <h1 className="media-heading min-w-0 flex-1 truncate">
            Good to see you, <em>{firstName}</em>
          </h1>
          <Form
            action="/search"
            role="search"
            className="hidden w-2/5 max-w-96 items-center gap-3 rounded-full border border-border bg-card px-4 focus-within:border-accent sm:flex"
          >
            <button aria-label="Search" className="py-3">
              <Search size={17} aria-hidden />
            </button>
            <input
              name="q"
              type="search"
              aria-label="Search music"
              placeholder="Search tracks, artists, albums"
              className="h-11 min-w-0 flex-1 bg-transparent text-sm placeholder:text-muted-foreground focus-visible:outline-none"
            />
          </Form>
          <ThemeToggle darkByDefault />
        </header>

        <section aria-label="Featured mix" className="listening-banner">
          <div className="flex items-center gap-2 text-[11px] font-bold tracking-[.18em] text-[#ffbc95] uppercase">
            <AudioLines size={18} aria-hidden />
            {personal ? "Made for you" : "From the catalog"}
          </div>
          <h2 className="font-display mt-3 text-[clamp(2.5rem,5.4vw,5rem)] leading-none tracking-[-.055em]">
            {personal ? "Your" : "Discovery"} <em>mix</em>
          </h2>
          <p className="mt-3 text-sm text-[#ffeadf]">
            {mix.length
              ? [
                  mix.length + (mix.length === 1 ? " track" : " tracks"),
                  ...languages.slice(0, 3),
                  ...(languages.length > 3 ? ["+" + (languages.length - 3) + " more"] : []),
                ].join(" · ")
              : "No tracks available yet. Set your preferences for future picks."}
          </p>
          <div className="mt-6 flex flex-wrap items-center gap-3">
            <PlayCollection tracks={mix} title="mix" />
            <Link
              href="/onboarding"
              className="inline-flex min-h-11 items-center gap-2 rounded-full border border-white/35 bg-black/25 px-4 text-sm font-semibold hover:bg-black/50"
            >
              <SlidersHorizontal size={15} aria-hidden />
              {personal ? "Tune mix" : "Set preferences"}
            </Link>
          </div>
        </section>

        {picks.length > 0 && (
          <MediaShelf title={personal ? "Picked for you" : "Popular picks"}>
            {picks.map(({ track, explanation }) => (
              <li key={track.id}>
                <div className="cover-frame">
                  <Link href={"/tracks/" + track.id} aria-label={"Open " + track.title}>
                    <Artwork
                      src={track.artworkUrl}
                      seed={track.id}
                      alt=""
                      decorative
                      className="aspect-square"
                    />
                  </Link>
                  <PlayTrackButton track={track} queue={mix} compact />
                </div>
                <div className="mt-2 flex items-center">
                  <Link
                    href={"/tracks/" + track.id}
                    className="min-w-0 flex-1 truncate font-bold hover:text-accent"
                  >
                    {track.title}
                  </Link>
                  <TrackOptions track={track} reason={explanation.detail} />
                </div>
                <p className="truncate text-sm text-muted-foreground">
                  {track.artistNames.join(", ")}
                </p>
                <div className="mt-1 flex items-center justify-between gap-1">
                  <p className="text-xs text-muted-foreground">{explanation.title}</p>
                  <FavoriteToggle
                    kind="like"
                    variant="icon"
                    subject={track.title}
                    labels={{ on: "Liked", off: "Like" }}
                    initial={likes.has(track.id)}
                    endpoint={"/api/favorites/tracks/" + track.id}
                  />
                </div>
              </li>
            ))}
          </MediaShelf>
        )}

        {recent.length > 0 && (
          <section aria-label="Recently played">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="media-heading">Recently played</h2>
              <Link className="flex items-center gap-1 text-sm text-accent" href="/library">
                Library <ArrowUpRight size={15} aria-hidden />
              </Link>
            </div>
            <ul className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,17rem),1fr))] gap-3">
              {recent.map((track) => (
                <li className="flex items-center gap-3 rounded-2xl bg-card p-2" key={track.id}>
                  <Artwork
                    src={track.artworkUrl}
                    seed={track.id}
                    decorative
                    alt=""
                    className="size-12"
                  />
                  <Link className="min-w-0 flex-1 hover:text-accent" href={"/tracks/" + track.id}>
                    <span className="block truncate text-sm font-bold">{track.title}</span>
                    <span className="block truncate text-xs text-muted-foreground">
                      {track.artistNames.join(", ")}
                    </span>
                  </Link>
                  <PlayTrackButton track={track} queue={recent} compact />
                </li>
              ))}
            </ul>
          </section>
        )}

        {albums.length > 0 && (
          <MediaShelf title="New releases">
            {albums.map((album) => (
              <li key={album.id}>
                <div className="cover-frame">
                  <Link href={"/albums/" + album.id} aria-label={"Open " + album.title}>
                    <Artwork
                      src={album.artworkUrl}
                      seed={album.id}
                      decorative
                      alt=""
                      className="aspect-square"
                    />
                  </Link>
                  <PlayCollection
                    tracks={album.tracks.map(toDiscoveryTrack)}
                    title={"album " + album.title}
                    compact
                  />
                </div>
                <div className="mt-3 flex items-center">
                  <Link
                    href={"/albums/" + album.id}
                    className="min-w-0 flex-1 truncate font-bold hover:text-accent"
                  >
                    {album.title}
                  </Link>
                  <FavoriteToggle
                    kind="save"
                    variant="icon"
                    subject={album.title}
                    labels={{ on: "Saved", off: "Save album" }}
                    initial={saved.has(album.id)}
                    endpoint={"/api/favorites/albums/" + album.id}
                  />
                </div>
                <p className="truncate text-sm text-muted-foreground">{album.primaryArtist.name}</p>
              </li>
            ))}
          </MediaShelf>
        )}

        <div className="grid min-w-0 grid-cols-1 gap-10 xl:grid-cols-[minmax(0,1.8fr)_minmax(0,1fr)]">
          {trending.length > 0 && (
            <TrackList
              title="Trending regional music"
              tracks={trending}
              ranked
              likedTrackIds={[...likes]}
            />
          )}
          <section>
            <h2 className="media-heading">Playlists</h2>
            <ul className="mt-5 grid grid-cols-1 gap-4">
              {playlists.map((item) => (
                <li key={item.id}>
                  <Link
                    href={"/playlists/" + item.id}
                    className="flex items-center gap-3 hover:text-accent"
                  >
                    <Artwork
                      src={item.coverUrl}
                      seed={item.id}
                      alt=""
                      decorative
                      className="size-14"
                    />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{item.name}</p>
                      <p className="truncate text-xs text-muted-foreground">
                        {item.isPublic ? "Public" : "Private"} ·{" "}
                        {item.owner.name ?? item.owner.username}
                      </p>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
            <Link
              className="mt-4 inline-block text-sm text-accent hover:underline"
              href="/playlists"
            >
              {playlists.length ? "Browse playlists" : "Create your first playlist"}
            </Link>
          </section>
        </div>

        {artists.length > 0 && (
          <MediaShelf title="Featured artists">
            {artists.map((artist) => (
              <li key={artist.id}>
                <Link
                  href={"/artists/" + artist.id}
                  className="block text-center hover:text-accent"
                >
                  <Artwork
                    src={artist.imageUrl}
                    seed={artist.id}
                    alt=""
                    decorative
                    round
                    className="mx-auto mb-4 aspect-square w-4/5"
                  />
                  <p className="truncate font-bold">{artist.name}</p>
                  <p className="truncate text-sm text-muted-foreground">
                    {[artist.city, artist.region].filter(Boolean).join(", ")}
                  </p>
                </Link>
              </li>
            ))}
          </MediaShelf>
        )}
      </main>
    </FavoriteScope>
  );
}
