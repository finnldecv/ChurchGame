-- CreateTable
CREATE TABLE "User" (
    "id" TEXT NOT NULL,
    "authProviderId" TEXT,
    "displayName" TEXT,
    "role" TEXT NOT NULL DEFAULT 'user',
    "bannedUntil" TIMESTAMPTZ(3),
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "User_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "User_authProviderId_key" ON "User"("authProviderId");

-- Backfill (Spec 49): every guest id already stored gets its User row, so the keys below can be
-- added without losing anything. The id stays the guest id.
INSERT INTO "User" ("id", "updatedAt")
SELECT "id", CURRENT_TIMESTAMP FROM (
    SELECT "reporterGuestId" AS "id" FROM "Report"
    UNION SELECT "targetGuestId" FROM "Report"
    UNION SELECT "ownerGuestId" FROM "Candle"
    UNION SELECT "authorGuestId" FROM "PrayerRequest"
    UNION SELECT "guestId" FROM "PrayerAck"
) AS "guests";

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_reporterGuestId_fkey" FOREIGN KEY ("reporterGuestId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Report" ADD CONSTRAINT "Report_targetGuestId_fkey" FOREIGN KEY ("targetGuestId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "Candle" ADD CONSTRAINT "Candle_ownerGuestId_fkey" FOREIGN KEY ("ownerGuestId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerRequest" ADD CONSTRAINT "PrayerRequest_authorGuestId_fkey" FOREIGN KEY ("authorGuestId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "PrayerAck" ADD CONSTRAINT "PrayerAck_guestId_fkey" FOREIGN KEY ("guestId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
