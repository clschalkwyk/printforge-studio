-- CreateTable
CREATE TABLE "CompositionSetting" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "modelId" TEXT NOT NULL,
    "shirtId" TEXT NOT NULL,
    "poseId" TEXT NOT NULL,
    "centerX" REAL NOT NULL DEFAULT 0.5,
    "centerY" REAL NOT NULL DEFAULT 0.52,
    "scale" REAL NOT NULL DEFAULT 0.26,
    "rotation" REAL NOT NULL DEFAULT 0,
    "foldIntensity" REAL NOT NULL DEFAULT 1,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL,
    CONSTRAINT "CompositionSetting_modelId_fkey" FOREIGN KEY ("modelId") REFERENCES "Model" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompositionSetting_shirtId_fkey" FOREIGN KEY ("shirtId") REFERENCES "Shirt" ("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "CompositionSetting_poseId_fkey" FOREIGN KEY ("poseId") REFERENCES "Pose" ("id") ON DELETE CASCADE ON UPDATE CASCADE
);

-- CreateIndex
CREATE UNIQUE INDEX "CompositionSetting_modelId_shirtId_poseId_key" ON "CompositionSetting"("modelId", "shirtId", "poseId");
