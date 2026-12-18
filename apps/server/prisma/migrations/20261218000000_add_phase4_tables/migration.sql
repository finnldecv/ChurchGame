-- CreateTable
CREATE TABLE "Candle" (
    "id" TEXT NOT NULL,
    "ownerGuestId" TEXT NOT NULL,
    "ownerName" TEXT NOT NULL,
    "slotId" TEXT NOT NULL,
    "intention" TEXT,
    "isPublic" BOOLEAN NOT NULL DEFAULT false,
    "litAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "expiresAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Candle_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrayerRequest" (
    "id" TEXT NOT NULL,
    "authorGuestId" TEXT NOT NULL,
    "text" TEXT NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'pending',
    "prayedCount" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "PrayerRequest_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "PrayerAck" (
    "requestId" TEXT NOT NULL,
    "guestId" TEXT NOT NULL,
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "PrayerAck_pkey" PRIMARY KEY ("requestId","guestId")
);

-- CreateTable
CREATE TABLE "DailyVerse" (
    "id" TEXT NOT NULL,
    "language" TEXT NOT NULL,
    "position" INTEGER NOT NULL,
    "reference" TEXT NOT NULL,
    "text" TEXT NOT NULL,

    CONSTRAINT "DailyVerse_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Candle_expiresAt_idx" ON "Candle"("expiresAt");

-- CreateIndex
CREATE INDEX "Candle_slotId_expiresAt_idx" ON "Candle"("slotId", "expiresAt");

-- CreateIndex
CREATE INDEX "Candle_ownerGuestId_expiresAt_idx" ON "Candle"("ownerGuestId", "expiresAt");

-- CreateIndex
CREATE INDEX "PrayerRequest_status_createdAt_idx" ON "PrayerRequest"("status", "createdAt");

-- CreateIndex
CREATE INDEX "PrayerRequest_authorGuestId_createdAt_idx" ON "PrayerRequest"("authorGuestId", "createdAt");

-- CreateIndex
CREATE INDEX "PrayerAck_guestId_idx" ON "PrayerAck"("guestId");

-- CreateIndex
CREATE UNIQUE INDEX "DailyVerse_language_position_key" ON "DailyVerse"("language", "position");

-- AddForeignKey
ALTER TABLE "PrayerAck" ADD CONSTRAINT "PrayerAck_requestId_fkey" FOREIGN KEY ("requestId") REFERENCES "PrayerRequest"("id") ON DELETE CASCADE ON UPDATE CASCADE;
