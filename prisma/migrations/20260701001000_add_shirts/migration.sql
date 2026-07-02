CREATE TABLE "Shirt" (
    "id" TEXT NOT NULL PRIMARY KEY,
    "name" TEXT NOT NULL,
    "color" TEXT NOT NULL,
    "imagePath" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL
);

CREATE UNIQUE INDEX "Shirt_name_key" ON "Shirt"("name");

ALTER TABLE "Generation" ADD COLUMN "shirtId" TEXT;

INSERT INTO "Shirt" ("id", "name", "color", "imagePath", "createdAt", "updatedAt")
VALUES
  ('default-black-shirt', 'Black heavyweight tee', 'black', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP),
  ('default-white-shirt', 'White heavyweight tee', 'white', NULL, CURRENT_TIMESTAMP, CURRENT_TIMESTAMP);
