import { readFileSync } from "node:fs";
import path from "node:path";
import { createLocalBackup } from "../lib/backup";

loadDatabaseUrlFromDotEnv();

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Backup failed");
  process.exitCode = 1;
});

async function main() {
  const result = await createLocalBackup();
  console.log(`Backup written to ${result.archivePath}`);
}

function loadDatabaseUrlFromDotEnv() {
  if (process.env.DATABASE_URL) return;

  try {
    const env = readFileSync(path.join(process.cwd(), ".env"), "utf8");
    const match = env.match(/^DATABASE_URL=(.*)$/m);
    if (!match) return;
    process.env.DATABASE_URL = match[1].trim().replace(/^["']|["']$/g, "");
  } catch {
    // No .env file; createLocalBackup will report the missing database URL.
  }
}
