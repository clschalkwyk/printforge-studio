import { cp, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { createLocalBackup, resolveSqliteDatabasePath } from "./backup";

type RunCommand = (command: string, args: string[]) => void;

type RestoreOptions = {
  archivePath: string;
  cwd?: string;
  databaseUrl?: string;
  confirm?: string;
  runCommand?: RunCommand;
};

export type RestoreResult = {
  preRestoreArchivePath: string;
};

export async function restoreLocalBackup({
  archivePath,
  cwd = process.cwd(),
  databaseUrl = process.env.DATABASE_URL ?? "",
  confirm = process.env.RESTORE_CONFIRM ?? "",
  runCommand,
}: RestoreOptions): Promise<RestoreResult> {
  if (confirm !== "replace-current-data") {
    throw new Error("Set RESTORE_CONFIRM=replace-current-data to restore.");
  }

  const absoluteArchivePath = path.resolve(cwd, archivePath);
  const tmpDir = path.join(cwd, ".restore-tmp");
  const databasePath = resolveSqliteDatabasePath(
    databaseUrl,
    path.join(cwd, "prisma")
  );
  const uploadsDir = path.join(cwd, "public", "uploads");

  const preRestore = await createLocalBackup({
    cwd,
    databaseUrl,
    runCommand,
  });

  await rm(tmpDir, { recursive: true, force: true });
  await mkdir(tmpDir, { recursive: true });
  runCommand?.("tar", ["-xzf", absoluteArchivePath, "-C", tmpDir]);
  if (!runCommand) {
    const { execFileSync } = await import("node:child_process");
    execFileSync("tar", ["-xzf", absoluteArchivePath, "-C", tmpDir], {
      stdio: "inherit",
    });
  }

  const entries = await readdir(tmpDir);
  const databaseBackup = entries.find((entry) => entry.endsWith(".db"));
  if (!databaseBackup) throw new Error("Backup archive is missing a .db file.");

  await mkdir(path.dirname(databasePath), { recursive: true });
  await cp(path.join(tmpDir, databaseBackup), databasePath);
  await rm(uploadsDir, { recursive: true, force: true });
  await cp(path.join(tmpDir, "uploads"), uploadsDir, { recursive: true });
  await rm(tmpDir, { recursive: true, force: true });

  return { preRestoreArchivePath: preRestore.archivePath };
}
