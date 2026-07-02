import assert from "node:assert/strict";
import { mkdtemp, mkdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import {
  createLocalBackup,
  resolveSqliteDatabasePath,
  timestampForBackup,
} from "./backup";

test("resolves Prisma relative SQLite paths from the prisma directory", () => {
  assert.equal(
    resolveSqliteDatabasePath("file:./dev.db", "/app/prisma"),
    path.resolve("/app/prisma/dev.db")
  );
});

test("rejects non-file database urls", () => {
  assert.throws(
    () => resolveSqliteDatabasePath("postgresql://example/db", "/app/prisma"),
    /Only SQLite file DATABASE_URL values can be backed up/
  );
});

test("formats filesystem-safe backup timestamps", () => {
  assert.equal(
    timestampForBackup(new Date("2026-07-02T10:11:12.345Z")),
    "20260702-101112"
  );
});

test("creates a sqlite snapshot and tar archive for uploads", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "backup-test-"));
  try {
    const prismaDir = path.join(dir, "prisma");
    const uploadsDir = path.join(dir, "public", "uploads");
    await mkdir(prismaDir, { recursive: true });
    await mkdir(uploadsDir, { recursive: true });
    await writeFile(path.join(prismaDir, "app.db"), "sqlite");
    await writeFile(path.join(uploadsDir, "asset.png"), "image");

    const calls: { command: string; args: string[] }[] = [];
    const result = await createLocalBackup({
      cwd: dir,
      databaseUrl: "file:./app.db",
      now: new Date("2026-07-02T10:11:12.345Z"),
      runCommand: (command, args) => {
        calls.push({ command, args });
      },
    });

    assert.equal(
      result.archivePath,
      path.join(dir, "backups", "skullstock-20260702-101112.tar.gz")
    );
    assert.deepEqual(calls, [
      {
        command: "sqlite3",
        args: [
          path.join(prismaDir, "app.db"),
          `.backup '${path.join(
            dir,
            "backups",
            "skullstock-20260702-101112.db"
          )}'`,
        ],
      },
      {
        command: "tar",
        args: [
          "-czf",
          result.archivePath,
          "-C",
          path.join(dir, "backups"),
          "skullstock-20260702-101112.db",
          "-C",
          path.join(dir, "public"),
          "uploads",
        ],
      },
    ]);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
