import { z } from "zod";
import { apiError, apiSuccess } from "@/lib/api/response";
import { getAuthSession } from "@/lib/auth/session";
import { prisma } from "@/lib/db/prisma";
import { musicService } from "@/lib/music/service";

const playSchema = z.object({
  trackId: z.string().trim().min(1).max(128),
  playbackId: z.uuid(),
  listenedMs: z.number().int().positive().max(86_400_000),
});

export async function POST(request: Request) {
  const session = await getAuthSession();
  const userId = session?.user?.id;
  if (!userId) return apiError(401, "UNAUTHENTICATED", "You need to be signed in.");

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsed = playSchema.safeParse(json);
  if (!parsed.success) return apiError(400, "VALIDATION_ERROR", "Invalid playback sample.");
  const { trackId, playbackId, listenedMs } = parsed.data;

  try {
    const track = await musicService.getTrackPlaybackMetadata(trackId);
    if (!track) return apiError(404, "TRACK_NOT_FOUND", "That track doesn't exist.");

    // Only advance a session's high-water mark, even if keepalive requests arrive out of order.
    const status = await prisma.$transaction(async (tx) => {
      const inserted = await tx.recentlyPlayed.createMany({
        data: [
          {
            userId,
            trackId: track.id,
            playbackId,
            listenedMs,
            albumId: track.albumId,
            artistId: track.artistId,
          },
        ],
        skipDuplicates: true,
      });
      if (inserted.count) return 201;
      const updated = await tx.recentlyPlayed.updateMany({
        where: { userId, playbackId, trackId: track.id, listenedMs: { lt: listenedMs } },
        data: { listenedMs },
      });
      if (updated.count) return 200;
      const existing = await tx.recentlyPlayed.findUnique({
        where: { userId_playbackId: { userId, playbackId } },
        select: { trackId: true },
      });
      return existing?.trackId === track.id ? 200 : 409;
    });
    if (status === 409)
      return apiError(409, "SESSION_CONFLICT", "Playback session does not match the track.");
    return apiSuccess({ recorded: true }, status);
  } catch (error) {
    console.error("[history:record] failed:", error);
    return apiError(500, "RECORD_FAILED", "Couldn't record playback history.");
  }
}

export async function DELETE() {
  const session = await getAuthSession();
  const userId = session?.user?.id;
  if (!userId) return apiError(401, "UNAUTHENTICATED", "You need to be signed in.");

  try {
    await prisma.recentlyPlayed.deleteMany({ where: { userId } });
    return apiSuccess({ cleared: true });
  } catch (error) {
    console.error("[history:clear] failed:", error);
    return apiError(500, "CLEAR_FAILED", "Couldn't clear history. Please try again.");
  }
}
