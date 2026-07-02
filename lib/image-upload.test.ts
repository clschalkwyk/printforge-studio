import assert from "node:assert/strict";
import test from "node:test";
import {
  MAX_IMAGE_UPLOAD_BYTES,
  readImageUpload,
  UploadValidationError,
} from "./image-upload";

test("accepts real image bytes and normalizes the stored extension", async () => {
  const upload = await readImageUpload(
    new File(
      [
        Buffer.from([
          0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00,
        ]),
      ],
      "artwork.txt",
      { type: "image/png" }
    )
  );

  assert.equal(upload.ext, "png");
  assert.equal(upload.buffer.subarray(0, 8).toString("hex"), "89504e470d0a1a0a");
});

test("rejects non-image bytes even when the filename looks safe", async () => {
  await assert.rejects(
    () =>
      readImageUpload(
        new File([Buffer.from("<script></script>")], "artwork.png", {
          type: "image/png",
        })
      ),
    UploadValidationError
  );
});

test("rejects non-file form fields", async () => {
  await assert.rejects(
    () => readImageUpload("not-a-file" as unknown as File),
    /Image file is required/
  );
});

test("rejects oversized images before reading the upload body", async () => {
  const file = {
    name: "huge.png",
    size: MAX_IMAGE_UPLOAD_BYTES + 1,
    type: "image/png",
    arrayBuffer: async () => {
      throw new Error("should not read oversized file");
    },
  } as unknown as File;

  await assert.rejects(() => readImageUpload(file), /20MB or smaller/);
});
