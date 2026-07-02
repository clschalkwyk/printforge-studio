import assert from "node:assert/strict";
import fs from "node:fs/promises";
import path from "node:path";
import test from "node:test";
import { toAbsPath, toPublicPath, safeDeletePublicFile } from "./storage";

test("resolves upload public paths inside public/uploads", () => {
  assert.equal(
    toAbsPath("/uploads/mockups/front.png"),
    path.join(process.cwd(), "public", "uploads", "mockups", "front.png")
  );
});

test("rejects public paths outside uploads", () => {
  assert.throws(() => toAbsPath("/favicon.ico"), /Invalid upload path/);
  assert.throws(() => toAbsPath("/uploads/../favicon.ico"), /Invalid upload path/);
});

test("converts public absolute paths to safe relative web paths", () => {
  const publicPath = toPublicPath(
    path.join(process.cwd(), "public", "uploads", "mockups", "front.png")
  );
  assert.equal(publicPath, "/uploads/mockups/front.png");
});

test("rejects absolute paths outside public for web path conversion", () => {
  assert.throws(
    () => toPublicPath(path.join(process.cwd(), "publicity", "outside.png")),
    /Invalid public path/
  );
  assert.throws(
    () => toPublicPath("/tmp/evil.png"),
    /Invalid public path/
  );
});

test("safeDeletePublicFile is a no-op for missing or null paths", async () => {
  // Should not throw
  await safeDeletePublicFile(undefined);
  await safeDeletePublicFile(null);
  await safeDeletePublicFile("/uploads/does-not-exist-12345.png");
  assert.ok(true);
});

test("safeDeletePublicFile removes an existing file", async () => {
  const testFile = path.join(process.cwd(), "public", "uploads", `.doctor-test-${Date.now()}.txt`);
  await fs.writeFile(testFile, "ok");
  const publicPath = `/uploads/${path.basename(testFile)}`;
  await safeDeletePublicFile(publicPath);
  await assert.rejects(fs.access(testFile), /ENOENT/);
});
