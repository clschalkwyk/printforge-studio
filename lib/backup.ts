import { execFileSync } from "node:child_process";
import { access, mkdir, rm } from "node:fs/promises";
import path from "node:path";

type RunCommand = (command: string, args: string[]) => void;

type BackupOptions = {
  cwd?: string;
  databaseUrl?: string;
  now?: Date;
  runCommand?: RunCommand;
};

export type BackupResult = {
  archivePath: string;
};

export function resolveSqliteDatabasePath(databaseUrl: string, prismaDir: string) {
  if (!databaseUrl.startsWith("file:")) {
    throw new Error("Only SQLite file DATABASE_URL values can be backed up.");
  }

  const sqlitePath = databaseUrl.slice("file:".length);
  if (!sqlitePath) throw new Error("DATABASE_URL is missing a SQLite file path.");

  return path.isAbsolute(sqlitePath)
    ? sqlitePath
    : path.resolve(prismaDir, sqlitePath);
}

export function timestampForBackup(date = new Date()) {
  return date.toISOString().replace(/[-:]/g, "").replace("T", "-").slice(0, 15);
}

export async function createLocalBackup({
  cwd = process.cwd(),
  databaseUrl = process.env.DATABASE_URL ?? "",
  now = new Date(),
  runCommand = defaultRunCommand,
}: BackupOptions = {}): Promise<BackupResult> {
  const name = `skullstock-${timestampForBackup(now)}`;
  const backupDir = path.join(cwd, "backups");
  const prismaDir = path.join(cwd, "prisma");
  const uploadsDir = path.join(cwd, "public", "uploads");
  const databasePath = resolveSqliteDatabasePath(databaseUrl, prismaDir);
  const databaseBackupPath = path.join(backupDir, `${name}.db`);
  const archivePath = path.join(backupDir, `${name}.tar.gz`);

  await access(databasePath);
  await mkdir(backupDir, { recursive: true });
  await mkdir(uploadsDir, { recursive: true });

  runCommand("sqlite3", [
    databasePath,
    `.backup '${databaseBackupPath.replace(/'/g, "''")}'`,
  ]);
  runCommand("tar", [
    "-czf",
    archivePath,
    "-C",
    backupDir,
    path.basename(databaseBackupPath),
    "-C",
    path.dirname(uploadsDir),
    path.basename(uploadsDir),
  ]);

  await rm(databaseBackupPath, { force: true });
  return { archivePath };
}

function defaultRunCommand(command: string, args: string[]) {
  execFileSync(command, args, { stdio: "inherit" });
}
