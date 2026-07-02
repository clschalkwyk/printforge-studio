import { readFileSync } from "node:fs";
import path from "node:path";
import { restoreLocalBackup } from "../lib/restore";

loadDatabaseUrlFromDotEnv();

main().catch((error) => {
  console.error(error instanceof Error ? error.message : "Restore failed");
  process.exitCode = 1;
});

async function main() {
  const archivePath = process.argv[2];
  if (!archivePath) {
    throw new Error(
      "Usage: RESTORE_CONFIRM=replace-current-data npm run restore -- backups/skullstock-YYYYMMDD-HHMMSS.tar.gz"
    );
  }

  const result = await restoreLocalBackup({ archivePath });
  console.log(`Restored from ${archivePath}`);
  console.log(`Pre-restore backup written to ${result.preRestoreArchivePath}`);
}

function loadDatabaseUrlFromDotEnv() {
  if (process.env.DATABASE_URL) return;

  try {
    const env = readFileSync(path.join(process.cwd(), ".env"), "utf8");
    const match = env.match(/^DATABASE_URL=(.*)$/m);
    if (!match) return;
    process.env.DATABASE_URL = match[1].trim().replace(/^["']|["']$/g, "");
  } catch {
    // No .env file; restoreLocalBackup will report the missing database URL.
  }
}
