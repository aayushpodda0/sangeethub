import { apiError } from "@/lib/api/response";
import { getAuthSession } from "@/lib/auth/session";
import { changePlaylistTracks } from "@/lib/playlists/track-writes";
import { addTrackSchema } from "@/lib/playlists/schemas";

type RouteParams = { params: Promise<{ id: string }> };

export async function POST(request: Request, { params }: RouteParams) {
  const { id } = await params;
  const session = await getAuthSession();
  const userId = session?.user?.id;
  if (!userId) {
    return apiError(401, "UNAUTHENTICATED", "You need to be signed in.");
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return apiError(400, "INVALID_JSON", "Request body must be valid JSON.");
  }

  const parsed = addTrackSchema.safeParse(json);
  if (!parsed.success) {
    return apiError(400, "VALIDATION_ERROR", "Invalid track", parsed.error.flatten());
  }

  try {
    return await changePlaylistTracks(id, userId, { action: "add", trackId: parsed.data.trackId });
  } catch {
    return apiError(500, "ADD_TRACK_FAILED", "Couldn't update the playlist. Please try again.");
  }
}
