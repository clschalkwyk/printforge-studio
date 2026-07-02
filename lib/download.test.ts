import assert from "node:assert/strict";
import { mkdtemp, readFile, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { downloadFile, MAX_DOWNLOAD_BYTES } from "./download";

const originalFetch = globalThis.fetch;

test.afterEach(() => {
  globalThis.fetch = originalFetch;
});

test("downloads a remote file to disk", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "download-test-"));
  try {
    globalThis.fetch = async () =>
      new Response(Buffer.from("image-bytes"), { status: 200 });

    const output = path.join(dir, "asset.png");
    await downloadFile("https://example.test/asset.png", output, 64);

    assert.equal((await readFile(output)).toString(), "image-bytes");
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});

test("rejects downloads larger than the configured cap", async () => {
  globalThis.fetch = async () =>
    new Response(Buffer.from("too-large"), {
      status: 200,
      headers: { "content-length": String(MAX_DOWNLOAD_BYTES + 1) },
    });

  await assert.rejects(
    () => downloadFile("https://example.test/huge.mp4", "/tmp/huge.mp4"),
    /Download is too large/
  );
});

test("hides failing download URLs from public errors", async () => {
  globalThis.fetch = async () =>
    new Response("signed-url-secret=abc123", { status: 403 });

  await assert.rejects(
    () =>
      downloadFile(
        "https://cdn.example.test/private.png?token=secret",
        "/tmp/private.png"
      ),
    /Image download failed with status 403/
  );
  await assert.rejects(
    () =>
      downloadFile(
        "https://cdn.example.test/private.png?token=secret",
        "/tmp/private.png"
      ),
    (error) =>
      error instanceof Error &&
      !error.message.includes("token=secret") &&
      !error.message.includes("signed-url-secret")
  );
});
