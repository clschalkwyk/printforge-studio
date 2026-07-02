import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { restoreLocalBackup } from "./restore";

test("refuses restore without explicit confirmation", async () => {
  await assert.rejects(
    () =>
      restoreLocalBackup({
        archivePath: "/tmp/backup.tar.gz",
        cwd: "/tmp/app",
        databaseUrl: "file:./dev.db",
      }),
    /RESTORE_CONFIRM=replace-current-data/
  );
});

test("restores database and uploads from a backup archive", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "restore-test-"));
  try {
    await mkdir(path.join(dir, "prisma"), { recursive: true });
    await mkdir(path.join(dir, "public", "uploads"), { recursive: true });
    await writeFile(path.join(dir, "prisma", "dev.db"), "current");
    await writeFile(path.join(dir, "public", "uploads", "old.txt"), "old");

    const archivePath = path.join(dir, "backup.tar.gz");
    await writeFile(archivePath, "tar");

    const calls: { command: string; args: string[] }[] = [];
    const result = await restoreLocalBackup({
      archivePath,
      cwd: dir,
      databaseUrl: "file:./dev.db",
      confirm: "replace-current-data",
      runCommand: (command, args) => {
        calls.push({ command, args });
        if (command === "tar" && args[0] === "-xzf") {
          const tmpDir = args[3];
          mkdirSync(path.join(tmpDir, "uploads"), { recursive: true });
          writeFileSync(path.join(tmpDir, "restored.db"), "restored");
          writeFileSync(path.join(tmpDir, "uploads", "new.txt"), "new");
        }
      },
    });

    assert.equal(
      result.preRestoreArchivePath,
      path.join(dir, "backups", path.basename(result.preRestoreArchivePath))
    );
    assert.deepEqual(calls, [
      {
        command: "sqlite3",
        args: [
          path.join(dir, "prisma", "dev.db"),
          `.backup '${path.join(
            dir,
            "backups",
            path.basename(result.preRestoreArchivePath).replace(".tar.gz", ".db")
          )}'`,
        ],
      },
      {
        command: "tar",
        args: [
          "-czf",
          result.preRestoreArchivePath,
          "-C",
          path.join(dir, "backups"),
          path.basename(result.preRestoreArchivePath).replace(".tar.gz", ".db"),
          "-C",
          path.join(dir, "public"),
          "uploads",
        ],
      },
      {
        command: "tar",
        args: ["-xzf", archivePath, "-C", path.join(dir, ".restore-tmp")],
      },
    ]);
    assert.equal(
      (await readFile(path.join(dir, "prisma", "dev.db"), "utf8")),
      "restored"
    );
    assert.equal(
      (await readFile(path.join(dir, "public", "uploads", "new.txt"), "utf8")),
      "new"
    );
    await assert.rejects(
      () => readFile(path.join(dir, "public", "uploads", "old.txt")),
      /ENOENT/
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
