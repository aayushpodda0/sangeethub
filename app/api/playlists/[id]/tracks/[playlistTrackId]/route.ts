import { apiError } from "@/lib/api/response";
import { getAuthSession } from "@/lib/auth/session";
import { changePlaylistTracks } from "@/lib/playlists/track-writes";

type RouteParams = { params: Promise<{ id: string; playlistTrackId: string }> };

export async function DELETE(_request: Request, { params }: RouteParams) {
  const { id, playlistTrackId } = await params;
  const session = await getAuthSession();
  const userId = session?.user?.id;
  if (!userId) {
    return apiError(401, "UNAUTHENTICATED", "You need to be signed in.");
  }

  try {
    return await changePlaylistTracks(id, userId, { action: "remove", entryId: playlistTrackId });
  } catch {
    return apiError(500, "REMOVE_TRACK_FAILED", "Couldn't update the playlist. Please try again.");
  }
}
