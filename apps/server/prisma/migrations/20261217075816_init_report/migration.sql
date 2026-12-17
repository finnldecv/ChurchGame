-- CreateTable
CREATE TABLE "Report" (
    "id" TEXT NOT NULL,
    "reporterGuestId" TEXT NOT NULL,
    "targetGuestId" TEXT NOT NULL,
    "targetName" TEXT NOT NULL,
    "reason" TEXT NOT NULL,
    "chatExcerpt" JSONB,
    "roomId" TEXT NOT NULL,
    "hall" INTEGER NOT NULL,
    "status" TEXT NOT NULL DEFAULT 'open',
    "createdAt" TIMESTAMPTZ(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "Report_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "Report_targetGuestId_idx" ON "Report"("targetGuestId");

-- CreateIndex
CREATE INDEX "Report_status_createdAt_idx" ON "Report"("status", "createdAt");
