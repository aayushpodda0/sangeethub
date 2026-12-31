import type {
  RecommendationContext,
  RecommendationExplanation,
} from "@/lib/recommendations/service";

const NEW_RELEASE_WINDOW_DAYS = 60;

export type ScoredReason = { explanation: RecommendationExplanation; weight: number };

export type ReasonableTrack = {
  id: string;
  title: string;
  language: string;
  moods: string[];
  activities: string[];
  popularity: number;
  album: { releaseDate: Date };
  artists: { artistId: string; artist: { name: string } }[];
  genres: { genre: { slug: string; name: string } }[];
};

/**
 * Builds weighted, explainable reasons a track might be recommended. Pure function, no I/O -
 * callers (DeterministicRecommendationService) fetch candidates and pass them in.
 */
export function buildReasons(
  track: ReasonableTrack,
  context: RecommendationContext,
): ScoredReason[] {
  const reasons: ScoredReason[] = [];

  const favoriteArtist = track.artists.find((a) => context.favoriteArtistIds.includes(a.artistId));
  if (favoriteArtist) {
    const age = Date.now() - track.album.releaseDate.getTime();
    const isNewRelease = age >= 0 && age < NEW_RELEASE_WINDOW_DAYS * 86_400_000;

    if (isNewRelease) {
      reasons.push({
        weight: 45,
        explanation: {
          code: "NEW_RELEASE",
          title: "Recent album from a favorite artist",
          detail: `This album features ${favoriteArtist.artist.name} and came out in the last 60 days.`,
        },
      });
    } else {
      reasons.push({
        weight: 40,
        explanation: {
          code: "FAVORITE_ARTIST",
          title: "An artist from your library",
          detail: `You follow ${favoriteArtist.artist.name} or liked a track they appear on.`,
        },
      });
    }
  }

  const matchedGenre = track.genres.find((g) => context.topGenreSlugs.includes(g.genre.slug));
  if (matchedGenre) {
    reasons.push({
      weight: 25,
      explanation: {
        code: "FREQUENT_GENRE",
        title: "A genre in your taste profile",
        detail: `${matchedGenre.genre.name} matches your preferences or library activity.`,
      },
    });
  }

  const matchedMood = track.moods.find((m) => context.moodPreferences.some((value) => value === m));
  if (matchedMood) {
    reasons.push({
      weight: 20,
      explanation: {
        code: "MOOD_MATCH",
        title: "A mood in your taste profile",
        detail: `Tagged with ${matchedMood.toLowerCase()}, a mood in your preferences or listening activity.`,
      },
    });
  }

  const matchedActivity = track.activities.find((a) =>
    context.activityPreferences.some((value) => value === a),
  );
  if (matchedActivity) {
    reasons.push({
      weight: 20,
      explanation: {
        code: "ACTIVITY_MATCH",
        title: "An activity in your taste profile",
        detail: `Shares the ${matchedActivity.toLowerCase()} tag with music you liked or played.`,
      },
    });
  }

  if (context.languagePreferences.some((language) => language === track.language)) {
    const name = track.language.charAt(0) + track.language.slice(1).toLowerCase();
    reasons.push({
      weight: 8,
      explanation: {
        code: "LANGUAGE_MATCH",
        title: "A language in your taste profile",
        detail: `${name} matches your preferences, likes or recent plays.`,
      },
    });
  }

  reasons.push({
    weight: Math.round(track.popularity / 10),
    explanation: {
      code: "POPULARITY",
      title: "Catalog popularity",
      detail: "Suggested using the track's popularity score in the demo catalog.",
    },
  });
  return reasons;
}
