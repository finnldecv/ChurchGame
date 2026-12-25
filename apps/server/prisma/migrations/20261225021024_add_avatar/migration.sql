-- CreateTable
CREATE TABLE "Avatar" (
    "userId" TEXT NOT NULL,
    "bodyPreset" TEXT NOT NULL,
    "outfitColor" TEXT NOT NULL,
    "outfitStyle" TEXT NOT NULL,
    "unlockedItems" TEXT[] DEFAULT ARRAY[]::TEXT[],
    "updatedAt" TIMESTAMPTZ(3) NOT NULL,

    CONSTRAINT "Avatar_pkey" PRIMARY KEY ("userId")
);

-- AddForeignKey
ALTER TABLE "Avatar" ADD CONSTRAINT "Avatar_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
