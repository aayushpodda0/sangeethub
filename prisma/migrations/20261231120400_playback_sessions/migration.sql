-- AlterTable
ALTER TABLE "RecentlyPlayed" ADD COLUMN     "listenedMs" INTEGER,
ADD COLUMN     "playbackId" UUID;

-- CreateIndex
CREATE UNIQUE INDEX "RecentlyPlayed_userId_playbackId_key" ON "RecentlyPlayed"("userId", "playbackId");
