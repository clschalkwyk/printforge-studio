-- Add composition brightness and contrast controls
ALTER TABLE "CompositionSetting" ADD COLUMN "brightness" REAL NOT NULL DEFAULT 1;
ALTER TABLE "CompositionSetting" ADD COLUMN "contrast" REAL NOT NULL DEFAULT 1;
