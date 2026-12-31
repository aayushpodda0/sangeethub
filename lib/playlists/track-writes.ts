import { apiError, apiSuccess } from "@/lib/api/response";
import { prisma } from "@/lib/db/prisma";
import { musicService } from "@/lib/music/service";
import { playlistRules } from "@/lib/playlists/rules";

type Change =
  | { action: "add"; trackId: string }
  | { action: "remove"; entryId: string }
  | { action: "reorder"; ids: string[] };

export function changePlaylistTracks(id: string, userId: string, change: Change) {
  return prisma.$transaction(async (tx) => {
    // All writers lock the same parent before reading membership or positions.
    await tx.$queryRaw`SELECT id FROM "Playlist" WHERE id = ${id} FOR UPDATE`;
    const playlist = await tx.playlist.findUnique({
      where: { id },
      select: {
        ownerId: true,
        isSmart: true,
        isCollaborative: true,
        collaborations: {
          where: { userId },
          select: { userId: true, permission: true, canRemoveOthers: true },
        },
        tracks: {
          where:
            change.action === "remove"
              ? { id: change.entryId }
              : change.action === "add"
                ? { trackId: change.trackId }
                : {},
          select: { id: true, addedById: true, trackId: true, position: true },
        },
      },
    });
    if (!playlist) return apiError(404, "NOT_FOUND", "Playlist not found.");
    const isOwner = playlist.ownerId === userId;
    const collaboration = playlist.collaborations.find((c) => c.userId === userId) ?? null;
    if (!playlistRules.canAddTrack(isOwner, playlist.isCollaborative, !!collaboration))
      return apiError(403, "FORBIDDEN", "You don't have permission to edit this playlist.");
    if (playlist.isSmart)
      return apiError(409, "SMART_PLAYLIST_MANAGED", "Smart playlists update from their rules.");

    const activity = (type: "TRACK_ADDED" | "TRACK_REMOVED" | "REORDERED", message: string) =>
      tx.playlistActivity.create({ data: { playlistId: id, actorId: userId, type, message } });

    if (change.action === "add") {
      if (playlist.tracks.some((t) => t.trackId === change.trackId))
        return apiError(409, "DUPLICATE_TRACK", "This track is already in the playlist.");
      const track = await musicService.getTrackSummary(change.trackId, tx);
      if (!track) return apiError(404, "TRACK_NOT_FOUND", "That track doesn't exist.");
      const { _max } = await tx.playlistTrack.aggregate({
        where: { playlistId: id },
        _max: { position: true },
      });
      await tx.playlistTrack.create({
        data: {
          playlistId: id,
          trackId: track.id,
          addedById: userId,
          position: (_max.position ?? -1) + 1,
        },
      });
      await activity("TRACK_ADDED", `Added "${track.title}"`);
      return apiSuccess({ added: true }, 201);
    }

    if (change.action === "remove") {
      const entry = playlist.tracks.find((t) => t.id === change.entryId);
      if (!entry)
        return apiError(404, "TRACK_ENTRY_NOT_FOUND", "That track isn't in this playlist.");
      if (
        !playlistRules.canRemoveTrack({
          isOwner,
          collaboration,
          userId,
          addedById: entry.addedById,
        })
      )
        return apiError(403, "FORBIDDEN", "You can only remove your own additions.");
      const track = await musicService.getTrackSummary(entry.trackId, tx);
      // Gaps are safe. Avoid rewriting the entire tail for a single removal.
      await tx.playlistTrack.delete({ where: { id: entry.id } });
      await activity("TRACK_REMOVED", `Removed "${track?.title ?? entry.trackId}"`);
      return apiSuccess({ removed: true });
    }

    const ids = new Set(change.ids);
    if (
      ids.size !== change.ids.length ||
      ids.size !== playlist.tracks.length ||
      !playlist.tracks.every((t) => ids.has(t.id))
    )
      return apiError(
        400,
        "ORDER_MISMATCH",
        "The order must include each playlist entry exactly once.",
      );

    // Final positions are nonnegative. Temporary negatives cannot collide with them.
    for (const temporary of [true, false]) {
      for (const [position, entryId] of change.ids.entries()) {
        await tx.playlistTrack.update({
          where: { id: entryId, playlistId: id },
          data: { position: temporary ? -position - 1 : position },
        });
      }
    }
    await activity("REORDERED", "Reordered tracks");
    return apiSuccess({ reordered: true });
  });
}
