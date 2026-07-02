import assert from "node:assert/strict";
import test from "node:test";
import { checkProductionConfig, checkProductionStorage } from "./production-doctor";

test("does not block local development defaults", () => {
  assert.deepEqual(
    checkProductionConfig({
      NODE_ENV: "development",
      DATABASE_URL: "file:./dev.db",
    }),
    []
  );
});

test("fails production when the admin password is missing", () => {
  assert.deepEqual(
    checkProductionConfig({
      NODE_ENV: "production",
      DATABASE_URL: "file:/data/skullstock.db",
    }),
    [
      {
        level: "error",
        message: "ADMIN_PASSWORD is required in production.",
      },
    ]
  );
});

test("fails production when still using the default dev database", () => {
  assert.deepEqual(
    checkProductionConfig({
      NODE_ENV: "production",
      ADMIN_PASSWORD: "secret",
      DATABASE_URL: "file:./dev.db",
    }),
    [
      {
        level: "error",
        message:
          "DATABASE_URL must not point at the default development database in production.",
      },
    ]
  );
});

test("fails production on serverless platforms with local upload storage", () => {
  assert.deepEqual(
    checkProductionConfig({
      NODE_ENV: "production",
      ADMIN_PASSWORD: "secret",
      DATABASE_URL: "file:/data/skullstock.db",
      VERCEL: "1",
    }),
    [
      {
        level: "error",
        message:
          "Local SQLite/uploads are not durable on serverless platforms; deploy on a persistent host or add external storage first.",
      },
    ]
  );
});

test("allows a self-hosted persistent sqlite database", () => {
  assert.deepEqual(
    checkProductionConfig({
      NODE_ENV: "production",
      ADMIN_PASSWORD: "secret",
      DATABASE_URL: "file:/data/skullstock.db",
    }),
    []
  );
});

test("does not probe storage outside production", async () => {
  let probed = false;

  assert.deepEqual(
    await checkProductionStorage({
      env: { NODE_ENV: "development", DATABASE_URL: "file:./dev.db" },
      probeDir: async () => {
        probed = true;
      },
    }),
    []
  );
  assert.equal(probed, false);
});

test("fails production when sqlite directory is not writable", async () => {
  assert.deepEqual(
    await checkProductionStorage({
      cwd: "/app",
      env: {
        NODE_ENV: "production",
        DATABASE_URL: "file:./prod.db",
      },
      probeDir: async (dir) => {
        if (dir === "/app/prisma") throw new Error("readonly");
      },
    }),
    [
      {
        level: "error",
        message: "SQLite database directory is not writable: /app/prisma",
      },
    ]
  );
});

test("fails production when upload directory is not writable", async () => {
  assert.deepEqual(
    await checkProductionStorage({
      cwd: "/app",
      env: {
        NODE_ENV: "production",
        DATABASE_URL: "file:/data/skullstock.db",
      },
      probeDir: async (dir) => {
        if (dir === "/app/public/uploads") throw new Error("readonly");
      },
    }),
    [
      {
        level: "error",
        message: "Upload directory is not writable: /app/public/uploads",
      },
    ]
  );
});
